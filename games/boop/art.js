// boop art: the lily pond at dusk, its two critters, the dewdrop ball and the
// reed gate. Everything is drawn from the shared palette at native resolution;
// the background is cached per size, orientation and time of day.
import { col, ellipse, dither, rect, rng, canvas as makeCanvas, sprite } from '../common/pixel.js';
import { L, W } from './core.js';

// Time of day follows the rally: golden hour -> dusk -> evening -> night.
// Versus plays on a lantern-festival evening.
export const STAGES = [
  { sky: ['pu2', 'co2', 'co3', 'go3', 'go4'], sun: 'go4', sunCore: 'cr0', sunY: .55, far: 'pu1', near: 'lf0', water: ['te1', 'te2', 'te3'], deep: 'te0', glint: ['go4', 'co3'], grass: ['lf2', 'lf3', 'lf4'], dirt: ['wd1', 'wd2', 'wd3'], stone: ['mt1', 'mt2', 'mt3'], flies: 0, stars: 0, glow: false },
  { sky: ['nt2', 'pu1', 'pu2', 'co2', 'co3'], sun: 'co3', sunCore: 'go4', sunY: .9, far: 'nt2', near: 'ink2', water: ['te0', 'te1', 'te2'], deep: 'nt1', glint: ['co3', 'pu3'], grass: ['lf1', 'lf2', 'lf3'], dirt: ['wd0', 'wd1', 'wd2'], stone: ['mt0', 'mt1', 'mt2'], flies: 3, stars: 6, glow: true },
  { sky: ['nt0', 'nt1', 'nt2', 'pu1', 'pu2'], moon: true, moonY: .7, far: 'nt1', near: 'ink1', water: ['nt0', 'te0', 'te1'], deep: 'nt0', glint: ['pu3', 'nt4'], grass: ['lf0', 'lf1', 'lf2'], dirt: ['wd0', 'wd0', 'wd1'], stone: ['mt0', 'mt1', 'mt2'], flies: 9, stars: 24, glow: true },
  { sky: ['nt0', 'nt0', 'nt1', 'nt1', 'nt2'], moon: true, moonY: .3, far: 'ink1', near: 'ink0', water: ['nt0', 'nt1', 'nt2'], deep: 'ink0', glint: ['nt5', 'cr1'], grass: ['lf0', 'lf0', 'lf1'], dirt: ['wd0', 'wd0', 'wd1'], stone: ['mt0', 'mt0', 'mt1'], flies: 16, stars: 48, glow: true },
  { sky: ['nt0', 'nt1', 'pu0', 'pu1', 'ro1'], moon: true, moonY: .45, far: 'pu0', near: 'ink1', water: ['nt0', 'te0', 'te1'], deep: 'nt0', glint: ['go3', 'ro3'], grass: ['lf0', 'lf1', 'lf2'], dirt: ['wd0', 'wd0', 'wd1'], stone: ['mt0', 'mt1', 'mt2'], flies: 8, stars: 30, glow: true, lanterns: true }
];
export const stageFor = (mode, level) => mode === 'versus' ? 4 : Math.min(3, level - 1);

// ---- layout ---------------------------------------------------------------
// Landscape: the ball travels left-right, banks are top and bottom.
// Portrait: the ball travels up-down, banks are left and right. The local
// player is always on the left (landscape) or at the bottom (portrait).
export function layout(NW, NH, port, mirror = false) {
  const lay = { NW, NH, port, mirror };
  if (!port) {
    lay.cx0 = Math.floor((NW - L) / 2);
    const bb = Math.max(14, Math.round((NH - W) * .3));
    lay.cy0 = NH - W - bb; lay.horizon = lay.cy0 - 8;
    lay.court = [lay.cx0, lay.cy0, L, W];
  } else {
    lay.cx0 = Math.floor((NW - W) / 2);
    const top = Math.max(22, Math.round((NH - L) * .5));
    lay.cy0 = top; lay.horizon = top - 15;
    lay.court = [lay.cx0, lay.cy0, W, L];
  }
  lay.S = (x, y) => port ? [lay.cx0 + y, lay.cy0 + (mirror ? x : L - x)] : [lay.cx0 + (mirror ? L - x : x), lay.cy0 + y];
  lay.toY = (sx, sy) => port ? sx - lay.cx0 : sy - lay.cy0;
  return lay;
}

// ---- small helpers -----------------------------------------------------------
function ring(ctx, cx, cy, rx, ry, c) {
  ctx.fillStyle = col(c);
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + .01))));
    if (w <= 0) continue;
    if (Math.abs(y) === ry) ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1);
    else { ctx.fillRect(Math.round(cx - w), Math.round(cy + y), 1, 1); ctx.fillRect(Math.round(cx + w - 1), Math.round(cy + y), 1, 1); }
  }
}
export { ring };
function px(ctx, x, y, c) { ctx.fillStyle = col(c); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
function halo(ctx, cx, cy, r, c) {
  ctx.fillStyle = col(c);
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = x * x + y * y; if (d > r * r || ((x + y + 64) & 1)) continue; ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
  }
}
export { halo };

