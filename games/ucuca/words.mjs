// Input hygiene, a small headword allowlist and rejection guidance around the canonical
// rules in core/kural.mjs. The rule (dene) is never changed: normalizeInput and judge only
// repair how the same letters were typed, EXTRA only adds missing dictionary headwords,
// and baseForm / asciiTurkish only explain a rejection.
import { dene } from './core/kural.mjs';

// Everyday headwords absent from the pinned root lists (TR Zemberek master-dictionary,
// EN ENABLE, about 2000): modern words, Turkish derived nouns (-cı, -lık, -ma) that the
// root lexicon leaves to morphology, and real terms players reported. Hand-curated for
// this adapter; each one is a dictionary headword, letters only, no proper names and, in
// Turkish, no inflected forms (whether kitaplar or gel count is an upstream rule question).
// English plurals follow ENABLE, which lists noun plurals. A test checks every entry is
// still missing from the canonical list, so an upstream fix makes it redundant, not wrong.
export const EXTRA = {
  tr: ('internet uygulama kullanıcı takipçi çevrimiçi çevrimdışı mesajlaşma blog vlog selfie podcast '
    + 'eczacı şarkıcı balıkçı fotoğrafçı oyuncu yazıcı kitapçı gözlükçü saatçi çiçekçi dondurmacı tamirci boyacı sütçü '
    + 'postacı gazeteci okuyucu dinleyici izleyici kahveci çaycı pastacı dişçi yazılımcı kulaklık tuzluk şekerlik kitaplık '
    + 'kalemlik ayakkabılık yüzme kızartma ödeme yükleme indirme yürüyüş epinefrin norepinefrin noradrenalin lipid').split(' '),
  en: ('email emails website websites online offline app apps wifi blog blogs blogger bloggers vlog vlogs vlogger vloggers '
    + 'emoji emojis selfie selfies smartphone smartphones podcast podcasts internet hashtag hashtags meme memes texting inbox '
    + 'inboxes username usernames smartwatch smartwatches livestream livestreams bluetooth webcam webcams ebook ebooks chatbot '
    + 'chatbots touchscreen touchscreens spam wiki wikis emoticon emoticons screenshot screenshots unfollow unfriend cybersecurity '
    + 'crowdfunding edamame homepage homepages voicemail voicemails ringtone ringtones touchpad trackpad trackpads').split(' '),
};
export const withExtra = (words, lang) => new Set([...words, ...(EXTRA[lang] || [])]);

