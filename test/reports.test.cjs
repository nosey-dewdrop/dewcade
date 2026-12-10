// Real handler, mocked storage only. This test never sends an actual report.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const source = fs.readFileSync(require.resolve('../api/reports.js'), 'utf8');
function harness() {
  const writes = [], maps = [];
  let now = 1800000000000, fail = false;
  const module = { exports: {} };
  class Clock extends Date { static now() { return now; } }
  class TrackedMap extends Map { constructor() { super(); maps.push(this); } }
  vm.runInNewContext(source, { module, Date: Clock, Map: TrackedMap, require(name) {
    if (name === 'node:crypto') return crypto;
    assert.equal(name, '@vercel/blob');
    return { put: async (...args) => { if (fail) throw Error('private storage details'); writes.push(args); } };
  }});
  return { writes, maps, advance(ms) { now += ms; }, fail() { fail = true; },
    async request(method = 'POST', body = { room: 'ABCD', reason: 'spam' }, headers = {}) {
      const response = { headers: {}, setHeader(k,v) { this.headers[k] = v; }, status(n) { this.code = n; return this; }, json(value) { this.body = JSON.parse(JSON.stringify(value)); return this; } };
      await module.exports({ method, body, headers: { 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.42', ...headers } }, response);
      return response;
    }
  };
}
test('allowlisted reports persist only room, reason, server time and unverified status privately', async () => {
  const h = harness();
  for (const reason of ['harassment', 'unsafe-media', 'spam', 'other']) {
    const r = await h.request('POST', { room: 'WXYZ', reason });
    assert.equal(r.code, 201);assert.deepEqual(r.body, { ok: true, verification: 'unverified' });
    const [path, content, options] = h.writes.at(-1), saved = JSON.parse(content);
    assert.match(path, /^reports\/v0\/\d+\.json$/);assert.equal(options.access, 'private');assert.equal(options.addRandomSuffix, true);
    assert.deepEqual(Object.keys(saved).sort(), ['reason', 'room', 'timestamp', 'verification']);
    assert.equal(saved.room, 'WXYZ');assert.equal(saved.reason, reason);assert.equal(saved.verification, 'unverified');assert(Number.isFinite(Date.parse(saved.timestamp)));
    assert(!content.includes('192.0.2.42'));h.advance(60000);
  }
});
test('GET and other methods cannot read reports', async () => {
  const h = harness();
  for (const method of ['GET', 'HEAD', 'PUT', 'DELETE']) { const r = await h.request(method);assert.equal(r.code, 405);assert.equal(r.headers.Allow, 'POST'); }
  assert.equal(h.writes.length, 0);
});
test('free text, identity, media, external timestamps and malformed categories are rejected', async () => {
  const h = harness(), valid = { room: 'ABCD', reason: 'spam' };
  for (const body of [null, [], 'text', {}, {...valid,reason:'unknown'}, {...valid,room:'abcd'}, {...valid,room:'ABCDE'}, {...valid,room:['ABCD']}, {...valid,reason:{}}, {...valid,text:'private comment'}, {...valid,name:'Ada'}, {...valid,chat:'private'}, {...valid,media:'data:image/png;base64,x'}, {...valid,timestamp:'invented'}, {...valid,extra:'x'.repeat(1000)}]) assert.equal((await h.request('POST',body)).code,400);
  assert.equal(h.writes.length,0);
});
test('requests require JSON and declared oversized bodies are rejected', async () => {
  const h=harness();assert.equal((await h.request('POST',undefined,{'content-type':'text/plain'})).code,415);
  assert.equal((await h.request('POST',undefined,{'content-length':'257'})).code,413);assert.equal(h.writes.length,0);
});
test('rate keys are bounded, temporary and do not contain raw IP addresses', async () => {
  const h=harness();assert.equal((await h.request()).code,201);
  const limited=await h.request();assert.equal(limited.code,429);assert.equal(limited.headers['Retry-After'],'60');
  for (let i=0;i<1010;i++) await h.request('POST',undefined,{'x-forwarded-for':'198.51.100.'+i});
  assert.equal(h.maps[0].size,1000);for(const key of h.maps[0].keys())assert.match(key,/^[a-f0-9]{64}$/);
  assert.equal(h.maps[0].has('192.0.2.42'),false);h.advance(60000);assert.equal((await h.request()).code,201);assert.equal(h.maps[0].size,1);
});
test('storage failures return a generic error without leaking storage details',async()=>{
 const h=harness();h.fail();const r=await h.request();assert.equal(r.code,503);assert.deepEqual(r.body,{error:'report unavailable'});assert.equal(h.writes.length,0);
});