function lilyPad(ctx, cx, cy, r, st, flower, R) {
  const [d, m, l] = [st.grass[0], st.grass[1], st.grass[2]];
  ellipse(ctx, cx, cy + 1, r + 1, Math.max(2, Math.round(r * .55)) + 1, st.water[0]);
  ellipse(ctx, cx, cy, r, Math.max(2, Math.round(r * .55)), d);
  ellipse(ctx, cx - 1, cy - 1, r - 1, Math.max(1, Math.round(r * .55) - 1), m);
  rect(ctx, cx - r + 2, cy - 1, 2, 1, l);
  // the notch
  const ry = Math.max(2, Math.round(r * .55));
  for (let i = 0; i < Math.min(ry, 3); i++) rect(ctx, cx + i, cy - ry + i, Math.max(1, 3 - i), 1, st.water[1]);
  if (flower) {
    const fx = cx - 1 + (R() * 3 | 0) - 1, fy = cy - 2;
    rect(ctx, fx - 1, fy, 4, 2, 'ro3'); rect(ctx, fx, fy - 1, 2, 1, 'ro4'); px(ctx, fx - 2, fy + 1, 'ro2'); px(ctx, fx + 3, fy + 1, 'ro2');
    px(ctx, fx, fy, 'go4'); px(ctx, fx + 1, fy, 'cr0');
  }
}

function tuft(ctx, x, y, st, R) {
  const c = st.grass[2], d = st.grass[1];
  px(ctx, x, y, c); px(ctx, x, y - 1, c); px(ctx, x - 1, y, d); px(ctx, x + 1, y, d);
  if (R() > .5) px(ctx, x + 1, y - 2, c); else px(ctx, x - 1, y - 2, c);
}
function flowerDot(ctx, x, y, R) {
  const c = ['ro4', 'cr0', 'go4', 'pu4', 'co4'][R() * 5 | 0];
  px(ctx, x, y, c); px(ctx, x + 1, y, c); px(ctx, x, y - 1, c); px(ctx, x + 1, y + 1, 'go3');
}
function stone(ctx, x, y, r, st) {
  ellipse(ctx, x, y, r, Math.max(1, r - 1), st.stone[0]);
  ellipse(ctx, x - 1, y - 1, Math.max(1, r - 1), Math.max(1, r - 2), st.stone[1]);
  rect(ctx, x - r + 1, y - Math.max(1, r - 1), 2, 1, st.stone[2]);
}
function cattail(ctx, x, y, h, st, lean = 0) {
  const s = st.grass[1], hd = st.dirt[1], hl = st.dirt[2];
  for (let i = 0; i < h; i++) px(ctx, x + (i > h * .6 ? lean : 0), y - i, i < 2 ? st.grass[0] : s);
  const tx = x + lean, ty = y - h;
  rect(ctx, tx - 1, ty - 4, 2, 5, hd); px(ctx, tx - 1, ty - 4, hl); px(ctx, tx, ty - 6, s); px(ctx, tx, ty - 5, s);
}
function reedBlade(ctx, x, y, h, st, lean) {
  for (let i = 0; i < h; i++) px(ctx, x + Math.round(lean * i / h), y - i, i < h * .4 ? st.grass[1] : st.grass[2]);
}
function lanternPost(ctx, x, y, st, lit) {
  rect(ctx, x, y - 14, 2, 14, 'wd1'); px(ctx, x, y - 14, 'wd2');
  rect(ctx, x - 2, y - 15, 6, 1, 'wd0');
  if (lit) halo(ctx, x + 1, y - 18, 5, 'go2');
  rect(ctx, x - 1, y - 20, 4, 5, 'go2'); rect(ctx, x, y - 19, 2, 3, lit ? 'go4' : 'go3');
  if (lit) px(ctx, x, y - 18, 'cr0');
  rect(ctx, x - 1, y - 21, 4, 1, 'wd0');
}

