// Runs the real Worker handlers with socket/storage doubles, not a Cloudflare integration test.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
const source = (await readFile(new URL('../relay/worker.js', import.meta.url), 'utf8')).replace(
  "import { DurableObject } from 'cloudflare:workers';",
  'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }'
);
const { Room, Lobby } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
function socket(role, id = '1234abcd') {
  let attachment = { role, id };
  return { readyState: 1, sent: [], closed: [],
    serializeAttachment(a) { attachment = structuredClone(a); },
    deserializeAttachment() { return structuredClone(attachment); },
    send(s) { this.sent.push(s); }, close(...args) { this.closed.push(args); }
  };
}
function room() {
  const host = socket('host'), guest = socket('guest');
  const ctx = { getWebSockets(tag) { return tag === 'host' ? [host] : tag === 'guest' || tag === 'g:1234abcd' ? [guest] : []; } };
  return { host, guest, worker: new Room(ctx, {}) };
}
test('legacy game, chat, rtc and new game envelopes keep their wire format', () => {
  const { host, guest, worker } = room();
  for (const msg of [{t:'hello',name:'Ada'}, {t:'in',a:'L',n:1}, {t:'chat',m:'merhaba'}, {t:'rtc',on:true}, {t:'game-data',game:'boop',epoch:1,payload:{kind:'paddle',y:80}}]) {
    const text = JSON.stringify(msg); worker.webSocketMessage(guest, text);
    assert.equal(host.sent.at(-1), '1234abcd\n' + text);
  }
  for (const msg of [{t:'state',s:{score:10}}, {t:'game-switch',game:'wiggle',epoch:2}, {t:'rtc',d:{type:'offer',sdp:'example'}}]) {
    const text = JSON.stringify(msg); worker.webSocketMessage(host, '1234abcd\n' + text);
    assert.equal(guest.sent.at(-1), text);
  }
  worker.webSocketMessage(host, '!1234abcd');
  assert.equal(guest.closed.at(-1)[0], 4005);
});
test('null, arrays, primitive, malformed and unauthorized control payloads are dropped', () => {
  const { host, guest, worker } = room();
  for (const text of ['null','[]','42','"hello"','{','{}','{"t":"game-switch","game":"boop"}','{"t":"state"}']) worker.webSocketMessage(guest, text);
  assert.deepEqual(host.sent, []);
  for (const text of ['1234abcd\nnull','1234abcd\n[]','bad\n{"t":"ping"}','1234abcd\n{"t":"unknown"}']) worker.webSocketMessage(host,text);
  assert.deepEqual(guest.sent, []);
});
test('oversize text uses UTF-8 byte limits and binary closes unsupported', () => {
  for (const text of ['x'.repeat(65537), 'ş'.repeat(32769)]) {
    const { guest, worker } = room(); worker.webSocketMessage(guest, text); assert.equal(guest.closed[0][0],1009);
  }
  const { guest, worker } = room(); worker.webSocketMessage(guest, new ArrayBuffer(1)); assert.equal(guest.closed[0][0],1003);
});
test('guest flood is stopped, and rate accounting survives object recreation', () => {
  const { host, guest, worker } = room();
  for (let n=0;n<200;n++) worker.webSocketMessage(guest,'{"t":"ping"}');
  const again = new Room(worker.ctx, {});
  again.webSocketMessage(guest,'{"t":"ping"}');
  assert.equal(guest.closed.at(-1)[0],1008);
  assert.equal(host.sent.length,200);
});
test('host allowance supports a 13-recipient snapshot burst', () => {
  const { host, guest, worker } = room();
  for(let n=0;n<13*31;n++) worker.webSocketMessage(host,'1234abcd\n{"t":"state","s":{"score":10}}');
  assert.equal(host.closed.length,0); assert.equal(guest.sent.length,403);
});
test('role must be explicit before any socket is allocated', async () => {
  const { worker } = room();
  for (const role of ['', 'admin']) assert.equal((await worker.fetch(new Request('https://relay/r/ABCD?role='+role))).status,400);
});
test('lobby body rejects null/arrays and bounds declared and streamed UTF-8 bodies', async () => {
  const worker = new Lobby({},{});
  const post = (body,headers={}) => worker.fetch(new Request('https://relay/live',{method:'POST',body,headers}));
  for(const body of ['null','[]','42','{']) assert.equal((await post(body)).status,400);
  assert.equal((await post('{}',{'Content-Length':'4097'})).status,413);
  assert.equal((await post('ş'.repeat(2049))).status,413);
  const valid = await post(JSON.stringify({id:'abcdefgh',who:'Ada + Bora',score:10,rows:1}));
  assert.equal(valid.status,200); assert.equal((await valid.json()).live[0].score,10);
  const matching = await post(JSON.stringify({id:'abcdefgh',match:true})); assert.equal(matching.status,200);
});
