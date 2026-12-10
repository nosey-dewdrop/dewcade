// sudoku: a newspaper puzzle under the desk lamp. Solo at four levels, or in
// a room: solve one board together (shared hearts) or race on the same
// puzzle (separate boards, a mistake costs 15 s). Host-authoritative: the
// guest sends each placement, the host checks it against the solution and
// broadcasts a small delta; a full state goes out on join and every 3 s.
import { PAL, crisp, reducedMotion, rect, text } from '../common/pixel.js';
import { sfx } from '../common/sfx.js';
import { overlay, theme, h, best } from '../common/screens.js';
import * as G from './gen.js';
import * as A from './art.js';

// *-*-*-*-*-*-*-*-*-*-*-* words *-*-*-*-*-*-*-*-*-*-*-*
const WORDS = {
  en: {
    title: 'sudoku', tagline: 'a puzzle under the lamp. every row, column and box holds each digit once.',
    coop: 'solve together', coopDesc: 'one board, shared hearts', race: 'race', raceDesc: 'same puzzle, two boards. a mistake costs 15 s',
    level: 'level', levels: { easy: 'easy', medium: 'medium', hard: 'hard', expert: 'expert' },
    phrases: { easy: '40 clues. every cell falls to plain looking.', medium: '33 clues. still no guessing.', hard: '28 clues. you will need pairs and pointing.', expert: '25 clues. deeper chains of thought.' },
    best: t => `best ${t}`, noBest: 'no best time yet',
    keys: 'click a cell, then a number. n for notes, h for a hint, u to undo, p to pause',
    keysTouch: 'tap a cell, then a number',
    you: 'you', friend: 'friend', watching: 'watching', start: 'start', waitHost: n => `${n} starts the game`,
    hostSolo: n => `${n} is solving alone. start a game together`,
    notes: 'notes', erase: 'erase', undo: 'undo', hint: 'hint', pause: 'pause', hearts: 'hearts', hints: 'hints left', time: 'time',
    canvas: 'sudoku board', cell: (r, c) => `row ${r}, column ${c}`, given: 'printed', empty: 'empty',
    why: {
      naked: d => `only ${d} fits here. its row, column and box hold the other eight.`,
      row: d => `${d} has one spot left in this row.`, col: d => `${d} has one spot left in this column.`, box: d => `${d} has one spot left in this box.`,
      peek: d => `no single step here yet, so a peek at the answer: ${d}.`
    },
    hintBy: n => `${n} used a hint. `, wrong: 'not this one', plus: '+15 s',
    solved: 'solved!', together: 'solved together!', outOf: 'out of hearts', cellsLeft: n => `${n} ${n === 1 ? 'cell' : 'cells'} to go`,
    mistakes: n => `${n} ${n === 1 ? 'mistake' : 'mistakes'}`, hintsUsed: n => `${n} ${n === 1 ? 'hint' : 'hints'} used`,
    cellsBy: (a, n) => `${a} ${n} ${n === 1 ? 'cell' : 'cells'}`,
    winRace: 'you win the race!', loseRace: n => `${n} wins the race`, raceDraw: 'a dead heat!',
    raceTime: (n, t, p) => `${n} ${t}${p ? ` (with +${p} s)` : ''}`, unfinished: (n, c, t) => `${n} unfinished, ${c} of ${t}`,
    doneIn: t => `done in ${t}`, waitFor: (n, c, t) => `waiting for ${n}. ${c} of ${t} cells.`, endRace: 'end the race',
    friendDone: (n, t) => `${n} finished in ${t}. keep going!`, friendLeft: 'your friend left the room',
    again: 'play again', menu: 'menu', paused: 'paused', pauseNote: 'p or esc to come back', pausedBy: 'the game is paused.',
    resume: 'resume', progress: (c, t) => `${c} of ${t}`
  },
  tr: {
    title: 'sudoku', tagline: 'lambanın altında bir bulmaca. her satır, sütun ve kutuda her rakam bir kez yer alır.',
    coop: 'birlikte çöz', coopDesc: 'tek tahta, ortak canlar', race: 'yarış', raceDesc: 'aynı bulmaca, iki tahta. her hata 15 sn',
    level: 'seviye', levels: { easy: 'kolay', medium: 'orta', hard: 'zor', expert: 'usta' },
    phrases: { easy: '40 ipucu. her hücre bakarak çözülür.', medium: '33 ipucu. yine tahmin gerekmez.', hard: '28 ipucu. çiftler ve kilitli adaylar gerekir.', expert: '25 ipucu. daha derin düşünce zincirleri.' },
    best: t => `rekor ${t}`, noBest: 'henüz rekor yok',
    keys: 'bir hücreye, sonra bir sayıya tıkla. n not, h ipucu, u geri al, p mola',
    keysTouch: 'bir hücreye, sonra bir sayıya dokun',
    you: 'sen', friend: 'arkadaş', watching: 'izliyorsun', start: 'başla', waitHost: n => `oyunu ${n} başlatır`,
    hostSolo: n => `${n} tek başına çözüyor. birlikte bir oyun başlatın`,
    notes: 'not', erase: 'sil', undo: 'geri al', hint: 'ipucu', pause: 'mola', hearts: 'can', hints: 'kalan ipucu', time: 'süre',
    canvas: 'sudoku tahtası', cell: (r, c) => `satır ${r}, sütun ${c}`, given: 'basılı', empty: 'boş',
    why: {
      naked: d => `buraya yalnız ${d} sığar. satırı, sütunu ve kutusu diğer sekizini tutuyor.`,
      row: d => `${d} için bu satırda tek yer kaldı.`, col: d => `${d} için bu sütunda tek yer kaldı.`, box: d => `${d} için bu kutuda tek yer kaldı.`,
      peek: d => `burada henüz tek adımlık bir çıkarım yok, cevaba bir göz attık: ${d}.`
    },
    hintBy: n => `${n} ipucu kullandı. `, wrong: 'bu değil', plus: '+15 sn',
    solved: 'çözüldü!', together: 'birlikte çözdünüz!', outOf: 'canlar bitti', cellsLeft: n => `${n} hücre kaldı`,
    mistakes: n => `${n} hata`, hintsUsed: n => `${n} ipucu kullanıldı`,
    cellsBy: (a, n) => `${a} ${n} hücre`,
    winRace: 'yarışı kazandın!', loseRace: n => `yarışı ${n} kazandı`, raceDraw: 'başa baş!',
    raceTime: (n, t, p) => `${n} ${t}${p ? ` (+${p} sn dahil)` : ''}`, unfinished: (n, c, t) => `${n} bitiremedi, ${c}/${t}`,
    doneIn: t => `${t} sürede bitti`, waitFor: (n, c, t) => `${n} bekleniyor. ${c}/${t} hücre.`, endRace: 'yarışı bitir',
    friendDone: (n, t) => `${n} ${t} sürede bitirdi. devam!`, friendLeft: 'arkadaşın odadan çıktı',
    again: 'tekrar', menu: 'menü', paused: 'mola', pauseNote: 'dönmek için p ya da esc', pausedBy: 'oyun molada.',
    resume: 'devam', progress: (c, t) => `${c}/${t}`
  }
};

const CSS = `
.sd{position:absolute;inset:0;overflow:hidden;color:var(--cr0);background:${PAL.wd2};user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;line-height:1}
.sd-cv{position:absolute;left:0;top:0;display:block;image-rendering:pixelated;touch-action:none;outline:none}
.sd-pane{position:absolute;display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0}
.sd-pane[hidden],.sd [hidden]{display:none!important}
.sd-card{position:relative;background:var(--ink1);color:var(--cr0);clip-path:var(--step);padding:10px 12px 12px;box-shadow:inset 0 calc(var(--u)*-2) 0 var(--ink0),inset 0 var(--u) 0 var(--ink2);flex:none}
.sd-clock{display:flex;align-items:center;gap:10px;justify-content:space-between}
.sd-time{font-size:48px;color:var(--g4);letter-spacing:1px}
.sd-time.pen{color:${PAL.co3}}
.sd-level{font-size:21px;color:var(--cr2);margin-right:6px}
.sd-row{display:flex;align-items:center;gap:6px;margin-top:10px}
.sd-row canvas{display:block}
.sd-lives{display:flex;align-items:center;gap:5px}
.sd-lives canvas.pop{animation:sd-pop .5s steps(5)}
.sd-hintc{display:flex;align-items:center;gap:5px;margin-left:auto;font-size:24px;color:var(--go4)}
.sd-pbtn{flex:none;min-height:42px!important;min-width:46px!important;padding:0 10px!important}
.sd-mate{display:flex;flex-direction:column;gap:6px}
.sd-who{display:flex;align-items:center;gap:8px;font-size:21px;white-space:nowrap;overflow:hidden}
.sd-who i{width:12px;height:12px;flex:none;box-shadow:inset 0 -3px 0 rgba(23,19,31,.35)}
.sd-who b{font-weight:400;margin-left:auto;color:var(--g4)}
.sd-sil{display:flex;align-items:center;gap:10px}
.sd-sil canvas{display:block;image-rendering:pixelated;flex:none}
.sd-sil .sd-who{flex-direction:column;align-items:flex-start;gap:4px}
.sd-sil .sd-who b{margin-left:0;font-size:26px}
.sd-bar{height:8px;background:var(--ink0);clip-path:var(--step);position:relative;flex:none;width:100%}
.sd-bar span{position:absolute;left:0;top:0;bottom:0;background:var(--te3)}
.sd-tip{flex:none;background:var(--cr0);color:var(--wd0);clip-path:var(--step);padding:8px 12px 10px;font-size:19px;line-height:1.12;box-shadow:inset 0 calc(var(--u)*-2) 0 var(--cr2)}
.sd-tip b{font-weight:400;color:${PAL.ro1}}
.sd-pad{display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:1fr;gap:6px;flex:1 1 auto;min-height:0}
.sd-key{position:relative;font-size:var(--kf,40px)!important;min-height:44px;padding:0!important;height:100%;width:100%}
.sd-key small{position:absolute;right:7px;bottom:6px;font-size:14px;color:var(--wd3)}
.sd-key.done{background:var(--ink2)!important;color:var(--mt2)!important;box-shadow:inset 0 0 0 var(--u) var(--ink0)!important}
.sd-key.done small{display:none}
.sd-key.noting{font-size:24px!important;color:var(--wd3);align-items:flex-start!important;justify-content:flex-start!important;padding:8px 0 0 10px!important}
.sd-tools{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;flex:none}
.sd-tools .px-btn{font-size:18px;min-height:50px;flex-direction:column;gap:3px;padding:6px 2px 8px}
.sd-tools .px-btn canvas{display:block}
.sd-tools .px-btn b{font-weight:400;font-size:15px;position:absolute;right:6px;top:5px;color:var(--wd3)}
.sd-tools .px-btn{position:relative}
.sd-tools .px-btn[aria-pressed="true"]{background:var(--g3);color:var(--ink1)}
.sd-top{flex-direction:row;align-items:stretch}
.sd-top .sd-card{flex:1 1 auto;display:flex;align-items:center;gap:10px;padding:6px 10px 8px}
.sd-top .sd-time{font-size:34px}
.sd-top .sd-level{font-size:17px;padding:0}
.sd-top .sd-row{margin:0}
.sd-top .sd-pbtn{position:static;flex:none}
.sd-top .sd-hintc{margin-left:0;font-size:20px}
.sd-top .sd-mate{flex-direction:row;align-items:center;gap:8px}
.sd-top .sd-sil{gap:6px}
.sd-top .sd-sil .sd-who b{font-size:18px}
.sd-bottom .sd-pad{grid-template-columns:repeat(9,minmax(0,1fr));gap:4px;flex:none}
.sd-bottom .sd-key{min-width:0!important}
.sd-bottom .sd-tools .px-btn{min-height:0;height:var(--th,48px)}
.sd-bottom .sd-key{font-size:var(--kf,30px)!important}
.sd-bottom .sd-key small{right:3px;bottom:3px;font-size:12px}
.sd-bottom .sd-key.noting{font-size:18px!important;padding:5px 0 0 5px!important}
.sd-bottom .sd-tip{font-size:17px;padding:6px 10px 8px;height:50px;box-sizing:border-box;display:flex;align-items:center;overflow:hidden}
.sd-bottom .sd-tip[hidden]{display:flex!important;visibility:hidden}
.sd-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sd .px-overlay{background:rgba(23,19,31,.5);overflow:auto}
.sd-opts{display:grid;gap:8px;margin:4px 0 6px;justify-items:center}
.sd-opt{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px 10px;font-size:18px;color:var(--cr2)}
.sd-phrase{font-size:17px;color:var(--cr2);margin:0;min-height:1em;text-align:center}
.sd-best{color:var(--go4)}
.sd .px-art canvas.sd-portrait{width:132px;height:90px;image-rendering:pixelated}
@keyframes sd-pop{0%{transform:scale(1.5)}40%{transform:translateY(-4px)}100%{transform:none}}
@media (max-width:640px){
  .sd-tools .px-btn{min-height:44px;font-size:15px}
  .sd .px-art canvas.sd-portrait{width:88px;height:60px}
  .sd-opt{font-size:16px}
  .sd-opts .px-seg button{font-size:18px;padding-left:calc(var(--u)*3);padding-right:calc(var(--u)*3)}
}
@media (prefers-reduced-motion:reduce){.sd-lives canvas.pop{animation:none}}
`;