// ---- background: sky, trees, banks, water ---------------------------------
export function background(lay, si) {
  const st = STAGES[si], { NW, NH, port } = lay, cv = makeCanvas(NW, NH), ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const R = rng(7 + NW * 31 + NH * 17 + (port ? 5 : 0));
  const hz = lay.horizon;
  // water everywhere first (court and out zones), then the land on top
  rect(ctx, 0, 0, NW, NH, st.water[1]);
  const skyRoom = hz >= 18;
  // sky bands with dithered seams
  const bands = st.sky, bh = Math.max(1, hz / bands.length);
  for (let i = 0; i < bands.length; i++) {
    const y0 = Math.round(i * bh), y1 = Math.round((i + 1) * bh);
    rect(ctx, 0, y0, NW, y1 - y0, bands[i]);
    if (i) dither(ctx, 0, y0, NW, 2, bands[i - 1], 2);
  }
  for (let i = 0; i < st.stars; i++) { const x = R() * NW | 0, y = R() * (hz - 12) | 0; px(ctx, x, y, R() > .7 ? 'cr0' : 'nt4'); if (R() > .9) { px(ctx, x - 1, y, 'nt3'); px(ctx, x + 1, y, 'nt3'); } }
  // sun or moon (only when there is room for a sky)
  const bodyX = Math.round(NW * (port ? .72 : .7)), bodyY = Math.round(hz * (st.moon ? st.moonY : st.sunY));
  if (!skyRoom) { /* no sky body */ }
  else if (st.moon) {
    halo(ctx, bodyX, bodyY, 9, st.sky[2]);
    ellipse(ctx, bodyX, bodyY, 6, 6, 'cr1'); ellipse(ctx, bodyX - 1, bodyY - 1, 5, 5, 'cr0');
    px(ctx, bodyX + 2, bodyY + 1, 'cr2'); px(ctx, bodyX - 2, bodyY + 2, 'cr2'); rect(ctx, bodyX + 1, bodyY - 3, 2, 1, 'cr2');
  } else {
    halo(ctx, bodyX, bodyY, 12, st.sky[3]);
    ellipse(ctx, bodyX, bodyY, 8, 8, st.sun); ellipse(ctx, bodyX - 1, bodyY - 1, 5, 5, st.sunCore);
  }
  // distant trees: far layer then near layer
  const tree = (color, base, minR, maxR, step) => {
    for (let x = -6; x < NW + 8; x += step + (R() * step | 0)) {
      const r = minR + (R() * (maxR - minR) | 0), y = base - r + 2 - (R() * 3 | 0);
      ellipse(ctx, x, y, r, r + 1, color); ellipse(ctx, x + (R() > .5 ? 3 : -3), y + 3, r - 1, r - 1, color);
      rect(ctx, x - 1, y, 2, base - y, color);
    }
    rect(ctx, 0, base - 2, NW, 3, color);
  };
  if (skyRoom) { tree(st.far, hz - 3, 3, 7, 7); tree(st.near, hz + 1, 2, 5, 9); }
  else {
    // a tight phone frame: a hedge of bushes instead of a sliver of sky
    rect(ctx, 0, 0, NW, hz, st.near);
    for (let x = -4; x < NW + 6; x += 5 + (R() * 5 | 0)) { const r = 3 + (R() * 3 | 0); ellipse(ctx, x, hz - r + 2, r + 1, r, st.grass[0]); ellipse(ctx, x - 1, hz - r + 1, r, r - 1, st.grass[1]); if (R() > .6) flowerDot(ctx, x, hz - r, R); }
  }
  // far bank strip
  const fb0 = hz, fb1 = port ? hz + 7 : lay.cy0;
  rect(ctx, 0, fb0, NW, fb1 - fb0, st.grass[1]);
  for (let x = 0; x < NW; x++) { if (R() > .55) px(ctx, x, fb0, st.grass[2]); if (R() > .7) px(ctx, x, fb0 + 2 + (R() * 2 | 0), st.grass[0]); }
  rect(ctx, 0, fb1 - 2, NW, 1, st.dirt[1]); rect(ctx, 0, fb1 - 1, NW, 1, st.dirt[0]);
  for (let x = 2; x < NW; x += 5 + (R() * 9 | 0)) stone(ctx, x, fb1 - 1, 1 + (R() * 2 | 0), st);
  // reflection of the far bank and a band of sky glints on the water
  rect(ctx, 0, fb1, NW, 2, st.deep);
  for (let i = 0; i < NW * .5; i++) { const x = R() * NW | 0, y = fb1 + 3 + (Math.pow(R(), 2) * 14 | 0); rect(ctx, x, y, 2 + (R() * 4 | 0), 1, y < fb1 + 7 ? st.glint[1] : st.water[2]); }
  // reflection column under the sun or moon
  for (let y = fb1 + 2; y < fb1 + 34 && y < NH; y += 2) { const w = 2 + (R() * 6 | 0); rect(ctx, bodyX - (w >> 1) + (R() * 3 | 0) - 1, y, w, 1, (y - fb1) < 14 ? st.glint[0] : st.glint[1]); }

  const [cx, cy, cw, ch] = lay.court;
  // deeper water beyond the goal lines (the out zones)
  const deep = (x, y, w, h) => { if (w <= 0 || h <= 0) return; rect(ctx, x, y, w, h, st.water[0]); for (let i = 0; i < w * h / 160; i++) rect(ctx, x + (R() * w | 0), y + ((R() * h / 3 | 0) * 3), 2 + (R() * 3 | 0), 1, st.water[1]); };
  if (!port) { deep(0, cy, cx, ch); deep(cx + cw, cy, NW - cx - cw, ch); }
  else { deep(cx, fb1 + 2, cw, cy - fb1 - 2); deep(cx, cy + ch, cw, NH - cy - ch); }
  // calm ripple rows in the court: light crests, a few dark troughs
  for (let i = 0; i < cw * ch / 200; i++) { const x = cx + (R() * cw | 0), y = cy + 4 + ((R() * (ch - 6) / 4 | 0) * 4); rect(ctx, x, y, 2 + (R() * 4 | 0), 1, st.water[2]); if (R() > .6) rect(ctx, x + 1, y + 1, 2, 1, st.water[0]); }

  // near and side banks
  const grassFill = (x, y, w, h) => {
    rect(ctx, x, y, w, h, st.grass[1]);
    // soft darker patches, then tufts and a few flowers: texture with some order
    for (let i = 0; i < w * h / 260; i++) ellipse(ctx, x + R() * w, y + R() * h, 3 + (R() * 5 | 0), 1 + (R() * 2 | 0), st.grass[0]);
    for (let i = 0; i < w * h / 30; i++) px(ctx, x + R() * w, y + R() * h, st.grass[0]);
    for (let i = 0; i < w * h / 45; i++) tuft(ctx, x + 2 + R() * (w - 4), y + 3 + R() * (h - 3), st, R);
    for (let i = 0; i < w * h / 320; i++) flowerDot(ctx, x + 2 + R() * (w - 4), y + 3 + R() * (h - 4), R);
  };
  if (!port) {
    const y0 = cy + ch;
    rect(ctx, 0, y0, NW, 1, st.deep);
    grassFill(0, y0 + 4, NW, NH - y0 - 4);
    rect(ctx, 0, y0 + 1, NW, 3, st.dirt[1]); rect(ctx, 0, y0 + 1, NW, 1, st.dirt[2]); rect(ctx, 0, y0 + 3, NW, 1, st.dirt[0]);
    for (let x = 3; x < NW; x += 6 + (R() * 10 | 0)) stone(ctx, x, y0 + 2, 1 + (R() * 2 | 0), st);
    for (let x = 0; x < NW; x++) if (R() > .5) px(ctx, x, y0 + 4, st.grass[2]);
  } else {
    // side banks run the whole height between far bank and near shore
    const sides = [[0, cx], [cx + cw, NW - cx - cw]];
    for (const [x, w] of sides) grassFill(x, fb1, w, NH - fb1);
    for (const [edge, dir] of [[cx - 1, -1], [cx + cw, 1]]) {
      rect(ctx, edge - (dir < 0 ? 2 : 0), fb1, 3, NH - fb1, st.dirt[1]);
      rect(ctx, dir < 0 ? edge : edge, fb1, 1, NH - fb1, st.deep);
      for (let y = fb1 + 2; y < NH; y += 6 + (R() * 9 | 0)) stone(ctx, edge + (dir < 0 ? -2 : 2), y, 1 + (R() * 2 | 0), st);
    }
    // near shore under the local critter
    const y0 = cy + ch + 8;
    if (y0 < NH) {
      rect(ctx, cx, y0, cw, 1, st.deep);
      rect(ctx, cx, y0 + 1, cw, 3, st.dirt[1]); rect(ctx, cx, y0 + 1, cw, 1, st.dirt[2]);
      grassFill(cx, y0 + 4, cw, NH - y0 - 4);
      for (let x = cx + 3; x < cx + cw; x += 7 + (R() * 9 | 0)) stone(ctx, x, y0 + 2, 1 + (R() * 2 | 0), st);
    }
  }
  // float ropes along the goal lines: where the court ends
  for (const gx of [0, L]) for (let y = 2; y < W; y += 4) {
    const [sx, sy] = lay.S(gx, y), c = (y / 4 | 0) % 2 ? 'cr1' : 'ro3';
    if (port) { rect(ctx, sx, sy, 2, 1, c); px(ctx, sx + 2, sy, st.deep); } else { rect(ctx, sx, sy, 1, 2, c); px(ctx, sx, sy + 2, st.deep); }
  }
  // lily pads in the out zones and against the banks
  const pads = [];
  if (!port) {
    for (let i = 0; i < 9; i++) { const left = i % 2 === 0, x = left ? 4 + R() * (cx - 10) : cx + cw + 6 + R() * (NW - cx - cw - 10), y = cy + 6 + R() * (ch - 12); pads.push([x, y]); }
  } else {
    for (let i = 0; i < 5; i++) pads.push([cx + 8 + R() * (cw - 16), cy + ch + 2 + (R() * 3 | 0)]);
    for (let i = 0; i < 3; i++) pads.push([cx + 10 + R() * (cw - 20), cy - 5 - (R() * 2 | 0)]);
  }
  for (const [x, y] of pads) lilyPad(ctx, x | 0, y | 0, 3 + (R() * 4 | 0), st, R() > .55, R);
  // a little pier on one out zone (landscape) and lantern posts on the near shore
  if (!port && cx > 30) {
    const pxx = 6, py = cy + ch - 26;
    rect(ctx, pxx, py, cx - 14, 18, 'wd2');
    for (let y = py; y < py + 18; y += 3) { rect(ctx, pxx, y, cx - 14, 1, 'wd1'); px(ctx, pxx + (y * 7 % (cx - 16)), y + 1, 'wd3'); }
    rect(ctx, pxx, py, cx - 14, 1, 'wd4');
    for (const x of [pxx + 1, pxx + cx - 17]) { rect(ctx, x, py + 18, 2, 6, 'wd0'); }
  }
  return cv;
}

