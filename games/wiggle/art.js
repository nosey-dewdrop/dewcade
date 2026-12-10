// wiggle art: every pixel of the cottage garden, drawn from the shared palette.
// Static parts (lawn, hedge, furniture) are baked once per layout; worms, food,
// flowers, critters and effects are drawn every frame at native resolution.
import { PAL, col, sprite, canvas, rect, dither, rng, text, measure } from '../common/pixel.js';
import { TILE, FRAME, need, decor, solid, SPROUT, GOLD_LIFE, DIZZY } from './sim.js';

// *-*-*-*-*-*-*-*-*-*-*-* primitives *-*-*-*-*-*-*-*-*-*-*-*
// Odd-diameter pixel disc centred on a pixel, so worms stay symmetric.
export function disc(ctx, cx, cy, r, c) {
  ctx.fillStyle = col(c);
  cx = Math.round(cx);
  cy = Math.round(cy);
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt((r + 0.5) * (r + 0.5) - y * y));
    ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1);
  }
}
function oval(ctx, cx, cy, rx, ry, c) {
  ctx.fillStyle = col(c);
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5)))));
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
}
function ditherOval(ctx, cx, cy, rx, ry, c, level = 2) {
  ctx.fillStyle = col(c);
  const m = [[0, 2], [3, 1]];
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5)))));
    for (let x = -w; x <= w; x++) {
      const px = Math.round(cx + x), py = Math.round(cy + y);
      if (m[py & 1][px & 1] < level) {
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }
}
const px = (ctx, x, y, c, w = 1, h = 1) => {
  ctx.fillStyle = col(c);
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};
function compose(w, h, parts) {
  const c = canvas(w, h), x = c.getContext('2d');
  for (const [spr, dx, dy] of parts) {
    x.drawImage(spr, dx, dy);
  }
  return c;
}

// *-*-*-*-*-*-*-*-*-*-*-* sprites *-*-*-*-*-*-*-*-*-*-*-*
const BERRY = [
  '...g..g...',
  '..gGLLGg..',
  '.oRgGGgRo.',
  'oRRRggRRRo',
  'oRhRRRsRRo',
  'oRhsRRRRro',
  'oRRRRsRRro',
  '.oRsRRRro.',
  '.oRRRsrro.',
  '..oRRrro..',
  '...orro...',
  '....oo....'
];
const SPROUT_HAT = [
  '.oo...oo.',
  'oLLo.oLLo',
  'olLLoLLlo',
  '.oolLloo.',
  '...oLo...'
];
const BLUE_ONE = [
  '.oooo.',
  'oBhBBo',
  'oBbcBo',
  'oBBBbo',
  'obbbbo',
  '.oooo.'
];
const CARROT = [
  '.......gL..',
  '......gLGL.',
  '.....ggGLg.',
  '....oCCog..',
  '...oChCCo..',
  '...oCCCco..',
  '..oChCco...',
  '..oCCcco...',
  '.oCCco.....',
  '.oCco......',
  '.oo........'
];
const ROUND = [
  '.....w....',
  '....wLL...',
  '..oooLLo..',
  '.oPPPoPPo.',
  'oPhhPPPPpo',
  'oPhPPPPPpo',
  'oPPPPPPppo',
  'oPPPPPpppo',
  '.oPPppppo.',
  '..oooooo..'
];
const HEART = [
  '.oo...oo.',
  'oRRo.oRRo',
  'oRhRoRRRo',
  'oRRRRRRRo',
  '.oRRRRRo.',
  '..oRRRo..',
  '...oRo...',
  '....o....'
];
const MINI_HEART = [
  '.R.R.',
  'RhRRR',
  'RRRRR',
  '.RRR.',
  '..R..'
];
const STAR = [
  '..y..',
  '.yYy.',
  'yYWYy',
  '.yYy.',
  '..y..'
];
const BUTTERFLY_OPEN = [
  'PP.o.PP',
  'PhPoPhP',
  '.PPoPP.',
  '.Pp.pP.'
];
const BUTTERFLY_SHUT = [
  '...o...',
  '..PoP..',
  '..PoP..',
  '...o...'
];
const ARROW = [
  '...#...',
  '..###..',
  '.#####.',
  '#######',
  '..###..',
  '..###..',
  '..###..'
];
const PAUSE = [
  '##.##',
  '##.##',
  '##.##',
  '##.##',
  '##.##'
];

export const FOOD_COLORS = {
  berry: ['co2', 'co3', 'go4', 'lf3'],
  blue: ['nt3', 'nt4', 'nt5', 'lf3'],
  carrot: ['co3', 'co4', 'lf3', 'lf4'],
  plum: ['pu2', 'pu3', 'pu4', 'lf3'],
  gold: ['go3', 'go4', 'cr0', 'wh']
};
export const WORM = [
  { o: 'ro0', d: 'ro1', s: 'ro2', b: 'ro3', l: 'ro4', h: 'cr0', spot: 'cr1', blush: 'co3', name: 'pip' },
  { o: 'te0', d: 'te1', s: 'te2', b: 'te3', l: 'te4', h: 'te5', spot: 'lf5', blush: 'ro4', name: 'fern' }
];

