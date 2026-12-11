// *-*-*-*-*-*-*-*-*-*-*-* dewcade piano *-*-*-*-*-*-*-*-*-*-*-*
// Four octaves and a top C (C3 to C7, 49 keys), played with the mouse, many fingers
// at once, or the computer keyboard (A row for white keys, W row for black, Z and X move
// the octave, Space holds the pedal). In a room both friends play the same piano: each
// note travels as {kind:'pn', n, on} and the pedal as {kind:'pp', on}; keys and the
// rising notes above them light gold for you and rose for your friend.
import { theme, h } from '../common/screens.js';
import { reducedMotion } from '../common/pixel.js';
import { sfx, sfxEnabled } from '../common/sfx.js';
import { createPiano } from './sound.js';

const LOW = 48, HIGH = 96;
const WORDS = {
  en: {
    title: 'piano', you: 'you', friend: 'friend', pedal: 'pedal', keys: 'keys', soundOff: 'sound is off in the arcade',
    alone: 'play alone, or invite a friend to play together', together: n => `playing together with ${n}`,
    names: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], keyHint: 'keyboard: A to L, W to P, Z and X move, space holds the pedal',
    octave: o => `octave ${o}`, aria: 'Piano keyboard, four octaves'
  },
  tr: {
    title: 'piyano', you: 'sen', friend: 'arkadaşın', pedal: 'pedal', keys: 'tuşlar', soundOff: 'salonda ses kapalı',
    alone: 'tek başına çal ya da birlikte çalmak için bir arkadaşını çağır', together: n => `${n} ile birlikte çalıyorsunuz`,
    names: ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'si'], keyHint: 'klavye: A ile L, W ile P, Z ve X oktav, boşluk pedal',
    octave: o => `${o}. oktav`, aria: 'Piyano klavyesi, dört oktav'
  }
};
// computer keys by physical position, so any keyboard layout plays the same notes
const KEYMAP = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16, Quote: 17 };
const LABEL = { KeyA: 'a', KeyW: 'w', KeyS: 's', KeyE: 'e', KeyD: 'd', KeyF: 'f', KeyT: 't', KeyG: 'g', KeyY: 'y', KeyH: 'h', KeyU: 'u', KeyJ: 'j', KeyK: 'k', KeyO: 'o', KeyL: 'l', KeyP: 'p', Semicolon: ';', Quote: "'" };
const BLACK = new Set([1, 3, 6, 8, 10]);
const COLORS = { me: ['#e2b649', '#b98428', '#f8e08a'], friend: ['#df8590', '#b35468', '#f6b9b8'] };

