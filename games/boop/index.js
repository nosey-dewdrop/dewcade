// boop: a nose-boop rally on a lily pond at dusk. Host-authoritative: the host
// simulates (games/boop/core.js), the guest sends only its critter position and
// renders validated snapshots. Solo play is with a bot partner or opponent.
import { PAL, text, rect, crisp, reducedMotion } from '../common/pixel.js';
import { sfx } from '../common/sfx.js';
import { overlay, best, theme, h } from '../common/screens.js';
import * as C from './core.js';
import * as A from './art.js';

const STR = {
  en: {
    who: "who's playing?", coop: 'co-op rally', coopDesc: 'one rally, shared hearts. the pond gets darker as you go.',
    versus: 'versus', versusDesc: 'first to 7. a turtle drifts in the middle.', bot: 'bot', diffs: { easy: 'easy', normal: 'normal', hard: 'hard' },
    partner: 'moss the frog plays with you.', withFriend: n => `playing with ${n}`, start: 'start', watching: 'you are watching',
    resumeKeys: 'p or esc to come back', keysL: 'w s or ↑ ↓ to move, boop off-centre to angle, p to pause', keysP: 'a d or ← → to move, boop off-centre to angle, p to pause',
    keysTouch: 'drag along the dock to move, boop off-centre to angle', rally: 'rally', level: n => `lv ${n}`,
    stages: ['golden hour', 'dusk', 'evening', 'night', 'lantern night'], levelUp: n => `level ${n}`,
    gateIn: 'the reeds drift in', gateNarrow: 'the gap narrows', gateHop: 'watch the lanterns', heartUp: '+1 ♥',
    paused: 'paused', pause: 'pause', you: 'you', host: 'host', friend: 'friend',
    restTitle: 'the rally rests', restLabel: 'returns together', reached: (s, n) => `reached ${s}, longest clean streak ${n}`, newBadges: 'new badges',
    win: 'you win!', lose: n => `${n} wins`, firstTo: 'first to 7, and it was you', nextTime: 'one more match?', longRally: n => `longest rally ${n}`, newBestRally: 'new best rally!', bestRally: n => `best rally ${n}`,
    again: 'play again', dock: 'drag here', newAch: a => `★ ${a} (new)`,
    ach: { ten: 'ten together', night: 'night swim', fifty: 'fifty boops', clean: 'no splash for 20', win: 'first win', shutout: 'clean sheet', long: 'long rally (20+)' },
    aria: 'boop: lily pond rally'
  },
  tr: {
    who: 'kim oynuyor?', coop: 'ortak ralli', coopDesc: 'tek ralli, ortak kalpler. oynadıkça göl kararır.',
    versus: 'karşılıklı', versusDesc: "7'ye ilk varan kazanır. ortada bir kaplumbağa süzülür.", bot: 'bot', diffs: { easy: 'kolay', normal: 'normal', hard: 'zor' },
    partner: 'kurbağa moss seninle oynar.', withFriend: n => `${n} ile oynuyorsun`, start: 'başla', watching: 'izliyorsun',
    resumeKeys: 'dönmek için p ya da esc', keysL: 'w s veya ↑ ↓ ile hareket, açı için kenarla dokun, p ile mola', keysP: 'a d veya ← → ile hareket, açı için kenarla dokun, p ile mola',
    keysTouch: 'iskelede sürükle, açı için kenarla dokun', rally: 'ralli', level: n => `sv ${n}`,
    stages: ['altın saat', 'alacakaranlık', 'akşam', 'gece', 'fener gecesi'], levelUp: n => `seviye ${n}`,
    gateIn: 'sazlar süzülüyor', gateNarrow: 'aralık daralıyor', gateHop: 'fenerlere bak', heartUp: '+1 ♥',
    paused: 'mola', pause: 'mola', you: 'sen', host: 'oda sahibi', friend: 'arkadaş',
    restTitle: 'ralli dinleniyor', restLabel: 'birlikte vuruş', reached: (s, n) => `${s} vaktine vardınız, en uzun temiz seri ${n}`, newBadges: 'yeni rozetler',
    win: 'kazandın!', lose: n => `${n} kazandı`, firstTo: '7 sayıya ilk sen vardın', nextTime: 'bir maç daha?', longRally: n => `en uzun ralli ${n}`, newBestRally: 'yeni ralli rekoru!', bestRally: n => `ralli rekoru ${n}`,
    again: 'tekrar', dock: 'buradan sürükle', newAch: a => `★ ${a} (yeni)`,
    ach: { ten: 'birlikte on', night: 'gece yüzüşü', fifty: 'elli boop', clean: '20 vuruş sıçramasız', win: 'ilk galibiyet', shutout: 'gol yemeden', long: 'uzun ralli (20+)' },
    aria: 'boop: nilüfer gölü rallisi'
  }
};

