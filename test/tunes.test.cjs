// Executes the real handler with an in-memory Blob store; never contacts storage.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const source = fs.readFileSync(require.resolve('../api/tunes.js'), 'utf8');

function memoryBlob() {
  const files = new Map(), calls = { list: 0, put: 0, get: 0 };
  let fail = false;
  return {
    files, calls, fail() { fail = true; },
    async list({ prefix = '', limit = 1000, cursor } = {}) {
      calls.list++; if (fail) throw Error('private backend details');
      const keys = [...files.keys()].filter(k => k.startsWith(prefix)).sort(), start = cursor ? Number(cursor) : 0;
      const more = start + limit < keys.length;
      return { blobs: keys.slice(start, start + limit).map(pathname => ({ pathname })), cursor: more ? String(start + limit) : undefined, hasMore: more };
    },
    async put(pathname, body, options) {
      calls.put++; if (fail) throw Error('private backend details');
      if (files.has(pathname) && !options.allowOverwrite) throw Error('exists');
      files.set(pathname, { body: String(body), options });
      return { pathname };
    },
    async get(pathname, options) {
      calls.get++; if (fail) throw Error('private backend details');
      assert.equal(options.access, 'private');
      return files.has(pathname) ? { stream: [Buffer.from(files.get(pathname).body)], blob: { pathname } } : null;
    }
  };
}
function harness() {
  const blob = memoryBlob(), maps = [];
  let now = 1800000000000;
  const module = { exports: {} };
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  class TrackedMap extends Map { constructor(...a) { super(...a); maps.push(this); } }
  vm.runInNewContext(source, { module, Buffer, URL, Date: Clock, Map: TrackedMap, require(name) {
    if (name === 'node:crypto') return crypto;
    assert.equal(name, '@vercel/blob');
    return { list: blob.list, put: blob.put, get: blob.get };
  } });
  const rateMap = () => maps.find(m => [...m.keys()].length && [...m.keys()].every(k => /^[a-f0-9]{64}$/.test(k)));
  return { handler: module.exports, blob, rateMap, advance(ms) { now += ms; },
    async request(method, { query = {}, body, headers = {}, ip = '192.0.2.7' } = {}) {
      const response = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(n) { this.code = n; return this; }, json(v) { this.body = JSON.parse(JSON.stringify(v)); return this; } };
      await module.exports({ method, query, body, headers: { host: 'dewcade.test', 'content-type': 'application/json', 'x-forwarded-for': ip, ...headers } }, response);
      return response;
    }
  };
}
const song = () => ({ v: 1, scale: 'minor', key: 9, bpm: 120, len: 16, tracks: [
  { n: [[0, 4, 2], [4, 7, 1]], k: [1, 0, 4, 10, 10, 5] }, { n: [[0, 0, 4]], k: [0, 0, 3, 9, 13, 1] },
  { n: [[0, 0, 8], [8, 5, 8]], k: [0, 8, 10, 6, 8, 8] }, { n: [[0, 0, 1], [4, 1, 1], [2, 2, 1]], k: [0, 8, 6, 11, 12, 2] }] });
const tune = (title = 'gece yürüyüşü', name = 'damla', s = song()) => ({ title, name, song: s });
const save = (h, body = tune(), opts = {}) => h.request('POST', { body, ...opts });

