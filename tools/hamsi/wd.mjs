// *-*-*-*-*-*-*-*-*-*-*-* wikidata sorgusu *-*-*-*-*-*-*-*-*-*-*-*
// bir desen alır, türkçe ad + takma ad + bilinirlik (wikipedia dil sayısı) döner
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
// the cache is large (wikidata answers + a turkish pageview dump); point HAMSI_CACHE at hamsilyon's existing one to reuse it
const cacheDir = (process.env.HAMSI_CACHE ? process.env.HAMSI_CACHE.replace(/\/?$/, '/') : new URL('../../.hamsi-cache/', import.meta.url).pathname);
mkdirSync(cacheDir, { recursive: true });
const wait = ms => new Promise(done => setTimeout(done, ms));
export async function sparql(query) {
  const file = cacheDir + createHash('sha1').update(query).digest('hex') + '.json';
  if (existsSync(file)) { return JSON.parse(readFileSync(file, 'utf8')); }
  for (let attempt = 0; attempt < 8; attempt++) {
    let response;
    try { response = await fetch('https://query.wikidata.org/sparql', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/sparql-results+json', 'User-Agent': 'trivia-data-builder/1.0' }, body: 'query=' + encodeURIComponent(query) }); } catch { await wait(8000); continue; }
    if (response.ok) {
      // wikidata 60 saniyeyi aşan sorguyu yarıda keser: yarım cevap atılır
      let rows;
      try { rows = (await response.json()).results.bindings; } catch { throw new Error('sorgu çok ağır, yarıda kesildi'); }
      writeFileSync(file, JSON.stringify(rows)); await wait(500); return rows;
    }
    if (response.status !== 429 && response.status < 500) { throw new Error(response.status + ' ' + (await response.text()).slice(0, 300)); }
    await wait(5000 * (attempt + 1));
  }
  throw new Error('wikidata cevap vermedi');
}
export async function list(pattern, limit = 6000) {
  const rows = await sparql(`SELECT ?item ?label ?links ?page (GROUP_CONCAT(DISTINCT ?alt; separator="|") AS ?alts) WHERE { ${pattern} ?item rdfs:label ?label . FILTER(LANG(?label) = "tr") ?item wikibase:sitelinks ?links . OPTIONAL { ?page schema:about ?item ; schema:isPartOf <https://tr.wikipedia.org/> . } OPTIONAL { ?item skos:altLabel ?alt . FILTER(LANG(?alt) = "tr") } } GROUP BY ?item ?label ?links ?page ORDER BY DESC(?links) LIMIT ${limit}`);
  const tr = rows.map(row => ({ id: row.item.value, name: row.label.value, aliases: row.alts?.value ? row.alts.value.split('|') : [], links: Number(row.links.value), page: row.page ? decodeURIComponent(row.page.value.split('/wiki/')[1]).replaceAll('_', ' ') : null }));
  if (process.env.HAMSI_TR_ONLY) { return tr; }
  // dewcade: players also answer with english titles and names. one more query per pattern adds every english label and
  // english alias as an alias, and brings in items that only have an english label (they rank low: no turkish page, no reads)
  const en = await sparql(`SELECT ?item ?en ?links ?page (GROUP_CONCAT(DISTINCT ?alt; separator="|") AS ?alts) WHERE { ${pattern} ?item rdfs:label ?en . FILTER(LANG(?en) = "en") ?item wikibase:sitelinks ?links . OPTIONAL { ?page schema:about ?item ; schema:isPartOf <https://tr.wikipedia.org/> . } OPTIONAL { ?item skos:altLabel ?alt . FILTER(LANG(?alt) = "en") } } GROUP BY ?item ?en ?links ?page ORDER BY DESC(?links) LIMIT ${limit}`).catch(() => []);
  const byId = new Map(tr.map(row => [row.id, row]));
  for (const row of en) {
    const id = row.item.value, alts = row.alts?.value ? row.alts.value.split('|') : [];
    const have = byId.get(id);
    if (have) { have.aliases.push(row.en.value, ...alts); continue; }
    const fresh = { id, name: row.en.value, aliases: alts, links: Number(row.links.value), page: row.page ? decodeURIComponent(row.page.value.split('/wiki/')[1]).replaceAll('_', ' ') : null };
    byId.set(id, fresh); tr.push(fresh);
  }
  return tr;
}

// *-*-*-*-*-*-*-*-*-*-*-* türkçe bilinirlik *-*-*-*-*-*-*-*-*-*-*-*
// türkçe wikipedia maddesinin bir ayda kaç kez okunduğu (ekim 2026); maddesi olmayan 0 sayılır
// toplu sorgu servisi istekleri reddettiği için madde başına tek istek atılır, aynı anda 8 tane
const viewsFile = cacheDir + 'views.json';
const viewCache = existsSync(viewsFile) ? JSON.parse(readFileSync(viewsFile, 'utf8')) : {};
// servis sık isteği reddediyor (429): tek sıra, istekler arası bekleme, reddedilince söylediği kadar durup yavaşlar
let pause = 300;
async function readOne(title) {
  const address = 'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/tr.wikipedia/all-access/user/' + encodeURIComponent(title.replaceAll(' ', '_')) + '/monthly/2026100100/2026103100';
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const response = await fetch(address, { headers: { 'User-Agent': 'trivia-data-builder/1.0 (educational question bank)' }, signal: AbortSignal.timeout(12000) });
      if (response.status === 404) { return 0; }
      if (response.ok) { const data = await response.json(); return data.items?.[0]?.views || 0; }
      if (response.status === 429) { pause = Math.min(2000, pause * 1.4); await wait((Number(response.headers.get('retry-after')) || 30) * 1000 + 1000); continue; }
    } catch { /* ağ hatası: yeniden dene */ }
    await wait(2000);
  }
  return null;
}
// toplu dosya varsa (ekim 2026 dökümünden süzülmüş türkçe wikipedia satırları) servis hiç çağrılmaz
const dumpFile = cacheDir + 'trviews.tsv';
let dump = null;
function fromDump() {
  if (dump || !existsSync(dumpFile)) { return dump; }
  dump = new Map();
  for (const line of readFileSync(dumpFile, 'utf8').split('\n')) { const cut = line.lastIndexOf('\t'); if (cut > 0) { const title = line.slice(0, cut); dump.set(title, (dump.get(title) || 0) + Number(line.slice(cut + 1))); } }
  return dump;
}
export async function views(titles) {
  const table = fromDump();
  if (table && table.size > 100000) { return title => (title ? table.get(title.replaceAll(' ', '_')) || 0 : 0); }
  const missing = process.env.SKIP_VIEWS ? [] : [...new Set(titles.filter(title => title && !(title in viewCache)))];
  let done = 0;
  for (const title of missing) {
    const seen = await readOne(title);
    if (seen !== null) { viewCache[title] = seen; }
    if (++done % 100 === 0) { writeFileSync(viewsFile, JSON.stringify(viewCache)); }
    await wait(pause);
  }
  if (missing.length) { writeFileSync(viewsFile, JSON.stringify(viewCache)); }
  return title => (title ? viewCache[title] || 0 : 0);
}

