// *-*-*-*-*-*-*-*-*-*-*-* jukebox tunes *-*-*-*-*-*-*-*-*-*-*-*
// GET  /api/tunes?sort=new|top&cursor=N      -> { sort, songs:[{id,title,name,hearts,created}], next }
// GET  /api/tunes?id=ID                      -> { id, title, name, hearts, created, song }
// POST /api/tunes {title,name,song}          -> 201 { ok, id, created }
// POST /api/tunes?action=vote {id,device}    -> { ok, hearts }
// POST /api/tunes?action=report {id,device}  -> { ok }
// Same private Blob store as scores and results, under tunes/v1/. A song is one file whose
// name carries its time, id, title and maker, so listing never reads bodies. A heart or a
// report is one file per song and device (a random token kept on the device, stored only as
// a hash), so a repeated vote overwrites itself instead of counting twice. Nothing about the
// person is stored: no address, no account. Rate limits live only in this instance's memory.
const { list, put, get } = require('@vercel/blob');
const { createHash, randomBytes } = require('node:crypto');

const ROOT = 'tunes/v1/', SONGS = ROOT + 'songs/', VOTES = ROOT + 'votes/', REPORTS = ROOT + 'reports/';
const PAGE = 24, KEEP_MS = 10000, HIDE_AFTER = 3, BODY_LIMIT = 12288, MAX_RATE_KEYS = 1000, MAX_BODIES = 200;
const LIMITS = { save: [3, 60000], vote: [30, 60000], report: [6, 60000], read: [90, 60000] };

// *-*-*-*-*-*-*-*-*-*-*-* song rules (mirror of games/jukebox/song.js) *-*-*-*-*-*-*-*-*-*-*-*
const SCALE_IDS = ['major', 'minor', 'penta'], ROWS = [11, 8, 8, 3], KNOB_MAX = [3, 15, 15, 15, 15, 15];
const BPM_MIN = 70, BPM_MAX = 160, MAX_NOTES = 256, MAX_BYTES = 8192, TITLE_MAX = 24, NAME_MAX = 12;
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const keysAre = (o, names) => { const k = Object.keys(o); return k.length === names.length && names.every(x => Object.hasOwn(o, x)); };
function validSong(s) {
  try {
    if (!plain(s) || !keysAre(s, ['v', 'scale', 'key', 'bpm', 'len', 'tracks'])) return false;
    if (s.v !== 1 || !SCALE_IDS.includes(s.scale) || !int(s.key, 0, 11) || !int(s.bpm, BPM_MIN, BPM_MAX) || (s.len !== 16 && s.len !== 32)) return false;
    if (!Array.isArray(s.tracks) || s.tracks.length !== 4) return false;
    for (let t = 0; t < 4; t++) {
      const tr = s.tracks[t];
      if (!plain(tr) || !keysAre(tr, ['n', 'k'])) return false;
      if (!Array.isArray(tr.k) || tr.k.length !== 6 || tr.k.some((v, i) => !int(v, 0, KNOB_MAX[i]))) return false;
      if (!Array.isArray(tr.n) || tr.n.length > MAX_NOTES) return false;
      const seen = new Set();
      for (const n of tr.n) {
        if (!Array.isArray(n) || n.length !== 3) return false;
        const [st, row, l] = n;
        if (!int(st, 0, s.len - 1) || !int(row, 0, ROWS[t] - 1) || !int(l, 1, s.len - st) || (t === 3 && l !== 1)) return false;
        const id = st * 64 + row;
        if (seen.has(id)) return false;
        seen.add(id);
      }
    }
    return Buffer.byteLength(JSON.stringify(s), 'utf8') <= MAX_BYTES;
  } catch { return false; }
}
const TEXT_OK = /^[\p{Script=Latin}\p{N} .,!?'&()#-]+$/u;
const cleanText = (v, max) => typeof v === 'string' ? v.normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, max) : '';
const textAllowed = (v, max) => typeof v === 'string' && v.length > 0 && [...v].length <= max && TEXT_OK.test(v) && v === cleanText(v, max);