const STYLE = `
.pno{position:absolute;inset:0;display:grid;grid-template-rows:auto minmax(60px,1fr) auto auto;background:var(--g0);color:var(--g4);overflow:hidden;-webkit-user-select:none;user-select:none}
.pno-top{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:12px 16px 8px}
.pno-title{margin:0;font-size:30px;font-weight:400;line-height:1;color:var(--g3)}
.pno-who{display:flex;gap:10px;align-items:center;font-size:17px;color:var(--g4);min-width:0}
.pno-who i{display:inline-block;width:12px;height:12px;margin-right:5px;vertical-align:-1px;box-shadow:inset 0 0 0 2px #17131f}
.pno-tools{display:flex;gap:8px;margin-left:auto;align-items:center;flex-wrap:wrap}
.pno-oct{display:flex;align-items:center;gap:4px;font-size:16px;color:var(--g4)}
.pno-oct span{min-width:76px;text-align:center}
.pno-roll{position:relative;min-height:0}
.pno-roll canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
.pno-note{position:absolute;left:16px;top:6px;margin:0;font-size:15px;color:var(--g4);opacity:.85;pointer-events:none}
.pno-nav{display:none;gap:4px;justify-content:center;padding:6px 10px 2px}
.pno-nav button{min-width:56px}
.pno-nav button[aria-pressed="true"]{background:var(--g3);color:#17131f}
.pno.scrolls .pno-nav{display:flex}
.pno-scroll{overflow-x:hidden;overflow-y:hidden;padding:6px 8px 12px;scroll-behavior:smooth}
.pno-kb{position:relative;margin:0 auto;height:clamp(120px,32vh,230px);touch-action:none}
.pno-key{position:absolute;top:0;box-sizing:border-box;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;padding-bottom:6px;font-size:13px;line-height:1.1;cursor:pointer}
.pno-key.w{height:100%;background:#fff6e2;color:#7e4b3b;box-shadow:inset 0 0 0 2px #17131f,inset 0 -8px 0 #e2c595}
.pno-key.b{height:62%;z-index:2;background:#261f33;color:#a3a0b2;box-shadow:inset 0 0 0 2px #17131f,inset 0 -6px 0 #3a3047;padding-bottom:4px;font-size:11px}
.pno-key.w.me{background:#e2b649;box-shadow:inset 0 0 0 2px #17131f,inset 0 -4px 0 #b98428}
.pno-key.w.friend{background:#df8590;color:#4b1f33;box-shadow:inset 0 0 0 2px #17131f,inset 0 -4px 0 #b35468}
.pno-key.b.me{background:#b98428;color:#fff6e2;box-shadow:inset 0 0 0 2px #17131f}
.pno-key.b.friend{background:#b35468;color:#fff6e2;box-shadow:inset 0 0 0 2px #17131f}
.pno-key .c{font-size:14px;color:#7e4b3b}
.pno-key.me .c,.pno-key.friend .c{color:#3b2328}
.pno-key .k{opacity:.7}
@media (hover:none){.pno-key .k{display:none}}
@media (min-width:900px){.pno-title{font-size:38px}.pno-who{font-size:22px}.pno-oct{font-size:20px}.pno-note{font-size:20px}.pno-key{font-size:16px}.pno-key .c{font-size:17px}.pno-key.b{font-size:13px}.pno-top .px-btn{font-size:20px}}
`;
function injectStyle() {
  if (document.getElementById('pno-style')) {
    return;
  }
  const s = document.createElement('style');
  s.id = 'pno-style'; s.textContent = STYLE;
  document.head.append(s);
}

