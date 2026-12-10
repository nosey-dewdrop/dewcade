// *-*-*-*-*-*-*-*-*-*-*-* soru bankası üreticisi *-*-*-*-*-*-*-*-*-*-*-*
// cevap listeleri elle yazılmaz, wikidata'dan çekilir; bilinirlik = wikipedia dil sayısı
// çalıştır: node tools/uret.mjs   çıktı: data/sorular.json
import { writeFileSync } from 'node:fs';
import { list, sparql, views, groupsOf, itemsOf } from './wd.mjs';
import { families } from './aileler.mjs';
const alive = 'FILTER NOT EXISTS { ?item wdt:P576 ?gone } ';
const fold = value => value.normalize('NFC').trim().toLocaleLowerCase('tr-TR').replace(/['’`.]/g, '').replace(/[-\s]+/g, ' ').replaceAll('ı', 'i').replaceAll('ş', 's').replaceAll('ğ', 'g').replaceAll('ü', 'u').replaceAll('ö', 'o').replaceAll('ç', 'c').replaceAll('â', 'a').replaceAll('î', 'i').replaceAll('û', 'u');
const upper = value => value.charAt(0).toLocaleUpperCase('tr-TR') + value.slice(1);

const film = 'wdt:P31/wdt:P279* wd:Q11424';
const by = (prop, name) => `?g rdfs:label "${name}"@tr . ?item wdt:${prop} ?g ; ${film} . `;
const club = name => `?g wdt:P31 wd:Q476028 ; wdt:P17 wd:Q43 ; rdfs:label "${name}"@tr . ?item wdt:P54 ?g . `;
const specs = [
  { id: 'ulke', text: 'Bir ülke söyle.', source: 'Bugün var olan egemen devletler', pattern: '?item wdt:P31 wd:Q3624078 . ' + alive, min: 100 },
  { id: 'baskent', text: 'Bir ülkenin başkentini söyle.', source: 'Egemen devletlerin başkentleri', pattern: '?c wdt:P31 wd:Q3624078 ; wdt:P36 ?item . FILTER NOT EXISTS { ?c wdt:P576 ?gone } ', min: 60 },
  { id: 'il', text: "Türkiye'nin bir ilini söyle.", source: "Türkiye'nin 81 ili", pattern: '?item wdt:P31 wd:Q48336 . ', strip: / [iİ]li$/ },
  { id: 'ilce', text: "Türkiye'de bir ilçe söyle (il merkezleri sayılmaz).", source: "Türkiye'nin ilçeleri", pattern: '?item wdt:P31 wd:Q1147395 . ', strip: / [iİ]lçesi$/ },
  { id: 'element', text: 'Periyodik tablodan bir element söyle.', source: 'Periyodik tablodaki 118 element', pattern: '?item wdt:P31 wd:Q11344 . ', min: 100, symbols: true },
  { id: 'kopek', text: 'Bir köpek ırkı söyle.', source: 'Tanımlı köpek ırkları', pattern: '?item wdt:P31 wd:Q39367 . ', strip: / [kK]öpeği$/, keep: true },
  { id: 'kedi', text: 'Bir kedi ırkı söyle.', source: 'Tanımlı kedi ırkları', pattern: '?item wdt:P31 wd:Q43577 . ', strip: / [kK]edisi$/, keep: true },
  { id: 'spor', text: 'Bir spor dalı söyle.', source: 'Spor dalları', pattern: '?item wdt:P31 wd:Q31629 . ?item wikibase:sitelinks ?n . FILTER(?n > 20) ' },
  { id: 'otomobil', text: 'Bir otomobil üreticisi söyle.', source: 'Otomobil üreticileri', pattern: '?item wdt:P31 wd:Q786820 . ?item wikibase:sitelinks ?n . FILTER(?n > 10) ' },
  { id: 'tr_dizi', text: 'Bir Türk dizisi söyle.', source: 'Türkiye yapımı televizyon dizileri', pattern: '?item wdt:P31 wd:Q5398426 ; wdt:P495 wd:Q43 . ' },
  { id: 'tr_film', text: 'Bir Türk filmi söyle.', source: 'Türkiye yapımı sinema filmleri', pattern: '?item wdt:P31 wd:Q11424 ; wdt:P495 wd:Q43 . ' },
  { id: 'tr_sarkici', text: 'Bir Türk şarkıcı söyle.', source: 'Türkiye vatandaşı şarkıcılar', pattern: '?item wdt:P106 wd:Q177220 ; wdt:P27 wd:Q43 . ', person: true },
  { id: 'tr_futbolcu', text: 'Bir Türk futbolcu söyle.', source: 'Türkiye vatandaşı futbolcular', pattern: '?item wdt:P106 wd:Q937857 ; wdt:P27 wd:Q43 . ', person: true },
  { id: 'nobel_edebiyat', text: 'Nobel Edebiyat Ödülü almış bir yazar söyle.', source: 'Nobel Edebiyat Ödülü sahipleri', pattern: '?item wdt:P166 wd:Q37922 . ', person: true },
  { id: 'tr_yemek', text: 'Bir Türk yemeği ya da içeceği söyle.', source: 'Türk mutfağına ait yiyecek ve içecekler', pattern: '?item wdt:P495 wd:Q43 ; wdt:P31/wdt:P279* wd:Q2095 . ' },
  { id: 'peynir', text: 'Bir peynir çeşidi söyle.', source: 'Peynir çeşitleri', pattern: '?item wdt:P279+ wd:Q10943 . ', strip: / peyniri$/, keep: true },
  { id: 'kokteyl', text: 'Bir kokteyl söyle.', source: 'Kokteyller', pattern: '?item wdt:P31/wdt:P279* wd:Q134768 . ' },
  { id: 'renk', text: 'Bir renk söyle.', source: 'Renk adları', pattern: '?item wdt:P31 wd:Q1075 . ' },
  { id: 'enstruman', text: 'Bir müzik aleti söyle.', source: 'Müzik aletleri', pattern: '?item wdt:P279+ wd:Q34379 . ?item wikibase:sitelinks ?n . FILTER(?n > 30) ' },
  { id: 'proglang', text: 'Bir programlama dili söyle.', source: 'Programlama dilleri', pattern: '?item wdt:P31 wd:Q9143 . ' },
  { id: 'yunan_tanri', text: 'Bir Yunan tanrısı ya da tanrıçası söyle.', source: 'Yunan mitolojisindeki tanrılar', pattern: '?item wdt:P31 wd:Q22989102 . ' },
  { id: 'pokemon', text: 'Bir Pokémon söyle.', source: 'Pokémon türleri', pattern: '?item wdt:P31/wdt:P279* wd:Q3966183 . ' },
  { id: 'disney', text: 'Bir Disney animasyon filmi söyle.', source: 'Walt Disney Animation Studios filmleri', pattern: `?item wdt:P272 wd:Q1047410 ; ${film} . ` },
  { id: 'pixar', text: 'Bir Pixar filmi söyle.', source: 'Pixar filmleri', pattern: `?item wdt:P272 wd:Q127552 ; ${film} . ` },
  { id: 'ghibli', text: 'Bir Studio Ghibli filmi söyle.', source: 'Studio Ghibli filmleri', pattern: `?g rdfs:label "Studio Ghibli"@tr . ?item wdt:P272 ?g ; ${film} . ` },
  { id: 'mcu', text: 'Bir Marvel Sinematik Evreni filmi söyle.', source: 'Marvel Sinematik Evreni filmleri', pattern: `?w rdfs:label "Marvel Sinematik Evreni"@tr . ?item wdt:P179 ?w ; ${film} . ` },
  { id: 'oscar', text: 'En İyi Film Oscar\'ını kazanmış bir film söyle.', source: 'En İyi Film Akademi Ödülü kazananları', pattern: `?item wdt:P166 wd:Q102427 ; ${film} . ` },
  { id: 'sener', text: 'Şener Şen\'in oynadığı bir film söyle.', source: 'Şener Şen filmleri', pattern: by('P161', 'Şener Şen') },
  { id: 'cmylmz', text: 'Cem Yılmaz\'ın oynadığı bir film söyle.', source: 'Cem Yılmaz filmleri', pattern: by('P161', 'Cem Yılmaz') },
  { id: 'dicaprio', text: 'Leonardo DiCaprio\'nun oynadığı bir film söyle.', source: 'Leonardo DiCaprio filmleri', pattern: `?item wdt:P161 wd:Q38111 ; ${film} . ` },
  { id: 'nolan', text: 'Christopher Nolan\'ın yönettiği bir film söyle.', source: 'Christopher Nolan filmleri', pattern: `?item wdt:P57 wd:Q25191 ; ${film} . ` },
  { id: 'tarantino', text: 'Quentin Tarantino\'nun yönettiği bir film söyle.', source: 'Quentin Tarantino filmleri', pattern: `?item wdt:P57 wd:Q3772 ; ${film} . ` },
  { id: 'tr_grup', text: 'Bir Türk müzik grubu söyle.', source: 'Türkiye kökenli müzik grupları', pattern: '?item wdt:P31/wdt:P279* wd:Q215380 ; wdt:P495 wd:Q43 . ' },
  { id: 'nba', text: 'Bir NBA takımı söyle.', source: 'NBA takımları', pattern: '?item wdt:P118 wd:Q155223 ; wdt:P31 wd:Q13393265 . ' },
  { id: 'f1', text: 'Bir Formula 1 takımı söyle.', source: 'Formula 1 takımları', pattern: '?item wdt:P31 wd:Q10497835 . ' },
  { id: 'got', text: 'Bir Game of Thrones karakteri söyle.', source: 'Game of Thrones karakterleri', pattern: '?w rdfs:label "Game of Thrones"@tr . ?item wdt:P1441 ?w ; wdt:P31/wdt:P279* wd:Q95074 . ', person: true },
  { id: 'simpsons', text: 'Bir Simpsonlar karakteri söyle.', source: 'The Simpsons karakterleri', pattern: '?w rdfs:label "The Simpsons"@en . ?item wdt:P1441 ?w . ' },
  { id: 'hp', text: 'Bir Harry Potter karakteri söyle.', source: 'Harry Potter evrenindeki karakterler', pattern: '?w rdfs:label "Harry Potter universe"@en . ?item wdt:P1080 ?w ; wdt:P31/wdt:P279* wd:Q95074 . ', person: true },
  { id: 'starwars', text: 'Bir Star Wars karakteri söyle.', source: 'Star Wars evrenindeki karakterler', pattern: '?w rdfs:label "Star Wars universe"@en . ?item wdt:P1080 ?w ; wdt:P31/wdt:P279* wd:Q95074 . ' },
  { id: 'cumhurbaskani', text: 'Bir Türkiye cumhurbaşkanı söyle (vekiller dahil).', source: 'Türkiye cumhurbaşkanlığı yapmış kişiler', pattern: '?p rdfs:label "Türkiye cumhurbaşkanı"@tr . ?item wdt:P39 ?p . ', person: true },
];

// dewcade: more of the world to dive into. a spec whose query fails or brings fewer than 15 answers is skipped.
const sl = n => `?item wikibase:sitelinks ?n . FILTER(?n > ${n}) `;
specs.push(
  { id: 'uydu', text: 'Bir doğal uydu söyle (Ay dahil).', source: 'Gezegenlerin doğal uyduları', pattern: '?item wdt:P31 wd:Q2537 . ' + sl(15) },
  { id: 'takimyildiz', text: 'Bir takımyıldız söyle.', source: 'Uluslararası Astronomi Birliği takımyıldızları', pattern: '?item wdt:P31 wd:Q8928 . ' },
  { id: 'dil', text: 'Bir dil söyle.', source: 'Dünya dilleri', pattern: '?item wdt:P31 wd:Q34770 . ' + sl(100) },
  { id: 'para', text: 'Bir para birimi söyle.', source: 'Para birimleri', pattern: '?item wdt:P31 wd:Q8142 . ' + sl(30) },
  { id: 'havayolu', text: 'Bir havayolu şirketi söyle.', source: 'Havayolu şirketleri', pattern: '?item wdt:P31 wd:Q46970 . ' + sl(25) },
  { id: 'oyun', text: 'Bir video oyunu söyle.', source: 'Video oyunları', pattern: '?item wdt:P31 wd:Q7889 . ' + sl(55) },
  { id: 'anime', text: 'Bir anime dizisi söyle.', source: 'Anime televizyon dizileri', pattern: '?item wdt:P31 wd:Q63952888 . ' + sl(30) },
  { id: 'ressam', text: 'Bir ressam söyle.', source: 'Ressamlar', pattern: '?item wdt:P106 wd:Q1028181 . ' + sl(90), person: true },
  { id: 'filozof', text: 'Bir filozof söyle.', source: 'Filozoflar', pattern: '?item wdt:P106 wd:Q4964182 . ' + sl(100), person: true },
  { id: 'nobel_fizik', text: 'Nobel Fizik Ödülü almış birini söyle.', source: 'Nobel Fizik Ödülü sahipleri', pattern: '?item wdt:P166 wd:Q38104 . ', person: true },
  { id: 'nobel_kimya', text: 'Nobel Kimya Ödülü almış birini söyle.', source: 'Nobel Kimya Ödülü sahipleri', pattern: '?item wdt:P166 wd:Q44585 . ', person: true },
  { id: 'nobel_baris', text: 'Nobel Barış Ödülü almış birini ya da bir kurum söyle.', source: 'Nobel Barış Ödülü sahipleri', pattern: '?item wdt:P166 wd:Q35637 . ', person: true },
  { id: 'tr_yazar', text: 'Bir Türk yazar söyle.', source: 'Türkiye vatandaşı yazarlar', pattern: '?item wdt:P106 wd:Q36180 ; wdt:P27 wd:Q43 . ', person: true },
  { id: 'tr_sair', text: 'Bir Türk şair söyle.', source: 'Türkiye vatandaşı şairler', pattern: '?item wdt:P106 wd:Q49757 ; wdt:P27 wd:Q43 . ', person: true },
  { id: 'tr_oyuncu', text: 'Bir Türk oyuncu söyle.', source: 'Türkiye vatandaşı oyuncular', pattern: '?item wdt:P106 wd:Q33999 ; wdt:P27 wd:Q43 . ', person: true },
  { id: 'tr_yonetmen', text: 'Bir Türk yönetmen söyle.', source: 'Türkiye vatandaşı yönetmenler', pattern: '?item wdt:P106 wd:Q2526255 ; wdt:P27 wd:Q43 . ', person: true },
  { id: 'tr_basketbol', text: 'Bir Türk basketbolcu söyle.', source: 'Türkiye vatandaşı basketbolcular', pattern: '?item wdt:P106 wd:Q3665646 ; wdt:P27 wd:Q43 . ', person: true },
  { id: 'tr_voleybol', text: 'Bir Türk voleybolcu söyle.', source: 'Türkiye vatandaşı voleybolcular', pattern: '?item wdt:P106 wd:Q15117302 ; wdt:P27 wd:Q43 . ', person: true },
  { id: 'dunya_sarkici', text: 'Dünyaca ünlü bir şarkıcı söyle.', source: 'Çok dilde maddesi olan şarkıcılar', pattern: '?item wdt:P106 wd:Q177220 . ' + sl(120), person: true },
  { id: 'dunya_futbolcu', text: 'Dünyaca ünlü bir futbolcu söyle.', source: 'Çok dilde maddesi olan futbolcular', pattern: '?item wdt:P106 wd:Q937857 . ' + sl(100), person: true },
  { id: 'dag', text: 'Bir dağ söyle.', source: 'Dağlar', pattern: '?item wdt:P31 wd:Q8502 . ' + sl(50) },
  { id: 'nehir', text: 'Bir nehir söyle.', source: 'Nehirler', pattern: '?item wdt:P31 wd:Q4022 . ' + sl(60) },
  { id: 'gol', text: 'Bir göl söyle.', source: 'Göller', pattern: '?item wdt:P31 wd:Q23397 . ' + sl(40) },
  { id: 'tr_universite', text: "Türkiye'de bir üniversite söyle.", source: "Türkiye'deki üniversiteler", pattern: '?item wdt:P31 wd:Q3918 ; wdt:P17 wd:Q43 . ' },
  { id: 'tr_ada', text: "Türkiye'de bir ada söyle.", source: "Türkiye'nin adaları", pattern: '?item wdt:P31 wd:Q23442 ; wdt:P17 wd:Q43 . ' },
  { id: 'muzik_turu', text: 'Bir müzik türü söyle.', source: 'Müzik türleri', pattern: '?item wdt:P31 wd:Q188451 . ' + sl(40) },
  { id: 'tr_unesco', text: "Türkiye'de UNESCO Dünya Mirası listesindeki bir yer söyle.", source: "Türkiye'deki Dünya Mirası alanları", pattern: '?item wdt:P1435 wd:Q9259 ; wdt:P17 wd:Q43 . ' }
);

// *-*-*-*-*-*-*-*-*-*-*-* temizlik *-*-*-*-*-*-*-*-*-*-*-*
// names that must never be an answer in a game (heads of armed or banned organisations)
const BLOCK = new Set(['abdullah ocalan', 'fethullah gulen'].map(name => name));
function clean(rows, spec) {
  const taken = new Map();
  const answers = [];
  for (const row of rows) {
    if (BLOCK.has(fold(row.name))) { continue; }
    if (spec.min && row.links < spec.min) { continue; }
    let name = row.name.replace(/\s*\([^)]*\)\s*$/, '').trim();
    const aliases = [...row.aliases];
    if (/^Q\d+$/.test(name) || name.length < 2 || name.length > 60) { continue; }
    if (spec.strip && spec.strip.test(name)) {
      const short = name.replace(spec.strip, '').trim();
      if (spec.keep) { aliases.push(short); } else { aliases.push(name); name = short; }
    }
    if (spec.person) { const parts = name.split(' '); if (parts.length > 1) { aliases.push(parts.at(-1)); } }
    name = upper(name);
    const key = fold(name);
    if (!key || taken.has(key)) { continue; }
    taken.set(key, true);
    answers.push({ name, aliases, links: row.links, page: row.page });
  }
  // takma ad başka bir cevabın adıyla ya da başka bir takma adla çakışıyorsa atılır
  const aliasCount = new Map();
  for (const answer of answers) { for (const alias of new Set(answer.aliases.map(fold))) { aliasCount.set(alias, (aliasCount.get(alias) || 0) + 1); } }
  for (const answer of answers) {
    const seen = new Set([fold(answer.name)]);
    answer.aliases = answer.aliases.filter(alias => { const key = fold(alias); if (key.length < 1 || alias.length > 60 || seen.has(key) || taken.has(key) || aliasCount.get(key) > 1) { return false; } seen.add(key); return true; });
  }
  return answers;
}

// *-*-*-*-*-*-*-*-*-*-*-* üretim *-*-*-*-*-*-*-*-*-*-*-*
const out = [];
for (const spec of specs) {
  let rows;
  try { rows = await list(spec.pattern); } catch (error) { console.log('soru atlandı', spec.id, error.message); continue; }
  if (spec.symbols) {
    const symbols = new Map((await sparql('SELECT ?label ?symbol WHERE { ?item wdt:P31 wd:Q11344 ; wdt:P246 ?symbol ; rdfs:label ?label . FILTER(LANG(?label) = "tr") }')).map(row => [row.label.value, row.symbol.value]));
    for (const row of rows) { if (symbols.has(row.name)) { row.aliases.push(symbols.get(row.name)); } }
  }
  const answers = clean(rows, spec);
  if (answers.length < 10) { console.log('az cevap, atlandı', spec.id, answers.length); continue; }
  // sıra türkiye'ye göre: türkçe wikipedia'da en çok okunan en bilinen cevaptır
  // okunma sayısı yalnız en bilinen 120 cevap için çekilir; gerisi zaten dipte kalır
  const read = await views(answers.map(answer => answer.page));
  answers.forEach(answer => { answer.seen = read(answer.page); });
  // bilinirlik: türkçe okunma (bir aylık, gündemle oynar) ile dünya geneli yaygınlığın çarpımı.
  // yalnız okunma gündemdeki adı öne atıyor, yalnız yaygınlık türkiye'yi görmüyor; kökü alınmış okunma ikisini dengeler
  const weight = answer => Math.sqrt(answer.seen + 1) * (answer.links + 1);
  if (answers.some(answer => answer.seen > 0)) { answers.sort((first, second) => weight(second) - weight(first)); }
  out.push({ id: spec.id, family: spec.id, text: spec.text, source: spec.source, answers });
  if (spec.letters) {
    const byLetter = new Map();
    for (const answer of answers) { const letter = answer.name.charAt(0).toLocaleUpperCase('tr-TR'); if (!byLetter.has(letter)) { byLetter.set(letter, []); } byLetter.get(letter).push(answer); }
    for (const [letter, group] of byLetter) {
      if (group.length < 10 || !/^[A-ZÇĞİÖŞÜ]$/.test(letter)) { continue; }
      out.push({ family: spec.id, id: spec.id + '_' + fold(letter) + (fold(letter) === letter.toLowerCase() ? '' : '2'), text: `Adı ${letter} harfiyle başlayan bir ${spec.noun} söyle.`, source: spec.source, answers: group });
    }
  }
}
// *-*-*-*-*-*-*-*-*-*-*-* aileler *-*-*-*-*-*-*-*-*-*-*-*
// her aile aynı kalıptan onlarca soru çıkarır; günlük dalışa bir aileden en çok bir soru girer
const readGroup = await views([]);
const slug = name => fold(name).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
const SCAN = Number(process.env.HAMSI_SCAN || 2.5), TOP = Number(process.env.HAMSI_TOP || 2.5);
for (const fam of families) {
  let groups = [];
  try { groups = await groupsOf(fam.groups, Math.round(fam.scan * SCAN)); } catch (error) { console.log('aile atlandı', fam.id, error.message); continue; }
  let taken = 0;
  for (const group of groups) {
    if (taken >= Math.round(fam.top * TOP)) { break; }
    if (fam.only && !fam.only.includes(group.name)) { continue; }
    if (fam.skip?.includes(group.name)) { continue; }
    if (fam.seen && readGroup(group.name) < fam.seen) { continue; }
    let rows;
    try { rows = await itemsOf(fam.items(group.id)); } catch { continue; }
    const answers = clean(rows, { person: fam.person });
    if (answers.length < fam.min) { continue; }
    answers.forEach(answer => { answer.seen = readGroup(answer.page); });
    const weight = answer => Math.sqrt(answer.seen + 1) * (answer.links + 1);
    answers.sort((first, second) => weight(second) - weight(first));
    out.push({ id: fam.id + '_' + slug(group.name), family: fam.id, text: fam.text(group.name), source: fam.source(group.name), answers });
    taken++;
  }
  console.log('aile', fam.id, taken, 'soru');
}

const ids = new Set();
for (const item of out) { if (ids.has(item.id)) { throw new Error('çift kimlik ' + item.id); } ids.add(item.id); }
writeFileSync(process.env.HAMSI_OUT || new URL('../../api/hamsi/_lib/sorular.json', import.meta.url), JSON.stringify(out.map(item => ({ ...item, answers: item.answers.map(answer => [answer.name, answer.seen, ...answer.aliases]) }))));
console.log('bitti');
for (const item of out) { console.log(String(item.answers.length).padStart(5), item.id.padEnd(16), item.text); }
console.log('soru', out.length, 'cevap', out.reduce((sum, item) => sum + item.answers.length, 0));
