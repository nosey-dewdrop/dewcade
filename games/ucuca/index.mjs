// *-*-*-*-*-*-*-*-*-*-*-* ucuca in dewcade *-*-*-*-*-*-*-*-*-*-*-*
// A word-maker's desk at night: every word is a row of letter tiles (same letter, same colour,
// like fridge magnets), the chain wraps across the desk under a lamp, and the shared last letter
// hands over to the next word. Rules and dictionaries come only from ./core (canonical export);
// the fuse, hearts and the bot (./round.mjs) add pressure around them, never a second rule set.
import { duzelt, sonHarf, hataYazisi, ILK_KELIMELER } from './core/kural.mjs';
import { ipucuSec, ipucuGoster, IPUCU_HAKKI } from './core/ipucu.mjs';
import { normalizeInput, baseForm, judge, withExtra, asciiTurkish } from './words.mjs';
import { MODES, LEVELS, HEARTS, COSTLY, BOT, fuseMs, thinkMs, botMove, byFirstLetter } from './round.mjs';
import { overlay as makeOverlay, theme as applyTheme, best as deviceBest } from '../common/screens.js';
import { sfx } from '../common/sfx.js';
import { sprite } from '../common/pixel.js';

// Chain length is bounded by memory and storage, not by the network: the network carries one
// word per move and, for (re)joins, a byte-capped tail of the chain.
export const MAX_WORDS = 5000;
export const NET_BYTES = 12000;
export const NET_WINDOW = 400;
export const VIEW_WINDOW = 240;
const FUSE_MAX = 60000;
const PHASES = ['title', 'play', 'over'];
const KEY = 'ucuca.zincirler.v1';
const WORDS_KEY = 'ucuca-dewcade-words';
const WORD = /^[a-zçğıöşü]{2,40}$/;
const ERRORS = ['bos', 'harf', 'kisa', 'baslangic', 'tekrar', 'sozluk'];
const alphabet = 'abcçdefgğhıijklmnoöprsştuüvyz';
const colors = ['#c61d34', '#b95400', '#876800', '#327c10', '#007b63', '#08739d', '#2563c6', '#b82c73', '#b33e20'];
const THEME = ['#4a2a17', '#7d4f1f', '#b98428', '#e2b649', '#f8e08a'];
const encoder = new TextEncoder();
const byteLength = value => encoder.encode(JSON.stringify(value)).length;
const validRound = id => typeof id === 'string' && id.length <= 40 && Number.isFinite(Date.parse(id));
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
export const letterColor = letter => { const i = alphabet.indexOf(letter); return i < 0 ? '#3a3047' : colors[i % colors.length]; };

const copy = {
  tr: {
    placeholder: 'bir kelime yaz', add: 'koy', hint: 'ipucu', words: 'kelime', loading: 'sözlük yükleniyor', retry: 'sözlüğü tekrar yükle',
    failed: 'sözlük yüklenemedi.', noHint: 'bu harfle ipucu yok', best: 'rekor', newBest: 'yeni rekor!', required: 'ile başla', pause: 'mola',
    finish: 'bitir', milestone: n => n + ' kelime!', watching: 'izliyorsun', you: 'sen', friend: 'arkadaşın',
    inflected: 'çekimli hâl sayılmaz, sözlükteki hâli', verb: 'fiiller mastar hâliyle geçer', ascii: 'türkçe harflerle', used: 'o da zincirde',
    full: n => n + ' kelime! zincir doldu.', earlier: n => n + ' kelime daha önce', heading: 'zinciri koparma', tagline: 'son harfle yeni kelime. her kelime bir kez, ğ’den sonra g.',
    modes: { fuse: ['fitil', 'fitil yanarken yaz. 3 can, her kelimede fitil kısalır'], bot: ['tıkıra karşı', 'sırayla oyna, canı önce biten kaybeder'], free: ['serbest zincir', 'süre yok, istediğin kadar uzat'] },
    room: { free: ['birlikte serbest', 'süre yok, ikiniz de yazabilirsiniz'], fuse: ['birlikte fitil', 'ortak fitil, ortak 3 can'] },
    wordsLabel: 'kelimeler', level: 'tıkır', levels: { easy: 'kolay', normal: 'orta', hard: 'zor' }, keys: 'enter koy, esc mola',
    fizzled: 'fitil söndü!', botName: 'tıkır', botTurn: 'tıkır düşünüyor',
    yourTurn: 'sıra sende', botMissed: 'tıkır yetişemedi!', roomKeeps: 'oda oynamaya devam ediyor', seats: 'oda 2 oyunculu, diğerleri izler',
    over: { fuse: 'fitil bitti', win: 'kazandın!', lose: 'tıkır kazandı', free: 'zincir tamam', capped: 'zincir doldu' },
    longest: w => 'en uzun ' + w, botWords: n => 'tıkır ' + n + ' kelime koydu', hintsUsed: n => n + ' ipucuyla', mode: { fuse: 'fitil', bot: 'tıkır', free: 'serbest' },
  },
  en: {
    placeholder: 'type a word', add: 'add', hint: 'hint', words: 'words', loading: 'loading dictionary', retry: 'retry dictionary',
    failed: 'dictionary could not load.', noHint: 'no hint for this letter', best: 'best', newBest: 'new best!', required: 'start with', pause: 'pause',
    finish: 'finish', milestone: n => n + ' words!', watching: 'watching', you: 'you', friend: 'friend',
    inflected: 'inflected forms do not count, the dictionary has', verb: 'verbs are listed as', ascii: 'with turkish letters', used: 'already used too',
    full: n => n + ' words! the chain is full.', earlier: n => n + ' earlier words', heading: 'keep the chain going', tagline: 'start each word with the last letter. every word once.',
    modes: { fuse: ['fuse', 'type before the fuse burns. 3 hearts, it gets shorter every word'], bot: ['vs tick', 'take turns, first to lose all hearts loses'], free: ['free chain', 'no clock, go as long as you like'] },
    room: { free: ['free together', 'no clock, you both can type'], fuse: ['fuse together', 'one shared fuse, 3 shared hearts'] },
    wordsLabel: 'words', level: 'tick', levels: { easy: 'easy', normal: 'normal', hard: 'hard' }, keys: 'enter adds, esc pauses',
    fizzled: 'the fuse burnt out!', botName: 'tick', botTurn: 'tick is thinking',
    yourTurn: 'your turn', botMissed: 'tick ran out of time!', roomKeeps: 'the room keeps playing', seats: 'rooms seat 2 players, others watch',
    over: { fuse: 'fuse burnt out', win: 'you win!', lose: 'tick wins', free: 'chain complete', capped: 'chain full' },
    longest: w => 'longest ' + w, botWords: n => 'tick placed ' + n + ' words', hintsUsed: n => 'with ' + n + ' hints', mode: { fuse: 'fuse', bot: 'tick', free: 'free' },
  },
};

export function isMilestone(n) { return [10, 25, 50, 75, 100].includes(n) || (n > 100 && n % 50 === 0); }
export function nextMilestone(n) {
  for (const m of [10, 25, 50, 75, 100]) { if (m > n) { return m; } }
  return (Math.floor(n / 50) + 1) * 50;
}

export function readRecords(storage) {
  try {
    const records = JSON.parse(storage.getItem(KEY) || '[]');
    return Array.isArray(records) ? records.filter(r => r && Array.isArray(r.kelimeler) && r.kelimeler.length > 1 && r.kelimeler.every(w => typeof w === 'string' && w.length < 100) && typeof r.tarih === 'string' && Number.isFinite(r.kisi)).slice(0, 50) : [];
  } catch { return []; }
}