// *-*-*-*-*-*-*-*-*-*-*-* aile sorgusu *-*-*-*-*-*-*-*-*-*-*-*
// tek kalıptan çok soru: önce gruplar (oyuncular, kulüpler, ülkeler) çekilir, sonra her grup için ayrı ve hafif bir sorgu
// tek büyük sorgu wikidata'nın 60 saniye sınırına takılıyordu
export async function groupsOf(pattern, limit = 120) {
  const rows = await sparql(`SELECT DISTINCT ?g ?gl ?gn WHERE { ${pattern} ?g rdfs:label ?gl . FILTER(LANG(?gl) = "tr") ?g wikibase:sitelinks ?gn . } ORDER BY DESC(?gn) LIMIT ${limit}`);
  return rows.map(row => ({ id: row.g.value.split('/').pop(), name: row.gl.value, weight: Number(row.gn.value) }));
}
// cevabın türkçe adı yoksa ingilizce adı kullanılır; ikisi de varsa ingilizcesi takma ad olur
export async function itemsOf(pattern, limit = 3000) {
  const rows = await sparql(`SELECT ?item ?tr ?en ?links ?page WHERE { ${pattern} OPTIONAL { ?item rdfs:label ?tr . FILTER(LANG(?tr) = "tr") } OPTIONAL { ?item rdfs:label ?en . FILTER(LANG(?en) = "en") } FILTER(BOUND(?tr) || BOUND(?en)) ?item wikibase:sitelinks ?links . OPTIONAL { ?page schema:about ?item ; schema:isPartOf <https://tr.wikipedia.org/> . } } ORDER BY DESC(?links) LIMIT ${limit}`);
  const seen = new Map();
  for (const row of rows) {
    if (seen.has(row.item.value)) { continue; }
    const name = row.tr?.value || row.en.value;
    seen.set(row.item.value, { name, aliases: row.tr && row.en && row.en.value !== row.tr.value ? [row.en.value] : [], links: Number(row.links.value), page: row.page ? decodeURIComponent(row.page.value.split('/wiki/')[1]).replaceAll('_', ' ') : null });
  }
  return [...seen.values()];
}