// *-*-*-*-*-*-*-*-*-*-*-* a small blocklist (en/tr) *-*-*-*-*-*-*-*-*-*-*-*
// Three checks so short words do not catch innocent ones: whole turkish words before folding
// (sik is not şık), long stems anywhere once letters are folded and spaces dropped, and short
// english words as whole words. Repeated letters still match (niggger).
const TR_WORDS = ['piç', 'göt', 'ibne', 'sik', 'sikik', 'amk', 'aq', 'oç', 'yavşak', 'kaltak', 'gavat', 'kahpe'];
const STEMS = ['nigger', 'nigga', 'faggot', 'retard', 'tranny', 'orospu', 'siktir', 'sikerim', 'yarrak', 'amcik', 'aminakoy', 'pezevenk'];
const WORDS = ['fag', 'fags', 'kike', 'kikes', 'spic', 'spics', 'chink', 'chinks', 'coon', 'coons', 'dyke', 'dykes', 'whore', 'slut', 'cunt'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };
const fold = s => s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase()
  .replace(/[çşğüöı]/g, c => ({ 'ç': 'c', 'ş': 's', 'ğ': 'g', 'ü': 'u', 'ö': 'o', 'ı': 'i' })[c])
  .normalize('NFD').replace(/\p{M}/gu, '').replace(/[013457]/g, c => LEET[c]);
const loose = w => new RegExp([...w].map(c => c + '+').join(''));
const STEM_RE = STEMS.map(loose), WORD_RE = WORDS.map(w => new RegExp('^' + [...w].map(c => c + '+').join('') + '$'));
function blocked(text) {
  const trWords = text.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  if (trWords.some(w => TR_WORDS.includes(w))) return true;
  const folded = fold(text), squashed = folded.replace(/[^a-z]/g, '');
  if (STEM_RE.some(re => re.test(squashed))) return true;
  return folded.split(/[^a-z]+/).filter(Boolean).some(w => WORD_RE.some(re => re.test(w)));
}

// *-*-*-*-*-*-*-*-*-*-*-* names in the store *-*-*-*-*-*-*-*-*-*-*-*
const ID_RE = /^[A-Za-z0-9_-]{11}$/, DEVICE_RE = /^[A-Za-z0-9_-]{16,64}$/;
const SONG_PATH = /^tunes\/v1\/songs\/(\d{13})-([A-Za-z0-9_-]{11})-([A-Za-z0-9_-]{1,200})\.json$/;
const MARK_PATH = /^tunes\/v1\/(votes|reports)\/([A-Za-z0-9_-]{11})\/([a-f0-9]{24})\.txt$/;
const songPath = (created, id, title, name) => `${SONGS}${String(9999999999999 - created).padStart(13, '0')}-${id}-${Buffer.from(JSON.stringify([title, name]), 'utf8').toString('base64url')}.json`;
function parseSong(pathname) {
  try {
    const m = typeof pathname === 'string' && SONG_PATH.exec(pathname);
    if (!m) return null;
    const raw = Buffer.from(m[3], 'base64url');
    if (raw.toString('base64url') !== m[3]) return null;
    const meta = JSON.parse(raw.toString('utf8'));
    const created = 9999999999999 - Number(m[1]);
    if (!Array.isArray(meta) || meta.length !== 2 || !textAllowed(meta[0], TITLE_MAX) || !textAllowed(meta[1], NAME_MAX) || blocked(meta.join(' '))) return null;
    if (!Number.isSafeInteger(created) || created <= 0 || created > Date.now() + 300000) return null;
    return { id: m[2], title: meta[0], name: meta[1], created, path: pathname };
  } catch { return null; }
}
const voterOf = device => createHash('sha256').update('dewcade-tunes-v1:').update(device).digest('hex').slice(0, 24);

