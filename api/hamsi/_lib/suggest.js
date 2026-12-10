// *-*-*-*-*-*-*-*-*-*-*-* hamsi: answer completion *-*-*-*-*-*-*-*-*-*-*-*
// Suggestions come from a spoiler-safe pool: every answer (names and aliases) of every question of the
// same kind (films with films, footballers with footballers, places with places), so a suggestion never
// tells whether it belongs to this question. A question whose own answers would make up more than half
// of its pool gets no suggestions at all. Ranking uses only how well the text matches, then length, then
// the alphabet; never rarity. Matching uses hamsilyon's fold (game.js).
import { questions, fold } from './game.js';
import { readToken } from './play.js';

const MAX = 6, MIN_Q = 2, MAX_Q = 40, SAFE_SHARE = 0.5, WINDOW = 10000, PER_WINDOW = 40;

// known families by kind; families the bank grows later fall back to their own size or their text
const TYPES = {
  film: ['trfilm', 'film', 'yonetmen', 'tr_film', 'sener', 'cmylmz', 'dicaprio', 'nolan', 'tarantino', 'pixar', 'disney', 'ghibli', 'mcu', 'oscar'],
  footballer: ['kulup', 'trkulup', 'tr_futbolcu'],
  music: ['trmuzik', 'muzik', 'tr_sarkici', 'tr_grup'],
  series: ['kanal', 'trkanal', 'tr_dizi'],
  character: ['evren', 'dizi', 'got', 'simpsons', 'hp', 'starwars', 'pokemon', 'yunan_tanri'],
  place: ['sehir', 'kita', 'ulke', 'baskent', 'il', 'ilce'],
  book: ['yazar'],
  person: ['odul', 'nobel', 'nobel_edebiyat', 'cumhurbaskani', 'nba', 'f1'],
  animal: ['kopek', 'kedi'],
  food: ['tr_yemek', 'peynir', 'kokteyl']
};
const TYPE_OF = new Map(Object.entries(TYPES).flatMap(([type, list]) => list.map(family => [family, type])));
const BY_TEXT = [[/karakter/, 'character'], [/futbolcu/, 'footballer'], [/şarkı|albüm|müzik grubu|şarkıcı/, 'music'], [/dizisi/, 'series'], [/film/, 'film'], [/şehir|ülke|başkent|ilçe|\bili\b|\bilini\b/, 'place'], [/eseri|kitab|roman/, 'book'], [/kazanmış|sürücü|oyuncu|cumhurbaşkan/, 'person']];

const sizes = new Map();
for (const item of questions) { sizes.set(item.family, (sizes.get(item.family) || 0) + 1); }
function typeOf(item) {
  if (TYPE_OF.has(item.family)) { return TYPE_OF.get(item.family); }
  if (sizes.get(item.family) >= 3) { return 'family:' + item.family; }
  const text = item.text.toLocaleLowerCase('tr-TR');
  for (const [pattern, type] of BY_TEXT) { if (pattern.test(text)) { return type; } }
  return 'family:' + item.family;
}

// pools are built once per cold start: kind -> [{ name, labels: [folded name and aliases] }]
const kindOf = new Map(), pools = new Map();
for (const item of questions) {
  const kind = typeOf(item);
  kindOf.set(item.id, kind);
  let pool = pools.get(kind);
  if (!pool) { pool = new Map(); pools.set(kind, pool); }
  for (const answer of item.answers) {
    const key = fold(answer.name);
    let entry = pool.get(key);
    if (!entry) { entry = { name: answer.name, labels: new Set([key]) }; pool.set(key, entry); }
    for (const alias of answer.aliases) { const label = fold(alias); if (label.length >= 2) { entry.labels.add(label); } }
  }
}
const lists = new Map([...pools].map(([kind, pool]) => [kind, [...pool].map(([key, entry]) => ({ name: entry.name, key, labels: [...entry.labels].filter(label => label !== key) }))]));
const safe = new Map(questions.map(item => [item.id, item.answers.length / lists.get(kindOf.get(item.id)).length <= SAFE_SHARE]));

// for tests and tooling: which pool a question draws from, and whether it offers suggestions
export function poolFor(id) { const kind = kindOf.get(id); return kind ? { kind, names: lists.get(kind).map(entry => entry.name), safe: safe.get(id) } : null; }

// the name itself first, then other names it goes by: a prefix, then a word inside, then anywhere
function rankOf(label, q, alias) {
  if (label.startsWith(q)) { return alias ? 1 : 0; }
  if (label.includes(' ' + q)) { return alias ? 3 : 2; }
  return q.length >= 3 && label.includes(q) ? 4 : 9;
}
export function search(list, typed) {
  const q = fold(typed), found = [];
  if (q.length < MIN_Q) { return []; }
  for (const entry of list) {
    let rank = rankOf(entry.key ?? fold(entry.name), q, false);
    for (const label of entry.labels || []) { if (rank <= 1) { break; } rank = Math.min(rank, rankOf(label, q, true)); }
    if (rank < 9) { found.push([rank, entry.name]); }
  }
  found.sort((a, b) => a[0] - b[0] || a[1].length - b[1].length || a[1].localeCompare(b[1], 'tr'));
  return found.slice(0, MAX).map(hit => hit[1]);
}

// cheap per-instance limit: one run may ask 40 times in 10 seconds
const hits = new Map();
function allowed(id, now) {
  const seen = hits.get(id);
  if (!seen || now - seen.at > WINDOW) {
    if (hits.size >= 5000) { hits.delete(hits.keys().next().value); }
    hits.set(id, { at: now, n: 1 });
    return true;
  }
  seen.n++;
  return seen.n <= PER_WINDOW;
}

// POST {token, q}: at most 6 names, nothing about tiers or whether they count
export function suggest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) { return [400, { error: 'Geçersiz istek.' }]; }
  const run = readToken(body.token);
  if (!run) { return [404, { error: 'Oyun bulunamadı.' }]; }
  const now = Date.now();
  if (!run.endsAt || run.results.length >= run.ids.length || now > run.endsAt + 2000) { return [409, { error: 'Önce turu başlat.' }]; }
  if (typeof body.q !== 'string' || body.q.length > MAX_Q) { return [400, { error: 'Geçersiz istek.' }]; }
  if (fold(body.q).length < MIN_Q) { return [200, { suggestions: [] }]; }
  if (!allowed(run.id, now)) { return [429, { error: 'Biraz yavaş.' }]; }
  const id = run.ids[run.results.length];
  if (!safe.get(id)) { return [200, { suggestions: [] }]; }
  return [200, { suggestions: search(lists.get(kindOf.get(id)), body.q) }];
}