// Local snapshots (shell navigation) may hold the whole chain. Network snapshots hold a
// byte-capped tail: `total` counts the whole chain, `words` are its last words. Round fields
// (mode, phase, hearts, fuse, paused) are optional so older snapshots stay valid.
export function validSnapshot(value, { network = false } = {}) {
  if (!value || typeof value !== 'object' || (value.language !== 'tr' && value.language !== 'en')) { return false; }
  const { words } = value;
  if (!Array.isArray(words) || words.length === 0 || words.length > (network ? NET_WINDOW : MAX_WORDS + 1)) { return false; }
  if (!words.every(w => typeof w === 'string' && WORD.test(w))) { return false; }
  const total = value.total === undefined ? words.length : value.total;
  if (!Number.isInteger(total) || total < words.length || total > MAX_WORDS + 1) { return false; }
  if (!Number.isInteger(value.rights) || value.rights < 0 || value.rights > IPUCU_HAKKI) { return false; }
  if (!Number.isInteger(value.hintStep) || value.hintStep < 0 || value.hintStep > 3) { return false; }
  if (!(value.hintWord === null || (typeof value.hintWord === 'string' && WORD.test(value.hintWord)))) { return false; }
  if (!Array.isArray(value.hinted) || value.hinted.length > IPUCU_HAKKI || !value.hinted.every(n => Number.isInteger(n) && n >= 0 && n < total)) { return false; }
  if (value.by !== undefined && !(Array.isArray(value.by) && value.by.length === words.length && value.by.every(p => p === 0 || p === 1))) { return false; }
  if (value.mode !== undefined && !MODES.includes(value.mode)) { return false; }
  if (value.phase !== undefined && !PHASES.includes(value.phase)) { return false; }
  if (value.level !== undefined && !LEVELS.includes(value.level)) { return false; }
  for (const key of ['hearts', 'botHearts']) { if (value[key] !== undefined && !(Number.isInteger(value[key]) && value[key] >= 0 && value[key] <= HEARTS)) { return false; } }
  if (value.turn !== undefined && value.turn !== 0 && value.turn !== 1) { return false; }
  if (value.fuse !== undefined && value.fuse !== null && !(Number.isInteger(value.fuse) && value.fuse >= 0 && value.fuse <= FUSE_MAX)) { return false; }
  if (value.paused !== undefined && typeof value.paused !== 'boolean') { return false; }
  return !network || byteLength(value) <= NET_BYTES;
}

// The tail of the chain that fits one relay message.
export function stateMessage(state) {
  const total = state.offset + state.words.length;
  const round = state.mode ? { mode: state.mode, phase: state.phase, hearts: state.hearts, fuse: state.fuse ?? null, paused: !!state.paused } : {};
  const make = n => ({ type: 'ucuca-state', language: state.language, total, words: state.words.slice(-n), by: state.by.slice(-n), rights: state.rights, hinted: [...state.hinted], hintStep: state.hintStep, hintWord: state.hintWord, recordId: state.recordId, ...round });
  let count = Math.min(NET_WINDOW, state.words.length);
  let message = make(count);
  while (count > 1 && byteLength(message) > NET_BYTES) {
    count = Math.max(1, Math.floor(count * 0.8));
    message = make(count);
  }
  return message;
}

// *-*-*-*-*-*-*-*-*-*-*-* desk lamp *-*-*-*-*-*-*-*-*-*-*-*
const LAMP = [
  '...........kk...........',
  '...........kk...........',
  '...........kk...........',
  '.........kkkkkk.........',
  '........kcbbbbck........',
  '.......kcbahhabck.......',
  '......kcbaahaaabck......',
  '.....kcbaahaaaaabck.....',
  '....kcbaaaaaaaaaabck....',
  '...kccbbbbbbbbbbbbcck...',
  '..kkkkkkkkkkkkkkkkkkkk..',
  '........yywwwwyy........',
  '.........yywwyy.........',
];
const LAMP_KEY = { k: 'ink0', c: 'go0', b: 'go1', a: 'go2', h: 'go4', y: 'go3', w: 'cr0' };