// *-*-*-*-*-*-*-*-*-*-*-* index, kept a few seconds *-*-*-*-*-*-*-*-*-*-*-*
let kept = null;
const bodies = new Map();
async function listAll(prefix, maxPages) {
  const blobs = [];
  let cursor, pages = 0, more = false;
  do {
    const out = await list({ prefix, limit: 1000, cursor });
    if (Array.isArray(out?.blobs)) blobs.push(...out.blobs);
    cursor = out?.cursor; more = !!out?.hasMore; pages++;
  } while (more && cursor && pages < maxPages);
  return { blobs, truncated: more };
}
async function index() {
  if (kept && Date.now() - kept.at < KEEP_MS) return kept;
  const [songs, votes, reports] = await Promise.all([listAll(SONGS, 20), listAll(VOTES, 40), listAll(REPORTS, 10)]);
  const byId = new Map(), marks = { votes: new Map(), reports: new Map() };
  for (const b of songs.blobs) { const s = parseSong(b?.pathname); if (s && !byId.has(s.id)) byId.set(s.id, s); }
  for (const b of [...votes.blobs, ...reports.blobs]) {
    const m = typeof b?.pathname === 'string' && MARK_PATH.exec(b.pathname);
    if (!m || !byId.has(m[2])) continue;
    const kind = marks[m[1]];
    if (!kind.has(m[2])) kind.set(m[2], new Set());
    kind.get(m[2]).add(m[3]);
  }
  kept = { at: Date.now(), byId, voters: marks.votes, reporters: marks.reports, truncated: songs.truncated };
  return kept;
}
const hearts = (idx, id) => idx.voters.get(id)?.size || 0;
const hidden = (idx, id) => (idx.reporters.get(id)?.size || 0) >= HIDE_AFTER;
const pub = (idx, s) => ({ id: s.id, title: s.title, name: s.name, hearts: hearts(idx, s.id), created: new Date(s.created).toISOString() });

// *-*-*-*-*-*-*-*-*-*-*-* requests *-*-*-*-*-*-*-*-*-*-*-*
// Throttling keys are salted hashes that live only in this instance; no address is kept.
const rates = new Map(), salt = randomBytes(16).toString('hex');
function allow(kind, req, now) {
  const [max, win] = LIMITS[kind];
  for (const [key, times] of rates) if (now - times[times.length - 1] >= 60000) rates.delete(key);
  const forwarded = req.headers?.['x-forwarded-for'];
  const address = (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : 'unknown').slice(0, 128);
  const key = createHash('sha256').update(salt).update(kind + ':').update(address).digest('hex');
  const recent = (rates.get(key) || []).filter(t => now - t < win);
  rates.delete(key);
  if (recent.length >= max) { rates.set(key, recent); return false; }
  if (rates.size >= MAX_RATE_KEYS) rates.delete(rates.keys().next().value);
  recent.push(now); rates.set(key, recent);
  return true;
}
function sameOrigin(req) {
  const origin = req.headers?.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}
function readBody(req) {
  let body;
  // the platform parses JSON lazily and throws on a broken body
  try { body = req.body; } catch { return { invalid: true }; }
  if (typeof body === 'string') {
    if (Buffer.byteLength(body, 'utf8') > BODY_LIMIT) return { tooLarge: true };
    try { return { value: JSON.parse(body) }; } catch { return { invalid: true }; }
  }
  return { value: body };
}
async function readText(stream) {
  const parts = [];
  let size = 0;
  for await (const chunk of stream) {
    const b = Buffer.from(chunk);
    size += b.length;
    if (size > MAX_BYTES * 2) throw Error('song too large');
    parts.push(b);
  }
  return Buffer.concat(parts).toString('utf8');
}
const limited = (res, seconds) => { res.setHeader('Retry-After', String(seconds)); return res.status(429).json({ error: 'slow down' }); };

