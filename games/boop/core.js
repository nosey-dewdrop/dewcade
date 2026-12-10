// boop core: the rally simulation, bots and snapshot schema. Pure (no DOM), so
// the host, the guest and the tests all run exactly the same rules.
// Court space: x runs along the ball's travel (0 = seat 0's goal line, L = seat 1's),
// y runs across the pond between the two banks.

export const L = 256, W = 128;
export const BR = 3;            // ball radius
export const CR = 9;            // critter body radius (catch half-width is CR + BR)
export const PX = 14;           // critter centre distance from its goal line
export const FRONT = PX + 7;    // the nose plane: where a boop happens
export const TO_WIN = 7, LEVEL_EVERY = 10, MAX_LIVES = 5;
export const MODES = ['rally', 'versus'], DIFFS = ['easy', 'normal', 'hard'];
export const PHASES = ['title', 'serve', 'play', 'over'];
export const EVENTS = ['hit', 'wall', 'gate', 'flick', 'pass', 'miss', 'level', 'bump', 'serve', 'over', 'heart'];
const STATS = ['blocks', 'lost', 'streak', 'bestStreak', 'hits'];
const PMIN = CR - 2, PMAX = W - CR + 2;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const clampP = y => clamp(y, PMIN, PMAX);

export function create(mode = 'rally', diff = 'normal') {
  return {
    v: 2, mode: MODES.includes(mode) ? mode : 'rally', diff: DIFFS.includes(diff) ? diff : 'normal',
    phase: 'title', paused: false, time: 0, pt: 0,
    x: L / 2, y: W / 2, vx: 0, vy: 0, p: [W / 2, W / 2],
    score: 0, lives: 3, points: [0, 0], level: 1, serve: 0, rally: 0, longest: 0,
    gate: { on: false, c: W / 2, w: W, nc: W / 2, k: 0 }, bump: null, hold: 0,
    ev: [], n: 0, stats: { blocks: 0, lost: 0, streak: 0, bestStreak: 0, hits: 0 }
  };
}

export function start(s, mode, diff) {
  const f = create(mode || s.mode, diff || s.diff), n = s.n || 0;
  Object.assign(s, f, { phase: 'serve', pt: 0, serve: 0, n });
  if (s.mode === 'versus') s.bump = { y: W / 2 };
  s.gate = gateAt(s.level, s.time, s.mode);
  emit(s, 'serve', 0, s.x, s.y);
  return s;
}