// Foreground: reeds and tufts in front of the action, only at the corners.
export function foreground(lay, si) {
  const st = STAGES[si], { NW, NH, port } = lay, cv = makeCanvas(NW, NH), ctx = cv.getContext('2d');
  const R = rng(99 + NW + NH * 3);
  const [cx, cy, cw, ch] = lay.court;
  const clump = (x0, x1, y, n, tall) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + R() * (x1 - x0) | 0, h = (tall * .5 + R() * tall * .6) | 0, lean = (R() * 3 | 0) - 1;
      if (R() > .45) cattail(ctx, x, y, h, st, lean); else reedBlade(ctx, x, y, h, st, (R() * 4 | 0) - 2);
    }
  };
  if (!port) {
    const y = NH - 2;
    clump(0, Math.max(4, cx - 4), y, Math.max(3, cx / 3 | 0), Math.min(30, NH - cy - ch + 18));
    clump(cx + cw + 4, NW, y, Math.max(3, (NW - cx - cw) / 3 | 0), Math.min(30, NH - cy - ch + 18));
    clump(cx + 30, cx + 60, y + 1, 3, 10); clump(cx + cw - 70, cx + cw - 40, y + 1, 3, 9);
    lanternPost(ctx, Math.max(4, cx - 14), NH - 4, st, st.glow);
    lanternPost(ctx, Math.min(NW - 6, cx + cw + 12), NH - 4, st, st.glow);
  } else {
    clump(2, cx - 4, NH - 2, Math.max(3, cx / 3 | 0), 26);
    clump(cx + cw + 4, NW - 2, NH - 2, Math.max(3, (NW - cx - cw) / 3 | 0), 26);
    clump(2, cx - 6, cy + ch * .45, 3, 14); clump(cx + cw + 6, NW - 2, cy + ch * .3, 3, 14);
    lanternPost(ctx, Math.max(4, cx - 12), cy + ch + 20, st, st.glow);
    lanternPost(ctx, Math.min(NW - 6, cx + cw + 10), cy + ch + 20, st, st.glow);
  }
  // festival lanterns strung over the far bank
  if (st.lanterns) {
    const y0 = lay.horizon - 6;
    for (let x = 0; x < NW; x++) px(ctx, x, y0 + Math.round(Math.sin(x / 40 * Math.PI) * 3) + 3, 'ink0');
    const cols = ['ro3', 'go3', 'co3', 'te4'];
    for (let x = 10, i = 0; x < NW - 4; x += 22, i++) {
      const y = y0 + Math.round(Math.sin(x / 40 * Math.PI) * 3) + 4;
      halo(ctx, x + 1, y + 2, 4, 'pu1');
      rect(ctx, x - 1, y, 4, 5, cols[i % 4]); px(ctx, x, y + 1, 'cr0'); rect(ctx, x, y + 5, 2, 1, 'wd0');
    }
  }
  return cv;
}

