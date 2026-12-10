// *-*-*-*-*-*-*-*-*-*-*-* round: fuse, hearts and the bot *-*-*-*-*-*-*-*-*-*-*-*
// Game pressure around the canonical chain rule. Nothing here decides whether a word is
// valid: the bot only offers dictionary words and every move still goes through dene().
import { dene, sonHarf } from './core/kural.mjs';

export const MODES = ['fuse', 'bot', 'free'];
export const LEVELS = ['easy', 'normal', 'hard'];
export const HEARTS = 3;

// The fuse burns 20 s for the first word and 0.4 s less per placed word, never under 8 s.
export function fuseMs(placed) { return Math.max(8000, 20000 - Math.max(0, placed) * 400); }

// Misses that cost a heart: a real attempt the rule refused. Empty input, a stray symbol or
// a one-letter slip is a typo and only shakes.
export const COSTLY = ['sozluk', 'baslangic', 'tekrar'];

// easy: common short words, slow, sometimes lets its fuse burn out.
// normal: common words, quicker, rarely fumbles.
// hard: any dictionary word, fast, picks words whose last letter has the fewest common answers.
export const BOT = {
  easy: { think: [3000, 6000], fumble: 0.22 },
  normal: { think: [1800, 4000], fumble: 0.08 },
  hard: { think: [1000, 2600], fumble: 0 },
};

export function thinkMs(level, fuse, rng = Math.random) {
  const [low, high] = (BOT[level] || BOT.normal).think;
  return Math.min(low + rng() * (high - low), fuse * 0.7);
}

// First-letter index of a word list, built once per dictionary.
export function byFirstLetter(list) {
  const index = new Map();
  for (const word of list) {
    if (!index.has(word[0])) { index.set(word[0], []); }
    index.get(word[0]).push(word);
  }
  return index;
}

// The bot's next word, or null when it has none. `common` is the canonical hint list.
export function botMove({ chain, lang, dictionary, index, common, level = 'normal', rng = Math.random }) {
  const letter = sonHarf(chain.at(-1));
  const used = new Set(chain);
  const fresh = w => !used.has(w);
  const commonHere = (common.get(letter) || []).filter(fresh);
  let pool;
  if (level === 'easy') {
    const short = commonHere.filter(w => w.length <= 6);
    pool = short.length ? short : commonHere;
  } else if (level === 'normal') {
    pool = commonHere.length ? commonHere : (index.get(letter) || []).filter(w => w.length <= 9 && fresh(w));
  } else {
    const answers = w => (common.get(sonHarf(w)) || []).filter(n => fresh(n) && n !== w).length;
    pool = (index.get(letter) || []).filter(w => w.length >= 3 && w.length <= 10 && fresh(w));
    if (pool.length > 400) { pool = Array.from({ length: 400 }, () => pool[Math.floor(rng() * pool.length)]); }
    pool = [...new Set(pool)].map(w => [w, answers(w)]).filter(([, n]) => n > 0).sort((a, b) => a[1] - b[1]).slice(0, 6).map(([w]) => w);
  }
  for (let tries = 0; tries < 8 && pool.length; tries++) {
    const word = pool[Math.floor(rng() * pool.length)];
    if (!('hata' in dene(chain, word, lang, dictionary))) { return word; }
    pool = pool.filter(w => w !== word);
  }
  return null;
}