// Same letters, different bytes: decomposed (NFD) pastes, zero-width marks, mobile
// auto-punctuation ("elma." after a double space) and, in English, the Turkish
// keyboard's capital İ, whose toLowerCase() leaves a combining dot behind.
export function normalizeInput(raw, lang) {
  let text = String(raw ?? '').normalize('NFC').replace(/[​-‍⁠﻿­]/g, '');
  // English has no ı or İ, so on a Turkish keyboard both can only mean i (toLowerCase('İ') would leave a combining dot).
  if (lang === 'en') text = text.replace(/[İı]/g, 'i').replace(/i\u0307/g, 'i');
  return text.replace(/^[\s.,;:!?…"'“”‘’«»()-]+|[\s.,;:!?…"'“”‘’«»()-]+$/g, '');
}

// Turkish inflection is not in the root dictionary (Zemberek master-dictionary).
// When a rejected word is an inflected or bare verb form of a dictionary word, say
// which form the dictionary knows. Longest suffixes first; up to three are peeled.
const SUFFIXES = [
  'yacak', 'yecek', 'acak', 'ecek', 'ıyor', 'iyor', 'uyor', 'üyor', 'yor',
  'ları', 'leri', 'ların', 'lerin', 'lar', 'ler',
  'nın', 'nin', 'nun', 'nün', 'dan', 'den', 'tan', 'ten', 'mış', 'miş', 'muş', 'müş',
  'mız', 'miz', 'muz', 'müz', 'nız', 'niz', 'nuz', 'nüz', 'yla', 'yle', 'sın', 'sin', 'sun', 'sün',
  'da', 'de', 'ta', 'te', 'dı', 'di', 'du', 'dü', 'tı', 'ti', 'tu', 'tü', 'ya', 'ye',
  'yı', 'yi', 'yu', 'yü', 'ın', 'in', 'un', 'ün', 'ım', 'im', 'um', 'üm', 'ız', 'iz', 'uz', 'üz',
  'sı', 'si', 'su', 'sü', 'la', 'le', 'ca', 'ce', 'ki',
  'a', 'e', 'ı', 'i', 'u', 'ü', 'm', 'n', 'k',
];
const TENSE = new Set(['yacak', 'yecek', 'acak', 'ecek', 'ıyor', 'iyor', 'uyor', 'üyor', 'yor', 'mış', 'miş', 'muş', 'müş', 'dı', 'di', 'du', 'dü', 'tı', 'ti', 'tu', 'tü']);
const SOFTENED ={ b: 'p', c: 'ç', d: 't', g: 'k', ğ: 'k' };

// A stem as written, or with its final consonant un-softened (kitab -> kitap).
const spellings = stem => SOFTENED[stem.at(-1)] ? [stem, stem.slice(0, -1) + SOFTENED[stem.at(-1)]] : [stem];
const verb = (stem, dictionary) => ['mek', 'mak'].map(e => stem + e).find(v => dictionary.has(v));

export function baseForm(word, lang, dictionary) {
  if (lang !== 'tr' || !dictionary || typeof word !== 'string' || word.length < 2 || word.length > 40) return null;
  const bare = verb(word, dictionary);
  if (bare) return { base: bare, kind: 'verb' };
  let frontier = [word];
  for (let depth = 0; depth < 3 && frontier.length; depth++) {
    // Least stripping wins; a noun/adjective root beats a verb reading (okula -> okul, not okumak),
    // but a tense suffix only follows a verb stem (yapıyor -> yapmak, not yapı).
    const seen = new Map();
    for (const current of frontier) for (const suffix of SUFFIXES) {
      if (!current.endsWith(suffix) || current.length - suffix.length < 2) continue;
      const stem = current.slice(0, -suffix.length);
      seen.set(stem, (seen.get(stem) ?? true) && !TENSE.has(suffix));
    }
    const stems = [...seen].sort((a, b) => b[0].length - a[0].length).slice(0, 64);
    for (const [stem, nominal] of stems) { const root = nominal && spellings(stem).find(s => dictionary.has(s)); if (root) return { base: root, kind: 'inflected' }; }
    for (const [stem] of stems) { const infinitive = spellings(stem).map(s => verb(s, dictionary)).find(Boolean); if (infinitive) return { base: infinitive, kind: 'verb' }; }
    frontier = stems.map(([stem]) => stem);
  }
  return null;
}

// Turkish caps typed on a non-Turkish keyboard: canonical lowercasing reads I as ı
// (KIRMIZI -> kırmızı), but BILGISAYAR means bilgisayar. When the canonical reading fails,
// try the other readings of each I (at most 6, so 63 extra checks) and keep the first that
// passes the unchanged rule. Every other error stays the canonical one.
export function judge(chain, raw, lang, dictionary) {
  const typed = normalizeInput(raw, lang);
  const verdict = dene(chain, typed, lang, dictionary);
  const spots = [...typed].flatMap((c, i) => (c === 'I' ? [i] : []));
  if (!['sozluk', 'baslangic'].includes(verdict.hata) || lang !== 'tr' || !spots.length || spots.length > 6) { return verdict; }
  for (let mask = 1; mask < 1 << spots.length; mask++) {
    const letters = [...typed];
    spots.forEach((at, k) => { if (mask & (1 << k)) { letters[at] = 'İ'; } });
    const other = dene(chain, letters.join(''), lang, dictionary);
    if (!('hata' in other)) { return other; }
  }
  return verdict;
}

// Turkish typed without Turkish letters (cicek, agac, kopek): name the dictionary word it
// most likely means, fewest changed letters first. A suggestion only; the word is not accepted.
const ASCII = { c: 'ç', g: 'ğ', i: 'ı', o: 'ö', s: 'ş', u: 'ü' };
export function asciiTurkish(word, dictionary, start = '') {
  if (!dictionary || typeof word !== 'string' || !/^[a-zçğıöşü]{2,40}$/.test(word)) { return null; }
  const spots = [...word].flatMap((c, i) => (ASCII[c] ? [i] : []));
  if (!spots.length || spots.length > 10) { return null; }
  const found = [];
  for (let mask = 1; mask < 1 << spots.length; mask++) {
    const letters = [...word];
    spots.forEach((at, k) => { if (mask & (1 << k)) { letters[at] = ASCII[letters[at]]; } });
    const candidate = letters.join('');
    if (dictionary.has(candidate)) { found.push(candidate); }
  }
  const changes = w => [...w].filter((c, i) => c !== word[i]).length;
  found.sort((a, b) => (b.startsWith(start) - a.startsWith(start)) || changes(a) - changes(b));
  return found[0] || null;
}