// ---- animated layers -------------------------------------------------------
export function waterGlints(ctx, lay, si, t, still) {
  const st = STAGES[si], R = rng(555), [cx, cy, cw, ch] = lay.court;
  for (let i = 0; i < 46; i++) {
    const x0 = R() * cw, y = cy + (R() * ch | 0), len = 2 + (R() * 4 | 0), sp = 3 + R() * 6, ph = R() * 6.28;
    const on = Math.sin(t * (still ? 0 : 1.6) + ph);
    if (on < .25) continue;
    const x = cx + ((x0 + (still ? 0 : t * sp)) % cw);
    const near = lay.port ? false : y < cy + 16;
    rect(ctx, x, y, Math.min(len, cx + cw - x), 1, on > .8 && near ? st.glint[1] : st.water[2]);
  }
}
export function fireflies(ctx, lay, si, t, extra = 0, still = false) {
  const st = STAGES[si], n = st.flies + extra; if (!n) return;
  const R = rng(31337), { NW, NH } = lay;
  for (let i = 0; i < n; i++) {
    const bx = R() * NW, by = lay.horizon - 6 + R() * (NH - lay.horizon), a = 6 + R() * 14, sp = .3 + R() * .5, ph = R() * 9;
    const x = bx + (still ? 0 : Math.sin(t * sp + ph) * a), y = by + (still ? 0 : Math.cos(t * sp * 1.3 + ph) * a * .5);
    const b = Math.sin(t * 2.2 + ph * 3);
    if (b < -.2) continue;
    if (b > .6) { px(ctx, x - 1, y, 'lf4'); px(ctx, x + 1, y, 'lf4'); px(ctx, x, y - 1, 'lf4'); px(ctx, x, y + 1, 'lf4'); }
    px(ctx, x, y, b > .3 ? 'go4' : 'lf5');
  }
}

