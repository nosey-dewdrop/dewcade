// Versioned, unverified result envelopes. Never writes or reads legacy scores/.
const { list, put } = require('@vercel/blob');
const MODES = { bitbybit: ['solo', 'coop'], ucuca: ['solo', 'coop'], boop: ['rally', 'versus'], wiggle: ['garden'] };
const LEVELS = ['normal', 'easy', 'hard', 'mixed'];
const MAX_SCORE = 5000000, MAX_RATE_KEYS = 1000;
const cache = new Map(), rates = new Map();
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const clean = value => typeof value === 'string' ? value.replace(/[^\p{L}\p{N} +_.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 30) : '';
function category(value) {
  if (!plain(value) || typeof value.game !== 'string' || typeof value.mode !== 'string' || typeof value.difficulty !== 'string') return null;
  if (!Object.hasOwn(MODES, value.game) || !MODES[value.game].includes(value.mode)) return null;
  if (!(value.game === 'ucuca' ? ['tr', 'en'] : LEVELS).includes(value.difficulty)) return null;
  return `${value.game}/${value.mode}/${value.difficulty}`;
}
function validPlayers(players, game, mode) {
  if (!Array.isArray(players) || !players.length || players.length > 2 || players.some(name => typeof name !== 'string' || !clean(name))) return false;
  if (game === 'ucuca') return players.length === (mode === 'solo' ? 1 : 2);
  return mode === 'solo' || players.length === 2;
}
function version(value, query = false) {
  const raw = value.gameVersion === undefined ? 1 : value.gameVersion;
  const n = query && (raw === '1' || raw === '2') ? Number(raw) : raw;
  return n === 1 || (n === 2 && ['boop', 'wiggle'].includes(value.game)) ? n : null;
}
function parse(pathname, expectedCategory, expectedVersion) {
  try {
    if (typeof pathname !== 'string' || pathname.length > 600) return null;
    const match = /^results\/v([12])\/([^/]+)\/([^/]+)\/([^/]+)\/(\d{10})-(\d{1,13})-([A-Za-z0-9_-]+)\.json$/.exec(pathname);
    if (!match) return null;
    const [, versionText, game, mode, difficulty, inverse, time, encoded] = match;
    const gameVersion = version({ game, gameVersion: Number(versionText) });
    if (!gameVersion || (expectedVersion !== undefined && gameVersion !== expectedVersion)) return null;
    const group = category({ game, mode, difficulty });
    if (!group || (expectedCategory && group !== expectedCategory) || encoded.length > 512) return null;
    const raw = Buffer.from(encoded, 'base64url');
    if (raw.toString('base64url') !== encoded) return null;
    const players = JSON.parse(raw.toString('utf8'));
    const score = 9999999999 - Number(inverse), timestamp = Number(time);
    if (!validPlayers(players, game, mode) || players.some(name => clean(name) !== name)) return null;
    if (!Number.isSafeInteger(score) || score <= 0 || score > (game === 'ucuca' ? 1000 : MAX_SCORE) || !Number.isSafeInteger(timestamp) || timestamp <= 0 || timestamp > Date.now() + 300000) return null;
    return { score, timestamp: new Date(timestamp).toISOString(), players, verification: 'unverified', gameVersion };
  } catch { return null; }
}
function resultValue(value) {
  if (value === undefined) return 'finished';
  if (typeof value === 'string' && value.length <= 80) return value;
  const number = n => Number.isSafeInteger(n) && n >= 0 && n <= MAX_SCORE;
  if (Array.isArray(value) && value.length === 2 && value.every(number)) return value;
  if (plain(value) && Object.keys(value).length === 2 && number(value.rows) && number(value.together) && value.together <= value.rows) return { rows: value.rows, together: value.together };
  return null;
}
function allowed(ip, now) {
  // Best-effort per-instance throttling only; not distributed anti-cheat or identity.
  for (const [key, at] of rates) if (now - at >= 60000) rates.delete(key);
  if (rates.has(ip) && now - rates.get(ip) < 3000) return false;
  if (!rates.has(ip) && rates.size >= MAX_RATE_KEYS) rates.delete(rates.keys().next().value);
  rates.set(ip, now);
  return true;
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  }
  const input = req.method === 'GET' ? req.query : req.body;
  const group = category(input);
  if (!group) return res.status(400).json({ error: 'invalid category' });
  const gameVersion = version(input, req.method === 'GET');
  if (!gameVersion) return res.status(400).json({ error: 'invalid version' });
  const storageGroup = `v${gameVersion}/${group}`;
  try {
    if (req.method === 'GET') {
      const saved = cache.get(storageGroup);
      if (saved && Date.now() - saved.at < 15000) return res.status(200).json(saved.body);
      const out = await list({ prefix: `results/${storageGroup}/`, limit: 1000 });
      const seen = new Set();
      const top = (Array.isArray(out.blobs) ? out.blobs : []).map(blob => parse(blob?.pathname, group, gameVersion)).filter(Boolean)
        .sort((a, b) => b.score - a.score || a.timestamp.localeCompare(b.timestamp))
        .filter(record => {
          // Delimited names are ambiguous: use a sorted JSON tuple for the team.
          const key = JSON.stringify(record.players.map(name => name.toLowerCase()).sort());
          if (seen.has(key)) return false;
          seen.add(key); return true;
        }).slice(0, 100);
      const body = { game: input.game, gameVersion, mode: input.mode, difficulty: input.difficulty, verification: 'unverified', top, truncated: !!out.hasMore };
      // Valid categories form a finite whitelist, so cache cannot grow arbitrarily.
      cache.set(storageGroup, { at: Date.now(), body });
      return res.status(200).json(body);
    }
    const body = input;
    const result = resultValue(body.result);
    if (!Number.isSafeInteger(body.score) || body.score <= 0 || body.score > (body.game === 'ucuca' ? 1000 : MAX_SCORE) || !validPlayers(body.players, body.game, body.mode) || result === null || Buffer.byteLength(JSON.stringify(body), 'utf8') > 4096) return res.status(400).json({ error: 'invalid result' });
    const players = body.players.map(clean);
    const forwarded = req.headers?.['x-forwarded-for'];
    const ip = (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : 'unknown').slice(0, 128);
    const now = Date.now();
    if (!allowed(ip, now)) { res.setHeader('Retry-After', '3'); return res.status(429).json({ error: 'slow down' }); }
    const record = { game: body.game, gameVersion, mode: body.mode, difficulty: body.difficulty, players, result, score: body.score, timestamp: new Date(now).toISOString(), verification: 'unverified' };
    const file = `results/${storageGroup}/${String(9999999999 - body.score).padStart(10, '0')}-${now}-${Buffer.from(JSON.stringify(players)).toString('base64url')}.json`;
    await put(file, JSON.stringify(record), { access: 'private', addRandomSuffix: false, contentType: 'application/json' });
    cache.delete(storageGroup);
    return res.status(200).json({ ok: true, gameVersion, verification: 'unverified' });
  } catch { return res.status(503).json({ error: 'scores unavailable' }); }
};
module.exports.category = category;
module.exports.parse = parse;