let ART = null;
export function art() {
  if (ART) {
    return ART;
  }
  const blueOne = sprite(BLUE_ONE, { o: 'nt1', B: 'nt3', b: 'nt2', h: 'nt5', c: 'nt1' });
  const leaf = sprite(['.gG', 'gGL', 'G..'], { g: 'lf2', G: 'lf3', L: 'lf4' });
  const food = {
    berry: sprite(BERRY, { o: 'co0', R: 'co2', r: 'co1', h: 'co4', s: 'go4', g: 'lf2', G: 'lf3', L: 'lf4' }),
    blue: compose(11, 11, [[leaf, 4, 0], [blueOne, 3, 1], [blueOne, 0, 5], [blueOne, 5, 4]]),
    carrot: sprite(CARROT, { o: 'co1', C: 'co3', c: 'co2', h: 'co4', g: 'lf2', G: 'lf3', L: 'lf4' }),
    plum: sprite(ROUND, { o: 'pu0', P: 'pu2', p: 'pu1', h: 'pu4', w: 'wd1', L: 'lf3' }),
    gold: sprite(ROUND, { o: 'go1', P: 'go3', p: 'go2', h: 'cr0', w: 'wd1', L: 'lf4' })
  };
  const heart = sprite(HEART, { o: 'ink0', R: 'co2', h: 'co4' });
  const heartEmpty = sprite(HEART, { o: 'ink0', R: 'ink2', h: 'ink2' });
  const mini = sprite(MINI_HEART, { R: 'ro2', h: 'ro4' });
  const star = sprite(STAR, { y: 'go2', Y: 'go3', W: 'cr0' });
  const flyA = [sprite(BUTTERFLY_OPEN, { P: 'pu3', p: 'pu2', h: 'cr0', o: 'ink1' }), sprite(BUTTERFLY_SHUT, { P: 'pu3', o: 'ink1' })];
  const flyB = [sprite(BUTTERFLY_OPEN, { P: 'go3', p: 'go2', h: 'cr0', o: 'ink1' }), sprite(BUTTERFLY_SHUT, { P: 'go3', o: 'ink1' })];
  const arrow = sprite(ARROW, { '#': 'wd0' });
  const hat = sprite(SPROUT_HAT, { o: 'lf0', L: 'lf4', l: 'lf3' });
  const pause = sprite(PAUSE, { '#': 'wd0' });
  const bush = makeBush(1), bushB = makeBush(7);
  ART = { food, heart, heartEmpty, mini, star, fly: [flyA, flyB], arrow, pause, hat, bush: [bush, bushB], flowers: makeFlowers() };
  return ART;
}
function makeBush(seed) {
  const c = canvas(14, 14), x = c.getContext('2d'), r = rng(seed);
  disc(x, 7, 7, 6, 'lf0');
  disc(x, 7, 7, 5, 'lf1');
  disc(x, 6, 6, 4, 'lf2');
  disc(x, 5, 5, 2, 'lf3');
  for (let n = 0; n < 9; n++) {
    const a = r() * Math.PI * 2, d = 1 + r() * 4;
    px(x, 7 + Math.cos(a) * d, 6 + Math.sin(a) * d, r() < 0.5 ? 'lf3' : 'lf2');
  }
  px(x, 4, 4, 'lf4');
  px(x, 5, 3, 'lf4');
  px(x, 9, 5, 'ro4');
  px(x, 4, 9, 'cr0');
  px(x, 10, 9, 'ro4');
  return c;
}
// Decorative flowers: [bud, half, open] frames for five cottage kinds.
function makeFlowers() {
  const kinds = [['cr0', 'go3'], ['ro4', 'ro2'], ['nt4', 'cr0'], ['go3', 'co2'], ['pu3', 'pu4'], ['co3', 'go4']];
  return kinds.map(([petal, centre]) => {
    const bud = sprite(['.p.', '.g.', 'gg.'], { p: petal, g: 'lf2' });
    const half = sprite(['.p.', 'pcp', '.g.', 'gg.'], { p: petal, c: centre, g: 'lf2' });
    const open = sprite(['.p.p.', 'ppcpp', '.p.p.', '..g..', '.gg..'], { p: petal, c: centre, g: 'lf2' });
    return [bud, half, open];
  });
}
// A DOM <canvas> copy of a sprite for HTML controls (OffscreenCanvas cannot be appended).
// HUD icons are <img> elements so the page keeps exactly one game <canvas>.
export function icon(spr, scale = 3, paint = null) {
  const c = document.createElement('canvas');
  c.width = spr.width;
  c.height = spr.height;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  if (paint) {
    paint(x);
  } else {
    x.drawImage(spr, 0, 0);
  }
  let el = c;
  if (typeof c.toDataURL === 'function') {
    el = document.createElement('img');
    el.src = c.toDataURL();
    el.alt = '';
    el.width = spr.width * scale;
    el.height = spr.height * scale;
  }
  el.style.width = spr.width * scale + 'px';
  el.style.height = spr.height * scale + 'px';
  el.style.imageRendering = 'pixelated';
  el.setAttribute('aria-hidden', 'true');
  return el;
}

// *-*-*-*-*-*-*-*-*-*-*-* layout *-*-*-*-*-*-*-*-*-*-*-*
// The canvas fills the board box; the lawn is centred, the rest is meadow.
export function layout(boxW, boxH, w, h) {
  const [needW, needH] = need(w, h);
  const s = Math.max(1, Math.floor(Math.min(boxW / needW, boxH / needH)));
  const cw = Math.max(needW, Math.floor(boxW / s)), ch = Math.max(needH, Math.floor(boxH / s));
  return { s, cw, ch, w, h, ox: Math.floor((cw - w * TILE) / 2), oy: Math.floor((ch - h * TILE) / 2) + 3 };
}
export const cellX = (v, x) => v.ox + x * TILE + 6;
export const cellY = (v, y) => v.oy + y * TILE + 6;