// ---- the reed gate -------------------------------------------------------------
// g: {on,c,w,nc,k}; o: {appear, wobY, wob, warnY, warnOn, si}
export function gate(ctx, lay, g, t, o) {
  const st = STAGES[o.si], a = o.appear;
  const segs = [[0, (g.c - g.w / 2) * a], [W - (W - g.c - g.w / 2) * a, W]];
  for (const [y0, y1] of segs) {
    if (y1 - y0 < 1) continue;
    const [ax, ay] = lay.S(L / 2, y0), [bx, by] = lay.S(L / 2, y1);
    // a floating log: bright bark so it reads at any hour, foam along both sides
    if (!lay.port) {
      const top = Math.min(ay, by), len = Math.abs(by - ay);
      rect(ctx, ax - 2, top, 1, len, 'wd4'); rect(ctx, ax - 1, top, 2, len, 'wd3'); rect(ctx, ax + 1, top, 1, len, 'wd2'); rect(ctx, ax + 2, top, 1, len, 'wd1');
      for (let y = top + 3; y < top + len - 1; y += 9) rect(ctx, ax - 1, y, 3, 1, 'wd2');
      for (let y = top; y < top + len; y += 3) { const f = ((y >> 1) + Math.floor(t * 4)) % 3; if (f) { px(ctx, ax - 3, y, f === 1 ? 'cr1' : 'te4'); px(ctx, ax + 3, y + 1, f === 2 ? 'cr1' : 'te4'); } }
    } else {
      const left = Math.min(ax, bx), len = Math.abs(bx - ax);
      rect(ctx, left, ay - 2, len, 1, 'wd4'); rect(ctx, left, ay - 1, len, 2, 'wd3'); rect(ctx, left, ay + 1, len, 1, 'wd2'); rect(ctx, left, ay + 2, len, 1, 'wd1');
      for (let x = left + 3; x < left + len - 1; x += 9) rect(ctx, x, ay - 1, 1, 3, 'wd2');
      for (let x = left; x < left + len; x += 3) { const f = ((x >> 1) + Math.floor(t * 4)) % 3; if (f) { px(ctx, x, ay + 3, f === 1 ? 'cr1' : 'te4'); } }
    }
    // reeds splaying off the log; the ones near a catch shiver
    let n = 0;
    for (let y = y0 + 2; y < y1 - 1; y += 4, n++) {
      const [sx, sy] = lay.S(L / 2, y), i = Math.round(y);
      const near = o.wob > 0 && Math.abs(y - o.wobY) < 12 ? (Math.sin(t * 60 + i) > 0 ? 1 : -1) : 0;
      const side = n % 2 ? 1 : -1, h = 5 + (i * 7 % 4), lean = lay.port ? (Math.sin(t * 1.3 + i) > .8 ? 1 : 0) : side * 2;
      const bx0 = sx + (lay.port ? 0 : side) + near, by0 = lay.port ? sy - 2 : sy;
      for (let k = 0; k < h; k++) px(ctx, bx0 + Math.round(lean * k / h), by0 - k, k < h / 2 ? 'lf2' : 'lf3');
      const tx = bx0 + lean, ty = by0 - h;
      if (n % 3 !== 1) { rect(ctx, tx - 1, ty - 3, 2, 4, 'wd1'); px(ctx, tx - 1, ty - 3, 'wd3'); px(ctx, tx, ty - 4, 'lf3'); }
      else { px(ctx, tx, ty, 'lf4'); px(ctx, tx + (lean > 0 ? 1 : -1), ty - 1, 'lf4'); }
    }
  }
  if (a < .99) return;
  // lantern posts mark the gap
  for (const y of [g.c - g.w / 2, g.c + g.w / 2]) {
    const [sx, sy] = lay.S(L / 2, y);
    if (st.glow) halo(ctx, sx, sy - 8, 6, 'go2');
    rect(ctx, sx - 1, sy - 5, 2, 7, 'wd0'); px(ctx, sx - 1, sy - 5, 'wd2');
    rect(ctx, sx - 3, sy - 11, 6, 6, 'wd0'); rect(ctx, sx - 2, sy - 10, 4, 4, 'go3'); rect(ctx, sx - 1, sy - 9, 2, 2, st.glow ? 'cr0' : 'go4');
    rect(ctx, sx - 2, sy - 12, 4, 1, 'wd1'); px(ctx, sx, sy - 13, 'wd1');
    ring(ctx, sx, sy + 2, 4, 1, 'te4');
  }
  // telegraph: ghost lanterns wait where the gap will hop to, blinking faster as it nears;
  // little chevrons on the real posts point the way.
  if (g.k > 0) {
    const on = Math.floor(t * (3 + g.k * 10)) % 2 === 0, dir = Math.sign(g.nc - g.c);
    for (const y of [g.nc - g.w / 2, g.nc + g.w / 2]) {
      const [sx, sy] = lay.S(L / 2, y);
      if (on && st.glow) halo(ctx, sx, sy - 8, 4, 'go1');
      rect(ctx, sx - 2, sy - 10, 4, 4, on ? 'go4' : 'go1'); px(ctx, sx - 1, sy - 9, on ? 'cr0' : 'go2');
      ring(ctx, sx, sy + 2, 3, 1, on ? 'go3' : st.water[2]);
    }
    if (dir) for (const y of [g.c - g.w / 2, g.c + g.w / 2]) {
      const [sx, sy] = lay.S(L / 2, y + dir * 6), c = on ? 'go4' : 'go3';
      if (!lay.port) { px(ctx, sx, sy + dir, c); px(ctx, sx - 1, sy, c); px(ctx, sx + 1, sy, c); px(ctx, sx - 2, sy - dir, c); px(ctx, sx + 2, sy - dir, c); }
      else { px(ctx, sx + dir, sy - 3, c); px(ctx, sx, sy - 4, c); px(ctx, sx, sy - 2, c); px(ctx, sx - dir, sy - 5, c); px(ctx, sx - dir, sy - 1, c); }
    }
  }
  // the ball is about to hit the reeds: a little warning spark where it will land
  if (o.warnOn && Math.floor(t * 12) % 2 === 0) {
    const [sx, sy] = lay.S(L / 2, o.warnY);
    rect(ctx, sx - 1, sy - 13, 2, 4, 'cr0'); rect(ctx, sx - 1, sy - 8, 2, 1, 'cr0');
    px(ctx, sx - 2, sy - 12, 'go3'); px(ctx, sx + 1, sy - 12, 'go3');
  }
}

// ---- impacts -------------------------------------------------------------------------------
export function impact(ctx, x, y, c, big) {
  x = Math.round(x); y = Math.round(y); const r = big ? 5 : 3;
  rect(ctx, x - r, y, r * 2 + 1, 1, c); rect(ctx, x, y - r, 1, r * 2 + 1, c);
  rect(ctx, x - 1, y - 1, 3, 3, c);
  if (big) { px(ctx, x - 3, y - 3, c); px(ctx, x + 3, y - 3, c); px(ctx, x - 3, y + 3, c); px(ctx, x + 3, y + 3, c); }
}
// A column of water thrown up where the dewdrop leaves the court.
export function splash(ctx, x, y, t, port) {
  const k = t / .45, h = Math.round(Math.sin(Math.min(1, k) * Math.PI) * 12);
  if (h <= 0) return;
  x = Math.round(x); y = Math.round(y);
  rect(ctx, x - 2, y - h, 5, h, 'te4'); rect(ctx, x - 1, y - h - 2, 3, h, 'te5'); rect(ctx, x, y - h - 3, 1, 2, 'cr0');
  px(ctx, x - 4, y - h + 2, 'te5'); px(ctx, x + 4, y - h + 3, 'te5'); px(ctx, x - 3, y - h - 1, 'cr1'); px(ctx, x + 3, y - h, 'cr1');
  void port;
}