// *-*-*-*-*-*-*-*-*-*-*-* rules *-*-*-*-*-*-*-*-*-*-*-*
const LEVELS = G.LEVELS;
const MODES = ['solo', 'coop', 'race'];
const PHASES = ['title', 'play', 'over'];
const ENDS = ['solved', 'hearts', 'ended'];
const WHYS = ['naked', 'row', 'col', 'box', 'peek'];
const HEARTS = 3, HINTS = 3, PENALTY = 15000, MAX_MS = 360000000, CAP = 360000;
// result score: level-weighted points, higher is better: weight x 36000 / (seconds + 60)
const WEIGHT = { easy: 1, medium: 2, hard: 3, expert: 4 };
export const points = (level, secs) => Math.max(1, Math.round((WEIGHT[level] || 1) * 36000 / (secs + 60)));
const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)), hh = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (hh ? hh + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const SEAT_COLOR = ['ro2', 'te2'], SEAT_SHADE = ['ro4', 'te4'], SEAT_FRAME = ['ro3', 'te3'], SEAT_CSS = [PAL.ro3, PAL.te3];
const PREF_KEY = 'dewcade-sudoku-v1';
const loadPrefs = () => { const out = { level: 'easy', mode: 'coop' }; try { const v = JSON.parse(localStorage.getItem(PREF_KEY) || 'null'); if (v && LEVELS.includes(v.level)) out.level = v.level; if (v && (v.mode === 'coop' || v.mode === 'race')) out.mode = v.mode; } catch {} return out; };
const savePrefs = p => { try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch {} };
const bestTime = (mode, level) => { const v = best('sudoku', `${mode}-${level}`); return v > 0 ? (CAP - v) * 1000 : null; };

// *-*-*-*-*-*-*-*-*-*-*-* network checks *-*-*-*-*-*-*-*-*-*-*-*
const DIG = /^[0-9]{81}$/, SOL = /^[1-9]{81}$/, OWN = /^[0-3]{81}$/, BIN = /^[01]{81}$/;
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const isPlainObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const verified = new Map();
// The puzzle and its solution: a full valid grid, givens taken from it, and
// exactly one solution. Cached, so a repeated state costs nothing.
function puzzleOk(p, s) {
  if (typeof p !== 'string' || typeof s !== 'string' || !DIG.test(p) || !SOL.test(s)) return false;
  const k = p + s;
  if (verified.has(k)) return verified.get(k);
  let ok = G.complete(s);
  for (let i = 0; ok && i < 81; i++) if (p[i] !== '0' && p[i] !== s[i]) ok = false;
  if (ok) { const out = G.solve(p, 2); ok = out.count === 1 && G.toString(out.solution) === s; }
  if (verified.size > 24) verified.clear();
  verified.set(k, ok);
  return ok;
}
function cleanRacer(r, p) {
  if (!isPlainObject(r) || typeof r.f !== 'string' || !BIN.test(r.f)) return null;
  for (let i = 0; i < 81; i++) if (r.f[i] === '1' && p[i] !== '0') return null;
  if (!isInt(r.m, 0, 999) || !isInt(r.h, 0, HINTS) || typeof r.q !== 'boolean') return null;
  if (r.t !== null && !(Number.isFinite(r.t) && r.t >= 0 && r.t <= MAX_MS)) return null;
  return { f: r.f, m: r.m, h: r.h, t: r.t, q: r.q };
}
export function cleanState(v) {
  if (!isPlainObject(v) || v.v !== 1) return null;
  if (!PHASES.includes(v.phase) || !MODES.includes(v.mode) || !LEVELS.includes(v.level)) return null;
  if (!Number.isSafeInteger(v.n) || v.n < 0 || !isInt(v.seed, 0, 0xffffffff) || typeof v.paused !== 'boolean') return null;
  if (!Number.isFinite(v.el) || v.el < 0 || v.el > MAX_MS) return null;
  if (!isPlainObject(v.pick) || !['coop', 'race'].includes(v.pick.mode) || !LEVELS.includes(v.pick.level)) return null;
  const blank = v.p === '' && v.s === '';
  if (blank ? v.phase !== 'title' : !puzzleOk(v.p, v.s)) return null;
  if (!isInt(v.hearts, 0, HEARTS) || !isInt(v.hints, 0, HINTS)) return null;
  if (!Array.isArray(v.cur) || v.cur.length !== 2 || !v.cur.every(c => isInt(c, -1, 80))) return null;
  const end = v.end == null ? null : ENDS.includes(v.end) ? v.end : false;
  if (end === false || (v.phase === 'over' && !end)) return null;
  let race = null, b = null, o = null;
  if (v.mode === 'race') {
    if (v.b != null || v.o != null || blank || !Array.isArray(v.race) || v.race.length !== 2) return null;
    race = v.race.map(r => cleanRacer(r, v.p));
    if (race.some(r => !r)) return null;
  } else {
    if (v.race != null) return null;
    if (blank) { if (v.b != null || v.o != null) return null; }
    else {
      if (typeof v.b !== 'string' || !DIG.test(v.b) || typeof v.o !== 'string' || !OWN.test(v.o)) return null;
      for (let i = 0; i < 81; i++) {
        const given = v.p[i] !== '0';
        if (given ? (v.b[i] !== v.p[i] || v.o[i] !== '0') : (v.b[i] === '0') !== (v.o[i] === '0')) return null;
      }
      b = v.b; o = v.o;
    }
  }
  return { v: 1, phase: v.phase, mode: v.mode, level: v.level, seed: v.seed, n: v.n, paused: v.paused, el: v.el, pick: { mode: v.pick.mode, level: v.pick.level }, p: v.p, s: v.s, b, o, hearts: v.hearts, hints: v.hints, cur: [v.cur[0], v.cur[1]], race, end };
}
export function cleanDelta(v) {
  if (!isPlainObject(v) || v.kind !== 'd') return null;
  if (!Number.isSafeInteger(v.n) || v.n < 0 || !isInt(v.b, 0, 1) || !isInt(v.i, 0, 80) || !isInt(v.v, 0, 9) || !isInt(v.by, 0, 3)) return null;
  if (typeof v.ok !== 'boolean' || !isInt(v.hearts, 0, HEARTS) || !isInt(v.hints, 0, HINTS)) return null;
  const why = v.why == null ? null : WHYS.includes(v.why) ? v.why : false;
  if (why === false || !Number.isFinite(v.el) || v.el < 0 || v.el > MAX_MS) return null;
  const m = v.m == null ? 0 : v.m, w = v.w == null ? 0 : v.w;
  if (!isInt(m, 0, 999) || !isInt(w, 0, 1)) return null;
  return { n: v.n, b: v.b, i: v.i, v: v.v, by: v.by, ok: v.ok, hearts: v.hearts, hints: v.hints, why, el: v.el, m, w };
}
export function cleanPut(v) {
  if (!isPlainObject(v) || v.kind !== 'put' || !isInt(v.i, 0, 80) || !isInt(v.v, 0, 9)) return null;
  return { i: v.i, v: v.v };
}

// *-*-*-*-*-*-*-*-*-*-*-* mount *-*-*-*-*-*-*-*-*-*-*-*
export function mount(container, { lang = 'en', onResult = () => {}, session = null, initialState = null, onQuit = null, theme: th = null } = {}) {
  const L = WORDS[lang === 'tr' ? 'tr' : 'en'];
  const lower = s => String(s).toLocaleLowerCase(lang === 'tr' ? 'tr' : 'en');
  const abort = new AbortController(), opt = { signal: abort.signal };
  const info = () => session?.info() || { role: null, me: 0, connected: false, names: [] };
  const role = () => info().role;
  const isGuest = () => role() === 'guest' || role() === 'watch';
  const watching = () => role() === 'watch';
  const online = () => !!info().connected;
  const seat = () => (role() === 'guest' ? 1 : 0);
  const typing = e => e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
  const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const still = reducedMotion();
  const quit = () => (onQuit ? onQuit() : document.getElementById?.('back-world')?.click?.());
  const nameOf = k => (!watching() && k === seat() && (online() || k === 0) ? L.you : lower(String(info().names?.[k] || L.friend)).slice(0, 12));
  const otherName = () => nameOf(1 - seat());

  // *-*-*-*-*-*-*-*-*-*-*-* dom *-*-*-*-*-*-*-*-*-*-*-*
  const cv = h('canvas', { class: 'sd-cv', width: 320, height: 200, tabindex: '0', role: 'img', 'aria-label': L.canvas });
  const timeEl = h('span', { class: 'sd-time', 'aria-label': L.time }, '0:00');
  const levelEl = h('span', { class: 'sd-level' });
  const lives = h('span', { class: 'sd-lives', role: 'img', 'aria-label': L.hearts });
  const hintCount = h('span', {}, '3');
  const hintc = h('span', { class: 'sd-hintc', role: 'img', 'aria-label': L.hints }, A.icon(A.bulb(true), 2), hintCount);
  const pauseBtn = h('button', { class: 'px-btn small sd-pbtn', type: 'button', id: 'sudoku-pause', 'aria-label': L.pause, title: L.pause }, A.icon(pauseSprite(), 3));
  const statusCard = h('div', { class: 'sd-card' });
  const mateCard = h('div', { class: 'sd-card sd-mate' });
  const tip = h('div', { class: 'sd-tip', role: 'status', 'aria-live': 'polite', hidden: true });
  const keys = [];
  for (let d = 1; d <= 9; d++) {
    const left = h('small', {}, '');
    const b = h('button', { class: 'px-btn sd-key', type: 'button', 'data-d': String(d), 'aria-label': String(d) }, h('span', {}, String(d)), left);
    b.addEventListener('pointerdown', e => e.preventDefault(), opt);   // keep focus on the board
    b.addEventListener('click', () => { input(d); }, opt);
    keys.push({ b, left });
  }
  const pad = h('div', { class: 'sd-pad', role: 'group', 'aria-label': 'digits' }, ...keys.map(k => k.b));
  const tool = (id, label, spr) => {
    const b = h('button', { class: 'px-btn small', type: 'button', id: 'sudoku-' + id, 'aria-label': label, title: label }, A.icon(spr, 2), h('span', {}, label));
    b.addEventListener('pointerdown', e => e.preventDefault(), opt);
    return b;
  };
  const notesBtn = tool('notes', L.notes, A.pencil());
  notesBtn.setAttribute('aria-pressed', 'false');
  notesBtn.querySelector('canvas').style.width = '42px'; notesBtn.querySelector('canvas').style.height = '12px';
  const eraseBtn = tool('erase', L.erase, eraserSprite());
  const undoBtn = tool('undo', L.undo, arrowSprite());
  const hintBtn = tool('hint', L.hint, A.bulb(true));
  const hintBadge = h('b', {}, '3');
  hintBtn.append(hintBadge);
  const tools = h('div', { class: 'sd-tools' }, notesBtn, eraseBtn, undoBtn, hintBtn);
  const paneA = h('div', { class: 'sd-pane' }), paneB = h('div', { class: 'sd-pane' });
  const sr = h('div', { class: 'sd-sr', 'aria-live': 'polite' });
  const root = h('div', { class: 'sd' }, h('style', {}, CSS), cv, paneA, paneB, sr);
  theme(root, th || ['#3b2328', '#7d3650', '#c98d5e', '#f6b9b8', '#fff6e2']);
  container.replaceChildren(root);
  const ctx = crisp(cv.getContext('2d'));
  const ov = overlay(root, { lang });

  // *-*-*-*-*-*-*-*-*-*-*-* state *-*-*-*-*-*-*-*-*-*-*-*
  const prefs = loadPrefs();
  // st is what the host broadcasts (minus the boards, serialized on send)
  let st = { v: 1, phase: 'title', mode: 'solo', level: prefs.level, seed: 0, n: 0, paused: false, el: 0, pick: { mode: prefs.mode, level: prefs.level }, p: '', s: '', hearts: HEARTS, hints: HINTS, cur: [-1, -1], end: null };
  let P = new Int8Array(81), S = new Int8Array(81);
  const B = [new Int8Array(81), new Int8Array(81)], O = [new Int8Array(81), new Int8Array(81)];
  const racer = () => ({ m: 0, h: HINTS, t: null, q: false });
  let racers = [racer(), racer()];
  let notes = new Uint16Array(81), undoStack = [], notesMode = false;
  let sel = 40, cursorOn = false, dead = false, reported = false, overAt = 0, shown = '', sysPaused = false;
  let runMs = 0, runFrom = null, elBase = 0, elAt = 0, clock = 0, lastSend = 0, lastCurSend = 0, curDirty = false;
  let fx = [], parts = [], shakeAt = -1e9, floats = [], unitGlow = null;
  let tipText = '', tipUntil = 0, generating = false, gotFirst = false, readyAt = -1e9;
  const pending = new Map();   // guest: cell -> digit we predicted, until the host's delta arrives
  const askAt = {};

  const raceMode = () => st.mode === 'race';
  const myBoard = () => (raceMode() ? seat() : 0);
  const viewBoard = () => myBoard();
  const canAct = () => !watching() && st.phase === 'play' && !st.paused && !!st.p && !(raceMode() && (racers[myBoard()].t != null || racers[myBoard()].q)) && !(isGuest() && !online());
  const ownerOf = k => (raceMode() ? k + 1 : seat() + 1);
  const locked = (k, i) => !!P[i] || (B[k][i] !== 0 && B[k][i] === S[i]);
  const wrongAt = (k, i) => B[k][i] !== 0 && B[k][i] !== S[i];
  const openCells = () => { let n = 0; for (let i = 0; i < 81; i++) if (!P[i]) n++; return n; };
  const correctCount = (k, owner = 0) => { let n = 0; for (let i = 0; i < 81; i++) if (!P[i] && B[k][i] && B[k][i] === S[i] && (!owner || O[k][i] === owner)) n++; return n; };
  const boardDone = k => { for (let i = 0; i < 81; i++) if (B[k][i] !== S[i]) return false; return true; };
  const fillOf = k => { let s = ''; for (let i = 0; i < 81; i++) s += !P[i] && B[k][i] && B[k][i] === S[i] ? '1' : '0'; return s; };
  function elapsed() {
    if (!isGuest()) return runMs + (runFrom != null ? performance.now() - runFrom : 0);
    return elBase + (st.phase === 'play' && !st.paused && gotFirst ? performance.now() - elAt : 0);
  }
  const shownTime = () => {
    if (!raceMode()) return elapsed();
    const r = racers[myBoard()];
    return (r.t != null ? r.t : elapsed()) + PENALTY * r.m;
  };

  // *-*-*-*-*-*-*-*-*-*-*-* layout *-*-*-*-*-*-*-*-*-*-*-*
  const PAD = 8, GAP = 10;
  let lay = { k: 1, S: 18, css: 1, cw: 320, ch: 200, ox: 0, oy: 0, NB: 0, mode: 'land' };
  let deskCv = null, paperCv = null, gridCv = null, tintCv = null, artKey = '';
  function fit(availCss, dpr) {
    const dev = availCss * dpr;
    let bestFit = null;
    for (let k = 1; k <= 16; k++) {
      const S = Math.floor((dev / k - 2 * A.M - 14) / 9);
      if (S < 18) continue;
      const size = k * A.boardSize(S);
      if (!bestFit || size > bestFit.size) bestFit = { k, S, size };
    }
    if (!bestFit) return { k: 1, S: 18, css: availCss / A.boardSize(18), smooth: true };
    // a chunkier pixel is worth up to 3 % of board size
    let pick = bestFit;
    for (let k = 16; k > bestFit.k; k--) {
      const S = Math.floor((dev / k - 2 * A.M - 14) / 9);
      if (S >= 18 && k * A.boardSize(S) >= bestFit.size * 0.97) { pick = { k, S, size: k * A.boardSize(S) }; break; }
    }
    return { k: pick.k, S: pick.S, css: pick.k / dpr };
  }
  function layout() {
    const r = root.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = window.devicePixelRatio || 1, W = r.width, H = r.height;
    const tall = !(W >= H * 1.1 && W >= 560);
    let f, mode, topH = 0, botH = 0, tipH = 0;
    if (tall) {
      topH = W <= 640 ? 52 : 60;
      let keyH = Math.round(Math.max(54, Math.min(84, (W - PAD * 2) / 9 * 1.45)));
      let toolsH = W <= 640 ? 46 : 54;
      tipH = 50;
      const availH = H - PAD * 2 - topH - toolsH - 6 - keyH - tipH - GAP * 3;
      f = fit(Math.max(120, Math.min(W - PAD * 2, availH)), dpr);
      // spare height goes to the keys you press most, then the tools and the clock
      const boardNow = f.smooth ? Math.min(W - PAD * 2, availH) : f.k * A.boardSize(f.S) / dpr;
      const spare = Math.max(0, availH - boardNow);
      const gk = Math.min(Math.round(spare * 0.55), 22), gt = Math.min(Math.round(spare * 0.2), 12), gh = Math.min(Math.round(spare * 0.15), 10);
      keyH += gk; toolsH += gt; topH += gh;
      botH = toolsH + 6 + keyH;
      mode = 'tall';
      lay.keyH = keyH; lay.toolsH = toolsH;
    } else {
      const paneMin = W < 900 ? 236 : 270;
      f = fit(Math.max(120, Math.min(H - PAD * 2, W - PAD * 2 - GAP - paneMin)), dpr);
      const boardCss = f.smooth ? Math.min(H - PAD * 2, W - PAD * 2 - GAP - paneMin) : f.k * A.boardSize(f.S) / dpr;
      const rest = W - PAD * 2 - boardCss - GAP * 2;
      mode = rest >= 470 ? 'wide' : 'land';
    }
    const { k, S, css } = f, NB = A.boardSize(S), boardCss = NB * css;
    const cw = Math.ceil(W / css), ch = Math.ceil(H / css);
    let bx, by, aRect = null, bRect = null, matR;
    if (mode === 'tall') {
      const gh = topH + GAP + boardCss + GAP + tipH + GAP + botH;
      by = Math.max(PAD, (H - gh) / 2) + topH + GAP;
      bx = (W - boardCss) / 2;
      const width = Math.min(W - PAD * 2, Math.max(boardCss, Math.min(W - PAD * 2, 560)));
      const lx = (W - width) / 2;
      aRect = { left: lx, top: by - GAP - topH, width, height: topH };
      bRect = { left: lx, top: by + boardCss + GAP, width, height: tipH + GAP + botH };
      matR = { x: lx - 6, y: aRect.top - 6, w: width + 12, h: bRect.top + bRect.height - aRect.top + 12 };
    } else if (mode === 'wide') {
      const rest = W - PAD * 2 - boardCss - GAP * 2;
      const aw = Math.min(310, Math.floor(rest * 0.44)), bw = Math.min(380, rest - aw);
      const gw = aw + GAP + boardCss + GAP + bw;
      const gx = (W - gw) / 2;
      by = (H - boardCss) / 2; bx = gx + aw + GAP;
      aRect = { left: gx, top: by, width: aw, height: boardCss };
      bRect = { left: bx + boardCss + GAP, top: by, width: bw, height: boardCss };
      matR = { x: gx - 10, y: by - 10, w: gw + 20, h: boardCss + 20 };
    } else {
      const pw = Math.max(200, Math.min(360, W - PAD * 2 - boardCss - GAP));
      const gw = boardCss + GAP + pw, gx = Math.max(PAD, (W - gw) / 2);
      by = (H - boardCss) / 2; bx = gx;
      bRect = { left: bx + boardCss + GAP, top: by, width: pw, height: boardCss };
      matR = { x: gx - 10, y: by - 10, w: gw + 20, h: boardCss + 20 };
    }
    const ox = Math.round(bx / css), oy = Math.round(by / css);
    lay = { ...lay, k, S, css, cw, ch, ox, oy, NB, mode, smooth: !!f.smooth, aRect, bRect, mat: { x: Math.round(matR.x / css), y: Math.round(matR.y / css), w: Math.round(matR.w / css), h: Math.round(matR.h / css) } };
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    cv.style.width = cw * css + 'px'; cv.style.height = ch * css + 'px';
    crisp(ctx);
    placePanes();
    // digit keys: the numeral fills about half the key
    requestAnimationFrame(() => { const r0 = keys[0].b.getBoundingClientRect(); if (r0.width) pad.style.setProperty('--kf', Math.round(Math.max(24, Math.min(72, Math.min(r0.width * 0.62, r0.height * 0.5)))) + 'px'); });
    artKey = '';
    hudKey = '';
  }
  function placePanes() {
    const { mode, aRect, bRect } = lay;
    const put = (el, rc) => { if (!rc) { el.hidden = true; return; } el.hidden = false; Object.assign(el.style, { left: rc.left + 'px', top: rc.top + 'px', width: rc.width + 'px', height: rc.height + 'px' }); };
    paneA.className = 'sd-pane' + (mode === 'tall' ? ' sd-top' : '');
    mateCard.className = mode === 'tall' ? 'sd-mate' : 'sd-card sd-mate';
    paneB.className = 'sd-pane' + (mode === 'tall' ? ' sd-bottom' : '');
    put(paneA, aRect); put(paneB, bRect);
    if (mode === 'tall') {
      paneA.replaceChildren(statusCard);
      statusCard.replaceChildren(timeEl, levelEl, lives, hintc, mateCard, pauseBtn);
      paneB.replaceChildren(...(watching() ? [tip] : [tip, tools, pad]));
      pad.style.height = lay.keyH + 'px';
      tools.style.setProperty('--th', lay.toolsH + 'px');
    } else {
      statusCard.replaceChildren(h('div', { class: 'sd-clock' }, timeEl, pauseBtn), h('div', { class: 'sd-row' }, levelEl, lives, hintc));
      pad.style.height = '';
      const input = watching() ? [] : [pad, tools];
      if (mode === 'wide') { paneA.replaceChildren(statusCard, mateCard, tip); paneB.replaceChildren(...input); }
      else paneB.replaceChildren(statusCard, mateCard, tip, ...input);
    }
  }
  function ensureArt() {
    const key = [lay.cw, lay.ch, lay.S, lay.ox, lay.oy, lay.mat.x, lay.mat.y, lay.mat.w, lay.mat.h].join('|');
    if (key === artKey && deskCv) return;
    artKey = key;
    let light = [lay.ox + lay.NB * 0.35, lay.oy + lay.NB * 0.2], lampAt = null;
    if (lay.mode === 'wide' && lay.aRect) {
      // the lamp stands in the lower part of the left column, its shade toward the page
      const ax = lay.aRect.left / lay.css, aw = lay.aRect.width / lay.css, ab = (lay.aRect.top + lay.aRect.height) / lay.css;
      const free = (lay.aRect.height - 150) / lay.css, s = Math.max(1, Math.min(4, Math.floor(Math.min(free / 64, aw / 34))));
      if (free >= 60) lampAt = [Math.round(ax + aw * 0.3), Math.round(ab - 4), s];
    }
    deskCv = A.desk(lay.cw, lay.ch, lay.mat, light, 7, lampAt);
    // mug and pencil only in free desk space, never under play
    const dx = deskCv.getContext('2d');
    const leftFree = lay.mat.x - 4, rightFree = lay.cw - (lay.mat.x + lay.mat.w) - 4;
    if (leftFree >= 26) dx.drawImage(A.mug(), Math.round(lay.mat.x / 2 - 7), Math.round(lay.mat.y + lay.mat.h * 0.72));
    if (rightFree >= 30) { dx.save(); dx.translate(lay.mat.x + lay.mat.w + Math.round(rightFree / 2) - 4, lay.mat.y + 18); dx.rotate(1.2); dx.drawImage(A.pencil(), 0, 0); dx.restore(); }
    paperCv = A.paper(lay.S);
    gridCv = document.createElement('canvas'); gridCv.width = lay.NB; gridCv.height = lay.NB;
    A.grid(crisp(gridCv.getContext('2d')), 0, 0, lay.S);
    tintCv = A.tints(lay.S);
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => layout()) : null;
  ro?.observe(root);
  window.addEventListener('resize', layout, opt);
  const cellXY = (i, ox = lay.ox, oy = lay.oy) => [ox + A.cellOff(i % 9, lay.S), oy + A.cellOff((i / 9) | 0, lay.S)];
  function cellAt(ax, ay) {
    const S = lay.S;
    for (let c = 0; c < 9; c++) {
      const x0 = lay.ox + A.cellOff(c, S);
      if (ax >= x0 - 1 && ax < x0 + S + 1) {
        for (let r = 0; r < 9; r++) { const y0 = lay.oy + A.cellOff(r, S); if (ay >= y0 - 1 && ay < y0 + S + 1) return r * 9 + c; }
      }
    }
    return -1;
  }
  const toArt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * lay.cw, (e.clientY - r.top) / r.height * lay.ch]; };

  // *-*-*-*-*-*-*-*-*-*-*-* generator worker *-*-*-*-*-*-*-*-*-*-*-*
  let worker = null, workerOk = true, genReq = 0;
  const genWaits = new Map();
  function generate(seed, level) {
    return new Promise(resolve => {
      const id = ++genReq;
      if (workerOk && typeof Worker === 'function' && !worker) {
        try {
          worker = new Worker(new URL('./gen.js', import.meta.url), { type: 'module' });
          worker.onmessage = e => { const w = genWaits.get(e.data?.id); if (w) { genWaits.delete(e.data.id); w(e.data); } };
          worker.onerror = () => { workerOk = false; worker?.terminate(); worker = null; for (const [, w] of genWaits) w(null); genWaits.clear(); };
        } catch { workerOk = false; worker = null; }
      }
      const local = () => { const t = performance.now(); const out = G.generate(seed, level); out.ms = performance.now() - t; resolve(out); };
      if (!worker) { setTimeout(local, 0); return; }
      genWaits.set(id, res => (res && !res.error && res.puzzle ? resolve(res) : local()));
      worker.postMessage({ id, seed, level });
    });
  }

  // *-*-*-*-*-*-*-*-*-*-*-* puzzle and boards *-*-*-*-*-*-*-*-*-*-*-*
  function loadPuzzle(p, s) {
    P = G.toCells(p); S = G.toCells(s);
    for (const k of [0, 1]) { B[k] = Int8Array.from(P); O[k] = new Int8Array(81); }
    racers = [racer(), racer()];
    notes = new Uint16Array(81); undoStack = []; pending.clear();
    fx = []; parts = []; floats = []; unitGlow = null;
    sel = firstOpen(40);
  }
  function firstOpen(from) {
    if (from >= 0 && !P[from]) return from;
    for (let d = 0; d < 81; d++) for (const i of [from + d, from - d]) if (i >= 0 && i < 81 && !P[i]) return i;
    return 40;
  }
  function wire() {
    const out = { v: 1, phase: st.phase, mode: st.mode, level: st.level, seed: st.seed, n: st.n, paused: st.paused, el: Math.round(elapsed()), pick: { ...st.pick }, p: st.p, s: st.s, b: null, o: null, hearts: st.hearts, hints: st.hints, cur: [...st.cur], race: null, end: st.end };
    if (st.p && raceMode()) out.race = [0, 1].map(k => ({ f: fillOf(k), m: racers[k].m, h: racers[k].h, t: racers[k].t == null ? null : Math.round(racers[k].t), q: racers[k].q }));
    else if (st.p) { out.b = G.toString(B[0]); out.o = Array.from(O[0]).join(''); }
    return out;
  }
  function broadcast() {
    if (isGuest() || !session) return;
    session.send({ kind: 'state', state: wire() });
    lastSend = clock;
  }

  // *-*-*-*-*-*-*-*-*-*-*-* host: the rules *-*-*-*-*-*-*-*-*-*-*-*
  // One placement on board k by seat `who`. v = 0 erases. why marks a hint.
  function hostPut(k, i, v, who, why = null) {
    if (isGuest() || st.phase !== 'play' || st.paused || P[i]) return false;
    if (raceMode() && (racers[k].t != null || racers[k].q)) return false;
    const cur = B[k][i];
    if (cur && cur === S[i]) return false;   // a correct digit is final
    if (v === cur) return false;
    if (v === 0 && !cur) return false;
    const by = why ? 3 : (raceMode() ? k : who) + 1;
    B[k][i] = v; O[k][i] = v ? by : 0;
    const ok = !v || v === S[i];
    if (v && !ok) { if (raceMode()) racers[k].m++; else st.hearts = Math.max(0, st.hearts - 1); }
    if (why) { if (raceMode()) racers[k].h = Math.max(0, racers[k].h - 1); else st.hints = Math.max(0, st.hints - 1); }
    st.n++;
    const hints = raceMode() ? racers[k].h : st.hints;
    session?.send({ kind: 'd', n: st.n, b: k, i, v, by, ok, hearts: st.hearts, hints, why, el: Math.round(elapsed()), m: raceMode() ? racers[k].m : 0, w: who });
    if (k === viewBoard() || (!raceMode())) effects(k, i, v, ok, by, why, who);
    checkEnd();
    return true;
  }
  function hostHint(k, who, prefer) {
    if (isGuest() || st.phase !== 'play' || st.paused) return false;
    if ((raceMode() ? racers[k].h : st.hints) <= 0) return false;
    const hnt = findHint(k, prefer);
    if (!hnt) return false;
    return hostPut(k, hnt.i, hnt.d, who, hnt.why);
  }
  function findHint(k, prefer) {
    const g = new Int8Array(81);
    for (let i = 0; i < 81; i++) g[i] = B[k][i] && B[k][i] === S[i] ? B[k][i] : 0;
    let open = false; for (let i = 0; i < 81; i++) if (!g[i]) open = true;
    if (!open) return null;
    const one = G.single(g, prefer >= 0 && !g[prefer] ? prefer : -1);
    if (one) return { i: one.i, d: one.d, why: one.why };
    let i = prefer >= 0 && !g[prefer] ? prefer : -1;
    if (i < 0) for (let d = 0; d < 81 && i < 0; d++) for (const j of [40 + d, 40 - d]) if (j >= 0 && j < 81 && !g[j]) { i = j; break; }
    return { i, d: S[i], why: 'peek' };
  }
  function checkEnd() {
    if (isGuest() || st.phase !== 'play') return;
    if (raceMode()) {
      let changed = false;
      for (const k of [0, 1]) if (racers[k].t == null && !racers[k].q && boardDone(k)) { racers[k].t = elapsed(); changed = true; }
      const fin = racers.map(r => r.t != null || r.q);
      if ((fin[0] && fin[1]) || (fin[0] && !online())) { finish('solved'); return; }
      if (changed) { st.n++; broadcast(); }
      return;
    }
    if (boardDone(0)) finish('solved');
    else if (st.hearts <= 0) finish('hearts');
  }
  function finish(end) {
    if (st.phase !== 'play') return;
    runMs = elapsed(); runFrom = null;
    st.phase = 'over'; st.end = end; st.paused = false; st.n++;
    broadcast();
    ended();
  }
  // both sides: the game just ended on this screen
  function ended() {
    overAt = clock || performance.now();
    const won = outcome().mine === 'win';
    if (st.end === 'solved' && (won || !raceMode())) { if (!still) for (let i = 0; i < 81; i++) fx.push({ i, at: overAt + ((i / 9 | 0) + i % 9) * 35, dur: 380, kind: 'flash' }); }
    setTimeout(() => { if (dead) return; if (st.end === 'hearts' || outcome().mine === 'loss') sfx.lose(); else sfx.win(); }, 260);
    report();
    hudKey = '';
  }
  async function begin(mode, level) {
    if (isGuest() || generating) return;
    if (!LEVELS.includes(level)) level = 'easy';
    if (!MODES.includes(mode)) mode = 'solo';
    generating = true;
    const seed = G.randomSeed();
    const puz = await generate(seed, level);
    generating = false;
    if (dead || !puz) return;
    st = { ...st, phase: 'play', mode, level, seed, n: st.n + 1, paused: false, p: puz.puzzle, s: puz.solution, hearts: HEARTS, hints: HINTS, cur: [-1, -1], end: null };
    loadPuzzle(puz.puzzle, puz.solution);
    lastGenMs = puz.ms || 0;
    runMs = 0; runFrom = performance.now();
    reported = false; overAt = 0; notesMode = false; notesBtn.setAttribute('aria-pressed', 'false'); sysPaused = false;
    tipText = ''; tipUntil = 0;
    st.cur[seat()] = sel;
    layout();
    broadcast();
    hudKey = ''; shown = '';
    syncOverlay();
    cv.focus?.({ preventScroll: true });
  }
  let lastGenMs = 0;
  function setPaused(p) {
    if (isGuest() || st.phase !== 'play' || st.paused === p) return;
    if (p) { runMs = elapsed(); runFrom = null; } else runFrom = performance.now();
    st.paused = p; sysPaused = false;
    st.n++;
    broadcast();
    hudKey = '';
    syncOverlay();
    if (!p) cv.focus?.({ preventScroll: true });
  }
  function toTitle() {
    if (isGuest()) return;
    if (st.phase === 'play') { runMs = elapsed(); runFrom = null; }
    st.phase = 'title'; st.paused = false; st.end = null; st.n++;
    if (!st.p) st.mode = 'solo';
    broadcast();
    shown = ''; syncOverlay();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* player actions *-*-*-*-*-*-*-*-*-*-*-*
  function input(d) {
    if (!canAct()) { if (st.phase === 'play' && !st.paused) sfx.bump(); return; }
    if (notesMode) toggleNote(d); else act(d);
  }
  function act(v) {
    const k = myBoard(), i = sel;
    if (i < 0 || P[i]) { sfx.bump(); return; }
    const cur = B[k][i];
    if (cur && cur === S[i]) { sfx.bump(); return; }
    if (v === 0) {
      if (cur) doPut(i, 0);
      else if (notes[i]) { undoStack.push({ notes: [[i, notes[i]]] }); notes[i] = 0; sfx.tick(-4); }
      return;
    }
    if (cur === v) return;
    // a wrong digit can be taken back with its pencil marks; a right one is final
    if (v !== S[i]) undoStack.push({ put: i, notes: [[i, notes[i]]] });
    doPut(i, v);
  }
  function doPut(i, v) {
    const k = myBoard();
    if (!isGuest()) { hostPut(k, i, v, seat()); return; }
    // guest: show it now, the host confirms or corrects it with its delta
    const ok = !v || v === S[i];
    pending.set(i, v);
    B[k][i] = v; O[k][i] = v ? ownerOf(k) : 0;
    if (v && !ok) { if (raceMode()) racers[k].m++; else st.hearts = Math.max(0, st.hearts - 1); }
    effects(k, i, v, ok, ownerOf(k), null, seat());
    session?.send({ kind: 'put', i, v });
  }
  function toggleNote(d) {
    const k = myBoard(), i = sel;
    if (i < 0 || P[i] || B[k][i]) { sfx.bump(); return; }
    undoStack.push({ notes: [[i, notes[i]]] });
    notes[i] ^= G.bit(d);
    sfx.tick(notes[i] & G.bit(d) ? 4 : -2);
    if (undoStack.length > 300) undoStack.shift();
  }
  function undo() {
    if (!canAct()) return;
    const u = undoStack.pop();
    if (!u) { sfx.bump(); return; }
    const k = myBoard();
    if (u.put != null && B[k][u.put] && B[k][u.put] !== S[u.put]) doPut(u.put, 0);
    for (const [i, m] of u.notes || []) notes[i] = m;
    sfx.back();
  }
  function askHint() {
    if (!canAct()) return;
    const k = myBoard();
    if ((raceMode() ? racers[k].h : st.hints) <= 0) { sfx.bump(); return; }
    hintFrom = sel;
    if (!isGuest()) hostHint(k, seat(), sel);
    else session?.send({ kind: 'hint-ask', i: sel });
  }
  function togglePause() {
    if (watching() || st.phase !== 'play') return;
    if (!isGuest()) setPaused(!st.paused);
    else session?.send({ kind: 'pause-ask', p: !st.paused });
  }
  function setNotes(on) { notesMode = on; notesBtn.setAttribute('aria-pressed', String(on)); hudKey = ''; sfx.tick(on ? 6 : -3); }
  function select(i) {
    if (i < 0 || i > 80) return;
    if (i !== sel) { sel = i; sfx.tick(2); }
    if (!raceMode() && st.phase === 'play') { if (!isGuest()) { st.cur[seat()] = i; curDirty = true; } else if (!watching()) curDirty = true; }
    const r = (i / 9 | 0) + 1, c = i % 9 + 1, v = B[myBoard()][i];
    sr.textContent = `${L.cell(r, c)}: ${v ? v + (P[i] ? ' ' + L.given : '') : L.empty}`;
  }

  // *-*-*-*-*-*-*-*-*-*-*-* effects *-*-*-*-*-*-*-*-*-*-*-*
  // A placement landed on the board this screen shows.
  function effects(k, i, v, ok, by, why, who) {
    const t = clock || performance.now(), mine = who === seat() && !watching();
    if (!v) { if (mine) sfx.tick(-4); return; }
    const [x, y] = cellXY(i), cx = x + lay.S / 2, cy = y + lay.S / 2;
    if (ok) {
      notes[i] = 0;
      for (const p of G.PEERS[i]) notes[p] &= ~G.bit(v);
      for (let j = 0; j < undoStack.length; j++) undoStack[j].notes = (undoStack[j].notes || []).filter(([c]) => c !== i);
      const done = completedUnits(k, i);
      fx.push({ i, at: t, dur: 260, kind: why ? 'hint' : 'flash' });
      const colors = by === 3 ? ['lf4', 'lf5', 'cr0'] : by === 2 ? ['te3', 'te4', 'cr0'] : ['ro3', 'ro4', 'cr0'];
      burst(cx, cy, colors, 7, 0.6);
      if (done.length) {
        for (const u of done) {
          G.UNITS[u].forEach((j, n) => fx.push({ i: j, at: t + 40 + n * 45, dur: 320, kind: 'flash' }));
          G.UNITS[u].forEach((j, n) => { if (n % 2 === 0) { const [jx, jy] = cellXY(j); later(t + 60 + n * 45, () => burst(jx + lay.S / 2, jy + lay.S / 2, ['go4', 'go3', 'cr0', 'wh'], 5, 0.9)); } });
        }
        if (done.length > 1) sfx.great(by === 2 ? -2 : 0); else sfx.good(by === 2 ? -2 : 0);
      } else sfx.place(by === 2 ? -3 : by === 3 ? 5 : 0);
    } else {
      sfx.wrong();
      fx.push({ i, at: t, dur: 600, kind: 'wrong' });
      if (!still) shakeAt = t;
      if (raceMode()) floats.push({ x: cx, y: y - 2, at: t, s: '+15' });
      else heartPop = t;
      sr.textContent = L.wrong;
    }
    if (why) {
      const d = v, name = who === seat() && !watching() ? '' : L.hintBy(nameOf(who));
      // jump to the hinted cell unless you have moved on since asking
      if (mine && sel === hintFrom) select(i);
      showTip(name + L.why[why](d), 7000);
      unitGlow = why === 'row' ? { u: G.ROW[i], at: t } : why === 'col' ? { u: 9 + G.COL[i], at: t } : why === 'box' ? { u: 18 + G.BOX[i], at: t } : null;
      sfx.good(7);
    }
    hudKey = '';
  }
  let heartPop = 0, hintFrom = -1;
  const timers = new Set();
  function later(at, fn) { const id = setTimeout(() => { timers.delete(id); if (!dead) fn(); }, Math.max(0, at - (clock || performance.now()))); timers.add(id); }
  function completedUnits(k, i) {
    const out = [];
    for (const u of [G.ROW[i], 9 + G.COL[i], 18 + G.BOX[i]]) if (G.UNITS[u].every(j => B[k][j] === S[j])) out.push(u);
    return out;
  }
  function burst(x, y, colors, n, speed = 1) {
    if (still) n = Math.ceil(n / 3);
    for (let j = 0; j < n && parts.length < 260; j++) {
      const a = (j / n) * Math.PI * 2 + Math.random() * 0.7, v = (0.4 + Math.random() * 0.8) * speed;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.8 * speed, born: clock, life: 380 + Math.random() * 260, c: colors[j % colors.length], size: Math.random() < 0.35 ? 2 : 1 });
    }
  }
  function showTip(s, ms = 6000) { tipText = s; tipUntil = (clock || performance.now()) + ms; hudKey = ''; }

  // *-*-*-*-*-*-*-*-*-*-*-* network *-*-*-*-*-*-*-*-*-*-*-*
  const off = session?.onData?.(({ payload, player } = {}) => {
    if (!isPlainObject(payload) || dead) return;
    if (!isGuest()) { hostReceive(payload, player); return; }
    if (payload.kind === 'state') { const c = cleanState(payload.state); if (c) receive(c); return; }
    if (payload.kind === 'd') { const d = cleanDelta(payload); if (d) delta(d); return; }
    if (payload.kind === 'cur' && Array.isArray(payload.c) && payload.c.length === 2 && payload.c.every(c => isInt(c, -1, 80))) { st.cur = [payload.c[0], payload.c[1]]; }
  });
  function hostReceive(m, player) {
    if (m.kind === 'ready') { broadcast(); return; }
    if (player !== 1 || !online()) return;
    const now = performance.now();
    const gate = (k, ms) => { if (now - (askAt[k] ?? -1e9) < ms) return false; askAt[k] = now; return true; };
    switch (m.kind) {
      case 'put': {
        const p = cleanPut(m);
        if (!p || st.phase !== 'play' || st.mode === 'solo') return;
        if (!hostPut(raceMode() ? 1 : 0, p.i, p.v, 1)) sendCell(raceMode() ? 1 : 0, p.i);
        return;
      }
      case 'hint-ask': {
        if (!isInt(m.i, -1, 80) || st.phase !== 'play' || st.mode === 'solo' || !gate('hint', 250)) return;
        hostHint(raceMode() ? 1 : 0, 1, m.i);
        return;
      }
      case 'cur': {
        if (!isInt(m.i, -1, 80) || st.mode !== 'coop') return;
        st.cur[1] = m.i; curDirty = true;
        return;
      }
      case 'pick': {
        if (st.phase === 'play' && st.mode !== 'solo') return;
        if (!['coop', 'race'].includes(m.mode) || !LEVELS.includes(m.level)) return;
        st.pick = { mode: m.mode, level: m.level };
        st.n++; broadcast(); if (shown.startsWith('title')) { shown = ''; syncOverlay(); }
        return;
      }
      case 'start-ask': {
        if (!gate('start', 400)) return;
        if (st.phase === 'title' || st.phase === 'over' || st.mode === 'solo') begin(st.pick.mode, st.pick.level);
        return;
      }
      case 'again-ask': {
        if (!gate('start', 400)) return;
        if (st.phase === 'over' && st.mode !== 'solo') begin(st.mode, st.level);
        return;
      }
      case 'title-ask': { if (st.phase === 'over' && gate('title', 300)) toTitle(); return; }
      case 'pause-ask': { if (typeof m.p === 'boolean' && st.mode !== 'solo' && gate('pause', 200)) setPaused(m.p); return; }
      case 'end-ask': {
        if (raceMode() && st.phase === 'play' && (racers[1].t != null) && gate('end', 300)) { racers[0].q = racers[0].t == null; finish('ended'); }
        return;
      }
    }
  }
  // the guest's view of one cell was wrong: send the truth
  function sendCell(k, i) {
    st.n++;
    session?.send({ kind: 'd', n: st.n, b: k, i, v: B[k][i], by: O[k][i], ok: !B[k][i] || B[k][i] === S[i], hearts: st.hearts, hints: raceMode() ? racers[k].h : st.hints, why: null, el: Math.round(elapsed()), m: raceMode() ? racers[k].m : 0, w: 0 });
  }
  function askReady() {
    const now = performance.now();
    if (now - readyAt < 1100) return;
    readyAt = now;
    session?.send({ kind: 'ready' });
  }
  // Guest and watcher: adopt a verified full state from the host.
  function receive(c) {
    const fresh = c.p !== st.p || c.seed !== st.seed || !gotFirst;
    const wasPhase = gotFirst ? st.phase : 'join';
    if (fresh && c.p) loadPuzzle(c.p, c.s);
    if (fresh && !c.p) { P = new Int8Array(81); S = new Int8Array(81); }
    st = { ...st, phase: c.phase, mode: c.mode, level: c.level, seed: c.seed, n: c.n, paused: c.paused, pick: c.pick, p: c.p, s: c.s, hearts: c.hearts, hints: c.hints, cur: c.cur, end: c.end };
    if (c.race) {
      const mine = watching() ? -1 : seat();
      for (const k of [0, 1]) {
        racers[k] = { m: c.race[k].m, h: c.race[k].h, t: c.race[k].t, q: c.race[k].q };
        for (let i = 0; i < 81; i++) {
          if (P[i]) continue;
          if (c.race[k].f[i] === '1') { B[k][i] = S[i]; O[k][i] = k + 1; }
          else if (k !== mine && B[k][i] === S[i]) { B[k][i] = 0; O[k][i] = 0; }
        }
      }
    } else if (c.b) {
      // the host's board is the truth; a put still in flight comes back as a delta
      pending.clear();
      for (let i = 0; i < 81; i++) { B[0][i] = +c.b[i]; O[0][i] = +c.o[i]; }
    }
    elBase = c.el; elAt = performance.now(); gotFirst = true;
    if (c.phase === 'play' && wasPhase !== 'play') { reported = false; overAt = 0; notesMode = false; notesBtn.setAttribute('aria-pressed', 'false'); tipText = ''; }
    if (c.phase === 'over' && wasPhase === 'play') ended();
    else if (c.phase === 'over' && wasPhase !== 'over') overAt = performance.now() - 2000;
    if (c.phase !== 'over') overAt = 0;
    if (shown.startsWith('title') && c.phase === 'title' && (c.pick.mode !== shownPick.mode || c.pick.level !== shownPick.level)) shown = '';
    hudKey = '';
    syncOverlay();
  }
  function delta(d) {
    if (!st.p || !gotFirst) { askReady(); return; }
    if (d.n <= st.n) return;
    if (d.n !== st.n + 1 || P[d.i] || (d.b === 1 && !raceMode())) { askReady(); return; }
    st.n = d.n;
    const k = d.b, predicted = pending.has(d.i) && pending.get(d.i) === d.v && (raceMode() ? k === seat() : d.w === seat());
    if (pending.get(d.i) !== undefined && (raceMode() ? k === seat() : true)) pending.delete(d.i);
    const was = B[k][d.i];
    B[k][d.i] = d.v; O[k][d.i] = d.v ? d.by : 0;
    st.hearts = d.hearts;
    if (raceMode()) { racers[k].m = d.m; racers[k].h = d.hints; } else st.hints = d.hints;
    elBase = d.el; elAt = performance.now();
    const onScreen = !raceMode() || (!watching() && k === seat());
    if (onScreen && !predicted && (was !== d.v || d.why)) effects(k, d.i, d.v, d.ok, d.by, d.why, d.w);
    else if (onScreen && d.why) effects(k, d.i, d.v, d.ok, d.by, d.why, d.w);
    hudKey = '';
  }

  // *-*-*-*-*-*-*-*-*-*-*-* results *-*-*-*-*-*-*-*-*-*-*-*
  // Race times: finish time plus 15 s per mistake; unfinished never wins.
  function outcome() {
    if (!raceMode()) return { mine: st.end === 'solved' ? 'win' : 'loss', winner: -1 };
    const eff = racers.map(r => (r.t != null ? r.t + PENALTY * r.m : Infinity));
    let winner = eff[0] < eff[1] ? 0 : eff[1] < eff[0] ? 1 : eff[0] === Infinity ? -1 : 2;
    const me = watching() ? -1 : seat();
    return { mine: winner === 2 ? 'win' : winner === me ? 'win' : 'loss', winner, eff };
  }
  function report() {
    if (reported || watching() || !st.p) return;
    reported = true;
    const o = outcome(), k = myBoard();
    const ms = raceMode() ? (racers[k].t != null ? racers[k].t + PENALTY * racers[k].m : null) : (isGuest() ? elBase : runMs);
    const secs = ms == null ? null : Math.floor(ms / 1000);
    const win = o.mine === 'win' && secs != null && (raceMode() ? racers[k].t != null : st.end === 'solved');
    const score = win ? points(st.level, secs) : 0;
    let isBest = false, prevBest = null;
    if (win) { prevBest = bestTime(st.mode, st.level); isBest = best('sudoku', `${st.mode}-${st.level}`, CAP - secs).isBest; }
    lastReport = { secs, isBest, prevBest };
    const players = online() && st.mode !== 'solo' ? (info().names || []).slice(0, 2) : ['you'];
    try { onResult({ game: 'sudoku', mode: st.mode, difficulty: st.level, score, seconds: secs, result: win ? 'win' : 'loss', players }); } catch (e) { console.error(e); }
  }
  let lastReport = null;

  // *-*-*-*-*-*-*-*-*-*-*-* overlays *-*-*-*-*-*-*-*-*-*-*-*
  const portraitEl = kind => { const p = A.portrait(kind), c = document.createElement('canvas'); c.width = p.width; c.height = p.height; c.className = 'sd-portrait'; const x = c.getContext('2d'); if (x) { x.imageSmoothingEnabled = false; x.drawImage(p, 0, 0); } return c; };
  function seg(label, values, current, onPick) {
    const wrap = h('div', { class: 'px-seg', role: 'radiogroup', 'aria-label': label });
    const render = v => wrap.replaceChildren(...values.map(([val, txt]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(val === v), 'data-v': val, disabled: watching() || null, onclick: () => { sfx.tick(); render(val); onPick(val); } }, txt)));
    render(current);
    return wrap;
  }
  let shownPick = { mode: '', level: '' }, titleWatch = null;
  function pickNow() { return online() ? st.pick : { mode: 'solo', level: soloLevel }; }
  let soloLevel = prefs.level;
  function choose(mode, level) {
    if (watching()) return;
    if (!online()) { soloLevel = level; prefs.level = level; savePrefs(prefs); return; }
    prefs.mode = mode; prefs.level = level; savePrefs(prefs);
    st.pick = { mode, level };
    if (isGuest()) session?.send({ kind: 'pick', mode, level });
    else { st.n++; broadcast(); }
  }
  function showTitle() {
    titleWatch?.abort();
    titleWatch = new AbortController();
    const conn = online(), pk = pickNow();
    shownPick = { ...pk };
    const modes = conn ? [{ id: 'coop', label: L.coop, desc: L.coopDesc, icon: '♥' }, { id: 'race', label: L.race, desc: L.raceDesc, icon: '★' }] : [];
    let tagline = L.tagline;
    if (conn && isGuest() && st.phase === 'play' && st.mode === 'solo') tagline = L.hostSolo(nameOf(0));
    ov.title({
      title: L.title, tagline, modes: watching() ? [] : modes, selected: pk.mode,
      onStart: () => start(),
      keys: coarse() ? L.keysTouch : L.keys,
      art: [portraitEl('title')]
    });
    const panel = ov.el.querySelector('.px-panel'), startBtn = ov.el.querySelector('.px-actions .px-btn');
    if (startBtn) startBtn.id = 'sudoku-start';
    if (watching() && startBtn) { startBtn.disabled = true; startBtn.textContent = L.watching; }
    const lv = () => (online() ? st.pick.level : soloLevel);
    const phrase = h('p', { class: 'sd-phrase', id: 'sudoku-phrase', 'aria-live': 'polite' }), bestLine = h('p', { class: 'sd-phrase sd-best' });
    const say = () => { const l = lv(), m = online() ? st.pick.mode : 'solo', b = bestTime(m, l); phrase.textContent = L.phrases[l]; bestLine.textContent = b != null ? L.best(fmt(b)) : L.noBest; };
    say();
    const levelRow = h('div', { class: 'sd-opt', id: 'sudoku-level' }, h('span', {}, L.level), seg(L.level, LEVELS.map(l => [l, L.levels[l]]), lv(), v => { choose(online() ? st.pick.mode : 'solo', v); shownPick.level = v; say(); }));
    const opts = h('div', { class: 'sd-opts' }, levelRow, phrase, bestLine);
    const actions = panel?.querySelector('.px-actions');
    actions?.parentNode?.insertBefore(opts, actions);
    ov.el.addEventListener('click', () => {
      if (!online()) return;
      const list = [...ov.el.querySelectorAll('.px-modes [role="radio"]')];
      const i = list.findIndex(b => b.getAttribute('aria-checked') === 'true');
      if (i >= 0 && modes[i] && modes[i].id !== st.pick.mode) { choose(modes[i].id, st.pick.level); shownPick.mode = modes[i].id; say(); }
    }, { signal: titleWatch.signal });
  }
  function start() {
    if (watching()) return;
    if (!online()) { if (!isGuest()) begin('solo', soloLevel); return; }
    if (isGuest()) session?.send({ kind: 'start-ask' });
    else begin(st.pick.mode, st.pick.level);
  }
  function again() {
    if (watching()) return;
    if (!online() || st.mode === 'solo') { if (!isGuest()) begin('solo', st.level); return; }
    if (isGuest()) session?.send({ kind: 'again-ask' }); else begin(st.mode, st.level);
  }
  function menu() {
    if (watching()) return;
    if (isGuest()) session?.send({ kind: 'title-ask' }); else toTitle();
  }
  function showPause() {
    const can = !watching();
    ov.pause({ art: [portraitEl('pause')], note: coarse() ? null : L.pauseNote, onResume: can ? () => togglePause() : null, onRestart: !isGuest() && !online() ? () => begin('solo', st.level) : null, onQuit: quit });
    if (!can) { const b = ov.el.querySelector('.px-actions .primary'); if (b) b.remove(); }
  }
  function showWaiting() {
    const other = 1 - seat(), c = correctCount(other), t = openCells(), r = racers[seat()];
    ov.message(L.doneIn(fmt(r.t + PENALTY * r.m)), L.waitFor(nameOf(other), c, t), [{ label: L.endRace, primary: true, onClick: () => { if (isGuest()) session?.send({ kind: 'end-ask' }); else if (racers[0].t != null) { racers[1].q = racers[1].t == null; finish('ended'); } } }], [portraitEl('race')]);
  }
  function showResult() {
    const o = outcome(), lines = [];
    let title, label = L.levels[st.level], score, art = 'win';
    const rep = lastReport || {};
    if (st.mode === 'race') {
      const me = watching() ? 0 : seat();
      const line = k => { const r = racers[k]; if (r.t != null) return L.raceTime(nameOf(k), fmt(r.t + PENALTY * r.m), r.m ? r.m * 15 : 0); return L.unfinished(nameOf(k), correctCount(k), openCells()); };
      title = watching() ? (o.winner === 0 || o.winner === 1 ? L.loseRace(nameOf(o.winner)) : L.raceDraw) : o.winner === 2 ? L.raceDraw : o.mine === 'win' ? L.winRace : L.loseRace(nameOf(1 - me));
      const mine = racers[me];
      score = mine.t != null ? fmt(mine.t + PENALTY * mine.m) : L.progress(correctCount(me), openCells());
      lines.push(line(me), line(1 - me));
      art = o.winner === 0 ? 'win' : o.winner === 1 ? 'race' : 'together';
      if (o.mine !== 'win' && !watching()) art = 'lose';
    } else {
      const ms = isGuest() ? elBase : runMs;
      score = fmt(ms);
      if (st.end === 'solved') { title = st.mode === 'coop' ? L.together : L.solved; if (st.mode === 'coop') art = 'together'; }
      else { title = L.outOf; art = 'lose'; let left = 0; for (let i = 0; i < 81; i++) if (B[0][i] !== S[i]) left++; label = L.cellsLeft(left) + ', ' + L.levels[st.level]; }
      if (st.mode === 'coop') lines.push(L.cellsBy(nameOf(0), correctCount(0, 1)) + ', ' + L.cellsBy(nameOf(1), correctCount(0, 2)));
      const used = HINTS - st.hints;
      lines.push([L.mistakes(HEARTS - st.hearts), L.hintsUsed(used)].join(', '));
    }
    const seated = !watching();
    ov.result({ art: [portraitEl(art)], title, score, label, isBest: !!rep.isBest && seated, best: !rep.isBest && rep.prevBest != null && seated ? fmt(rep.prevBest) : null, lines, onAgain: seated ? again : null, onQuit: quit, againLabel: L.again });
    const acts = ov.el.querySelector('.px-actions'), b = acts?.querySelector('.primary');
    if (b) b.id = 'sudoku-again';
    if (seated && acts) {
      const m = h('button', { class: 'px-btn', type: 'button', id: 'sudoku-menu', onclick: () => { sfx.click(); menu(); } }, L.menu);
      acts.insertBefore(m, acts.lastChild);
    }
  }
  function syncOverlay() {
    let want = 'none';
    const conn = online();
    if (st.phase === 'title') want = 'title' + (conn ? 'o' : '') + (isGuest() ? 'g' : '');
    else if (isGuest() && conn && st.mode === 'solo' && st.phase !== 'title' && !watching()) want = 'titleg-solo';
    else if (st.phase === 'over') want = overAt && (clock || performance.now()) - overAt > 1300 ? 'result' : 'none';
    else if (st.paused) want = 'pause';
    else if (raceMode() && !watching() && racers[seat()].t != null) want = 'wait' + correctCount(1 - seat());
    if (want === shown) return;
    shown = want;
    if (want === 'none') ov.hide();
    else if (want.startsWith('title')) showTitle();
    else if (want === 'pause') showPause();
    else if (want.startsWith('wait')) showWaiting();
    else showResult();
  }
  pauseBtn.addEventListener('click', () => { togglePause(); }, opt);
  eraseBtn.addEventListener('click', () => { if (canAct()) act(0); }, opt);
  undoBtn.addEventListener('click', () => undo(), opt);
  hintBtn.addEventListener('click', () => askHint(), opt);
  notesBtn.addEventListener('click', () => setNotes(!notesMode), opt);

  // *-*-*-*-*-*-*-*-*-*-*-* input *-*-*-*-*-*-*-*-*-*-*-*
  cv.addEventListener('pointerdown', e => {
    if (dead || ov.open || st.phase !== 'play') return;
    cv.focus?.({ preventScroll: true });
    cursorOn = false;
    const [ax, ay] = toArt(e), i = cellAt(ax, ay);
    if (i >= 0 && !(watching() && raceMode())) select(i);
  }, opt);
  window.addEventListener('keydown', e => {
    if (dead || typing(e) || e.altKey) return;
    const k = e.key;
    if ((k === 'p' || k === 'P' || k === 'Escape') && st.phase === 'play' && !watching() && !(isGuest() && st.mode === 'solo')) {
      if (k === 'Escape' && ov.open && !st.paused) return;
      e.preventDefault(); togglePause(); return;
    }
    if (ov.open || st.phase !== 'play' || st.paused) return;
    const dirs = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 };
    if (dirs[k] != null) {
      e.preventDefault(); cursorOn = true;
      const r = (sel / 9) | 0, c = sel % 9;
      const nr = k === 'ArrowUp' ? (r + 8) % 9 : k === 'ArrowDown' ? (r + 1) % 9 : r, nc = k === 'ArrowLeft' ? (c + 8) % 9 : k === 'ArrowRight' ? (c + 1) % 9 : c;
      select(nr * 9 + nc);
      return;
    }
    if (watching()) return;
    const dm = /^Digit([1-9])$|^Numpad([1-9])$/.exec(e.code || '');
    const d = dm ? +(dm[1] || dm[2]) : (k >= '1' && k <= '9' ? +k : 0);
    if (d && !e.metaKey && !e.ctrlKey) { e.preventDefault(); if (!canAct()) return; if (notesMode || e.shiftKey) toggleNote(d); else act(d); return; }
    if (k === 'Backspace' || k === 'Delete' || k === '0') { e.preventDefault(); if (canAct()) act(0); return; }
    if ((k === 'z' || k === 'Z') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); undo(); return; }
    if (e.metaKey || e.ctrlKey) return;
    if (k === 'n' || k === 'N') { e.preventDefault(); setNotes(!notesMode); return; }
    if (k === 'u' || k === 'U') { e.preventDefault(); undo(); return; }
    if (k === 'h' || k === 'H') { e.preventDefault(); askHint(); }
  }, opt);

  // *-*-*-*-*-*-*-*-*-*-*-* hud *-*-*-*-*-*-*-*-*-*-*-*
  let hudKey = '', timeShown = '', paneRole = null;
  function syncHud() {
    const t = fmt(shownTime());
    if (t !== timeShown) { timeShown = t; timeEl.textContent = t; }
    const k = myBoard(), r = racers[k];
    const tipNow = tipText && (clock < tipUntil) ? tipText : raceTip();
    if (paneRole !== role()) { paneRole = role(); if (lay.NB) placePanes(); }
    const key = [st.phase, st.mode, st.level, st.hearts, st.hints, st.paused, r.m, r.h, notesMode, online(), role(), lay.mode, tipNow, correctCount(0), correctCount(1), racers[0].t, racers[1].t, sel, B[k][sel], heartPop].join('|');
    if (key === hudKey) return;
    hudKey = key;
    levelEl.textContent = st.p ? L.levels[st.level] : '';
    const narrow = lay.mode === 'tall' && root.clientWidth < 460;
    levelEl.hidden = narrow && (online() || watching()) && st.mode !== 'solo';
    const hs = narrow ? 2 : 3;
    timeEl.classList.toggle('pen', raceMode() && r.m > 0);
    // hearts (race: none, the time pays instead)
    lives.hidden = raceMode();
    const hearts = st.hearts;
    if (lives.childElementCount !== HEARTS || lives.dataset.h !== hearts + '/' + hs) {
      lives.replaceChildren(...Array.from({ length: HEARTS }, (_, j) => A.icon(A.heart(j < hearts), hs)));
      if (heartPop && clock - heartPop < 600 && lives.children[hearts]) lives.children[hearts].classList.add('pop');
      lives.dataset.h = hearts + '/' + hs;
      lives.setAttribute('aria-label', `${L.hearts} ${hearts}`);
    }
    const hl = raceMode() ? r.h : st.hints;
    hintCount.textContent = String(hl); hintBadge.textContent = String(hl);
    hintc.setAttribute('aria-label', `${L.hints} ${hl}`);
    hintBtn.disabled = !canAct() || hl <= 0;
    undoBtn.disabled = !canAct() || !undoStack.length;
    eraseBtn.disabled = !canAct();
    notesBtn.disabled = !canAct() && st.phase === 'play';
    pauseBtn.hidden = watching() || st.phase !== 'play' || (isGuest() && st.mode === 'solo');
    // the digit keys: how many of each digit are still missing on your board
    const kb = myBoard(), have = new Array(10).fill(0);
    for (let i = 0; i < 81; i++) if (B[kb][i] && B[kb][i] === S[i]) have[B[kb][i]]++;
    keys.forEach(({ b, left }, j) => {
      const d = j + 1, n = st.p ? 9 - have[d] : 9;
      left.textContent = n > 0 && n < 9 ? String(n) : '';
      b.classList.toggle('done', !!st.p && n === 0);
      b.classList.toggle('noting', notesMode);
      b.disabled = watching() || st.phase !== 'play';
      b.setAttribute('aria-label', notesMode ? `${L.notes} ${d}` : String(d));
    });
    // the friend
    mateCard.hidden = !(online() || watching()) || st.mode === 'solo' || !st.p;
    if (!mateCard.hidden) renderMate();
    tip.hidden = !tipNow;
    if (tipNow) tip.textContent = tipNow;
  }
  function raceTip() {
    if (!raceMode() || st.phase !== 'play' || watching()) return '';
    const o = 1 - seat(), r = racers[o];
    if (r.t != null && racers[seat()].t == null) return L.friendDone(nameOf(o), fmt(r.t + PENALTY * r.m));
    if (!online()) return L.friendLeft;
    return '';
  }
  function renderMate() {
    const tall = lay.mode === 'tall';
    if (st.mode === 'coop') {
      const row = k => h('div', { class: 'sd-who', title: nameOf(k) }, h('i', { style: `background:${SEAT_CSS[k]}` }), tall && root.clientWidth < 460 ? null : h('span', {}, nameOf(k)), h('b', {}, String(correctCount(0, k + 1))));
      mateCard.replaceChildren(...(tall ? [row(1 - seat())] : [row(seat()), row(1 - seat())]));
      return;
    }
    // race: the friend's board as a silhouette, plus count and a bar
    const list = watching() ? [0, 1] : [1 - seat()];
    const nodes = [];
    for (const k of list) {
      const c = correctCount(k), t = openCells(), dpr = window.devicePixelRatio || 1;
      const cssSize = tall ? 40 : 84, cell = Math.max(2, Math.floor((cssSize * dpr - 14) / 9)), N = A.silhouetteSize(cell);
      const fill = fillOf(k);
      const can = h('canvas', { width: N, height: N });
      can.style.width = N / dpr + 'px'; can.style.height = N / dpr + 'px';
      A.silhouette(crisp(can.getContext('2d')), 0, 0, cell, st.p, fill, SEAT_FRAME[k]);
      const r = racers[k];
      const sub = r.t != null ? fmt(r.t + PENALTY * r.m) : L.progress(c, t);
      const who = h('div', { class: 'sd-who' }, h('span', {}, nameOf(k)), h('b', {}, sub));
      const bar = h('div', { class: 'sd-bar' }, h('span', { style: `width:${Math.round(c / t * 100)}%;background:${SEAT_CSS[k]}` }));
      nodes.push(h('div', { class: 'sd-sil' }, can, who));
      if (!tall) nodes.push(bar);
    }
    mateCard.replaceChildren(...nodes);
  }

  // *-*-*-*-*-*-*-*-*-*-*-* render *-*-*-*-*-*-*-*-*-*-*-*
  const tintCell = (kind, i, ox, oy) => { const [x, y] = cellXY(i, ox, oy), [px, py] = cellXY(i, 0, 0); ctx.drawImage(tintCv[kind], px - 1, py - 1, lay.S + 2, lay.S + 2, x - 1, y - 1, lay.S + 2, lay.S + 2); };
  function frame(x, y, w, hh, c, t = 1) { rect(ctx, x, y, w, t, c); rect(ctx, x, y + hh - t, w, t, c); rect(ctx, x, y, t, hh, c); rect(ctx, x + w - t, y, t, hh, c); }
  function draw() {
    ensureArt();
    ctx.drawImage(deskCv, 0, 0);
    if (!st.p) { drawEmptyBoard(); return; }
    if (watching() && raceMode()) { drawRaceWatch(); drawParts(); return; }
    const Z = lay.S, k = viewBoard(), age = clock - shakeAt;
    const sx = age < 360 ? [2, -2, 2, -1, 1, 0][Math.floor(age / 60)] || 0 : 0;
    const ox = lay.ox + sx, oy = lay.oy;
    ctx.globalAlpha = 0.4; rect(ctx, ox + 2, oy + 3, lay.NB, lay.NB, 'ink0'); ctx.globalAlpha = 1;
    ctx.drawImage(paperCv, ox, oy);
    const hide = st.paused && st.phase === 'play';
    const live = st.phase === 'play' && !hide;
    if (live) {
      const v = B[k][sel], r0 = G.ROW[sel], c0 = G.COL[sel], b0 = G.BOX[sel];
      for (let i = 0; i < 81; i++) {
        if (i === sel) continue;
        if (v && B[k][i] === v) tintCell('same', i, ox, oy);
        else if (G.ROW[i] === r0 || G.COL[i] === c0 || G.BOX[i] === b0) tintCell('peer', i, ox, oy);
      }
      tintCell('sel', sel, ox, oy);
    }
    if (!hide) for (let i = 0; i < 81; i++) if (wrongAt(k, i)) tintCell('wrong', i, ox, oy);
    // flashes: placements, completed lines, the hint, the win wave
    const keep = [];
    for (const f of fx) {
      const t = clock - f.at;
      if (t > f.dur) continue;
      keep.push(f);
      if (t < 0 || hide) continue;
      if (f.kind === 'wrong') { if (Math.floor(t / 100) % 2 === 0) tintCell('wrong', f.i, ox, oy); }
      else tintCell(f.kind === 'hint' ? 'hint' : 'flash', f.i, ox, oy);
    }
    fx = keep;
    ctx.drawImage(gridCv, ox, oy);
    // a hidden single: the unit it lives in gets a soft green frame for a moment
    if (unitGlow && clock - unitGlow.at < 2600 && live) {
      const cells = G.UNITS[unitGlow.u], [x0, y0] = cellXY(cells[0], ox, oy), [x1, y1] = cellXY(cells[8], ox, oy);
      const on = still || Math.floor((clock - unitGlow.at) / 300) % 2 === 0;
      frame(x0 - 1, y0 - 1, x1 - x0 + Z + 2, y1 - y0 + Z + 2, on ? 'lf3' : 'lf4', 2);
    }
    // digits and pencil marks
    const ds = Math.max(1, Math.round(Z * 0.62 / 7)), dh = 7 * ds;
    // pencil marks: the 3x5 font in small cells, the 5x7 one when a cell has room
    const nf = Z >= 25 ? 'sign' : 'tiny', ns = Math.max(1, Math.floor(Z / (nf === 'sign' ? 25 : 18))), nh = (nf === 'sign' ? 7 : 5) * ns;
    if (!hide) {
      for (let i = 0; i < 81; i++) {
        const [x, y] = cellXY(i, ox, oy), v = B[k][i];
        if (v) {
          const gx = x + Math.floor(Z / 2) + (ds > 1 ? 0 : 0), gy = y + Math.floor((Z - dh) / 2);
          if (P[i]) text(ctx, String(v), gx, gy, 'ink1', { font: 'sign', scale: ds, align: 'center' });
          else if (v !== S[i]) text(ctx, String(v), gx, gy, 'cr0', { font: 'sign', scale: ds, shadow: 'co0', align: 'center' });
          else {
            const o = O[k][i], c = o === 3 ? 'pu2' : o === 2 ? SEAT_COLOR[1] : SEAT_COLOR[0];
            text(ctx, String(v), gx, gy, c, { font: 'sign', scale: ds, align: 'center' });
          }
        } else if (notes[i] && !watching()) {
          for (let d = 1; d <= 9; d++) {
            if (!(notes[i] & G.bit(d))) continue;
            const cx = x + Math.round(Z * ((d - 1) % 3 * 2 + 1) / 6), cy = y + Math.round(Z * (((d - 1) / 3 | 0) * 2 + 1) / 6);
            const same = B[k][sel] === d && live;
            text(ctx, String(d), cx, cy - Math.floor(nh / 2), same ? 'ro1' : 'mt1', { font: nf, scale: ns, align: 'center' });
          }
        }
      }
    }
    // the friend's cursor (solve together)
    if (st.mode === 'coop' && live) {
      const theirs = watching() ? [0, 1] : [1 - seat()];
      for (const j of theirs) {
        const c = st.cur[j];
        if (c < 0 || (c === sel && !watching())) { if (c === sel && c >= 0) { const [x, y] = cellXY(c, ox, oy); frame(x - 1, y - 1, Z + 2, Z + 2, SEAT_FRAME[j], 2); } continue; }
        const [x, y] = cellXY(c, ox, oy);
        frame(x - 1, y - 1, Z + 2, Z + 2, SEAT_FRAME[j], 2);
        rect(ctx, x + Z - 4, y - 1, 5, 2, SEAT_COLOR[j]); rect(ctx, x + Z - 2, y + 1, 3, 2, SEAT_COLOR[j]);
      }
    }
    // your cursor: gold frame, blinking while you steer with the keys
    if (live && !watching()) {
      const [x, y] = cellXY(sel, ox, oy), on = !cursorOn || still || Math.floor(clock / 420) % 2 === 0;
      frame(x - 1, y - 1, Z + 2, Z + 2, on ? (st.mode === 'coop' ? SEAT_FRAME[seat()] : 'go2') : 'go3', 2);
    } else if (live && watching() && st.mode !== 'coop') {
      const [x, y] = cellXY(st.cur[0] >= 0 ? st.cur[0] : sel, ox, oy); frame(x - 1, y - 1, Z + 2, Z + 2, 'go2', 2);
    }
    // floating "+15" in a race
    const fl = [];
    for (const f of floats) {
      const t = clock - f.at;
      if (t > 1100) continue;
      fl.push(f);
      const yy = f.y - Math.floor(t / 90);
      text(ctx, f.s, Math.round(f.x), yy, 'co2', { font: 'sign', scale: 1, align: 'center', shadow: 'cr0' });
    }
    floats = fl;
    drawParts();
  }
  function drawEmptyBoard() {
    const { ox, oy } = lay;
    ctx.globalAlpha = 0.4; rect(ctx, ox + 2, oy + 3, lay.NB, lay.NB, 'ink0'); ctx.globalAlpha = 1;
    ctx.drawImage(paperCv, ox, oy);
    ctx.drawImage(gridCv, ox, oy);
  }
  // watching a race: both boards as silhouettes, side by side or stacked
  function drawRaceWatch() {
    const { ox, oy, NB } = lay;
    ctx.globalAlpha = 0.4; rect(ctx, ox + 2, oy + 3, NB, NB, 'ink0'); ctx.globalAlpha = 1;
    ctx.drawImage(paperCv, ox, oy);
    const cell = Math.max(2, Math.floor((NB / 2 - 14 - 8) / 9)), N = A.silhouetteSize(cell);
    for (const k of [0, 1]) {
      const x = ox + Math.round(NB / 4 - N / 2 + k * NB / 2), y = oy + Math.round((NB - N) / 2);
      A.silhouette(ctx, x, y, cell, st.p, fillOf(k), SEAT_FRAME[k]);
      text(ctx, nameOf(k), x + N / 2, y - 14, SEAT_COLOR[k], { font: 'sign', align: 'center' });
      const r = racers[k], s = r.t != null ? fmt(r.t + PENALTY * r.m) : `${correctCount(k)}/${openCells()}`;
      text(ctx, s, x + N / 2, y + N + 5, 'ink1', { font: 'sign', align: 'center' });
    }
  }
  function drawParts() {
    const keep = [];
    for (const p of parts) {
      const age = clock - p.born;
      if (age > p.life) continue;
      keep.push(p);
      if (age < 0) continue;
      const k = age / 16.7, x = p.x + p.vx * k, y = p.y + p.vy * k + 0.05 * k * k;
      if (age > p.life * 0.7 && Math.floor(age / 60) % 2) continue;
      rect(ctx, x, y, p.size, p.size, p.c);
    }
    parts = keep;
  }

  // *-*-*-*-*-*-*-*-*-*-*-* loop *-*-*-*-*-*-*-*-*-*-*-*
  let raf = 0;
  function loop(t) {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    clock = t;
    if (document.hidden) return;
    if (!lay.NB) layout();
    if (!isGuest() && session && online() && clock - lastSend > 3000) broadcast();
    if (curDirty && clock - lastCurSend > 70 && session && online() && !watching() && st.phase === 'play' && st.mode === 'coop') {
      curDirty = false; lastCurSend = clock;
      if (isGuest()) session.send({ kind: 'cur', i: sel });
      else session.send({ kind: 'cur', c: [...st.cur] });
    }
    // the guest left mid-race after you finished: the race is over
    if (!isGuest() && raceMode() && st.phase === 'play' && racers[0].t != null && !online()) checkEnd();
    draw();
    syncHud();
    syncOverlay();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* boot *-*-*-*-*-*-*-*-*-*-*-*
  // A solo game left for the arcade comes back paused, exactly as it was.
  const snap = !isGuest() && isPlainObject(initialState) && initialState.v === 1 && initialState.mode === 'solo' ? initialState : null;
  if (snap && LEVELS.includes(snap.level) && puzzleOk(snap.p, snap.s) && typeof snap.b === 'string' && DIG.test(snap.b) && isInt(snap.hearts, 1, HEARTS) && isInt(snap.hints, 0, HINTS) && Number.isFinite(snap.el) && snap.el >= 0 && snap.el < MAX_MS) {
    let okb = true;
    for (let i = 0; i < 81; i++) if (snap.p[i] !== '0' && snap.b[i] !== snap.p[i]) okb = false;
    if (okb) {
      loadPuzzle(snap.p, snap.s);
      for (let i = 0; i < 81; i++) { B[0][i] = +snap.b[i]; O[0][i] = !P[i] && B[0][i] ? (+snap.o?.[i] || 1) : 0; }
      if (Array.isArray(snap.notes) && snap.notes.length === 81) notes = Uint16Array.from(snap.notes.map(m => (isInt(m, 0, 511) ? m : 0)));
      st = { ...st, phase: 'play', mode: 'solo', level: snap.level, seed: isInt(snap.seed, 0, 0xffffffff) ? snap.seed : 0, p: snap.p, s: snap.s, hearts: snap.hearts, hints: snap.hints, paused: true, end: null };
      if (isInt(snap.sel, 0, 80)) sel = snap.sel;
      runMs = snap.el; runFrom = null;
    }
  }
  layout();
  if (isGuest()) askReady();
  syncOverlay();
  // Automated browsers (playtests) can read the board; people never see this.
  if (typeof navigator !== 'undefined' && navigator.webdriver) {
    root.sudoku = {
      state: () => ({ ...st, board: G.toString(B[myBoard()]), boards: [G.toString(B[0]), G.toString(B[1])], solution: G.toString(S), puzzle: G.toString(P), sel, notesMode, racers: racers.map(r => ({ ...r })), elapsed: elapsed(), shown, layout: { ...lay, aRect: lay.aRect && { ...lay.aRect }, bRect: { ...lay.bRect } }, genMs: lastGenMs, mine: myBoard(), seat: seat(), notes: Array.from(notes) }),
      cell: i => { const [x, y] = cellXY(i), r = cv.getBoundingClientRect(); return [r.left + (x + lay.S / 2) / lay.cw * r.width, r.top + (y + lay.S / 2) / lay.ch * r.height]; }
    };
  }
  raf = requestAnimationFrame(loop);

  return {
    destroy() { dead = true; cancelAnimationFrame(raf); abort.abort(); titleWatch?.abort(); off?.(); ro?.disconnect(); worker?.terminate(); worker = null; for (const id of timers) clearTimeout(id); ov.hide(); container.replaceChildren(); },
    pause() { if (!isGuest() && !online() && st.phase === 'play' && !st.paused) { setPaused(true); sysPaused = true; } },
    resume() { if (sysPaused) sysPaused = false; },
    snapshot() {
      if (isGuest() || st.mode !== 'solo' || st.phase !== 'play' || !st.p) return null;
      return { v: 1, mode: 'solo', level: st.level, seed: st.seed, p: st.p, s: st.s, b: G.toString(B[0]), o: Array.from(O[0]).join(''), notes: Array.from(notes), hearts: st.hearts, hints: st.hints, el: Math.round(elapsed()), sel };
    }
  };
}