// Deterministic flower beds per stage: stage n adds its own sprinkle of blooms.
export function blooms(v, seed) {
  const r = rng(seed + 11), out = [], blocked = new Set();
  for (const d of decor(v.w, v.h)) {
    for (let y = d.y; y < d.y + d.h; y++) {
      for (let x = d.x; x < d.x + d.w; x++) {
        blocked.add(y * v.w + x);
      }
    }
  }
  const per = [Math.round(v.w * v.h / 28), ...[1, 2, 3, 4].map(() => Math.round(v.w * v.h / 26)), Math.round(v.w * v.h / 7)];
  per.forEach((count, stage) => {
    for (let n = 0; n < count; n++) {
      const x = Math.floor(r() * v.w * TILE), y = Math.floor(r() * v.h * TILE);
      if (blocked.has(Math.floor(y / TILE) * v.w + Math.floor(x / TILE))) {
        continue;
      }
      out.push({ x, y, stage, kind: Math.floor(r() * 6), delay: r() });
    }
  });
  return out;
}

// *-*-*-*-*-*-*-*-*-*-*-* static garden *-*-*-*-*-*-*-*-*-*-*-*
export function background(v, seed) {
  const c = canvas(v.cw, v.ch), x = c.getContext('2d'), r = rng(seed || 1);
  const L = v.ox, T = v.oy, W = v.w * TILE, H = v.h * TILE;
  // Meadow beyond the hedge.
  rect(x, 0, 0, v.cw, v.ch, 'lf2');
  for (let n = 0; n < v.cw * v.ch / 90; n++) {
    const tx = Math.floor(r() * v.cw), ty = Math.floor(r() * v.ch);
    tuft(x, tx, ty, r() < 0.7 ? 'lf1' : 'lf3', 'lf1');
  }
  for (let n = 0; n < v.cw * v.ch / 700; n++) {
    const tx = Math.floor(r() * v.cw), ty = Math.floor(r() * v.ch);
    const k = Math.floor(r() * 4);
    if (k === 0) {
      px(x, tx, ty, 'cr1');
      px(x, tx + 1, ty + 1, 'go3');
    } else if (k === 1) {
      px(x, tx, ty, 'pu3');
    } else {
      px(x, tx, ty, 'mt3', 2, 1);
      px(x, tx, ty + 1, 'mt1', 2, 1);
    }
  }
  // Trees in wide margins so big screens feel like a place, not a frame.
  const margins = [[0, 0, L - FRAME, v.ch], [L + W + FRAME, 0, v.cw - (L + W + FRAME), v.ch], [0, 0, v.cw, T - FRAME], [0, T + H + FRAME, v.cw, v.ch - (T + H + FRAME)]];
  for (const [mx, my, mw, mh] of margins) {
    if (mw < 26 || mh < 26) {
      continue;
    }
    const count = Math.floor(mw * mh / 2600);
    for (let n = 0; n < count; n++) {
      tree(x, mx + 10 + r() * (mw - 20), my + 10 + r() * (mh - 20), 8 + Math.floor(r() * 6), r);
    }
  }
  // Warm dirt path ring outside the hedge, with pebbles.
  const P = FRAME, pw = 5;
  rect(x, L - P, T - P, W + 2 * P, H + 2 * P, 'wd2');
  rect(x, L - P + 1, T - P + 1, W + 2 * P - 2, H + 2 * P - 2, 'wd3');
  for (let n = 0; n < (W + H) * 2 / 3; n++) {
    const side = Math.floor(r() * 4);
    const along = r(), across = 1 + Math.floor(r() * (pw - 2));
    const sx = side < 2 ? L - P + along * (W + 2 * P) : side === 2 ? L - P + across : L + W + P - 1 - across;
    const sy = side < 2 ? (side === 0 ? T - P + across : T + H + P - 1 - across) : T - P + along * (H + 2 * P);
    const k = r();
    px(x, sx, sy, k < 0.45 ? 'wd2' : k < 0.8 ? 'wd4' : 'mt3');
    if (k >= 0.8) {
      px(x, sx, sy + 1, 'mt1');
    }
  }
  // Hedge ring: a leafy band with a darker south face so it reads as a solid wall.
  const hx = L - 9, hy = T - 9, hw = W + 18, hh = H + 18;
  rect(x, hx, hy, hw, hh, 'lf0');
  rect(x, hx + 1, hy + 1, hw - 2, hh - 2, 'lf1');
  const band = (bx, by, bw, bh) => {
    for (let n = 0; n < bw * bh / 5; n++) {
      const lx = bx + Math.floor(r() * (bw - 1)), ly = by + Math.floor(r() * (bh - 1));
      const big = r() < 0.5;
      px(x, lx, ly, 'lf2', big ? 2 : 1, big ? 2 : 1);
      if (r() < 0.45) {
        px(x, lx, ly, 'lf3');
      }
      if (r() < 0.025) {
        px(x, lx + 1, ly + 1, r() < 0.5 ? 'ro4' : 'cr0');
      }
    }
  };
  band(hx + 1, hy + 1, hw - 2, 7);
  band(hx + 1, T + H + 1, hw - 2, 6);
  band(hx + 1, T - 1, 7, H + 2);
  band(L + W + 1, T - 1, 7, H + 2);
  // South faces: top hedge face sits just above the lawn, bottom hedge face on the path.
  rect(x, L - 1, T - 3, W + 2, 2, 'lf0');
  for (let i = 0; i < W + 2; i += 2) {
    px(x, L - 1 + i, T - 3, 'lf1');
  }
  rect(x, hx, hy + hh, hw, 2, 'lf0');
  for (let i = 0; i < hw; i += 3) {
    px(x, hx + i, hy + hh, 'lf1');
  }
  // Lawn: calm base, soft lighter grass drifts, darker tufts. No grid, no checker.
  rect(x, L - 1, T - 1, W + 2, H + 2, 'lf0');
  rect(x, L, T, W, H, 'lf3');
  for (let n = 0; n < W * H / 1400; n++) {
    const cx = L + r() * W, cy = T + r() * H, rx = 6 + r() * 10, ry = 3 + r() * 5;
    for (let k = 0; k < rx * ry * 0.35; k++) {
      const a = r() * 6.28, d = Math.sqrt(r());
      const bx = Math.round(cx + Math.cos(a) * rx * d), by = Math.round(cy + Math.sin(a) * ry * d);
      if (bx > L && by > T + 1 && bx < L + W - 1 && by < T + H - 1) {
        px(x, bx, by, 'lf4', 1, 2);
      }
    }
  }
  for (let n = 0; n < W * H / 55; n++) {
    const tx = L + 1 + Math.floor(r() * (W - 4)), ty = T + 2 + Math.floor(r() * (H - 3));
    if (r() < 0.8) {
      tuft(x, tx, ty, 'lf2', 'lf2');
    } else {
      px(x, tx, ty, 'lf4', 1, 2);
    }
  }
  // Hedge shadow on the lawn (light comes from the top left).
  dither(x, L, T, W, 2, 'lf2', 2);
  dither(x, L, T, 2, H, 'lf2', 2);
  // Garden gate in the bottom hedge.
  gate(x, L + Math.floor(W / 2) - 7, T + H + 1);
  // Furniture.
  for (const d of decor(v.w, v.h)) {
    const fx = L + d.x * TILE, fy = T + d.y * TILE;
    if (d.k === 'shed') {
      shed(x, fx, fy);
    } else if (d.k === 'pond') {
      pond(x, fx, fy);
    } else if (d.k === 'pots') {
      pots(x, fx, fy);
    } else if (d.k === 'hive') {
      hive(x, fx, fy);
    }
  }
  return c;
}
function tuft(x, tx, ty, c, base) {
  px(x, tx, ty, c);
  px(x, tx + 2, ty, c);
  px(x, tx + 1, ty + 1, base);
}
function tree(x, cx, cy, rr, r) {
  ditherOval(x, cx + 3, cy + rr - 1, rr, Math.ceil(rr / 2), 'lf0', 2);
  rect(x, cx - 1, cy + 2, 3, rr - 2, 'wd1');
  disc(x, cx, cy, rr, 'lf0');
  disc(x, cx, cy, rr - 1, 'lf1');
  disc(x, cx - 2, cy - 2, rr - 3, 'lf2');
  disc(x, cx - 3, cy - 3, Math.max(1, rr - 6), 'lf3');
  for (let n = 0; n < rr; n++) {
    const a = r() * 6.28, d = r() * (rr - 2);
    px(x, cx + Math.cos(a) * d - 1, cy + Math.sin(a) * d - 1, 'lf3');
  }
  if (r() < 0.5) {
    for (let n = 0; n < 4; n++) {
      px(x, cx + (r() - 0.5) * rr * 1.4, cy + (r() - 0.5) * rr * 1.4, 'co2');
    }
  }
}
function gate(x, gx, gy) {
  rect(x, gx - 1, gy, 16, 9, 'wd3');
  rect(x, gx - 1, gy + 8, 16, 1, 'wd2');
  rect(x, gx, gy + 1, 2, 7, 'wd1');
  rect(x, gx + 12, gy + 1, 2, 7, 'wd1');
  px(x, gx, gy, 'cr1', 2, 1);
  px(x, gx + 12, gy, 'cr1', 2, 1);
  for (let i = 3; i < 12; i += 2) {
    rect(x, gx + i, gy + 2, 1, 5, 'cr1');
    px(x, gx + i, gy + 1, 'cr0');
  }
  rect(x, gx + 2, gy + 3, 10, 1, 'wd3');
  rect(x, gx + 2, gy + 6, 10, 1, 'wd3');
}
function shed(x, fx, fy) {
  // Shadow, walls, door, window and a flower box under a red shingle roof.
  dither(x, fx + 3, fy + 23, 34, 2, 'lf1', 2);
  dither(x, fx + 34, fy + 4, 2, 20, 'lf1', 2);
  rect(x, fx + 2, fy + 5, 32, 19, 'wd0');
  rect(x, fx + 3, fy + 6, 30, 17, 'wd3');
  for (let i = 3; i < 33; i += 4) {
    rect(x, fx + i, fy + 6, 1, 17, 'wd2');
  }
  rect(x, fx + 3, fy + 6, 30, 2, 'wd1');
  rect(x, fx + 3, fy + 22, 30, 1, 'wd1');
  rect(x, fx + 21, fy + 10, 9, 13, 'wd0');
  rect(x, fx + 22, fy + 11, 7, 12, 'wd2');
  rect(x, fx + 22, fy + 16, 7, 1, 'wd1');
  for (let k = 0; k < 6; k++) {
    px(x, fx + 22 + k, fy + 21 - k, 'wd1');
  }
  px(x, fx + 27, fy + 16, 'go3');
  rect(x, fx + 6, fy + 9, 10, 8, 'wd0');
  rect(x, fx + 7, fy + 10, 8, 6, 'te4');
  rect(x, fx + 7, fy + 13, 8, 1, 'wd1');
  rect(x, fx + 11, fy + 10, 1, 6, 'wd1');
  px(x, fx + 8, fy + 11, 'te5', 2, 1);
  px(x, fx + 8, fy + 12, 'te5');
  rect(x, fx + 5, fy + 17, 12, 3, 'wd1');
  rect(x, fx + 5, fy + 17, 12, 1, 'wd2');
  for (let i = 0; i < 6; i++) {
    px(x, fx + 6 + i * 2, fy + 16, ['ro2', 'go3', 'cr0', 'ro4', 'go3', 'ro2'][i]);
    px(x, fx + 7 + i * 2, fy + 16, 'lf3');
  }
  // Roof: overhangs the hedge above the lawn for depth.
  const top = fy - 10;
  for (let j = 0; j < 16; j++) {
    const inset = Math.max(0, 4 - Math.floor(j / 3));
    rect(x, fx + inset, top + j, 36 - inset * 2, 1, j % 4 === 3 ? 'co0' : (j < 2 ? 'co3' : 'co1'));
    if (j % 4 !== 3 && j >= 2) {
      for (let i = inset + ((j >> 2) & 1) * 3; i < 36 - inset; i += 6) {
        px(x, fx + i + 1, top + j, 'co2', 3, 1);
      }
    }
  }
  rect(x, fx, top + 16, 36, 1, 'ink1');
  rect(x, fx + 4, top - 1, 28, 1, 'co0');
  px(x, fx + 9, top + 5, 'lf3', 2, 1);
  px(x, fx + 10, top + 6, 'lf2', 2, 1);
  px(x, fx + 27, top + 9, 'lf3', 3, 1);
}
function pond(x, fx, fy) {
  const cx = fx + 18, cy = fy + 12;
  oval(x, cx, cy + 1, 17, 11, 'mt1');
  oval(x, cx, cy, 17, 10, 'mt3');
  for (let a = 0; a < 6.28; a += 0.55) {
    px(x, cx + Math.cos(a) * 16, cy + Math.sin(a) * 9.5, 'mt2', 2, 1);
    px(x, cx + Math.cos(a + 0.2) * 16 - 1, cy + Math.sin(a + 0.2) * 9.5 - 1, 'mt4');
  }
  oval(x, cx, cy, 14, 8, 'te1');
  oval(x, cx + 1, cy + 1, 12, 6, 'te2');
  oval(x, cx - 3, cy - 2, 6, 2, 'te3');
  px(x, cx - 6, cy - 4, 'te4', 4, 1);
  // Lily pad with a pink flower, reeds at the back.
  disc(x, cx + 6, cy + 2, 3, 'lf2');
  disc(x, cx + 6, cy + 2, 2, 'lf3');
  px(x, cx + 6, cy + 2, 'te2', 3, 1);
  px(x, cx + 5, cy + 1, 'ro4', 2, 1);
  px(x, cx + 5, cy, 'cr0');
  disc(x, cx - 7, cy + 3, 2, 'lf2');
  px(x, cx - 8, cy + 2, 'lf4');
  for (let i = 0; i < 4; i++) {
    rect(x, fx + 3 + i * 2, fy + 1 - (i % 2) * 2, 1, 7, 'lf2');
    rect(x, fx + 3 + i * 2, fy + 1 - (i % 2) * 2, 1, 3, 'wd1');
  }
}
function pots(x, fx, fy) {
  const pot = (px0, flower) => {
    rect(x, px0 + 1, fy + 5, 7, 6, 'co1');
    rect(x, px0 + 1, fy + 5, 5, 6, 'co2');
    rect(x, px0, fy + 4, 9, 2, 'co3');
    rect(x, px0, fy + 5, 9, 1, 'co1');
    px(x, px0 + 2, fy + 6, 'co4');
    rect(x, px0 + 2, fy + 10, 5, 1, 'co0');
    rect(x, px0 + 4, fy - 1, 1, 5, 'lf2');
    px(x, px0 + 2, fy + 1, 'lf3', 2, 1);
    px(x, px0 + 5, fy + 2, 'lf3', 2, 1);
    disc(x, px0 + 4, fy - 3, 2, flower[0]);
    px(x, px0 + 4, fy - 3, flower[1]);
  };
  dither(x, fx + 1, fy + 10, 22, 2, 'lf2', 2);
  pot(fx + 1, ['ro4', 'go4']);
  // Watering can.
  rect(x, fx + 12, fy + 5, 7, 6, 'te1');
  rect(x, fx + 12, fy + 5, 6, 5, 'te3');
  px(x, fx + 13, fy + 6, 'te5', 2, 1);
  rect(x, fx + 13, fy + 3, 4, 1, 'te1');
  px(x, fx + 12, fy + 4, 'te1');
  px(x, fx + 17, fy + 4, 'te1');
  for (let k = 0; k < 4; k++) {
    px(x, fx + 19 + k, fy + 7 - k, 'te2');
  }
  px(x, fx + 22, fy + 2, 'mt4', 2, 2);
  pot(fx + 15, ['go3', 'co2']);
}
function hive(x, fx, fy) {
  dither(x, fx + 2, fy + 10, 10, 2, 'lf2', 2);
  rect(x, fx + 2, fy + 9, 8, 2, 'wd1');
  oval(x, fx + 6, fy + 5, 4, 4, 'go1');
  oval(x, fx + 6, fy + 5, 3, 3, 'go3');
  for (let j = -2; j <= 3; j += 2) {
    rect(x, fx + 3, fy + 5 + j, 7, 1, 'go2');
  }
  px(x, fx + 4, fy + 3, 'go4', 2, 1);
  rect(x, fx + 5, fy + 7, 3, 2, 'ink1');
}