// ---- the drifting turtle (versus bumper) -------------------------------------------
export function turtle(ctx, lay, y, t, spin, si) {
  const [sx, sy] = lay.S(L / 2, y), st = STAGES[si];
  ellipse(ctx, sx, sy + 3, 10, 3, st.water[0]);
  ring(ctx, sx, sy + 3, 11, 3, st.water[2]);
  const pad = Math.sin(t * 5) > 0 ? 1 : 0;
  // flippers paddle, the head peeks out unless it was just bonked
  for (const [dx, dy, ph] of [[-9, -3, 0], [7, -3, 1], [-9, 3, 1], [7, 3, 0]]) { const o = (pad + ph) % 2; rect(ctx, sx + dx + (dx < 0 ? -o : o), sy + dy, 3, 2, 'lf3'); px(ctx, sx + dx + (dx < 0 ? -o : o + 2), sy + dy + 1, 'lf2'); }
  if (spin <= 0) { rect(ctx, sx - 2, sy - 10, 5, 4, 'lf1'); rect(ctx, sx - 1, sy - 10, 3, 3, 'lf4'); px(ctx, sx - 1, sy - 9, 'ink0'); px(ctx, sx + 1, sy - 9, 'ink0'); px(ctx, sx, sy - 8, 'lf3'); }
  else { rect(ctx, sx - 1, sy - 8, 3, 2, 'lf3'); }
  // shell: dark rim, green dome, plates, a petal someone left on it
  ellipse(ctx, sx, sy, 9, 7, 'lf0');
  ellipse(ctx, sx, sy + 1, 8, 5, 'go1');
  ellipse(ctx, sx, sy - 1, 8, 5, 'lf2');
  const r = spin > 0 ? (Math.floor(spin * 24) % 3) - 1 : 0;
  rect(ctx, sx - 2 + r, sy - 3, 4, 3, 'lf3'); rect(ctx, sx - 1 + r, sy - 4, 2, 1, 'lf4');
  for (const [dx, dy] of [[-6, -2], [4, -2], [-5, 1], [3, 1]]) rect(ctx, sx + dx + r, sy + dy, 3, 2, 'lf3');
  px(ctx, sx - 5 + r, sy - 3, 'lf4'); px(ctx, sx + 5 + r, sy - 3, 'lf4');
  px(ctx, sx + 2 + r, sy - 4, 'ro4'); px(ctx, sx + 3 + r, sy - 4, 'ro3');
}

// ---- critters -------------------------------------------------------------------------
// kind 0: pip, a rose axolotl with feathery gills. kind 1: moss, a teal pond frog with a sprout.
const KITS = [
  { o: 'ink1', d: 'ro1', m: 'ro2', b: 'ro3', l: 'ro4', belly: 'ro4', cheek: 'co3', nose: 'ro1', acc: 'ro2', acc2: 'ro4' },
  { o: 'ink1', d: 'te1', m: 'te2', b: 'te3', l: 'te4', belly: 'te5', cheek: 'ro3', nose: 'te1', acc: 'lf3', acc2: 'lf4' }
];
// o: {t, sq, axis:'h'|'v', look:[lx,ly], blink, mood, nose, face:[fx,fy], hop}
export function critter(ctx, kind, cx, cy, o) {
  const K = KITS[kind], t = o.t || 0;
  let rx = 9, ry = 8;
  const sq = o.sq || 0;
  if (o.axis === 'h') { rx = Math.round(9 - 2 * sq); ry = Math.round(8 + sq); } else { ry = Math.round(8 - 2 * sq); rx = Math.round(9 + 2 * sq); }
  cx = Math.round(cx); cy = Math.round(cy - (o.hop || 0));
  const fx = cx + (o.face?.[0] || 0), fy = cy + (o.face?.[1] || 0);
  // gills / eye bumps / sprout behind the body
  if (kind === 0) {
    // three feathery gills on each side, tips waving
    const plumes = [[[-9, -5], [-10, -6], [-11, -7], [-12, -8]], [[-9, -2], [-10, -2], [-11, -2], [-12, -2]], [[-9, 1], [-10, 2], [-11, 3]]];
    for (const sd of [-1, 1]) plumes.forEach((pl, k) => {
      const wig = Math.sin(t * 5 + k + sd) > .4 ? 1 : 0;
      pl.forEach(([dx, dy], j) => {
        const x = sd < 0 ? cx + dx - (rx - 9) : cx - dx - 1 + (rx - 9), y = cy + dy - (j === pl.length - 1 ? wig : 0);
        rect(ctx, x, y, 1, 2, j === pl.length - 1 ? K.acc2 : K.acc);
      });
    });
  } else {
    rect(ctx, cx, cy - ry - 4, 1, 3, 'lf2');
    rect(ctx, cx + 1, cy - ry - 5, 3, 2, 'lf4'); px(ctx, cx + 3, cy - ry - 4, 'lf3'); px(ctx, cx - 1, cy - ry - 4, 'lf3');
  }
  // silhouette, base, shading
  ellipse(ctx, cx, cy, rx + 1, ry + 1, K.o);
  const bumps = kind === 1 ? [[fx - 4, cy - ry + 1], [fx + 4, cy - ry + 1]] : [];
  for (const [bx, by] of bumps) ellipse(ctx, bx, by, 4, 4, K.o);
  ellipse(ctx, cx, cy, rx, ry, K.m);
  ellipse(ctx, cx - 1, cy - 1, rx - 1, ry - 1, K.b);
  for (const [bx, by] of bumps) ellipse(ctx, bx, by, 3, 3, K.b);
  rect(ctx, cx - rx + 3, cy - ry + 2, 2, 1, K.l); px(ctx, cx - rx + 2, cy - ry + 3, K.l); px(ctx, cx - rx + 2, cy - ry + 4, K.l);
  ellipse(ctx, cx, cy + ry - 3, Math.max(2, rx - 4), 2, K.belly);
  // little feet paddling
  const pad = o.moving && Math.sin(t * 18) > 0 ? 1 : 0;
  rect(ctx, cx - 6, cy + ry, 3, 1, K.d); rect(ctx, cx + 3, cy + ry - pad, 3, 1, K.d);
  // face
  const lx = o.look ? Math.round(Math.max(-1, Math.min(1, o.look[0]))) : 0, ly = o.look ? Math.round(Math.max(-1, Math.min(1, o.look[1]))) : 0;
  const mood = o.mood || 'idle';
  const eyes = kind === 1 ? bumps.map(([bx, by]) => [bx - 1, by - 1]) : [[fx - 4, fy - 2], [fx + 3, fy - 2]];
  for (const [ex, ey] of eyes) {
    if (kind === 1) { ellipse(ctx, ex + 1, ey + 1, 2, 2, mood === 'sleep' || o.blink ? K.b : 'cr0'); }
    if (mood === 'happy' || mood === 'sleep') {
      const up = mood === 'happy';
      px(ctx, ex - 1, ey + (up ? 2 : 1), 'ink0'); px(ctx, ex, ey + (up ? 1 : 2), 'ink0'); px(ctx, ex + 1, ey + (up ? 1 : 2), 'ink0'); px(ctx, ex + 2, ey + (up ? 2 : 1), 'ink0');
    } else if (o.blink) {
      rect(ctx, ex, ey + 2, 2, 1, 'ink0');
    } else if (mood === 'oops') {
      rect(ctx, ex - 1 + lx, ey + ly, 3, 3, 'ink0'); px(ctx, ex - 1 + lx, ey + ly, 'cr0');
    } else {
      const h = kind === 1 ? 2 : 3;
      rect(ctx, ex + lx, ey + ly + (kind === 1 ? 0 : 0), 2, h, 'ink0'); px(ctx, ex + lx + (lx > 0 ? 1 : 0), ey + ly, 'cr0');
      if (mood === 'sad') { px(ctx, ex - 1, ey - 1, K.d); px(ctx, ex + 2, ey - 2, K.d); }
    }
  }
  // cheeks, the nose that does the booping, a mouth
  const ny = kind === 1 ? fy + 1 : fy + 2;
  rect(ctx, fx - 7, ny, 2, 1, K.cheek); rect(ctx, fx + 5, ny, 2, 1, K.cheek);
  rect(ctx, fx - 1, ny, 2, 1, o.nose ? 'cr0' : K.nose);
  if (o.nose) { px(ctx, fx - 2, ny - 1, 'go4'); px(ctx, fx + 1, ny - 1, 'go4'); }
  if (mood === 'happy') { px(ctx, fx - 2, ny + 2, 'ink0'); rect(ctx, fx - 1, ny + 3, 2, 1, 'ink0'); px(ctx, fx + 1, ny + 2, 'ink0'); rect(ctx, fx - 1, ny + 2, 2, 1, 'ro2'); }
  else if (mood === 'oops') { rect(ctx, fx - 1, ny + 2, 2, 2, 'ink0'); }
  else if (mood === 'sad') { rect(ctx, fx - 1, ny + 2, 2, 1, 'ink0'); px(ctx, fx - 2, ny + 3, 'ink0'); px(ctx, fx + 1, ny + 3, 'ink0'); const [ex, ey] = eyes[0]; rect(ctx, ex, ey + 4 + (Math.floor(t * 3) % 3), 1, 2, 'te5'); }
  else { px(ctx, fx - 2, ny + 2, K.d); px(ctx, fx + 1, ny + 2, K.d); rect(ctx, fx - 1, ny + 2, 2, 1, K.o); }
}