// *-*-*-*-*-*-*-*-*-*-*-* the same rules on both sides *-*-*-*-*-*-*-*-*-*-*-*
test('client and server agree on every song in the corpus', async () => {
  const client = await import('../games/jukebox/song.js'), server = harness().handler;
  const mutate = f => { const s = song(); f(s); return s; };
  const corpus = [
    [song(), true], [client.starter(), true], [client.blank(), true], [mutate(s => { s.len = 32; s.tracks[0].n.push([31, 10, 1]); }), true],
    [mutate(s => { s.bpm = 70; s.key = 0; s.scale = 'penta'; }), true], [mutate(s => { s.bpm = 160; s.tracks[2].n = [[0, 7, 16]]; }), true],
    [null, false], [[], false], ['song', false], [mutate(s => { s.v = 2; }), false], [mutate(s => { s.scale = 'blues'; }), false],
    [mutate(s => { s.key = 12; }), false], [mutate(s => { s.key = 1.5; }), false], [mutate(s => { s.bpm = 69; }), false], [mutate(s => { s.bpm = 161; }), false],
    [mutate(s => { s.len = 24; }), false], [mutate(s => { s.extra = 1; }), false], [mutate(s => { delete s.tracks; }), false], [mutate(s => { s.tracks.pop(); }), false],
    [mutate(s => { s.tracks[0].n.push([16, 0, 1]); }), false], [mutate(s => { s.tracks[0].n.push([3, 11, 1]); }), false], [mutate(s => { s.tracks[1].n.push([3, 8, 1]); }), false],
    [mutate(s => { s.tracks[3].n.push([5, 3, 1]); }), false], [mutate(s => { s.tracks[3].n.push([5, 0, 2]); }), false], [mutate(s => { s.tracks[0].n.push([15, 0, 2]); }), false],
    [mutate(s => { s.tracks[0].n.push([0, 4, 1]); }), false], [mutate(s => { s.tracks[0].n.push([1, 1]); }), false], [mutate(s => { s.tracks[0].n.push([1, 1, 0]); }), false],
    [mutate(s => { s.tracks[0].k[0] = 4; }), false], [mutate(s => { s.tracks[0].k[5] = 16; }), false], [mutate(s => { s.tracks[0].k.push(1); }), false], [mutate(s => { s.tracks[0].x = 1; }), false],
    [mutate(s => { s.tracks[0].n = Array.from({ length: 257 }, (_, i) => [i % 16, i % 11, 1]); }), false],
    // every cell of every track filled is the largest possible tune, and it still fits in 8 KB
    [mutate(s => { s.len = 32; s.tracks.forEach((t, i) => { t.n = Array.from({ length: Math.min(256, 32 * [11, 8, 8, 3][i]) }, (_, j) => [j % 32, Math.floor(j / 32), 1]); }); }), true]
  ];
  assert.ok(client.sizeOf(corpus.at(-1)[0]) <= 8192);
  for (const [s, expected] of corpus) {
    assert.equal(client.validSong(s), expected, JSON.stringify(s)?.slice(0, 120));
    assert.equal(server.validSong(s), expected, JSON.stringify(s)?.slice(0, 120));
  }
  for (const [text, max, ok] of [['gece yürüyüşü', 24, true], ["İstanbul'da (remix) #2", 24, true], ['crème brûlée', 24, true], ['damla', 12, true],
    ['', 24, false], [' padded', 24, false], ['two  spaces', 24, false], ['x'.repeat(25), 24, false], ['şşşşşşşşşşşşş', 12, false], ['привет', 24, false], ['<script>', 24, false], ['emoji ♥', 24, false], ['tab\tbed', 24, false]]) {
    assert.equal(client.textAllowed(text, max), ok, text);
    assert.equal(server.textAllowed(text, max), ok, text);
  }
});
test('the blocklist catches slurs in both languages and leaves innocent words alone', () => {
  const { blocked } = harness().handler;
  for (const bad of ['NIGGER song', 'n1gg3r', 'fag', 'ibne', 'orospu çocuğu', 'Siktir git', 'amk', 'piç', 'yarrak', 'faggot remix', 'r e t a r d']) assert.equal(blocked(bad), true, bad);
  for (const fine of ['şık bir şarkı', 'kaşık', 'got it', 'niger river', 'scunthorpe', 'pic of the day', 'sikke', 'gece yürüyüşü', 'damla', 'fagus tree', 'cocktail', 'class']) assert.equal(blocked(fine), false, fine);
});