export function mount(container, { lang = 'en', session = null, theme: th = null } = {}) {
  injectStyle();
  const T = WORDS[lang === 'tr' ? 'tr' : 'en'];
  const abort = new AbortController(), on = { signal: abort.signal };
  const still = reducedMotion();
  const piano = createPiano();
  const info = () => session?.info() || { role: null, me: 0, connected: false, names: [] };
  const together = () => !!info().code && !!info().connected;
  const canSend = () => together() && (info().role === 'host' || info().role === 'guest');
  const friendName = () => {
    const i = info(), n = i.names?.[i.role === 'host' ? 1 : 0];
    return String(n || T.friend).slice(0, 12);
  };

  // *-*-*-*-*-*-*-*-*-*-*-* layout *-*-*-*-*-*-*-*-*-*-*-*
  const root = h('div', { class: 'pno' });
  theme(root, th || ['#1d1530', '#3a2a55', '#6b4a8a', '#e2b649', '#fff6e2']);
  const who = h('div', { class: 'pno-who', role: 'status' });
  const pedalBtn = h('button', { class: 'px-btn small', type: 'button', 'aria-pressed': 'false', text: T.pedal });
  const octLabel = h('span');
  const octDown = h('button', { class: 'px-btn small', type: 'button', 'aria-label': '-', text: '<' });
  const octUp = h('button', { class: 'px-btn small', type: 'button', 'aria-label': '+', text: '>' });
  const top = h('div', { class: 'pno-top' },
    h('h2', { class: 'pno-title', text: T.title }), who,
    h('div', { class: 'pno-tools' }, h('div', { class: 'pno-oct', title: T.keyHint }, octDown, octLabel, octUp), pedalBtn));
  const cv = h('canvas', { 'aria-hidden': 'true' });
  const note = h('p', { class: 'pno-note' });
  const roll = h('div', { class: 'pno-roll' }, cv, note);
  const navBtns = [3, 4, 5, 6].map(o => h('button', { class: 'px-btn small', type: 'button', 'aria-pressed': 'false', text: T.names[0] + o }));
  const nav = h('div', { class: 'pno-nav' }, ...navBtns);
  const kb = h('div', { class: 'pno-kb', role: 'group', 'aria-label': T.aria });
  const scroller = h('div', { class: 'pno-scroll' }, kb);
  root.append(top, roll, nav, scroller);
  container.replaceChildren(root);

  // keys: white ones side by side, black ones over the gaps
  const keys = new Map();
  let whites = 0;
  for (let m = LOW; m <= HIGH; m++) {
    const pc = m % 12, oct = Math.floor(m / 12) - 1, black = BLACK.has(pc);
    const el = h('div', { class: 'pno-key ' + (black ? 'b' : 'w'), 'data-n': String(m) });
    if (pc === 0) {
      el.append(h('span', { class: 'c', text: T.names[0] + oct }));
    }
    el.append(h('span', { class: 'k' }));
    keys.set(m, { el, black, slot: black ? whites - 0.5 : whites, owners: new Set() });
    if (!black) {
      whites++;
    }
    kb.append(el);
  }
  let whiteW = 40;
  function layout() {
    const avail = scroller.clientWidth - 16;
    whiteW = Math.max(30, Math.min(64, Math.floor(avail / whites)));
    const scrolls = whiteW * whites > avail + 1;
    root.classList.toggle('scrolls', scrolls);
    kb.style.width = whiteW * whites + 'px';
    for (const k of keys.values()) {
      const w = k.black ? Math.round(whiteW * 0.62) : whiteW;
      k.el.style.width = w + 'px';
      k.el.style.left = Math.round(k.black ? (k.slot + 0.5) * whiteW - w / 2 : k.slot * whiteW) + 'px';
    }
    sizeRoll();
    markNav();
  }
  function scrollToOctave(o) {
    const k = keys.get(12 * (o + 1));
    if (k) {
      scroller.scrollLeft = Math.max(0, k.slot * whiteW - 8);
    }
  }
  function markNav() {
    const mid = scroller.scrollLeft + scroller.clientWidth / 2;
    navBtns.forEach((b, i) => {
      const k = keys.get(12 * (i + 4)), x0 = k.slot * whiteW, x1 = x0 + 7 * whiteW;
      b.setAttribute('aria-pressed', String(mid >= x0 && mid < x1));
    });
  }
  navBtns.forEach((b, i) => b.addEventListener('click', () => {
    sfx.tick(); scrollToOctave(i + 3); setTimeout(markNav, 350);
  }, on));
  scroller.addEventListener('scroll', markNav, on);

  // *-*-*-*-*-*-*-*-*-*-*-* who is playing *-*-*-*-*-*-*-*-*-*-*-*
  function renderWho() {
    const chip = (color, name) => h('span', {}, h('i', { style: `background:${color}` }), name);
    who.replaceChildren(...(together() ? [chip(COLORS.me[0], T.you), chip(COLORS.friend[0], friendName())] : [chip(COLORS.me[0], T.you)]));
    note.textContent = !sfxEnabled() ? T.soundOff : together() ? T.together(friendName()) : T.alone;
  }
  const offChange = session?.onChange?.(() => renderWho());

  // *-*-*-*-*-*-*-*-*-*-*-* playing *-*-*-*-*-*-*-*-*-*-*-*
  const bars = [];
  function light(m, owner, onOff) {
    const k = keys.get(m);
    if (!k) {
      return;
    }
    if (onOff) {
      k.owners.add(owner);
    } else {
      k.owners.delete(owner);
    }
    k.el.classList.toggle('me', k.owners.has('me') && !k.owners.has('friend'));
    k.el.classList.toggle('friend', k.owners.has('friend'));
  }
  function start(owner, m) {
    if (m < LOW || m > HIGH) {
      return;
    }
    piano.noteOn(owner, m, 0.8);
    light(m, owner, true);
    bars.push({ m, owner, t0: performance.now(), t1: 0 });
    if (bars.length > 300) {
      bars.splice(0, bars.length - 300);
    }
    if (owner === 'me' && canSend()) {
      session.send({ kind: 'pn', n: m, on: true });
    }
    kick();
  }
  function end(owner, m) {
    piano.noteOff(owner, m);
    light(m, owner, false);
    for (let i = bars.length - 1; i >= 0; i--) {
      if (bars[i].m === m && bars[i].owner === owner && !bars[i].t1) {
        bars[i].t1 = performance.now();
        break;
      }
    }
    if (owner === 'me' && canSend()) {
      session.send({ kind: 'pn', n: m, on: false });
    }
  }
  function setPedal(owner, down) {
    piano.setPedal(owner, down);
    if (owner === 'me') {
      pedalBtn.setAttribute('aria-pressed', String(down));
      if (canSend()) {
        session.send({ kind: 'pp', on: down });
      }
    }
  }
  pedalBtn.addEventListener('click', () => {
    piano.ensure(); setPedal('me', pedalBtn.getAttribute('aria-pressed') !== 'true');
  }, on);

  // pointers: each finger holds one key and can slide across the keyboard
  const fingers = new Map();
  const keyAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    const k = el && el.closest && el.closest('.pno-key');
    return k && kb.contains(k) ? Number(k.dataset.n) : null;
  };
  kb.addEventListener('pointerdown', e => {
    e.preventDefault();
    piano.ensure();
    try {
      kb.setPointerCapture(e.pointerId);
    } catch {}
    const m = keyAt(e.clientX, e.clientY);
    fingers.set(e.pointerId, m);
    if (m != null) {
      start('me', m);
    }
  }, on);
  kb.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) {
      return;
    }
    const was = fingers.get(e.pointerId), m = keyAt(e.clientX, e.clientY);
    if (m !== was) {
      if (was != null) {
        end('me', was);
      }
      if (m != null) {
        start('me', m);
      }
      fingers.set(e.pointerId, m);
    }
  }, on);
  const lift = e => {
    if (!fingers.has(e.pointerId)) {
      return;
    }
    const m = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (m != null) {
      end('me', m);
    }
  };
  kb.addEventListener('pointerup', lift, on);
  kb.addEventListener('pointercancel', lift, on);
  kb.addEventListener('contextmenu', e => e.preventDefault(), on);

  // computer keys: base is the C under the A key
  let base = 60;
  const typed = new Map();
  function showOctave() {
    octLabel.textContent = T.names[0] + (Math.floor(base / 12) - 1);
    for (const k of keys.values()) {
      k.el.querySelector('.k').textContent = '';
    }
    for (const [code, off] of Object.entries(KEYMAP)) {
      const k = keys.get(base + off);
      if (k) {
        k.el.querySelector('.k').textContent = LABEL[code];
      }
    }
  }
  function shift(d) {
    const next = Math.max(LOW, Math.min(HIGH - 12, base + d * 12));
    if (next === base) {
      return;
    }
    for (const [code, m] of typed) {
      end('me', m); typed.delete(code);
    }
    base = next; sfx.tick(); showOctave();
  }
  octDown.addEventListener('click', () => shift(-1), on);
  octUp.addEventListener('click', () => shift(1), on);
  const typing = t => t && t.closest && t.closest('input,textarea,select,[contenteditable="true"]');
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || !root.isConnected) {
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) {
        piano.ensure(); setPedal('me', true);
      }
      return;
    }
    if (e.code === 'KeyZ' || e.code === 'KeyX') {
      if (!e.repeat) {
        shift(e.code === 'KeyZ' ? -1 : 1);
      }
      return;
    }
    if (!(e.code in KEYMAP)) {
      return;
    }
    e.preventDefault();
    if (e.repeat || typed.has(e.code)) {
      return;
    }
    const m = base + KEYMAP[e.code];
    if (m > HIGH) {
      return;
    }
    piano.ensure();
    typed.set(e.code, m);
    start('me', m);
  }, on);
  window.addEventListener('keyup', e => {
    if (e.code === 'Space') {
      setPedal('me', false);
      return;
    }
    if (typed.has(e.code)) {
      end('me', typed.get(e.code)); typed.delete(e.code);
    }
  }, on);
  const allUp = () => {
    for (const [code, m] of typed) {
      end('me', m); typed.delete(code);
    }
    for (const [id, m] of fingers) {
      if (m != null) {
        end('me', m);
      }
      fingers.delete(id);
    }
    if (pedalBtn.getAttribute('aria-pressed') === 'true') {
      setPedal('me', false);
    }
  };
  window.addEventListener('blur', allUp, on);

  // the friend's notes, from the room
  let budget = 0, budgetAt = 0;
  const off = session?.onData?.(({ payload, player } = {}) => {
    if (!payload || (payload.kind !== 'pn' && payload.kind !== 'pp')) {
      return;
    }
    if (info().role === 'host' && player !== 1) {
      return;
    }
    const now = performance.now();
    if (now - budgetAt > 500) {
      budgetAt = now; budget = 0;
    }
    if (++budget > 60) {
      return;
    }
    if (payload.kind === 'pp') {
      piano.setPedal('friend', payload.on === true);
      return;
    }
    const m = payload.n;
    if (!Number.isInteger(m) || m < LOW || m > HIGH) {
      return;
    }
    if (payload.on === true) {
      start('friend', m);
    } else {
      end('friend', m);
    }
  });

  // *-*-*-*-*-*-*-*-*-*-*-* the rising notes *-*-*-*-*-*-*-*-*-*-*-*
  const g = cv.getContext('2d');
  let dpr = 1, W = 1, H = 1, raf = 0, dead = false;
  function sizeRoll() {
    dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    W = Math.max(1, roll.clientWidth); H = Math.max(1, roll.clientHeight);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    draw();
  }
  const SPEED = 70, UNIT = 3;
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = getComputedStyle(root).getPropertyValue('--g0') || '#1d1530';
    g.fillRect(0, 0, W, H);
    // where the keyboard sits under the roll, so bars rise from their keys
    const ox = kb.getBoundingClientRect().left - roll.getBoundingClientRect().left;
    g.fillStyle = 'rgba(255,246,226,0.06)';
    for (let m = LOW; m <= HIGH; m += 12) {
      g.fillRect(Math.round(ox + keys.get(m).slot * whiteW), 0, 2, H);
    }
    const now = performance.now();
    let live = false;
    for (let i = bars.length - 1; i >= 0; i--) {
      const b = bars[i], k = keys.get(b.m), c = COLORS[b.owner];
      const topY = H - (now - b.t0) / 1000 * SPEED, botY = b.t1 ? H - (now - b.t1) / 1000 * SPEED : H;
      if (botY < -4) {
        bars.splice(i, 1);
        continue;
      }
      live = true;
      const w = k.black ? Math.round(whiteW * 0.5) : Math.round(whiteW * 0.7);
      const x = Math.round(ox + (k.black ? (k.slot + 0.5) * whiteW : (k.slot + 0.5) * whiteW) - w / 2);
      const y0 = Math.floor(Math.max(0, topY) / UNIT) * UNIT, y1 = Math.ceil(Math.min(H, botY) / UNIT) * UNIT;
      if (y1 <= y0) {
        continue;
      }
      g.fillStyle = '#17131f'; g.fillRect(x - 2, y0 - 2, w + 4, y1 - y0 + 4);
      g.fillStyle = c[k.black ? 1 : 0]; g.fillRect(x, y0, w, y1 - y0);
      g.fillStyle = c[2]; g.fillRect(x, y0, w, UNIT);
    }
    return live;
  }
  function loop() {
    raf = 0;
    if (dead) {
      return;
    }
    const live = draw();
    if (live && !still) {
      kick();
    }
  }
  function kick() {
    if (!raf && !dead) {
      raf = requestAnimationFrame(loop);
    }
  }
  let ro = null;
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => layout());
    ro.observe(root);
  }
  window.addEventListener('resize', layout, on);

  showOctave();
  renderWho();
  layout();
  requestAnimationFrame(() => {
    layout(); scrollToOctave(4); markNav();
  });

  return {
    destroy() {
      dead = true; cancelAnimationFrame(raf); abort.abort(); off?.(); offChange?.(); ro?.disconnect();
      if (canSend()) {
        for (const k of keys.values()) {
          if (k.owners.has('me')) {
            session.send({ kind: 'pn', n: Number(k.el.dataset.n), on: false });
          }
        }
      }
      piano.allOff(); piano.destroy(); container.replaceChildren();
    },
    pause() {
      allUp();
    },
    resume() {},
    snapshot() {
      return null;
    }
  };
}