export function mount(container, { lang = 'en', onResult = () => {}, session = null, initialState = null, onQuit = null, theme = null, manualClock = false } = {}) {
  let ui = lang === 'tr' ? 'tr' : 'en';
  let storage;
  try { storage = window.localStorage; } catch {}
  let savedWords = null;
  try { savedWords = storage?.getItem(WORDS_KEY); } catch {}
  let language = savedWords === 'tr' || savedWords === 'en' ? savedWords : ui;
  let words = [], by = [], offset = 0, rights = IPUCU_HAKKI, hinted = [], hintStep = 0, hintWord = null;
  let dictionary = null, candidates = null, common = null, index = null, dead = false, loadId = 0;
  const role = () => session?.info().role || null;
  const host = () => role() === null || role() === 'host';
  const me = () => (role() === 'guest' ? 1 : 0);
  let synchronized = host(), recorded = false, recordId = new Date().toISOString(), remoteRoundId = null, pendingSubmission = null;
  let recordAnnounced = false, syncAt = -Infinity, screen = null, screenKind = null, revealed = 0;
  // Round state. phase: title | play | over. turn 0 = people, 1 = the bot (vs tick only).
  let phase = 'title', mode = 'fuse', level = 'normal', hearts = HEARTS, botHearts = HEARTS, turn = 0;
  let fuseLeft = 0, fuseTotal = 0, botLeft = Infinity, paused = false, sysPaused = false, frameId = 0, lastFrame = 0, lastTick = 0, roundBest = 0;
  const timed = () => mode !== 'free';
  const total = () => offset + words.length;
  const score = () => total() - 1;
  const t = () => copy[ui];
  const bestKey = () => (role() ? 'coop-' + mode : mode === 'bot' ? 'bot-' + level : mode) + '-' + language;
  const send = payload => { if (role() && byteLength(payload) <= NET_BYTES + 1024) { session.send(payload); } };
  const roundFields = () => ({ mode, phase, hearts, fuse: timed() && phase === 'play' ? Math.max(0, Math.min(FUSE_MAX, Math.round(fuseLeft))) : null, paused });
  const sendState = () => { if (role() === 'host') { send(stateMessage({ language, words, by, offset, rights, hinted, hintStep, hintWord, recordId, ...roundFields() })); } };
  const sendMeta = () => { if (role() === 'host') { send({ type: 'ucuca-meta', recordId, total: total(), rights, hintStep, hintWord, ...roundFields() }); } };
  // Both seated players are equal at the controls: a guest's start, finish or pause is a
  // small request the host checks and carries out, then broadcasts as usual.
  const ask = payload => { if (role() === 'guest') { send(payload); } };

  // *-*-*-*-*-*-*-*-*-*-*-* scene *-*-*-*-*-*-*-*-*-*-*-*
  const root = document.createElement('section');
  root.className = 'ucuca-game';
  root.setAttribute('aria-label', 'ucuca');
  applyTheme(root, Array.isArray(theme) && theme.length === 5 ? theme : THEME);
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('./style.css', import.meta.url).href;
  root.append(style);
  function element(tag, cls, parent = root) {
    const el = document.createElement(tag);
    el.className = cls;
    parent.append(el);
    return el;
  }
  function tile(parent, letter, cls = 't') {
    const el = element('span', cls, parent);
    el.textContent = letter;
    el.style.setProperty('--c', letterColor(letter));
    return el;
  }
  // A letter tile with eyes and feet: the title, pause and result characters, and tick the bot.
  function critter(parent, letter, mood = '') {
    const body = element('span', 'ucuca-critter ' + mood, parent);
    body.face = tile(body, letter);
    element('i', 'ucuca-feet', body);
    return body;
  }
  function critters(text, mood = '') {
    const row = document.createElement('div');
    row.className = 'ucuca-critters ' + mood;
    Array.from(text).slice(0, 8).forEach((letter, i) => { critter(row, letter, mood).style.setProperty('--d', i); });
    return row;
  }
  function hearts3(parent, cls) {
    const box = element('span', 'ucuca-hearts ' + cls, parent);
    box.setAttribute('role', 'img');
    for (let i = 0; i < HEARTS; i++) { element('i', '', box); }
    return box;
  }

  const hud = element('header', 'ucuca-top');
  const myHearts = hearts3(hud, 'is-you');
  const countPlate = element('span', 'px-plate ucuca-count', hud);
  const countValue = element('b', '', countPlate);
  const countLabel = element('small', '', countPlate);
  const bestPlate = element('span', 'px-plate ucuca-best', hud);
  const bestLabel = element('small', '', bestPlate);
  const bestValue = element('b', '', bestPlate);
  const modePlate = element('span', 'px-plate ucuca-mode', hud);
  const who = element('span', 'ucuca-who', hud);
  element('span', 'ucuca-spacer', hud);
  const finishButton = element('button', 'px-btn small ucuca-finish', hud);
  finishButton.type = 'button';
  const pauseButton = element('button', 'px-btn small ucuca-pause', hud);
  pauseButton.type = 'button';
  const pauseIcon = element('i', 'ucuca-pause-icon', pauseButton);
  pauseIcon.setAttribute('aria-hidden', 'true');
  const pauseLabel = element('span', '', pauseButton);

  const desk = element('div', 'ucuca-desk');
  const lamp = element('canvas', 'ucuca-lamp', desk);
  lamp.setAttribute('aria-hidden', 'true');
  if (typeof lamp.getContext === 'function') {
    const art = sprite(LAMP, LAMP_KEY, 'ucuca-lamp');
    lamp.width = art.width;
    lamp.height = art.height;
    lamp.getContext('2d').drawImage(art, 0, 0);
  }
  // The scroller is absolutely placed so a long chain never makes the game taller than its screen.
  const board = element('div', 'ucuca-board', desk);
  const scroller = element('div', 'ucuca-scroll', board);
  const spool = element('p', 'ucuca-spool', scroller);
  spool.hidden = true;
  const chain = element('ol', 'ucuca-chain', scroller);
  const toast = element('p', 'ucuca-toast', desk);
  toast.setAttribute('aria-hidden', 'true');
  toast.hidden = true;
  toast.onanimationend = () => { toast.hidden = true; };
  const rival = element('div', 'ucuca-rival', desk);
  rival.hidden = true;
  const rivalBody = critter(rival, '?', 'is-bot');
  const rivalBubble = element('span', 'ucuca-bubble', rival);
  const rivalName = element('span', 'ucuca-rival-name', rival);
  const botHeartsBox = hearts3(rival, 'is-bot');

  // The typewriter strip: fuse, hint tray, start letter + input + keys, feedback.
  const strip = element('div', 'ucuca-strip', desk);
  const hint = element('div', 'ucuca-hint', strip);
  hint.setAttribute('aria-live', 'polite');
  const fuse = element('div', 'ucuca-fuse', strip);
  fuse.setAttribute('aria-hidden', 'true');
  const rope = element('span', 'ucuca-rope', fuse);
  element('i', 'ucuca-spark', rope);
  const turnLabel = element('p', 'ucuca-turn', strip);
  const form = element('form', 'ucuca-form', strip);
  const required = element('span', 'ucuca-required t', form);
  required.setAttribute('aria-hidden', 'true');
  const input = element('input', 'ucuca-input', form);
  input.type = 'text';
  input.maxLength = 40;
  input.autocomplete = 'off';
  input.autocapitalize = 'none';
  input.spellcheck = false;
  input.setAttribute('enterkeyhint', 'send');
  const hintButton = element('button', 'px-btn ucuca-hint-button', form);
  hintButton.type = 'button';
  const hintLabel = element('span', 'ucuca-hint-text', hintButton);
  const bulbs = element('span', 'ucuca-bulbs', hintButton);
  bulbs.setAttribute('aria-hidden', 'true');
  const add = element('button', 'px-btn primary ucuca-add', form);
  add.type = 'submit';
  const feedback = element('div', 'ucuca-feedback', strip);
  const status = element('p', 'ucuca-status', feedback);
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const suggest = element('button', 'px-btn small ucuca-suggest', feedback);
  suggest.type = 'button';
  suggest.hidden = true;
  const retry = element('button', 'px-btn small', feedback);
  retry.type = 'button';
  retry.hidden = true;
  container.append(root);

  // Restart a CSS animation by toggling its class; the class leaves when the animation ends.
  function play(el, cls) {
    if (!el || reduced()) { return; }
    el.classList?.remove(cls);
    void el.offsetWidth;
    el.classList?.add(cls);
    el.addEventListener?.('animationend', () => el.classList.remove(cls), { once: true });
  }
  function showToast(text, kind = '') {
    if (reduced()) { return; }
    toast.textContent = text;
    toast.hidden = false;
    toast.className = 'ucuca-toast ' + kind;
    play(toast, 'is-on');
  }
  const canType = () => !dead && phase === 'play' && !paused && synchronized && role() !== 'watch' && !(mode === 'bot' && turn === 1) && !screen?.open;
  function focus() { if (canType()) { input.focus({ preventScroll: true }); } }

  // *-*-*-*-*-*-*-*-*-*-*-* records *-*-*-*-*-*-*-*-*-*-*-*
  // The original app's chain record (ucuca.zincirler.v1) and the arcade result.
  function finish() {
    if (words.length < 2 || recorded || !host()) { return; }
    recorded = true;
    const timestamp = recordId;
    let unchanged = false;
    try {
      const records = readRecords(storage);
      const old = records.find(r => r.tarih === timestamp && (r.dil || 'tr') === language);
      unchanged = !!old && old.kelimeler.length === words.length && old.kelimeler.every((w, i) => w === words[i]);
      if (!unchanged) {
        const nextRecords = records.filter(r => r !== old);
        nextRecords.push({ kelimeler: [...words], kisi: role() ? 2 : 1, tarih: timestamp, dil: language });
        nextRecords.sort((a, b) => b.kelimeler.length - a.kelimeler.length);
        storage?.setItem(KEY, JSON.stringify(nextRecords.slice(0, 50)));
      }
    } catch {}
    if (unchanged) { return; }
    const arcadeMode = role() ? 'coop' : mode === 'free' ? 'solo' : mode;
    onResult({ game: 'ucuca', gameVersion: '1', mode: arcadeMode, difficulty: language, players: role() ? 2 : 1, result: 'completed', score: mine(), timestamp, verification: 'unverified' });
  }
  // Your words: everything except the seed, minus tick's words against the bot.
  function mine() { return mode === 'bot' && !role() ? by.filter((p, i) => i > 0 && p === 0).length : score(); }

  // *-*-*-*-*-*-*-*-*-*-*-* chain view *-*-*-*-*-*-*-*-*-*-*-*
  // DOM keeps at most VIEW_WINDOW words; it only appends and trims while the round is the same.
  let shown = [], shownRound = '';
  function wordClass(i) {
    let cls = 'w';
    if (i === 0) { cls += ' is-seed'; }
    if (i === total() - 1) { cls += ' is-latest'; } else if (i >= total() - 4) { cls += ' is-recent'; }
    if (hinted.includes(i)) { cls += ' is-hinted'; }
    if ((role() || mode === 'bot') && i > 0) { cls += ' by-' + (by[i - offset] ?? 0); }
    return cls;
  }
  function renderChain(animate = false) {
    const roundKey = language + '|' + recordId + '|' + (remoteRoundId || '');
    if (roundKey !== shownRound || shown.some(e => e.i < offset || e.i >= total() || words[e.i - offset] !== e.word)) {
      chain.replaceChildren();
      shown = [];
      shownRound = roundKey;
      animate = false;
    }
    const start = Math.max(offset, total() - VIEW_WINDOW);
    while (shown.length && shown[0].i < start) { shown.shift().li.remove(); }
    const from = shown.length ? shown.at(-1).i + 1 : start;
    const fresh = [];
    for (let i = from; i < total(); i++) {
      const word = words[i - offset];
      const li = element('li', '', chain);
      li.style.setProperty('--link', letterColor(word.charAt(0)));
      Array.from(word).forEach((letter, k) => tile(li, letter).style.setProperty('--d', k));
      shown.push({ i, word, li });
      fresh.push(li);
    }
    for (const e of shown) { e.li.className = wordClass(e.i); }
    if (animate && fresh.length === 1) { land(fresh[0]); }
    spool.hidden = start === 0;
    spool.textContent = start ? '… ' + t().earlier(start) : '';
    chain.hidden = !synchronized;
    chain.setAttribute('aria-label', ui === 'tr' ? 'kelime zinciri' : 'word chain');
    scroller.scrollTop = scroller.scrollHeight;
  }
  // The newest word stamps down tile by tile; the shared letter lights on both sides.
  function land(li) {
    if (reduced()) { return; }
    li.classList?.add('is-new');
    const last = li.lastChild;
    last?.addEventListener?.('animationend', () => { li.classList.remove('is-new'); fly(last); }, { once: true });
    play(shown.at(-2)?.li.lastChild, 'is-link');
    play(li.firstChild, 'is-link');
  }
  // The last letter hops into the start-letter tile, like the original's "son harf kutuya zıplıyor".
  function fly(from) {
    if (dead || typeof from?.getBoundingClientRect !== 'function' || typeof root.animate !== 'function') { return; }
    const a = from.getBoundingClientRect(), b = required.getBoundingClientRect(), r = root.getBoundingClientRect();
    if (!a.width || !b.width || a.top < r.top || a.bottom > r.bottom) { play(required, 'is-hop'); return; }
    const ghost = tile(root, from.textContent, 't ucuca-fly');
    Object.assign(ghost.style, { left: a.left - r.left + 'px', top: a.top - r.top + 'px', width: a.width + 'px', height: a.height + 'px', fontSize: getComputedStyle(from).fontSize });
    const dx = b.left - a.left + (b.width - a.width) / 2, dy = b.top - a.top + (b.height - a.height) / 2, scale = b.height / a.height;
    // Up and out of its own row first, so it never sits on top of its word's letters.
    const rise = -a.height * 1.3;
    const motion = ghost.animate([
      { transform: 'translate(0,0)' },
      { transform: `translate(0,${rise}px) scale(.8)`, offset: 0.25 },
      { transform: `translate(${dx * 0.6}px,${Math.min(rise, dy * 0.4 + rise)}px) scale(.8)`, offset: 0.6 },
      { transform: `translate(${dx}px,${dy}px) scale(${scale})` },
    ], { duration: 440, easing: 'steps(10, end)' });
    motion.onfinish = () => { ghost.remove(); play(required, 'is-hop'); };
  }

  // *-*-*-*-*-*-*-*-*-*-*-* hud *-*-*-*-*-*-*-*-*-*-*-*
  function renderHint() {
    hint.replaceChildren();
    if (!hintWord || !hintStep) { hint.hidden = true; revealed = 0; return; }
    hint.hidden = false;
    element('span', 'ucuca-hint-label', hint).textContent = t().hint;
    const shape = ipucuGoster(hintWord, hintStep);
    shape.forEach((letter, i) => {
      const el = letter === '_' ? element('span', 't is-blank', hint) : tile(hint, letter);
      if (letter !== '_' && i >= revealed && revealed > 0) { play(el, 'is-flip'); }
      el.style.setProperty('--d', Math.max(0, i - revealed));
    });
    revealed = shape.filter(l => l !== '_').length;
  }
  function setHearts(box, n) { Array.from(box.children || []).forEach((h, i) => { h.className = i < n ? 'on' : ''; }); box.setAttribute('aria-label', n + ' / ' + HEARTS); }
  function drawFuse() {
    const share = timed() && phase === 'play' && fuseTotal ? Math.max(0, Math.min(1, fuseLeft / fuseTotal)) : 0;
    rope.style.setProperty('--f', share.toFixed(4));
    fuse.className = 'ucuca-fuse' + (share < 0.3 ? ' is-low' : '') + (paused ? ' is-paused' : '');
    // A soft tick each second in the last three seconds.
    const second = Math.ceil(fuseLeft / 1000);
    if (phase === 'play' && !paused && timed() && second <= 3 && second > 0 && second !== lastTick && !(mode === 'bot' && turn === 1)) { lastTick = second; sfx.tick(-5); }
  }
  function refresh() {
    const c = t();
    const last = sonHarf(words.at(-1));
    root.setAttribute('data-words', language);
    root.setAttribute('data-mode', mode);
    root.setAttribute('data-phase', phase);
    root.className = 'ucuca-game' + (role() ? ' in-room' : '') + (paused ? ' is-paused' : '') + (timed() ? ' is-timed' : ' is-free') + (mode === 'bot' && !role() ? ' is-bot' : '') + (mode === 'bot' && turn === 1 ? ' is-bot-turn' : '');
    input.setAttribute('aria-label', c.placeholder);
    input.placeholder = role() === 'watch' ? c.watching : ui === 'tr' ? last + ' ' + c.required : c.required + ' ' + last;
    required.textContent = last;
    required.style.setProperty('--c', letterColor(last));
    add.textContent = c.add;
    retry.textContent = c.retry;
    hintLabel.textContent = c.hint;
    bulbs.replaceChildren();
    for (let i = 0; i < IPUCU_HAKKI; i++) { element('i', i < rights ? 'on' : '', bulbs); }
    hintButton.setAttribute('aria-label', c.hint + ' ' + rights);
    const inactive = !canType() || score() >= MAX_WORDS;
    hintButton.disabled = inactive || !dictionary || rights <= 0 || hintStep >= 3;
    add.disabled = inactive || !dictionary;
    input.disabled = role() === 'watch' || phase !== 'play' || paused || (mode === 'bot' && turn === 1) || score() >= MAX_WORDS;
    const n = Math.max(0, mine());
    const best = Math.max(roundBest, n);
    countValue.textContent = String(n);
    countLabel.textContent = c.words;
    bestLabel.textContent = c.best;
    bestValue.textContent = String(best);
    bestPlate.className = 'px-plate ucuca-best' + (roundBest > 0 && n > roundBest ? ' is-record' : '');
    modePlate.textContent = c.mode[mode] + ' ' + language;
    myHearts.hidden = !timed();
    setHearts(myHearts, hearts);
    finishButton.textContent = c.finish;
    finishButton.hidden = !(mode === 'free' && role() !== 'watch' && phase === 'play');
    pauseLabel.textContent = c.pause;
    pauseButton.setAttribute('aria-label', c.pause + ' (esc)');
    pauseButton.disabled = phase !== 'play';
    rival.hidden = !(mode === 'bot' && !role());
    rivalName.textContent = c.botName;
    setHearts(botHeartsBox, botHearts);
    rivalBody.face.textContent = turn === 1 ? last : 't';
    rivalBody.face.style.setProperty('--c', letterColor(turn === 1 ? last : 't'));
    rivalBubble.textContent = turn === 1 && phase === 'play' ? '…' : '';
    turnLabel.hidden = !(mode === 'bot' && !role() && phase === 'play');
    turnLabel.textContent = turn === 1 ? c.botTurn : c.yourTurn;
    const names = role() ? (session?.info().names || []).slice(0, 2) : [];
    const key = names.join('\n') + ui;
    if (who.getAttribute?.('data-key') !== key) {
      who.replaceChildren();
      names.forEach((name, i) => { element('span', 'ucuca-chip by-' + i, who).textContent = String(name || (i ? c.friend : c.you)).slice(0, 16); });
      who.setAttribute('data-key', key);
    }
    who.hidden = !names.length;
    drawFuse();
  }
  function clearStatus() {
    status.textContent = '';
    status.className = 'ucuca-status';
    suggest.hidden = true;
    form.className = 'ucuca-form';
  }
  function showError(code, typed) {
    const c = t();
    clearStatus();
    status.className = 'ucuca-status is-error';
    status.textContent = hataYazisi(code, words, ui);
    // Name the dictionary form when the word is inflected, a bare verb, or Turkish typed without Turkish letters.
    const ascii = language === 'tr' && (code === 'sozluk' || code === 'baslangic') ? asciiTurkish(typed, dictionary, sonHarf(words.at(-1))) : null;
    const found = code === 'sozluk' ? baseForm(typed, language, dictionary) : null;
    const offer = ascii && (code === 'baslangic' ? ascii.startsWith(sonHarf(words.at(-1))) : true) ? { base: ascii, kind: 'ascii' } : found;
    if (offer && words.includes(offer.base)) {
      status.textContent += '. ' + offer.base + ', ' + c.used;
    } else if (offer) {
      status.textContent += '. ' + c[offer.kind === 'verb' ? 'verb' : offer.kind === 'ascii' ? 'ascii' : 'inflected'];
      suggest.textContent = offer.base;
      suggest.onclick = () => { input.value = offer.base; clearStatus(); sfx.tick(); focus(); };
      suggest.hidden = false;
    }
    form.className = 'ucuca-form has-error';
    play(form, 'is-wrong');
    if (code === 'baslangic') { play(required, 'is-wrong'); }
    if (code === 'tekrar') {
      const twin = shown.find(e => e.word === typed);
      if (twin) { play(twin.li, 'is-dup'); twin.li.scrollIntoView?.({ block: 'nearest' }); }
    }
    sfx.wrong();
  }
  // Success sounds rise with the chain; stops and records get their own beat.
  function celebrate(player) {
    const n = mine();
    play(countPlate, 'is-bump');
    sfx.place();
    sfx.good(Math.min(12, Math.floor(score() / 5)) - (player === me() ? 0 : 5));
    if (player === 1 && mode === 'bot') { play(rivalBody, 'is-hop'); return; }
    if (!recordAnnounced && roundBest > 0 && n === roundBest + 1) {
      recordAnnounced = true;
      showToast(t().newBest, 'is-record');
      sfx.win();
      return;
    }
    if (isMilestone(score())) { showToast(t().milestone(score())); sfx.great(); }
  }
  // A heart breaks: shake that side, play the fizz.
  function loseHeart(side) {
    play(side === 'bot' ? botHeartsBox : myHearts, 'is-hit');
    sfx.hit(-4);
  }

  // *-*-*-*-*-*-*-*-*-*-*-* clock *-*-*-*-*-*-*-*-*-*-*-*
  // The fuse only burns during a timed round that is running; the loop stops otherwise.
  const running = () => !dead && phase === 'play' && timed() && !paused && !!dictionary && synchronized;
  function kick() {
    if (manualClock || frameId || !running() || typeof requestAnimationFrame !== 'function') { return; }
    lastFrame = now();
    frameId = requestAnimationFrame(frame);
  }
  function frame(stamp) {
    frameId = 0;
    if (!running()) { return; }
    advance(Math.min(250, stamp - lastFrame));
    lastFrame = stamp;
    kick();
  }
  function advance(ms) {
    if (!running()) { return; }
    fuseLeft = Math.max(0, fuseLeft - ms);
    if (host() && mode === 'bot' && turn === 1 && botLeft !== Infinity) {
      botLeft -= ms;
      if (botLeft <= 0) { botLeft = Infinity; botPlay(); }
    }
    if (host() && phase === 'play' && fuseLeft <= 0) { timeout(); }
    drawFuse();
  }
  function armFuse() {
    fuseTotal = fuseLeft = timed() ? fuseMs(score()) : 0;
    lastTick = 0;
    botLeft = Infinity;
    if (mode === 'bot' && turn === 1 && host()) {
      const plan = BOT[level] || BOT.normal;
      botLeft = Math.random() < plan.fumble ? Infinity : thinkMs(level, fuseTotal);
    }
  }
  function timeout() {
    if (mode === 'bot' && turn === 1) {
      botHearts--;
      loseHeart('bot');
      showToast(t().botMissed);
    } else {
      hearts--;
      loseHeart('you');
      showToast(t().fizzled, 'is-fizz');
    }
    if (hearts <= 0 || botHearts <= 0) { endRound(); return; }
    if (mode === 'bot') { turn = 1 - turn; }
    armFuse();
    refresh();
    sendMeta();
    focus();
  }
  function botPlay() {
    if (phase !== 'play' || mode !== 'bot' || turn !== 1 || !dictionary) { return; }
    const word = botMove({ chain: words, lang: language, dictionary, index: index || (index = byFirstLetter(dictionary)), common, level });
    if (!word) { return; }
    words.push(word);
    by.push(1);
    turn = 0;
    recorded = false;
    hintWord = null;
    hintStep = 0;
    renderHint();
    armFuse();
    refresh();
    renderChain(true);
    celebrate(1);
    focus();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* play *-*-*-*-*-*-*-*-*-*-*-*
  function newChain() {
    const starters = ILK_KELIMELER[language];
    words = [starters[Math.floor(Math.random() * starters.length)]];
    by = [0];
    offset = 0;
    rights = IPUCU_HAKKI;
    hinted = [];
    hintStep = 0;
    hintWord = null;
    recorded = false;
    recordAnnounced = false;
    recordId = new Date().toISOString();
    input.value = '';
    clearStatus();
    renderHint();
  }
  async function loadDictionary() {
    const id = ++loadId;
    retry.hidden = true;
    status.textContent = t().loading;
    try {
      const loader = await (language === 'tr' ? import('./core/tr.mjs') : import('./core/en.mjs'));
      const module = await loader.load();
      if (dead || id !== loadId) { return; }
      dictionary = withExtra(module.KELIMELER.split('\n'), language);
      candidates = module.IPUCU.split('\n');
      common = byFirstLetter(candidates);
      index = null;
      if (status.textContent === t().loading) { status.textContent = ''; }
      refresh();
      kick();
      focus();
    } catch {
      if (dead || id !== loadId) { return; }
      status.textContent = t().failed;
      retry.hidden = false;
    }
  }
  function useWords(next) {
    if (next === language) { return; }
    language = next;
    dictionary = null;
    try { storage?.setItem(WORDS_KEY, language); } catch {}
    loadDictionary();
  }
  // Host or solo: begin a round in a mode, with a word language and (vs tick) a level.
  function startRound(nextMode = mode, nextWords = language, nextLevel = level) {
    finish();
    mode = role() && nextMode === 'bot' ? 'free' : nextMode;
    level = nextLevel;
    useWords(nextWords);
    newChain();
    phase = 'play';
    paused = false;
    hearts = botHearts = HEARTS;
    turn = 0;
    roundBest = deviceBest('ucuca', bestKey());
    armFuse();
    closeScreen();
    refresh();
    renderChain();
    sendState();
    focus();
    kick();
  }
  function endRound(heading) {
    if (phase !== 'play') { return; }
    phase = 'over';
    paused = false;
    finish();
    refresh();
    sendState();
    showResult(heading);
  }
  function snapshot() {
    return { language, words: [...words], by: [...by], rights, hinted: hinted.filter(i => i >= offset).map(i => i - offset), hintStep, hintWord, recordId, mode, phase, level, hearts, botHearts, turn, fuse: timed() && phase === 'play' ? Math.round(fuseLeft) : null };
  }
  form.onsubmit = e => {
    e.preventDefault();
    if (!canType()) { return; }
    if (!dictionary) { status.textContent = t().loading; focus(); return; }
    if (session && !host()) {
      const typed = normalizeInput(input.value, language);
      const check = judge(words, typed, language, dictionary);
      // Typos are explained here. In a timed room a real miss goes to the host, who charges the shared heart.
      if ('hata' in check && !(timed() && COSTLY.includes(check.hata))) { showError(check.hata, duzelt(typed, language)); focus(); return; }
      pendingSubmission = { word: 'hata' in check ? duzelt(typed, language) : check.kelime, length: total() };
      send({ type: 'ucuca-word', word: typed });
      focus();
      return;
    }
    submit(input.value);
  };
  input.oninput = () => {
    if (status.className.includes('is-error')) { clearStatus(); }
    if (input.value) { sfx.tick(-12); }
    const first = duzelt(normalizeInput(input.value, language), language).charAt(0);
    required.className = 'ucuca-required t' + (!first ? '' : first === sonHarf(words.at(-1)) ? ' is-ready' : ' is-off');
  };
  function submit(raw, { remote = false, player = 0 } = {}) {
    if (dead || phase !== 'play' || paused || !dictionary || typeof raw !== 'string' || raw.length > 60 || score() >= MAX_WORDS) { return; }
    if (mode === 'bot' && turn === 1) { return; }
    const typed = normalizeInput(raw, language);
    const result = judge(words, typed, language, dictionary);
    if ('hata' in result) {
      if (remote) { send({ type: 'ucuca-error', error: result.hata }); } else { showError(result.hata, duzelt(typed, language)); focus(); }
      // In a timed round a real miss costs a heart (typos and empty input do not).
      if (timed() && COSTLY.includes(result.hata)) {
        hearts--;
        loseHeart('you');
        if (hearts <= 0) { endRound(); return; }
        refresh();
        sendMeta();
      }
      return;
    }
    const at = total(), wasHinted = hintStep > 0;
    if (wasHinted) { hinted.push(at); }
    words.push(result.kelime);
    by.push(player);
    recorded = false;
    hintWord = null;
    hintStep = 0;
    if (!remote) { input.value = ''; required.className = 'ucuca-required t'; }
    if (mode === 'bot') { turn = 1; }
    armFuse();
    clearStatus();
    renderHint();
    refresh();
    renderChain(true);
    celebrate(player);
    if (!remote) { focus(); }
    // A move only resets the fuse; mode, phase and pause travel with state/meta.
    const { fuse: nextFuse } = roundFields();
    send({ type: 'ucuca-add', recordId, index: at, word: result.kelime, by: player, hinted: wasHinted, rights, hearts, ...(nextFuse === null ? {} : { fuse: nextFuse }) });
    if (score() >= MAX_WORDS) {
      status.textContent = t().full(MAX_WORDS);
      endRound(t().over.capped);
    }
  }
  hintButton.onclick = () => {
    if (!canType()) { return; }
    if (session && !host()) { send({ type: 'ucuca-hint' }); return; }
    takeHint();
  };
  function takeHint() {
    if (phase !== 'play' || paused || !dictionary || rights <= 0 || hintStep >= 3) { return; }
    if (!hintWord) { hintWord = ipucuSec(candidates.filter(w => w[0] === sonHarf(words.at(-1))), words, language); }
    if (!hintWord) { status.textContent = t().noHint; return; }
    rights--;
    hintStep++;
    sfx.pop(hintStep * 2);
    renderHint();
    refresh();
    focus();
    sendMeta();
  }
  finishButton.onclick = () => {
    if (mode !== 'free' || phase !== 'play' || role() === 'watch') { return; }
    sfx.click();
    if (host()) { endRound(); } else { ask({ type: 'ucuca-finish' }); }
  };
  pauseButton.onclick = () => { if (phase === 'play') { sfx.click(); pause(true); } };
  retry.onclick = () => loadDictionary();

  // *-*-*-*-*-*-*-*-*-*-*-* screens *-*-*-*-*-*-*-*-*-*-*-*
  // One overlay at a time, in the interface language.
  function openScreen(kind) {
    screen?.el.remove();
    screenKind = kind;
    screen = makeOverlay(root, { lang: ui });
    return screen;
  }
  function closeScreen() {
    screen?.hide();
    screen?.el.remove();
    screen = null;
    screenKind = null;
  }
  // A small radio row inside a screen card ("words: tr en", "tick: easy normal hard").
  function choice(label, options, current, onPick, cls) {
    const row = document.createElement('div');
    row.className = 'ucuca-choice ' + cls;
    const name = document.createElement('span');
    name.textContent = label;
    const group = document.createElement('div');
    group.className = 'px-seg';
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', label);
    let value = current;
    const draw = () => group.replaceChildren(...options.map(([id, text]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(id === value));
      b.setAttribute('data-value', id);
      b.textContent = text;
      b.onclick = () => { value = id; sfx.tick(); draw(); onPick(id); };
      return b;
    }));
    draw();
    row.append(name, group);
    return row;
  }
  function showTitle() {
    const c = t();
    phase = 'title';
    paused = false;
    stopClock();
    refresh();
    if (role() === 'watch') {
      openScreen('title').title({ art: critters('ucuca'), title: c.heading, tagline: c.tagline, waiting: c.watching });
      return;
    }
    const list = role() ? ['fuse', 'free'] : MODES;
    const names = role() ? c.room : c.modes;
    let pickWords = language, pickLevel = level;
    const icons = { fuse: '~', bot: '◆', free: '∞' };
    const card = openScreen('title');
    card.title({
      art: critters('ucuca'), title: c.heading, tagline: c.tagline, keys: c.keys,
      modes: list.map(id => ({ id, icon: icons[id], label: names[id][0], desc: names[id][1] })),
      selected: list.includes(mode) ? mode : list[0],
      onStart: id => { sfx.start(); if (host()) { startRound(id, pickWords, pickLevel); } else { ask({ type: 'ucuca-start', mode: id, words: pickWords }); } },
    });
    const panel = card.el.firstChild;
    const actions = panel?.querySelector?.('.px-actions');
    if (!actions) { return; }
    const wordsRow = choice(c.wordsLabel, [['tr', 'tr'], ['en', 'en']], pickWords, v => { pickWords = v; if (host()) { useWords(v); } }, 'ucuca-words');
    const levelRow = choice(c.level, LEVELS.map(id => [id, c.levels[id]]), pickLevel, v => { pickLevel = v; }, 'ucuca-levels');
    actions.before(wordsRow, levelRow);
    // tick's level only matters when vs tick is picked.
    // Mode buttons re-render on every pick: tag them again (data-mode) and show tick's level only for vs tick.
    const syncLevel = () => {
      const radios = Array.from(panel.querySelectorAll('.px-modes [role="radio"]'));
      radios.forEach((button, i) => button.setAttribute('data-mode', list[i]));
      const picked = radios.findIndex(button => button.getAttribute('aria-checked') === 'true');
      levelRow.hidden = list[picked < 0 ? list.indexOf(mode) : picked] !== 'bot';
    };
    panel.addEventListener('click', syncLevel);
    syncLevel();
    requestAnimationFrame(() => requestAnimationFrame(() => actions.querySelector('.primary')?.focus({ preventScroll: true })));
  }
  function showResult(heading) {
    const c = t();
    const n = mine();
    const record = host() ? deviceBest('ucuca', bestKey(), n) : { prev: deviceBest('ucuca', bestKey()), isBest: false };
    const longest = words.reduce((a, w) => (w.length > a.length ? w : a), '');
    const won = mode === 'bot' && botHearts <= 0;
    const title = heading || (mode === 'bot' ? (won ? c.over.win : c.over.lose) : c.over[mode === 'fuse' ? 'fuse' : 'free']);
    const lines = [c.longest(longest)];
    if (mode === 'bot') { lines.push(c.botWords(by.filter((p, i) => i > 0 && p === 1).length)); }
    if (IPUCU_HAKKI - rights) { lines.push(c.hintsUsed(IPUCU_HAKKI - rights)); }
    const mood = mode === 'bot' && !won ? 'is-sad' : 'is-happy';
    openScreen('result').result({
      art: critters(mode === 'bot' && !won ? c.botName : longest, mood), title, score: n, label: c.words,
      best: record.prev, isBest: record.isBest, lines,
      onAgain: role() === 'watch' ? null : () => { sfx.start(); if (host()) { startRound(); } else { ask({ type: 'ucuca-start', mode, words: language }); } }, onQuit: onQuit || null,
    });
    if (won) { sfx.win(); } else if (mode !== 'free') { sfx.lose(); }
  }
  function stopClock() {
    if (frameId && typeof cancelAnimationFrame === 'function') { cancelAnimationFrame(frameId); }
    frameId = 0;
  }
  // Pause freezes the fuse and tick. In a room either player's pause freezes the shared
  // fuse for both; a watcher's pause is only their own break, the room keeps playing.
  function pause(byPlayer = false) {
    if (dead || phase !== 'play') { if (!byPlayer) { sysPaused = true; } return; }
    if (screenKind === 'pause') { return; }
    if (host()) { paused = true; stopClock(); sendMeta(); } else { ask({ type: 'ucuca-pause', paused: true }); }
    sysPaused = !byPlayer;
    refresh();
    pauseCard();
  }
  function pauseCard() {
    openScreen('pause').pause({
      art: critters('zz', 'is-sleepy'), note: role() === 'watch' ? t().roomKeeps : '',
      onResume: () => resume(true), onRestart: role() === 'watch' ? null : () => toTitle(), onQuit: onQuit || null,
    });
  }
  function toTitle() {
    if (host()) { finish(); showTitle(); sendState(); } else { ask({ type: 'ucuca-title' }); }
  }
  function resume(byPlayer = false) {
    if (dead) { return; }
    // Coming back to the tab never restarts a fuse by itself; the player presses resume.
    if (!byPlayer && timed() && screenKind === 'pause') { return; }
    if (screenKind === 'pause') { closeScreen(); }
    if (host() && phase === 'play') { paused = false; lastFrame = now(); sendMeta(); } else if (phase === 'play') { ask({ type: 'ucuca-pause', paused: false }); }
    sysPaused = false;
    refresh();
    focus();
    kick();
  }
  const keys = new AbortController();
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', e => {
      if (dead || !root.isConnected) { return; }
      const typing = e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
      if (e.key === 'Escape' && (!typing || e.target === input)) {
        if (screenKind === 'pause') { e.preventDefault(); resume(true); } else if (phase === 'play' && !screen?.open) { e.preventDefault(); pause(true); }
      } else if ((e.key === 'p' || e.key === 'P') && !typing && phase === 'play' && !screen?.open) {
        e.preventDefault();
        pause(true);
      }
    }, { signal: keys.signal });
  }

  // *-*-*-*-*-*-*-*-*-*-*-* room *-*-*-*-*-*-*-*-*-*-*-*
  function requestSync() {
    const at = Date.now();
    if (at - syncAt < 1000) { return; }
    syncAt = at;
    send({ type: 'ucuca-ready' });
  }
  function applyRound(p) {
    const before = { phase, mode, paused, hearts };
    if (MODES.includes(p.mode)) { mode = p.mode; }
    if (PHASES.includes(p.phase)) { phase = p.phase; }
    if (Number.isInteger(p.hearts)) { hearts = p.hearts; }
    if (typeof p.paused === 'boolean') { paused = p.paused; }
    if (Number.isInteger(p.fuse)) { fuseLeft = p.fuse; fuseTotal = Math.max(fuseMs(score()), p.fuse); }
    if (before.phase !== phase) {
      if (phase === 'title') { showTitle(); }
      if (phase === 'play') { if (paused && role() === 'guest') { pauseCard(); } else { closeScreen(); } }
      if (phase === 'over') { showResult(); }
    } else if (phase === 'play' && before.paused !== paused && role() !== 'watch') {
      // the other player paused or resumed the shared fuse
      if (paused && screenKind !== 'pause') { pauseCard(); }
      if (!paused && screenKind === 'pause') { closeScreen(); focus(); }
    }
    if (Number.isInteger(p.hearts) && p.hearts < before.hearts) { loseHeart('you'); }
    kick();
  }
  function receiveState(payload) {
    const ptotal = payload.total ?? payload.words.length, poffset = ptotal - payload.words.length;
    const pby = payload.by ?? payload.words.map(() => 0);
    const changed = language !== payload.language;
    const incomingRoundId = validRound(payload.recordId) ? payload.recordId : null;
    let consistent = total() <= ptotal;
    for (let i = Math.max(offset, poffset); consistent && i < Math.min(total(), ptotal); i++) { consistent = words[i - offset] === payload.words[i - poffset]; }
    const newRound = !!(incomingRoundId && remoteRoundId && incomingRoundId !== remoteRoundId);
    const resetChain = changed || (synchronized && (!consistent || newRound));
    const accepted = pendingSubmission && !resetChain && payload.words.slice(Math.max(0, pendingSubmission.length - poffset)).includes(pendingSubmission.word);
    // Ready/duplicate/hint snapshots must not erase a draft typed between messages.
    // Even an acknowledgement must preserve a newer draft typed after submission.
    if (resetChain || (accepted && duzelt(normalizeInput(input.value, language), language) === pendingSubmission.word)) { input.value = ''; }
    if (resetChain || accepted) { pendingSubmission = null; }
    if (incomingRoundId) { remoteRoundId = incomingRoundId; }
    const before = total(), wasSynchronized = synchronized;
    if (!resetChain && synchronized && consistent && poffset > offset && poffset <= total()) {
      words = words.slice(0, poffset - offset).concat(payload.words);
      by = by.slice(0, poffset - offset).concat(pby);
    } else {
      words = [...payload.words];
      by = [...pby];
      offset = poffset;
    }
    synchronized = true;
    language = payload.language;
    rights = payload.rights;
    hinted = [...payload.hinted];
    hintStep = payload.hintStep;
    hintWord = payload.hintWord;
    clearStatus();
    renderHint();
    if (changed) { dictionary = null; loadDictionary(); }
    if (payload.phase === undefined && phase === 'title') { phase = 'play'; closeScreen(); }
    applyRound(payload);
    refresh();
    renderChain(wasSynchronized && !resetChain && total() === before + 1);
    if (score() >= MAX_WORDS) { status.textContent = t().full(MAX_WORDS); }
    focus();
  }
  function receiveAdd(p) {
    const fits = synchronized && validRound(p.recordId) && p.recordId === remoteRoundId && p.index === total() && typeof p.word === 'string' && WORD.test(p.word)
      && (p.by === 0 || p.by === 1) && Number.isInteger(p.rights) && p.rights >= 0 && p.rights <= IPUCU_HAKKI && total() <= MAX_WORDS
      && p.word.charAt(0) === sonHarf(words.at(-1)) && !words.includes(p.word) && validSnapshot({ language, words: ['ab'], rights: 0, hintStep: 0, hintWord: null, hinted: [], ...pickRound(p) });
    if (!fits) { requestSync(); return; }
    words.push(p.word);
    by.push(p.by);
    if (p.hinted === true && hinted.length < IPUCU_HAKKI) { hinted.push(p.index); }
    rights = p.rights;
    hintStep = 0;
    hintWord = null;
    if (pendingSubmission && p.word === pendingSubmission.word) {
      if (duzelt(normalizeInput(input.value, language), language) === p.word) { input.value = ''; required.className = 'ucuca-required t'; }
      pendingSubmission = null;
    }
    clearStatus();
    renderHint();
    applyRound(p);
    refresh();
    renderChain(true);
    celebrate(p.by);
  }
  const pickRound = p => Object.fromEntries(['mode', 'phase', 'hearts', 'fuse', 'paused'].filter(k => p[k] !== undefined).map(k => [k, p[k]]));
  function receiveMeta(p) {
    const fits = synchronized && p.recordId === remoteRoundId && p.total === total() && Number.isInteger(p.rights) && p.rights >= 0 && p.rights <= IPUCU_HAKKI
      && Number.isInteger(p.hintStep) && p.hintStep >= 0 && p.hintStep <= 3 && (p.hintWord === null || (typeof p.hintWord === 'string' && WORD.test(p.hintWord)))
      && validSnapshot({ language, words: ['ab'], rights: 0, hintStep: 0, hintWord: null, hinted: [], ...pickRound(p) });
    if (!fits) { requestSync(); return; }
    const revealedMore = p.hintStep > hintStep;
    const heartsBefore = hearts;
    rights = p.rights;
    hintStep = p.hintStep;
    hintWord = p.hintWord;
    renderHint();
    applyRound(p);
    if (hearts < heartsBefore) { showToast(t().fizzled, 'is-fizz'); }
    refresh();
    if (revealedMore) { sfx.pop(hintStep * 2); }
  }

  // Host: carry out a seated guest's request when it fits the round right now.
  const askAt = {};
  function guestAsks(p) {
    const at = now();
    if (at - (askAt[p.type] ?? -Infinity) < 150) { return; }
    askAt[p.type] = at;
    if (p.type === 'ucuca-start' && phase !== 'play' && ['fuse', 'free'].includes(p.mode) && ['tr', 'en'].includes(p.words)) { sfx.start(); startRound(p.mode, p.words, level); }
    else if (p.type === 'ucuca-finish' && mode === 'free' && phase === 'play') { endRound(); }
    else if (p.type === 'ucuca-pause' && typeof p.paused === 'boolean' && phase === 'play') { if (p.paused) { pause(true); } else if (paused) { resume(true); } }
    else if (p.type === 'ucuca-title' && phase === 'play' && paused) { toTitle(); }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* start *-*-*-*-*-*-*-*-*-*-*-*
  newChain();
  if (host() && validSnapshot(initialState)) {
    language = initialState.language;
    words = [...initialState.words];
    by = Array.isArray(initialState.by) ? [...initialState.by] : words.map(() => 0);
    offset = 0;
    rights = initialState.rights;
    hinted = [...initialState.hinted];
    hintStep = initialState.hintStep;
    hintWord = initialState.hintWord;
    if (validRound(initialState.recordId)) { recordId = initialState.recordId; }
    mode = initialState.mode || 'free';
    if (role() && mode === 'bot') { mode = 'free'; }
    level = initialState.level || 'normal';
    phase = initialState.phase === 'title' || initialState.phase === 'over' ? 'title' : 'play';
    hearts = initialState.hearts ?? HEARTS;
    botHearts = initialState.botHearts ?? HEARTS;
    turn = mode === 'bot' ? initialState.turn ?? 0 : 0;
    roundBest = deviceBest('ucuca', bestKey());
    recordAnnounced = mine() > roundBest;
    fuseTotal = timed() ? fuseMs(score()) : 0;
    fuseLeft = Number.isInteger(initialState.fuse) ? Math.min(initialState.fuse, fuseTotal) : fuseTotal;
    renderHint();
  }
  refresh();
  renderChain();
  loadDictionary();
  if (phase === 'title') { showTitle(); } else if (timed()) { pause(true); }
  const unsubscribe = session?.onData(({ payload, player }) => {
    if (dead || !payload || typeof payload !== 'object') { return; }
    if (host()) {
      if (payload.type === 'ucuca-ready') { sendState(); }
      if (player === 1 && payload.type === 'ucuca-word') { submit(payload.word, { remote: true, player: 1 }); }
      if (player === 1 && payload.type === 'ucuca-hint') { takeHint(); }
      if (player === 1 && role() === 'host' && session.info().connected && ['ucuca-start', 'ucuca-finish', 'ucuca-pause', 'ucuca-title'].includes(payload.type)) { guestAsks(payload); }
      return;
    }
    if (player !== 0) { return; }
    if (payload.type === 'ucuca-state' && validSnapshot(payload, { network: true })) { receiveState(payload); }
    if (payload.type === 'ucuca-add') { receiveAdd(payload); }
    if (payload.type === 'ucuca-meta') { receiveMeta(payload); }
    if (payload.type === 'ucuca-error' && ERRORS.includes(payload.error)) {
      const typed = pendingSubmission?.word;
      pendingSubmission = null;
      showError(payload.error, typed);
    }
  });
  if (session) {
    if (host()) { sendState(); } else { send({ type: 'ucuca-ready' }); }
  }
  // Phones: keep the input above the on-screen keyboard while typing.
  const viewport = typeof window !== 'undefined' ? window.visualViewport : null;
  const keepInputVisible = () => { if (document.activeElement === input) { input.scrollIntoView?.({ block: 'nearest' }); scroller.scrollTop = scroller.scrollHeight; } };
  viewport?.addEventListener('resize', keepInputVisible);

  const api = {
    snapshot, finish,
    pause: () => pause(false),
    resume: () => resume(false),
    // The arcade's language switch changes the interface words, not the dictionary.
    setLanguage(next) {
      if (dead || !['tr', 'en'].includes(next)) { return false; }
      ui = next;
      refresh();
      renderChain();
      if (screenKind === 'title') { showTitle(); }
      return true;
    },
    destroy() {
      if (dead) { return; }
      finish();
      dead = true;
      loadId++;
      stopClock();
      keys.abort();
      viewport?.removeEventListener('resize', keepInputVisible);
      if (typeof unsubscribe === 'function') { unsubscribe(); }
      root.remove();
    },
  };
  // Tests drive the fuse and tick without real time.
  if (manualClock) { api.advance = ms => advance(ms); api.start = (m, w, l) => startRound(m, w, l); api.state = () => ({ phase, mode, hearts, botHearts, turn, fuseLeft, paused }); api.playerResume = () => resume(true); }
  return api;
}
