// *-*-*-*-*-*-*-*-*-*-*-* jukebox *-*-*-*-*-*-*-*-*-*-*-*
// A pixel synthesizer inside the arcade's jukebox. Four tracks on a 16 or 32 step grid, a live
// keyboard that can record onto the grid while the loop plays, knobs per track, and a record
// shelf where people press their tunes (api/tunes.js), play each other's and leave a heart.
// The draft tune lives on this device; nothing leaves it until "press to vinyl".
import { PAL, crisp, rect, reducedMotion } from '../common/pixel.js';
import { sfxEnabled, onSfxChange } from '../common/sfx.js';
import { theme, h } from '../common/screens.js';
import * as S from './song.js';
import * as A from './art.js';
import { createEngine, renderSong, wavOf } from './synth.js';

const STR = {
  en: {
    tracks: ['lead', 'bass', 'pad', 'drums'], drums: ['kick', 'snare', 'hat'],
    dial: { tempo: 'tempo', key: 'key', scale: 'scale', steps: 'steps', undo: 'undo', clear: 'clear' },
    scales: { major: 'major', minor: 'minor', penta: 'penta' },
    knobs: ['wave', 'attack', 'release', 'cutoff', 'volume', 'echo'],
    waves: [['square', 'pulse 25', 'pulse 12', 'triangle'], ['triangle', 'square', 'saw', 'sine'], ['saw', 'square', 'triangle', 'sine'], ['warm kit', 'chip kit', 'tight kit', 'dusty kit']],
    shelf: 'shelf', press: 'press', remix: 'remix', mine: 'mine', save: 'download', saving: 'making the file...', saved: 'downloaded', saveFailed: 'could not make the file', step: 'step', untitled: 'my tune', by: n => `by ${n}`, notPressed: 'not pressed yet', bpm: 'bpm',
    hello: 'press play or tap the grid', playing: 'playing', recording: 'recording, play the keys', recOn: 'record on', recOff: 'record off',
    readOnly: 'remix it to change it', soundOff: 'sound is off in the arcade', cleared: t => `${t} cleared`, undone: 'undone', nothing: 'nothing to undo', full: 'this track is full',
    remixing: t => `remixing ${t}`, back: 'back to your tune', now: t => `now playing ${t}`, steps32: 'doubled to 32 steps', steps16: 'back to 16 steps',
    pressTitle: 'press to vinyl', titleL: 'title', nameL: 'your name', pressGo: 'press it', cancel: 'cancel', allowed: "letters, digits, spaces and . , ! ? ' & ( ) # -",
    pressed: 'pressed! your tune is on the shelf', seeShelf: 'see the shelf', keep: 'keep playing', pressing: 'pressing',
    shelfTitle: 'record shelf', newest: 'new', top: 'top', more: 'more', close: 'close', empty: 'no records yet. press the first one!',
    loading: 'loading', offline: 'the shelf could not be reached. try again in a moment.', retry: 'try again', heart: 'heart', report: 'report',
    reportAsk: 'report this tune? it hides when a few people agree.', reportYes: 'report', reportNo: 'keep', reported: 'thanks, reported', yours: 'yours', playingRow: 'playing',
    errors: { words: 'please pick other words', text: 'use letters, digits and a little punctuation', song: 'this tune could not be read', slow: 'one moment, too many presses', net: 'could not reach the shelf. try again.', missing: 'that record is gone' },
    aria: 'jukebox synthesizer. keys a to apostrophe play the selected track, 1 to 4 pick a track, space plays or stops, r records, ctrl z undoes.'
  },
  tr: {
    tracks: ['melodi', 'bas', 'pad', 'davul'], drums: ['davul', 'trampet', 'zil'],
    dial: { tempo: 'tempo', key: 'ton', scale: 'dizi', steps: 'adım', undo: 'geri', clear: 'sil' },
    scales: { major: 'majör', minor: 'minör', penta: 'penta' },
    knobs: ['dalga', 'atak', 'salınım', 'filtre', 'ses', 'yankı'],
    waves: [['kare', 'darbe 25', 'darbe 12', 'üçgen'], ['üçgen', 'kare', 'testere', 'sinüs'], ['testere', 'kare', 'üçgen', 'sinüs'], ['sıcak set', 'çip set', 'sıkı set', 'tozlu set']],
    shelf: 'raf', press: 'bas', remix: 'remiks', mine: 'benim', save: 'indir', saving: 'dosya hazırlanıyor...', saved: 'indirildi', saveFailed: 'dosya yapılamadı', step: 'adım', untitled: 'şarkım', by: n => `${n} yaptı`, notPressed: 'henüz basılmadı', bpm: 'bpm',
    hello: 'çal düğmesine bas ya da ızgaraya dokun', playing: 'çalıyor', recording: 'kayıtta, tuşlara çal', recOn: 'kayıt açık', recOff: 'kayıt kapalı',
    readOnly: 'değiştirmek için remiksle', soundOff: 'salonda ses kapalı', cleared: t => `${t} silindi`, undone: 'geri alındı', nothing: 'geri alınacak bir şey yok', full: 'bu kanal dolu',
    remixing: t => `${t} remiksleniyor`, back: 'kendi şarkına döndün', now: t => `şimdi çalıyor ${t}`, steps32: '32 adıma ikiye katlandı', steps16: '16 adıma döndü',
    pressTitle: 'plağa bas', titleL: 'şarkının adı', nameL: 'adın', pressGo: 'bas', cancel: 'vazgeç', allowed: "harf, rakam, boşluk ve . , ! ? ' & ( ) # -",
    pressed: 'basıldı! şarkın rafta', seeShelf: 'rafa bak', keep: 'çalmaya devam', pressing: 'basılıyor',
    shelfTitle: 'plak rafı', newest: 'yeni', top: 'en sevilen', more: 'daha', close: 'kapat', empty: 'rafta henüz plak yok. ilkini sen bas!',
    loading: 'yükleniyor', offline: 'rafa ulaşılamadı. birazdan yeniden dene.', retry: 'yeniden dene', heart: 'kalp', report: 'bildir',
    reportAsk: 'bu şarkıyı bildirelim mi? birkaç kişi bildirince gizlenir.', reportYes: 'bildir', reportNo: 'kalsın', reported: 'teşekkürler, bildirildi', yours: 'senin', playingRow: 'çalıyor',
    errors: { words: 'lütfen başka kelimeler seç', text: 'harf, rakam ve biraz noktalama kullan', song: 'bu şarkı okunamadı', slow: 'biraz bekle, çok hızlı bastın', net: 'rafa ulaşılamadı. yeniden dene.', missing: 'bu plak artık yok' },
    aria: 'müzik kutusu synthesizer. a ile tırnak arası tuşlar seçili kanalı çalar, 1-4 kanal seçer, boşluk çalar ya da durdurur, r kaydeder, ctrl z geri alır.'
  }
};

