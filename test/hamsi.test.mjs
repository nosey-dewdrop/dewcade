// hamsi server: the stateless run (start, begin, answer), the server clock, signed tokens,
// Turkish matching and the Vercel handler. node --test test/hamsi.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from '../api/hamsi/_lib/play.js';
import { questions, question, matchAnswer, fold, selectQuestions, dayKey } from '../api/hamsi/_lib/game.js';
import { suggest, poolFor } from '../api/hamsi/_lib/suggest.js';
import handler from '../api/hamsi/[action].js';
import { createDevServer } from '../tools/dev-server.mjs';

const top = id => question(id).answers.find(answer => answer.score === 100).name;
const begin = game => play('begin', { token: game.token })[1].game;

test('the bank is at least the full hamsilyon bank (it only grows)', () => {
  assert.ok(questions.length >= 263, String(questions.length));
  assert.equal(new Set(questions.map(item => item.id)).size, questions.length, 'question ids are unique');
  assert.ok(questions.every(item => item.answers.length >= 5));
  assert.equal(selectQuestions(dayKey()).length, 7);
  assert.deepEqual(selectQuestions('2026-12-10'), selectQuestions('2026-12-10'));
  assert.equal(new Set(selectQuestions('2026-12-10').map(id => question(id).family)).size, 7);
});

test('a daily run from start to the last answer, then nothing more', () => {
  let [status, game] = play('start', { mode: 'daily' });
  assert.equal(status, 200);
  assert.equal(game.mode, 'daily');
  assert.equal(game.total, 7);
  assert.equal(game.endsAt, null);
  assert.equal(game.question.answers, undefined, 'answers never leave the server');
  assert.equal(play('answer', { token: game.token, answer: 'x' })[0], 409, 'no answer before begin');
  for (let round = 0; round < 7; round++) {
    game = begin(game);
    assert.ok(game.endsAt > Date.now() && game.endsAt <= Date.now() + 25000);
    const again = begin(game);
    assert.equal(again.endsAt, game.endsAt, 'begin twice does not reset the clock');
    const rejected = play('answer', { token: game.token, answer: 'zzzzqqqq' })[1];
    assert.equal(rejected.error, 'Bu cevap listede yok.');
    assert.equal(rejected.game.results.length, round);
    game = play('answer', { token: game.token, answer: top(game.question.id) })[1].game;
    assert.equal(game.results.length, round + 1);
    assert.equal(game.results[round].tier, 4);
    assert.equal(game.results[round].common.length, 5);
    assert.equal(game.results[round].rare.length, 5);
  }
  assert.equal(game.score, 700);
  assert.equal(game.question, null);
  assert.equal(play('begin', { token: game.token })[1].game.endsAt, null);
  assert.equal(play('answer', { token: game.token, answer: 'x' })[0], 409);
});

test('practice runs get their own questions; a pass scores zero', () => {
  const first = play('start', { mode: 'practice' })[1], second = play('start', { mode: 'practice' })[1];
  assert.equal(first.mode, 'practice');
  assert.notEqual(first.id, second.id);
  assert.equal(play('start', { mode: 'anything' })[1].mode, 'daily');
  const game = play('answer', { token: begin(first).token, answer: '', skip: true })[1].game;
  assert.equal(game.results[0].score, 0);
  assert.equal(game.results[0].tier, -1);
  assert.equal(game.results[0].reason, 'Pas geçildi');
});

