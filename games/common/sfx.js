// dewcade sound: small synthesized effects shared by the world and every game.
// No audio files are downloaded. Sound starts only after a user gesture and the
// mute choice is remembered on this device ('dewcade-sfx' = 'on' | 'off').
let ctx = null, master = null, room = null;
let enabled = (() => { try { return localStorage.getItem('dewcade-sfx') !== 'off'; } catch { return true; } })();
const listeners = new Set();

function audio() {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = .55; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
export const sfxEnabled = () => enabled;
// Creating the AudioContext can stall the main thread for a moment on some
// machines. Do it on the very first gesture (usually a menu click), never
// lazily in the middle of play.
export function prime() { if (enabled) audio(); }
if (typeof window !== 'undefined') {
  const first = () => { prime(); removeEventListener('pointerdown', first, true); removeEventListener('keydown', first, true); };
  addEventListener('pointerdown', first, true); addEventListener('keydown', first, true);
}
export function setSfx(on) {
  enabled = !!on; try { localStorage.setItem('dewcade-sfx', enabled ? 'on' : 'off'); } catch {}
  if (!enabled) stopRoomTone(); listeners.forEach(f => f(enabled));
}
export const onSfxChange = f => { listeners.add(f); return () => listeners.delete(f); };

// One enveloped oscillator note. Frequencies in Hz, times in seconds.
function note(f, { type = 'square', t = 0, d = .08, v = .18, slide = 0, attack = .004 } = {}) {
  const a = audio(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), now = a.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, now); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), now + d);
  g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(v, now + attack); g.gain.exponentialRampToValueAtTime(.0008, now + d);
  o.connect(g); g.connect(master); o.start(now); o.stop(now + d + .02);
}
function noise({ t = 0, d = .06, v = .12, hp = 800, lp = 6000 } = {}) {
  const a = audio(); if (!a) return;
  const len = Math.max(1, Math.floor(a.sampleRate * d)), buf = a.createBuffer(1, len, a.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = a.createBufferSource(), h = a.createBiquadFilter(), l = a.createBiquadFilter(), g = a.createGain(), now = a.currentTime + t;
  h.type = 'highpass'; h.frequency.value = hp; l.type = 'lowpass'; l.frequency.value = lp; g.gain.value = v;
  s.buffer = buf; s.connect(h); h.connect(l); l.connect(g); g.connect(master); s.start(now);
}
const throttle = new Map();
function once(name, ms) { const t = performance.now(), last = throttle.get(name) || 0; if (t - last < ms) return false; throttle.set(name, t); return true; }

// Named effects. Each game may pitch them (p = semitone offset) to keep its own voice.
const semis = (f, p = 0) => f * Math.pow(2, p / 12);
export const sfx = {
  hover(p = 0) { if (once('hover', 70)) note(semis(1320, p), { d: .03, v: .05, type: 'triangle' }); },
  click(p = 0) { note(semis(660, p), { d: .05, v: .12 }); note(semis(990, p), { t: .03, d: .05, v: .08 }); },
  back(p = 0) { note(semis(660, p), { d: .06, v: .1 }); note(semis(440, p), { t: .05, d: .08, v: .1 }); },
  coin() { note(988, { d: .07, v: .16 }); note(1319, { t: .07, d: .28, v: .16 }); },
  start() { [523, 659, 784, 1047].forEach((f, i) => note(f, { t: i * .07, d: .12, v: .14 })); },
  step(p = 0) { if (once('step', 90)) noise({ d: .03, v: .05, hp: 300, lp: 1600 }); },
  bump(p = 0) { note(semis(196, p), { d: .07, v: .14, type: 'triangle', slide: -60 }); },
  hit(p = 0) { note(semis(440, p), { d: .05, v: .16, type: 'square' }); noise({ d: .03, v: .06, hp: 2000 }); },
  pop(p = 0) { note(semis(880, p), { d: .07, v: .14, type: 'triangle', slide: 500 }); },
  eat(p = 0) { note(semis(587, p), { d: .05, v: .12 }); note(semis(880, p), { t: .04, d: .07, v: .12 }); },
  place(p = 0) { note(semis(330, p), { d: .05, v: .12, type: 'triangle' }); noise({ d: .02, v: .05, hp: 1200 }); },
  good(p = 0) { [0, 4, 7].forEach((s, i) => note(semis(659, p + s), { t: i * .06, d: .14, v: .12 })); },
  great(p = 0) { [0, 4, 7, 12, 16].forEach((s, i) => note(semis(659, p + s), { t: i * .06, d: .16, v: .12 })); },
  wrong(p = 0) { note(semis(196, p), { d: .14, v: .12, type: 'sawtooth', slide: -40 }); note(semis(185, p), { t: .1, d: .16, v: .1, type: 'sawtooth', slide: -40 }); },
  lose(p = 0) { [0, -3, -7, -12].forEach((s, i) => note(semis(392, p + s), { t: i * .13, d: .2, v: .12, type: 'triangle' })); },
  win(p = 0) { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => note(semis(523, p + s), { t: i * .09, d: .16, v: .12 })); },
  tick(p = 0) { if (once('tick', 40)) note(semis(1760, p), { d: .02, v: .05 }); },
  open() { noise({ d: .12, v: .06, hp: 400, lp: 2400 }); note(392, { d: .1, v: .06, type: 'triangle', slide: 200 }); },
  meow() { note(740, { d: .22, v: .05, type: 'triangle', slide: -260 }); },
  chime() { [1568, 1976, 2349].forEach((f, i) => note(f, { t: i * .11, d: .5, v: .04, type: 'sine' })); },
  // a soft smack and a rising note
  // a small puppy bark
  woof() { note(520, { d: .07, v: .08, type: 'square', slide: -220 }); note(470, { t: .11, d: .09, v: .07, type: 'square', slide: -200 }); },
  kiss() { noise({ d: .03, v: .07, hp: 1800, lp: 6000 }); note(880, { t: .04, d: .16, v: .07, type: 'sine', slide: 700 }); note(1760, { t: .2, d: .3, v: .03, type: 'sine' }); }
};

// A quiet room tone for the arcade world: low hum plus soft rain, mixed far back.
export function startRoomTone({ rain = true } = {}) {
  const a = audio(); if (!a || room) return;
  const g = a.createGain(); g.gain.value = 0; g.connect(master);
  const hum = a.createOscillator(); hum.type = 'sine'; hum.frequency.value = 55; const hg = a.createGain(); hg.gain.value = .05; hum.connect(hg); hg.connect(g); hum.start();
  let src = null;
  if (rain) {
    const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), ch = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; ch[i] = last * 3.5; }
    src = a.createBufferSource(); src.buffer = buf; src.loop = true; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; const rg = a.createGain(); rg.gain.value = .35;
    src.connect(f); f.connect(rg); rg.connect(g); src.start();
  }
  g.gain.linearRampToValueAtTime(.5, a.currentTime + 1.5);
  room = { g, stop() { const t = a.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + .4); setTimeout(() => { try { hum.stop(); src?.stop(); g.disconnect(); } catch {} }, 500); } };
}
export function stopRoomTone() { room?.stop(); room = null; }