async function getSong(req, res, id) {
  if (!ID_RE.test(id)) return res.status(400).json({ error: 'invalid id' });
  if (!allow('read', req, Date.now())) return limited(res, 30);
  const idx = await index(), s = idx.byId.get(id);
  if (!s || hidden(idx, id)) return res.status(404).json({ error: 'not found' });
  let song = bodies.get(id);
  if (!song) {
    const out = await get(s.path, { access: 'private' });
    if (!out?.stream) return res.status(404).json({ error: 'not found' });
    const record = JSON.parse(await readText(out.stream));
    if (!plain(record) || record.id !== id || !validSong(record.song)) return res.status(404).json({ error: 'not found' });
    song = record.song;
    if (bodies.size >= MAX_BODIES) bodies.delete(bodies.keys().next().value);
    bodies.set(id, song);
  }
  return res.status(200).json({ ...pub(idx, s), song });
}
async function listSongs(req, res) {
  const q = req.query || {};
  const sort = q.sort === undefined || q.sort === 'new' ? 'new' : q.sort === 'top' ? 'top' : null;
  const cursor = q.cursor === undefined || q.cursor === '' ? 0 : (typeof q.cursor === 'string' && /^\d{1,5}$/.test(q.cursor) ? Number(q.cursor) : -1);
  if (!sort || cursor < 0) return res.status(400).json({ error: 'invalid query' });
  const idx = await index();
  const all = [...idx.byId.values()].filter(s => !hidden(idx, s.id));
  all.sort(sort === 'top' ? (a, b) => hearts(idx, b.id) - hearts(idx, a.id) || b.created - a.created : (a, b) => b.created - a.created);
  const page = all.slice(cursor, cursor + PAGE).map(s => pub(idx, s));
  return res.status(200).json({ sort, songs: page, next: cursor + PAGE < all.length ? String(cursor + PAGE) : null });
}
async function save(req, res, body) {
  if (!plain(body) || !keysAre(body, ['title', 'name', 'song'])) return res.status(400).json({ error: 'invalid tune' });
  if (!textAllowed(body.title, TITLE_MAX) || !textAllowed(body.name, NAME_MAX)) return res.status(400).json({ error: 'invalid text' });
  if (blocked(body.title) || blocked(body.name) || blocked(body.title + ' ' + body.name)) return res.status(400).json({ error: 'words' });
  if (!validSong(body.song)) return res.status(400).json({ error: 'invalid song' });
  const now = Date.now();
  if (!allow('save', req, now)) return limited(res, 60);
  const id = randomBytes(8).toString('base64url'), created = now;
  const song = JSON.parse(JSON.stringify(body.song));
  const record = { v: 1, id, title: body.title, name: body.name, created: new Date(created).toISOString(), song };
  await put(songPath(created, id, body.title, body.name), JSON.stringify(record), { access: 'private', addRandomSuffix: false, contentType: 'application/json' });
  kept = null;
  if (bodies.size >= MAX_BODIES) bodies.delete(bodies.keys().next().value);
  bodies.set(id, song);
  return res.status(201).json({ ok: true, id, created: record.created });
}
async function mark(req, res, body, kind) {
  if (!plain(body) || !keysAre(body, ['id', 'device']) || typeof body.id !== 'string' || !ID_RE.test(body.id) || typeof body.device !== 'string' || !DEVICE_RE.test(body.device)) return res.status(400).json({ error: 'invalid ' + kind });
  if (!allow(kind, req, Date.now())) return limited(res, 30);
  const idx = await index();
  if (!idx.byId.has(body.id) || hidden(idx, body.id)) return res.status(404).json({ error: 'not found' });
  const voter = voterOf(body.device), folder = kind === 'vote' ? VOTES : REPORTS;
  await put(`${folder}${body.id}/${voter}.txt`, '1', { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'text/plain' });
  const marks = kind === 'vote' ? idx.voters : idx.reporters;
  if (!marks.has(body.id)) marks.set(body.id, new Set());
  marks.get(body.id).add(voter);
  return res.status(200).json(kind === 'vote' ? { ok: true, hearts: hearts(idx, body.id) } : { ok: true });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'method' }); }
  if (!sameOrigin(req)) return res.status(403).json({ error: 'origin' });
  try {
    if (req.method === 'GET') {
      const id = req.query?.id;
      if (id !== undefined) return await getSong(req, res, String(id));
      return await listSongs(req, res);
    }
    const length = Number(req.headers?.['content-length']);
    if (Number.isFinite(length) && length > BODY_LIMIT) return res.status(413).json({ error: 'body too large' });
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers?.['content-type'] || '')) return res.status(415).json({ error: 'json required' });
    const parsed = readBody(req);
    if (parsed.tooLarge) return res.status(413).json({ error: 'body too large' });
    if (parsed.invalid) return res.status(400).json({ error: 'invalid json' });
    const action = req.query?.action;
    if (action === undefined) return await save(req, res, parsed.value);
    if (action === 'vote' || action === 'report') return await mark(req, res, parsed.value, action);
    return res.status(404).json({ error: 'unknown action' });
  } catch {
    return res.status(503).json({ error: 'tunes unavailable' });
  }
};
module.exports.validSong = validSong;
module.exports.textAllowed = textAllowed;
module.exports.blocked = blocked;
module.exports.parseSong = parseSong;
