// *-*-*-*-*-*-*-*-*-*-*-* ucuca in dewcade *-*-*-*-*-*-*-*-*-*-*-*
// A word-maker's desk at night: every word is a row of letter tiles (same letter, same colour,
// like fridge magnets), the chain wraps across the desk under a lamp, and the shared last letter
// hands over to the next word. Rules and dictionaries come only from ./core (canonical export).
import { duzelt, sonHarf, hataYazisi, ILK_KELIMELER } from './core/kural.mjs';
import { ipucuSec, ipucuGoster, IPUCU_HAKKI } from './core/ipucu.mjs';
import { normalizeInput, baseForm, judge, withExtra, asciiTurkish } from './words.mjs';
import { overlay as makeOverlay, theme as applyTheme } from '../common/screens.js';
import { sfx } from '../common/sfx.js';
import { sprite } from '../common/pixel.js';

// Chain length is bounded by memory and storage, not by the network: the network carries one
// word per move and, for (re)joins, a byte-capped tail of the chain.
export const MAX_WORDS = 5000;
export const NET_BYTES = 12000;
export const NET_WINDOW = 400;
export const VIEW_WINDOW = 240;
const KEY = 'ucuca.zincirler.v1';
const WORD = /^[a-zçğıöşü]{2,40}$/;
const ERRORS = ['bos', 'harf', 'kisa', 'baslangic', 'tekrar', 'sozluk'];
const alphabet = 'abcçdefgğhıijklmnoöprsştuüvyz';
const colors = ['#c61d34', '#b95400', '#876800', '#327c10', '#007b63', '#08739d', '#2563c6', '#b82c73', '#b33e20'];
const THEME = ['#4a2a17', '#7d4f1f', '#b98428', '#e2b649', '#f8e08a'];
const encoder = new TextEncoder();
const byteLength = value => encoder.encode(JSON.stringify(value)).length;
const validRound = id => typeof id === 'string' && id.length <= 40 && Number.isFinite(Date.parse(id));
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const letterColor = letter => { const i = alphabet.indexOf(letter); return i < 0 ? '#3a3047' : colors[i % colors.length]; };