const CSS = `
.boop{position:absolute;inset:0;display:flex;flex-direction:column;gap:calc(var(--u)*2);padding:calc(var(--u)*2);color:var(--cr0);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
.boop-hud{display:flex;align-items:center;gap:calc(var(--u)*2);flex:none;min-height:44px}
.boop-hud .px-plate{white-space:nowrap}
.boop-hud .px-plate small{color:var(--g4);opacity:.8}
.boop-hud .px-btn{min-width:44px}
.boop-sp{flex:1}
.boop-hearts{display:inline-flex;gap:calc(var(--u)*1);align-items:center;align-self:center}
.boop-icon{image-rendering:pixelated;display:block}
#boop-pause .boop-icon{width:calc(var(--u)*5);height:calc(var(--u)*7)}
.boop-hearts .boop-icon{width:calc(var(--u)*7);height:calc(var(--u)*6)}
.boop-score.bump b{animation:px-pop .25s steps(3)}
.boop-hearts.hurt{animation:boop-hurt .4s steps(4)}
@keyframes boop-hurt{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
@media (prefers-reduced-motion:reduce){.boop-hearts.hurt,.boop-score.bump b{animation:none}}
.boop-stage{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden;background:var(--ink0);touch-action:none}
.boop-stage canvas.boop-cv{display:block;image-rendering:pixelated;touch-action:none}
.boop-pad{position:relative;flex:none;height:84px;touch-action:none;background:var(--wd2);clip-path:var(--step);box-shadow:inset 0 0 0 var(--u) var(--ink1),inset 0 calc(var(--u)*3) 0 var(--u) var(--wd3),inset 0 calc(var(--u)*-3) 0 var(--u) var(--wd1);display:grid;place-items:center;color:var(--wd5);font-size:18px}
.boop-pad::before{content:"";position:absolute;left:12px;right:12px;top:50%;height:calc(var(--u)*2);background:var(--wd1);box-shadow:0 var(--u) 0 var(--wd3)}
.boop-pad span{position:relative;margin-top:44px;opacity:.85}
.boop-pad.used span{visibility:hidden}
.boop-knob{position:absolute;top:50%;width:calc(var(--u)*26);height:calc(var(--u)*24);margin:calc(var(--u)*-13) 0 0 calc(var(--u)*-13)}
.boop-knob canvas{display:block;width:100%;height:100%;image-rendering:pixelated}
.boop .px-art canvas.boop-art{width:120px;height:112px}
@media (max-width:640px){.boop .px-art canvas.boop-art{width:90px;height:84px}}
.boop-bot{display:flex;align-items:center;justify-content:center;gap:calc(var(--u)*3);margin:calc(var(--u)*2) 0;font-size:18px}
.boop-bot[hidden]{display:none}
.boop-ach{display:flex;flex-wrap:wrap;justify-content:center;gap:calc(var(--u)*2);margin:calc(var(--u)*2) 0}
.boop-ach small{flex-basis:100%;font-size:16px;opacity:.75}
.boop-ach span{background:var(--go3);color:var(--ink1);padding:var(--u) calc(var(--u)*3) calc(var(--u)*2);clip-path:var(--step);font-size:17px}
@media (max-width:560px){.boop-mode{display:none}.boop-hud .px-plate{padding-left:calc(var(--u)*3);padding-right:calc(var(--u)*3)}}
@media (max-width:360px){.boop-hearts .boop-icon{width:calc(var(--u)*5);height:calc(var(--u)*4)}}
`;

const ACH_KEY = 'dewcade-boop-ach-v1';
const SUB = 1 / 120;