function emit(s, k, i = 0, x = s.x, y = s.y) {
  s.n++; s.ev.push({ n: s.n, k, i, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
  if (s.ev.length > 8) s.ev.shift();
}

// ---- speeds ---------------------------------------------------------------
export const baseSpeed = s => s.mode === 'versus' ? 205 : 128 + (s.level - 1) * 14;
export function hitSpeed(s) {
  if (s.mode === 'versus') return Math.min(400, 220 + s.rally * 28);
  return Math.min(300 + Math.max(0, s.level - 10) * 6, baseSpeed(s) + Math.min(40, s.rally * 2));
}

// ---- the moving gate (co-op only) -------------------------------------------
// Level 1 is open water. From level 2 two reed fences float in on the centre line
// and leave a gap that sways or hops. Hops are telegraphed for HOP_WARN seconds.
export const HOP_WARN = 1.2, HOLD = .32;
const SEQ = [1, 0, 2, 1, 2, 0, 1, 2, 1, 0, 2, 0];
export function gateWidth(level) { return level < 2 ? W : Math.max(56, 100 - (level - 2) * 7); }
export function gateAt(level, t, mode = 'rally') {
  if (mode !== 'rally' || level < 2) return { on: false, c: W / 2, w: W, nc: W / 2, k: 0 };
  const w = gateWidth(level), half = w / 2, lo = half + 6, hi = W - half - 6;
  const hop = level === 4 || (level >= 6 && level % 2 === 0);
  let c, nc, k = 0;
  if (!hop) {
    const amp = level === 2 ? 16 : level === 3 ? 26 : 30, om = level === 2 ? .5 : level === 3 ? .75 : Math.min(1.1, .8 + level * .04);
    const f = tt => W / 2 + Math.sin(tt * om) * amp + (level >= 5 ? Math.sin(tt * om * 2.3) * 6 : 0);
    c = f(t); nc = f(t + .6);
  } else {
    const period = level === 4 ? 3.8 : 3.2, slide = .45, spread = Math.min(34, (W - w) / 2 - 6);
    const slot = i => W / 2 + (SEQ[((i % SEQ.length) + SEQ.length) % SEQ.length] - 1) * spread;
    const seg = Math.floor(t / period), u = t - seg * period;
    const from = slot(seg - 1), to = slot(seg);
    c = u < slide ? from + (to - from) * smooth(u / slide) : to;
    nc = slot(seg + 1);
    const warn = period - u;
    if (warn < HOP_WARN) k = 1 - warn / HOP_WARN;
  }
  return { on: true, c: clamp(c, lo, hi), w, nc: clamp(nc, lo, hi), k: clamp(k, 0, 1) };
}
const smooth = u => u * u * (3 - 2 * u);

// Where the ball will cross plane x if nothing but the banks touch it.
export function predictY(s, x) {
  if (!s.vx) return s.y;
  const t = (x - s.x) / s.vx; if (t < 0) return s.y;
  return fold(s.y + s.vy * t);
}
export function fold(y) {
  const lo = BR, span = W - 2 * BR, m = ((y - lo) % (2 * span) + 2 * span) % (2 * span);
  return lo + (m <= span ? m : 2 * span - m);
}

// ---- one simulation step (host only) ----------------------------------------
// ctx: { pv:[v0,v1] paddle speeds for spin, rand }
export function step(s, dt, ctx = {}) {
  const rand = ctx.rand || Math.random, pv = ctx.pv || [0, 0];
  if (s.paused || s.phase === 'title' || s.phase === 'over') return s;
  s.time += dt; s.pt += dt;
  s.gate = gateAt(s.level, s.time, s.mode);
  if (s.bump) s.bump.y = W / 2 + Math.sin(s.time * .55) * 34;
  if (s.phase === 'serve') {
    const i = s.serve, dir = i ? -1 : 1;
    s.x = i ? L - FRONT - BR - 1 : FRONT + BR + 1; s.y = s.p[i];
    s.vx = 0; s.vy = 0;
    if (s.pt >= .95) {
      const sp = baseSpeed(s) * .88, a = (rand() * 2 - 1) * .38;
      s.vx = dir * sp * Math.cos(a); s.vy = sp * Math.sin(a);
      s.phase = 'play'; s.pt = 0; s.rally = 0;
      emit(s, 'serve', i);
    }
    return s;
  }
  // play. A ball caught in the reeds waits a beat, then is flicked back gently.
  if (s.hold > 0) {
    s.hold = Math.max(0, s.hold - dt);
    if (s.hold > 0) return s;
    emit(s, 'flick', s.vx < 0 ? 0 : 1, s.x, s.y);
  }
  const ox = s.x, oy = s.y;
  s.x += s.vx * dt; s.y += s.vy * dt;
  if (s.y < BR) { s.y = 2 * BR - s.y; s.vy = Math.abs(s.vy); emit(s, 'wall', 0, s.x, BR); }
  else if (s.y > W - BR) { s.y = 2 * (W - BR) - s.y; s.vy = -Math.abs(s.vy); emit(s, 'wall', 1, s.x, W - BR); }

  // Versus: a drifting turtle in the middle deflects the ball.
  if (s.bump) {
    const R = 8 + BR, dx = s.x - L / 2, dy = s.y - s.bump.y, d = Math.hypot(dx, dy);
    if (d < R && d > .001 && dx * s.vx + dy * s.vy < 0) {
      const nx = dx / d, ny = dy / d, dot = s.vx * nx + s.vy * ny;
      s.vx -= 2 * dot * nx; s.vy -= 2 * dot * ny;
      limitAngle(s, Math.hypot(s.vx, s.vy));
      s.x = L / 2 + nx * R; s.y = s.bump.y + ny * R;
      emit(s, 'bump', 0, L / 2 + nx * 8, s.bump.y + ny * 8);
    }
  }

  // Centre line: the gate blocks or lets the ball through to the partner.
  const mid = L / 2;
  if ((ox - mid) * (s.x - mid) < 0 || (s.x === mid && ox !== mid)) {
    const u = (mid - ox) / (s.x - ox || 1), yc = oy + (s.y - oy) * u;
    const g = s.gate;
    if (g.on && Math.abs(yc - g.c) > g.w / 2 - BR) {
      const dir = Math.sign(s.vx); s.x = mid - dir * 3; s.y = clamp(yc, BR, W - BR);
      const sp = Math.max(96, Math.hypot(s.vx, s.vy) * .72);
      s.vx = -dir * Math.abs(s.vx); norm(s, sp);
      s.hold = HOLD; s.stats.blocks++;
      emit(s, 'gate', s.vx < 0 ? 0 : 1, mid, yc);
    } else if (s.mode === 'rally') {
      s.score++; s.stats.streak++; s.stats.bestStreak = Math.max(s.stats.bestStreak, s.stats.streak);
      emit(s, 'pass', s.vx > 0 ? 0 : 1, mid, yc);
      if (s.score % LEVEL_EVERY === 0) {
        s.level++;
        emit(s, 'level', 0, mid, W / 2);
        if (s.level % 2 === 1 && s.lives < MAX_LIVES) { s.lives++; emit(s, 'heart', 0, mid, W / 2); }
      }
    }
  }

  // Critters: a boop happens when the ball reaches the nose plane in reach.
  for (let i = 0; i < 2; i++) {
    const toward = i ? s.vx > 0 : s.vx < 0; if (!toward) continue;
    const plane = i ? L - FRONT - BR : FRONT + BR, back = i ? L - PX + CR : PX - CR;
    const inside = i ? s.x >= plane && s.x <= back : s.x <= plane && s.x >= back;
    const dy = s.y - s.p[i];
    if (inside && Math.abs(dy) <= CR + BR + .5) {
      const k = clamp(dy / (CR + BR), -1, 1);
      let a = k * .92 + clamp(pv[i] / 700, -.22, .22);
      a = clamp(a, -1.02, 1.02);
      s.rally++; s.longest = Math.max(s.longest, s.rally); s.stats.hits++;
      const sp = hitSpeed(s), dir = i ? -1 : 1;
      s.vx = dir * sp * Math.cos(a); s.vy = sp * Math.sin(a);
      s.x = plane;
      emit(s, 'hit', i, s.x, s.y);
    }
  }

  // Out past a goal line: a splash.
  if (s.x < -5 || s.x > L + 5) {
    const i = s.x < 0 ? 0 : 1;
    emit(s, 'miss', i, i ? L : 0, clamp(s.y, 0, W));
    s.stats.streak = 0;
    if (s.mode === 'rally') {
      s.lives--; s.stats.lost++;
      if (s.lives <= 0) { s.lives = 0; return over(s); }
      s.serve = i;
    } else {
      s.points[1 - i]++;
      if (s.points[1 - i] >= TO_WIN) return over(s);
      s.serve = 1 - s.serve;
    }
    s.phase = 'serve'; s.pt = 0; s.rally = 0; s.vx = 0; s.vy = 0;
  }
  return s;
}
function over(s) { s.phase = 'over'; s.pt = 0; s.vx = 0; s.vy = 0; emit(s, 'over', s.mode === 'versus' ? (s.points[0] >= TO_WIN ? 0 : 1) : 0, s.x, s.y); return s; }
function norm(s, sp) { const m = Math.hypot(s.vx, s.vy) || 1; s.vx *= sp / m; s.vy *= sp / m; limitAngle(s, sp); }
// Never let the ball crawl along the banks: keep at least ~55% of speed on the travel axis.
function limitAngle(s, sp) {
  const min = sp * .55;
  if (Math.abs(s.vx) < min) { const sx = Math.sign(s.vx) || 1; s.vx = sx * min; s.vy = Math.sign(s.vy || 1) * Math.sqrt(Math.max(0, sp * sp - min * min)); }
}

// ---- bots -------------------------------------------------------------------
// Partner bot (co-op) aims its returns through the gate. Opponent bot (versus)
// aims away from you. Difficulty changes reaction, speed and aim error.
// err: aim error in court units; errB: extra error per bank bounce on the way.
const BOTS = {
  partner: { speed: 175, react: .1, err: 2, errB: 2, aim: 1 },
  easy: { speed: 100, react: .28, err: 8, errB: 9, aim: .2 },
  normal: { speed: 135, react: .2, err: 5, errB: 7, aim: .6 },
  hard: { speed: 165, react: .13, err: 3, errB: 4.5, aim: .9 }
};
export function makeBot(kind, seat = 1) { return { seat, ...BOTS[kind], kind, coming: false, wait: 0, target: W / 2, off: 0, e: 0, sharp: false }; }
// How many bank bounces the ball makes before reaching plane x.
export function bounces(s, x) {
  if (!s.vx) return 0; const t = (x - s.x) / s.vx; if (t <= 0) return 0;
  return Math.floor(Math.abs(s.y + s.vy * t - BR) / (W - 2 * BR) + (s.y + s.vy * t < BR ? 1 : 0));
}
export function botStep(s, b, dt, rand = Math.random) {
  const i = b.seat, dir = i ? 1 : -1;
  const coming = s.phase === 'play' && Math.sign(s.vx) === dir;
  const plane = i ? L - FRONT - BR : FRONT + BR;
  if (coming !== b.coming) {
    b.coming = coming; b.wait = b.react * (.75 + rand() * .5); b.sharp = false;
    if (coming) {
      // Misjudging grows with bank bounces and pace; partners get a touch shakier at night.
      const sp = Math.hypot(s.vx, s.vy) / 170;
      const pace = b.kind === 'partner' ? Math.max(.7, Math.min(1.5, sp)) : Math.max(.7, Math.min(3, Math.pow(sp, 1.6)));
      const lvl = b.kind === 'partner' ? 1 + (s.level - 1) * .1 : 1;
      b.e = (rand() * 2 - 1) * (b.err + b.errB * bounces(s, plane)) * pace * lvl;
      b.off = aim(s, b, rand);
    }
  }
  if (b.wait > 0) b.wait -= dt;
  else if (s.phase === 'serve') b.target = s.serve === i ? W / 2 + Math.sin(s.time * 1.3) * 10 : W / 2;
  else if (coming) {
    // Close to the nose the read sharpens, but only once and only partly.
    if (!b.sharp && (plane - s.x) / s.vx < .4) { b.sharp = true; b.e *= .4; }
    b.target = predictY(s, plane) - b.off + b.e;
  } else b.target = W / 2 + (s.y - W / 2) * .25;
  const d = b.target - s.p[i], m = b.speed * dt;
  s.p[i] = clampP(s.p[i] + clamp(d, -m, m));
  return s.p[i];
}
// Choose a contact offset (dy = ball - critter) that sends the ball where we want.
function aim(s, b, rand) {
  if (rand() > b.aim) return (rand() * 2 - 1) * 4;
  const i = b.seat, plane = i ? L - FRONT - BR : FRONT + BR, y0 = predictY(s, plane);
  const sp = hitSpeed({ ...s, rally: s.rally + 1 }), dir = i ? -1 : 1;
  let bestOff = 0, bestScore = -1e9;
  for (let k = -.8; k <= .801; k += .1) {
    const a = k * .92, vx = dir * sp * Math.cos(a), vy = sp * Math.sin(a);
    let score;
    if (s.mode === 'rally') {
      const t = (L / 2 - plane) / vx, yc = fold(y0 + vy * t), g = gateAt(s.level, s.time + b.react + Math.abs((plane - s.x) / (s.vx || 1)) + t, s.mode);
      score = g.on ? -Math.abs(yc - g.c) : -Math.abs(k) * 5;
      score -= Math.abs(k) * 2;
    } else {
      const far = i ? FRONT + BR : L - FRONT - BR, t = (far - plane) / vx, yf = fold(y0 + vy * t);
      score = Math.abs(yf - s.p[1 - i]) - Math.abs(k) * 4;
    }
    if (score > bestScore) { bestScore = score; bestOff = k * (CR + BR); }
  }
  return bestOff;
}

// ---- snapshot schema ----------------------------------------------------------
const KEYS = Object.keys(create()).sort().join();
const num = (n, a, b) => typeof n === 'number' && Number.isFinite(n) && n >= a && n <= b;
const int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const obj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const keys = (v, list) => Object.keys(v).sort().join() === [...list].sort().join();
export function valid(v) {
  if (!obj(v) || Object.keys(v).sort().join() !== KEYS) return false;
  if (v.v !== 2 || !MODES.includes(v.mode) || !DIFFS.includes(v.diff) || !PHASES.includes(v.phase) || typeof v.paused !== 'boolean') return false;
  if (!num(v.time, 0, 1e7) || !num(v.pt, 0, 1e7) || !num(v.x, -60, L + 60) || !num(v.y, -20, W + 20) || !num(v.vx, -1000, 1000) || !num(v.vy, -1000, 1000)) return false;
  if (!Array.isArray(v.p) || v.p.length !== 2 || !v.p.every(n => num(n, 0, W))) return false;
  if (!int(v.score, 0, 1e6) || !int(v.lives, 0, 9) || !Array.isArray(v.points) || v.points.length !== 2 || !v.points.every(n => int(n, 0, 99))) return false;
  if (!int(v.level, 1, 9999) || !int(v.serve, 0, 1) || !int(v.rally, 0, 1e6) || !int(v.longest, 0, 1e6) || !int(v.n, 0, 1e9) || !num(v.hold, 0, 1)) return false;
  const g = v.gate;
  if (!obj(g) || !keys(g, ['on', 'c', 'w', 'nc', 'k']) || typeof g.on !== 'boolean' || !num(g.c, 0, W) || !num(g.w, 0, W) || !num(g.nc, 0, W) || !num(g.k, 0, 1)) return false;
  if (v.bump !== null && (!obj(v.bump) || !keys(v.bump, ['y']) || !num(v.bump.y, 0, W))) return false;
  if (!Array.isArray(v.ev) || v.ev.length > 8 || !v.ev.every(e => obj(e) && keys(e, ['n', 'k', 'i', 'x', 'y']) && int(e.n, 0, 1e9) && EVENTS.includes(e.k) && int(e.i, 0, 1) && num(e.x, -60, L + 60) && num(e.y, -20, W + 20))) return false;
  if (!obj(v.stats) || !keys(v.stats, STATS) || !STATS.every(k => int(v.stats[k], 0, 1e6))) return false;
  return true;
}
