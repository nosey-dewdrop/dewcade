// hamsi (dewcade) stateless play, ported from hamsilyon lib/play.js (sha256 c3ac4970…).
// Differences: the import path, readToken() so suggest.js can check the same signature, and an
// optional practice seed so two players in a room get the same seven questions.
// *-*-*-*-*-*-*-*-*-*-*-* oyunun sunucu tarafı *-*-*-*-*-*-*-*-*-*-*-*
// sunucu hiçbir şey saklamaz: oyunun durumu imzalı bir jetonla tarayıcıda taşınır, her istekte doğrulanır
// aynı kod hem yerelde (server.js) hem vercel işlevinde (api/[action].js) çalışır
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { question, tiers, matchAnswer, fold, dayKey, selectQuestions } from './game.js';
const secret = process.env.HAMSILYON_SECRET || 'yalniz-yerel-gelistirme';
const ROUND_MS = 25000;

function sign(run) {
  const body = Buffer.from(JSON.stringify(run)).toString('base64url');
  return body + '.' + createHmac('sha256', secret).update(body).digest('base64url');
}
function open(token) {
  if (typeof token !== 'string' || token.length > 20000) { return null; }
  const [body, mark] = token.split('.');
  if (!body || !mark) { return null; }
  const expected = createHmac('sha256', secret).update(body).digest();
  const given = Buffer.from(mark, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) { return null; }
  try { return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { return null; }
}
function view(run) {
  const item = question(run.ids[run.results.length]);
  return { id: run.id, day: run.day, mode: run.mode, round: run.results.length, total: run.ids.length, endsAt: run.endsAt, now: Date.now(), results: run.results, question: item ? { id: item.id, text: item.text } : null, tiers, score: run.results.reduce((sum, result) => sum + result.score, 0), token: sign(run) };
}

// yol: start, begin, answer. dönen: [durum kodu, cevap]
export function play(action, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) { return [400, { error: 'Geçersiz istek.' }]; }
  if (action === 'start') {
    const mode = body.mode === 'practice' ? 'practice' : 'daily';
    const day = dayKey(), id = randomUUID();
    // a room seed only picks the practice questions; the run, its id and its token stay this player's own
    const seed = mode === 'practice' && typeof body.seed === 'string' && /^[a-z0-9]{8,32}$/.test(body.seed) ? 'room:' + body.seed : null;
    return [200, view({ id, day, mode, ids: selectQuestions(mode === 'daily' ? day : seed || id), results: [], endsAt: null })];
  }
  const run = open(body.token);
  if (!run) { return [404, { error: 'Oyun bulunamadı.' }]; }
  if (action === 'begin') {
    if (run.results.length < 7 && !run.endsAt) { run.endsAt = Date.now() + ROUND_MS; }
    return [200, { game: view(run) }];
  }
  if (action !== 'answer') { return [404, { error: 'Bulunamadı.' }]; }
  if (!run.endsAt || run.results.length === 7) { return [409, { error: 'Önce turu başlat.' }]; }
  if (typeof body.answer !== 'string' || body.answer.length > 100) { return [400, { error: 'Cevap en fazla 100 karakter olabilir.' }]; }
  const item = question(run.ids[run.results.length]);
  const expired = Date.now() >= run.endsAt;
  const match = expired || body.skip ? {} : matchAnswer(item, body.answer);
  if (!expired && !body.skip && !match.answer) {
    // reddedilen cevap sunucu kaydına düşer: havuzun eksiği buradan okunur
    if (body.answer.trim()) { console.log('RED', item.id, fold(body.answer).slice(0, 60)); }
    return [200, { correction: match.correction, error: match.correction ? undefined : 'Bu cevap listede yok.', game: view(run) }];
  }
  run.results.push({ question: item.text, answer: match.answer?.name || null, score: match.answer?.score || 0, tier: match.answer?.tier ?? -1, reason: expired ? 'Süre doldu' : body.skip ? 'Pas geçildi' : null, poolSize: item.answers.length, common: item.answers.slice(0, 5).map(answer => answer.name), rare: item.answers.slice(-5).map(answer => answer.name) });
  run.endsAt = null;
  return [200, { game: view(run) }];
}
// the signed run, or null; shared with suggest.js so there is one signature check
export function readToken(token) { return open(token); }