// *-*-*-*-*-*-*-*-*-*-*-* small key icons *-*-*-*-*-*-*-*-*-*-*-*
function eraserSprite() {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(12, 9) : Object.assign(document.createElement('canvas'), { width: 12, height: 9 });
  const x = c.getContext('2d');
  rect(x, 3, 0, 9, 6, 'ink0'); rect(x, 4, 1, 4, 4, 'ro3'); rect(x, 8, 1, 3, 4, 'te4'); rect(x, 4, 1, 4, 1, 'ro4');
  rect(x, 0, 7, 12, 1, 'mt2'); rect(x, 1, 5, 2, 1, 'mt3'); rect(x, 0, 6, 1, 1, 'mt3');
  return c;
}
function pauseSprite() {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(7, 7) : Object.assign(document.createElement('canvas'), { width: 7, height: 7 });
  const x = c.getContext('2d');
  rect(x, 1, 0, 2, 7, 'ink1'); rect(x, 4, 0, 2, 7, 'ink1');
  return c;
}
function arrowSprite() {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(11, 9) : Object.assign(document.createElement('canvas'), { width: 11, height: 9 });
  const x = c.getContext('2d');
  rect(x, 3, 1, 5, 1, 'ink1'); rect(x, 8, 2, 1, 1, 'ink1'); rect(x, 9, 3, 1, 3, 'ink1'); rect(x, 8, 6, 1, 1, 'ink1'); rect(x, 4, 7, 4, 1, 'ink1');
  rect(x, 3, 0, 1, 3, 'ink1'); rect(x, 2, 1, 1, 1, 'ink1'); rect(x, 1, 1, 1, 1, 'ink1'); rect(x, 2, 0, 1, 1, 'ink1'); rect(x, 2, 2, 1, 1, 'ink1');
  return c;
}