// *-*-*-*-*-*-*-*-*-*-*-* save *-*-*-*-*-*-*-*-*-*-*-*
test('a pressed tune lands privately under tunes/v1/ with nothing about the person', async () => {
  const h = harness();
  const r = await save(h, tune(), { ip: '203.0.113.9' });
  assert.equal(r.code, 201); assert.equal(r.body.ok, true); assert.match(r.body.id, /^[A-Za-z0-9_-]{11}$/);
  const [[pathname, file]] = [...h.blob.files];
  assert.match(pathname, /^tunes\/v1\/songs\/\d{13}-[A-Za-z0-9_-]{11}-[A-Za-z0-9_-]+\.json$/);
  assert.equal(file.options.access, 'private'); assert.equal(file.options.addRandomSuffix, false);
  const record = JSON.parse(file.body);
  assert.deepEqual(Object.keys(record).sort(), ['created', 'id', 'name', 'song', 'title', 'v']);
  assert.deepEqual(record.song, song()); assert.equal(record.title, 'gece yürüyüşü');
  assert.ok(!file.body.includes('203.0.113.9')); assert.ok(!pathname.includes('203.0.113.9'));
  assert.equal(h.handler.parseSong(pathname).title, 'gece yürüyüşü');
});
test('save refuses bad text, bad songs, extra fields, slurs and oversize bodies', async () => {
  const h = harness();
  const big = song(); big.tracks[0].n = Array.from({ length: 200 }, (_, i) => [i % 16, i % 11, 1]);
  for (const body of [null, [], 'x', {}, { ...tune(), extra: 1 }, { title: 'a', name: 'b' }, tune('', 'damla'), tune('a'.repeat(25)), tune('ok', 'a'.repeat(13)),
    tune('<b>hi</b>'), tune('hi', 'dam\nla'), tune(' hi'), tune('hi', 'damla '), tune('privet привет'), tune('fag remix'), tune('nice', 'ibne'),
    tune('ok', 'ok', { ...song(), bpm: 400 }), tune('ok', 'ok', big)]) {
    const r = await save(h, body);
    assert.equal(r.code, 400, JSON.stringify(body)?.slice(0, 80));
  }
  assert.equal((await save(h, tune(), { headers: { 'content-type': 'text/plain' } })).code, 415);
  assert.equal((await save(h, tune(), { headers: { 'content-length': '20000' } })).code, 413);
  assert.equal((await save(h, 'x'.repeat(13000))).code, 413);
  assert.equal((await save(h, '{not json')).code, 400);
  const broken = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(n) { this.code = n; return this; }, json(v) { this.body = v; return this; } };
  await h.handler({ method: 'POST', query: {}, headers: { host: 'dewcade.test', 'content-type': 'application/json' }, get body() { throw new SyntaxError('bad json'); } }, broken);
  assert.equal(broken.code, 400, 'a body the platform cannot parse is a 400, not an outage');
  assert.equal(h.blob.files.size, 0);
  assert.equal((await save(h, JSON.stringify(tune()))).code, 201, 'a string body is parsed when the platform did not');
});
test('requests from another origin are refused, same host and no origin are fine', async () => {
  const h = harness();
  assert.equal((await save(h, tune(), { headers: { origin: 'https://evil.example' } })).code, 403);
  assert.equal((await h.request('GET', { headers: { origin: 'https://evil.example' } })).code, 403);
  assert.equal((await save(h, tune(), { headers: { origin: 'https://dewcade.test' } })).code, 201);
  assert.equal((await h.request('GET')).code, 200);
  assert.equal((await h.request('DELETE')).code, 405);
  assert.equal((await save(h, tune(), { query: { action: 'delete' } })).code, 404);
});

