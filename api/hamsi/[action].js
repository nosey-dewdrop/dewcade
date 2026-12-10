// *-*-*-*-*-*-*-*-*-*-*-* hamsi: vercel function *-*-*-*-*-*-*-*-*-*-*-*
// POST /api/hamsi/start | begin | answer | suggest. The server keeps nothing: the run travels in an
// HMAC-signed token (_lib/play.js, secret HAMSILYON_SECRET). ESM through ./package.json, so the
// repo's CommonJS functions (api/*.js) are untouched. _lib/ is not a function (leading underscore)
// and api/** is never served as a static file, so the answer bank stays private.
import { play } from './_lib/play.js';
import { suggest } from './_lib/suggest.js';

const ACTIONS = new Set(['start', 'begin', 'answer', 'suggest']);
const MAX_BODY = 32768;

function sameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) { return true; }
  try { return new URL(origin).host === request.headers.host; } catch { return false; }
}
function readBody(body) {
  if (body == null || body === '') { return {}; }
  if (typeof body === 'string' || Buffer.isBuffer(body)) {
    const raw = String(body);
    if (Buffer.byteLength(raw) > MAX_BODY) { return { tooLarge: true }; }
    try { return { value: JSON.parse(raw) }; } catch { return { invalid: true }; }
  }
  return { value: body };
}

export default function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (request.method !== 'POST') { response.setHeader('Allow', 'POST'); return response.status(405).json({ error: 'Yöntem desteklenmiyor.' }); }
  if (!sameOrigin(request)) { return response.status(403).json({ error: 'Geçersiz kaynak.' }); }
  const action = request.query?.action;
  if (typeof action !== 'string' || !ACTIONS.has(action)) { return response.status(404).json({ error: 'Bulunamadı.' }); }
  try {
    const body = readBody(request.body);
    if (body.tooLarge) { return response.status(413).json({ error: 'İstek çok büyük.' }); }
    if (body.invalid) { return response.status(400).json({ error: 'Geçersiz istek.' }); }
    const [status, data] = action === 'suggest' ? suggest(body.value) : play(action, body.value);
    return response.status(status).json(data);
  } catch (error) {
    console.error(error);
    return response.status(500).json({ error: 'Bir sorun oluştu. Yeniden dene.' });
  }
}
