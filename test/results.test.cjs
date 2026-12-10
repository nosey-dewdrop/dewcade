// Executes the real handler with mocked Blob calls; never contacts storage.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../api/results.js'), 'utf8');
function harness() {
  const writes = [], reads = [], maps = [];
  let blobs = [], now = Date.now(), fail = false;
  const module = { exports: {} };
  class Clock extends Date { static now() { return now; } }
  class TrackedMap extends Map { constructor() { super(); maps.push(this); } }
  vm.runInNewContext(source, { module, Buffer, Date: Clock, Map: TrackedMap, require(name) {
    assert.equal(name, '@vercel/blob');
    return {
      list: async options => { reads.push(options); if (fail) throw Error('private backend details'); return { blobs, hasMore: true }; },
      put: async (...args) => { if (fail) throw Error('private backend details'); writes.push(args); }
    };
  }});
  return { handler: module.exports, writes, reads, maps, setBlobs(value) { blobs = value; }, advance(ms) { now += ms; }, fail() { fail = true; },
    async request(method, input, ip = '1.2.3.4') {
      const response = { headers: {}, setHeader(k,v) { this.headers[k] = v; }, status(n) { this.code = n; return this; }, json(value) { this.body = JSON.parse(JSON.stringify(value)); return this; } };
      await module.exports({ method, query: input, body: input, headers: { 'x-forwarded-for': ip } }, response);
      return response;
    }
  };
}
const valid = { game: 'ucuca', mode: 'solo', difficulty: 'tr', score: 12, players: ['Ada'], result: 'completed', gameVersion: 1 };
function filename({ game = 'ucuca', mode = 'coop', difficulty = 'tr', score = 12, players = ['Ada','Bora'], timestamp = Date.now() } = {}) {
  return `results/v1/${game}/${mode}/${difficulty}/${String(9999999999-score).padStart(10,'0')}-${timestamp}-${Buffer.from(JSON.stringify(players)).toString('base64url')}.json`;
}
test('categories reject invalid types, prototype keys and game/language crossover', async () => {
  const h = harness();
  for (const value of [null, [], {}, { ...valid, game: 'constructor' }, { ...valid, game: ['ucuca'] }, { ...valid, difficulty: ['tr'] }, { ...valid, difficulty: 'normal' }, { ...valid, game: 'bitbybit', difficulty: 'tr' }, { ...valid, mode: 'rally' }]) {
    assert.equal((await h.request('GET',value)).code,400);
  }
  assert.equal((await h.request('DELETE',null)).code,405);
  assert.equal(h.reads.length,0);assert.equal(h.writes.length,0);
});
test('POST preserves results under isolated prefix and overrides trust claims', async () => {
  const h = harness();
  const response = await h.request('POST',{ ...valid, verification: 'verified', timestamp: 'invented', players: ['  Ada<script>  '] });
  assert.equal(response.code,200);assert.equal(response.body.verification,'unverified');
  const [pathname, content, options] = h.writes[0], record = JSON.parse(content);
  assert.ok(pathname.startsWith('results/v1/ucuca/solo/tr/'));assert.equal(options.access,'private');
  assert.deepEqual(record.players,['Adascript']);assert.equal(record.verification,'unverified');assert.notEqual(record.timestamp,'invented');
  assert.equal(h.handler.parse(pathname).score,12);
  h.advance(3001);
  assert.equal((await h.request('POST',{game:'bitbybit',mode:'solo',difficulty:'mixed',players:['Ada','bot'],score:400,result:{rows:4,together:2}})).code,200);
  assert.deepEqual(JSON.parse(h.writes[1][1]).result,{rows:4,together:2});
});
test('POST rejects malformed scores, players, versions and oversized UTF-8 bodies', async () => {
  const h=harness();
  for (const patch of [{score:0},{score:Infinity},{score:2.5},{score:1001},{score:5000001},{players:[]},{players:[{}]},{players:['']},{players:['Ada','Bora']},{mode:'coop',players:['Ada']},{players:Array(6).fill('Ada')},{gameVersion:2},{result:{html:'x'}},{extra:'ş'.repeat(2100)}])assert.equal((await h.request('POST',{...valid,...patch})).code,400);
  assert.equal(h.writes.length,0);
});
test('GET sorts before team deduplication, avoids delimiter collisions and isolates category',async()=>{
  const h=harness();
  h.setBlobs([
    filename({score:5}),filename({score:20,players:['Bora','Ada']}),filename({score:15,players:['a+b','c']}),filename({score:14,players:['a','b+c']}),
    filename({mode:'solo',players:['Other'],score:99}),filename({difficulty:'en',score:999}),filename({score:5000001}),filename({players:[{}]}),filename({players:['Ada','<x>']}), 'scores/legacy.txt'
  ].map(pathname=>({pathname})));
  const response=await h.request('GET',{game:'ucuca',mode:'coop',difficulty:'tr'});
  assert.equal(response.code,200);assert.deepEqual(response.body.top.map(r=>r.score),[20,15,14]);
  assert.equal(response.body.truncated,true);assert.equal(response.body.verification,'unverified');
  assert.equal(h.reads[0].prefix,'results/v1/ucuca/coop/tr/');
  assert.equal(h.handler.parse(filename(),'ucuca/solo/tr'),null);
  assert.equal(h.handler.parse(filename({timestamp:Date.now()+1000000})),null);
});
test('GET cache is category-specific and POST invalidates its category',async()=>{
  const h=harness();
  await h.request('GET',valid);await h.request('GET',valid);assert.equal(h.reads.length,1);
  await h.request('GET',{...valid,difficulty:'en'});assert.equal(h.reads.length,2);
  await h.request('POST',valid);await h.request('GET',valid);assert.equal(h.reads.length,3);
  h.advance(15001);await h.request('GET',valid);assert.equal(h.reads.length,4);
});
test('rate tracking has a hard key bound and throttles repeat requests',async()=>{
  const h=harness();
  assert.equal((await h.request('POST',valid)).code,200);
  const limited=await h.request('POST',valid);assert.equal(limited.code,429);assert.equal(limited.headers['Retry-After'],'3');
  for(let i=0;i<1005;i++)await h.request('POST',valid,'client-'+i);
  assert.ok(h.maps[1].size<=1000);
  h.advance(60001);await h.request('POST',valid,'new-client');assert.equal(h.maps[1].size,1);
});
test('storage errors do not disclose backend details',async()=>{
  const h=harness();h.fail();
  const response=await h.request('GET',valid);assert.equal(response.code,503);assert.deepEqual(response.body,{error:'scores unavailable'});
});