const CSS = `
.jb{position:absolute;inset:0;overflow:hidden;background:#3b2328;color:var(--cr0);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.jb-stage{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.jb-cv{display:block;image-rendering:pixelated;touch-action:none;outline:none}
.jb-cv:focus-visible{box-shadow:0 0 0 3px var(--go3)}
.jb-shelf{position:absolute;z-index:4;display:flex;flex-direction:column;gap:calc(var(--u)*2);padding:calc(var(--u)*4) calc(var(--u)*4) calc(var(--u)*3);background:var(--wd0);color:var(--cr0);clip-path:var(--step2);
  box-shadow:inset 0 0 0 var(--u) var(--ink0),inset 0 0 0 calc(var(--u)*3) var(--wd3),inset 0 calc(var(--u)*-1) 0 calc(var(--u)*3) var(--wd1),inset 0 0 0 calc(var(--u)*4) var(--wd5)}
.jb-shelf[hidden]{display:none}
.jb-shelf-head{display:flex;align-items:center;gap:calc(var(--u)*3);flex-wrap:wrap}
.jb-shelf-head h2{margin:0;font-weight:400;font-size:28px;line-height:1;color:var(--go4);flex:1;min-width:0;white-space:nowrap}
.jb-shelf .px-seg button{font-size:19px;min-height:38px}
.jb-shelf-head .px-btn canvas{width:calc(var(--u)*5);height:calc(var(--u)*5);image-rendering:pixelated}
.jb-shelf-list{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;margin:0;padding:calc(var(--u)*1) calc(var(--u)*1) calc(var(--u)*2);list-style:none;display:grid;align-content:start;gap:calc(var(--u)*2);
  background:repeating-linear-gradient(180deg,transparent 0 calc(var(--u)*21),var(--wd1) calc(var(--u)*21) calc(var(--u)*22))}
.jb-rec{display:flex;align-items:stretch;gap:calc(var(--u)*1);min-height:48px}
.jb-rec button{appearance:none;border:0;font:inherit;color:inherit;cursor:pointer;border-radius:0}
.jb-rec-main{flex:1;min-width:0;display:flex;align-items:center;gap:calc(var(--u)*3);text-align:left;padding:calc(var(--u)*2) calc(var(--u)*3);background:var(--sl,var(--ro2));color:var(--ink1);clip-path:var(--step);
  box-shadow:inset 0 calc(var(--u)*-2) 0 var(--sd,var(--ro1)),inset 0 var(--u) 0 var(--sh,var(--ro4))}
.jb-rec-main:hover{filter:brightness(1.08)}
.jb-rec-main:focus-visible,.jb-rec .jb-side:focus-visible{outline:none;box-shadow:inset 0 0 0 calc(var(--u)*2) var(--cr0)}
.jb-rec-main canvas{width:calc(var(--u)*15);height:calc(var(--u)*15);image-rendering:pixelated;flex:none}
.jb-rec.on .jb-rec-main canvas{animation:jb-spin 1.8s steps(12) infinite}
.jb-rec-text{display:grid;min-width:0;line-height:1.05}
.jb-rec-text b{font-weight:400;font-size:22px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.jb-rec-text small{font-size:16px;opacity:.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.jb-tag{display:inline-block;margin-left:6px;padding:0 4px 1px;background:var(--ink1);color:var(--go4);font-size:14px;clip-path:var(--step);vertical-align:2px}
.jb-side{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:52px;padding:calc(var(--u)*1) calc(var(--u)*2);background:var(--ink1);color:var(--cr1);clip-path:var(--step);font-size:18px;line-height:1}
.jb-side canvas{width:calc(var(--u)*7);height:calc(var(--u)*6);image-rendering:pixelated}
.jb-side[aria-pressed="true"]{background:var(--ro3);color:var(--ink1)}
.jb-flag{min-width:40px}
.jb-flag canvas{width:calc(var(--u)*5);height:calc(var(--u)*6)}
.jb-ask{flex:1;display:flex;align-items:center;gap:calc(var(--u)*2);flex-wrap:wrap;padding:calc(var(--u)*2) calc(var(--u)*3);background:var(--ink1);clip-path:var(--step);font-size:17px}
.jb-ask span{flex:1;min-width:140px}
.jb-shelf-foot{display:flex;gap:calc(var(--u)*2);justify-content:center;align-items:center;min-height:0}
.jb-note{margin:calc(var(--u)*3) 0;text-align:center;color:var(--cr2);font-size:19px}
.jb-form{display:grid;gap:calc(var(--u)*2);text-align:left;margin-top:calc(var(--u)*2)}
.jb-form label{display:grid;gap:4px;font-size:18px;color:var(--cr2)}
.jb-form label span{display:flex;justify-content:space-between}
.jb-form .px-input{font-size:22px}
.jb-err{min-height:22px;color:var(--ro4);font-size:18px;margin:0}
.jb .px-overlay .px-panel{max-width:min(92%,420px)}
@keyframes jb-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.jb-rec.on .jb-rec-main canvas{animation:none}}
`;

const DRAFT = 'dewcade-jukebox-draft-v1', HEARTS = 'dewcade-jukebox-hearts-v1', DEVICE = 'dewcade-jukebox-device', NAME = 'dewcade-jukebox-name', MINE = 'dewcade-jukebox-mine-v1', REPORTED = 'dewcade-jukebox-reported-v1';
const CODES = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'];
const US = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'"];
const GOLD = { d: 'go0', m: 'go1', b: 'go2', l: 'go3', h: 'go4' };
const DEFAULT_LEN = [1, 2, 4, 1];
const mod = (a, b) => ((a % b) + b) % b;