test('a room seed gives two players the same practice set and nothing else in common', () => {
  const ids = token => JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8')).ids;
  const a = play('start', { mode: 'practice', seed: 'roomseed42' })[1], b = play('start', { mode: 'practice', seed: 'roomseed42' })[1];
  assert.deepEqual(ids(a.token), ids(b.token), 'same seven questions');
  assert.equal(a.question.id, b.question.id);
  assert.notEqual(a.id, b.id, 'each player keeps an own run');
  assert.notDeepEqual(ids(play('start', { mode: 'practice', seed: 'otherseed7' })[1].token), ids(a.token));
  // a bad seed is ignored (random set); the daily never takes a seed
  for (const seed of ['short', 'NOT-lowercase-ok', 'x'.repeat(33), 42, { a: 1 }]) {
    const c = play('start', { mode: 'practice', seed })[1], d = play('start', { mode: 'practice', seed })[1];
    assert.notDeepEqual(ids(c.token), ids(d.token), 'invalid seed ' + JSON.stringify(seed) + ' must not pin the set');
  }
  assert.deepEqual(ids(play('start', { mode: 'daily', seed: 'roomseed42' })[1].token), selectQuestions(dayKey()));
});

test('the clock is the server\'s: a late answer is a timeout, whatever it says', t => {
  let game = begin(play('start', { mode: 'practice' })[1]);
  const real = Date.now();
  t.mock.method(Date, 'now', () => real + 25001);
  game = play('answer', { token: game.token, answer: top(game.question.id) })[1].game;
  assert.equal(game.results[0].score, 0);
  assert.equal(game.results[0].reason, 'Süre doldu');
  assert.equal(game.endsAt, null);
});

test('tampered, forged and oversized tokens are refused', () => {
  const game = begin(play('start', { mode: 'daily' })[1]);
  const [body, mark] = game.token.split('.');
  const run = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  run.results = Array.from({ length: 6 }, () => ({ question: 'x', answer: 'x', score: 100, tier: 4, reason: null, poolSize: 1, common: [], rare: [] }));
  const forged = Buffer.from(JSON.stringify(run)).toString('base64url') + '.' + mark;
  for (const token of [forged, game.token + 'x', body + '.' + mark.slice(1), 'uydurma.jeton', body, '', 'a'.repeat(20001), null, 42]) {
    assert.equal(play('begin', { token })[0], 404, String(token).slice(0, 30));
    assert.equal(play('answer', { token, answer: 'x' })[0], 404);
  }
  assert.equal(play('answer', { token: game.token, answer: 'a'.repeat(101) })[0], 400);
  assert.equal(play('answer', { token: game.token, answer: 7 })[0], 400);
  assert.equal(play('start', null)[0], 400);
  assert.equal(play('start', [])[0], 400);
  assert.equal(play('nope', { token: game.token })[0], 404);
});

test('matching: Turkish folding, apostrophes, aliases, one-letter correction', () => {
  const il = question('il'), element = question('element');
  for (const typed of ['İstanbul', 'istanbul', 'ISTANBUL', 'Istanbul']) { assert.equal(matchAnswer(il, typed).answer?.name, 'İstanbul', typed); }
  assert.equal(matchAnswer(il, 'sanliurfa').answer?.name, 'Şanlıurfa');
  assert.equal(matchAnswer(il, 'IGDIR').answer?.name, 'Iğdır');
  assert.equal(matchAnswer(il, "Sivas'ta").answer?.name, 'Sivas');
  assert.equal(matchAnswer(il, 'Sivas’ta').answer?.name, 'Sivas');
  assert.equal(matchAnswer(il, 'Antep').answer?.name, 'Gaziantep');
  assert.equal(matchAnswer(il, 'Urfa (il)').answer?.name, 'Şanlıurfa');
  assert.equal(matchAnswer(element, 'Au').answer?.name, 'Altın');
  assert.deepEqual(matchAnswer(il, 'Ankaraa'), { correction: 'Ankara' });
  assert.deepEqual(matchAnswer(il, 'Ank'), {}, 'short typos get no suggestion');
  assert.deepEqual(matchAnswer(il, 'Atlantis'), {});
  assert.equal(fold('Çığ Şöğüt'), 'cig sogut');
  // the correction is a suggestion only: the run does not move until the real name is sent
  let game = begin(play('start', { mode: 'practice' })[1]);
  const name = question(game.question.id).answers.find(answer => fold(answer.name).length >= 6).name;
  const typo = name.slice(0, -1) + (name.endsWith('q') ? 'w' : 'q');
  const out = play('answer', { token: game.token, answer: typo })[1];
  if (out.correction) { assert.equal(out.game.results.length, 0); }
  game = play('answer', { token: game.token, answer: name })[1].game;
  assert.equal(game.results.length, 1);
  assert.ok(game.results[0].score > 0);
});