// *-*-*-*-*-*-*-*-*-*-*-* list, play, vote, report *-*-*-*-*-*-*-*-*-*-*-*
test('the shelf lists newest first, pages with a cursor and is cached for ten seconds', async () => {
  const h = harness();
  for (let i = 0; i < 30; i++) { assert.equal((await save(h, tune('tune ' + i), { ip: 'maker-' + i })).code, 201); h.advance(1000); }
  const first = await h.request('GET', { query: { sort: 'new' } });
  assert.equal(first.code, 200); assert.equal(first.body.songs.length, 24); assert.equal(first.body.songs[0].title, 'tune 29'); assert.equal(first.body.next, '24');
  assert.deepEqual(Object.keys(first.body.songs[0]).sort(), ['created', 'hearts', 'id', 'name', 'title']);
  const second = await h.request('GET', { query: { sort: 'new', cursor: '24' } });
  assert.equal(second.body.songs.length, 6); assert.equal(second.body.songs.at(-1).title, 'tune 0'); assert.equal(second.body.next, null);
  const lists = h.blob.calls.list;
  await h.request('GET', { query: { sort: 'top' } });
  assert.equal(h.blob.calls.list, lists, 'served from the kept index');
  h.advance(10001); await h.request('GET');
  assert.ok(h.blob.calls.list > lists, 'index rebuilt after ten seconds');
  for (const query of [{ sort: 'old' }, { cursor: '-1' }, { cursor: 'abc' }, { sort: ['new'] }]) assert.equal((await h.request('GET', { query })).code, 400);
});
test('a song plays from its id, hearts count once per device and top follows hearts', async () => {
  const h = harness();
  const a = (await save(h, tune('first'), { ip: 'a' })).body.id; h.advance(1000);
  const b = (await save(h, tune('second'), { ip: 'b' })).body.id;
  const got = await h.request('GET', { query: { id: a } });
  assert.equal(got.code, 200); assert.equal(got.body.title, 'first'); assert.deepEqual(got.body.song, song());
  assert.equal((await h.request('GET', { query: { id: 'AAAAAAAAAAA' } })).code, 404);
  assert.equal((await h.request('GET', { query: { id: '../secret' } })).code, 400);
  const vote = (id, device, ip = 'v') => h.request('POST', { query: { action: 'vote' }, body: { id, device }, ip });
  assert.deepEqual((await vote(a, 'device-one-123456')).body, { ok: true, hearts: 1 });
  assert.deepEqual((await vote(a, 'device-one-123456')).body, { ok: true, hearts: 1 }, 'same device, same heart');
  assert.deepEqual((await vote(a, 'device-two-123456')).body, { ok: true, hearts: 2 });
  assert.equal([...h.blob.files.keys()].filter(k => k.startsWith('tunes/v1/votes/')).length, 2);
  assert.ok([...h.blob.files.keys()].every(k => !k.includes('device-one')), 'device tokens are stored only as hashes');
  h.advance(10001);
  const top = await h.request('GET', { query: { sort: 'top' } });
  assert.deepEqual(top.body.songs.map(s => [s.title, s.hearts]), [['first', 2], ['second', 0]]);
  const fresh = await h.request('GET', { query: { sort: 'new' } });
  assert.deepEqual(fresh.body.songs.map(s => s.title), ['second', 'first']);
  for (const body of [{ id: a }, { id: a, device: 'short' }, { id: 'nope', device: 'device-one-123456' }, { id: a, device: 'device-one-123456', extra: 1 }]) assert.equal((await h.request('POST', { query: { action: 'vote' }, body })).code, 400);
  assert.equal((await vote('BBBBBBBBBBB', 'device-one-123456')).code, 404);
  void b;
});
test('three reports from three devices hide a song from the shelf and from play', async () => {
  const h = harness();
  const id = (await save(h, tune('loud one'))).body.id;
  const report = (device, ip) => h.request('POST', { query: { action: 'report' }, body: { id, device }, ip });
  assert.deepEqual((await report('reporter-aaaaaaaa1', 'r1')).body, { ok: true });
  assert.deepEqual((await report('reporter-aaaaaaaa1', 'r1')).body, { ok: true });
  await report('reporter-aaaaaaaa2', 'r2');
  assert.equal((await h.request('GET')).body.songs.length, 1, 'two distinct reports are not enough');
  await report('reporter-aaaaaaaa3', 'r3');
  assert.equal((await h.request('GET')).body.songs.length, 0);
  assert.equal((await h.request('GET', { query: { id } })).code, 404);
  h.advance(10001);
  assert.equal((await h.request('GET')).body.songs.length, 0, 'still hidden after the index is rebuilt from storage');
  assert.equal((await report('reporter-aaaaaaaa4', 'r4')).code, 404);
});
test('stored names that break the rules are skipped when listing', async () => {
  const h = harness();
  await save(h, tune('kept'));
  const enc = v => Buffer.from(JSON.stringify(v)).toString('base64url');
  for (const name of [`tunes/v1/songs/${9999999999999 - 1}-AAAAAAAAAAA-${enc(['<x>', 'a'])}.json`, `tunes/v1/songs/${9999999999999 - 2}-BBBBBBBBBBB-${enc(['ibne', 'a'])}.json`,
    `tunes/v1/songs/0000000000000-CCCCCCCCCCC-${enc(['future', 'a'])}.json`, 'tunes/v1/songs/garbage.json', `results/v1/x.json`]) h.blob.files.set(name, { body: '{}', options: {} });
  h.advance(10001);
  assert.deepEqual((await h.request('GET')).body.songs.map(s => s.title), ['kept']);
});

// *-*-*-*-*-*-*-*-*-*-*-* limits and failures *-*-*-*-*-*-*-*-*-*-*-*
test('saving is rate limited per address in memory, with bounded hashed keys', async () => {
  const h = harness();
  for (let i = 0; i < 3; i++) assert.equal((await save(h, tune('t' + i))).code, 201);
  const slow = await save(h, tune('t4'));
  assert.equal(slow.code, 429); assert.equal(slow.headers['Retry-After'], '60');
  assert.equal((await save(h, tune('other'), { ip: '198.51.100.1' })).code, 201, 'another address is not slowed');
  for (let i = 0; i < 1010; i++) await h.request('POST', { query: { action: 'vote' }, body: { id: 'AAAAAAAAAAA', device: 'device-one-123456' }, ip: '10.0.' + i });
  const rates = h.rateMap();
  assert.ok(rates.size <= 1000);
  assert.ok([...rates.keys()].every(k => !k.includes('192.0.2.7') && /^[a-f0-9]{64}$/.test(k)));
  h.advance(60001);
  assert.equal((await save(h, tune('t5'))).code, 201);
  assert.equal(h.rateMap().size, 1, 'old windows are forgotten');
});
test('storage failures answer with a generic error', async () => {
  const h = harness(); h.blob.fail();
  for (const r of [await h.request('GET'), await save(h), await h.request('GET', { query: { id: 'AAAAAAAAAAA' } })]) { assert.equal(r.code, 503); assert.deepEqual(r.body, { error: 'tunes unavailable' }); }
});