export function mount(container, { lang = 'en', onResult = () => {}, session = null, initialState = null, onQuit = null, theme: th = null } = {}) {
  void onResult; void session; void onQuit;
  const T = STR[lang === 'tr' ? 'tr' : 'en'], L10 = lang === 'tr' ? 'tr' : 'en';
  const still = reducedMotion();
  const abort = new AbortController(), opt = { signal: abort.signal };
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} return null; };
  const readJSON = (k, fallback) => { try { const v = JSON.parse(store(k) || 'null'); return v ?? fallback; } catch { return fallback; } };

  // *-*-*-*-*-*-*-*-*-*-*-* state *-*-*-*-*-*-*-*-*-*-*-*
  const saved = readJSON(DRAFT, null);
  let draft = initialState && S.validSong(initialState.song) ? S.copy(initialState.song) : saved && S.validSong(saved.song) ? saved.song : S.starter();
  let draftTitle = typeof initialState?.title === 'string' ? initialState.title : typeof saved?.title === 'string' ? saved.title : '';
  let pressedAs = typeof saved?.pressedAs === 'string' ? saved.pressedAs : '';
  let listen = null;
  const cur = () => listen ? listen.song : draft;
  let track = Number.isInteger(initialState?.track) && initialState.track >= 0 && initialState.track < 4 ? initialState.track : 0;
  let page = 0, pagedAt = 0, armed = false, wasPlaying = false, resumeAt = 0, msg = null, hover = null, dirtyTimer = 0;
  const undo = [], lastLen = [...DEFAULT_LEN];
  const voted = new Set(readJSON(HEARTS, [])), mine = new Set(readJSON(MINE, [])), reported = new Set(readJSON(REPORTED, []));
  const remember = (key, set) => store(key, JSON.stringify([...set].slice(-500)));
  const eng = createEngine({ song: cur });
  let keyLabels = [...US];
  navigator.keyboard?.getLayoutMap?.().then(map => { keyLabels = CODES.map((c, i) => (map.get(c) || US[i]).toLowerCase()); }).catch(() => {});

  // *-*-*-*-*-*-*-*-*-*-*-* dom *-*-*-*-*-*-*-*-*-*-*-*
  const cv = h('canvas', { class: 'jb-cv', width: 400, height: 200, tabindex: '0', role: 'application', 'aria-label': T.aria });
  const stage = h('div', { class: 'jb-stage' }, cv);
  const live = h('p', { class: 'sr-only', 'aria-live': 'polite' });
  const shelfEl = h('section', { class: 'jb-shelf', hidden: true, 'aria-label': T.shelfTitle });
  const layer = h('div', { class: 'px-overlay', hidden: true });
  const root = h('div', { class: 'jb' }, h('style', {}, CSS), stage, shelfEl, layer, live);
  theme(root, th || [PAL.pu0, PAL.pu1, PAL.ro2, PAL.co3, PAL.go4]);
  container.replaceChildren(root);
  const ctx = crisp(cv.getContext('2d'));
  // Any first touch or key inside the jukebox (shelf buttons too) unlocks audio.
  root.addEventListener('pointerdown', () => eng.ensure(), { capture: true, signal: abort.signal });
  root.addEventListener('keydown', () => eng.ensure(), { capture: true, signal: abort.signal });

  // *-*-*-*-*-*-*-*-*-*-*-* layout *-*-*-*-*-*-*-*-*-*-*-*
  let L = null, bg = null, path = null, W = 0, H = 0, cssScale = 1;
  function resize() {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = window.devicePixelRatio || 1, bw = Math.floor(r.width * dpr), bh = Math.floor(r.height * dpr), wideBox = r.width / r.height >= 1.05;
    const [minW, minH] = wideBox ? [360, 170] : [180, 290];
    let k = Math.max(1, Math.round((r.width > 640 ? 3 : 2) * dpr));
    k = Math.max(k, Math.ceil(bw / 640), Math.ceil(bh / 420));
    while (k > 1 && (Math.floor(bw / k) < minW || Math.floor(bh / k) < minH)) k--;
    W = Math.floor(bw / k); H = Math.floor(bh / k);
    cv.width = W; cv.height = H; cv.style.width = (W * k / dpr) + 'px'; cv.style.height = (H * k / dpr) + 'px';
    cssScale = k / dpr; crisp(ctx);
    L = A.layout(W, H); bg = null; path = A.tubePath(L);
    placeShelf();
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null;
  ro?.observe(stage);
  window.addEventListener('resize', resize, opt);

  // *-*-*-*-*-*-*-*-*-*-*-* messages *-*-*-*-*-*-*-*-*-*-*-*
  function say(text, ms = 2200, announce = true) { msg = { text, until: performance.now() + ms }; if (announce) live.textContent = text; }
  const saveDraft = () => { clearTimeout(dirtyTimer); dirtyTimer = setTimeout(() => store(DRAFT, JSON.stringify({ song: draft, title: draftTitle, pressedAs })), 300); };
  const changed = () => { pressedAs = ''; saveDraft(); };
  function pushUndo() { if (listen) return; undo.push(JSON.stringify(draft)); if (undo.length > 60) undo.shift(); }
  function doUndo() {
    if (listen) return say(T.readOnly);
    if (!undo.length) return say(T.nothing);
    draft = JSON.parse(undo.pop()); eng.tempo(draft.bpm); eng.mix(); changed(); say(T.undone);
  }
  const locked = () => { if (listen) { say(T.readOnly); return true; } return false; };

  // *-*-*-*-*-*-*-*-*-*-*-* editing *-*-*-*-*-*-*-*-*-*-*-*
  const notesOf = t => draft.tracks[t].n;
  const noteAt = (t, step, row) => notesOf(t).findIndex(n => n[1] === row && n[0] <= step && step < n[0] + n[2]);
  function clearSpan(t, s, row, l, keep = null) {
    const n = notesOf(t);
    for (let i = n.length - 1; i >= 0; i--) {
      const q = n[i]; if (q === keep || q[1] !== row) continue;
      if (q[0] >= s && q[0] < s + l) n.splice(i, 1);
      else if (q[0] < s && q[0] + q[2] > s) q[2] = s - q[0];
    }
  }
  function place(t, s, row, l) {
    l = Math.max(1, Math.min(l, draft.len - s, t === 3 ? 1 : 99));
    clearSpan(t, s, row, l);
    const n = notesOf(t);
    if (n.length >= S.MAX_NOTES) { say(T.full); return null; }
    const note = [s, row, l]; n.push(note); n.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return note;
  }
  function stretch(t, note, l) {
    l = Math.max(1, Math.min(l, draft.len - note[0]));
    if (l === note[2]) return false;
    clearSpan(t, note[0] + 1, note[1], l - 1, note); note[2] = l; return true;
  }
  function setLen(len) {
    if (len === draft.len) return;
    pushUndo();
    if (len === 32) draft.tracks.forEach(tr => { tr.n = tr.n.concat(tr.n.map(n => [n[0] + 16, n[1], n[2]])); });
    else { draft.tracks.forEach(tr => { tr.n = tr.n.filter(n => n[0] < 16).map(n => [n[0], n[1], Math.min(n[2], 16 - n[0])]); }); page = 0; }
    draft.len = len; changed(); say(len === 32 ? T.steps32 : T.steps16);
  }
  function setTrack(t) {
    if (t === track) return;
    releaseAll(); track = t; say(T.tracks[t] + ' ' + T.waves[t][cur().tracks[t].k[0]]);
  }

  // *-*-*-*-*-*-*-*-*-*-*-* dials and knobs *-*-*-*-*-*-*-*-*-*-*-*
  const NOTES = lang === 'tr' ? S.NOTE_TR : S.NOTE_EN;
  function control(id) {
    const s = cur();
    switch (id) {
      case 'tempo': return { v: s.bpm, min: S.BPM_MIN, max: S.BPM_MAX, px: 1, name: T.dial.tempo, show: v => v + ' ' + T.bpm, set: v => { draft.bpm = v; eng.tempo(v); } };
      case 'key': return { v: s.key, min: 0, max: 11, px: 5, cycle: true, name: T.dial.key, show: v => NOTES[v], set: v => { draft.key = v; } };
      case 'scale': return { v: S.SCALE_IDS.indexOf(s.scale), min: 0, max: 2, px: 9, cycle: true, name: T.dial.scale, show: v => T.scales[S.SCALE_IDS[v]], set: v => { draft.scale = S.SCALE_IDS[v]; } };
      default: {
        const i = Number(id.slice(1)), max = S.KNOB_MAX[i];
        return { v: s.tracks[track].k[i], min: 0, max, px: i === 0 ? 9 : 4, cycle: i === 0, name: T.knobs[i], show: v => i === 0 ? T.waves[track][v] : String(v), set: v => { draft.tracks[track].k[i] = v; eng.mix(); } };
      }
    }
  }
  const describe = id => { const c = control(id); return c.name + ' ' + c.show(c.v); };
  function nudge(id, d, wrap = false) {
    if (locked()) return;
    const c = control(id), v = c.cycle ? mod(c.v - c.min + d, c.max - c.min + 1) + c.min : wrap && c.v + d > c.max ? c.min : Math.max(c.min, Math.min(c.max, c.v + d));
    if (v === c.v) return;
    pushUndo(); c.set(v); changed(); say(describe(id), 1400);
  }

  // *-*-*-*-*-*-*-*-*-*-*-* transport and live keys *-*-*-*-*-*-*-*-*-*-*-*
  const held = new Map();
  function togglePlay() {
    eng.ensure();
    if (eng.playing) { eng.stop(); armed = false; releaseAll(); }
    else { eng.start(0); if (!sfxEnabled()) say(T.soundOff, 2600); }
  }
  function toggleRec() {
    if (locked()) return;
    armed = !armed; say(armed ? T.recOn : T.recOff, 1200);
    if (armed && !eng.playing) eng.start(0);
  }
  function press(id, row) {
    if (held.has(id)) release(id);
    const t = track;
    if (row < 0 || row >= S.ROWS[t]) return;
    const handle = eng.noteOn(t, row);
    let rec = null;
    if (armed && eng.playing && !listen) {
      const at = eng.now(), q = eng.quantize(at), step = mod(q.n, draft.len);
      pushUndo();
      const note = place(t, step, row, 1);
      if (note) { eng.skipOnce(q.n, t, row); rec = { note, at }; changed(); }
    }
    held.set(id, { t, row, handle, rec });
    if (!rec) say(t === 3 ? T.drums[row] : keyName(cur(), row), 700, false);
  }
  function release(id) {
    const k = held.get(id); if (!k) return;
    held.delete(id); k.handle.off(eng.now());
    if (k.rec && k.t !== 3) { const steps = Math.round((eng.now() - k.rec.at) / eng.dur); if (stretch(k.t, k.rec.note, Math.max(1, steps))) changed(); }
  }
  function releaseAll() { for (const id of [...held.keys()]) release(id); }

  // *-*-*-*-*-*-*-*-*-*-*-* hit testing *-*-*-*-*-*-*-*-*-*-*-*
  const inR = (r, x, y) => r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  // Draft: shelf and press. Listening: shelf, remix, back to mine; in a narrow row the shelf key
  // keeps only its record icon so the two words stay whole.
  // shelf and download become bare icons when the row is narrow or a listened tune needs room
  function actionCells() {
    const a = L.actions, gap = 2, small = a.w < 130, ids = listen ? ['shelf', 'save', 'remix', 'mine'] : ['shelf', 'save', 'press'];
    const bare = id => (id === 'shelf' || id === 'save') && (small || !!listen), nb = ids.filter(bare).length, each = Math.floor((a.w - gap * (ids.length - 1) - nb * 17) / (ids.length - nb));
    let x = a.x;
    return ids.map((id, i) => { const w = bare(id) ? 17 : i === ids.length - 1 ? a.x + a.w - x : each, c = { id, x, y: a.y, w, h: a.h, bare: bare(id) }; x += w + gap; return c; });
  }
  const heartCell = () => listen ? { x: L.plaque.x + L.plaque.w - 25, y: L.plaque.y + 3, w: 22, h: 16 } : null;
  function keyCells() {
    const n = S.ROWS[track], k = L.keys, kw = Math.floor(k.w / n), ox = k.x + Math.floor((k.w - kw * n) / 2);
    return Array.from({ length: n }, (_, i) => ({ row: i, x: ox + i * kw, y: k.y, w: kw, h: k.h }));
  }
  const geom = () => A.gridGeom(L, S.ROWS[track], cur().len);
  function hit(x, y) {
    if (!L) return null;
    if (inR(L.play, x, y)) return { kind: 'play' };
    if (inR(L.rec, x, y)) return { kind: 'rec' };
    const v = L.vinyl; if ((x - v.cx) ** 2 + (y - v.cy) ** 2 <= v.r * v.r) return { kind: 'play' };
    const hc = heartCell(); if (inR(hc, x, y)) return { kind: 'heart' };
    for (const a of actionCells()) if (inR(a, x, y)) return { kind: a.id };
    for (const d of L.dialCells) if (inR(d, x, y)) return d.id === 'undo' || d.id === 'clear' || d.id === 'steps' ? { kind: d.id } : { kind: 'dial', id: d.id };
    if (inR(L.undo, x, y)) return { kind: 'undo' };
    if (inR(L.clear, x, y)) return { kind: 'clear' };
    for (let i = 0; i < 4; i++) if (inR(L.tabCells[i], x, y)) return { kind: 'tab', t: i };
    for (let i = 0; i < 6; i++) if (inR(L.knobCells[i], x, y)) return { kind: 'dial', id: 'k' + i };
    const G = geom();
    if (G.strip && inR(G.strip, x, y + 1)) return { kind: 'page', page: x < G.strip.x + G.strip.w / 2 ? 0 : 1 };
    const col = Math.floor((x - G.x) / G.cw), r = Math.floor((y - G.y) / G.ch);
    if (r >= 0 && r < G.rows && y >= G.y) {
      if (x >= G.gutterX && x < G.x) return { kind: 'gutter', row: G.rows - 1 - r };
      if (col >= 0 && col < G.cols) return { kind: 'cell', step: (G.paged ? page * 16 : 0) + col, row: G.rows - 1 - r };
    }
    for (const k of keyCells()) if (inR(k, x, y)) return { kind: 'key', row: k.row };
    return null;
  }
  const cellAt = (x, y) => { const G = geom(), col = Math.max(0, Math.min(G.cols - 1, Math.floor((x - G.x) / G.cw))), r = Math.floor((y - G.y) / G.ch); return { step: (G.paged ? page * 16 : 0) + col, row: r >= 0 && r < G.rows ? G.rows - 1 - r : -1 }; };

  // *-*-*-*-*-*-*-*-*-*-*-* pointer *-*-*-*-*-*-*-*-*-*-*-*
  const drags = new Map();
  const artXY = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / cssScale, (e.clientY - r.top) / cssScale]; };
  let pressedUi = null;
  cv.addEventListener('pointerdown', e => {
    eng.ensure();
    const [x, y] = artXY(e), t = hit(x, y);
    if (!t) return;
    e.preventDefault(); cv.focus({ preventScroll: true });
    try { cv.setPointerCapture(e.pointerId); } catch {}
    const d = { t, x0: x, y0: y, moved: false };
    drags.set(e.pointerId, d);
    switch (t.kind) {
      case 'key': press(e.pointerId, t.row); break;
      case 'gutter': eng.preview(track, t.row, lastLen[track]); break;
      case 'dial': d.c = control(t.id); d.undo = false; hover = t; break;
      case 'cell': {
        if (locked()) { drags.delete(e.pointerId); break; }
        pushUndo();
        if (track === 3) { const i = noteAt(3, t.step, t.row); d.paint = i >= 0 ? 'erase' : 'draw'; if (i >= 0) notesOf(3).splice(i, 1); else { place(3, t.step, t.row, 1); eng.preview(3, t.row); } d.last = t.step + ':' + t.row; changed(); }
        else {
          const i = noteAt(track, t.step, t.row);
          if (i >= 0) { d.note = notesOf(track)[i]; d.mode = 'tap'; d.grab = t.step; }
          else { d.note = place(track, t.step, t.row, lastLen[track]); d.mode = 'new'; if (d.note) { eng.preview(track, t.row, d.note[2]); changed(); } }
        }
        break;
      }
      default: pressedUi = t.kind;
    }
  }, opt);
  cv.addEventListener('pointermove', e => {
    const [x, y] = artXY(e), d = drags.get(e.pointerId);
    if (!d) {
      if (e.pointerType === 'mouse') { const t = hit(x, y); hover = t; cv.style.cursor = !t ? 'default' : t.kind === 'dial' ? 'ns-resize' : 'pointer'; }
      return;
    }
    if (Math.abs(x - d.x0) + Math.abs(y - d.y0) > 2) d.moved = true;
    const t = d.t;
    if (t.kind === 'key') { const now = hit(x, y); if (now?.kind === 'key' && now.row !== held.get(e.pointerId)?.row) press(e.pointerId, now.row); }
    else if (t.kind === 'dial') {
      if (listen) return;
      const c = d.c, steps = Math.round((d.y0 - y) / c.px), v = Math.max(c.min, Math.min(c.max, c.v + steps));
      if (v !== control(t.id).v) { if (!d.undo) { pushUndo(); d.undo = true; } c.set(v); changed(); say(describe(t.id), 1400); }
    } else if (t.kind === 'cell' && d.paint) {
      const c = cellAt(x, y); if (c.row < 0) return;
      const key = c.step + ':' + c.row; if (key === d.last) return; d.last = key;
      const i = noteAt(3, c.step, c.row);
      if (d.paint === 'erase' && i >= 0) { notesOf(3).splice(i, 1); changed(); }
      if (d.paint === 'draw' && i < 0) { place(3, c.step, c.row, 1); eng.preview(3, c.row); changed(); }
    } else if (t.kind === 'cell' && d.note) {
      const c = cellAt(x, y);
      if (d.mode === 'tap' && c.step === d.grab) return;
      if (stretch(track, d.note, c.step - d.note[0] + 1)) { lastLen[track] = d.note[2]; changed(); }
      if (d.mode === 'tap') d.mode = 'drag';
    }
  }, opt);
  function up(e, cancel) {
    const d = drags.get(e.pointerId); if (!d) return;
    drags.delete(e.pointerId);
    const t = d.t;
    if (t.kind === 'key') return release(e.pointerId);
    if (t.kind === 'dial') { if (!d.moved && !cancel && (d.c.cycle || t.id === 'tempo')) nudge(t.id, t.id === 'tempo' ? 4 : 1, t.id === 'tempo'); else if (!d.moved) say(describe(t.id), 1600); return; }
    if (t.kind === 'cell' && d.note && d.mode === 'tap' && !cancel) { const i = notesOf(track).indexOf(d.note); if (i >= 0) { notesOf(track).splice(i, 1); changed(); } return; }
    if (t.kind === 'cell' && d.note && d.mode === 'new') lastLen[track] = d.note[2];
    pressedUi = null;
    if (cancel) return;
    const [x, y] = artXY(e), again = hit(x, y);
    if (!again || again.kind !== t.kind) return;
    switch (t.kind) {
      case 'play': togglePlay(); break;
      case 'rec': toggleRec(); break;
      case 'tab': setTrack(t.t); break;
      case 'page': page = t.page; pagedAt = performance.now(); break;
      case 'steps': if (!locked()) setLen(draft.len === 16 ? 32 : 16); break;
      case 'undo': doUndo(); break;
      case 'clear': if (!locked()) { pushUndo(); notesOf(track).length = 0; changed(); say(T.cleared(T.tracks[track])); } break;
      case 'shelf': openShelf(); break;
      case 'press': openPress(); break;
      case 'remix': remix(); break;
      case 'mine': backToMine(); break;
      case 'save': download(); break;
      case 'heart': if (listen) vote(listen); break;
    }
  }
  cv.addEventListener('pointerup', e => up(e, false), opt);
  cv.addEventListener('pointercancel', e => up(e, true), opt);
  cv.addEventListener('pointerleave', () => { if (!drags.size) hover = null; }, opt);
  cv.addEventListener('wheel', e => { const [x, y] = artXY(e), t = hit(x, y); if (t?.kind !== 'dial') return; e.preventDefault(); nudge(t.id, e.deltaY < 0 ? 1 : -1); }, { passive: false, signal: abort.signal });

  // *-*-*-*-*-*-*-*-*-*-*-* computer keys *-*-*-*-*-*-*-*-*-*-*-*
  const typing = e => e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
  window.addEventListener('keydown', e => {
    if (typing(e) || e.altKey || !layer.hidden) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); doUndo(); return; }
    if (e.ctrlKey || e.metaKey) return;
    const onButton = e.target?.closest?.('button,a');
    const i = CODES.indexOf(e.code);
    if (i >= 0) { e.preventDefault(); if (!e.repeat) { eng.ensure(); press('k' + e.code, i); } return; }
    if (/^Digit[1-4]$/.test(e.code)) { e.preventDefault(); setTrack(Number(e.code.slice(5)) - 1); return; }
    if (e.code === 'Space' && !onButton) { e.preventDefault(); if (!e.repeat) togglePlay(); return; }
    if (e.code === 'KeyR' && !e.repeat) { e.preventDefault(); eng.ensure(); toggleRec(); return; }
    if (e.code === 'Escape' && !shelfEl.hidden) { closeShelf(); }
  }, opt);
  window.addEventListener('keyup', e => { if (CODES.includes(e.code)) release('k' + e.code); }, opt);
  window.addEventListener('blur', releaseAll, opt);
  const offSfx = onSfxChange(() => { msg = null; });

  // *-*-*-*-*-*-*-*-*-*-*-* the shelf *-*-*-*-*-*-*-*-*-*-*-*
  const shelf = { sort: 'new', items: [], next: null, loading: false, error: false, asking: null, playing: null };
  let device = store(DEVICE);
  if (!device || !/^[A-Za-z0-9_-]{16,64}$/.test(device)) {
    const b = new Uint8Array(16); crypto.getRandomValues(b);
    device = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); store(DEVICE, device);
  }
  async function api(path, body) {
    const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
    let json = null; try { json = await r.json(); } catch {}
    return { ok: r.ok, status: r.status, body: json };
  }
  function placeShelf() {
    if (!L) return;
    const cr = cv.getBoundingClientRect(), rr = root.getBoundingClientRect();
    const area = L.wide ? { x: L.right.x - 1, y: L.right.y - 1, w: L.right.w + 2, h: L.right.h + 2 } : { x: L.M, y: L.dials.y, w: L.W - 2 * L.M, h: L.H - L.M - L.dials.y };
    Object.assign(shelfEl.style, { left: (cr.left - rr.left + area.x * cssScale) + 'px', top: (cr.top - rr.top + area.y * cssScale) + 'px', width: (area.w * cssScale) + 'px', height: (area.h * cssScale) + 'px' });
  }
  const icn = (name, color, cls) => { const s = A.icon(name, color), c = h('canvas', { width: s.width, height: s.height, 'aria-hidden': 'true', class: cls || null }); c.getContext('2d')?.drawImage?.(s, 0, 0); return c; };
  const when = iso => { try { return new Intl.DateTimeFormat(L10, { day: 'numeric', month: 'short' }).format(new Date(iso)).toLocaleLowerCase(L10).replace('.', ''); } catch { return ''; } };
  function renderShelf() {
    const seg = h('div', { class: 'px-seg', role: 'radiogroup', 'aria-label': T.shelfTitle },
      ...[['new', T.newest], ['top', T.top]].map(([id, label]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(shelf.sort === id), onclick: () => { if (shelf.sort !== id) { shelf.sort = id; load(true); } } }, label)));
    const head = h('div', { class: 'jb-shelf-head' }, h('h2', {}, T.shelfTitle), seg, h('button', { class: 'px-btn small ghost', type: 'button', 'aria-label': T.close, onclick: closeShelf }, icn('close', PAL.cr0)));
    const list = h('ol', { class: 'jb-shelf-list' });
    for (const it of shelf.items) {
      if (reported.has(it.id)) continue;
      const ramp = A.labelFor(it.id), disc = A.miniDisc(ramp), dc = h('canvas', { width: disc.width, height: disc.height, 'aria-hidden': 'true' });
      dc.getContext('2d')?.drawImage?.(disc, 0, 0);
      const li = h('li', { class: 'jb-rec' + (shelf.playing === it.id ? ' on' : '') });
      li.style.setProperty('--sl', PAL[ramp.l]); li.style.setProperty('--sd', PAL[ramp.b]); li.style.setProperty('--sh', PAL[ramp.h]);
      if (shelf.asking === it.id) {
        li.append(h('div', { class: 'jb-ask' }, h('span', {}, T.reportAsk),
          h('button', { class: 'px-btn small', type: 'button', onclick: () => report(it) }, T.reportYes),
          h('button', { class: 'px-btn small ghost', type: 'button', onclick: () => { shelf.asking = null; renderShelf(); } }, T.reportNo)));
      } else {
        const by = `${T.by(it.name)}, ${when(it.created)}`.toLocaleLowerCase(L10);
        li.append(
          h('button', { class: 'jb-rec-main', type: 'button', 'aria-label': `${it.title}, ${by}`, onclick: () => playRecord(it) }, dc,
            h('span', { class: 'jb-rec-text' }, h('b', {}, it.title.toLocaleLowerCase(L10), mine.has(it.id) ? h('span', { class: 'jb-tag' }, T.yours) : null, shelf.playing === it.id ? h('span', { class: 'jb-tag' }, T.playingRow) : null), h('small', {}, by))),
          h('button', { class: 'jb-side', type: 'button', 'aria-pressed': String(voted.has(it.id)), 'aria-label': `${T.heart} ${it.hearts}`, onclick: () => vote(it) }, icn('heart', voted.has(it.id) ? PAL.ink1 : PAL.ro3), h('span', {}, String(it.hearts))),
          h('button', { class: 'jb-side jb-flag', type: 'button', 'aria-label': T.report, onclick: () => { shelf.asking = it.id; renderShelf(); } }, icn('flag', PAL.cr2)));
      }
      list.append(li);
    }
    const foot = h('div', { class: 'jb-shelf-foot' });
    if (shelf.loading) foot.append(h('p', { class: 'jb-note' }, T.loading));
    else if (shelf.error) foot.append(h('p', { class: 'jb-note' }, T.offline), h('button', { class: 'px-btn small', type: 'button', onclick: () => load(!shelf.items.length) }, T.retry));
    else if (!shelf.items.length) foot.append(h('p', { class: 'jb-note' }, T.empty));
    else if (shelf.next) foot.append(h('button', { class: 'px-btn small', type: 'button', onclick: () => load(false) }, T.more));
    const scroll = shelfEl.querySelector('.jb-shelf-list')?.scrollTop || 0;
    shelfEl.replaceChildren(head, list, foot);
    list.scrollTop = scroll;
  }
  async function load(reset) {
    if (shelf.loading) return;
    shelf.loading = true; shelf.error = false;
    if (reset) { shelf.items = []; shelf.next = null; }
    renderShelf();
    try {
      const r = await api(`/api/tunes?sort=${shelf.sort}${shelf.next && !reset ? '&cursor=' + shelf.next : ''}`);
      if (!r.ok || !Array.isArray(r.body?.songs)) throw Error('shelf');
      const seen = new Set(shelf.items.map(s => s.id));
      shelf.items.push(...r.body.songs.filter(s => s && typeof s.id === 'string' && !seen.has(s.id)).map(s => ({ ...s, hearts: Math.max(Number(s.hearts) || 0, voted.has(s.id) ? 1 : 0) })));
      shelf.next = r.body.next || null;
    } catch { shelf.error = true; }
    shelf.loading = false;
    if (!dead) renderShelf();
  }
  function openShelf() { placeShelf(); shelfEl.hidden = false; renderShelf(); if (!shelf.items.length || shelf.stale) { shelf.stale = false; load(true); } requestAnimationFrame(() => shelfEl.querySelector('button')?.focus({ preventScroll: true })); }
  function closeShelf() { shelfEl.hidden = true; shelf.asking = null; cv.focus({ preventScroll: true }); }
  async function playRecord(it) {
    eng.ensure();
    try {
      const r = await api('/api/tunes?id=' + encodeURIComponent(it.id));
      if (r.status === 404) { say(T.errors.missing); shelf.items = shelf.items.filter(s => s.id !== it.id); renderShelf(); return; }
      if (!r.ok || !S.validSong(r.body?.song)) { say(T.errors.song); return; }
      releaseAll(); armed = false;
      listen = { id: it.id, title: r.body.title, name: r.body.name, created: r.body.created, hearts: Math.max(it.hearts, Number(r.body.hearts) || 0), song: r.body.song };
      shelf.playing = it.id; page = 0;
      eng.tempo(listen.song.bpm); eng.start(0);
      say(T.now(listen.title.toLocaleLowerCase(L10)), 3000);
      closeShelf();
    } catch { say(T.errors.net); }
  }
  async function vote(it) {
    if (voted.has(it.id)) return;
    voted.add(it.id); remember(HEARTS, voted);
    const bump = x => { for (const o of [x, ...shelf.items.filter(s => s.id === x.id && s !== x)]) o.hearts += 1; };
    bump(it); if (listen && listen.id === it.id && listen !== it) listen.hearts += 1;
    if (!shelfEl.hidden) renderShelf();
    try {
      const r = await api('/api/tunes?action=vote', { id: it.id, device });
      if (!r.ok) throw Error('vote');
    } catch {
      voted.delete(it.id); remember(HEARTS, voted);
      for (const o of [it, ...shelf.items.filter(s => s.id === it.id && s !== it)]) o.hearts = Math.max(0, o.hearts - 1);
      if (listen && listen.id === it.id && listen !== it) listen.hearts = Math.max(0, listen.hearts - 1);
      say(T.errors.slow);
      if (!shelfEl.hidden) renderShelf();
    }
  }
  async function report(it) {
    shelf.asking = null; reported.add(it.id); remember(REPORTED, reported); renderShelf(); say(T.reported);
    if (listen?.id === it.id) backToMine();
    try { await api('/api/tunes?action=report', { id: it.id, device }); } catch {}
  }
  function remix() {
    if (!listen) return;
    undo.push(JSON.stringify(draft));
    draft = S.copy(listen.song); draftTitle = listen.title; const title = listen.title;
    listen = null; shelf.playing = null; changed(); say(T.remixing(title.toLocaleLowerCase(L10)), 2600);
  }
  // the tune on the vinyl (yours, or the one you are listening to) as a WAV file
  let saving = false;
  async function download() {
    if (saving) return;
    saving = true; say(T.saving, 6000);
    try {
      const song = S.copy(cur()), title = (listen ? listen.title : draftTitle) || T.untitled;
      const blob = wavOf(await renderSong(song)), url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = 'dewcade-' + (String(title).toLowerCase().replace(/[^a-z0-9çğıöşü]+/g, '-').replace(/^-+|-+$/g, '') || 'tune') + '.wav';
      document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      say(T.saved, 2000);
    } catch (e) { console.error(e); say(T.saveFailed, 2600); } finally { saving = false; }
  }
  function backToMine() { if (!listen) return; listen = null; shelf.playing = null; eng.tempo(draft.bpm); eng.mix(); say(T.back); if (!shelfEl.hidden) renderShelf(); }

  // *-*-*-*-*-*-*-*-*-*-*-* press to vinyl *-*-*-*-*-*-*-*-*-*-*-*
  function panel(...kids) { const p = h('div', { class: 'px-panel dark', role: 'dialog', 'aria-modal': 'true' }, ...kids); layer.replaceChildren(p); layer.hidden = false; return p; }
  function closeLayer() { layer.hidden = true; layer.replaceChildren(); cv.focus({ preventScroll: true }); }
  function field(label, value, max) {
    const input = h('input', { class: 'px-input', type: 'text', maxlength: String(max), autocomplete: 'off', spellcheck: 'false', value });
    const count = h('small', {}, `${[...value].length}/${max}`);
    input.addEventListener('input', () => {
      const clean = S.filterTyping(input.value).replace(/^\s+/, '').replace(/\s{2,}/g, ' ');
      const cut = [...clean].slice(0, max).join('');
      if (cut !== input.value) input.value = cut;
      count.textContent = `${[...input.value].length}/${max}`;
    });
    return { input, el: h('label', {}, h('span', {}, label, count), input) };
  }
  function openPress() {
    if (listen) return;
    const startName = S.filterTyping(store(NAME) || store('idkname-name') || '').replace(/\s+/g, ' ').trim();
    const ti = field(T.titleL, [...S.filterTyping(draftTitle)].slice(0, S.TITLE_MAX).join(''), S.TITLE_MAX), ni = field(T.nameL, [...startName].slice(0, S.NAME_MAX).join(''), S.NAME_MAX);
    const err = h('p', { class: 'jb-err', role: 'alert' });
    const go = h('button', { class: 'px-btn primary', type: 'submit' }, T.pressGo);
    const form = h('form', { class: 'jb-form' }, ti.el, ni.el, h('p', { class: 'px-keys' }, T.allowed), err, h('div', { class: 'px-actions' }, go, h('button', { class: 'px-btn ghost', type: 'button', onclick: closeLayer }, T.cancel)));
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const title = S.cleanText(ti.input.value, S.TITLE_MAX), name = S.cleanText(ni.input.value, S.NAME_MAX);
      if (!S.textAllowed(title, S.TITLE_MAX) || !S.textAllowed(name, S.NAME_MAX)) { err.textContent = T.errors.text; (title ? ni : ti).input.focus(); return; }
      if (!S.validSong(draft)) { err.textContent = T.errors.song; return; }
      go.disabled = true; go.textContent = T.pressing; err.textContent = '';
      try {
        const r = await api('/api/tunes', { title, name, song: draft });
        if (r.status === 201 && r.body?.id) {
          draftTitle = title; pressedAs = name; store(NAME, name); saveDraft();
          mine.add(r.body.id); remember(MINE, mine);
          shelf.stale = true; shelf.sort = 'new';
          panel(h('div', { class: 'px-art' }, icn('shelf', PAL.go4)), h('h2', {}, T.pressTitle), h('p', {}, T.pressed),
            h('div', { class: 'px-actions' }, h('button', { class: 'px-btn primary', type: 'button', onclick: () => { closeLayer(); openShelf(); } }, T.seeShelf), h('button', { class: 'px-btn ghost', type: 'button', onclick: closeLayer }, T.keep)));
          layer.querySelector('.primary')?.focus();
          say(T.pressed, 3000);
          return;
        }
        err.textContent = r.status === 429 ? T.errors.slow : r.body?.error === 'words' ? T.errors.words : r.body?.error === 'invalid song' ? T.errors.song : r.status === 400 ? T.errors.text : T.errors.net;
      } catch { err.textContent = T.errors.net; }
      go.disabled = false; go.textContent = T.pressGo;
    });
    form.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); closeLayer(); } });
    panel(h('h2', {}, T.pressTitle), form);
    requestAnimationFrame(() => (ti.input.value ? ni.input : ti.input).focus());
  }

  // *-*-*-*-*-*-*-*-*-*-*-* drawing *-*-*-*-*-*-*-*-*-*-*-*
  let raf = 0, last = 0, rot = 0, spin = 0, peak = 0, dead = false, clock = 0;
  function lcdText() {
    const now = performance.now();
    if (msg && now < msg.until) return msg.text;
    if (hover?.kind === 'dial') return describe(hover.id);
    if (hover?.kind === 'tab') return T.tracks[hover.t] + ' ' + T.waves[hover.t][cur().tracks[hover.t].k[0]];
    if (hover && T.dial[hover.kind]) return T.dial[hover.kind];
    if (hover && T[hover.kind] && typeof T[hover.kind] === 'string') return T[hover.kind];
    if (hover && 'row' in hover && hover.row >= 0) {
      const name = track === 3 ? T.drums[hover.row] : keyName(cur(), hover.row);
      return hover.kind === 'cell' ? `${name} ${T.step} ${hover.step + 1}` : name;
    }
    if (!sfxEnabled()) return T.soundOff;
    if (armed && eng.playing) return T.recording;
    if (listen) return T.now(listen.title.toLocaleLowerCase(L10));
    const p = eng.position();
    if (p) return `${T.playing} ${Math.floor(p.step / 16) + 1}.${Math.floor((p.step % 16) / 4) + 1}.${(p.step % 4) + 1}`;
    return T.hello;
  }
  function drawGrid(s, pos, sounding) {
    const G = geom(), ramp = A.TC[track], notes = s.tracks[track].n, first = G.paged ? page * 16 : 0, rows = G.rows;
    for (let c = 0; c < G.cols; c++) {
      const step = first + c, beat = Math.floor(step / 4) % 2, head = pos && pos.step === step;
      for (let r = 0; r < rows; r++) {
        const row = rows - 1 - r, root = track < 3 && S.isRoot(s, row);
        rect(ctx, G.x + c * G.cw + 1, G.y + r * G.ch + 1, G.cw - 1, G.ch - 1, head ? (root ? 'nt3' : 'nt2') : root ? ramp.d : beat ? 'ink2' : 'ink1');
        if (!head && G.cw > 4 && G.ch > 4) rect(ctx, G.x + c * G.cw + 1, G.y + r * G.ch + 1, G.cw - 1, 1, root ? ramp.m : beat ? 'mt0' : 'ink2');
      }
      if (step % 4 === 0) rect(ctx, G.x + c * G.cw, G.y, 1, G.ch * rows, 'nt1');
    }
    for (const n of notes) {
      const [st, row, l] = n;
      if (st + l <= first || st >= first + G.cols) continue;
      const a = Math.max(st, first), b = Math.min(st + l, first + G.cols);
      const x = G.x + (a - first) * G.cw + 1, y = G.y + (rows - 1 - row) * G.ch + 1, w = (b - a) * G.cw - 1, hh = G.ch - 1;
      const on = pos && pos.step >= st && pos.step < st + l, fresh = on && pos.step === st && pos.frac < 0.5;
      rect(ctx, x, y, w, hh, on ? ramp.h : ramp.l);
      rect(ctx, x, y, w, 1, on ? 'cr0' : ramp.h);
      if (hh > 3) rect(ctx, x, y + hh - 1, w, 1, ramp.b);
      if (a === st) rect(ctx, x, y, 1, hh, on ? 'cr0' : ramp.h);
      if (fresh) { rect(ctx, x - 1, y - 1, w + 2, 1, 'cr0'); rect(ctx, x - 1, y + hh, w + 2, 1, 'cr0'); }
    }
    // gutter: the computer key that plays each row
    for (let r = 0; r < rows; r++) {
      const row = rows - 1 - r, root = track < 3 && S.isRoot(s, row), y = G.y + r * G.ch;
      if (G.ch >= 10) A.say(ctx, keyLabels[row] || '', G.gutterX + 1, y + Math.floor((G.ch - 9) / 2), root ? ramp.h : 'pu3');
      else if (root) rect(ctx, G.gutterX + 2, y + 2, 3, G.ch - 3, ramp.l);
    }
    if (G.strip) {
      const st = G.strip, cw = Math.floor(st.w / s.len);
      for (let i = 0; i < s.len; i++) {
        const has = notes.some(n => n[0] <= i && i < n[0] + n[2]), head = pos && pos.step === i, inPage = Math.floor(i / 16) === page;
        rect(ctx, st.x + i * cw, st.y, cw - 1, 4, head ? 'cr0' : has ? (inPage ? ramp.l : ramp.b) : inPage ? 'ink2' : 'ink1');
      }
      rect(ctx, st.x + page * 16 * cw, st.y + 5, 16 * cw - 1, 1, 'go3');
    }
    void sounding;
  }
  const keyName = (s, row) => NOTES[(track === 2 ? S.chordOf(s, row)[0] : S.midiOf(s, track, row)) % 12];
  function drawKeys(s, sounding) {
    const ramp = A.TC[track], lit = new Set(), cells = keyCells();
    // note names only when every one of them fits, so no key is left blank
    const names = track < 3 && cells.every(k => A.textW(keyName(s, k.row)) <= k.w - 3);
    for (const k of held.values()) if (k.t === track) lit.add(k.row);
    for (const e of sounding) if (e.t === track) lit.add(e.row);
    for (const k of cells) {
      const on = lit.has(k.row), x = k.x, y = k.y + (on ? 1 : 0), w = k.w - 1, hh = k.h - (on ? 1 : 0), cx = x + Math.floor(w / 2);
      if (track === 3) {
        rect(ctx, x, k.y, w, k.h, 'ink0'); rect(ctx, x + 1, y + 1, w - 2, hh - 3, on ? ramp.h : ramp.b); rect(ctx, x + 1, y + 1, w - 2, 1, on ? 'cr0' : ramp.l);
        if (!on) rect(ctx, x + 1, y + hh - 2, w - 2, 1, ramp.m);
        A.say(ctx, A.fit(T.drums[k.row], w - 4), cx, y + 3, on ? 'ink1' : 'go4', { align: 'center' });
        if (hh >= 22) A.say(ctx, keyLabels[k.row], cx, y + hh - 11, on ? 'ink1' : 'go1', { align: 'center' });
        continue;
      }
      const root = S.isRoot(s, k.row);
      rect(ctx, x, k.y, w, k.h, 'ink1');
      rect(ctx, x + 1, y, w - 2, hh - 1, on ? ramp.h : 'cr0');
      rect(ctx, x + w - 2, y, 1, hh - 1, on ? ramp.l : 'cr2');
      rect(ctx, x + 1, y + hh - 4, w - 2, 3, on ? ramp.l : root ? ramp.l : 'cr2');
      if (!on) rect(ctx, x + 1, k.y + k.h - 1, w - 2, 1, 'wd1');
      if (w >= 7 && hh >= 20) A.say(ctx, keyLabels[k.row] || '', cx, y + hh - 15, root ? ramp.b : 'wd3', { align: 'center' });
      if (names && hh >= 30) A.say(ctx, keyName(s, k.row), cx, y + 2, on ? 'ink1' : 'wd2', { align: 'center' });
    }
  }
  function draw(t, level) {
    const s = cur(), pos = eng.position(), sounding = eng.sounding();
    if (!bg) bg = A.background(L, T.dial);
    ctx.drawImage(bg, 0, 0);
    A.drawTubes(ctx, L, path, t, level, still);
    // the record, the arm and the meters
    const label = listen ? A.labelFor(listen.id) : A.TC[0];
    A.drawVinyl(ctx, L.vinyl, rot, label, eng.playing);
    for (const v of L.vu) A.drawVU(ctx, v, level, peak);
    // plaque
    const p = L.plaque, hc = heartCell(), textW = p.w - 8 - (hc ? hc.w + 2 : 0);
    const title = listen ? listen.title : (draftTitle || T.untitled);
    A.say(ctx, A.fit(A.norm(title, lang), textW), p.x + 4, p.y + 2, 'ink1');
    A.say(ctx, A.fit(A.norm(listen ? T.by(listen.name) : pressedAs ? T.by(pressedAs) : T.notPressed, lang), textW), p.x + 4, p.y + 11, 'go1');
    if (hc) A.drawKey(ctx, hc, { iconName: 'heart', label: String(listen.hearts), tone: voted.has(listen.id) ? 'rose' : 'cream', pressed: pressedUi === 'heart' });
    // transport
    const blink = armed && Math.floor(t * 3) % 2 === 0;
    A.drawRound(ctx, L.play, 'play', { pressed: pressedUi === 'play', lit: eng.playing, iconName: eng.playing ? 'stop' : 'play' });
    A.drawRound(ctx, L.rec, 'rec', { pressed: pressedUi === 'rec', lit: armed && (blink || !eng.playing), blink: armed, iconName: 'rec' });
    A.drawLCD(ctx, L.lcd, A.norm(lcdText(), lang), t, still);
    // dials on the wood
    const capC = L.wide ? 'wd5' : 'pu4', shade = L.wide ? 'wd0' : 'ink0';
    for (const d of L.dialCells) {
      const cy = d.y + Math.floor(d.h / 2), tx = d.x + 17, tw = d.w - 18;
      const hot = hover?.id === d.id || [...drags.values()].some(g => g.t.id === d.id);
      if (d.id === 'undo' || d.id === 'clear') { A.drawKey(ctx, { x: d.x + 1, y: d.y + 1, w: d.w - 3, h: d.h - 2 }, { iconName: d.id, label: T.dial[d.id], tone: 'chrome', pressed: pressedUi === d.id, off: !!listen }); continue; }
      let value;
      if (d.id === 'steps') { A.drawSwitch(ctx, d.x + 8, cy, s.len === 32, GOLD); value = String(s.len); }
      else { const c = control(d.id); A.drawDial(ctx, d.x + 7, cy, (c.v - c.min) / (c.max - c.min), GOLD, { hot }); value = d.id === 'tempo' ? String(c.v) : c.show(c.v); }
      A.say(ctx, A.fit(T.dial[d.id], tw), tx, d.y + 1, capC, { shadow: shade });
      A.say(ctx, A.fit(A.norm(value, lang), tw), tx, d.y + 10, 'cr0', { shadow: shade });
    }
    // actions
    for (const a of actionCells()) A.drawKey(ctx, a, { iconName: a.id === 'mine' ? 'back' : a.id, label: a.bare ? '' : T[a.id], tone: a.id === 'press' ? 'gold' : a.id === 'remix' ? 'rose' : 'cream', pressed: pressedUi === a.id });
    // tabs with a light that blinks when the track plays
    const busy = new Set(sounding.map(e => e.t));
    for (let i = 0; i < 4; i++) A.drawTab(ctx, L.tabCells[i], T.tracks[i], A.TC[i], { on: i === track, led: busy.has(i) });
    // synth knobs for the selected track
    const tr = s.tracks[track];
    for (let i = 0; i < 6; i++) {
      const k = L.knobCells[i], hot = hover?.id === 'k' + i || [...drags.values()].some(g => g.t.id === 'k' + i);
      A.drawDial(ctx, k.x + Math.floor(k.w / 2), k.y + 8, tr.k[i] / S.KNOB_MAX[i], A.TC[track], { hot, off: !!listen && false });
    }
    if (L.scope) A.drawScope(ctx, L.scope, eng.scope() || fakeScope(sounding, t), A.TC[track]);
    if (L.undo) { A.drawKey(ctx, L.undo, { iconName: 'undo', tone: 'chrome', pressed: pressedUi === 'undo', off: !!listen }); A.drawKey(ctx, L.clear, { iconName: 'clear', tone: 'chrome', pressed: pressedUi === 'clear', off: !!listen }); }
    drawGrid(s, pos, sounding);
    drawKeys(s, sounding);
  }
  // With the sound off the scope still draws the notes as gentle waves.
  const fake = new Float32Array(256);
  function fakeScope(sounding, t) {
    const on = sounding.filter(e => e.t !== 3).length;
    for (let i = 0; i < fake.length; i++) fake[i] = on ? Math.sin(i / 256 * Math.PI * 2 * (3 + on) + t * 0.0) * 0.12 * Math.min(3, on) : 0;
    return fake;
  }
  function frame(ts) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    if (!L) resize();
    if (!L) return;
    const dt = Math.min(0.05, Math.max(0, (ts - last) / 1000) || 0); last = ts; clock += dt;
    spin += ((eng.playing && !still ? 3.49 : 0) - spin) * Math.min(1, dt * 3);
    rot = (rot + spin * dt) % (Math.PI * 2);
    const lv = eng.level(); peak = Math.max(lv, peak - dt * 0.5);
    const pos = eng.position(); if (pos) resumeAt = pos.n + 1;
    // a paged 32 step grid follows the playhead unless a page was just picked
    if (pos && cur().len === 32 && performance.now() - pagedAt > 3000 && geom().paged) page = Math.floor(pos.step / 16);
    draw(clock, lv);
  }
  resize();
  raf = requestAnimationFrame(frame);
  // Automated browsers (playtests) can look inside; people never see this.
  if (typeof navigator !== 'undefined' && navigator.webdriver) root.jukebox = { engine: eng, state: () => ({ draft, listen, track, armed, page, len: cur().len, undo: undo.length }), layout: () => L, scale: () => cssScale, hit: (x, y) => hit(x, y), keyCells, geom, actionCells };

  return {
    destroy() { dead = true; cancelAnimationFrame(raf); clearTimeout(dirtyTimer); store(DRAFT, JSON.stringify({ song: draft, title: draftTitle, pressedAs })); abort.abort(); offSfx(); ro?.disconnect(); eng.destroy(); container.replaceChildren(); },
    pause() { wasPlaying = eng.playing; releaseAll(); if (eng.playing) eng.stop(); },
    resume() { last = performance.now(); if (wasPlaying && !eng.playing) eng.start(resumeAt); wasPlaying = false; },
    snapshot() { return { song: S.copy(draft), title: draftTitle, track }; }
  };
}