// a live round on a chosen question: sign a practice run whose first question is that one
import { createHmac } from 'node:crypto';
function roundOn(id) {
  const run = { id: 'test-' + id + '-' + Math.random(), day: dayKey(), mode: 'practice', ids: [id, ...selectQuestions('x').filter(other => other !== id).slice(0, 6)], results: [], endsAt: Date.now() + 25000 };
  const body = Buffer.from(JSON.stringify(run)).toString('base64url');
  return body + '.' + createHmac('sha256', process.env.HAMSILYON_SECRET || 'yalniz-yerel-gelistirme').update(body).digest('base64url');
}
const kindOf = family => questions.filter(item => item.family === family);

test('suggest: valid token, a live round, 2 to 40 characters, at most 6 plain names', () => {
  const fresh = play('start', { mode: 'practice' })[1];
  assert.equal(suggest({ token: fresh.token, q: 'ka' })[0], 409, 'no suggestions before the round starts');
  assert.equal(suggest({ token: 'forged.token', q: 'ka' })[0], 404);
  assert.equal(suggest(null)[0], 400);
  const token = roundOn(kindOf('il')[0].id);
  assert.deepEqual(suggest({ token, q: 'a' })[1], { suggestions: [] });
  assert.equal(suggest({ token, q: 'a'.repeat(41) })[0], 400);
  assert.equal(suggest({ token, q: 7 })[0], 400);
  const [status, out] = suggest({ token, q: 'ka' });
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(out), ['suggestions']);
  assert.ok(out.suggestions.length > 0 && out.suggestions.length <= 6);
  assert.ok(out.suggestions.every(name => typeof name === 'string'), 'names only: no tier, no score, no validity');
});

test('suggest: Turkish folding and aliases find the name', () => {
  const token = roundOn('il');
  assert.ok(suggest({ token, q: 'sanli' })[1].suggestions.includes('Şanlıurfa'));
  assert.ok(suggest({ token, q: 'IGD' })[1].suggestions.includes('Iğdır'));
  assert.ok(suggest({ token, q: 'antep' })[1].suggestions.includes('Gaziantep'));
  // a name that starts with the text comes before one that only matches through another name
  const film = suggest({ token: roundOn(kindOf('film')[0].id), q: 'the' })[1].suggestions;
  assert.ok(film.length && film.every(name => fold(name).startsWith('the')), film.join(', '));
});

test('suggest: spoiler-safe pools mix in other questions and never depend on this one', () => {
  const films = kindOf('film');
  assert.ok(films.length >= 2);
  const [a, b] = films, pa = poolFor(a.id), pb = poolFor(b.id);
  assert.equal(pa.kind, pb.kind);
  assert.deepEqual(pa.names, pb.names, 'two questions of a kind share one pool');
  for (const item of questions) {
    const pool = poolFor(item.id);
    const own = new Set(item.answers.map(answer => answer.name));
    const folded = new Set(pool.names.map(fold));
    assert.ok(item.answers.every(answer => folded.has(fold(answer.name))), item.id + ' pool holds its answers (one spelling per folded name)');
    if (pool.safe) { assert.ok(own.size / pool.names.length <= 0.5, item.id + ' answers are a minority of its pool'); }
  }
  // the same prefix gives the same list on two different film questions
  assert.deepEqual(suggest({ token: roundOn(a.id), q: 'ba' })[1], suggest({ token: roundOn(b.id), q: 'ba' })[1]);
  // and that list holds films that are not answers to the first question
  const own = new Set(a.answers.map(answer => answer.name));
  const pool = poolFor(a.id).names.filter(name => !own.has(name));
  assert.ok(pool.length > own.size, 'most of the pool is other films');
  // a kind with no safe pool gives nothing rather than the answer list
  const element = questions.find(item => item.family === 'element');
  assert.equal(poolFor(element.id).safe, false);
  assert.deepEqual(suggest({ token: roundOn(element.id), q: 'al' })[1], { suggestions: [] });
});