export function mount(container, { lang = 'en', onResult = () => {}, session = null, initialState = null, onQuit = null, theme: th = null } = {}) {
  const T = STR[lang === 'tr' ? 'tr' : 'en'];
  const abort = new AbortController(), opt = { signal: abort.signal };
  const info = () => session?.info() || { role: null, me: 0, connected: false, names: [] };
  const guest = () => info().role === 'guest' || info().role === 'watch';
  const watching = () => info().role === 'watch';
  const seat = () => info().role === 'guest' ? 1 : 0;
  const online = () => !!info().connected;
  const typing = e => e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
  const still = reducedMotion();
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  // ---- DOM ----------------------------------------------------------------
  const icon = (spr, label) => { const c = document.createElement('canvas'); c.className = 'boop-icon'; c.width = spr.width; c.height = spr.height; c.getContext('2d')?.drawImage?.(spr, 0, 0); if (label) c.setAttribute('aria-hidden', 'true'); return c; };
  const I = A.icons();
  const modeName = h('span', {}, T.coop), stageName = h('small', {}, T.stages[0]);
  const modePlate = h('div', { class: 'px-plate boop-mode' }, modeName, stageName);
  const scoreLabel = h('span', { class: 'boop-label' }, T.rally), scoreValue = h('b', {}, '0');
  const scoreOther = h('span', { class: 'boop-label' });
  const scorePlate = h('div', { class: 'px-plate boop-score', id: 'boop-score', 'aria-live': 'polite' }, scoreLabel, scoreValue, scoreOther);
  const hearts = h('div', { class: 'px-plate boop-hearts', role: 'img' });
  const pauseBtn = h('button', { class: 'px-btn small', type: 'button', id: 'boop-pause', 'aria-label': T.pause }, icon(I.pause, true));
  const hud = h('div', { class: 'boop-hud' }, modePlate, scorePlate, hearts, h('span', { class: 'boop-sp' }), pauseBtn);
  const cv = h('canvas', { class: 'boop-cv', width: 320, height: 180, tabindex: '0', 'aria-label': T.aria });
  const stage = h('div', { class: 'boop-stage' }, cv);
  const knobArt = document.createElement('canvas'); knobArt.width = 26; knobArt.height = 24;
  { const k = knobArt.getContext('2d'); if (k?.fillRect) { crisp(k); A.critter(k, seat(), 13, 13, { t: 0, axis: 'v', face: [0, 1], mood: 'happy' }); } }
  const knob = h('i', { class: 'boop-knob', 'aria-hidden': 'true' }, knobArt);
  const pad = h('div', { class: 'boop-pad', 'aria-hidden': 'true', hidden: !coarse }, knob, h('span', {}, T.dock));
  const root = h('div', { class: 'boop' }, h('style', {}, CSS), hud, stage, pad);
  theme(root, th || [PAL.te0, PAL.te2, PAL.te3, PAL.te4, PAL.te5]);
  container.replaceChildren(root);
  const ctx = crisp(cv.getContext('2d'));
  const ov = overlay(stage, { lang });


  // ---- state ------------------------------------------------------------------
  let s = C.create('rally', 'normal');
  if (!guest() && initialState && C.valid(initialState) && (initialState.phase === 'play' || initialState.phase === 'serve')) { s = structuredClone(initialState); s.paused = true; }
  let pick = { mode: s.mode, diff: s.diff };
  let bot = C.makeBot(s.mode === 'rally' ? 'partner' : s.diff, 1);
  let clock = 0, myP = s.p[seat()], kv = 0, pointerY = null, inputAt = 0, sendAt = 0, lastPhase = s.phase, sysPaused = false;
  let raf = 0, last = 0, anim = 0, dead = false, hitstop = 0, seen = s.n, overAt = s.phase === 'over' ? 0 : -1, shown = '', reported = false, snapAge = 0;
  const prevP = [s.p[0], s.p[1]], pv = [0, 0];
  const keys = new Set();

  // ---- layout ---------------------------------------------------------------------
  let lay = A.layout(320, 180, false, seat() === 1), bg = null, bgKey = '', fg = null, prevBg = null, fade = 1, si = A.stageFor(s.mode, s.level), cssScale = 1;
  function layout() {
    const r = stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!r.width || !r.height) return;
    const bw = Math.floor(r.width * dpr), bh = Math.floor(r.height * dpr), port = r.height > r.width * 1.12;
    const [minW, minH, maxW, maxH] = port ? [152, 300, 240, 420] : [288, 168, 420, 240];
    let k = 1; for (let i = 12; i >= 1; i--) if (Math.floor(bw / i) >= minW && Math.floor(bh / i) >= minH) { k = i; break; }
    const NW = Math.min(maxW, Math.max(minW, Math.floor(bw / k))), NH = Math.min(maxH, Math.max(minH, Math.floor(bh / k)));
    let cw = NW * k / dpr, ch = NH * k / dpr;
    const fit = Math.min(1, r.width / cw, r.height / ch); cw *= fit; ch *= fit;   // too-small boxes: shrink, never overflow
    cv.width = NW; cv.height = NH; cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    cssScale = cw / NW;
    crisp(ctx);
    lay = A.layout(NW, NH, port, seat() === 1);
    bgKey = ''; pad.hidden = !coarse || !port;
  }
  function ensureBg() {
    const key = `${lay.NW}x${lay.NH}${lay.port ? 'p' : 'l'}${si}`;
    if (key === bgKey) return;
    const fresh = !bgKey || !bg || bg.width !== lay.NW || bg.height !== lay.NH;
    prevBg = fresh ? null : bg; fade = fresh ? 1 : 0;
    bg = A.background(lay, si); fg = A.foreground(lay, si); bgKey = key;
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => layout()) : null;
  ro?.observe(stage);
  window.addEventListener('resize', layout, opt);
  layout();

  // ---- effects ------------------------------------------------------------------------
  const parts = [], rings = [], pops = [], trail = [];
  const crit = [0, 1].map(() => ({ sq: 0, nose: 0, blink: 0, next: 1 + Math.random() * 3, mood: 'idle', moodT: 0, hop: 0 }));
  let shake = 0, gateAppear = s.gate.on ? 1 : 0, wob = 0, wobY = 0, turtleSpin = 0, scoreBump = 0, flash = 0;
  const burst = (x, y, n, colors, sp = 50, g = 0, life = .45, size = 2) => { if (still) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (.4 + Math.random() * .8); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - g * .3, g, life: life * (.6 + Math.random() * .6), max: life, colors, size }); } };
  const ringAt = (x, y, c, max = 10, speed = 36) => rings.push({ x, y, r: 1, max, c, speed });
  const stars = [];   // two-frame impact stars at the point of contact
  const star = (x, y, big = false) => stars.push({ x, y, t: 0, big });
  const pop = (str, x, y, o = {}) => pops.push({ str, x, y, t: 0, dur: o.dur || 1.1, c: o.c || 'cr0', scale: o.scale || 1, font: o.font || 'sign', sub: o.sub || null });
  const mood = (i, m, t = 1.2) => { crit[i].mood = m; crit[i].moodT = t; };
  const scr = (x, y) => lay.S(x, y);
  const voice = i => i ? -5 : 0;

  function fx(e) {
    const [x, y] = scr(e.x, e.y), st = A.STAGES[si];
    switch (e.k) {
      case 'hit': {
        const c = crit[e.i]; c.sq = 1; c.nose = .12;
        const sp = Math.hypot(s.vx, s.vy);
        burst(x, y, 9, e.i ? ['cr0', 'te5', 'te4', 'te3'] : ['cr0', 'ro4', 'ro3', 'ro2'], 55 + sp * .2);
        star(x, y, sp > 200); ringAt(x, y, e.i ? 'te4' : 'ro4', 9, 60);
        if (sp > 215 || s.rally % 5 === 0) { const [mx, my] = scr(C.L / 2, C.W / 2), d = Math.hypot(mx - x, my - y) || 1; pop('boop!', x + (mx - x) / d * 22, y + (my - y) / d * 22 - 6, { c: e.i ? 'te5' : 'ro4', dur: .6 }); }
        sfx.hit(voice(e.i) + Math.min(9, Math.floor(s.rally / 3)));
        if (sp > 230 && !still) { hitstop = .05; shake = Math.max(shake, .1); flash = .05; }
        trail.length = 0; break;
      }
      case 'wall': burst(x, y, 5, ['cr1', 'te5', 'te4'], 40, 120, .35); ringAt(x, y, 'te4', 6, 30); sfx.bump(7); ballSq = { t: .08, a: lay.port ? 'v' : 'h' }; break;
      case 'gate': wob = .4; wobY = e.y; burst(x, y, 9, ['lf5', 'lf4', 'lf3', 'wd3'], 45, 40, .6); star(x, y); pop('!', x, y - 16, { c: 'go4', dur: .5, scale: 2 }); sfx.bump(-5); mood(e.i, 'oops', .6); break;
      case 'flick': burst(x, y, 3, ['lf4', 'lf3'], 25); sfx.pop(-7); break;
      case 'pass': {
        scoreBump = .25;
        if (s.gate.on) { for (const gy of [s.gate.c - s.gate.w / 2, s.gate.c + s.gate.w / 2]) { const [gx, gy2] = scr(C.L / 2, gy); burst(gx, gy2 - 7, 3, ['go4', 'go3'], 25); } sfx.tick(12); }
        break;
      }
      case 'level': {
        const [cx, cy] = scr(C.L / 2, C.W / 2);
        const sub = s.level === 2 ? T.gateIn : (s.level === 4 || (s.level >= 6 && s.level % 2 === 0)) ? T.gateHop : T.gateNarrow;
        pop(String(s.score), cx, cy - 26, { scale: 3, dur: 1.8, c: 'go4', sub: [T.levelUp(s.level), sub] });
        burst(cx, cy - 10, 18, ['go4', 'ro4', 'cr0', 'te4'], 80, 40, .8);
        sfx.great(); mood(0, 'happy', 1.4); mood(1, 'happy', 1.4); break;
      }
      case 'heart': { const banner = pops.findLast?.(p => Array.isArray(p.sub)); if (banner) banner.sub.push(T.heartUp); else { const [cx, cy] = scr(C.L / 2, C.W / 2); pop(T.heartUp, cx, cy, { c: 'ro4', dur: 1.4 }); } setTimeout(() => !dead && sfx.coin(), 250); break; }
      case 'miss': {
        ringAt(x, y, 'cr1', 16, 30); ringAt(x, y, 'te4', 10, 22); burst(x, y, 16, ['cr0', 'te5', 'te4', 'te3'], 80, 160, .7);
        splash = { x, y, t: 0 };
        if (!still) shake = .22;
        mood(e.i, s.mode === 'versus' ? 'sad' : 'oops', 1.3); mood(1 - e.i, s.mode === 'versus' ? 'happy' : 'oops', 1);
        lastMiss = e.i; sfx.back(-7); trail.length = 0; break;
      }
      case 'serve': sfx.pop(voice(s.serve)); break;
      case 'bump': turtleSpin = .4; burst(x, y, 5, ['lf4', 'lf3', 'go4'], 35); sfx.place(-5); break;
      case 'over': {
        overAt = anim;
        if (s.mode === 'versus') { const w = e.i; mood(w, 'happy', 99); mood(1 - w, 'sad', 99); setTimeout(() => { if (!dead) (w === seat() ? sfx.win() : sfx.lose()); }, 500); }
        else { mood(0, 'sad', 1.2); mood(1, 'sad', 1.2); setTimeout(() => { if (!dead) sfx.lose(-5); }, 400); }
        if (!guest()) report();
        break;
      }
    }
  }
  let ballSq = { t: 0, a: 'h' }, splash = null, lastMiss = 0;

  // ---- input ----------------------------------------------------------------------------------
  const AXIS = { l: { ArrowUp: -1, w: -1, W: -1, ArrowDown: 1, s: 1, S: 1 }, p: { ArrowLeft: -1, a: -1, A: -1, ArrowRight: 1, d: 1, D: 1 } };
  window.addEventListener('keydown', e => {
    if (typing(e) || watching()) return;
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (s.phase === 'play' || s.phase === 'serve') { e.preventDefault(); togglePause(); } return; }
    if (e.key in AXIS.l || e.key in AXIS.p) { e.preventDefault(); keys.add(e.key); }
  }, opt);
  window.addEventListener('keyup', e => keys.delete(e.key), opt);
  window.addEventListener('blur', () => { keys.clear(); if (!guest() && (s.phase === 'play' || s.phase === 'serve') && !s.paused) { s.paused = true; broadcast(); } }, opt);
  const canMove = () => !watching() && (s.phase === 'play' || s.phase === 'serve') && !s.paused;
  function pointerToY(e, viaPad) {
    const r = cv.getBoundingClientRect(); if (!r.width) return null;
    const sx = (e.clientX - r.left) / r.width * lay.NW, sy = (e.clientY - r.top) / r.height * lay.NH;
    if (viaPad && !lay.port) return null;
    return lay.toY(sx, sy);
  }
  const aim = (e, viaPad) => { if (!canMove()) return; const y = pointerToY(e, viaPad); if (y != null && Number.isFinite(y)) pointerY = y; };
  stage.addEventListener('pointerdown', e => { if (e.target !== cv) return; if (e.pointerType !== 'mouse') cv.setPointerCapture?.(e.pointerId); aim(e); }, opt);
  stage.addEventListener('pointermove', e => { if (e.target !== cv && !cv.hasPointerCapture?.(e.pointerId)) return; aim(e); }, opt);
  pad.addEventListener('pointerdown', e => { pad.setPointerCapture?.(e.pointerId); aim(e, true); e.preventDefault(); pad.classList.add('used'); }, opt);
  pad.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') aim(e, true); }, opt);

  function moveLocal(dt) {
    if (!canMove()) { kv = 0; return; }
    const map = AXIS[lay.port ? 'p' : 'l'];
    let dir = 0; for (const k of keys) if (k in map) dir += map[k];
    dir = Math.sign(dir);
    if (dir) { kv += Math.sign(dir * 210 - kv) * Math.min(Math.abs(dir * 210 - kv), 2800 * dt); pointerY = null; } else kv = 0;
    let p = myP;
    if (kv) p += kv * dt;
    else if (pointerY != null) { const d = pointerY - p, m = 540 * dt; p += Math.max(-m, Math.min(m, d)); }
    myP = C.clampP(p);
    const me = seat(); s.p[me] = myP;
    if (guest() && clock - inputAt >= 33) { session?.send({ kind: 'paddle', y: Math.round(myP * 10) / 10 }); inputAt = clock; }
  }

  // ---- network -------------------------------------------------------------------------------------
  function broadcast() { if (!guest()) session?.send({ kind: 'state', state: s }); }
  // Both players are equal at the controls: a guest's start, pick or pause is a small
  // request the host checks and carries out, then broadcasts as usual.
  const ask = payload => { if (info().role === 'guest') session?.send(payload); };
  const between = () => s.phase === 'title' || s.phase === 'over' || ((s.phase === 'play' || s.phase === 'serve') && s.paused);
  const askAt = {};
  const off = session?.onData(({ payload, player }) => {
    if (!payload || typeof payload !== 'object') return;
    if (!guest()) {
      if (player === 1 && payload.kind === 'paddle' && Number.isFinite(payload.y) && !s.paused) s.p[1] = C.clampP(payload.y);
      if (payload.kind === 'ready') { broadcast(); session?.send({ kind: 'pick', mode: pick.mode }); }
      if (player !== 1 || !online() || !['start-ask', 'pick-ask', 'pause-ask'].includes(payload.kind)) return;
      const now = performance.now(); if (now - (askAt[payload.kind] ?? -1e9) < 150) return; askAt[payload.kind] = now;
      if (payload.kind === 'start-ask' && C.MODES.includes(payload.mode) && between()) { sfx.start(); begin(payload.mode, pick.diff); }
      else if (payload.kind === 'pick-ask' && C.MODES.includes(payload.mode) && (s.phase === 'title' || s.phase === 'over')) choose(payload.mode);
      else if (payload.kind === 'pause-ask' && typeof payload.paused === 'boolean' && (s.phase === 'play' || s.phase === 'serve') && s.paused !== payload.paused) togglePause();
      return;
    }
    if (payload.kind === 'pick' && player === 0 && C.MODES.includes(payload.mode)) { if (pick.mode !== payload.mode) { pick.mode = payload.mode; titleRender?.(); } return; }
    if (payload.kind === 'state' && C.valid(payload.state)) {
      const v = payload.state, was = s.phase;
      if (v.n < seen) seen = Math.max(0, v.n - v.ev.length);
      s = v; snapAge = 0;
      if (info().role === 'guest') { if ((was === 'title' || was === 'over') && v.phase === 'serve') myP = v.p[1]; else if (v.phase === 'play' || v.phase === 'serve') s.p[1] = myP; }
    }
  });

  // ---- flow ---------------------------------------------------------------------------------------
  function begin(mode = pick.mode, diff = pick.diff) {
    if (watching()) return;
    if (guest()) { ask({ kind: 'start-ask', mode }); return; }
    pick = { mode, diff };
    C.start(s, mode, diff);
    bot = C.makeBot(mode === 'rally' ? 'partner' : diff, 1);
    myP = s.p[0]; overAt = -1; reported = false; trail.length = 0; gateAppear = 0;
    for (const c of crit) { c.mood = 'idle'; c.moodT = 0; }
    broadcast();
  }
  function togglePause() {
    if (watching() || !(s.phase === 'play' || s.phase === 'serve')) return;
    if (guest()) { keys.clear(); ask({ kind: 'pause-ask', paused: !s.paused }); return; }
    s.paused = !s.paused; sysPaused = false; keys.clear(); broadcast();
    if (!s.paused) last = performance.now();
  }
  pauseBtn.addEventListener('click', () => togglePause(), opt);
  pauseBtn.disabled = watching();
  // The mode on the title card is one shared choice: either player can move it.
  let titleRender = null;
  function choose(mode) {
    if (watching() || !C.MODES.includes(mode)) return;
    pick.mode = mode; titleRender?.();
    if (guest()) ask({ kind: 'pick-ask', mode }); else session?.send({ kind: 'pick', mode });
  }
  const quit = () => { if (onQuit) onQuit(); else document.getElementById?.('back-world')?.click?.(); };

  function report() {
    if (reported) return; reported = true;
    const conn = online(), names = conn ? info().names : ['you', 'bot'];
    const mine = s.mode === 'versus' ? s.points[0] : s.score;
    onResult({ game: 'boop', mode: s.mode, difficulty: s.mode === 'versus' && !conn ? s.diff : 'normal', score: mine, result: s.mode === 'versus' ? [...s.points] : [s.score, s.level], players: names });
    broadcast();
  }

  function achievements() {
    let have = []; try { have = JSON.parse(localStorage.getItem(ACH_KEY) || '[]'); if (!Array.isArray(have)) have = []; } catch {}
    const me = seat(), got = [];
    if (s.mode === 'rally') {
      if (s.score >= 10) got.push('ten'); if (s.level >= 4) got.push('night'); if (s.score >= 50) got.push('fifty'); if (s.stats.bestStreak >= 20) got.push('clean');
    } else {
      const won = s.points[me] >= C.TO_WIN;
      if (won) got.push('win'); if (won && s.points[1 - me] === 0) got.push('shutout'); if (s.longest >= 20) got.push('long');
    }
    const fresh = got.filter(a => !have.includes(a));
    if (fresh.length) try { localStorage.setItem(ACH_KEY, JSON.stringify([...have, ...fresh])); } catch {}
    return fresh;
  }

  // ---- overlays --------------------------------------------------------------------------------------
  // Two little critter portraits for the overlay's art slot; moods tell the story.
  function critterArt(kind, mood, splash) {
    const c = document.createElement('canvas'); c.width = 30; c.height = 28; c.className = 'boop-art';
    const x = c.getContext('2d'); if (!x?.fillRect) return c;
    crisp(x); const st = A.STAGES[0], look = kind ? -1 : 1;
    A.ring(x, 15, 24, 12, 2, st.water[2]);
    if (splash) {
      A.ring(x, 15, 24, 14, 3, 'te4');
      for (const [dx, dy, c2] of [[-13, -6, 'te5'], [-11, -9, 'cr0'], [12, -7, 'te5'], [10, -10, 'cr0'], [-14, -2, 'te4'], [13, -3, 'te4']]) rect(x, 15 + dx, 22 + dy, 1, 2, c2);
    }
    A.critter(x, kind, 15, splash ? 15 : 14, { t: kind * 2, axis: 'h', face: [look * 2, 0], look: [look, 0], mood });
    return c;
  }
  const pairArt = (m0, m1, splash = -1) => [critterArt(0, m0, splash === 0), critterArt(1, m1, splash === 1)];
  function showTitle() {
    const conn = online(), isGuest = guest(), watcher = watching(), friend = info().names?.[seat() ? 0 : 1] || T.friend;
    let diff = pick.diff;
    const modes = [{ id: 'rally', label: T.coop, desc: T.coopDesc, icon: '♥' }, { id: 'versus', label: T.versus, desc: T.versusDesc, icon: '★' }];
    const list = h('div', { class: 'px-modes', role: 'radiogroup', 'aria-label': 'mode' });
    const seg = h('div', { class: 'px-seg', role: 'radiogroup', 'aria-label': T.bot });
    const botRow = h('div', { class: 'boop-bot' }, h('span', {}, T.bot), seg);
    const note = h('p', { class: 'px-keys' });
    const render = () => {
      const mode = pick.mode;
      list.replaceChildren(...modes.map(m => h('button', { class: 'px-btn px-mode' + (m.id === mode ? ' primary' : ''), type: 'button', role: 'radio', 'aria-checked': String(m.id === mode), disabled: watcher, onclick: () => { sfx.tick(); choose(m.id); list.querySelector?.('[aria-checked="true"]')?.focus?.(); } }, h('span', { 'aria-hidden': 'true' }, m.icon), h('span', {}, m.label, h('small', {}, m.desc)))));
      seg.replaceChildren(...C.DIFFS.map(d => h('button', { type: 'button', role: 'radio', 'aria-checked': String(d === diff), onclick: () => { diff = d; sfx.tick(); render(); } }, T.diffs[d])));
      botRow.hidden = conn || isGuest || mode !== 'versus';
      note.textContent = watcher ? T.watching : conn ? T.withFriend(friend) : mode === 'rally' ? T.partner : '';
    };
    titleRender = render;
    render();
    const startBtn = h('button', { class: 'px-btn primary', type: 'button', id: 'boop-start', disabled: watcher, onclick: () => { if (watching()) return; sfx.start(); if (!guest()) pick.diff = diff; begin(pick.mode, diff); } }, T.start);
    const panel = h('div', { class: 'px-panel dark' }, h('div', { class: 'px-art' }, pairArt('happy', 'idle')), h('h2', {}, T.who), list, botRow, note,
      h('div', { class: 'px-actions' }, startBtn), h('p', { class: 'px-keys' }, coarse ? T.keysTouch : lay.port ? T.keysP : T.keysL));
    ov.el.replaceChildren(panel); ov.el.hidden = false;
    requestAnimationFrame(() => (watcher ? null : startBtn)?.focus?.({ preventScroll: true }));
  }
  function showPause() {
    if (watching()) { ov.message(T.paused, '', [], pairArt('sleep', 'sleep')); return; }
    ov.pause({ art: pairArt('sleep', 'sleep'), note: coarse ? T.keysTouch : lay.port ? T.keysP : T.keysL, onResume: () => togglePause(), onRestart: () => begin(s.mode, s.diff), onQuit: quit });
  }
  function showResult() {
    const me = seat(), fresh = achievements(), lines = [];
    const again = watching() ? null : () => begin(s.mode, s.diff);
    if (s.mode === 'rally') {
      const b = best('boop', 'rally', s.score);
      lines.unshift(T.reached(T.stages[A.stageFor('rally', s.level)], s.stats.bestStreak));
      const art = b.isBest ? pairArt('happy', 'happy') : lastMiss ? pairArt('sleep', 'sad', 1) : pairArt('sad', 'sleep', 0);
      ov.result({ art, title: T.restTitle, score: s.score, label: T.restLabel, best: b.prev, isBest: b.isBest, lines, onAgain: again, onQuit: quit, againLabel: T.again });
    } else {
      const won = s.points[me] >= C.TO_WIN, other = online() ? (info().names?.[1 - me] || T.friend) : 'moss';
      const b = best('boop', 'versus-rally', s.longest);
      lines.unshift(...[T.longRally(s.longest), b.isBest ? T.newBestRally : b.prev ? T.bestRally(b.prev) : ''].filter(Boolean));
      const winner = won ? me : 1 - me, art = winner === 0 ? pairArt('happy', 'sad', 1) : pairArt('sad', 'happy', 0);
      ov.result({ art, title: won ? T.win : T.lose(other), score: `${s.points[me]} : ${s.points[1 - me]}`, label: won ? T.firstTo : T.nextTime, lines, onAgain: again, onQuit: quit, againLabel: T.again });
    }
    // new badges sit together on one shelf above the buttons
    if (fresh.length) {
      const shelf = h('div', { class: 'boop-ach' }, h('small', {}, T.newBadges), ...fresh.map(a => h('span', {}, '★ ' + T.ach[a])));
      const actions = ov.el.querySelector?.('.px-actions'); actions?.parentNode?.insertBefore?.(shelf, actions);
      setTimeout(() => !dead && sfx.good(), 900);
    }
  }
  function syncOverlay() {
    let want = 'none';
    if (s.phase === 'title') want = 'title' + (guest() ? 'g' : '') + (online() ? 'o' : '');
    else if (s.phase === 'over') want = overAt >= 0 && anim - overAt > 1.4 ? 'result' : 'none';
    else if (s.paused) want = 'pause';
    if (want === shown) return;
    shown = want; if (!want.startsWith('title')) titleRender = null;
    if (want === 'none') ov.hide(); else if (want.startsWith('title')) showTitle(); else if (want === 'pause') showPause(); else showResult();
  }

  // ---- HUD ----------------------------------------------------------------------------------------------
  let hudKey = '', lastLives = s.lives, hurtT = 0;
  function syncHud() {
    const me = seat(), names = online() ? info().names || [] : [], conn = online();
    const key = [s.mode, s.score, s.lives, s.points.join(), s.level, si, me, conn].join('|');
    if (scoreBump > 0) scorePlate.classList.add('bump'); else scorePlate.classList.remove('bump');
    if (s.lives < lastLives && s.phase !== 'title') hurtT = .4; lastLives = s.lives;
    if (hurtT > 0) { hurtT -= 1 / 60; hearts.classList.add('hurt'); } else hearts.classList.remove('hurt');
    if (key === hudKey) return; hudKey = key;
    modeName.textContent = s.mode === 'rally' ? T.coop : T.versus;
    stageName.textContent = s.mode === 'rally' ? `${T.level(s.level)}, ${T.stages[si]}` : T.stages[4];
    if (s.mode === 'rally') {
      scoreLabel.textContent = T.rally; scoreValue.textContent = String(s.score); scoreOther.textContent = '';
      hearts.hidden = false;
      hearts.replaceChildren(...Array.from({ length: Math.max(3, s.lives) }, (_, i) => icon(i < s.lives ? I.heart : I.heartEmpty, true)));
      hearts.setAttribute('aria-label', `${s.lives} ♥`);
    } else {
      const a = s.points[me], b = s.points[1 - me];
      scoreLabel.textContent = conn ? (names[me] || T.you) : T.you; scoreValue.textContent = `${a} : ${b}`; scoreOther.textContent = conn ? (names[1 - me] || T.friend) : 'moss';
      hearts.hidden = true;
    }
    void names;
  }

  // ---- loop -----------------------------------------------------------------------------------------------
  function hostUpdate(dt, t) {
    const active = (s.phase === 'play' || s.phase === 'serve') && !s.paused;
    if (active) {
      if (hitstop > 0) hitstop -= dt;
      else {
        let left = dt;
        while (left > 1e-6) {
          const d = Math.min(SUB, left); left -= d;
          if (!online()) C.botStep(s, bot, d);
          C.step(s, d, { pv });
          if (s.phase === 'over') break;
        }
      }
    }
    const urgent = s.phase !== lastPhase;
    lastPhase = s.phase;
    if (session && (urgent || t - sendAt > (active ? 66 : 1000))) { broadcast(); sendAt = t; }
  }
  function guestUpdate(dt) {
    snapAge += dt;
    if (s.phase === 'play' && !s.paused && s.hold <= 0 && snapAge < .25) {
      s.time += dt;
      s.x = Math.max(C.FRONT + C.BR, Math.min(C.L - C.FRONT - C.BR, s.x + s.vx * dt)); s.y += s.vy * dt;
      if (s.y < C.BR) { s.y = 2 * C.BR - s.y; s.vy = Math.abs(s.vy); } else if (s.y > C.W - C.BR) { s.y = 2 * (C.W - C.BR) - s.y; s.vy = -Math.abs(s.vy); }
      s.gate = C.gateAt(s.level, s.time, s.mode);
      if (s.bump) s.bump.y = C.W / 2 + Math.sin(s.time * .55) * 34;
    }
  }
  function consumeEvents() {
    for (const e of s.ev) if (e.n > seen) { seen = e.n; fx(e); }
    if (s.phase === 'over' && overAt < 0) overAt = anim;
    if (s.phase !== 'over') overAt = -1;
  }
  function updateFx(dt) {
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; } p.vy += p.g * dt; p.vx *= 1 - 2.5 * dt; p.vy *= 1 - 1.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.r += r.speed * dt; if (r.r > r.max) rings.splice(i, 1); }
    for (let i = stars.length - 1; i >= 0; i--) { stars[i].t += dt; if (stars[i].t > .13) stars.splice(i, 1); }
    if (splash) { splash.t += dt; if (splash.t > .45) splash = null; }
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; if (p.t > p.dur) pops.splice(i, 1); }
    for (let i = 0; i < 2; i++) {
      const c = crit[i]; c.sq = Math.max(0, c.sq - dt * 8); c.nose = Math.max(0, c.nose - dt);
      if (c.moodT > 0 && c.moodT < 90) { c.moodT -= dt; if (c.moodT <= 0) c.mood = 'idle'; }
      c.next -= dt; if (c.next <= 0) { c.blink = .12; c.next = 2 + Math.random() * 3.5; } c.blink = Math.max(0, c.blink - dt);
      if (s.phase === 'over' && s.mode === 'rally' && overAt >= 0 && anim - overAt > .9) { c.mood = 'sleep'; c.moodT = 99; }
      c.hop = c.mood === 'happy' && !still ? Math.abs(Math.sin(anim * 9)) * 3 : 0;
      pv[i] = (s.p[i] - prevP[i]) / Math.max(dt, 1e-3); c.moving = Math.abs(pv[i]) > 20; prevP[i] = s.p[i];
    }
    shake = Math.max(0, shake - dt); wob = Math.max(0, wob - dt); turtleSpin = Math.max(0, turtleSpin - dt); scoreBump = Math.max(0, scoreBump - dt); flash = Math.max(0, flash - dt);
    ballSq.t = Math.max(0, ballSq.t - dt);
    if (s.gate.on) gateAppear = Math.min(1, gateAppear + dt / .9); else gateAppear = 0;
    if (fade < 1) fade = Math.min(1, fade + dt / .7);
  }

  function draw() {
    const nsi = A.stageFor(s.mode, s.level);
    if (nsi !== si) { si = nsi; }
    ensureBg();
    const st = A.STAGES[si], { NW, NH } = lay;
    ctx.save();
    if (shake > 0) ctx.translate(Math.round((Math.random() * 2 - 1) * 2), Math.round((Math.random() * 2 - 1) * 2));
    if (prevBg && fade < 1) { ctx.drawImage(prevBg, 0, 0); ctx.globalAlpha = Math.ceil(fade * 4) / 4; ctx.drawImage(bg, 0, 0); ctx.globalAlpha = 1; }
    else ctx.drawImage(bg, 0, 0);
    A.waterGlints(ctx, lay, si, anim, still);
    // centre line: floating petals when the gate is away
    if (!s.gate.on || gateAppear < 1) for (let y = 4; y < C.W; y += 8) { const [x, yy] = scr(C.L / 2, y); rect(ctx, x, yy, 1, 1, st.water[2]); }
    for (const r of rings) A.ring(ctx, r.x, r.y, Math.round(r.r), Math.max(1, Math.round(r.r * .5)), r.c);
    if (s.gate.on) {
      let warnOn = false, warnY = 0;
      if (s.phase === 'play' && s.hold <= 0 && s.vx) {
        const tm = (C.L / 2 - s.x) / s.vx;
        if (tm > 0 && tm < .5) { const yc = C.fold(s.y + s.vy * tm), g = C.gateAt(s.level, s.time + tm, s.mode); if (Math.abs(yc - g.c) > g.w / 2 - C.BR) { warnOn = true; warnY = yc; } }
      }
      A.gate(ctx, lay, s.gate, anim, { appear: gateAppear, wob, wobY, warnOn, warnY, si });
    }
    if (s.bump) A.turtle(ctx, lay, s.bump.y, anim, turtleSpin, si);
    // critters: water shadow, then body
    const cpos = [0, 1].map(i => scr(i ? C.L - C.PX : C.PX, s.p[i]));
    const [bx, by] = scr(s.x, s.y);
    for (let i = 0; i < 2; i++) { const [x, y] = cpos[i]; A.ring(ctx, x, y + 8, 10, 3, st.water[2]); }
    const showBall = s.phase === 'play' || (s.phase === 'serve' && (s.pt < .6 || Math.floor(anim * 10) % 2 === 0));
    if (s.phase === 'play' && s.hold <= 0) { trail.push([bx, by]); if (trail.length > 7) trail.shift(); } else if (s.phase !== 'play') trail.length = 0;
    if (showBall) trail.forEach(([x, y], i) => { const k = trail.length - i; if (k < 2) return; const c = ['go4', 'go3', 'go3', 'go2', 'co2', 'wd3'][Math.min(5, k - 2)]; const sz = k < 4 ? 2 : 1; rect(ctx, x - (sz >> 1), y - (sz >> 1), sz, sz, c); });
    for (let i = 0; i < 2; i++) {
      const [x, y] = cpos[i], c = crit[i], dx = bx - x, dy = by - y, d = Math.hypot(dx, dy) || 1;
      const face = lay.port ? [0, y > NH / 2 ? -1 : 1] : [x < NW / 2 ? 2 : -2, 0];
      A.critter(ctx, i, x, y, { t: anim, sq: c.sq, axis: lay.port ? 'v' : 'h', look: [dx / d * 1.4, dy / d * 1.4], blink: c.blink > 0, mood: c.mood, nose: c.nose > 0, face, hop: c.hop, moving: c.moving });
    }
    if (showBall && s.hold <= 0) rect(ctx, bx - 2, by + 4, 4, 1, st.water[0]);
    if (showBall) {
      const wobble = s.hold > 0 ? (Math.floor(anim * 30) % 2 ? 1 : -1) : 0;
      A.ball(ctx, bx + (lay.port ? wobble : 0), by + (lay.port ? 0 : wobble), { glow: st.glow, sq: ballSq.t > 0 ? ballSq.a : null });
    }
    for (const p of parts) { const k = 1 - p.life / p.max, c = p.colors[Math.min(p.colors.length - 1, Math.floor(k * p.colors.length))], sz = k < .5 ? p.size : 1; rect(ctx, p.x - (sz >> 1), p.y - (sz >> 1), sz, sz, c); }
    for (const st2 of stars) A.impact(ctx, st2.x, st2.y, st2.t < .065 ? 'cr0' : 'go4', st2.big);
    if (splash) A.splash(ctx, splash.x, splash.y, splash.t, lay.port);
    ctx.drawImage(fg, 0, 0);
    A.fireflies(ctx, lay, si, anim, s.phase === 'over' ? 8 : 0, still);
    for (const p of pops) {
      const k = p.t / p.dur, y = Math.round(p.y - (still ? 0 : Math.min(1, k * 3) * 8)), blink = k > .8 && Math.floor(p.t * 12) % 2;
      if (blink) continue;
      text(ctx, p.str, p.x, y, p.c, { font: p.font, scale: p.scale, align: 'center', shadow: 'ink0' });
      if (p.sub) [].concat(p.sub).forEach((line, j) => text(ctx, line, p.x, y + 9 * p.scale + 3 + j * 11, ['go4', 'cr1', 'ro4'][Math.min(2, j)], { font: 'sign', align: 'center', shadow: 'ink0' }));
    }
    if (flash > 0) { ctx.globalAlpha = .25; rect(ctx, 0, 0, NW, NH, 'cr0'); ctx.globalAlpha = 1; }
    ctx.restore();
    // pad knob follows your critter
    if (!pad.hidden) { const r = cv.getBoundingClientRect(), pr = pad.getBoundingClientRect(); const [kx] = scr(seat() ? C.L - C.PX : C.PX, myP); knob.style.left = (r.left - pr.left + kx * cssScale) + 'px'; }
  }

  function tick(t) {
    if (dead) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(.05, Math.max(0, (t - last) / 1000) || 0); last = t; clock = t;
    if (document.hidden) return;
    anim += dt;
    moveLocal(dt);
    if (!guest()) hostUpdate(dt, t); else guestUpdate(dt);
    consumeEvents();
    updateFx(dt);
    draw();
    syncHud();
    syncOverlay();
  }
  if (guest()) session?.send({ kind: 'ready' });
  // Automated browsers (playtests) can read the live state; people never see this.
  if (typeof navigator !== 'undefined' && navigator.webdriver) root.boopState = () => s;
  raf = requestAnimationFrame(tick);
  syncOverlay();

  return {
    destroy() { dead = true; cancelAnimationFrame(raf); abort.abort(); off?.(); ro?.disconnect(); ov.hide(); container.replaceChildren(); },
    pause() { keys.clear(); if (!guest() && (s.phase === 'play' || s.phase === 'serve') && !s.paused) { s.paused = true; sysPaused = true; broadcast(); } },
    resume() { last = performance.now(); if (!guest() && sysPaused) { sysPaused = false; s.paused = false; broadcast(); } },
    snapshot() { return !guest() && (s.phase === 'play' || s.phase === 'serve') ? structuredClone(s) : null; }
  };
}
