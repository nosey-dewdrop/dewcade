// *-*-*-*-*-*-*-*-*-*-*-* dewcade dev server *-*-*-*-*-*-*-*-*-*-*-*
// One port for the static site and the hamsi API, because python's http.server cannot run /api.
// The real Vercel handler (api/hamsi/[action].js) runs behind a small req/res shim, so this
// exercises the production code path. /api/tunes runs the real handler too, on a Blob store
// that lives in this process's memory (gone when the server stops). Other /api routes need
// Vercel Blob and answer 501 here.
//   node tools/dev-server.mjs [port] [--host 0.0.0.0]
import http from 'node:http';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.webmanifest': 'application/manifest+json' };
const MAX_BODY = 32768;

function json(response, status, data) {
  if (response.headersSent) { response.end(); return; }
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
}
// Vercel's Node helpers: req.query, parsed JSON req.body, res.status().json().
function shim(response) {
  const out = { statusCode: 200, headers: {} };
  out.setHeader = (key, value) => { out.headers[key] = value; return out; };
  out.status = code => { out.statusCode = code; return out; };
  out.json = data => { if (!response.headersSent) { response.writeHead(out.statusCode, { ...out.headers, 'Content-Type': 'application/json; charset=utf-8' }); } response.end(JSON.stringify(data)); return out; };
  return out;
}
async function body(request) {
  let raw = '';
  for await (const chunk of request) { raw += chunk; if (Buffer.byteLength(raw) > MAX_BODY) { return { tooLarge: true }; } }
  if (!raw) { return { value: undefined }; }
  if (!String(request.headers['content-type'] || '').includes('application/json')) { return { value: raw }; }
  try { return { value: JSON.parse(raw) }; } catch { return { invalid: true }; }
}
async function file(pathname) {
  let rel;
  try { rel = normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, ''); } catch { return null; }
  const parts = rel.split(/[/\\]/);
  // Mirror what Vercel would never serve statically: dotfiles, api sources, dependencies.
  if (parts.some(part => part.startsWith('.') || part === 'node_modules') || parts[0] === 'api') { return null; }
  let full = join(root, rel);
  if (full !== root.replace(/[/\\]$/, '') && !full.startsWith(root)) { return null; }
  try {
    const info = await stat(full);
    if (info.isDirectory()) { full = join(full, 'index.html'); await stat(full); }
  } catch { return null; }
  return full;
}

// A Vercel Blob stand-in for list/put/get, enough for api/tunes.js.
function memoryBlob() {
  const files = new Map();
  return {
    async list({ prefix = '', limit = 1000, cursor } = {}) {
      const keys = [...files.keys()].filter(k => k.startsWith(prefix)).sort(), start = cursor ? Number(cursor) : 0, more = start + limit < keys.length;
      return { blobs: keys.slice(start, start + limit).map(pathname => ({ pathname, size: files.get(pathname).length })), cursor: more ? String(start + limit) : undefined, hasMore: more };
    },
    async put(pathname, body, options = {}) {
      if (files.has(pathname) && !options.allowOverwrite) { throw new Error('blob exists'); }
      files.set(pathname, Buffer.from(String(body))); return { pathname };
    },
    async get(pathname) { return files.has(pathname) ? { stream: [files.get(pathname)], blob: { pathname } } : null; }
  };
}
async function loadTunes() {
  const source = await readFile(join(root, 'api/tunes.js'), 'utf8'), module = { exports: {} }, blob = memoryBlob();
  vm.runInNewContext(source, { module, Buffer, URL, require: name => name === 'node:crypto' ? crypto : name === '@vercel/blob' ? blob : null });
  return module.exports;
}

export function createDevServer() {
  let hamsi = null, tunes = null;
  return http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      response.setHeader('X-Content-Type-Options', 'nosniff');
      if (url.pathname === '/api/tunes' || url.pathname === '/api/tunes/vote') {
        const parsed = request.method === 'POST' ? await body(request) : { value: undefined };
        if (parsed.tooLarge) { return json(response, 413, { error: 'body too large' }); }
        if (parsed.invalid) { return json(response, 400, { error: 'invalid json' }); }
        tunes ||= await loadTunes();
        const query = Object.fromEntries(url.searchParams);
        if (url.pathname.endsWith('/vote')) { query.action = 'vote'; }
        return tunes({ method: request.method, headers: request.headers, query, body: parsed.value }, shim(response));
      }
      if (url.pathname.startsWith('/api/')) {
        const match = /^\/api\/hamsi\/([^/]+)$/.exec(url.pathname);
        if (!match) { return json(response, 501, { error: 'only /api/hamsi runs on the dev server' }); }
        const parsed = request.method === 'POST' ? await body(request) : { value: undefined };
        if (parsed.tooLarge) { return json(response, 413, { error: 'İstek çok büyük.' }); }
        if (parsed.invalid) { return json(response, 400, { error: 'Geçersiz istek.' }); }
        hamsi ||= (await import(pathToFileURL(join(root, 'api/hamsi/[action].js')).href)).default;
        const req = { method: request.method, headers: request.headers, query: { action: decodeURIComponent(match[1]) }, body: parsed.value };
        return hamsi(req, shim(response));
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') { return json(response, 405, { error: 'method' }); }
      const full = await file(url.pathname);
      if (!full) { response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return response.end('not found'); }
      response.writeHead(200, { 'Content-Type': TYPES[extname(full).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      return response.end(request.method === 'HEAD' ? undefined : await readFile(full));
    } catch (error) { console.error(error); json(response, 500, { error: 'dev server error' }); }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2), hostAt = args.indexOf('--host');
  const host = hostAt >= 0 ? args[hostAt + 1] : '127.0.0.1';
  const port = Number(args.find(arg => /^\d+$/.test(arg)) || process.env.PORT || 8787);
  createDevServer().listen(port, host, () => console.log(`dewcade dev: http://${host}:${port}/  (hamsi api at /api/hamsi/*, tunes at /api/tunes in memory)`));
}