const copy = {
  tr: {
    placeholder: 'bir kelime yaz', add: 'koy', hint: 'ipucu', next: 'yeni zincir', words: 'kelime', loading: 'sözlük yükleniyor',
    retry: 'sözlüğü tekrar yükle', failed: 'Sözlük yüklenemedi.', noHint: 'bu harfle ipucu yok', best: 'rekor', newBest: 'yeni rekor!',
    help: 'Son harfle başlayan bir kelime yaz. Aynı kelimeyi iki kez kullanma. ğ’den sonra g gelir.', required: 'ile başla',
    paused: 'oyun duraklatıldı', chain: 'zincir', milestone: n => n + ' kelime!', toNext: n => 'sonraki durak ' + n, longest: 'en uzun',
    watching: 'izliyorsun', you: 'sen', friend: 'arkadaşın', inflected: 'çekimli hâl sayılmaz, sözlükteki hâli', verb: 'fiiller mastar hâliyle geçer', ascii: 'Türkçe harflerle',
    used: 'o da zincirde', full: n => n + ' kelime! Zincir doldu.', earlier: n => n + ' kelime daha önce', done: 'zincir tamam', capped: 'zincir doldu',
    hints: n => n + ' ipucu kaldı', hintsUsed: n => n + ' ipucuyla', fresh: 'yeni zincir başladı', seats: 'oda 2 oyunculu, diğerleri izler', ledger: 'zincir defteri',
  },
  en: {
    placeholder: 'type a word', add: 'add', hint: 'hint', next: 'new chain', words: 'words', loading: 'loading dictionary',
    retry: 'retry dictionary', failed: 'Dictionary could not load.', noHint: 'no hint for this letter', best: 'best', newBest: 'new best!',
    help: 'Start with the last letter. Each word can be used once.', required: 'start with',
    paused: 'game paused', chain: 'chain', milestone: n => n + ' words!', toNext: n => 'next stop ' + n, longest: 'longest',
    watching: 'watching', you: 'you', friend: 'friend', inflected: 'inflected forms do not count, the dictionary has', verb: 'verbs are listed as', ascii: 'with Turkish letters',
    used: 'already used too', full: n => n + ' words! The chain is full.', earlier: n => n + ' earlier words', done: 'chain complete', capped: 'chain full',
    hints: n => n + ' hints left', hintsUsed: n => 'with ' + n + ' hints', fresh: 'a new chain started', seats: 'rooms seat 2 players, others watch', ledger: 'chain ledger',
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
// byte-capped tail: `total` counts the whole chain, `words` are its last words.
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
  return !network || byteLength(value) <= NET_BYTES;
}

// The tail of the chain that fits one relay message.
export function stateMessage(state) {
  const total = state.offset + state.words.length;
  const make = n => ({ type: 'ucuca-state', language: state.language, total, words: state.words.slice(-n), by: state.by.slice(-n), rights: state.rights, hinted: [...state.hinted], hintStep: state.hintStep, hintWord: state.hintWord, recordId: state.recordId });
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

export function mount(container, { lang = 'en', onResult = () => {}, session = null, initialState = null, onQuit = null, theme = null } = {}) {
  let language = lang === 'tr' ? 'tr' : 'en';
  let words = [], by = [], offset = 0, rights = IPUCU_HAKKI, hinted = [], hintStep = 0, hintWord = null;
  let dictionary = null, candidates = null, paused = false, dead = false, loadId = 0;
  const role = () => session?.info().role || null;
  const host = () => role() === null || role() === 'host';
  const me = () => (role() === 'guest' ? 1 : 0);
  let synchronized = host(), recorded = false, recordId = new Date().toISOString(), remoteRoundId = null, pendingSubmission = null;
  let bestCache = null, recordAnnounced = false, syncAt = -Infinity, screen = null, screenKind = null, revealed = 0;
  const total = () => offset + words.length;
  const score = () => total() - 1;
  const send = payload => { if (role() && byteLength(payload) <= NET_BYTES + 1024) { session.send(payload); } };
  const sendState = () => { if (role() === 'host') { send(stateMessage({ language, words, by, offset, rights, hinted, hintStep, hintWord, recordId })); } };
  const sendMeta = () => { if (role() === 'host') { send({ type: 'ucuca-meta', recordId, total: total(), rights, hintStep, hintWord }); } };
  let storage;
  try { storage = window.localStorage; } catch {}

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
    const t = element('span', cls, parent);
    t.textContent = letter;
    t.style.setProperty('--c', letterColor(letter));
    return t;
  }
  const header = element('header', 'ucuca-top');
  const title = element('h1', 'ucuca-title', header);
  title.setAttribute('aria-label', 'ucuca!');
  for (const letter of 'ucuca!') { tile(title, letter); }
  const plates = element('div', 'ucuca-plates', header);
  const countPlate = element('span', 'px-plate ucuca-count', plates);
  const countValue = element('b', '', countPlate);
  const countLabel = element('small', '', countPlate);
  const bestPlate = element('span', 'px-plate ucuca-best', plates);
  const bestLabel = element('small', '', bestPlate);
  const bestValue = element('b', '', bestPlate);
  const who = element('span', 'px-plate ucuca-who', plates);
  const languages = element('div', 'ucuca-languages', header);
  languages.setAttribute('role', 'group');
  const languageButtons = ['tr', 'en'].map(l => {
    const b = element('button', '', languages);
    b.type = 'button';
    b.textContent = l;
    b.setAttribute('aria-label', l === 'tr' ? 'Türkçe' : 'English');
    b.onclick = () => { if (setLanguage(l)) { sfx.tick(); } };
    return b;
  });

  const main = element('div', 'ucuca-main');
  const desk = element('div', 'ucuca-desk', main);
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
  chain.setAttribute('aria-label', language === 'tr' ? 'kelime zinciri' : 'word chain');
  const toast = element('p', 'ucuca-toast', desk);
  toast.setAttribute('aria-hidden', 'true');
  toast.hidden = true;
  toast.onanimationend = () => { toast.hidden = true; };

  const ledger = element('aside', 'ucuca-ledger px-panel', main);
  const ledgerTitle = element('h2', 'ucuca-ledger-title', ledger);
  const ledgerCount = element('p', 'ucuca-big', ledger);
  const ledgerLabel = element('p', 'ucuca-big-label', ledger);
  const ledgerBest = element('p', 'ucuca-ledger-best', ledger);
  const badge = element('span', 'px-badge ucuca-badge', ledger);
  badge.hidden = true;
  const stops = element('ol', 'ucuca-stops', ledger);
  stops.setAttribute('aria-hidden', 'true');
  const progressLabel = element('p', 'ucuca-progress-label', ledger);
  const longestLabel = element('p', 'ucuca-longest-label', ledger);
  const longest = element('p', 'ucuca-longest', ledger);
  const legend = element('p', 'ucuca-who ucuca-legend', ledger);
  const room = element('p', 'ucuca-room', ledger);
  const help = element('p', 'ucuca-help', ledger);

  const dock = element('div', 'ucuca-dock');
  const hint = element('div', 'ucuca-hint', dock);
  hint.setAttribute('aria-live', 'polite');
  const feedback = element('div', 'ucuca-feedback', dock);
  const status = element('p', 'ucuca-status', feedback);
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const suggest = element('button', 'px-btn small ucuca-suggest', feedback);
  suggest.type = 'button';
  suggest.hidden = true;
  const form = element('form', 'ucuca-form', dock);
  const required = element('span', 'ucuca-required t', form);
  required.setAttribute('aria-hidden', 'true');
  const input = element('input', 'ucuca-input', form);
  input.type = 'text';
  input.maxLength = 40;
  input.autocomplete = 'off';
  input.autocapitalize = 'none';
  input.spellcheck = false;
  input.setAttribute('enterkeyhint', 'send');
  const add = element('button', 'px-btn primary ucuca-add', form);
  add.type = 'submit';
  const actions = element('div', 'ucuca-actions', dock);
  const hintButton = element('button', 'px-btn small ucuca-hint-button', actions);
  hintButton.type = 'button';
  const hintLabel = element('span', '', hintButton);
  const bulbs = element('span', 'ucuca-bulbs', hintButton);
  bulbs.setAttribute('aria-hidden', 'true');
  const next = element('button', 'px-btn small ucuca-next', actions);
  next.type = 'button';
  const retry = element('button', 'px-btn small', actions);
  retry.type = 'button';
  retry.hidden = true;
  const seat = element('span', 'px-plate ucuca-seat', actions);
  seat.hidden = true;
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
  function focus() { if (!dead && !paused && !screen?.open) { input.focus({ preventScroll: true }); } }

  // *-*-*-*-*-*-*-*-*-*-*-* records *-*-*-*-*-*-*-*-*-*-*-*
  function storedBest() {
    if (!bestCache || bestCache.language !== language) {
      const value = readRecords(storage).filter(r => (r.dil || 'tr') === language && r.tarih !== recordId).reduce((n, r) => Math.max(n, r.kelimeler.length - 1), 0);
      bestCache = { language, value };
    }
    return bestCache.value;
  }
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
    onResult({ game: 'ucuca', gameVersion: '1', mode: role() ? 'coop' : 'solo', difficulty: language, players: role() ? 2 : 1, result: 'completed', score: score(), timestamp, verification: 'unverified' });
  }

  // *-*-*-*-*-*-*-*-*-*-*-* chain view *-*-*-*-*-*-*-*-*-*-*-*
  // DOM keeps at most VIEW_WINDOW words; it only appends and trims while the round is the same.
  let shown = [], shownRound = '';
  function wordClass(i) {
    let cls = 'w';
    if (i === 0) { cls += ' is-seed'; }
    if (i === total() - 1) { cls += ' is-latest'; } else if (i >= total() - 4) { cls += ' is-recent'; }
    if (hinted.includes(i)) { cls += ' is-hinted'; }
    if (role() && i > 0) { cls += ' by-' + (by[i - offset] ?? 0); }
    return cls;
  }
  function renderChain(animate = false) {
    const round = language + '|' + recordId + '|' + (remoteRoundId || '');
    if (round !== shownRound || shown.some(e => e.i < offset || e.i >= total() || words[e.i - offset] !== e.word)) {
      chain.replaceChildren();
      shown = [];
      shownRound = round;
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
    spool.textContent = start ? '… ' + copy[language].earlier(start) : '';
    chain.hidden = !synchronized;
    scroller.scrollTop = scroller.scrollHeight;
  }
  // The newest word stamps down tile by tile; the shared letter lights on both sides.
  function land(li) {
    if (reduced()) { return; }
    li.classList?.add('is-new');
    const last = li.lastChild;
    last?.addEventListener?.('animationend', () => { li.classList.remove('is-new'); fly(last); }, { once: true });
    const previous = shown.at(-2)?.li;
    play(previous?.lastChild, 'is-link');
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
    const motion = ghost.animate([
      { transform: 'translate(0,0)' },
      { transform: `translate(${dx * 0.55}px,${dy * 0.45 - 46}px) scale(${(1 + scale) / 2})`, offset: 0.55 },
      { transform: `translate(${dx}px,${dy}px) scale(${scale})` },
    ], { duration: 460, easing: 'steps(9, end)' });
    motion.onfinish = () => { ghost.remove(); play(required, 'is-hop'); };
  }

  // *-*-*-*-*-*-*-*-*-*-*-* hud *-*-*-*-*-*-*-*-*-*-*-*
  function renderHint() {
    hint.replaceChildren();
    if (!hintWord || !hintStep) { hint.hidden = true; revealed = 0; return; }
    hint.hidden = false;
    const label = element('span', 'ucuca-hint-label', hint);
    label.textContent = copy[language].hint;
    const shape = ipucuGoster(hintWord, hintStep);
    const open = shape.filter(l => l !== '_').length;
    shape.forEach((letter, i) => {
      const t = letter === '_' ? element('span', 't is-blank', hint) : tile(hint, letter);
      if (letter !== '_' && i >= revealed && revealed > 0) { play(t, 'is-flip'); }
      t.style.setProperty('--d', Math.max(0, i - revealed));
    });
    revealed = open;
  }
  function refresh() {
    const t = copy[language];
    const last = sonHarf(words.at(-1));
    help.textContent = t.help;
    ledgerTitle.textContent = t.ledger;
    input.setAttribute('aria-label', t.placeholder);
    input.placeholder = role() === 'watch' ? t.watching : language === 'tr' ? last + ' ' + t.required : t.required + ' ' + last;
    required.textContent = last;
    required.style.setProperty('--c', letterColor(last));
    add.textContent = t.add;
    next.textContent = t.next;
    retry.textContent = t.retry;
    hintLabel.textContent = t.hint;
    bulbs.replaceChildren();
    for (let i = 0; i < IPUCU_HAKKI; i++) { element('i', i < rights ? 'on' : '', bulbs); }
    hintButton.setAttribute('aria-label', t.hint + ', ' + t.hints(rights));
    const inactive = paused || !synchronized || role() === 'watch' || score() >= MAX_WORDS;
    hintButton.disabled = inactive || !dictionary || rights <= 0 || hintStep >= 3;
    add.disabled = inactive || !dictionary;
    input.disabled = paused || role() === 'watch' || score() >= MAX_WORDS;
    next.disabled = paused || !host();
    next.hidden = !host();
    languageButtons.forEach((b, i) => { b.setAttribute('aria-pressed', String(['tr', 'en'][i] === language)); b.disabled = paused || !host(); });
    const n = Math.max(0, score()), best = storedBest(), beaten = n > best && best > 0;
    countValue.textContent = String(n);
    countLabel.textContent = t.words;
    bestLabel.textContent = t.best;
    bestValue.textContent = String(Math.max(best, n));
    bestPlate.className = 'px-plate ucuca-best' + (beaten ? ' is-record' : '');
    ledgerCount.textContent = String(n);
    ledgerLabel.textContent = t.words;
    ledgerBest.textContent = t.best + ' ' + Math.max(best, n);
    badge.textContent = t.newBest;
    badge.hidden = !beaten;
    // Stops: the milestones around the chain, reached ones stamped, the next one filling up.
    const goal = nextMilestone(n);
    let marks = [10, 25, 50, 75, 100];
    if (n >= 100) { marks = [goal - 150, goal - 100, goal - 50, goal, goal + 50].filter(m => m >= 100); }
    const previous = marks.filter(m => m <= n).at(-1) ?? 0;
    stops.replaceChildren();
    for (const m of marks) {
      const stop = element('li', m <= n ? 'is-done' : m === goal ? 'is-next' : '', stops);
      stop.textContent = String(m);
      if (m === goal) { stop.style.setProperty('--p', String((n - previous) / (goal - previous))); }
    }
    progressLabel.textContent = t.toNext(goal);
    const long = words.reduce((a, w) => (w.length > a.length ? w : a), '');
    if (longest.textContent !== long) {
      longestLabel.textContent = t.longest;
      longest.replaceChildren();
      longest.setAttribute('aria-label', long);
      for (const letter of long) { tile(longest, letter); }
    }
    // Room seats: who placed which word (underline colour), and the two-seat limit.
    const names = role() ? (session?.info().names || []).slice(0, 2) : [];
    const key = names.join('\n') + language;
    if (who.getAttribute?.('data-key') !== key) {
      for (const box of [who, legend]) {
        box.replaceChildren();
        names.forEach((name, i) => { element('span', 'ucuca-chip by-' + i, box).textContent = String(name || (i ? t.friend : t.you)).slice(0, 16); });
      }
      who.setAttribute('data-key', key);
    }
    who.hidden = legend.hidden = !names.length;
    seat.hidden = role() !== 'watch';
    seat.textContent = t.watching;
    room.hidden = !role();
    room.textContent = role() ? t.seats : '';
    root.className = 'ucuca-game' + (role() ? ' in-room' : '') + (paused ? ' is-paused' : '');
    chain.setAttribute('aria-label', language === 'tr' ? 'kelime zinciri' : 'word chain');
  }
  function clearStatus() {
    status.textContent = '';
    status.className = 'ucuca-status';
    suggest.hidden = true;
    form.className = 'ucuca-form';
  }
  function showError(code, typed) {
    const t = copy[language];
    clearStatus();
    status.className = 'ucuca-status is-error';
    status.textContent = hataYazisi(code, words, language);
    // Name the dictionary form when the word is inflected, a bare verb, or Turkish typed without Turkish letters.
    const ascii = language === 'tr' && (code === 'sozluk' || code === 'baslangic') ? asciiTurkish(typed, dictionary, sonHarf(words.at(-1))) : null;
    const found = code === 'sozluk' ? baseForm(typed, language, dictionary) : null;
    const offer = ascii && (code === 'baslangic' ? ascii.startsWith(sonHarf(words.at(-1))) : true) ? { base: ascii, kind: 'ascii' } : found;
    if (offer && words.includes(offer.base)) {
      status.textContent += '. ' + offer.base + ', ' + t.used;
    } else if (offer) {
      status.textContent += '. ' + t[offer.kind === 'verb' ? 'verb' : offer.kind === 'ascii' ? 'ascii' : 'inflected'];
      suggest.textContent = offer.base;
      suggest.onclick = () => { input.value = offer.base; clearStatus(); sfx.tick(); focus(); };
      suggest.hidden = false;
    }
    form.className = 'ucuca-form has-error';
    play(form, 'is-wrong');
    if (code === 'baslangic') { play(required, 'is-wrong'); }
    if (code === 'tekrar') {
      const twin = shown.find(e => e.word === typed);
      if (twin) {
        play(twin.li, 'is-dup');
        twin.li.scrollIntoView?.({ block: 'nearest' });
      }
    }
    sfx.wrong();
  }
  // Success sounds rise with the chain; stops and records get their own beat.
  function celebrate(mine) {
    const n = score();
    play(countPlate, 'is-bump');
    play(ledgerCount, 'is-bump');
    sfx.place();
    sfx.good(Math.min(12, Math.floor(n / 5)) - (mine ? 0 : 5));
    const best = storedBest();
    if (!recordAnnounced && best > 0 && n === best + 1) {
      recordAnnounced = true;
      showToast(copy[language].newBest, 'is-record');
      sfx.win();
      return;
    }
    if (isMilestone(n)) {
      showToast(copy[language].milestone(n));
      sfx.great();
    }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* play *-*-*-*-*-*-*-*-*-*-*-*
  function reset() {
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
    bestCache = null;
    input.value = '';
    clearStatus();
    if (!dictionary) { status.textContent = copy[language].loading; }
    renderHint();
    refresh();
    renderChain();
    focus();
  }
  async function loadDictionary() {
    const id = ++loadId;
    retry.hidden = true;
    status.textContent = copy[language].loading;
    try {
      const loader = await (language === 'tr' ? import('./core/tr.mjs') : import('./core/en.mjs'));
      const module = await loader.load();
      if (dead || id !== loadId) { return; }
      dictionary = withExtra(module.KELIMELER.split('\n'), language);
      candidates = module.IPUCU.split('\n');
      if (status.textContent === copy[language].loading) { status.textContent = ''; }
      refresh();
    } catch {
      if (dead || id !== loadId) { return; }
      status.textContent = copy[language].failed;
      retry.hidden = false;
    }
  }
  function setLanguage(nextLanguage) {
    if (dead || paused || !host() || !['tr', 'en'].includes(nextLanguage)) { return false; }
    if (nextLanguage === language) { return true; }
    finish();
    language = nextLanguage;
    dictionary = null;
    reset();
    loadDictionary();
    sendState();
    return true;
  }
  function snapshot() {
    return { language, words: [...words], by: [...by], rights, hinted: hinted.filter(i => i >= offset).map(i => i - offset), hintStep, hintWord, recordId };
  }
  form.onsubmit = e => {
    e.preventDefault();
    if (paused || dead || !synchronized || role() === 'watch') { return; }
    if (!dictionary) { status.textContent = copy[language].loading; focus(); return; }
    if (session && !host()) {
      const typed = normalizeInput(input.value, language);
      const check = judge(words, typed, language, dictionary);
      if ('hata' in check) { showError(check.hata, duzelt(typed, language)); focus(); return; }
      pendingSubmission = { word: check.kelime, length: total() };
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
    if (paused || dead || !dictionary || typeof raw !== 'string' || raw.length > 60 || score() >= MAX_WORDS) { return; }
    const typed = normalizeInput(raw, language);
    const result = judge(words, typed, language, dictionary);
    if ('hata' in result) {
      if (remote) { send({ type: 'ucuca-error', error: result.hata }); } else { showError(result.hata, duzelt(typed, language)); focus(); }
      return;
    }
    const index = total(), wasHinted = hintStep > 0;
    if (wasHinted) { hinted.push(index); }
    words.push(result.kelime);
    by.push(player);
    recorded = false;
    hintWord = null;
    hintStep = 0;
    if (!remote) { input.value = ''; required.className = 'ucuca-required t'; }
    clearStatus();
    renderHint();
    refresh();
    renderChain(true);
    celebrate(!remote);
    if (!remote) { focus(); }
    send({ type: 'ucuca-add', recordId, index, word: result.kelime, by: player, hinted: wasHinted, rights });
    if (score() >= MAX_WORDS) {
      finish();
      status.textContent = copy[language].full(MAX_WORDS);
      refresh();
      showResult(copy[language].capped);
    }
  }
  hintButton.onclick = () => {
    if (role() === 'watch' || !synchronized) { return; }
    if (session && !host()) { send({ type: 'ucuca-hint' }); return; }
    takeHint();
  };
  function takeHint() {
    if (paused || !dictionary || rights <= 0 || hintStep >= 3) { return; }
    if (!hintWord) { hintWord = ipucuSec(candidates.filter(w => w[0] === sonHarf(words.at(-1))), words, language); }
    if (!hintWord) { status.textContent = copy[language].noHint; return; }
    rights--;
    hintStep++;
    sfx.pop(hintStep * 2);
    renderHint();
    refresh();
    focus();
    sendMeta();
  }
  // One overlay at a time, made in the current language.
  function openScreen(kind) {
    screen?.el.remove();
    screenKind = kind;
    return makeOverlay(root, { lang: language });
  }
  function startNew() {
    screen?.hide();
    screenKind = null;
    reset();
    sendState();
    sfx.start();
  }
  function showResult(heading) {
    const t = copy[language], n = score(), best = storedBest();
    const used = IPUCU_HAKKI - rights;
    screen = openScreen('result');
    screen.result({
      title: heading, score: n, label: t.words, best, isBest: n > best,
      lines: [t.longest + ' ' + words.reduce((a, w) => (w.length > a.length ? w : a), ''), used ? t.hintsUsed(used) : null].filter(Boolean),
      onAgain: startNew, againLabel: t.next, onQuit: onQuit || null,
    });
  }
  next.onclick = () => {
    if (paused || !host()) { return; }
    sfx.click();
    if (score() < 1) { startNew(); return; }
    finish();
    showResult(copy[language].done);
  };
  retry.onclick = () => loadDictionary();

  // *-*-*-*-*-*-*-*-*-*-*-* room *-*-*-*-*-*-*-*-*-*-*-*
  function requestSync() {
    const now = Date.now();
    if (now - syncAt < 1000) { return; }
    syncAt = now;
    send({ type: 'ucuca-ready' });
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
    if (changed) { dictionary = null; bestCache = null; loadDictionary(); }
    refresh();
    renderChain(wasSynchronized && !resetChain && total() === before + 1);
    if (wasSynchronized && resetChain && !changed) { showToast(copy[language].fresh); }
    if (score() >= MAX_WORDS) { status.textContent = copy[language].full(MAX_WORDS); }
  }
  function receiveAdd(p) {
    const fits = synchronized && validRound(p.recordId) && p.recordId === remoteRoundId && p.index === total() && typeof p.word === 'string' && WORD.test(p.word)
      && (p.by === 0 || p.by === 1) && Number.isInteger(p.rights) && p.rights >= 0 && p.rights <= IPUCU_HAKKI && total() <= MAX_WORDS
      && p.word.charAt(0) === sonHarf(words.at(-1)) && !words.includes(p.word);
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
    refresh();
    renderChain(true);
    celebrate(p.by === me());
  }
  function receiveMeta(p) {
    const fits = synchronized && p.recordId === remoteRoundId && p.total === total() && Number.isInteger(p.rights) && p.rights >= 0 && p.rights <= IPUCU_HAKKI
      && Number.isInteger(p.hintStep) && p.hintStep >= 0 && p.hintStep <= 3 && (p.hintWord === null || (typeof p.hintWord === 'string' && WORD.test(p.hintWord)));
    if (!fits) { requestSync(); return; }
    const revealedMore = p.hintStep > hintStep;
    rights = p.rights;
    hintStep = p.hintStep;
    hintWord = p.hintWord;
    renderHint();
    refresh();
    if (revealedMore) { sfx.pop(hintStep * 2); }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* start *-*-*-*-*-*-*-*-*-*-*-*
  reset();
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
    bestCache = null;
    recordAnnounced = score() > storedBest();
    renderHint();
    refresh();
    renderChain();
  }
  loadDictionary();
  const unsubscribe = session?.onData(({ payload, player }) => {
    if (dead || !payload || typeof payload !== 'object') { return; }
    if (host()) {
      if (payload.type === 'ucuca-ready') { sendState(); }
      if (player === 1 && payload.type === 'ucuca-word') { submit(payload.word, { remote: true, player: 1 }); }
      if (player === 1 && payload.type === 'ucuca-hint') { takeHint(); }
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

  function pause() {
    if (dead) { return; }
    paused = true;
    refresh();
    status.textContent = copy[language].paused;
    if (!screen?.open) {
      screen = openScreen('pause');
      screen.pause({ onResume: resume, onQuit: onQuit || null });
    }
  }
  function resume() {
    if (dead) { return; }
    paused = false;
    if (screenKind === 'pause') { screen?.hide(); }
    refresh();
    if (status.textContent === copy[language].paused) { status.textContent = ''; }
    focus();
  }
  return {
    setLanguage, snapshot, finish, pause, resume,
    destroy() {
      if (dead) { return; }
      finish();
      dead = true;
      loadId++;
      viewport?.removeEventListener('resize', keepInputVisible);
      if (typeof unsubscribe === 'function') { unsubscribe(); }
      root.remove();
    },
  };
}
