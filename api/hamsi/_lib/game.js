// hamsi (dewcade) question bank and matching, ported unchanged from hamsilyon game.js
// (sha256 15350b9c…). Only the bank path differs: sorular.json sits next to this file.
// *-*-*-*-*-*-*-*-*-*-*-* katmanlar *-*-*-*-*-*-*-*-*-*-*-*
import { readFileSync } from 'node:fs';
export const tiers = [{ name: 'kıyı', score: 10 }, { name: 'açık deniz', score: 30 }, { name: 'derin su', score: 60 }, { name: 'dip dalgası', score: 85 }, { name: 'hamsilyon', score: 100 }];
const cuts = [0.04, 0.15, 0.4, 0.8];

// *-*-*-*-*-*-*-*-*-*-*-* yazım *-*-*-*-*-*-*-*-*-*-*-*
export function normalize(value) { return value.normalize('NFC').trim().toLocaleLowerCase('tr-TR').replace(/['’`.]/g, '').replace(/[-\s]+/g, ' '); }
export function fold(value) { return normalize(value).replaceAll('ı', 'i').replaceAll('ş', 's').replaceAll('ğ', 'g').replaceAll('ü', 'u').replaceAll('ö', 'o').replaceAll('ç', 'c').replaceAll('â', 'a').replaceAll('î', 'i').replaceAll('û', 'u'); }

// *-*-*-*-*-*-*-*-*-*-*-* banka *-*-*-*-*-*-*-*-*-*-*-*
// data/sorular.json tools/uret.mjs ile üretilir; cevaplar bilinirliğe göre sıralı gelir
function build(raw) {
  const total = raw.answers.length;
  const answers = raw.answers.map(([name, links, ...aliases], rank) => {
    let tier = cuts.findIndex(cut => rank < Math.max(cut * total, cut === cuts[0] ? 3 : 0));
    if (tier < 0) { tier = 4; }
    return { name, aliases, tier, score: tiers[tier].score };
  });
  const exact = new Map();
  const folded = new Map();
  for (const answer of answers) {
    for (const label of [answer.name, ...answer.aliases]) {
      if (!exact.has(normalize(label))) { exact.set(normalize(label), answer); }
      if (!folded.has(fold(label))) { folded.set(fold(label), answer); }
    }
  }
  return { id: raw.id, family: raw.family, text: raw.text, source: raw.source, answers, exact, folded };
}
export const questions = JSON.parse(readFileSync(new URL('./sorular.json', import.meta.url), 'utf8')).map(build);
const byId = new Map(questions.map(item => [item.id, item]));
export function question(id) { return byId.get(id); }

// *-*-*-*-*-*-*-*-*-*-*-* eşleştirme *-*-*-*-*-*-*-*-*-*-*-*
// sırayla: aynen, türkçe harfsiz, kesme işaretinden sonrası atılmış, tek harf hatası (öneri)
export function matchAnswer(item, raw) {
  const tries = [raw, raw.split(/['’]/)[0]];
  for (const attempt of tries) {
    const hit = item.exact.get(normalize(attempt)) || item.folded.get(fold(attempt));
    if (hit) { return { answer: hit }; }
  }
  const typed = fold(raw);
  if (typed.length < 4) { return {}; }
  const near = new Set();
  for (const [label, answer] of item.folded) {
    if (Math.abs(label.length - typed.length) <= 1 && distance(label, typed) === 1) { near.add(answer); if (near.size > 1) { return {}; } }
  }
  return near.size === 1 ? { correction: [...near][0].name } : {};
}
function distance(first, second) {
  let row = Array.from({ length: second.length + 1 }, (_, index) => index);
  for (let index = 1; index <= first.length; index++) {
    const next = [index];
    for (let column = 1; column <= second.length; column++) { next[column] = Math.min(next[column - 1] + 1, row[column] + 1, row[column - 1] + Number(first[index - 1] !== second[column - 1])); }
    row = next;
  }
  return row[second.length];
}

// *-*-*-*-*-*-*-*-*-*-*-* günün soruları *-*-*-*-*-*-*-*-*-*-*-*
export function dayKey(now = new Date()) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now); }
export function selectQuestions(seed) {
  let state = [...seed].reduce((total, char) => (Math.imul(total, 31) + char.charCodeAt(0)) >>> 0, 17);
  const shuffled = questions.map(item => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return { item, key: state }; }).sort((first, second) => first.key - second.key);
  const families = new Set();
  const picked = [];
  for (const { item } of shuffled) {
    if (families.has(item.family)) { continue; }
    families.add(item.family); picked.push(item.id);
    if (picked.length === 7) { break; }
  }
  return picked;
}