// ---- ball ----------------------------------------------------------------------------------
// Sprites are built lazily so the module can load where no canvas exists (tests).
let SPR = null;
function spr() {
  if (SPR) return SPR;
  const k = { a: 'go2', b: 'go3', c: 'go4', w: 'cr0' };
  SPR = {
    ball: sprite(['.bbb.', 'bccwb', 'bcccb', 'acccb', '.aba.'], k, 'boop-ball'),
    ballH: sprite(['.bbbbb.', 'bcccwcb', 'acccccb', '.aabaa.'], k, 'boop-ball-h'),
    ballV: sprite(['.bb.', 'bcwb', 'bccb', 'bccb', 'accb', 'acca', '.aa.'], k, 'boop-ball-v'),
    heart: sprite(['.##.##.', '#ab####', '#b#####', '.#####.', '..###..', '...#...'], { '#': 'ro3', a: 'cr0', b: 'ro4' }, 'boop-heart'),
    heartEmpty: sprite(['.##.##.', '#..#..#', '#.....#', '.#...#.', '..#.#..', '...#...'], { '#': 'mt1' }, 'boop-heart-empty'),
    sound: sprite(['...#....', '..##.#..', '####..#.', '####.#.#', '####..#.', '..##.#..', '...#....'], { '#': 'ink1' }, 'boop-sound'),
    mute: sprite(['...#....', '..##....', '####.#.#', '####..#.', '####.#.#', '..##....', '...#....'], { '#': 'ink1' }, 'boop-mute'),
    pause: sprite(['##.##', '##.##', '##.##', '##.##', '##.##', '##.##', '##.##'], { '#': 'ink1' }, 'boop-pause')
  };
  return SPR;
}
export const icons = () => spr();
export function ball(ctx, sx, sy, o = {}) {
  sx = Math.round(sx); sy = Math.round(sy);
  if (o.glow) halo(ctx, sx, sy, 5, o.glowColor || 'go2');
  const S = spr(), s = o.sq === 'h' ? S.ballH : o.sq === 'v' ? S.ballV : S.ball;
  ctx.drawImage(s, sx - (s.width >> 1), sy - (s.height >> 1));
}