// *-*-*-*-*-*-*-*-*-*-*-* living things *-*-*-*-*-*-*-*-*-*-*-*
function lerp(a, b, t) {
  return a + (b - a) * t;
}
// Worm body positions in pixels, interpolated between two ticks.
export function wormPoints(v, a, prev, alpha) {
  const pts = [];
  for (let i = 0; i < a.body.length; i++) {
    const to = a.body[i], from = prev && prev.length ? prev[Math.min(i, prev.length - 1)] : to;
    const far = Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]) > 1;
    const t = far ? 1 : alpha;
    pts.push([cellX(v, lerp(from[0], to[0], t)), cellY(v, lerp(from[1], to[1], t))]);
  }
  return pts;
}
// mood: 'idle' | 'happy' | 'munch' | 'dizzy' | 'sleep' | 'cheer'
// The body is one soft tube (outlines first, then fills) with segment seams,
// tiny walking feet and a traveling wiggle; the head sits on top with a face.
export function drawWorm(ctx, v, a, i, pts, now, { mood = 'idle', swell = -9, look = null, moving = true } = {}) {
  const k = WORM[i], n = pts.length;
  if (!n) {
    return;
  }
  const radius = j => (j === 0 ? 6 : j === n - 1 && n > 3 ? 3 : j === n - 2 && n > 3 ? 4 : 5) + (j > 0 && Math.abs(j - swell) < 0.75 ? 1 : 0);
  const dirs = pts.map((p, j) => {
    const q = j > 0 ? pts[j - 1] : null, r = pts[j + 1];
    const dx = q ? q[0] - p[0] : r ? p[0] - r[0] : a.d[0];
    const dy = q ? q[1] - p[1] : r ? p[1] - r[1] : a.d[1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  });
  const phase = now / (moving ? 95 : 300);
  const off = pts.map((p, j) => {
    const w = j === 0 ? 0 : Math.round(Math.sin(phase - j * 0.9) * 1.2);
    return [Math.round(p[0] - dirs[j][1] * w), Math.round(p[1] + dirs[j][0] * w)];
  });
  const samples = [];
  for (let j = n - 1; j >= 1; j--) {
    samples.push([off[j][0], off[j][1], radius(j)]);
    const [x1, y1] = off[j], [x2, y2] = off[j - 1];
    if (Math.abs(x1 - x2) + Math.abs(y1 - y2) <= 16) {
      samples.push([Math.round((x1 + x2) / 2), Math.round((y1 + y2) / 2), Math.min(radius(j), j - 1 === 0 ? 5 : radius(j - 1)) - 1]);
    }
  }
  for (const [x, y, r] of samples) {
    ditherOval(ctx, x + 1, y + 3, r, Math.max(2, r - 2), 'lf1', 2);
  }
  ditherOval(ctx, off[0][0] + 1, off[0][1] + 4, 6, 4, 'lf1', 2);
  // Feet: two nubs per segment that step in turn while crawling.
  for (let j = n - 2; j >= 1; j--) {
    const [x, y] = off[j], [dx, dy] = dirs[j], r = radius(j);
    const stepA = moving ? Math.round(Math.sin(phase * 1.4 - j * 1.6) * 1.5) : 0;
    for (const side of [-1, 1]) {
      const st = side < 0 ? stepA : -stepA;
      const fx = x - dy * side * (r + 1) + dx * st, fy = y + dx * side * (r + 1) + dy * st;
      px(ctx, fx, fy, k.o, 2, 2);
    }
  }
  for (const [x, y, r] of samples) {
    disc(ctx, x, y, r + 1, k.o);
  }
  for (const [x, y, r] of samples) {
    disc(ctx, x, y, r, k.s);
  }
  for (const [x, y, r] of samples) {
    disc(ctx, x - 1, y - 1, r - 1, k.b);
  }
  // Seams between segments, then a soft back highlight and spots.
  for (let j = n - 1; j >= 1; j--) {
    const [x1, y1] = off[j], [x2, y2] = off[j - 1];
    if (Math.abs(x1 - x2) + Math.abs(y1 - y2) > 16) {
      continue;
    }
    const [dx, dy] = dirs[j], mx = (x1 + x2) / 2 - dx * 1, my = (y1 + y2) / 2 - dy * 1, r = Math.min(radius(j), 5) - 1;
    for (let t = -r; t <= r - 1; t++) {
      px(ctx, mx - dy * t, my + dx * t, k.s);
    }
  }
  for (let j = n - 1; j >= 1; j--) {
    const [x, y] = off[j], r = radius(j);
    if (r >= 4) {
      px(ctx, x - 3, y - 3, k.l, 2, 1);
      px(ctx, x - 3, y - 2, k.l);
    }
    if (j % 2 === 0 && r >= 4) {
      px(ctx, x + 1, y - 1, k.spot, 2, 2);
    }
  }
  const [hx, hy] = off[0];
  disc(ctx, hx, hy, 7, k.o);
  disc(ctx, hx, hy, 6, k.s);
  disc(ctx, hx - 1, hy - 1, 5, k.b);
  px(ctx, hx - 4, hy - 4, k.l, 3, 1);
  px(ctx, hx - 4, hy - 3, k.l);
  drawFace(ctx, hx, hy, i, look || a.d, mood, now);
}
function drawFace(ctx, x, y, i, d, mood, now) {
  const k = WORM[i];
  const sx = Math.sign(d[0]), sy = Math.sign(d[1]);
  // Headgear: Pip wears two antennae with pink pom-poms, Fern a leaf sprout.
  const bob = Math.round(Math.sin(now / 180 + i * 2) * 0.8);
  if (i === 0) {
    for (const side of [-1, 1]) {
      px(ctx, x + side * 2 - (side < 0 ? 0 : 0), y - 7, k.o);
      px(ctx, x + side * 3, y - 8, k.o);
      px(ctx, x + side * 3, y - 9 + bob, k.o);
      const bx = x + side * 4 - (side < 0 ? 1 : 0), by = y - 12 + bob;
      rect(ctx, bx - 1, by, 4, 2, k.o);
      rect(ctx, bx, by - 1, 2, 4, k.o);
      px(ctx, bx, by, 'ro4', 2, 2);
      px(ctx, bx, by, 'cr0');
    }
  } else {
    ctx.drawImage(art().hat, x - 4, y - 11 + bob);
  }
  const ex = x + sx * 2, ey = y - 1 + sy * 2;
  const blink = mood === 'idle' && (Math.floor(now / 120 + i * 17) % 34 === 0);
  const eyes = [[ex - 3, ey], [ex + 2, ey]];
  px(ctx, ex - 5, ey + 3, k.blush, 2, 1);
  px(ctx, ex + 4, ey + 3, k.blush, 2, 1);
  for (const [cx, cy] of eyes) {
    if (mood === 'dizzy') {
      px(ctx, cx - 1, cy - 1, 'ink0');
      px(ctx, cx + 1, cy - 1, 'ink0');
      px(ctx, cx, cy, 'ink0');
      px(ctx, cx - 1, cy + 1, 'ink0');
      px(ctx, cx + 1, cy + 1, 'ink0');
    } else if (mood === 'happy' || mood === 'munch' || mood === 'cheer') {
      px(ctx, cx - 1, cy + 1, 'ink0');
      px(ctx, cx, cy, 'ink0');
      px(ctx, cx + 1, cy + 1, 'ink0');
    } else if (mood === 'sleep' || blink) {
      px(ctx, cx - 1, cy + 1, 'ink0', 3, 1);
    } else {
      px(ctx, cx - 1, cy - 1, 'ink0', 2, 3);
      px(ctx, cx - 1, cy - 1, 'cr0');
    }
  }
  if (mood === 'munch' || mood === 'cheer') {
    px(ctx, ex - 1, ey + 3, 'ink0', 3, 2);
    px(ctx, ex, ey + 4, 'ro2');
  } else if (mood === 'happy' || mood === 'idle') {
    px(ctx, ex - 1, ey + 3, 'ink0');
    px(ctx, ex, ey + 4, 'ink0');
    px(ctx, ex + 1, ey + 3, 'ink0');
  } else if (mood === 'dizzy') {
    px(ctx, ex - 1, ey + 4, 'ink0', 3, 1);
  }
}

export function drawFood(ctx, v, f, now, age, tick) {
  const A = art(), spr = A.food[f.k];
  const cx = cellX(v, f.x), cy = cellY(v, f.y);
  if (f.k === 'gold' && GOLD_LIFE - (tick - f.t) < 15 && Math.floor(now / 130) % 2) {
    return;
  }
  const pop = age < 240 ? Math.round(-4 * Math.sin(Math.PI * age / 240)) : 0;
  const bob = Math.sin(now / 260 + f.x * 1.7 + f.y * 0.9) > 0.35 ? -1 : 0;
  ditherOval(ctx, cx, cy + 5, 4, 1, 'lf1', 3);
  ctx.drawImage(spr, Math.round(cx - spr.width / 2), Math.round(cy - spr.height / 2 + bob + pop));
  // A slow twinkle tells you food is alive and grabbable.
  const tw = (now / 900 + f.x * 0.37 + f.y * 0.61) % 1;
  if (tw < 0.12 || f.k === 'gold') {
    const g = f.k === 'gold' ? (now / 140) % 4 : 2;
    sparkle(ctx, cx + 4, cy - 5 + bob, g < 2 ? 1 : 2, f.k === 'gold' ? 'go4' : 'cr0');
  }
}
export function sparkle(ctx, x, y, r, c = 'cr0') {
  x = Math.round(x);
  y = Math.round(y);
  px(ctx, x, y, c);
  for (let k = 1; k <= r; k++) {
    px(ctx, x - k, y, c);
    px(ctx, x + k, y, c);
    px(ctx, x, y - k, c);
    px(ctx, x, y + k, c);
  }
}
export function drawBush(ctx, v, b, s) {
  const A = art(), cx = cellX(v, b.x), cy = cellY(v, b.y);
  const grown = s.tick - b.t;
  if (solid(s, b)) {
    ditherOval(ctx, cx + 1, cy + 5, 6, 2, 'lf1', 2);
    ctx.drawImage(A.bush[(b.x + b.y) % 2], cx - 7, cy - 8);
    return;
  }
  const f = grown / SPROUT;
  // A sprout warns you a bush is coming: mound, then leaves, then a little ball.
  oval(ctx, cx, cy + 3, 3, 1, 'wd2');
  px(ctx, cx - 2, cy + 3, 'wd3', 2, 1);
  if (f < 0.35) {
    px(ctx, cx, cy, 'lf3');
    px(ctx, cx, cy + 1, 'lf2', 1, 2);
  } else if (f < 0.75) {
    rect(ctx, cx, cy - 1, 1, 4, 'lf2');
    px(ctx, cx - 2, cy - 2, 'lf3', 2, 1);
    px(ctx, cx + 1, cy - 3, 'lf4', 2, 1);
    px(ctx, cx - 3, cy - 1, 'lf2');
  } else {
    disc(ctx, cx, cy, 3, 'lf0');
    disc(ctx, cx, cy, 2, 'lf2');
    px(ctx, cx - 1, cy - 1, 'lf3');
  }
}
export function drawFlower(ctx, v, b, frame) {
  const spr = art().flowers[b.kind][frame];
  ctx.drawImage(spr, v.ox + b.x - 2, v.oy + b.y - 2);
}
// Pond ripples, bees around the hive, the window glow: tiny motions that keep the scene alive.
export function drawCritters(ctx, v, now, still) {
  for (const d of decor(v.w, v.h)) {
    const fx = v.ox + d.x * TILE, fy = v.oy + d.y * TILE;
    if (d.k === 'pond') {
      const t = (now / 1400) % 1, r = Math.round(2 + t * 6);
      if (t < 0.8) {
        const cx = fx + 15, cy = fy + 13;
        px(ctx, cx - r, cy, 'te3', 2, 1);
        px(ctx, cx + r - 1, cy, 'te3', 2, 1);
        px(ctx, cx - 1, cy - Math.ceil(r / 2), 'te3', 3, 1);
        px(ctx, cx - 1, cy + Math.ceil(r / 2), 'te3', 3, 1);
      }
    } else if (d.k === 'hive') {
      for (let b = 0; b < 2; b++) {
        const a = now / (still ? 900 : 420) + b * 3.1;
        const bx = fx + 6 + Math.cos(a) * (8 + b * 3), by = fy + 2 + Math.sin(a * 1.7) * 5;
        px(ctx, bx, by, 'go4');
        px(ctx, bx + 1, by, 'ink1');
        px(ctx, bx, by - 1, 'cr0');
      }
    }
  }
}

// *-*-*-*-*-*-*-*-*-*-*-* ambient *-*-*-*-*-*-*-*-*-*-*-*
export function ambient(seed) {
  const r = rng(seed + 5);
  return {
    leaves: Array.from({ length: 9 }, () => ({ x: r(), y: r(), sp: 0.4 + r() * 0.6, c: ['ro4', 'go3', 'lf4', 'cr0', 'co3'][Math.floor(r() * 5)], ph: r() * 6 })),
    flies: Array.from({ length: 2 }, (_, i) => ({ ax: 0.2 + r() * 0.6, ay: 0.2 + r() * 0.6, ph: r() * 6, k: i }))
  };
}
export function drawAmbient(ctx, v, amb, now, calm) {
  const speed = calm ? 0.4 : 1;
  for (const l of amb.leaves) {
    const t = now / 1000 * speed * l.sp;
    const x = ((l.x * v.cw + t * 9) % (v.cw + 20)) - 10, y = ((l.y * v.ch + t * 6) % (v.ch + 20)) - 10;
    const sway = Math.round(Math.sin(t * 2 + l.ph) * 3);
    px(ctx, x + sway, y, l.c, 2, 1);
    px(ctx, x + sway + (Math.sin(t * 3 + l.ph) > 0 ? 1 : 0), y + 1, l.c);
  }
  const A = art();
  for (const f of amb.flies) {
    const t = now / 1000 * speed;
    const x = v.ox + (0.5 + 0.45 * Math.sin(t * 0.31 + f.ph)) * v.w * TILE;
    const y = v.oy + (0.5 + 0.42 * Math.sin(t * 0.23 + f.ph * 2)) * v.h * TILE + Math.sin(t * 5 + f.ph) * 3;
    const frame = Math.floor(now / 140 + f.k) % 2;
    ctx.drawImage(A.fly[f.k][frame], Math.round(x) - 3, Math.round(y) - 2);
  }
}

// *-*-*-*-*-*-*-*-*-*-*-* signs and text *-*-*-*-*-*-*-*-*-*-*-*
// A wooden sign with pixel lettering, used for banners and the countdown.
export function sign(ctx, cx, cy, lines, { scale = 1, pad = 5 } = {}) {
  const widths = lines.map(([str, , sc]) => measureSign(str, sc || scale));
  const lh = lines.map(([, , sc]) => 9 * (sc || scale) + 2);
  const w = Math.max(...widths) + pad * 2, h = lh.reduce((a, b) => a + b, 0) + pad * 2 - 2;
  const x = Math.round(cx - w / 2), y = Math.round(cy - h / 2);
  rect(ctx, x + 1, y + h, w, 2, 'ink0');
  rect(ctx, x - 1, y - 1, w + 2, h + 2, 'wd0');
  rect(ctx, x, y, w, h, 'wd3');
  rect(ctx, x, y, w, 1, 'wd5');
  rect(ctx, x, y + h - 2, w, 2, 'wd2');
  px(ctx, x + 2, y + 2, 'wd1');
  px(ctx, x + w - 3, y + 2, 'wd1');
  let yy = y + pad;
  lines.forEach(([str, c, sc], n) => {
    text(ctx, str, cx, yy, c || 'cr0', { font: 'sign', scale: sc || scale, align: 'center', shadow: 'wd1' });
    yy += lh[n];
  });
}
export function measureSign(str, scale = 1) {
  return measure(str, { font: 'sign', scale });
}
// A small ink plate with lowercase lettering and a pointer, for name tags and points.
export function label(ctx, str, x, y, c = 'cr0') {
  const w = measure(str, { font: 'sign' });
  rect(ctx, x - Math.ceil(w / 2) - 2, y - 1, w + 4, 10, 'ink1');
  text(ctx, str, x, y - 1, c, { font: 'sign', align: 'center' });
  px(ctx, x - 1, y + 9, 'ink1', 3, 1);
  px(ctx, x, y + 10, 'ink1');
}
// Overlay portraits: one worm reacting (happy, cheer, sleep, dizzy) on a 48x34 card.
export function paintPortrait(ctx, i, mood, now = 600) {
  const body = [[35, 21], [26, 21], [18, 22], [11, 22]];
  drawWorm(ctx, { ox: 0, oy: 0 }, { d: [1, 0] }, i, body, now + i * 300, { mood, moving: false });
  if (mood === 'dizzy') {
    const A = art();
    ctx.drawImage(A.star, 26, 3);
    ctx.drawImage(A.star, 40, 6);
  } else if (mood === 'sleep') {
    text(ctx, 'z', 43, 3, 'cr0', { font: 'sign' });
    text(ctx, 'z', 39, -1, 'cr1', { font: 'sign' });
  } else if (mood === 'cheer') {
    sparkle(ctx, 8, 6, 2, 'go4');
    sparkle(ctx, 44, 4, 1, 'cr0');
  }
}
export { px, oval, ditherOval, PAL, DIZZY };
