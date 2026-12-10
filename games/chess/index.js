// chess: the board from the tea table. Play the bot (easy, normal, hard) or a
// friend in the room. Host-authoritative online: the guest sends a move, the
// host checks it with the rules engine and broadcasts the whole game (start
// FEN plus uci moves), which every receiver replays and verifies.
import { PAL, crisp, reducedMotion, rect, text, measure } from '../common/pixel.js';
import { sfx } from '../common/sfx.js';
import { overlay, theme, h } from '../common/screens.js';
import * as R from './rules.js';
import * as A from './art.js';
import { think, hint as hintFor } from './bot.js';

// *-*-*-*-*-*-*-*-*-*-*-* words *-*-*-*-*-*-*-*-*-*-*-*
const WORDS = {
  en: {
    title: 'chess', tagline: 'the board from the tea table. one quiet move at a time.',
    bot: 'with the bot', botDesc: 'rookie, easy, normal or hard', friend: 'with your friend', friendDesc: 'you play white, your friend black',
    level: 'bot', levels: { rookie: 'rookie', easy: 'easy', normal: 'normal', hard: 'hard' }, side: 'you play', sides: { w: 'white', b: 'black', r: 'random' },
    phrases: { rookie: 'plays almost at random, made for learning', easy: 'looks one move ahead and slips a lot', normal: 'plays with care, a fair match', hard: 'thinks deep, rarely gives anything away' },
    help: 'help', assists: { threats: 'threats', hint: 'hints', arrow: 'bot arrow' }, hintKey: 'hint', hinted: 'played with a hint',
    keys: 'click or drag a piece. arrows and enter work too. p to pause, u to undo, h for a hint',
    keysTouch: 'tap a piece, then tap where it goes. drag works too',
    vsHost: n => `you play black against ${n}`, startFriend: 'start', playHost: n => `play ${n}`,
    you: 'you', botName: 'bot', friendName: 'friend', white: 'white', black: 'black',
    yourMove: 'your move', theirMove: n => `${n} to move`, thinking: 'thinking…', check: 'check!', watching: 'watching',
    undo: 'undo', pause: 'pause', moves: 'moves', canvas: 'chess board', status: 'status',
    paused: 'paused', hostPaused: 'the game is paused.',
    win: 'checkmate, you win!', lose: 'checkmate', loseLabel: n => `${n} wins this one`, winLabel: 'the king is cornered',
    whiteWins: 'white wins', blackWins: 'black wins',
    draw: 'draw', reasons: { stalemate: 'stalemate: no legal move, no check', threefold: 'the same position three times', fifty: 'fifty moves with no capture or pawn move', material: 'not enough pieces left to mate', length: 'a very long game' },
    stalemate: 'stalemate', again: 'play again', rematch: 'rematch', accept: 'accept rematch', wantsRematch: n => `${n} wants a rematch`, waitRematch: n => `waiting for ${n}…`, nMoves: n => `${n} ${n === 1 ? 'move' : 'moves'}`, vs: l => `bot on ${l}`,
    promote: 'promote to', pieceNames: { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' }
  },
  tr: {
    title: 'satranç', tagline: 'çay masasındaki tahta. sakin sakin, hamle hamle.',
    bot: 'botla', botDesc: 'çaylak, kolay, normal ya da zor', friend: 'arkadaşınla', friendDesc: 'sen beyaz, arkadaşın siyah',
    level: 'bot', levels: { rookie: 'çaylak', easy: 'kolay', normal: 'normal', hard: 'zor' }, side: 'sen', sides: { w: 'beyaz', b: 'siyah', r: 'rastgele' },
    phrases: { rookie: 'neredeyse rastgele oynar, öğrenmek için', easy: 'bir hamle ileriyi görür, sık sık şaşırır', normal: 'dikkatli oynar, dengeli bir maç', hard: 'derin düşünür, kolay kolay açık vermez' },
    help: 'yardım', assists: { threats: 'tehdit', hint: 'ipuçları', arrow: 'bot oku' }, hintKey: 'ipucu', hinted: 'ipucuyla oynandı',
    keys: 'taşa tıkla ya da sürükle. oklar ve enter da olur. p ile mola, u ile geri al, h ile ipucu',
    keysTouch: 'taşa dokun, sonra gideceği kareye dokun. sürüklemek de olur',
    vsHost: n => `${n} ile siyahla oynarsın`, startFriend: 'başla', playHost: n => `${n} ile oyna`,
    you: 'sen', botName: 'bot', friendName: 'arkadaş', white: 'beyaz', black: 'siyah',
    yourMove: 'sıra sende', theirMove: n => `sıra ${n}`, thinking: 'düşünüyor…', check: 'şah!', watching: 'izliyorsun',
    undo: 'geri al', pause: 'mola', moves: 'hamleler', canvas: 'satranç tahtası', status: 'durum',
    paused: 'mola', hostPaused: 'oyun molada.',
    win: 'şah mat, kazandın!', lose: 'şah mat', loseLabel: n => `bu sefer ${n} kazandı`, winLabel: 'şah köşeye sıkıştı',
    whiteWins: 'beyaz kazandı', blackWins: 'siyah kazandı',
    draw: 'berabere', reasons: { stalemate: 'pat: şah yok ama oynanacak hamle de yok', threefold: 'aynı konum üç kez tekrarlandı', fifty: 'elli hamledir alış ya da piyon hamlesi yok', material: 'mat edecek taş kalmadı', length: 'çok uzun bir oyun' },
    stalemate: 'pat', again: 'tekrar', rematch: 'rövanş', accept: 'rövanşı kabul et', wantsRematch: n => `${n} rövanş istiyor`, waitRematch: n => `${n} bekleniyor…`, nMoves: n => `${n} hamle`, vs: l => `${l} bot`,
    promote: 'terfi', pieceNames: { q: 'vezir', r: 'kale', b: 'fil', n: 'at' }
  }
};

const CSS = `
.ch{position:absolute;inset:0;overflow:hidden;color:var(--cr0);background:${PAL.ro1};user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;line-height:1}
.ch-cv{position:absolute;left:0;top:0;display:block;image-rendering:pixelated;touch-action:none;outline:none}
.ch-pane{position:absolute;display:flex;gap:8px;min-width:0}
.ch-pane[hidden]{display:none}
.ch-side{flex-direction:column}
.ch-row{flex-direction:row;align-items:stretch}
.ch-row .ch-keys .px-btn{height:100%}
.ch-card{position:relative;display:flex;align-items:center;gap:10px;min-width:0;flex:1 1 auto;background:var(--ink1);color:var(--cr0);clip-path:var(--step);padding:8px 12px 9px 10px;min-height:46px;box-sizing:border-box;box-shadow:inset 0 calc(var(--u)*-2) 0 var(--ink0),inset 0 var(--u) 0 var(--ink2)}
.ch-side .ch-card{flex:0 0 auto}
.ch-card.turn{background:var(--ink2);box-shadow:inset 0 0 0 var(--u) var(--g3),inset 0 calc(var(--u)*-3) 0 var(--ink0)}
.ch-card.turn .ch-name{color:var(--g4)}
.ch-card .ch-king{flex:none;width:36px;height:45px;image-rendering:pixelated;display:block}
.ch-card.turn .ch-king{animation:px-bob 1.2s steps(2) infinite}
.ch-who{display:flex;flex-direction:column;gap:3px;min-width:0;flex:0 1 auto}
.ch-name{font-size:27px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch-sub{font-size:19px;color:var(--cr2);white-space:nowrap}
.ch-card.check .ch-sub{color:${PAL.co3}}
.ch-caps{display:flex;align-items:flex-end;justify-content:flex-end;gap:4px;flex:1 1 auto;min-width:0;padding-left:4px;overflow:hidden}
.ch-caps span{display:flex;align-items:flex-end;flex:none}
.ch-caps canvas{display:block;image-rendering:pixelated}
.ch-caps b{font-weight:400;font-size:17px;color:var(--cr2);margin-left:1px}
.ch-adv{font-size:22px;color:var(--g4);margin-left:4px;flex:none}
.ch-side .ch-card{flex-wrap:wrap;row-gap:6px}
.ch-side .ch-who{flex:1 1 auto}
.ch-side .ch-adv{order:2;margin-left:auto}
.ch-side .ch-caps{order:3;flex:1 0 100%;justify-content:flex-start;padding-left:46px}
.ch-caps:empty,.ch-caps[hidden],.ch-adv[hidden]{display:none}
.ch-moves{flex:1 1 auto;min-height:0;overflow:auto;background:rgba(23,19,31,.72);clip-path:var(--step);padding:10px 12px;font-size:22px;color:var(--cr1);display:grid;grid-template-columns:auto 1fr 1fr;column-gap:10px;row-gap:3px;align-content:start;scrollbar-width:thin}
.ch-moves i{font-style:normal;color:var(--cr2);opacity:.7}
.ch-moves span.last{color:var(--g4)}
.ch-status{flex:none;font-size:20px;text-align:center;color:var(--cr0);background:rgba(23,19,31,.72);clip-path:var(--step);padding:6px 8px 7px}
.ch-status.check{color:${PAL.co4}}
.ch-keys{display:flex;gap:6px;flex:none}
.ch-side .ch-keys .px-btn{flex:1}
.ch-keys .px-btn{min-height:48px;font-size:22px;gap:8px;padding-left:12px;padding-right:12px}
.ch-keys .px-btn canvas{display:block}
.ch-keys .px-btn[hidden]{display:none}
.ch-assist{display:flex;gap:6px;flex:none;align-items:stretch}
.ch-assist .px-btn{min-height:40px;font-size:18px;padding-left:8px;padding-right:8px;gap:6px;flex:1 1 auto}
.ch-tog{color:var(--cr2)!important;background:var(--ink1)!important;box-shadow:inset 0 0 0 var(--u) var(--ink0),inset 0 calc(var(--u)*-2) 0 var(--u) var(--ink0)!important}
.ch-tog::before{content:'';width:8px;height:8px;flex:none;background:var(--ink2);box-shadow:inset 0 0 0 2px var(--cr2)}
.ch-tog[aria-pressed="true"]{color:var(--ink1)!important;background:var(--g3)!important;transform:none;box-shadow:inset 0 0 0 var(--u) var(--ink1),inset 0 calc(var(--u)*-3) 0 var(--u) var(--g1)!important}
.ch-tog[aria-pressed="true"]::before{background:var(--ink1);box-shadow:none}
.ch-tog:focus-visible{outline:2px solid var(--go3);outline-offset:-4px}
.ch-moves .bulb{display:inline-block;width:14px;height:18px;margin-left:6px;vertical-align:-2px;image-rendering:pixelated}
.ch-phrase{font-size:17px;color:var(--cr2);margin:-2px 0 2px;min-height:1em}
.ch-opt .ch-assist .px-btn{flex:0 1 auto;min-height:38px;font-size:17px}
.ch-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.ch .px-overlay{background:rgba(23,19,31,.5);overflow:auto}
.ch-opts{display:grid;gap:8px;margin:4px 0 6px;justify-items:center}
.ch-opt{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px 10px;font-size:18px;color:var(--cr2)}
.ch-opt[hidden]{display:none}
.ch .px-art canvas.ch-portrait{width:120px;height:90px;image-rendering:pixelated}
.ch .px-art canvas.ch-portrait.big{width:160px;height:120px}
@media (max-width:640px){
  .ch-name{font-size:21px}.ch-sub{font-size:15px}
  .ch-card{padding:5px 8px 6px 6px;gap:6px;min-height:42px}
  .ch-card .ch-king{width:24px;height:30px}
  .ch-keys .px-btn{font-size:0;padding-left:8px;padding-right:8px;gap:0;min-width:46px;min-height:44px}
  .ch .px-art canvas.ch-portrait,.ch .px-art canvas.ch-portrait.big{width:80px;height:60px}
  .ch-opt{font-size:16px}
  .ch-opt>span:first-child{flex-basis:100%;text-align:center}
  .ch-opts .px-seg button{font-size:18px;padding-left:calc(var(--u)*3);padding-right:calc(var(--u)*3)}
  .ch-assist .px-btn{font-size:16px;min-height:38px;padding-left:6px;padding-right:6px}
  .ch-phrase{font-size:15px}
}
@media (prefers-reduced-motion:reduce){.ch-card.turn .ch-king{animation:none}}
`;

const LEVELS = ['rookie', 'easy', 'normal', 'hard'];
const ASSISTS = ['threats', 'hint', 'arrow'];
// Device-local choices: last level and colour, and assists per level
// (on by default for the two gentle levels).
const PREF_KEY = 'dewcade-chess-v1';
function loadPrefs() {
  const out = { level: 'rookie', color: 'w', assists: {} };
  for (const l of LEVELS) out.assists[l] = { threats: l === 'rookie' || l === 'easy', hint: l === 'rookie' || l === 'easy', arrow: l === 'rookie' || l === 'easy' };
  try {
    const v = JSON.parse(localStorage.getItem(PREF_KEY) || 'null');
    if (v && LEVELS.includes(v.level)) out.level = v.level;
    if (v && ['w', 'b', 'r'].includes(v.color)) out.color = v.color;
    for (const l of LEVELS) for (const a of ASSISTS) if (typeof v?.assists?.[l]?.[a] === 'boolean') out.assists[l][a] = v.assists[l][a];
  } catch {}
  return out;
}
const savePrefs = p => { try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch {} };
const PROMOS = ['q', 'r', 'b', 'n'];
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const F = A.FRAME;
const TRAY_W = 64, TRAY_GAP = 4, TRAY_H = 17, ROW_H = 18;   // art pixels
const kindOf = t => (t === R.PAWN ? 0 : t === R.KNIGHT || t === R.BISHOP ? 1 : 2);
const pieceKey = p => [(p & 8) ? 'b' : 'w', R.LETTERS[p & 7]];

// *-*-*-*-*-*-*-*-*-*-*-* network state *-*-*-*-*-*-*-*-*-*-*-*
// Strict check of a state from the host: shape, sizes, every move legal and
// the claimed FEN equal to the replayed one. Returns {state, game} or null.
export function cleanState(v, prev = null) {
  if (!v || typeof v !== 'object' || Array.isArray(v) || v.v !== 1) return null;
  if (!['title', 'play', 'over'].includes(v.phase) || !['bot', 'friend'].includes(v.mode)) return null;
  if (v.hostColor !== 'w' && v.hostColor !== 'b') return null;
  if (!LEVELS.includes(v.level)) return null;
  if (!Number.isSafeInteger(v.n) || v.n < 0) return null;
  if (typeof v.start !== 'string' || v.start.length > 100 || typeof v.fen !== 'string' || v.fen.length > 100) return null;
  if (!Array.isArray(v.moves) || v.moves.length > R.MAX_PLIES || !v.moves.every(m => typeof m === 'string' && R.UCI_RE.test(m))) return null;
  let g = null;
  // fast path: the new list extends the game we already verified
  if (prev && prev.start === v.start && prev.moves.length <= v.moves.length && prev.moves.every((m, i) => m === v.moves[i])) {
    g = R.cloneGame(prev);
    for (let i = prev.moves.length; g && i < v.moves.length; i++) if (!R.play(g, v.moves[i])) g = null;
  } else g = R.replay(v.start, v.moves);
  if (!g || R.toFEN(g.pos) !== v.fen) return null;
  const st = R.status(g);
  if ((v.phase === 'over') !== st.over && v.phase !== 'title') return null;
  return { state: { v: 1, phase: v.phase, mode: v.mode, hostColor: v.hostColor, level: v.level, n: v.n, start: g.start, moves: g.moves.slice(), fen: v.fen, paused: v.paused === true }, game: g };
}

// *-*-*-*-*-*-*-*-*-*-*-* mount *-*-*-*-*-*-*-*-*-*-*-*
export function mount(container, { lang = 'en', onResult = () => {}, session = null, initialState = null, onQuit = null, theme: th = null } = {}) {
  const L = WORDS[lang === 'tr' ? 'tr' : 'en'];
  const abort = new AbortController(), opt = { signal: abort.signal };
  const info = () => session?.info() || { role: null, me: 0, connected: false, names: [] };
  const role = () => info().role;
  const isGuest = () => role() === 'guest' || role() === 'watch';
  const watching = () => role() === 'watch';
  const online = () => !!info().connected;
  const typing = e => e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
  const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const still = reducedMotion();
  const quit = () => (onQuit ? onQuit() : document.getElementById?.('back-world')?.click?.());

  // *-*-*-*-*-*-*-*-*-*-*-* dom *-*-*-*-*-*-*-*-*-*-*-*
  const kingIcon = c => { const k = A.icon(A.piece(c, 'k'), 2, 'ch-king'); k.style.width = ''; k.style.height = ''; return k; };
  function card() {
    const king = h('span', {}), name = h('span', { class: 'ch-name' }), sub = h('span', { class: 'ch-sub' }), caps = h('span', { class: 'ch-caps', 'aria-hidden': 'true' }), adv = h('span', { class: 'ch-adv' });
    const el = h('div', { class: 'ch-card' }, king, h('div', { class: 'ch-who' }, name, sub), caps, adv);
    return { el, king, name, sub, caps, adv, color: '' };
  }
  const cards = { top: card(), bottom: card() };
  const moveList = h('div', { class: 'ch-moves', 'aria-label': L.moves });
  const statusEl = h('div', { class: 'ch-status', role: 'status', 'aria-live': 'polite' });
  const undoBtn = h('button', { class: 'px-btn small', type: 'button', id: 'chess-undo', 'aria-label': L.undo, title: L.undo }, A.icon(A.iconSprite('undo'), 2), h('span', {}, L.undo));
  const pauseBtn = h('button', { class: 'px-btn small', type: 'button', id: 'chess-pause', 'aria-label': L.pause, title: L.pause }, A.icon(A.iconSprite('pause'), 2), h('span', {}, L.pause));
  const hintBtn = h('button', { class: 'px-btn small', type: 'button', id: 'chess-hint', 'aria-label': L.hintKey, title: L.hintKey }, A.icon(A.iconSprite('bulb'), 2), h('span', {}, L.hintKey));
  const keysRow = h('div', { class: 'ch-keys' }, undoBtn, hintBtn, pauseBtn);
  // assist toggles: one pressed-state key per assist, bound to a getter and setter
  const togButton = (key, get, set) => {
    const b = h('button', { class: 'px-btn small ch-tog', type: 'button', 'aria-pressed': String(!!get()), 'data-a': key });
    b.textContent = L.assists[key];
    b.addEventListener('click', () => { set(!get()); b.setAttribute('aria-pressed', String(!!get())); sfx.tick(); });
    return b;
  };
  const togs = {};
  const assistBar = h('div', { class: 'ch-assist', role: 'group', 'aria-label': L.help });
  const cv = h('canvas', { class: 'ch-cv', width: 320, height: 200, tabindex: '0', role: 'img', 'aria-label': L.canvas });
  const side = h('div', { class: 'ch-pane ch-side' });
  const top = h('div', { class: 'ch-pane ch-row' });
  const bottom = h('div', { class: 'ch-pane ch-row' });
  const below = h('div', { class: 'ch-pane ch-side' });
  const helpPane = h('div', { class: 'ch-pane ch-row' });
  const sr = h('div', { class: 'ch-sr', 'aria-live': 'polite' });
  statusEl.className = 'ch-sr';
  const root = h('div', { class: 'ch' }, h('style', {}, CSS), cv, side, top, bottom, helpPane, below, sr, statusEl);
  theme(root, th || [PAL.wd0, PAL.wd2, PAL.wd4, PAL.go3, PAL.go4]);
  container.replaceChildren(root);
  const ctx = crisp(cv.getContext('2d'));
  const ov = overlay(root, { lang });

  // *-*-*-*-*-*-*-*-*-*-*-* state *-*-*-*-*-*-*-*-*-*-*-*
  // st is what the host broadcasts; game is the verified rules object for it.
  let st = { v: 1, phase: 'title', mode: 'bot', hostColor: 'w', level: 'normal', n: 0, start: R.START, moves: [], fen: R.START };
  let game = R.newGame();
  let human = 'w';            // bot games: the colour the human plays
  let paused = false, sysPaused = false, reported = false, overAt = 0, shown = '', dead = false;
  let sel = -1, legalFrom = [], hover = -1, cursor = -1, cursorOn = false, drag = null, picker = null;
  let anim = null, parts = [], checkAt = -1e9, lastMove = null, mateAt = 0;
  let botReq = 0, botBusy = false, botHeld = null, worker = null, workerOk = true;
  const prefs = loadPrefs();
  st.level = prefs.level;
  let assist = { threats: false, hint: false, arrow: false };
  let hintMove = null, hintReq = 0, hintBusy = false, pendingHint = null, hinted = new Set();
  for (const a of ASSISTS) {
    togs[a] = togButton(a, () => assist[a], v => {
      assist[a] = v;
      if (LEVELS.includes(st.level)) { prefs.assists[st.level][a] = v; savePrefs(prefs); }
      if (a === 'hint' && !v) { hintMove = null; hintReq++; hintBusy = false; }
      hudKey = '';
    });
    assistBar.append(togs[a]);
  }
  let raf = 0, clock = 0, lastSend = 0;

  const turn = () => (game.pos.side === R.WHITE ? 'w' : 'b');
  const mine = () => {
    if (watching()) return null;
    if (st.mode === 'bot') return isGuest() ? null : human;
    return role() === 'guest' ? (st.hostColor === 'w' ? 'b' : 'w') : st.hostColor;
  };
  const viewColor = () => mine() || (st.mode === 'bot' && isGuest() ? (st.hostColor) : 'w');
  const flip = () => viewColor() === 'b';
  const botColor = () => (human === 'w' ? 'b' : 'w');
  const vsBot = () => st.mode === 'bot';
  const showAssist = () => vsBot() && !isGuest();
  const myTurn = () => st.phase === 'play' && !paused && mine() === turn() && !(vsBot() && botBusy);
  const nameOf = c => {
    if (st.mode === 'bot') {
      if (isGuest()) return c === st.hostColor ? (info().names?.[0] || L.friendName) : L.botName;
      return c === human ? L.you : L.botName;
    }
    const hostName = info().names?.[0] || L.friendName, guestName = info().names?.[1] || L.friendName;
    const who = c === st.hostColor ? 0 : 1;
    if (!watching() && who === (role() === 'guest' ? 1 : 0)) return L.you;
    return String(who === 0 ? hostName : guestName).toLocaleLowerCase(lang === 'tr' ? 'tr' : 'en');
  };

  // *-*-*-*-*-*-*-*-*-*-*-* layout *-*-*-*-*-*-*-*-*-*-*-*
  let lay = { k: 1, S: 16, cw: 320, ch: 200, ox: 0, oy: 0, css: 1, land: true }, groundCv = null, boardCv = null, boardKey = '', tints = null;
  const tintSq = (kind, s) => { const [x, y] = sqXY(s); ctx.drawImage(tints[kind], x - lay.ox, y - lay.oy, lay.S, lay.S, x, y, lay.S, lay.S); };
  const PAD = 8, GAP = 8;
  function layout() {
    const r = root.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = window.devicePixelRatio || 1, W = r.width, H = r.height;
    const land = W >= H * 1.12 && W >= 560;
    const sideW = land ? Math.round(Math.max(200, Math.min(290, W * 0.26))) : 0;
    const topH = land ? 0 : (W <= 640 ? 54 : 68), botH = topH;
    const helpH = !land && showAssist() ? (W <= 640 ? 42 : 46) : 0;
    const availW = land ? W - sideW - GAP - PAD * 2 : W - PAD * 2;
    const availH = land ? H - PAD * 2 : H - topH - botH - GAP * 2 - PAD * 2;
    let best = null;
    for (let k = 16; k >= 1; k--) {
      const a = Math.floor(Math.min(availW, availH) * dpr / k);
      let S = Math.floor((a - 2 * F) / 8);
      if (S < 15) continue;
      S = Math.min(S, 18);
      const size = k * (8 * S + 2 * F);
      if (!best || size > best.size) best = { k, S, size };
    }
    let css;
    if (!best) {   // a very small box: keep the art size and shrink smoothly
      best = { k: 1, S: 15 };
      css = Math.min(availW, availH) / (8 * 15 + 2 * F);
    } else css = best.k / dpr;
    const { k, S } = best, NB = 8 * S + 2 * F, boardCss = NB * css;
    const cw = Math.ceil(W / css), ch = Math.ceil(H / css);
    // Captured pieces lie on the rug beside the board: a column left of the
    // board on wide screens, a strip above and below it on tall ones. They
    // only use free rug; when there is none they fall back to the cards.
    let bx, by, movesH = 0, tray = null, trayW = 0, stripC = 0;
    if (land) {
      const gw = boardCss + GAP + sideW, free = W - gw - PAD * 2;
      trayW = Math.min(TRAY_W, Math.floor(free / css) - TRAY_GAP);
      if (trayW >= 40) {
        tray = 'side';
        const tc = (trayW + TRAY_GAP) * css;
        bx = Math.max(PAD, (W - gw - tc) / 2) + tc;
      } else { trayW = 0; bx = Math.max(PAD, (W - gw) / 2); }
      by = (H - boardCss) / 2;
    } else {
      // a tall phone has room under the board: the move list lives there
      let base = topH + GAP + boardCss + GAP + botH + (helpH ? GAP + helpH : 0);
      if (H - PAD * 2 - base >= 2 * TRAY_H * css) { tray = 'strip'; stripC = TRAY_H * css; base += 2 * stripC; }
      movesH = Math.min(170, H - PAD * 2 - base - GAP);
      if (movesH < 84) movesH = 0;
      const gh = base + (movesH ? GAP + movesH : 0);
      bx = (W - boardCss) / 2; by = Math.max(PAD, (H - gh) / 2) + topH + GAP + stripC;
    }
    const ox = Math.round(bx / css), oy = Math.round(by / css);
    lay = { k, S, cw, ch, ox, oy, css, land, NB, tray, trayW };
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    cv.style.width = cw * css + 'px'; cv.style.height = ch * css + 'px';
    crisp(ctx);
    const bxc = ox * css, byc = oy * css;
    side.hidden = !land; top.hidden = land; bottom.hidden = land; below.hidden = land || !movesH; helpPane.hidden = land || !helpH;
    if (land) {
      Object.assign(side.style, { left: bxc + boardCss + GAP + 'px', top: byc + 'px', width: sideW + 'px', height: boardCss + 'px' });
      if (hintBtn.parentNode !== keysRow) keysRow.insertBefore(hintBtn, pauseBtn);
      if (side.firstChild !== cards.top.el || side.childNodes.length !== 5) side.replaceChildren(cards.top.el, moveList, assistBar, cards.bottom.el, keysRow);
    } else {
      if (hintBtn.parentNode !== assistBar) assistBar.prepend(hintBtn);
      const under = byc + boardCss + stripC;
      if (helpH) {
        Object.assign(helpPane.style, { left: bxc + 'px', top: under + GAP + botH + GAP + 'px', width: boardCss + 'px', height: helpH + 'px' });
        if (helpPane.firstChild !== assistBar) helpPane.replaceChildren(assistBar);
      }
      Object.assign(top.style, { left: bxc + 'px', top: byc - stripC - GAP - topH + 'px', width: boardCss + 'px', height: topH + 'px' });
      Object.assign(bottom.style, { left: bxc + 'px', top: under + GAP + 'px', width: boardCss + 'px', height: botH + 'px' });
      if (top.firstChild !== cards.top.el) top.replaceChildren(cards.top.el);
      if (bottom.firstChild !== cards.bottom.el) bottom.replaceChildren(cards.bottom.el, keysRow);
      if (movesH) {
        Object.assign(below.style, { left: bxc + 'px', top: under + GAP + botH + GAP + (helpH ? helpH + GAP : 0) + 'px', width: boardCss + 'px', height: movesH + 'px' });
        if (below.firstChild !== moveList) below.replaceChildren(moveList);
      } else if (moveList.parentNode === below) below.replaceChildren();
    }
    groundCv = null; boardKey = '';
    hudKey = '';
  }
  function ensureArt() {
    if (!groundCv || groundCv.width !== lay.cw || groundCv.height !== lay.ch) groundCv = A.ground(lay.cw, lay.ch, 5);
    const key = lay.S + (flip() ? 'f' : 'n');
    if (key !== boardKey) {
      const b = A.board(lay.S, flip());
      tints = A.boardTints(b);
      const withCoords = document.createElement('canvas'); withCoords.width = b.width; withCoords.height = b.height;
      const x = withCoords.getContext('2d'); x.drawImage(b, 0, 0); A.coords(x, F, F, lay.S, flip());
      boardCv = withCoords; boardKey = key;
    }
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => layout()) : null;
  ro?.observe(root);
  window.addEventListener('resize', layout, opt);

  // board square <-> art pixels
  const sqXY = s => { const f = R.fileOf(s), r = R.rankOf(s), vx = flip() ? 7 - f : f, vy = flip() ? r : 7 - r; return [lay.ox + F + vx * lay.S, lay.oy + F + vy * lay.S]; };
  function sqAt(ax, ay) {
    const vx = Math.floor((ax - lay.ox - F) / lay.S), vy = Math.floor((ay - lay.oy - F) / lay.S);
    if (vx < 0 || vx > 7 || vy < 0 || vy > 7) return -1;
    return R.sq(flip() ? 7 - vx : vx, flip() ? vy : 7 - vy);
  }
  const toArt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * lay.cw, (e.clientY - r.top) / r.height * lay.ch]; };

  // *-*-*-*-*-*-*-*-*-*-*-* worker bot *-*-*-*-*-*-*-*-*-*-*-*
  function ensureWorker() {
    if (worker || !workerOk || typeof Worker !== 'function') return worker;
    try {
      worker = new Worker(new URL('./bot.js', import.meta.url), { type: 'module' });
      worker.onmessage = e => (e.data?.kind === 'hint' ? hintReply(e.data) : botReply(e.data));
      worker.onerror = () => {
        workerOk = false; worker?.terminate(); worker = null;
        if (botBusy) { const id = botReq; botBusy = false; askBot(id); }
        if (hintBusy) { hintBusy = false; pendingHint = null; askHint(); }
      };
    } catch { workerOk = false; worker = null; }
    return worker;
  }
  function askBot(reuse) {
    if (!vsBot() || isGuest() || st.phase !== 'play' || turn() !== botColor() || botBusy) return;
    const id = reuse || ++botReq;
    botBusy = true;
    const ask = { id, start: game.start, moves: game.moves.slice(), level: st.level, at: performance.now() };
    pendingAsk = ask;
    const w = ensureWorker();
    if (w) w.postMessage({ id, start: ask.start, moves: ask.moves, level: ask.level });
    else setTimeout(() => { if (dead || ask.id !== botReq) return; botReply({ id, ...think({ start: ask.start, moves: ask.moves }, { level: ask.level }) }); }, 60);
  }
  let pendingAsk = null;
  function botReply(res) {
    if (dead || !res || res.id !== botReq || !pendingAsk || pendingAsk.id !== res.id) return;
    if (res.error || !res.uci) { botBusy = false; return; }
    lastBotMs = res.ms;
    // keep a short thinking beat so the reply never feels instant
    const wait = Math.max(0, 420 - (performance.now() - pendingAsk.at));
    const go = () => {
      if (dead || res.id !== botReq || pendingAsk?.id !== res.id) return;
      if (paused || anim) { botHeld = go; return; }
      botHeld = null; botBusy = false; pendingAsk = null;
      applyMove(res.uci, { by: 'bot' });
    };
    setTimeout(go, wait);
  }
  let lastBotMs = 0;
  // Hint: one good move for you, worked out in the worker at normal strength.
  function askHint() {
    if (!showAssist() || !assist.hint || !myTurn() || hintBusy || picker) return;
    const id = ++hintReq, ply = game.moves.length, ask = { start: game.start, moves: game.moves.slice() };
    hintBusy = true; hudKey = '';
    pendingHint = {
      id, done: res => {
        hintBusy = false; hudKey = '';
        if (dead || id !== hintReq || game.moves.length !== ply || !res?.uci) return;
        hintMove = { from: R.sqParse(res.uci.slice(0, 2)), to: R.sqParse(res.uci.slice(2, 4)), ply, at: clock };
        sr.textContent = L.hintKey + ': ' + res.uci.slice(0, 2) + ' ' + res.uci.slice(2, 4);
        sfx.good(7);
      }
    };
    const w = ensureWorker();
    if (w) w.postMessage({ id, kind: 'hint', start: ask.start, moves: ask.moves });
    else setTimeout(() => hintReply({ id, kind: 'hint', ...hintFor(ask) }), 30);
  }
  function hintReply(res) {
    if (!pendingHint || !res || res.id !== pendingHint.id) return;
    const done = pendingHint.done; pendingHint = null; done(res);
  }
  const dropHint = () => { hintMove = null; hintReq++; hintBusy = false; pendingHint = null; };
  function cancelBot() { botReq++; botBusy = false; botHeld = null; pendingAsk = null; }

  // *-*-*-*-*-*-*-*-*-*-*-* moves *-*-*-*-*-*-*-*-*-*-*-*
  function legalTargets(from) {
    if (from < 0) return [];
    return R.legalMoves(game.pos).filter(m => R.mFrom(m) === from);
  }
  function select(s) {
    sel = s; legalFrom = s >= 0 ? legalTargets(s) : [];
    if (s >= 0) sfx.tick(4);
  }
  // Try to move the selected piece to `to`. Opens the promotion picker when needed.
  function tryMove(from, to, { dropped = false } = {}) {
    const ms = legalTargets(from).filter(m => R.mTo(m) === to);
    if (!ms.length) return false;
    if (ms.length > 1 && R.mPromo(ms[0])) {
      picker = { from, to, hover: 0, dropped };
      sfx.tick(7);
      return true;
    }
    commitHuman(R.uciOf(ms[0]), dropped);
    return true;
  }
  function commitHuman(uci, dropped) {
    sel = -1; legalFrom = []; picker = null;
    if (hintMove && hintMove.ply === game.moves.length) hinted.add(game.moves.length);
    if (role() === 'guest' && st.mode === 'friend') {
      // optimistic: show it now, the host's state confirms or corrects it
      applyMove(uci, { by: 'me', dropped, local: true });
      session?.send({ kind: 'move', from: uci.slice(0, 2), to: uci.slice(2, 4), promo: uci[4] || null });
      return;
    }
    applyMove(uci, { by: 'me', dropped });
  }
  // Apply a uci move to the game with animation, sound and effects.
  function applyMove(uci, { by = 'me', dropped = false, local = false } = {}) {
    const before = R.clonePos(game.pos);
    const mv = R.play(game, uci);
    if (!mv) return null;
    dropHint();
    if (!isGuest() || local) { st.moves = game.moves.slice(); st.fen = R.toFEN(game.pos); }
    animate(mv, before, dropped);
    lastMove = { from: mv.from, to: mv.to };
    const status = R.status(game);
    if (status.check) checkAt = clock;
    sr.textContent = `${mv.san}${status.check && !status.over ? ', ' + L.check : ''}`;
    if (!isGuest()) {
      if (status.over) finish(status); else st.n++;
      broadcast();
      if (vsBot() && !status.over && turn() === botColor()) askBot();
    }
    void by;
    hudKey = '';
    return mv;
  }
  function finish(status) {
    st.phase = 'over'; st.n++;
    overAt = clock;
    report(status);
  }
  function report(status) {
    if (reported || isGuest()) return;
    reported = true;
    const me = st.mode === 'bot' ? human : st.hostColor;
    const result = status.winner ? (status.winner === me ? 'win' : 'loss') : 'draw';
    const players = online() && st.mode === 'friend' ? (info().names || []).slice(0, 2) : ['you', 'bot'];
    onResult({ game: 'chess', mode: st.mode, difficulty: st.mode === 'bot' ? st.level : 'normal', score: result === 'win' ? 1 : result === 'draw' ? 0.5 : 0, result, players });
  }

  // *-*-*-*-*-*-*-*-*-*-*-* animation and effects *-*-*-*-*-*-*-*-*-*-*-*
  function animate(mv, before, dropped) {
    const slides = [];
    const p = before.b[mv.from];
    slides.push({ p, from: mv.from, to: mv.to, knight: (p & 7) === R.KNIGHT });
    if (mv.flags & R.F_CASTLE) {
      const r = R.rankOf(mv.to), kingSide = R.fileOf(mv.to) === 6;
      slides.push({ p: R.ROOK | (p & 8), from: R.sq(kingSide ? 7 : 0, r), to: R.sq(kingSide ? 5 : 3, r) });
    }
    const dur = still ? 0 : dropped ? 70 : 210;
    anim = { slides, t0: clock, dur, cap: mv.captured ? { p: mv.captured, sq: mv.capSq } : null, mv, landed: false, ply: game.moves.length - 1 };
    if (still) settle();
  }
  // the slide has landed: sounds, the capture pop, promotion sparkle
  function settle() {
    if (!anim || anim.landed) return;
    anim.landed = true;
    const { mv } = anim;
    const [tx, ty] = sqXY(mv.to), S = lay.S;
    if (anim.cap) {
      pop(anim.cap.p, anim.cap.sq);
      // the taken piece lifts off and is set down in its taker's tray
      if (lay.tray && !still) { const [cx, cy] = sqXY(anim.cap.sq); flights.push({ ply: anim.ply, p: anim.cap.p, x: cx, y: cy, t0: clock + 90, dur: 340 }); }
    }
    else sfx.place((mv.piece & 8) ? -3 : 0);
    if (mv.flags & R.F_CASTLE) setTimeout(() => !dead && sfx.place(5), 90);
    if (mv.promo) { burst(tx + S / 2, ty + S / 2, ['go4', 'go3', 'cr0', 'wh'], 16, 1.2); sfx.good(4); }
    const status = R.status(game);
    if (status.over) {
      const winner = status.winner;
      setTimeout(() => {
        if (dead) return;
        if (!winner) sfx.good(-7);
        else if (mine() ? winner === mine() : true) sfx.win(); else sfx.lose();
      }, 320);
      if (status.reason === 'checkmate') {
        mateAt = clock;
        const k = game.pos.king[game.pos.side >> 3], [kx, ky] = sqXY(k);
        burst(kx + S / 2, ky + S / 2, ['co3', 'co2', 'go4', 'cr0'], 18, 1.4);
      }
    } else if (status.check) sfx.good(-3);
  }
  function pop(p, s) {
    const [x, y] = sqXY(s), S = lay.S, [c] = pieceKey(p);
    const colors = c === 'w' ? ['cr0', 'cr1', 'cr2', 'wd4'] : ['ink2', 'pu2', 'pu3', 'ink1'];
    burst(x + S / 2, y + S / 2, colors, 14, 1.1);
    burst(x + S / 2, y + S / 2, ['go4', 'wh'], 5, 0.7);
    sfx.hit((p & 8) ? -2 : 3);
  }
  function burst(x, y, colors, n, speed = 1) {
    if (still) n = Math.ceil(n / 3);
    for (let i = 0; i < n && parts.length < 240; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.7, v = (0.5 + Math.random() * 0.9) * speed;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.9 * speed, born: clock, life: 420 + Math.random() * 260, c: colors[i % colors.length], size: Math.random() < 0.35 ? 2 : 1 });
    }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* network *-*-*-*-*-*-*-*-*-*-*-*
  function broadcast() {
    if (isGuest() || !session) return;
    st.fen = R.toFEN(game.pos);
    st.moves = game.moves.slice();
    st.start = game.start;
    st.paused = paused;
    session.send({ kind: 'state', state: { ...st } });
    lastSend = clock;
  }
  const off = session?.onData?.(({ payload, player } = {}) => {
    if (!payload || typeof payload !== 'object') return;
    if (!isGuest()) {
      if (payload.kind === 'ready') { broadcast(); if (st.phase === 'over' && st.mode === 'friend') session.send({ kind: 'rematch', want: [...rematch] }); return; }
      // A seated guest is an equal player: it can start a friend game or answer a rematch.
      if (player === 1 && online() && (payload.kind === 'start-ask' || payload.kind === 'rematch-ask')) {
        const now = performance.now(); if (now - (askAt[payload.kind] ?? -1e9) < 150) return; askAt[payload.kind] = now;
        if (payload.kind === 'start-ask' && (st.phase === 'title' || (st.phase === 'over' && st.mode === 'bot'))) begin({ mode: 'friend', level: st.level, color: 'w' });
        else if (payload.kind === 'rematch-ask' && st.phase === 'over' && st.mode === 'friend') wantRematch(1);
        return;
      }
      if (payload.kind === 'move' && player === 1 && st.mode === 'friend' && st.phase === 'play') {
        const guestColor = st.hostColor === 'w' ? 'b' : 'w';
        const { from, to, promo } = payload;
        const ok = typeof from === 'string' && typeof to === 'string' && (promo == null || PROMOS.includes(promo)) && turn() === guestColor;
        const uci = ok ? from + to + (promo || '') : '';
        if (!ok || !R.UCI_RE.test(uci) || !R.findMove(game.pos, from, to, promo)) { broadcast(); return; }
        applyMove(uci, { by: 'them' });
      }
      return;
    }
    if (payload.kind === 'state') {
      const clean = cleanState(payload.state, game);
      if (clean) receive(clean);
    }
    if (payload.kind === 'rematch' && player === 0 && Array.isArray(payload.want) && payload.want.length === 2 && payload.want.every(v => typeof v === 'boolean') && st.phase === 'over' && st.mode === 'friend') {
      rematch = [...payload.want];
      if (shown === 'result') showResult();
    }
  });
  // Rematch in a friend game: each player offers; when both have, the host deals a new board.
  let rematch = [false, false];
  const askAt = {};
  function wantRematch(i) {
    if (st.phase !== 'over' || st.mode !== 'friend' || rematch[i]) return;
    rematch[i] = true;
    if (rematch[0] && rematch[1]) { begin({ mode: 'friend', level: st.level, color: 'w' }); return; }
    session?.send({ kind: 'rematch', want: [...rematch] });
    if (shown === 'result') showResult();
  }
  // Guest/watcher: adopt a verified host state, animating a single new move.
  function receive({ state, game: g }) {
    const prevMoves = game.moves, wasPhase = st.phase;
    const oneMore = state.start === game.start && g.moves.length === prevMoves.length + 1 && prevMoves.every((m, i) => m === g.moves[i]);
    const same = state.start === game.start && g.moves.length === prevMoves.length && prevMoves.every((m, i) => m === g.moves[i]);
    st = state;
    if (st.phase !== 'over') rematch = [false, false];
    if (oneMore) {
      applyMove(g.moves[g.moves.length - 1], { by: 'them' });
    } else if (!same) {
      game = g; anim = null; sel = -1; legalFrom = []; picker = null; drag = null; flights = [];
      lastMove = g.moves.length ? (() => { const u = g.moves[g.moves.length - 1]; return { from: R.sqParse(u.slice(0, 2)), to: R.sqParse(u.slice(2, 4)) }; })() : null;
      boardKey = '';
      mateAt = R.status(g).reason === 'checkmate' ? clock - 400 : 0;
    }
    if (st.phase === 'over' && wasPhase !== 'over') overAt = clock;
    if (st.phase !== 'over') overAt = 0;
    hudKey = '';
    syncOverlay();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* flow *-*-*-*-*-*-*-*-*-*-*-*
  function begin({ mode = 'bot', level = st.level, color = 'w' } = {}) {
    if (isGuest()) return;
    cancelBot();
    const c = mode === 'friend' ? 'w' : color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    rematch = [false, false];
    game = R.newGame();
    st = { v: 1, phase: 'play', mode, hostColor: c, level, n: st.n + 1, start: game.start, moves: [], fen: game.start };
    human = c; paused = false; reported = false; overAt = 0; mateAt = 0;
    assist = mode === 'bot' && LEVELS.includes(level) ? { ...prefs.assists[level] } : { threats: false, hint: false, arrow: false };
    hinted = new Set(); dropHint();
    sel = -1; legalFrom = []; picker = null; drag = null; anim = null; parts = []; lastMove = null; checkAt = -1e9; flights = [];
    cursor = R.sq(4, c === 'w' ? 1 : 6);
    boardKey = ''; hudKey = '';
    layout();
    broadcast();
    syncOverlay();
    cv.focus?.({ preventScroll: true });
    if (mode === 'bot' && c === 'b') askBot();
  }
  function setPaused(p) {
    if (isGuest() || !vsBot() || st.phase !== 'play' || paused === p) return;
    paused = p; sysPaused = false; drag = null;
    if (!p && botHeld) { const go = botHeld; botHeld = null; setTimeout(go, 120); }
    hudKey = '';
    syncOverlay();
    if (!p) cv.focus?.({ preventScroll: true });
  }
  function undo() {
    if (!vsBot() || isGuest() || st.phase !== 'play' || paused) return;
    // the bot is thinking: take back your move; your turn: take back the pair
    const plies = botBusy || turn() === botColor() ? 1 : 2;
    if (game.moves.length - plies < (human === 'b' ? 1 : 0)) return;
    cancelBot();
    R.undo(game, plies);
    st.moves = game.moves.slice(); st.n++;
    dropHint();
    for (const i of [...hinted]) if (i >= game.moves.length) hinted.delete(i);
    flights = flights.filter(f => f.ply < game.caps.length);
    anim = null; sel = -1; legalFrom = []; picker = null; drag = null;
    const u = game.moves[game.moves.length - 1];
    lastMove = u ? { from: R.sqParse(u.slice(0, 2)), to: R.sqParse(u.slice(2, 4)) } : null;
    checkAt = R.inCheck(game.pos) ? clock : -1e9;
    sfx.back();
    hudKey = '';
    broadcast();
    if (turn() === botColor()) askBot();
  }
  undoBtn.addEventListener('click', () => { undo(); cv.focus?.({ preventScroll: true }); }, opt);
  hintBtn.addEventListener('click', () => { askHint(); cv.focus?.({ preventScroll: true }); }, opt);
  pauseBtn.addEventListener('click', () => setPaused(!paused), opt);

  // *-*-*-*-*-*-*-*-*-*-*-* overlays *-*-*-*-*-*-*-*-*-*-*-*
  const portraitEl = (kind, color, big = false) => { const p = A.portrait(kind, color), c = document.createElement('canvas'); c.width = p.width; c.height = p.height; c.className = 'ch-portrait' + (big ? ' big' : ''); c.getContext('2d')?.drawImage?.(p, 0, 0); return c; };
  function seg(label, values, current, onPick) {
    const wrap = h('div', { class: 'px-seg', role: 'radiogroup', 'aria-label': label });
    const render = v => wrap.replaceChildren(...values.map(([val, txt]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(val === v), 'data-v': val, onclick: () => { sfx.tick(); render(val); onPick(val); } }, txt)));
    render(current);
    return wrap;
  }
  let pick = { mode: 'bot', level: prefs.level, color: prefs.color }, titleWatch = null, pickedMode = false;
  function showTitle() {
    titleWatch?.abort();
    titleWatch = new AbortController();
    const conn = online(), guest = isGuest();
    const modes = [{ id: 'bot', label: L.bot, desc: L.botDesc, icon: '★' }];
    if (conn) modes.push({ id: 'friend', label: L.friend, desc: L.friendDesc, icon: '♥' });
    // with a friend in the room a friend game is the first choice
    if (conn && !pickedMode) pick.mode = 'friend';
    if (!modes.some(m => m.id === pick.mode)) pick.mode = 'bot';
    ov.title({
      title: L.title, tagline: L.tagline, modes: guest ? [] : modes, selected: pick.mode,
      onStart: id => (isGuest() ? askStart() : begin({ mode: id || 'bot', level: pick.level, color: pick.color })),
      keys: coarse() ? L.keysTouch : L.keys,
      art: [portraitEl('win', 'w'), portraitEl('win', 'b')]
    });
    const panel = ov.el.querySelector('.px-panel');
    const startBtn = ov.el.querySelector('.px-actions .px-btn');
    if (startBtn) startBtn.id = 'chess-start';
    if (guest) {
      const hostName = String(info().names?.[0] || L.friendName).toLocaleLowerCase(lang === 'tr' ? 'tr' : 'en');
      const p = panel?.querySelector('p');
      if (watching()) {
        if (startBtn) { startBtn.disabled = true; startBtn.textContent = L.watching; }
        return;
      }
      if (p) p.textContent = L.vsHost(hostName);
      if (startBtn) startBtn.textContent = L.startFriend;
      return;
    }
    // level, a one-phrase description of it, colour, and the assists for that level
    const phrase = h('p', { class: 'ch-phrase', id: 'chess-phrase', 'aria-live': 'polite' }, L.phrases[pick.level]);
    const titleAssist = h('div', { class: 'ch-assist', role: 'group', 'aria-label': L.help });
    const renderHelp = () => titleAssist.replaceChildren(...ASSISTS.map(a => togButton(a, () => prefs.assists[pick.level][a], v => { prefs.assists[pick.level][a] = v; savePrefs(prefs); })));
    renderHelp();
    const levelRow = h('div', { class: 'ch-opt' }, h('span', {}, L.level), seg(L.level, LEVELS.map(l => [l, L.levels[l]]), pick.level, v => { pick.level = v; prefs.level = v; savePrefs(prefs); phrase.textContent = L.phrases[v]; renderHelp(); }));
    const colorRow = h('div', { class: 'ch-opt' }, h('span', {}, L.side), seg(L.side, ['w', 'b', 'r'].map(c => [c, L.sides[c]]), pick.color, v => { pick.color = v; prefs.color = v; savePrefs(prefs); }));
    const helpRow = h('div', { class: 'ch-opt' }, h('span', {}, L.help), titleAssist);
    levelRow.id = 'chess-level'; colorRow.id = 'chess-color'; helpRow.id = 'chess-help';
    const opts = h('div', { class: 'ch-opts' }, levelRow, phrase, colorRow, helpRow);
    const actions = panel?.querySelector('.px-actions');
    actions?.parentNode?.insertBefore(opts, actions);
    const sync = () => { levelRow.hidden = phrase.hidden = helpRow.hidden = colorRow.hidden = pick.mode !== 'bot'; };
    sync();
    ov.el.addEventListener('click', () => {
      const list = [...ov.el.querySelectorAll('.px-modes [role="radio"]')];
      const i = list.findIndex(b => b.getAttribute('aria-checked') === 'true');
      if (i >= 0 && modes[i]) { if (pick.mode !== modes[i].id) pickedMode = true; pick.mode = modes[i].id; sync(); }
    }, { signal: titleWatch.signal });
  }
  function askStart() {
    if (role() !== 'guest') return;
    if (!online()) return;
    session?.send({ kind: 'start-ask', mode: 'friend' });
  }
  function showPause() {
    ov.pause({ art: [portraitEl('draw')], note: coarse() ? null : (lang === 'tr' ? 'dönmek için p ya da esc' : 'p or esc to come back'), onResume: () => setPaused(false), onRestart: () => begin({ mode: 'bot', level: st.level, color: human }), onQuit: quit });
  }
  function showResult() {
    const status = R.status(game), me = mine();
    const lines = [L.nMoves(Math.ceil(game.moves.length / 2))];
    if (st.mode === 'bot') lines.push(L.vs(L.levels[st.level]));
    const score = status.winner === 'w' ? '1-0' : status.winner === 'b' ? '0-1' : '½-½';
    let title, label, art;
    if (status.winner) {
      art = [portraitEl('win', status.winner, true)];
      if (me) {
        const won = status.winner === me;
        title = won ? L.win : L.lose;
        label = won ? L.winLabel : L.loseLabel(nameOf(status.winner));
      } else { title = L.lose; label = status.winner === 'w' ? L.whiteWins : L.blackWins; }
    } else {
      art = [portraitEl('draw', 'w', true)];
      title = status.reason === 'stalemate' ? L.stalemate : L.draw;
      label = L.reasons[status.reason] || '';
    }
    // a friend game ends in a rematch offer either player can make; a bot game restarts at once
    const seat = role() === 'guest' ? 1 : 0, other = nameOf(mine() === 'w' ? 'b' : 'w');
    const friendGame = st.mode === 'friend' && !watching() && online();
    let again = null, againLabel = L.again;
    if (friendGame) {
      if (rematch[1 - seat]) { lines.push(L.wantsRematch(other)); againLabel = L.accept; }
      else if (rematch[seat]) { lines.push(L.waitRematch(other)); }
      if (!rematch[seat]) { again = () => (seat ? (sfx.tick(), session?.send({ kind: 'rematch-ask' })) : wantRematch(0)); againLabel = rematch[1 - seat] ? L.accept : L.rematch; }
    } else if (!isGuest()) again = () => begin({ mode: st.mode, level: st.level, color: st.mode === 'bot' ? human : st.hostColor });
    else if (role() === 'guest' && online()) { again = askStart; againLabel = L.playHost(nameOf(st.hostColor)); }
    ov.result({ art, title, score, label, lines, onAgain: again, onQuit: quit, againLabel });
    const b = ov.el.querySelector('.px-actions .primary');
    if (b) b.id = 'chess-again';
  }
  function syncOverlay() {
    let want = 'none';
    if (st.phase === 'title') want = 'title' + (isGuest() ? 'g' : '') + (online() ? 'o' : '');
    else if (st.phase === 'over') want = overAt && clock - overAt > 1500 ? 'result' : 'none';
    else if (paused) want = 'pause';
    else if (isGuest() && st.paused) want = 'hostpause';
    if (want === shown) return;
    shown = want;
    if (want === 'none') ov.hide();
    else if (want.startsWith('title')) showTitle();
    else if (want === 'pause') showPause();
    else if (want === 'hostpause') ov.message(L.paused, L.hostPaused, [], [portraitEl('draw')]);
    else showResult();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* input *-*-*-*-*-*-*-*-*-*-*-*
  function pickerRect() {
    if (!picker) return null;
    const [x, y] = sqXY(picker.to), S = lay.S;
    const down = y < lay.oy + F + 4 * S;   // promotion on the far rank: list grows toward us
    return { x, y: down ? y : y - 3 * S, S, down };
  }
  function pickerHit(ax, ay) {
    const r = pickerRect();
    if (!r || ax < r.x || ax >= r.x + r.S || ay < r.y || ay >= r.y + 4 * r.S) return -1;
    const i = Math.floor((ay - r.y) / r.S);
    return r.down ? i : 3 - i;
  }
  function choosePromo(i) {
    if (!picker || i < 0 || i > 3) return;
    const uci = R.sqName(picker.from) + R.sqName(picker.to) + PROMOS[i];
    const dropped = picker.dropped;
    picker = null;
    commitHuman(uci, dropped);
  }
  cv.addEventListener('pointerdown', e => {
    if (dead || ov.open) return;
    cv.focus?.({ preventScroll: true });
    cursorOn = false;
    const [ax, ay] = toArt(e);
    if (picker) {
      const i = pickerHit(ax, ay);
      if (i >= 0) choosePromo(i); else { picker = null; sel = -1; legalFrom = []; sfx.back(); }
      return;
    }
    const s = sqAt(ax, ay);
    if (s < 0 || !myTurn()) { if (s >= 0 && !myTurn()) sel = -1; return; }
    const p = game.pos.b[s], own = p && ((p & 8) ? 'b' : 'w') === mine();
    if (sel >= 0 && s !== sel && legalFrom.some(m => R.mTo(m) === s)) { tryMove(sel, s); return; }
    if (own) {
      const again = sel === s;
      select(s);
      drag = { s, x: ax, y: ay, sx: e.clientX, sy: e.clientY, on: false, again, id: e.pointerId };
      cv.setPointerCapture?.(e.pointerId);
      return;
    }
    if (sel >= 0) { sel = -1; legalFrom = []; }
  }, opt);
  cv.addEventListener('pointermove', e => {
    const [ax, ay] = toArt(e);
    if (picker) { const i = pickerHit(ax, ay); if (i >= 0) picker.hover = i; return; }
    if (drag && drag.id === e.pointerId) {
      if (!drag.on && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) drag.on = true;
      drag.x = ax; drag.y = ay;
      return;
    }
    if (e.pointerType === 'mouse') hover = sqAt(ax, ay);
  }, opt);
  const endDrag = (e, cancel) => {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag; drag = null;
    if (cancel) return;
    const [ax, ay] = toArt(e), s = sqAt(ax, ay);
    if (d.on) {
      if (s >= 0 && s !== d.s && tryMove(d.s, s, { dropped: true })) return;
      sfx.tick(-5);   // returned home
    } else if (d.again && s === d.s) { sel = -1; legalFrom = []; }
  };
  cv.addEventListener('pointerup', e => endDrag(e, false), opt);
  cv.addEventListener('pointercancel', e => endDrag(e, true), opt);
  cv.addEventListener('pointerleave', () => { hover = -1; }, opt);

  window.addEventListener('keydown', e => {
    if (dead || typing(e)) return;
    const k = e.key;
    if ((k === 'p' || k === 'P' || k === 'Escape') && !isGuest() && vsBot() && st.phase === 'play') {
      if (k === 'Escape' && (picker || sel >= 0) && !paused) { picker = null; sel = -1; legalFrom = []; e.preventDefault(); return; }
      e.preventDefault(); setPaused(!paused); return;
    }
    if (ov.open || st.phase !== 'play' || watching()) return;
    if (k === 'Escape') { picker = null; sel = -1; legalFrom = []; return; }
    if ((k === 'u' || k === 'U') && vsBot()) { e.preventDefault(); undo(); return; }
    if ((k === 'h' || k === 'H') && vsBot()) { e.preventDefault(); askHint(); return; }
    const dirs = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (picker) {
      if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); const r = pickerRect(); const step = (k === 'ArrowDown') === r.down ? 1 : -1; picker.hover = (picker.hover + step + 4) % 4; sfx.tick(); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); choosePromo(picker.hover); }
      return;
    }
    if (dirs[k]) {
      e.preventDefault();
      if (!cursorOn) { cursorOn = true; if (cursor < 0) cursor = sel >= 0 ? sel : R.sq(4, mine() === 'b' ? 6 : 1); sfx.tick(); return; }
      let [dx, dy] = dirs[k];
      if (flip()) { dx = -dx; dy = -dy; }
      const f = Math.max(0, Math.min(7, R.fileOf(cursor) + dx)), r = Math.max(0, Math.min(7, R.rankOf(cursor) + dy));
      cursor = R.sq(f, r); sfx.tick(2);
      return;
    }
    if ((k === 'Enter' || k === ' ') && !e.target?.closest?.('button,a')) {
      if (!cursorOn) { cursorOn = true; if (cursor < 0) cursor = R.sq(4, mine() === 'b' ? 6 : 1); }
      e.preventDefault();
      if (!myTurn()) return;
      const p = game.pos.b[cursor], own = p && ((p & 8) ? 'b' : 'w') === mine();
      if (sel >= 0 && legalFrom.some(m => R.mTo(m) === cursor)) { tryMove(sel, cursor); return; }
      if (own) { if (sel === cursor) { sel = -1; legalFrom = []; } else select(cursor); return; }
      sel = -1; legalFrom = [];
    }
  }, opt);
  window.addEventListener('blur', () => { drag = null; }, opt);

  // *-*-*-*-*-*-*-*-*-*-*-* hud *-*-*-*-*-*-*-*-*-*-*-*
  let hudKey = '';
  function captured(color) {
    // pieces of `color` that have been taken, most valuable first
    const out = [];
    for (const p of game.caps) if (p && ((p & 8) ? 'b' : 'w') === color) out.push(p);
    return out.sort((a, b) => VALUE[R.LETTERS[b & 7]] - VALUE[R.LETTERS[a & 7]]);
  }
  function syncHud() {
    const status = st.phase === 'title' ? null : statusNow();
    const bottomColor = flip() ? 'b' : 'w', topColor = bottomColor === 'w' ? 'b' : 'w';
    const key = [st.phase, st.mode, st.level, game.moves.length, turn(), botBusy, paused, bottomColor, online(), role(), human, lay.land, lay.tray, moveList.isConnected, assist.threats, assist.hint, assist.arrow, hintBusy, hinted.size].join('|');
    if (key === hudKey) return;
    hudKey = key;
    const mat = c => captured(c === 'w' ? 'b' : 'w').reduce((n, p) => n + VALUE[R.LETTERS[p & 7]], 0);
    for (const [cd, c] of [[cards.top, topColor], [cards.bottom, bottomColor]]) {
      if (cd.color !== c) { cd.king.replaceChildren(kingIcon(c)); cd.color = c; }
      cd.name.textContent = nameOf(c);
      const toMove = st.phase === 'play' && turn() === c;
      let sub = c === 'w' ? L.white : L.black;
      if (st.mode === 'bot' && c === botColor() && !isGuest()) sub = `${L.levels[st.level]} ${L.botName}`;
      if (toMove && status?.check) sub = L.check;
      else if (toMove && st.mode === 'bot' && c === botColor() && botBusy) sub = L.thinking;
      else if (toMove && c === mine()) sub = L.yourMove;
      cd.sub.textContent = sub;
      cd.el.classList.toggle('turn', toMove);
      cd.el.classList.toggle('check', !!(toMove && status?.check));
      const taken = captured(c === 'w' ? 'b' : 'w');
      const dpr = window.devicePixelRatio || 1, cs = lay.land ? 2 : (dpr >= 2 ? Math.round(1.4 * dpr) / dpr : 1);
      cd.caps.style.setProperty('--cap', 12 * cs + 'px');
      cd.caps.hidden = !!lay.tray; cd.adv.hidden = !!lay.tray;
      // one icon per kind with a count keeps the card to a single line
      const groups = [];
      for (const p of taken) { const g = groups.find(x => x.p === p); if (g) g.n++; else groups.push({ p, n: 1 }); }
      cd.caps.replaceChildren(...groups.map(({ p, n }) => { const [pc, t] = pieceKey(p); return h('span', {}, A.icon(A.piece(pc, t), cs), n > 1 ? h('b', {}, String(n)) : null); }));
      const adv = mat(c) - mat(c === 'w' ? 'b' : 'w');
      cd.adv.textContent = adv > 0 ? '+' + adv : '';
    }
    // move list: numbered pairs, newest highlighted
    if (moveList.isConnected) {
      const out = [];
      for (let i = 0; i < game.sans.length; i += 2) {
        const cell = j => {
          const el = h('span', { class: j === game.sans.length - 1 ? 'last' : '' }, game.sans[j] || '');
          if (hinted.has(j)) { const b = A.icon(A.iconSprite('bulb'), 2, 'bulb'); b.setAttribute('aria-hidden', 'false'); b.setAttribute('role', 'img'); b.setAttribute('aria-label', L.hinted); el.append(b); }
          return el;
        };
        out.push(h('i', {}, (i / 2 + 1) + '.'), cell(i), cell(i + 1));
      }
      moveList.replaceChildren(...out);
      moveList.scrollTop = moveList.scrollHeight;
    }
    let line = '';
    if (st.phase === 'play') {
      if (watching()) line = L.watching;
      else if (status?.check) line = L.check;
      else if (turn() === mine()) line = L.yourMove;
      else if (vsBot() && botBusy) line = L.thinking;
      else line = L.theirMove(nameOf(turn()));
    } else if (st.phase === 'over' && status) line = status.winner ? (status.reason === 'checkmate' ? L.lose : '') : (status.reason === 'stalemate' ? L.stalemate : L.draw);
    statusEl.textContent = line;
    statusEl.classList.toggle('check', !!status?.check);
    const canUndo = vsBot() && !isGuest() && st.phase === 'play' && game.moves.length >= (human === 'b' ? 2 : 1);
    undoBtn.hidden = !vsBot() || isGuest();
    undoBtn.disabled = !canUndo || paused;
    pauseBtn.hidden = !vsBot() || isGuest();
    pauseBtn.disabled = st.phase !== 'play';
    assistBar.hidden = !showAssist() || st.phase === 'title';
    for (const a of ASSISTS) togs[a].setAttribute('aria-pressed', String(!!assist[a]));
    hintBtn.hidden = !showAssist() || !assist.hint;
    hintBtn.disabled = st.phase !== 'play' || paused || hintBusy || !(mine() === turn() && !botBusy);
    hintBtn.setAttribute('aria-busy', String(hintBusy));
  }

  // *-*-*-*-*-*-*-*-*-*-*-* render *-*-*-*-*-*-*-*-*-*-*-*
  function drawPiece(p, x, y, lift = 0, alpha = 1, ring = false) {
    const [c, t] = pieceKey(p), spr = A.piece(c, t), S = lay.S;
    const px = Math.round(x + (S - spr.width) / 2), py = Math.round(y + S - 1 - spr.height - lift);
    if (alpha < 1) ctx.globalAlpha = alpha;
    if (ring) ctx.drawImage(A.threatRing(c, t), px - 1, py - 1);
    ctx.drawImage(spr, px, py);
    if (alpha < 1) ctx.globalAlpha = 1;
  }
  // Your pieces that stand attacked and undefended (kings show check instead).
  let threatMemo = { g: null, n: -1, on: false, v: new Set() };
  function threatSquares() {
    const on = assist.threats && showAssist() && st.phase === 'play' && !!mine();
    if (threatMemo.g === game && threatMemo.n === game.moves.length && threatMemo.on === on) return threatMemo.v;
    const out = new Set();
    if (on) {
      const us = mine() === 'w' ? R.WHITE : R.BLACK, them = us ^ R.BLACK, pos = game.pos;
      for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
        const s = R.sq(f, r), p = pos.b[s];
        if (!p || (p & 8) !== us || (p & 7) === R.KING) continue;
        if (R.attacked(pos, s, them) && !R.attacked(pos, s, us)) out.add(s);
      }
    }
    threatMemo = { g: game, n: game.moves.length, on, v: out };
    return out;
  }
  function drawShadow(x, y, wide = 5) {
    ctx.globalAlpha = 0.45;
    A.shadow(ctx, x + lay.S / 2, y + lay.S - 3, wide, 'ink0');
    ctx.globalAlpha = 1;
  }
  let statusMemo = { g: null, n: -1, v: null };
  const statusNow = () => {
    if (statusMemo.g !== game || statusMemo.n !== game.moves.length) statusMemo = { g: game, n: game.moves.length, v: R.status(game) };
    return statusMemo.v;
  };
  function draw() {
    ensureArt();
    const S = lay.S, { ox, oy } = lay;
    ctx.drawImage(groundCv, 0, 0);
    // the board's own shadow on the rug, then the board
    ctx.globalAlpha = 0.35; rect(ctx, ox + 2, oy + 3, lay.NB, lay.NB, 'ro0'); ctx.globalAlpha = 1;
    ctx.drawImage(boardCv, ox, oy);
    drawTrays();
    const status = st.phase === 'title' ? null : statusNow();
    // last move tint
    if (lastMove) for (const s of [lastMove.from, lastMove.to]) tintSq('last', s);
    // check: the king's square flashes, then stays warm while in check
    if (status?.check || (status?.reason === 'checkmate')) {
      const k = game.pos.king[game.pos.side >> 3], [x, y] = sqXY(k), age = clock - checkAt;
      const flash = !still && age < 900 && Math.floor(age / 150) % 2 === 0;
      tintSq(flash ? 'flash' : 'check', k);
      if (flash) A.frameSq(ctx, x, y, S, 'co4');
    }
    // selection, hover, keyboard cursor
    if (sel >= 0) tintSq('sel', sel);
    // hint: the suggested piece and its square glow lavender, framed in a slow pulse
    const hintOn = hintMove && hintMove.ply === game.moves.length && myTurn();
    if (hintOn) for (const s of [hintMove.from, hintMove.to]) { tintSq('hint', s); const [x, y] = sqXY(s); A.frameSq(ctx, x, y, S, Math.floor((clock - hintMove.at) / 420) % 2 ? 'pu4' : 'go4'); }
    const mineNow = mine();
    const threats = threatSquares();
    // pieces
    const hide = new Set();
    let p0 = 0;
    if (anim) {
      p0 = anim.dur ? Math.min(1, (clock - anim.t0) / anim.dur) : 1;
      for (const sl of anim.slides) hide.add(sl.to);
      if (p0 >= 1) settle();
    }
    if (drag?.on) hide.add(drag.s);
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const s = R.sq(f, r), p = game.pos.b[s];
        if (!p || hide.has(s)) continue;
        const [x, y] = sqXY(s);
        let lift = 0;
        // the picked-up piece floats and breathes a little
        if (s === sel && !drag?.on) { lift = still ? 2 : 2 + (Math.floor(clock / 380) % 2); drawShadow(x, y, 4); }
        else if (s === hover && sel < 0 && myTurn() && mineNow && ((p & 8) ? 'b' : 'w') === mineNow) lift = 1;
        if (mateAt && status?.reason === 'checkmate' && s === game.pos.king[game.pos.side >> 3] && clock - mateAt > 350) { drawToppled(p, x, y); continue; }
        drawPiece(p, x, y, lift, 1, threats.has(s));
      }
    }
    // captured piece waits on its square until the attacker arrives
    if (anim?.cap && p0 < 1) { const [x, y] = sqXY(anim.cap.sq); drawPiece(anim.cap.p, x, y, 0); }
    // legal move marks over the pieces (capture corners) and under the mover
    if (sel >= 0 && myTurn()) {
      const seen = new Set();
      for (const m of legalFrom) {
        const t = R.mTo(m);
        if (seen.has(t)) continue;
        seen.add(t);
        const [x, y] = sqXY(t), light = (R.fileOf(t) + R.rankOf(t)) % 2 === 1;
        if (game.pos.b[t] || (R.mFlags(m) & R.F_EP)) A.corners(ctx, x, y, S, light ? 'wd4' : 'lf0');
        else A.dot(ctx, x + (S >> 1) - (S % 2 ? 0 : 0.5), y + (S >> 1) - (S % 2 ? 0 : 0.5), Math.max(2, Math.round(S / 6)), light ? 'wd4' : 'lf1', light ? 'wd3' : 'lf0');
      }
    }
    // sliding pieces, stepped like pixel art and lifted a little on the way
    if (anim) {
      const steps = 6, e = 1 - Math.pow(1 - p0, 2), q = p0 >= 1 ? 1 : Math.floor(e * steps) / steps;
      for (const sl of anim.slides) {
        const [fx, fy] = sqXY(sl.from), [tx, ty] = sqXY(sl.to);
        const x = fx + (tx - fx) * q, y = fy + (ty - fy) * q, lift = p0 >= 1 ? 0 : Math.round(Math.sin(Math.PI * q) * (sl.knight ? 5 : 2));
        if (lift) drawShadow(x, y, 4);
        const p = sl === anim.slides[0] && anim.mv.promo && p0 >= 1 ? game.pos.b[sl.to] : sl.p;
        drawPiece(p, x, y, lift);
      }
      if (p0 >= 1) anim = null;
    }
    // keyboard cursor
    if (cursorOn && cursor >= 0 && st.phase === 'play') {
      const [x, y] = sqXY(cursor), on = Math.floor(clock / 400) % 2 === 0;
      A.frameSq(ctx, x, y, S, on ? 'cr0' : 'go4');
      A.frameSq(ctx, x + 1, y + 1, S - 2, 'ink0');
    }
    // dragged piece follows the pointer, its target square is framed
    if (drag?.on) {
      const t = sqAt(drag.x, drag.y);
      if (t >= 0 && legalFrom.some(m => R.mTo(m) === t)) { const [x, y] = sqXY(t); A.frameSq(ctx, x, y, S, 'cr0'); }
      const x = drag.x - S / 2, y = drag.y - S / 2;
      drawShadow(x, y + 3, 5);
      drawPiece(game.pos.b[drag.s], x, y, 3);
    }
    // the bot's last move as an arrow, while it is your turn to answer
    if (assist.arrow && showAssist() && st.phase === 'play' && lastMove && game.moves.length && turn() === human && !anim) {
      const [fx, fy] = sqXY(lastMove.from), [tx, ty] = sqXY(lastMove.to), h0 = S / 2;
      const dx = tx - fx, dy = ty - fy, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      A.arrow(ctx, fx + h0 + ux * 3, fy + h0 + uy * 3, tx + h0 - ux * S * 0.32, ty + h0 - uy * S * 0.32, 'go4', 'ink0');
    }
    if (picker) drawPicker();
    drawFlights();
    drawParts();
  }
  // *-*-*-*-*-*-*-*-*-*-*-* capture trays *-*-*-*-*-*-*-*-*-*-*-*
  let flights = [];
  const VAL = p => VALUE[R.LETTERS[p & 7]];
  // pieces taken by colour `by`, pawns first, then knights and bishops, then rooks and queens
  function trayList(by) {
    const out = [];
    game.caps.forEach((p, ply) => { if (p && ((p & 8) ? 'b' : 'w') !== by) out.push({ p, ply }); });
    return out.sort((a, b) => kindOf(a.p & 7) - kindOf(b.p & 7) || (a.p & 7) - (b.p & 7) || a.ply - b.ply);
  }
  // Where each taken piece rests: sprite top-left per ply, plus the anchor for the badge.
  function trayLayout(list, near) {
    const slots = new Map();
    if (!lay.tray) return { slots, badge: null };
    const { ox, oy, NB } = lay;
    if (lay.tray === 'strip') {
      // one row along the board edge, a small gap between kinds; squeeze when long
      const base = near ? oy + NB + TRAY_H - 2 : oy - 2, room = NB - 2 * F - 18;
      let steps = null;
      for (const st2 of [[13, 13, 13], [9, 11, 12], [6, 9, 10], [5, 7, 8], [4, 6, 6], [3, 4, 4], [2, 3, 3]]) {
        let x = 0, prev = -1;
        list.forEach((c, i) => { const k = kindOf(c.p & 7); if (i) x += k !== prev ? 15 : st2[k]; prev = k; });
        if (!list.length || x + 12 <= room) { steps = st2; break; }
      }
      steps = steps || [2, 3, 3];
      let x = ox + F, prev = -1;
      list.forEach((c, i) => { const k = kindOf(c.p & 7); if (i) x += k !== prev ? 15 : steps[k]; prev = k; slots.set(c.ply, [x, base]); });
      return { slots, badge: [ox + NB - F, base - 11, 'right'] };
    }
    // beside the board: a row per kind, right-aligned against the board edge
    const rows = [0, 1, 2].map(k => list.filter(c => kindOf(c.p & 7) === k)).filter(r => r.length);
    const right = ox - TRAY_GAP;
    rows.forEach((row, i) => {
      // side by side while they fit, gently overlapped when the row grows long
      const step = row.length > 1 ? Math.min(13, Math.floor((lay.trayW - 12) / (row.length - 1))) : 0;
      const base = near ? oy + NB - 4 - (rows.length - 1 - i) * ROW_H : oy + 4 + 15 + i * ROW_H;
      const left = right - (12 + step * (row.length - 1));
      row.forEach((c, j) => slots.set(c.ply, [left + j * step, base]));
    });
    const n = rows.length;
    const badgeY = near ? oy + NB - 4 - (n - 1) * ROW_H - 15 - 12 : oy + 4 + 15 + (n - 1) * ROW_H + 4;
    return { slots, badge: [right, n ? badgeY : (near ? oy + NB - 14 : oy + 4), 'right'] };
  }
  const flying = ply => flights.some(f => f.ply === ply);
  function drawTrays() {
    if (!lay.tray || st.phase === 'title') return;
    const near = flip() ? 'b' : 'w', far = near === 'w' ? 'b' : 'w';
    const mat = by => trayList(by).reduce((n, c) => n + VAL(c.p), 0), diff = mat(near) - mat(far);
    for (const [by, isNear] of [[near, true], [far, false]]) {
      const list = trayList(by), { slots, badge } = trayLayout(list, isNear);
      for (const c of list) {
        if (flying(c.ply)) continue;
        const [x, base] = slots.get(c.ply), [pc, t] = pieceKey(c.p), spr = A.piece(pc, t);
        ctx.globalAlpha = 0.35; A.shadow(ctx, x + 6, base - 1, 5, 'ro0'); ctx.globalAlpha = 1;
        ctx.drawImage(spr, x, base - spr.height);
      }
      const lead = isNear ? diff : -diff;
      if (lead > 0 && badge) drawBadge('+' + lead, badge[0], badge[1]);
    }
  }
  function drawBadge(str, right, y) {
    const w = measure(str, { font: 'tiny' }) + 6, x = right - w;
    rect(ctx, x, y, w, 10, 'ink0'); rect(ctx, x + 1, y + 1, w - 2, 8, 'ink1'); rect(ctx, x + 1, y + 8, w - 2, 1, 'ink0');
    text(ctx, str, x + 3, y + 2, 'go4', { font: 'tiny' });
  }
  function drawFlights() {
    if (!flights.length) return;
    const near = flip() ? 'b' : 'w';
    const keep = [];
    for (const f of flights) {
      const by = ((f.p & 8) ? 'b' : 'w') === 'w' ? 'b' : 'w';
      const { slots } = trayLayout(trayList(by), by === near);
      const slot = slots.get(f.ply);
      if (!slot) continue;
      const [pc, t] = pieceKey(f.p), spr = A.piece(pc, t), k = (clock - f.t0) / f.dur;
      const sx = f.x + ((lay.S - spr.width) >> 1), sy = f.y + lay.S - 1 - spr.height, tx = slot[0], ty = slot[1] - spr.height;
      if (k < 0) { keep.push(f); continue; }
      if (k >= 1) {
        // set down: a small pop of its own colours and a soft click
        const colors = pc === 'w' ? ['cr0', 'cr2', 'go4'] : ['pu3', 'pu2', 'go4'];
        burst(tx + 6, ty + spr.height - 3, colors, 7, 0.6);
        sfx.pop(pc === 'w' ? 5 : 2);
        continue;
      }
      keep.push(f);
      const e = 1 - Math.pow(1 - k, 2), q = Math.floor(e * 8) / 8, lift = Math.round(Math.sin(Math.PI * q) * 10);
      ctx.drawImage(spr, Math.round(sx + (tx - sx) * q), Math.round(sy + (ty - sy) * q - lift));
    }
    flights = keep;
  }
  function drawToppled(p, x, y) {
    const [c, t] = pieceKey(p), spr = A.piece(c, t);
    ctx.save();
    ctx.translate(Math.round(x + (lay.S + spr.height) / 2), Math.round(y + lay.S - 1 - spr.width));
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(spr, 0, 0);
    ctx.restore();
  }
  function drawPicker() {
    const r = pickerRect(), S = lay.S, c = mine() || turn();
    rect(ctx, r.x - 2, r.y - 2, S + 4, 4 * S + 4, 'ink0');
    rect(ctx, r.x - 1, r.y - 1, S + 2, 4 * S + 2, 'wd4');
    for (let i = 0; i < 4; i++) {
      const y = r.down ? r.y + i * S : r.y + (3 - i) * S, on = picker.hover === i;
      rect(ctx, r.x, y, S, S, on ? 'go4' : 'cr1');
      if (on) A.frameSq(ctx, r.x, y, S, 'go2');
      drawPiece(PROMOS_P(i, c), r.x, y, on ? 1 : 0);
    }
  }
  const PROMOS_P = (i, c) => [R.QUEEN, R.ROOK, R.BISHOP, R.KNIGHT][i] | (c === 'b' ? R.BLACK : R.WHITE);
  function drawParts() {
    const keep = [];
    for (const p of parts) {
      const age = clock - p.born;
      if (age > p.life) continue;
      keep.push(p);
      const k = age / 16.7, x = p.x + p.vx * k, y = p.y + p.vy * k + 0.05 * k * k;
      if (age > p.life * 0.7 && Math.floor(age / 60) % 2) continue;
      rect(ctx, x, y, p.size, p.size, p.c);
    }
    parts = keep;
  }

  // *-*-*-*-*-*-*-*-*-*-*-* loop *-*-*-*-*-*-*-*-*-*-*-*
  function frame(t) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    clock = t;
    if (document.hidden) return;
    if (!lay.NB) layout();
    if (!isGuest() && session && clock - lastSend > 3000) broadcast();
    if (botHeld && !paused && !anim) { const go = botHeld; botHeld = null; go(); }
    draw();
    syncHud();
    syncOverlay();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* boot *-*-*-*-*-*-*-*-*-*-*-*
  const snap = !isGuest() && initialState && typeof initialState === 'object' && initialState.v === 1 && initialState.mode === 'bot' ? initialState : null;
  if (snap && LEVELS.includes(snap.level) && (snap.human === 'w' || snap.human === 'b')) {
    const g = R.replay(snap.start, snap.moves);
    if (g && !R.status(g).over) {
      game = g; human = snap.human;
      assist = { ...prefs.assists[snap.level] };
      for (const a of ASSISTS) if (typeof snap.assist?.[a] === 'boolean') assist[a] = snap.assist[a];
      if (Array.isArray(snap.hinted)) hinted = new Set(snap.hinted.filter(i => Number.isInteger(i) && i >= 0 && i < g.moves.length));
      st = { v: 1, phase: 'play', mode: 'bot', hostColor: human, level: snap.level, n: 1, start: g.start, moves: g.moves.slice(), fen: R.toFEN(g.pos) };
      const u = g.moves[g.moves.length - 1];
      lastMove = u ? { from: R.sqParse(u.slice(0, 2)), to: R.sqParse(u.slice(2, 4)) } : null;
      paused = true;
    }
  }
  layout();
  if (isGuest()) session?.send({ kind: 'ready' });
  syncOverlay();
  // Automated browsers (playtests) can read the board and find squares; people never see this.
  if (typeof navigator !== 'undefined' && navigator.webdriver) {
    root.chess = {
      state: () => ({ ...st, moves: game.moves.slice(), sans: game.sans.slice(), fen: R.toFEN(game.pos), turn: turn(), mine: mine(), botBusy, paused, anim: !!anim, picker: !!picker, status: R.status(game), lastBotMs, layout: { ...lay }, assist: { ...assist }, hint: hintMove && hintMove.ply === game.moves.length ? R.sqName(hintMove.from) + R.sqName(hintMove.to) : null, hintBusy, hinted: [...hinted], threats: [...threatSquares()].map(R.sqName) }),
      square: name => { const s = R.sqParse(name), [x, y] = sqXY(s), r = cv.getBoundingClientRect(); return [r.left + (x + lay.S / 2) / lay.cw * r.width, r.top + (y + lay.S / 2) / lay.ch * r.height]; },
      pickerSquare: i => { const pr = pickerRect(); if (!pr) return null; const y = pr.down ? pr.y + i * pr.S : pr.y + (3 - i) * pr.S, r = cv.getBoundingClientRect(); return [r.left + (pr.x + pr.S / 2) / lay.cw * r.width, r.top + (y + pr.S / 2) / lay.ch * r.height]; }
    };
  }
  raf = requestAnimationFrame(frame);

  return {
    destroy() { dead = true; cancelAnimationFrame(raf); abort.abort(); titleWatch?.abort(); off?.(); ro?.disconnect(); worker?.terminate(); worker = null; ov.hide(); container.replaceChildren(); },
    pause() { drag = null; if (!isGuest() && vsBot() && st.phase === 'play' && !paused) { setPaused(true); sysPaused = true; } },
    resume() { if (sysPaused) { sysPaused = false; } },
    snapshot() { return !isGuest() && vsBot() && st.phase === 'play' ? { v: 1, mode: 'bot', level: st.level, human, start: game.start, moves: game.moves.slice(), assist: { ...assist }, hinted: [...hinted] } : null; }
  };
}