test('long ucuca scores remain bounded and retained in version one',async()=>{
  const h=harness();
  const response=await h.request('POST',{...valid,score:1000});
  assert.equal(response.code,200);assert.match(h.writes[0][0],/^results\/v1\/ucuca\//);
  assert.equal(h.handler.parse(h.writes[0][0]).score,1000);
});
test('mechanic versions isolate storage, reads and caches without losing old scores',async()=>{
  const h=harness();
  const game={game:'boop',mode:'rally',difficulty:'normal',score:20,players:['Ada','Bora'],gameVersion:2};
  assert.equal((await h.request('POST',game)).code,200);
  const v2path=h.writes[0][0],v1path=v2path.replace('/v2/','/v1/');
  assert.match(v2path,/^results\/v2\/boop\/rally\/normal\//);
  assert.equal(JSON.parse(h.writes[0][1]).gameVersion,2);
  assert.equal(h.handler.parse(v1path).gameVersion,1);
  assert.equal(h.handler.parse(v2path).gameVersion,2);
  assert.equal(h.handler.parse(v2path,'boop/rally/normal',1),null);
  assert.equal(h.handler.parse(v2path.replace('/boop/rally/normal/','/ucuca/coop/tr/')),null);
  h.setBlobs([{pathname:v1path},{pathname:v2path}]);
  const current=await h.request('GET',{...game,gameVersion:'2'});
  assert.equal(current.body.gameVersion,2);assert.deepEqual(current.body.top.map(r=>r.gameVersion),[2]);
  const old=await h.request('GET',{game:'boop',mode:'rally',difficulty:'normal'});
  assert.equal(old.body.gameVersion,1);assert.deepEqual(old.body.top.map(r=>r.gameVersion),[1]);
  assert.deepEqual(h.reads.map(r=>r.prefix),['results/v2/boop/rally/normal/','results/v1/boop/rally/normal/']);
  await h.request('GET',{...game,gameVersion:'2'});assert.equal(h.reads.length,2);
  for(const value of ['02',[],3,null,true])assert.equal((await h.request('GET',{...game,gameVersion:value})).code,400);
  assert.equal((await h.request('POST',{...game,gameVersion:'2'})).code,400);
});