test('suggest: a cheap rate limit per run', () => {
  const token = roundOn('ulke');
  let status = 200, n = 0;
  while (status === 200 && n < 60) { status = suggest({ token, q: 'tu' })[0]; n++; }
  assert.equal(status, 429);
  assert.equal(n, 41);
});

function call({ method = 'POST', action = 'start', body = { mode: 'practice' }, headers = { host: 'dewcade.test' } } = {}) {
  const res = { statusCode: 0, headers: {}, body: null };
  res.setHeader = (key, value) => { res.headers[key.toLowerCase()] = value; return res; };
  res.status = code => { res.statusCode = code; return res; };
  res.json = data => { res.body = data; return res; };
  handler({ method, headers, query: { action }, body }, res);
  return res;
}
test('handler: POST only, same origin, known actions, no-store', () => {
  const ok = call();
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.headers['cache-control'], 'no-store');
  assert.equal(ok.headers['x-content-type-options'], 'nosniff');
  assert.ok(ok.body.token);
  assert.equal(call({ headers: { host: 'dewcade.test', origin: 'https://dewcade.test' } }).statusCode, 200);
  assert.equal(call({ method: 'GET' }).statusCode, 405);
  assert.equal(call({ method: 'GET' }).headers.allow, 'POST');
  assert.equal(call({ headers: { host: 'dewcade.test', origin: 'https://evil.test' } }).statusCode, 403);
  assert.equal(call({ headers: { host: 'dewcade.test', origin: 'null' } }).statusCode, 403);
  assert.equal(call({ action: 'admin' }).statusCode, 404);
  assert.equal(call({ action: ['start'] }).statusCode, 404);
  assert.equal(call({ body: '{"mode":"daily"}' }).body.mode, 'daily');
  assert.equal(call({ body: '{nope' }).statusCode, 400);
  assert.equal(call({ body: 'x'.repeat(40000) }).statusCode, 413);
  assert.equal(call({ action: 'begin', body: { token: 'bad.token' } }).statusCode, 404);
  assert.equal(call({ action: 'suggest', body: { token: 'bad.token', q: 'ab' } }).statusCode, 404);
  assert.deepEqual(call({ action: 'suggest', body: { token: roundOn('il'), q: 'ank' } }).body.suggestions.slice(0, 1), ['Ankara']);
});

test('dev server: static files and the API on one port, api sources stay private', async () => {
  const server = createDevServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const page = await fetch(base + '/');
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /text\/html/);
    assert.equal((await fetch(base + '/games/hamsi/index.js')).status, 200);
    for (const path of ['/api/hamsi/_lib/sorular.json', '/api/hamsi/[action].js', '/.git', '/node_modules/x', '/%2e%2e/etc/passwd']) {
      const response = await fetch(base + path), body = await response.text();
      assert.notEqual(response.status, 200, path);
      assert.ok(!/export default|"answers"|Türkiye/.test(body), path + ' leaked source or bank');
    }
    const start = await fetch(base + '/api/hamsi/start', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: '{"mode":"practice"}' });
    assert.equal(start.status, 200);
    assert.equal(start.headers.get('cache-control'), 'no-store');
    const game = await start.json();
    const begun = await (await fetch(base + '/api/hamsi/begin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: game.token }) })).json();
    assert.ok(begun.game.endsAt);
    const foreign = await fetch(base + '/api/hamsi/start', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.test' }, body: '{}' });
    assert.equal(foreign.status, 403);
  } finally { server.close(); }
});
