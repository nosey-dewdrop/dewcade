// hamsi scene: the living fanus. The adapter says what happened (a rare answer, a pass, a
// wrong guess, the clock); the scene animates it. Layers grow with the dive: weeds, a pebble
// bed with a buried chest, a toy castle with an octopus in its gate, then a snail and a starfish.
import * as A from './art.js';
import { text } from '../common/pixel.js';

// cumulative points at which each layer arrives
export const LAYERS = { weeds: 1, bed: 60, castle: 150, life: 300 };
const BURST = [3, 6, 10, 15, 22];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = p => 1 - Math.pow(1 - p, 3);
function bounce(p) { const n = 7.5625, d = 2.75; if (p < 1 / d) { return n * p * p; } if (p < 2 / d) { p -= 1.5 / d; return n * p * p + 0.75; } if (p < 2.5 / d) { p -= 2.25 / d; return n * p * p + 0.9375; } p -= 2.625 / d; return n * p * p + 0.984375; }

export function createScene({ sound = () => {}, still = false } = {}) {
  let G = null, bg = null, fg = null, bed = null, weeds = [], seed = 1;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const s = {
    t: 0, score: 0, frac: 0, best: 0, scared: false, pointer: null,
    fish: { x: 0, y: 0, dir: 1, frame: 0, ft: 0, mood: 'normal', moodT: 0, float: 0, floatT: 1, floatH: 0, shake: 0, turn: 3, tilt: 0, burst: 0, burstT: 0, blink: 0, nextBlink: 2.5, eat: null },
    diver: { state: 'rim', p: 0, x: 0, y: 0, sx: 0, sy: 0, mood: 'normal', moodT: 0, blink: 0, nextBlink: 3, breath: 1.2 },
    gull: { state: 'sit', t: 0, x: 0, y: 0, vx: 0, vy: 0, flip: false, blink: 0 },
    octo: { state: 'in', t: 2, blink: 0 },
    chest: 0, chestOpen: false,
    grow: { weeds: 0, bed: 0, castle: 0, life: 0 }, unlocked: { weeds: false, bed: false, castle: false, life: false }, landed: false,
    bubbles: [], flakes: [], pops: [], sparks: [], drops: [], ripples: [], puffs: [], ink: null,
    timer: { on: false, left: 25, total: 25, shown: 25 }, tubePops: [], bottleGlint: 0
  };

  // *-*-*-*-*-*-*-*-*-*-*-* positions, all derived from the bowl *-*-*-*-*-*-*-*-*-*-*-*
  const B = () => G.bowl;
  const bedSurface = () => Math.round(B().floorY - B().bedH * s.grow.bed);
  const rimFront = x => { const b = B(), d = (x - b.cx) / b.lipA; return b.lipY + Math.round(b.lipB * Math.sqrt(Math.max(0, 1 - d * d))); };
  const castleX = () => Math.round(B().cx - B().R * 0.27 - A.CASTLE_W / 2);
  const chestX = () => Math.round(B().cx + B().R * 0.25);
  const diverHome = () => Math.round(B().cx + B().R * 0.1);
  const gullPerch = () => { const x = Math.round(B().cx - B().lipA * 0.52); return [x, rimFront(x) + 1]; };
  const surfaceAt = () => B().waterY - 1;
  function fishBounds(y) { const sp = B().span(Math.round(y)); return sp ? [sp[1] + 13, sp[2] - 13] : [B().cx - 4, B().cx + 4]; }

  function layout(next, { night = false } = {}) {
    const first = !G;
    G = next;
    bg = A.background(G, { night }); fg = A.foreground(G); bed = A.pebbleBed(G);
    const b = G.bowl, waterH = b.floorY - b.waterY;
    seed = 7; weeds = [];
    const n = Math.max(5, Math.round(b.R / 9));
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0, sp = b.span(b.bedTop) || [0, b.cx - 20, b.cx + 20];
      const x = left ? Math.round(sp[1] + 3 + rnd() * b.R * 0.16) : Math.round(sp[2] - 4 - rnd() * b.R * 0.18);
      const red = rnd() < 0.3;
      weeds.push({ x, h: Math.round(waterH * (0.28 + rnd() * 0.3)), amp: 1.5 + rnd() * 2, speed: 0.9 + rnd() * 0.6, phase: rnd() * 6, c: red ? ['ro2', 'ro3', 'ro1'] : rnd() < 0.5 ? ['lf2', 'lf4', 'lf1'] : ['lf3', 'lf5', 'lf2'] });
    }
    weeds.sort((p, q) => q.h - p.h);
    const f = s.fish, depth = b.depthY(s.frac);
    if (first) { f.x = b.cx - b.R * 0.2; f.y = depth; } else { f.y = clamp(f.y, b.waterY + 4, b.bedTop - 4); const [a, c] = fishBounds(f.y); f.x = clamp(f.x, a, c); }
    const g = s.gull; if (g.state === 'sit' || first) { [g.x, g.y] = gullPerch(); }
    placeDiver();
  }
  function placeDiver() {
    const d = s.diver, b = B();
    if (d.state === 'rim') { d.x = Math.round(b.cx + b.lipA * 0.42); d.y = rimFront(d.x) + 7; }
    else if (d.state === 'floor') { d.x = diverHome(); d.y = bedSurface() + 2; }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* events from the adapter *-*-*-*-*-*-*-*-*-*-*-*
  function reset() {
    s.score = 0; s.frac = 0; s.chest = 0; s.chestOpen = false; s.landed = false;
    for (const k of Object.keys(s.grow)) { s.grow[k] = 0; s.unlocked[k] = false; }
    s.pops.length = 0; s.sparks.length = 0; s.flakes.length = 0; s.ink = null; s.octo.state = 'in'; s.octo.t = 2;
    s.fish.float = 0; s.fish.mood = 'normal';
    if (s.diver.state === 'floor') { s.diver.y = bedSurface() + 2; }
  }
  // a resumed run: the bowl already holds what the score earned, no growing animation
  function restore(total) {
    s.score = total; s.frac = clamp(total / 700, 0, 1);
    for (const k of Object.keys(LAYERS)) { if (total >= LAYERS[k]) { s.unlocked[k] = true; s.grow[k] = 1; } }
    s.landed = s.grow.castle >= 1;
    if (G) { s.fish.y = B().depthY(s.frac); }
  }
  function enter() {
    const d = s.diver;
    if (d.state !== 'rim') { return; }
    d.state = 'jump'; d.p = 0; d.sx = d.x; d.sy = d.y;
  }
  function mood(who, m, t) { who.mood = m; who.moodT = t; }
  function pop(str, sub, c, subc, big = false) {
    if (!G) { return; }
    const b = B(), d = b.depthY(s.frac), bump = b.R > 90 ? 1 : 0, h = 10 * ((big ? 2 : 1) + bump) + 2 + (sub ? 10 * (1 + bump) : 0);
    const y = d - b.waterY < (b.bedTop - b.waterY) * 0.5 ? d + 9 : d - 9 - h, x = b.cx;
    s.pops.length = 0;
    s.pops.push({ str, sub, c, subc, x, y, t: 0, dur: 2.2, big, below: y > d });
  }
  // res: one server result. labels: {points, tier, pass, timeout}
  function answer(res, total, labels) {
    s.score = total; s.frac = clamp(total / 700, 0, 1);
    const f = s.fish, d = s.diver;
    if (res.tier >= 0) {
      f.burst = BURST[res.tier]; f.burstT = 0; mood(f, 'happy', 2.6); mood(d, 'happy', 2.6);
      pop('+' + res.score, labels.tier, 'cr0', A.TIER_COLORS[res.tier], res.tier >= 3);
      if (res.tier >= 3 && G) { const b = B(); for (let i = 0; i < 2; i++) { s.ripples.push({ x: f.x, r: 1 + i * 3, t: -i * 0.1, surface: false, y: f.y }); } void b; }
    } else {
      const H = (B().floorY - B().waterY);
      f.float = f.floatT = 2.4; f.floatH = Math.min(H * 0.26, Math.max(6, f.y - B().waterY - 8));
      mood(f, 'sad', 2.4); mood(d, 'sad', 2.2);
      pop(res.reason === 'Süre doldu' ? labels.timeout : labels.pass, null, 'mt4', null);
      for (let i = 0; i < 3; i++) { s.bubbles.push({ x: f.x + f.dir * 9, y: f.y - 2, r: 0, vy: 14 + i * 5, ph: i, delay: i * 0.25 }); }
    }
    for (const k of Object.keys(LAYERS)) {
      if (!s.unlocked[k] && total >= LAYERS[k]) { s.unlocked[k] = true; sound(k === 'castle' ? 'drop' : 'grow'); }
    }
  }
  function reject() {
    const f = s.fish; f.shake = 0.4; mood(f, 'sad', 1); mood(s.diver, 'sad', 1.2);
    s.bubbles.push({ x: f.x + f.dir * 10, y: f.y - 1, r: 0, vy: 18, ph: 1, delay: 0 });
  }
  function perfect() {
    s.chestOpen = true; mood(s.fish, 'happy', 99); mood(s.diver, 'happy', 99);
    if (!s.unlocked.bed) { s.unlocked.bed = true; }
  }
  // the server holds the clock; the tube only shows what is left
  function setTimer(on, left, total = 25) {
    const tm = s.timer;
    if (on && tm.on && Math.ceil(left) < Math.ceil(tm.left) && G?.tube) { const T = G.tube; s.tubePops.push({ x: T.x + (T.w >> 1), y: T.top - 2, t: 0 }); }
    tm.on = on; tm.left = left; tm.total = total;
    s.scared = on && left <= 5 && left > 0;
  }
  function setBest(n) { s.best = n || 0; }
  function setPointer(x, y) { s.pointer = x == null ? null : { x, y }; }
  function near(x, y, px, py, r) { return Math.abs(x - px) <= r && Math.abs(y - py) <= r; }
  function scareGull(fromX) {
    const g = s.gull; if (g.state !== 'sit') { return false; }
    g.state = 'fly'; g.t = 0; g.vx = (fromX > g.x ? -1 : 1) * 70; g.vy = -55; g.flip = g.vx < 0; sound('gull'); return true;
  }
  function tap(x, y) {
    if (!G) { return null; }
    const b = B(), g = s.gull;
    if (g.state === 'sit' && near(x, y, g.x, g.y - 6, 10)) { scareGull(x); return 'gull'; }
    if (G.bottle && x >= G.bottle.x - 2 && x <= G.bottle.x + A.BOTTLE_W + 2 && y >= G.bottle.y - A.BOTTLE_H - 3 && y <= G.bottle.y + 2) { s.bottleGlint = 0.5; return 'bottle'; }
    if (s.grow.castle >= 1) {
      const cx = castleX(), top = bedSurface() + 2 - A.CASTLE_H;
      if (x >= cx && x < cx + A.CASTLE_W && y >= top && y < top + A.CASTLE_H) { squirt(); return 'octo'; }
    }
    if (A.inWater(b, x, y) && y < b.bedTop - 2) {
      for (let i = 0; i < 3; i++) { s.flakes.push({ x: clamp(x + (i - 1) * 3, b.cx - b.R * 0.6, b.cx + b.R * 0.6), y: surfaceAt() + 1, vy: 7 + i * 2, ph: i * 2, rest: 0, c: ['co3', 'go3', 'lf4'][i] }); }
      s.flakes.splice(0, Math.max(0, s.flakes.length - 12));
      sound('flake'); return 'feed';
    }
    return null;
  }
  function squirt() {
    const cx = castleX() + A.GATE.x + (A.GATE.w >> 1), cy = bedSurface() + 2 - A.CASTLE_H + A.GATE.y + 6;
    s.ink = { x: cx, y: cy, t: 0 }; s.octo.state = 'inked'; s.octo.t = 6; sound('ink');
  }

  // *-*-*-*-*-*-*-*-*-*-*-* update *-*-*-*-*-*-*-*-*-*-*-*
  function update(dt) {
    s.t += dt;
    if (!G) { return; }
    const b = B(), t = s.t;
    for (const k of Object.keys(s.grow)) {
      if (!s.unlocked[k]) { continue; }
      s.grow[k] = Math.min(1, s.grow[k] + dt * (k === 'castle' ? 1.1 : k === 'bed' ? 0.9 : 0.6));
    }
    if (s.grow.castle >= 1 && !s.landed) {
      s.landed = true; sound('thud');
      const cx = castleX() + (A.CASTLE_W >> 1), y = bedSurface();
      for (let i = 0; i < (still ? 4 : 10); i++) { s.puffs.push({ x: cx + (rnd() - 0.5) * A.CASTLE_W, y, vx: (rnd() - 0.5) * 30, vy: -10 - rnd() * 14, t: 0 }); }
    }
    if (s.chestOpen) { s.chest = Math.min(1, s.chest + dt * 2.2); if (s.chest >= 1 && rnd() < dt * 22) { s.sparks.push({ x: chestX() + 2 + rnd() * 12, y: bedSurface() - 8, t: 0, vy: 9 + rnd() * 10 }); } }

    // the hamsi: depth is the score; a pass floats it up for a breath
    const f = s.fish, depth = b.depthY(s.frac);
    let ty = depth;
    if (f.float > 0) { f.float -= dt; const p = 1 - f.float / f.floatT, k = p < 0.3 ? ease(p / 0.3) : 1 - ease((p - 0.3) / 0.7); ty = depth - f.floatH * k; }
    if (f.eat && !s.flakes.includes(f.eat)) { f.eat = null; }
    if (!f.eat && f.float <= 0 && s.flakes.length) {
      let bestF = null, bd = 1e9;
      for (const fl of s.flakes) { const dd = Math.abs(fl.y - f.y) + Math.abs(fl.x - f.x) * 0.3; if (Math.abs(fl.y - depth) < 22 && dd < bd) { bd = dd; bestF = fl; } }
      f.eat = bestF;
    }
    if (f.eat) { ty = clamp(f.eat.y, depth - 22, depth + 22); }
    const dy = ty - f.y, diving = dy > 3;
    f.y += dy * Math.min(1, dt * (diving ? 2.1 : 1.4));
    f.tilt += (clamp(dy * 0.09, -1.1, 1.5) - f.tilt) * Math.min(1, dt * 6);
    const [lo, hi] = fishBounds(f.y);
    let speed = diving ? 24 : f.mood === 'happy' ? 15 : 9;
    if (s.chestOpen && !f.eat) { const gx = chestX() + 8 + Math.sin(t * 0.8) * 10, ddx = gx - f.x; f.dir = ddx >= 0 ? 1 : -1; speed = Math.min(26, Math.abs(ddx) * 2 + 3); if (Math.abs(ddx) < 3) { f.dir = Math.cos(t * 0.8) > 0 ? 1 : -1; speed = 0; } }
    else if (f.eat) { const ddx = f.eat.x - f.x; f.dir = ddx >= 0 ? 1 : -1; speed = Math.min(30, Math.abs(ddx) * 3 + 4); if (Math.abs(ddx) < 4 && Math.abs(f.eat.y - f.y) < 4) { s.flakes.splice(s.flakes.indexOf(f.eat), 1); f.eat = null; mood(f, 'happy', 0.9); sound('gulp'); } }
    else if (s.pointer && near(s.pointer.x, s.pointer.y, f.x, f.y, 20)) { f.dir = f.x >= s.pointer.x ? 1 : -1; speed = 46; }
    else { f.turn -= dt; if (f.turn <= 0) { f.dir *= -1; f.turn = 3 + rnd() * 4; } }
    f.x += f.dir * speed * dt;
    if (f.x < lo) { f.x = lo; f.dir = 1; } else if (f.x > hi) { f.x = hi; f.dir = -1; }
    f.ft += dt * (diving || speed > 20 ? 11 : 4.5); f.frame = Math.floor(f.ft) & 1;
    if (f.shake > 0) { f.shake -= dt; }
    if (f.moodT > 0 && f.moodT < 90) { f.moodT -= dt; if (f.moodT <= 0) { f.mood = 'normal'; } }
    f.nextBlink -= dt; if (f.nextBlink <= 0) { f.blink = 0.12; f.nextBlink = 2 + rnd() * 3.5; } f.blink = Math.max(0, f.blink - dt);
    if (f.burst > 0) { f.burstT -= dt; while (f.burst > 0 && f.burstT <= 0) { f.burst--; f.burstT += still ? 0.12 : 0.05; s.bubbles.push({ x: f.x - f.dir * 4 + (rnd() - 0.5) * 6, y: f.y + (rnd() - 0.5) * 4, r: rnd() < 0.35 ? 1 : 0, vy: 16 + rnd() * 18, ph: rnd() * 6, delay: 0 }); } }

    // the toy diver: from the rim into the water, then down to the floor
    const d = s.diver;
    if (d.state === 'rim') { placeDiver(); }
    else if (d.state === 'jump') {
      d.p = Math.min(1, d.p + dt / 0.75);
      const ex = Math.round(b.cx + b.R * 0.12), ey = b.waterY + 6;
      d.x = d.sx + (ex - d.sx) * d.p; d.y = d.sy + (ey - d.sy) * d.p - Math.sin(d.p * Math.PI) * 16;
      if (d.p >= 1) {
        d.state = 'sink'; sound('splash');
        s.ripples.push({ x: d.x, r: 2, t: 0, surface: true }, { x: d.x, r: 5, t: -0.12, surface: true });
        for (let i = 0; i < (still ? 4 : 9); i++) { s.drops.push({ x: d.x + (rnd() - 0.5) * 6, y: b.waterY - 2, vx: (rnd() - 0.5) * 40, vy: -30 - rnd() * 30, t: 0 }); }
      }
    } else if (d.state === 'sink') {
      const home = diverHome(), floorY = bedSurface() + 2;
      d.y += dt * 22; d.x += (home - d.x) * Math.min(1, dt * 1.2);
      if (rnd() < dt * 5) { s.bubbles.push({ x: d.x + 1, y: d.y - A.DIVER_H - 1, r: rnd() < 0.3 ? 1 : 0, vy: 18, ph: rnd() * 6, delay: 0 }); }
      if (d.y >= floorY) { d.y = floorY; d.state = 'floor'; }
    } else {
      d.x += (diverHome() - d.x) * Math.min(1, dt * 2); d.y = bedSurface() + 2;
      d.breath -= dt; if (d.breath <= 0) { d.breath = 1.4 + rnd(); s.bubbles.push({ x: d.x, y: d.y - A.DIVER_H - 1, r: 0, vy: 14, ph: rnd() * 6, delay: 0 }); }
    }
    if (d.moodT > 0 && d.moodT < 90) { d.moodT -= dt; if (d.moodT <= 0) { d.mood = 'normal'; } }
    d.nextBlink -= dt; if (d.nextBlink <= 0) { d.blink = 0.14; d.nextBlink = 2.5 + rnd() * 3; } d.blink = Math.max(0, d.blink - dt);

    // the gull: sits on the lip, leaves when the pointer comes close, comes back later
    const g = s.gull;
    if (g.state === 'sit') {
      [g.x, g.y] = gullPerch();
      if (s.pointer && near(s.pointer.x, s.pointer.y, g.x, g.y - 6, 22)) { scareGull(s.pointer.x); }
      g.blink = (t % 4.3) < 0.15 ? 1 : 0;
    } else if (g.state === 'fly') {
      g.t += dt; g.x += g.vx * dt; g.y += g.vy * dt; g.vy += 10 * dt;
      if (g.x < -20 || g.x > G.NW + 20 || g.y < -16) { g.state = 'away'; g.t = 7 + rnd() * 5; }
    } else if (g.state === 'away') {
      g.t -= dt; if (g.t <= 0) { g.state = 'back'; g.t = 0; const [px2] = gullPerch(); g.sx = px2 + (rnd() < 0.5 ? -90 : 90); g.sy = -14; }
    } else if (g.state === 'back') {
      g.t = Math.min(1, g.t + dt / 1.8); const [px2, py2] = gullPerch(), p = ease(g.t);
      g.x = g.sx + (px2 - g.sx) * p; g.y = g.sy + (py2 - g.sy) * p - Math.sin(p * Math.PI) * 10; g.flip = px2 < g.sx;
      if (g.t >= 1) { g.state = 'sit'; g.flip = false; }
    }

    // the octopus peeks from the gate, hides from the pointer, inks when poked
    const o = s.octo;
    if (s.grow.castle >= 1) {
      const gx = castleX() + A.GATE.x + (A.GATE.w >> 1), gy = bedSurface() + 2 - A.CASTLE_H + A.GATE.y + 4;
      const close = s.pointer && near(s.pointer.x, s.pointer.y, gx, gy, 18);
      o.t -= dt;
      if (o.state === 'peek' && (close || o.t <= 0)) { o.state = 'in'; o.t = close ? 3 : 3 + rnd() * 4; }
      else if (o.state === 'in' && o.t <= 0 && !close) { o.state = 'peek'; o.t = 2.5 + rnd() * 2; }
      else if (o.state === 'inked' && o.t <= 0) { o.state = 'in'; o.t = 2; }
      o.blink = (t % 3.1) < 0.14 ? 1 : 0;
    }

    // little things in the water
    const sp = s.timer;
    void sp;
    for (let i = s.bubbles.length - 1; i >= 0; i--) {
      const q = s.bubbles[i];
      if (q.delay > 0) { q.delay -= dt; continue; }
      q.y -= q.vy * dt; q.x += Math.sin(t * 4 + q.ph) * 6 * dt;
      const row = b.span(Math.round(q.y)); if (row) { q.x = clamp(q.x, row[1] + 2, row[2] - 2); }
      if (q.y <= surfaceAt() + 1) { s.bubbles.splice(i, 1); s.ripples.push({ x: q.x, r: 1, t: 0, surface: true, small: true }); if (rnd() < 0.3) { sound('pop'); } }
    }
    if (s.bubbles.length > 140) { s.bubbles.splice(0, s.bubbles.length - 140); }
    for (let i = s.flakes.length - 1; i >= 0; i--) {
      const q = s.flakes[i], floor = bedSurface() - 1;
      if (q.y < floor) { q.y = Math.min(floor, q.y + q.vy * dt); q.x += Math.sin(t * 2 + q.ph) * 4 * dt; } else { q.rest += dt; if (q.rest > 5) { s.flakes.splice(i, 1); } }
    }
    for (let i = s.ripples.length - 1; i >= 0; i--) { const q = s.ripples[i]; q.t += dt; if (q.t > 0) { q.r += dt * (q.small ? 10 : 18); } if (q.t > (q.small ? 0.3 : 0.7)) { s.ripples.splice(i, 1); } }
    for (let i = s.drops.length - 1; i >= 0; i--) { const q = s.drops[i]; q.t += dt; q.vy += 160 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.y > b.waterY + 2 && q.vy > 0) { s.drops.splice(i, 1); } }
    for (let i = s.puffs.length - 1; i >= 0; i--) { const q = s.puffs[i]; q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 8 * dt; if (q.t > 0.9) { s.puffs.splice(i, 1); } }
    for (let i = s.sparks.length - 1; i >= 0; i--) { const q = s.sparks[i]; q.t += dt; q.y -= q.vy * dt; if (q.t > 1.6) { s.sparks.splice(i, 1); } }
    for (let i = s.pops.length - 1; i >= 0; i--) { const q = s.pops[i]; q.t += dt; if (q.t > q.dur) { s.pops.splice(i, 1); } }
    for (let i = s.tubePops.length - 1; i >= 0; i--) { const q = s.tubePops[i]; q.t += dt; if (q.t > 0.45) { s.tubePops.splice(i, 1); } }
    if (s.ink) { s.ink.t += dt; if (s.ink.t > 1.8) { s.ink = null; } }
    s.bottleGlint = Math.max(0, s.bottleGlint - dt);
  }

  // *-*-*-*-*-*-*-*-*-*-*-* draw *-*-*-*-*-*-*-*-*-*-*-*
  function rays(ctx, b, t) {
    if (still) { t = 0; }
    const L = Math.round((b.floorY - b.waterY) * 0.62);
    for (let i = 0; i < 3; i++) {
      const x0 = b.cx + (i - 1) * b.R * 0.42 + Math.sin(t * 0.25 + i * 2.1) * b.R * 0.12, w = 3 + ((i * 3) % 4);
      for (let y = b.waterY + 1; y < b.waterY + L; y++) {
        const k = (y - b.waterY) / L, xs = x0 + (y - b.waterY) * 0.32;
        if (k > 0.35 && (y % 3)) { continue; }
        A.dspan(ctx, Math.round(xs), Math.round(xs + w), y, k < 0.35 ? 'te5' : 'te4', 1);
      }
    }
  }
  function draw(ctx) {
    if (!G) { return; }
    const b = B(), t = s.t, f = s.fish, d = s.diver, bs = bedSurface();
    ctx.drawImage(bg, 0, 0);
    ctx.save();
    const clip = b.clipPath(); if (clip) { ctx.clip(clip); }
    rays(ctx, b, t);
    // drifting motes
    for (let i = 0; i < 14; i++) {
      const mx = b.cx + Math.sin(t * 0.13 + i * 1.7) * b.R * 0.7, my = b.waterY + 4 + ((i * 37 + t * (2 + i % 3)) % Math.max(10, b.bedTop - b.waterY - 6));
      if (A.inWater(b, mx, my)) { A.px(ctx, mx, my, i % 3 ? 'te4' : 'cr1'); }
    }
    // surface shimmer
    for (let i = 0; i < 4; i++) { const span = b.waterA * 2 - 8, x = b.cx - b.waterA + 4 + ((t * (still ? 0 : 9) + i * span / 4) % span), y = b.waterY - Math.round(b.waterB * (0.3 + 0.2 * (i % 2))); A.px(ctx, x, y, i % 2 ? 'cr0' : 'te5', 3, 1); }
    // floor things: weeds at the back, the chest, the castle and its octopus, the diver, then the gravel over their feet
    if (s.grow.weeds > 0) { for (const w of weeds) { A.weed(ctx, { ...w, y: bs + 2 }, still ? 0 : t, ease(s.grow.weeds)); } }
    if (s.grow.bed > 0) { A.chest(ctx, chestX(), bs + 4, s.chest, t); }
    if (s.grow.castle > 0) {
      const p = s.grow.castle, drop = (1 - bounce(Math.min(1, p))) * (bs - b.waterY);
      const cx = castleX(), cy = Math.round(bs + 2 - A.CASTLE_H - drop);
      ctx.drawImage(A.castleSprite(), cx, cy);
      A.pennant(ctx, cx + 5, cy, Math.floor(t * 3) & 1);
      if (p >= 1 && (s.octo.state === 'peek')) {
        ctx.save(); ctx.beginPath(); ctx.rect(cx + A.GATE.x, cy + A.GATE.y, A.GATE.w, A.GATE.h - 1); ctx.clip();
        const bob = Math.round(Math.sin(t * 3) * 0.6);
        A.octopus(ctx, cx + A.GATE.x, cy + A.GATE.y + 3 + bob, { blink: !!s.octo.blink });
        ctx.restore();
      }
    }
    if (d.state === 'sink' || d.state === 'floor') { A.diver(ctx, d.x, d.y, diverLook()); }
    if (s.grow.bed > 0) { const y0 = bs; ctx.drawImage(bed, 0, y0, G.NW, G.NH - y0, 0, y0, G.NW, G.NH - y0); }
    for (const q of s.puffs) { A.px(ctx, q.x, q.y, q.t < 0.4 ? 'wd5' : 'wd4'); }
    if (s.ink) {
      // a dark puff billows up out of the gate and thins away
      const p = s.ink.t / 1.8, lv = Math.max(0, 4 - Math.floor(p * 4.4)), x = s.ink.x, y = s.ink.y - 4 - p * 18;
      A.ditherDisc(ctx, x, y, Math.round(4 + p * 9), 'pu0', lv); A.ditherDisc(ctx, x - 5 + p * 2, y + 4, Math.round(3 + p * 6), 'ink1', lv);
      A.ditherDisc(ctx, x + 5, y - 3, Math.round(2 + p * 7), 'ink0', Math.max(0, lv - 1));
    }
    for (const q of s.flakes) { A.px(ctx, q.x, q.y, q.c); }
    for (const q of s.sparks) { if ((q.t * 10 | 0) % 3 !== 2) { A.px(ctx, q.x, q.y, q.t < 0.8 ? 'go4' : 'go3'); } }
    // the hamsi
    const shake = f.shake > 0 ? Math.round(Math.sin(t * 60)) : 0, tremble = s.scared && !still ? Math.round(Math.sin(t * 40) * 0.6) : 0;
    const fm = f.blink > 0 && f.mood === 'normal' ? 'blink' : s.scared && f.mood === 'normal' ? 'scared' : f.mood;
    A.hamsi(ctx, f.x + shake + tremble, f.y, { dir: f.dir, frame: f.frame, tilt: f.tilt, mood: fm });
    for (const q of s.bubbles) { if (q.delay <= 0) { A.bubble(ctx, q.x, q.y, q.r); } }
    if (s.grow.life > 0 && (s.grow.life >= 1 || (Math.floor(t * 12) & 1))) {
      const sy = Math.round(b.cy + b.R * 0.18 + Math.sin(t * 0.15) * b.R * 0.15);
      A.starfish(ctx, b.cx - b.R * 0.62, b.cy + b.R * 0.32);
      A.snail(ctx, b.cx + b.R * 0.66, sy);
    }
    for (const q of s.ripples) {
      if (q.t < 0) { continue; }
      if (q.surface) { const r = Math.round(q.r); A.px(ctx, q.x - r, b.waterY - 1, 'cr0', 2, 1); A.px(ctx, q.x + r - 1, b.waterY - 1, 'cr0', 2, 1); }
      else { A.bubble(ctx, q.x, q.y, Math.round(q.r), 'te5', 'te5'); }
    }
    ctx.restore();
    if (d.state === 'rim') { A.diver(ctx, d.x, d.y, diverLook()); }
    ctx.drawImage(fg, 0, 0);
    // best depth flag etched on the glass
    if (s.best > 0) { const y = b.depthY(s.best / 700), sp = b.span(y); if (sp) { const x = sp[1] + 1; A.px(ctx, x, y - 2, 'go2', 1, 5); A.px(ctx, x + 1, y - 2, 'go3', 3, 1); A.px(ctx, x + 1, y - 1, 'go4', 2, 1); A.px(ctx, x + 1, y, 'go3', 1, 1); } }
    if (d.state === 'jump') { A.diver(ctx, d.x, d.y, { mood: 'happy', look: [0, 0] }); }
    for (const q of s.drops) { A.px(ctx, q.x, q.y, 'te5'); }
    const g = s.gull;
    if (g.state === 'sit') { A.gull(ctx, g.x, g.y, { blink: !!g.blink }); }
    else if (g.state === 'fly' || g.state === 'back') { A.gull(ctx, g.x, g.y, { fly: Math.floor(t * 9), flip: g.flip }); }
    if (G.bottle) { A.bottle(ctx, G.bottle.x, G.bottle.y, s.bottleGlint > 0 || (t % 6) < 0.2); }
    if (G.tube) {
      const tm = s.timer, n = tm.on ? Math.max(0, Math.ceil(tm.left)) : tm.total;
      const low = tm.on && tm.left <= 5, shk = low && !still ? Math.round(Math.sin(t * 30) * 0.6) : 0;
      A.tube(ctx, G.tube, n, tm.total, low, t, shk);
      for (const q of s.tubePops) { const y = q.y - q.t * 18; if (q.t < 0.3) { A.bubble(ctx, q.x, y, 1, low ? 'co3' : 'te5'); } else { A.px(ctx, q.x - 2, y, 'cr0'); A.px(ctx, q.x + 2, y, 'cr0'); A.px(ctx, q.x, y - 2, 'cr0'); } }
      if (tm.on) { const sc = G.tube.label || 1; text(ctx, String(Math.max(0, Math.ceil(tm.left))), G.tube.x + (G.tube.w >> 1), G.tube.top - 10 * sc - 3, low ? 'co3' : 'cr0', { font: 'sign', scale: sc, align: 'center', shadow: 'ink0' }); }
    }
    for (const q of s.pops) {
      const k = q.t / q.dur, rise = still || q.below ? 0 : Math.min(1, k * 4) * 6, blink = k > 0.85 && (Math.floor(q.t * 12) & 1);
      if (blink) { continue; }
      const sc = q.big ? 2 : 1, y = Math.round(q.y - rise);
      text(ctx, q.str, q.x, y, q.c, { font: 'sign', scale: sc + (G.bowl.R > 90 ? 1 : 0), align: 'center', shadow: 'ink0' });
      if (q.sub) { text(ctx, q.sub, q.x, y + 10 * (sc + (G.bowl.R > 90 ? 1 : 0)) + 2, q.subc, { font: 'sign', scale: G.bowl.R > 90 ? 2 : 1, align: 'center', shadow: 'ink0' }); }
    }
  }
  function diverLook() {
    const d = s.diver, f = s.fish, eyeX = d.x, eyeY = d.y - A.DIVER_H + 6;
    const target = s.pointer || { x: f.x, y: f.y };
    const dx = target.x - eyeX, dy = target.y - eyeY;
    const look = [Math.abs(dx) > 6 ? Math.sign(dx) : 0, Math.abs(dy) > 10 ? Math.sign(dy) : 0];
    let m = d.mood;
    if (m === 'normal' && s.scared) { m = 'scared'; }
    if (m === 'normal' && d.blink > 0) { m = 'blink'; }
    return { mood: m, look };
  }

  return {
    layout, reset, restore, enter, answer, reject, perfect, setTimer, setBest, tap, update, draw,
    pointer: setPointer,
    // where things are, in art pixels (automated playtests only)
    points() { if (!G) { return null; } const top = bedSurface() + 2 - A.CASTLE_H; return { gull: [s.gull.x, s.gull.y - 6], bottle: G.bottle ? [G.bottle.x + 10, G.bottle.y - 4] : null, gate: [castleX() + A.GATE.x + 4, top + A.GATE.y + 5], water: [B().cx, B().waterY + 12] }; },
    get ready() { return !!G; },
    get diverIn() { return s.diver.state === 'floor' || s.diver.state === 'sink'; },
    state: s
  };
}
