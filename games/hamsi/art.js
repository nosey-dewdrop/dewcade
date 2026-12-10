// hamsi art: a glass fanus on a lace doily, on a wooden table in a plum attic. Every pixel
// comes from the shared palette. Static parts (wall, window, table, bowl glass and water) are
// baked once per layout; the hamsi, the toy diver, the castle and its octopus, the chest, the
// gull, the bottle, bubbles and the timer tube are drawn every frame at native resolution.
import { col, sprite, canvas, rect, rng, text } from '../common/pixel.js';

// *-*-*-*-*-*-*-*-*-*-*-* tiers *-*-*-*-*-*-*-*-*-*-*-*
// kıyı, açık deniz, derin su, dip dalgası, hamsilyon: shallow light to the gold of the treasure.
export const TIER_COLORS = ['te4', 'nt4', 'pu3', 'ro3', 'go3'];
export const TIER_HEX = ['#82c9bf', '#7a9ddb', '#b083d1', '#df8590', '#e2b649'];

// *-*-*-*-*-*-*-*-*-*-*-* primitives *-*-*-*-*-*-*-*-*-*-*-*
export const px = (ctx, x, y, c, w = 1, h = 1) => { ctx.fillStyle = col(c); ctx.fillRect(Math.round(x), Math.round(y), w, h); };
const M = [[0, 2], [3, 1]];
export function dspan(ctx, x0, x1, y, c, level) {
  if (level <= 0) { return; }
  ctx.fillStyle = col(c);
  for (let x = Math.round(x0); x <= x1; x++) { if (M[y & 1][x & 1] < level) { ctx.fillRect(x, y, 1, 1); } }
}
export function disc(ctx, cx, cy, r, c) {
  ctx.fillStyle = col(c); cx = Math.round(cx); cy = Math.round(cy);
  for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt((r + 0.5) * (r + 0.5) - y * y)); ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
}
export function ditherDisc(ctx, cx, cy, r, c, level) {
  cx = Math.round(cx); cy = Math.round(cy);
  for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt((r + 0.5) * (r + 0.5) - y * y)); dspan(ctx, cx - w, cx + w, cy + y, c, level); }
}
function oval(ctx, cx, cy, rx, ry, c) {
  ctx.fillStyle = col(c);
  for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5))))); ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); }
}
function ovalW(rx, ry, y) { return Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5))))); }
function line(ctx, x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy; ctx.fillStyle = col(c);
  for (let i = 0; i < 2000; i++) {
    ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) { break; }
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
export { line };

// *-*-*-*-*-*-*-*-*-*-*-* bowl geometry *-*-*-*-*-*-*-*-*-*-*-*
// A sphere with its top cut off: lip at 76% up, water at 44% up, a flat foot at 92% down.
export function bowlGeom(cx, cy, R) {
  cx = Math.round(cx); cy = Math.round(cy);
  const hw = y => { const d = y + 0.5 - cy; return d * d > R * R ? -1 : Math.floor(Math.sqrt(R * R - d * d)); };
  const lipY = Math.round(cy - R * 0.76), waterY = Math.round(cy - R * 0.44), baseY = Math.round(cy + R * 0.92);
  const lipA = hw(lipY), lipB = Math.max(2, Math.round(lipA * 0.2));
  const waterA = hw(waterY) - 1, waterB = Math.max(2, Math.round(waterA * 0.14));
  const floorY = baseY - 2, sandY = floorY - 1;
  const bedH = Math.max(6, Math.round(R * 0.13)), bedTop = floorY - bedH;
  // water spans: top half of the surface ellipse, then the full width of the glass
  const rows = [];
  for (let y = waterY - waterB; y <= floorY; y++) {
    const half = y < waterY ? ovalW(waterA, waterB, y - waterY) : hw(y) - 1;
    if (half > 0) { rows.push([y, cx - half, cx + half]); }
  }
  const span = y => { const r = rows[y - rows[0][0]]; return r ? r : null; };
  let clip = null;
  const clipPath = () => {
    if (clip || typeof Path2D === 'undefined') { return clip; }
    clip = new Path2D(); for (const [y, a, b] of rows) { clip.rect(a, y, b - a + 1, 1); }
    return clip;
  };
  const top = waterY + 7, bottom = bedTop - 6;
  const depthY = f => Math.round(top + Math.max(0, Math.min(1, f)) * (bottom - top));
  return { cx, cy, R, hw, lipY, lipA, lipB, waterY, waterA, waterB, baseY, floorY, sandY, bedH, bedTop, rows, span, clipPath, depthY };
}
export function inWater(B, x, y) { const s = B.span(Math.round(y)); return !!s && x >= s[1] && x <= s[2]; }

// *-*-*-*-*-*-*-*-*-*-*-* water colour *-*-*-*-*-*-*-*-*-*-*-*
// The fanus is a small sea: sunlit at the top, the deep blue of night at the bottom.
const BANDS = [[0.05, 'te4'], [0.28, 'te3'], [0.55, 'te2'], [0.8, 'te1'], [1.01, 'nt1']];
function band(f) { for (let i = 0; i < BANDS.length; i++) { if (f < BANDS[i][0]) { return i; } } return BANDS.length - 1; }
function waterRow(ctx, B, y, a, b) {
  const f = (y - B.waterY) / (B.floorY - B.waterY), i = band(f);
  px(ctx, a, y, BANDS[i][1], b - a + 1, 1);
  // two dithered rows ahead of the next band, so depth reads as texture, not stripes
  const next = BANDS[i + 1];
  if (next) {
    const edge = B.waterY + BANDS[i][0] * (B.floorY - B.waterY), d = edge - y;
    if (d < 1.5) { dspan(ctx, a, b, y, next[1], 3); } else if (d < 3) { dspan(ctx, a, b, y, next[1], 2); } else if (d < 5) { dspan(ctx, a, b, y, next[1], 1); }
  }
}

// *-*-*-*-*-*-*-*-*-*-*-* the room *-*-*-*-*-*-*-*-*-*-*-*
function wall(ctx, W, yT, seed) {
  rect(ctx, 0, 0, W, yT, 'pu0');
  const r = rng(seed);
  // wallpaper: dotted pinstripes, little diamonds and the odd rosebud
  for (let x = 5; x < W; x += 12) { for (let y = 0; y < yT; y++) { if ((y & 3) !== 3) { px(ctx, x, y, 'ink2'); } } }
  for (let y = 7, row = 0; y < yT - 3; y += 13, row++) {
    for (let x = 11 + (row & 1) * 6, i = 0; x < W; x += 12, i++) {
      if ((i + row) % 5 === 2) {
        px(ctx, x, y - 1, 'ro1'); px(ctx, x - 1, y, 'ro1'); px(ctx, x + 1, y, 'ro2'); px(ctx, x, y + 1, 'ro1'); px(ctx, x, y, 'ro3'); px(ctx, x + 1, y + 2, 'lf1');
      } else {
        px(ctx, x, y - 1, 'pu1'); px(ctx, x - 1, y, 'pu1'); px(ctx, x + 1, y, 'pu1'); px(ctx, x, y + 1, 'pu1'); px(ctx, x, y, r() < 0.5 ? 'pu2' : 'pu1');
      }
    }
  }
  // the ceiling corner is darker, the wall meets the table in a soft shadow
  for (let y = 0; y < 6; y++) { dspan(ctx, 0, W - 1, y, 'ink1', 4 - Math.floor(y / 1.6)); }
  for (let y = yT - 3; y < yT; y++) { dspan(ctx, 0, W - 1, y, 'ink1', y - yT + 4); }
}
function skyline(ctx, x0, yH, w, c, lit, r) {
  // a few domes, minarets and a stone tower on the far shore
  const dome = (x, rr) => { for (let y = 0; y <= rr; y++) { const hwid = Math.round(Math.sqrt(rr * rr - y * y)); px(ctx, x - hwid, yH - y, c, hwid * 2 + 1, 1); } px(ctx, x, yH - rr - 2, c, 1, 2); };
  const minaret = (x, hgt) => { px(ctx, x, yH - hgt, c, 1, hgt); px(ctx, x - 1, yH - Math.round(hgt * 0.7), c, 3, 1); px(ctx, x, yH - hgt - 2, c, 1, 2); };
  const s = Math.max(1, Math.round(w / 60));
  px(ctx, x0, yH - 1, c, w, 2);
  const m = x0 + Math.round(w * 0.24);
  dome(m, 4 * s); dome(m - 6 * s, 2 * s); dome(m + 6 * s, 2 * s); minaret(m - 9 * s, 10 * s); minaret(m + 9 * s, 10 * s);
  const t = x0 + Math.round(w * 0.72);
  px(ctx, t - s, yH - 9 * s, c, 2 * s + 1, 9 * s); for (let i = 0; i < 3 * s; i++) { px(ctx, t - s + Math.floor(i / 2), yH - 9 * s - i - 1, c, Math.max(1, 2 * s + 1 - i), 1); }
  px(ctx, x0 + Math.round(w * 0.5), yH - 3 * s, c, 4 * s, 3 * s);
  px(ctx, x0 + Math.round(w * 0.86), yH - 2 * s, c, 5 * s, 2 * s);
  if (lit) { for (let i = 0; i < Math.round(w / 9); i++) { px(ctx, x0 + Math.floor(r() * w), yH - 1 - Math.floor(r() * 3 * s), 'go3'); } }
}
function windowArt(ctx, Wn, night, seed) {
  const { x, y, w, h } = Wn, r = rng(seed + 3);
  const gx = x + 3, gy = y + 3, gw = w - 6, gh = h - 6, horizon = gy + Math.round(gh * 0.62);
  // sky
  for (let j = 0; j < horizon - gy; j++) {
    const f = j / (horizon - gy);
    if (night) { px(ctx, gx, gy + j, f < 0.45 ? 'nt0' : 'nt1', gw, 1); if (f > 0.3 && f < 0.45) { dspan(ctx, gx, gx + gw - 1, gy + j, 'nt1', 2); } if (f > 0.75) { dspan(ctx, gx, gx + gw - 1, gy + j, 'nt2', f > 0.9 ? 2 : 1); } }
    else { px(ctx, gx, gy + j, f < 0.5 ? 'nt4' : 'nt5', gw, 1); if (f > 0.38 && f < 0.5) { dspan(ctx, gx, gx + gw - 1, gy + j, 'nt5', 2); } if (f > 0.85) { dspan(ctx, gx, gx + gw - 1, gy + j, 'te5', 2); } }
  }
  const mx = gx + Math.round(gw * 0.74), my = gy + Math.round(gh * 0.2), mr = Math.max(3, Math.round(gw / 16));
  if (night) {
    for (let i = 0; i < Math.round(gw * gh / 55); i++) { const sx = gx + Math.floor(r() * gw), sy = gy + Math.floor(r() * (horizon - gy - 4)); px(ctx, sx, sy, r() < 0.3 ? 'go4' : r() < 0.5 ? 'nt5' : 'cr0'); }
    disc(ctx, mx, my, mr, 'cr1'); px(ctx, mx - 1, my - 1, 'cr2', 2, 1); px(ctx, mx + 1, my + 1, 'cr2'); px(ctx, mx - mr + 1, my, 'go4', 1, 2);
  } else {
    disc(ctx, mx, my, mr, 'go4'); disc(ctx, mx, my, Math.max(1, mr - 2), 'cr0');
    for (let i = 0; i < 3; i++) { const cxx = gx + Math.round(gw * (0.15 + i * 0.3)), cyy = gy + Math.round(gh * (0.14 + (i % 2) * 0.16)); oval(ctx, cxx, cyy, 5, 1, 'cr0'); oval(ctx, cxx + 3, cyy - 1, 3, 1, 'cr0'); px(ctx, cxx - 4, cyy + 1, 'nt5', 9, 1); }
  }
  skyline(ctx, gx, horizon, gw, night ? 'ink1' : 'nt2', night, r);
  // sea, with the moon or sun laid on it in broken dashes
  for (let yy = horizon + 1; yy < gy + gh; yy++) {
    const f = (yy - horizon) / (gy + gh - horizon);
    px(ctx, gx, yy, night ? (f < 0.5 ? 'nt1' : 'nt0') : (f < 0.5 ? 'te3' : 'te2'), gw, 1);
    for (let i = 0; i < 3; i++) { const dx = gx + Math.floor(r() * gw); px(ctx, dx, yy, night ? 'nt2' : 'te4', 2 + Math.floor(r() * 3), 1); }
    if ((yy & 1) === 0) { const len = Math.max(1, Math.round(3 - f * 2)); px(ctx, mx - len + Math.floor(r() * 3) - 1, yy, night ? 'go4' : 'cr0', len * 2, 1); }
  }
  // frame, cross bars, sill
  px(ctx, x, y, 'wd1', w, 3); px(ctx, x, y + h - 3, 'wd1', w, 3); px(ctx, x, y, 'wd1', 3, h); px(ctx, x + w - 3, y, 'wd1', 3, h);
  px(ctx, x + 1, y + 1, 'wd3', w - 2, 1); px(ctx, x + 1, y + 1, 'wd3', 1, h - 2); px(ctx, x + 2, y + 2, 'wd4', w - 4, 1);
  px(ctx, x + w - 2, y + 1, 'wd2', 1, h - 2); px(ctx, x + 1, y + h - 2, 'wd2', w - 2, 1);
  const bx = x + Math.round(w / 2) - 1, by = gy + Math.round(gh * 0.45);
  px(ctx, bx, gy, 'wd2', 2, gh); px(ctx, bx, gy, 'wd3', 1, gh); px(ctx, gx, by, 'wd2', gw, 2); px(ctx, gx, by, 'wd3', gw, 1);
  px(ctx, gx + 1, gy + 1, night ? 'nt2' : 'cr0', 1, 4); px(ctx, gx + 1, gy + 1, night ? 'nt2' : 'cr0', 3, 1);
  px(ctx, x - 3, y + h, 'wd3', w + 6, 2); px(ctx, x - 3, y + h, 'wd5', w + 6, 1); px(ctx, x - 3, y + h + 2, 'wd1', w + 6, 1); px(ctx, x - 2, y + h + 3, 'ink1', w + 4, 1);
  // velvet curtains with a gold rod
  const cw = Math.max(5, Math.round(w * 0.17)), ct = y - 5, cb = y + h + 7;
  px(ctx, x - cw - 3, ct - 1, 'go2', w + cw * 2 + 6, 2); px(ctx, x - cw - 3, ct - 1, 'go3', w + cw * 2 + 6, 1); px(ctx, x - cw - 5, ct - 2, 'go3', 3, 3); px(ctx, x + w + cw + 2, ct - 2, 'go3', 3, 3);
  for (const side of [0, 1]) {
    const x0 = side ? x + w - 2 : x - cw + 2;
    for (let yy = ct + 1; yy < cb; yy++) {
      const pinch = yy > y + h * 0.55 && yy < y + h * 0.55 + 4 ? 2 : 0, ww = cw - pinch;
      const xs = side ? x0 + pinch : x0;
      px(ctx, xs, yy, 'ro1', ww, 1);
      for (let k = 1; k < ww; k += 3) { px(ctx, xs + k, yy, 'ro2'); }
      px(ctx, side ? xs : xs + ww - 1, yy, 'ro0');
      if (!(yy & 3)) { px(ctx, xs + 1 + ((yy >> 2) % Math.max(1, ww - 2)), yy, 'ro3'); }
    }
    px(ctx, side ? x0 + 1 : x0 + cw - 4, Math.round(y + h * 0.55) + 1, 'go3', 3, 2);
  }
}
function table(ctx, W, NH, yT, yF, seed) {
  const r = rng(seed + 7);
  rect(ctx, 0, yT, W, yF - yT, 'wd3');
  px(ctx, 0, yT, 'wd2', W, 1);
  for (let yy = yT + 3; yy < yF - 1; yy += 4) { for (let x = 0; x < W; x++) { if (r() < 0.82) { px(ctx, x, yy, 'wd2'); } } }
  for (let i = 0; i < W * (yF - yT) / 22; i++) { const gx = Math.floor(r() * W), gy = yT + 1 + Math.floor(r() * (yF - yT - 2)); px(ctx, gx, gy, r() < 0.55 ? 'wd4' : 'wd2', 2 + Math.floor(r() * 5), 1); }
  for (let i = 0; i < W / 30; i++) { const kx = Math.floor(r() * W), ky = yT + 2 + Math.floor(r() * (yF - yT - 4)); px(ctx, kx, ky, 'wd1', 2, 1); px(ctx, kx - 1, ky, 'wd2'); px(ctx, kx + 2, ky, 'wd2'); }
  px(ctx, 0, yF, 'wd5', W, 1); px(ctx, 0, yF + 1, 'wd4', W, 1);
  rect(ctx, 0, yF + 2, W, NH - yF - 2, 'wd1');
  for (let yy = yF + 4; yy < NH; yy += 3) { for (let i = 0; i < W / 9; i++) { px(ctx, Math.floor(r() * W), yy, 'wd2', 2 + Math.floor(r() * 6), 1); } }
  px(ctx, 0, yF + 2, 'wd2', W, 1); px(ctx, 0, NH - 1, 'wd0', W, 1);
  for (let x = 40 + Math.floor(r() * 30); x < W; x += 70 + Math.floor(r() * 40)) { px(ctx, x, yF + 3, 'wd0', 1, NH - yF - 3); px(ctx, x + 1, yF + 3, 'wd2', 1, NH - yF - 3); }
}
function doily(ctx, B) {
  const rx = B.hw(B.baseY) + Math.round(B.R * 0.2) + 3, ry = Math.max(3, Math.round(rx * 0.2)), cx = B.cx, cy = B.baseY + 2;
  oval(ctx, cx, cy + 1, rx + 1, ry + 1, 'wd2');
  oval(ctx, cx, cy, rx, ry, 'cr1');
  for (let y = -ry; y <= ry; y++) {
    const w = ovalW(rx, ry, y);
    for (let x = -w; x <= w; x++) {
      const edge = Math.abs(x) >= w - 1 || Math.abs(y) === ry;
      if (edge && ((x + 300) % 3) === 0) { px(ctx, cx + x, cy + y, 'wd3'); }
      else if (!edge && ((x + y + 400) % 4 === 0) && Math.abs(y) < ry - 1) { px(ctx, cx + x, cy + y, 'cr2'); }
    }
  }
  oval(ctx, cx, cy, Math.round(rx * 0.55), Math.max(1, Math.round(ry * 0.55)), 'cr2');
  oval(ctx, cx, cy, Math.round(rx * 0.5), Math.max(1, Math.round(ry * 0.45)), 'cr1');
  oval(ctx, cx + 2, cy + 1, B.hw(B.baseY) + 2, 2, 'wd4');
}

// *-*-*-*-*-*-*-*-*-*-*-* the fanus *-*-*-*-*-*-*-*-*-*-*-*
function ringPixels(B, rOuter, rInner, fn) {
  for (let y = B.lipY; y <= B.baseY; y++) {
    const d = y + 0.5 - B.cy, o2 = rOuter * rOuter - d * d, i2 = rInner * rInner - d * d;
    if (o2 < 0) { continue; }
    const wo = Math.floor(Math.sqrt(o2)), wi = i2 < 0 ? -1 : Math.floor(Math.sqrt(i2));
    for (let x = -wo; x <= wo; x++) { if (Math.abs(x) > wi) { fn(B.cx + x, y, Math.atan2(d, x)); } }
  }
}
function bowlBack(ctx, B) {
  // empty glass above the water: the wallpaper shows through with a cool tint
  for (let y = B.lipY; y < B.waterY - B.waterB; y++) { const w = B.hw(y) - 1; if (w > 0) { dspan(ctx, B.cx - w, B.cx + w, y, 'te1', 1); } }
  for (let y = B.waterY - B.waterB; y < B.waterY; y++) { const w = B.hw(y) - 1, e = ovalW(B.waterA, B.waterB, y - B.waterY); if (w > 0) { dspan(ctx, B.cx - w, B.cx - e - 1, y, 'te1', 1); dspan(ctx, B.cx + e + 1, B.cx + w, y, 'te1', 1); } }
  // back half of the lip, seen through the opening
  for (let y = -B.lipB - 1; y <= 0; y++) {
    const wo = ovalW(B.lipA + 1, B.lipB + 1, y), wi = ovalW(B.lipA - 1, B.lipB - 1, y);
    px(ctx, B.cx - wo, B.lipY + y, 'te2', wo - wi + 1, 1); px(ctx, B.cx + wi, B.lipY + y, 'te2', wo - wi + 1, 1);
    if (y === -B.lipB - 1) { px(ctx, B.cx - wo, B.lipY + y, 'te3', wo * 2 + 1, 1); }
  }
  // water body and the lit surface
  for (const [y, a, b] of B.rows) {
    if (y < B.waterY) { px(ctx, a, y, 'te4', b - a + 1, 1); if (y === B.rows[0][0]) { px(ctx, a, y, 'te5', b - a + 1, 1); } }
    else { waterRow(ctx, B, y, a, b); }
  }
  // roundness: the right inner side falls into shadow, the left catches light
  for (const [y, a, b] of B.rows) {
    if (y <= B.waterY) { continue; }
    dspan(ctx, b - 2, b, y, 'nt0', 2); px(ctx, b, y, 'nt0');
    if (y > B.waterY + 2) { dspan(ctx, a, a + 1, y, 'te4', 1); }
  }
  // thick glass bottom and a thin line of sand before any pebbles pour in
  for (let y = B.floorY + 1; y <= B.baseY; y++) { const w = B.hw(y) - 1; if (w > 0) { px(ctx, B.cx - w, y, y === B.floorY + 1 ? 'te3' : 'te2', w * 2 + 1, 1); } }
  const s = B.span(B.sandY), f = B.span(B.floorY);
  if (s) { px(ctx, s[1] + 1, B.sandY, 'wd4', s[2] - s[1] - 1, 1); dspan(ctx, s[1] + 1, s[2] - 1, B.sandY, 'wd5', 1); }
  if (f) { px(ctx, f[1], B.floorY, 'wd3', f[2] - f[1] + 1, 1); dspan(ctx, f[1], f[2], B.floorY, 'wd4', 2); }
  // depth notches on the glass, one every 100 points
  for (let k = 1; k < 7; k++) { const y = B.depthY(k / 7), sp = B.span(y); if (sp) { px(ctx, sp[1] + 1, y, 'te5', k === 3 || k === 6 ? 3 : 2, 1); } }
}
function bowlFront(ctx, B) {
  // a dark outline and the glass wall itself
  ringPixels(B, B.R + 1, B.R, (x, y) => { if (y > B.lipY) { px(ctx, x, y, 'nt0'); } });
  ringPixels(B, B.R, B.R - 1, (x, y, a) => { if (y > B.lipY) { px(ctx, x, y, a > -1.2 && a < 1.9 ? 'te2' : a >= 1.9 || a < -2.2 ? 'te4' : 'te3'); } });
  // highlights: a long curved streak upper left, a short one right, a glint low left
  ringPixels(B, B.R - 3, B.R - 5, (x, y, a) => { if (a > -2.85 && a < -2.3 && y > B.waterY - 2) { px(ctx, x, y, 'cr0'); } });
  ringPixels(B, B.R - 7, B.R - 8, (x, y, a) => { if (a > -2.75 && a < -2.45 && y > B.waterY) { px(ctx, x, y, 'te5'); } });
  ringPixels(B, B.R - 3, B.R - 4, (x, y, a) => { if (a > -0.62 && a < -0.3) { px(ctx, x, y, 'te5'); } });
  ringPixels(B, B.R - 2, B.R - 3, (x, y, a) => { if (a > 2.25 && a < 2.55) { px(ctx, x, y, 'te4'); } });
  const sx = B.cx - Math.round(B.R * 0.62), sy = B.cy - Math.round(B.R * 0.3);
  px(ctx, sx, sy - 2, 'cr0', 1, 5); px(ctx, sx - 2, sy, 'cr0', 5, 1);
  // the meniscus where the water meets the front glass
  for (let x = -B.waterA; x <= B.waterA; x++) { const y = B.waterY + Math.round(B.waterB * Math.sqrt(Math.max(0, 1 - (x * x) / (B.waterA * B.waterA)))); px(ctx, B.cx + x, y, Math.abs(x) < B.waterA * 0.6 ? 'te5' : 'te4'); }
  // front half of the lip: a thick rolled glass rim
  for (let y = 0; y <= B.lipB + 1; y++) {
    const wo = ovalW(B.lipA + 1, B.lipB + 1, y), wi = y <= B.lipB - 1 ? ovalW(B.lipA - 1, B.lipB - 1, y) : -1;
    for (let x = -wo; x <= wo; x++) {
      if (Math.abs(x) <= wi) { continue; }
      px(ctx, B.cx + x, B.lipY + y, x < -B.lipA * 0.35 ? 'cr0' : x < B.lipA * 0.5 ? 'te5' : 'te4');
    }
    px(ctx, B.cx - wo - 1, B.lipY + y, 'nt0'); px(ctx, B.cx + wo + 1, B.lipY + y, 'nt0');
  }
  const lipEdge = x => Math.round((B.lipB + 2) * Math.sqrt(Math.max(0, 1 - (x * x) / ((B.lipA + 2) * (B.lipA + 2)))));
  for (let x = -B.lipA - 1; x <= B.lipA + 1; x++) { px(ctx, B.cx + x, B.lipY + lipEdge(x), 'nt0'); px(ctx, B.cx + x, B.lipY - lipEdge(x), 'nt0'); }
  // the foot
  const fw = B.hw(B.baseY) + 1;
  oval(ctx, B.cx, B.baseY + 1, fw + 1, 2, 'nt0'); oval(ctx, B.cx, B.baseY + 1, fw, 1, 'te3'); px(ctx, B.cx - fw + 1, B.baseY, 'te5', Math.round(fw * 0.8), 1); px(ctx, B.cx - fw + 2, B.baseY + 2, 'te2', fw * 2 - 3, 1);
}

// The whole static scene, once per layout. G comes from the adapter's layout().
export function background(G, { night = false, seed = 11 } = {}) {
  const c = canvas(G.NW, G.NH), ctx = c.getContext('2d'), B = G.bowl;
  wall(ctx, G.NW, G.tableY, seed);
  if (G.win) { windowArt(ctx, G.win, night, seed); }
  table(ctx, G.NW, G.NH, G.tableY, G.tableFront, seed);
  doily(ctx, B);
  if (G.tube) { oval(ctx, G.tube.x + (G.tube.w >> 1) + 1, G.tube.bottom + 1, (G.tube.w >> 1) + 3, 1, 'wd2'); }
  if (G.bottle) { oval(ctx, G.bottle.x + 10, G.bottle.y + 1, 11, 1, 'wd2'); }
  // the paper tag hangs from the lip on a cotton string
  if (G.anchor) {
    const ax = G.anchor.x, ay = G.anchor.y, lx = B.cx + (ax < B.cx ? -B.lipA + 3 : ax > B.cx + B.lipA ? B.lipA - 3 : -4), ly = B.lipY + 1;
    const midx = (ax + lx) / 2, midy = Math.max(ay, ly) + Math.max(4, Math.abs(ax - lx) * 0.12);
    let prev = [lx, ly];
    for (let i = 1; i <= 16; i++) { const t = i / 16, x = (1 - t) * (1 - t) * lx + 2 * (1 - t) * t * midx + t * t * ax, y = (1 - t) * (1 - t) * ly + 2 * (1 - t) * t * midy + t * t * ay; line(ctx, prev[0], prev[1], x, y, 'cr2'); prev = [x, y]; }
    px(ctx, lx - 1, ly - 1, 'cr1', 3, 2);
  }
  bowlBack(ctx, B);
  return c;
}
export function foreground(G) {
  const c = canvas(G.NW, G.NH), ctx = c.getContext('2d');
  bowlFront(ctx, G.bowl);
  return c;
}

// *-*-*-*-*-*-*-*-*-*-*-* the pebble bed *-*-*-*-*-*-*-*-*-*-*-*
// Bright aquarium gravel, baked once per layout; the scene reveals it from the bottom up.
const PEBBLES = [['ro3', 'ro2'], ['go3', 'go2'], ['te4', 'te3'], ['lf4', 'lf3'], ['pu3', 'pu2'], ['cr1', 'cr2'], ['co3', 'co2'], ['nt4', 'nt3']];
const STONES = [['cr2', 'wd4', 'cr1'], ['mt3', 'mt2', 'mt4'], ['wd4', 'wd3', 'wd5'], ['te3', 'te2', 'te4']];
export function pebbleBed(G, seed = 5) {
  const B = G.bowl, c = canvas(G.NW, G.NH), ctx = c.getContext('2d'), r = rng(seed);
  for (let y = B.bedTop; y <= B.floorY; y++) { const s = B.span(y); if (s) { px(ctx, s[1], y, 'wd2', s[2] - s[1] + 1, 1); dspan(ctx, s[1], s[2], y, y < B.bedTop + 2 ? 'wd3' : 'wd1', 2); } }
  // rows of rounded pebbles, back to front, each with a lit top and a shaded bottom
  for (let y = B.bedTop - 1; y <= B.floorY - 1; y += 2) {
    const s = B.span(Math.max(B.bedTop, y + 1)); if (!s) { continue; }
    for (let x = s[1] + 1 + Math.floor(r() * 3); x < s[2] - 2; x += 3 + Math.floor(r() * 3)) {
      if (y < B.bedTop + 1 && r() < 0.35) { continue; }
      const bright = r() < 0.38, [base, shade] = bright ? PEBBLES[Math.floor(r() * PEBBLES.length)] : STONES[Math.floor(r() * STONES.length)];
      const hi = bright ? 'cr0' : STONES.find(t => t[0] === base)?.[2] || 'cr1', big = r() < 0.4, w = big ? 4 : 3, hgt = big ? 3 : 2, yy = y + Math.floor(r() * 2);
      if (!inWater(B, x + w - 1, yy + hgt - 1) || !inWater(B, x, yy + hgt - 1)) { continue; }
      for (let j = 0; j < hgt; j++) { const inset = big && (j === 0 || j === hgt - 1) ? 1 : 0; px(ctx, x + inset, yy + j, j === hgt - 1 ? shade : base, w - inset * 2, 1); }
      px(ctx, x + (big ? 1 : 0), yy, hi);
    }
  }
  for (let y = B.bedTop; y <= B.floorY; y++) { const s = B.span(y); if (s) { px(ctx, s[1], y, 'te3'); px(ctx, s[2], y, 'nt0'); } }
  return c;
}

// *-*-*-*-*-*-*-*-*-*-*-* the hamsi *-*-*-*-*-*-*-*-*-*-*-*
// A chubby anchovy facing right: blue-green back, a silver stripe, a pale belly, a forked tail.
const BODY = [[5, 3, 5], [6, 3, 5], [7, 2, 6], [8, 2, 6], [9, 2, 6], [10, 1, 7], [11, 1, 7], [12, 1, 7], [13, 1, 7], [14, 1, 7], [15, 1, 7], [16, 1, 7], [17, 1, 7], [18, 1, 6], [19, 2, 6], [20, 2, 6], [21, 3, 5], [22, 4, 4]];
const TAIL = [
  ['oo...', 'oto..', '.oto.', '..oto', '...ot', '..oto', '.oto.', 'oto..', 'oo...'],
  ['.....', 'oo...', 'otoo.', '.ottt', '..ott', '.ottt', 'otoo.', 'oo...', '.....']
];
const FISH_KEY = { o: 'nt0', d: 'nt2', b: 'te2', s: 'te4', w: 'cr0', l: 'mt4', m: 'mt3', t: 'te3', f: 'te3', r: 'ro3' };
function fishPixels(frame) {
  const out = [];
  TAIL[frame].forEach((row, y) => { for (let x = 0; x < row.length; x++) { if (row[x] !== '.') { out.push([x, y, FISH_KEY[row[x]]]); } } });
  for (const [x, top, bottom] of BODY) {
    for (let y = top; y <= bottom; y++) {
      let k;
      if (y === top || y === bottom) { k = 'o'; }
      else if (y === top + 1 && y < 3) { k = 'd'; }
      else if (y < 3) { k = 'b'; }
      else { k = y === 3 ? 's' : y === 4 ? 'w' : y === 5 ? 'l' : 'm'; }
      out.push([x, y, FISH_KEY[k]]);
    }
  }
  // dorsal fin, pectoral fin, a mouth line and a blush
  out.push([12, 0, FISH_KEY.o], [13, 0, FISH_KEY.o], [12, 1, FISH_KEY.f], [13, 1, FISH_KEY.f], [11, 0, null]);
  out.push([15, 5, FISH_KEY.f], [15, 6, FISH_KEY.f], [20, 5, FISH_KEY.o], [18, 5, FISH_KEY.r]);
  return out.filter(p => p[2]);
}
const FISH = [fishPixels(0), fishPixels(1)];
export const FISH_W = 23, FISH_H = 9;
// Draw the hamsi centred on (x, y). dir 1 faces right. tilt > 0 dives nose down.
export function hamsi(ctx, x, y, { dir = 1, frame = 0, tilt = 0, mood = 'normal', look = 0 } = {}) {
  const ox = Math.round(x - FISH_W / 2), oy = Math.round(y - FISH_H / 2);
  const put = (fx, fy, c) => {
    const sx = dir > 0 ? fx : FISH_W - 1 - fx, shear = Math.round(tilt * (fx - 11) * 0.35);
    ctx.fillStyle = col(c); ctx.fillRect(ox + sx, oy + fy + shear, 1, 1);
  };
  for (const [fx, fy, c] of FISH[frame & 1]) { put(fx, fy, c); }
  // a big round eye on the silver stripe; it carries the mood
  if (mood === 'happy') { put(17, 4, 'ink0'); put(18, 3, 'ink0'); put(19, 3, 'ink0'); put(20, 4, 'ink0'); put(18, 5, 'ro3'); put(19, 5, 'ro3'); }
  else if (mood === 'sad') { put(17, 2, 'ink0'); put(18, 3, 'ink0'); put(19, 4, 'ink0'); put(18, 4, 'ink0'); put(20, 4, 'ink0'); }
  else if (mood === 'scared') { for (const [ex, ey] of [[17, 2], [18, 2], [19, 2], [17, 3], [19, 3], [17, 4], [18, 4], [19, 4]]) { put(ex, ey, 'cr0'); } put(18, 3, 'ink0'); put(16, 3, 'nt0'); put(20, 3, 'nt0'); }
  else if (mood === 'blink') { put(17, 4, 'ink0'); put(18, 4, 'ink0'); put(19, 4, 'ink0'); }
  else { const ex = 18 + clampLook(look); put(ex - 1, 3, 'nt0'); put(ex, 3, 'ink0'); put(ex + 1, 3, 'cr0'); put(ex - 1, 4, 'nt0'); put(ex, 4, 'ink0'); put(ex + 1, 4, 'ink0'); }
}
const clampLook = v => Math.max(-1, Math.min(0, v | 0));

// *-*-*-*-*-*-*-*-*-*-*-* the toy diver *-*-*-*-*-*-*-*-*-*-*-*
const DIVER_ROWS = [
  '.....ooooo.....',
  '...ooyYYYyoo...',
  '..oyYYyyyyybo..',
  '.oyYyoooooybbo.',
  '.oyYoGgggGobbo.',
  'oyYoGgggggGobbo',
  'oyyoggggggGobBo',
  'oyyoGgggggGobBo',
  '.oyoGGgggGGobo.',
  '.obyoooooooybo.',
  '..obbyyyyybbo..',
  '.oohsssssssSoo.',
  'ohhohsssssSoSSo',
  'ohsohsssssSoSSo',
  'ohsohlllllloSSo',
  'okkohssssssokko',
  '..ohsssssSSSo..',
  '..ohssooosSSo..',
  '..ohsso.osSSo..',
  '.okkkko.okkkko.',
  '.okkkko.okkkko.',
  '..oooo...oooo..'
];
const DIVER_KEY = { o: 'wd0', Y: 'go4', y: 'go3', b: 'go2', B: 'go1', G: 'te4', g: 'te5', h: 'co3', s: 'co2', S: 'co1', k: 'ink1', l: 'wd1' };
export const DIVER_W = 15, DIVER_H = 22;
let diverSpr = null;
// (x, y) is the middle of his feet. look: [-1..1, -1..1].
export function diver(ctx, x, y, { mood = 'normal', look = [0, 0], blush = false } = {}) {
  diverSpr ||= sprite(DIVER_ROWS, DIVER_KEY, 'hamsi-diver');
  const ox = Math.round(x - 7), oy = Math.round(y - DIVER_H);
  ctx.drawImage(diverSpr, ox, oy);
  const lx = Math.max(-1, Math.min(1, look[0])), ly = Math.max(-1, Math.min(1, look[1]));
  const e = (dx, dy, c = 'ink0') => px(ctx, ox + dx, oy + dy, c);
  if (mood === 'happy') { for (const ex of [5, 9]) { e(ex - 1, 6); e(ex, 5); e(ex + 1, 6); } e(4, 7, 'ro3'); e(10, 7, 'ro3'); }
  else if (mood === 'sad') { e(4, 4); e(5, 5); e(4, 6); e(10, 4); e(9, 5); e(10, 6); }
  else if (mood === 'scared') { for (const ex of [5, 8]) { e(ex, 5); e(ex + 1, 5); e(ex, 6); e(ex + 1, 6); e(ex, 5, 'cr0'); } }
  else if (mood === 'blink') { e(5, 6); e(9, 6); }
  else { e(5 + lx, 5 + ly); e(5 + lx, 6 + ly); e(9 + lx, 5 + ly); e(9 + lx, 6 + ly); if (blush) { e(4, 7, 'ro3'); e(10, 7, 'ro3'); } }
}

// *-*-*-*-*-*-*-*-*-*-*-* the toy castle and its octopus *-*-*-*-*-*-*-*-*-*-*-*
export const CASTLE_W = 30, CASTLE_H = 34, GATE = { x: 11, y: 21, w: 8, h: 12 };
let castleSpr = null;
export function castleSprite() {
  if (castleSpr) { return castleSpr; }
  const c = canvas(CASTLE_W, CASTLE_H), x = c.getContext('2d'), r = rng(23);
  const block = (x0, y0, x1, y1) => {
    px(x, x0, y0, 'ro0', x1 - x0 + 1, y1 - y0 + 1);
    px(x, x0 + 1, y0 + 1, 'ro3', x1 - x0 - 1, y1 - y0 - 1);
    px(x, x0 + 1, y0 + 1, 'ro4', 1, y1 - y0 - 1); px(x, x1 - 2, y0 + 1, 'ro2', 2, y1 - y0 - 1);
    for (let yy = y0 + 3; yy < y1 - 1; yy += 3) { for (let xx = x0 + 2 + ((yy / 3) & 1) * 2; xx < x1 - 2; xx += 4) { if (r() < 0.8) { px(x, xx, yy, 'ro2', 2, 1); } } }
    for (let xx = x0; xx <= x1; xx += 3) { px(x, xx, y0 - 2, 'ro0', 2, 3); px(x, xx, y0 - 1, xx === x0 ? 'ro4' : 'ro3', 1, 1); }
    px(x, x0 + 1, y0 + 1, 'ro4', x1 - x0 - 2, 1);
  };
  block(9, 15, 21, 33);
  block(0, 7, 9, 33);
  block(21, 11, 29, 33);
  // arched windows and the gate where the octopus lives
  const arch = (ax, ay, w, h) => { px(x, ax, ay + 1, 'ink0', w, h - 1); px(x, ax + 1, ay, 'ink0', w - 2, 1); };
  arch(4, 13, 2, 5); arch(24, 17, 2, 5); arch(14, 19, 2, 3);
  px(x, GATE.x - 1, GATE.y - 1, 'ro0', GATE.w + 2, GATE.h + 2);
  px(x, GATE.x, GATE.y + 1, 'nt0', GATE.w, GATE.h - 1); px(x, GATE.x + 1, GATE.y, 'nt0', GATE.w - 2, 1);
  px(x, GATE.x - 1, GATE.y - 2, 'ro4', GATE.w + 2, 1); px(x, GATE.x - 1, GATE.y - 1, 'ro0', 1, 1); px(x, GATE.x + GATE.w, GATE.y - 1, 'ro0', 1, 1);
  px(x, GATE.x, GATE.y + 1, 'ink0', 1, GATE.h - 1); px(x, GATE.x + 1, GATE.y + GATE.h - 1, 'ink1', GATE.w - 1, 1);
  // flagpole (the pennant flutters in the scene)
  px(x, 4, 0, 'mt3', 1, 6); px(x, 4, 0, 'mt5', 1, 1);
  px(x, 0, 33, 'ro1', CASTLE_W, 1);
  return (castleSpr = c);
}
export function pennant(ctx, x, y, frame) {
  const rows = frame ? ['yy....', 'yYYy..', 'yYYYyy', 'yy....'] : ['yy....', 'yYYYy.', 'yYYy..', 'yyyy..'];
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { if (row[i] !== '.') { px(ctx, x + i, y + j, row[i] === 'Y' ? 'go4' : 'go3'); } } });
}
const OCTO_ROWS = ['..oooo..', '.oPPPPo.', 'oPhPPPPo', 'oPwPPwPo', 'oPwPPwPo', 'oPPPPPPo', 'oPpPPpPo', 'opPopPpo', 'op.oo.po'];
const OCTO_KEY = { o: 'pu0', P: 'pu3', p: 'pu2', h: 'pu4', w: 'cr0' };
export function octopus(ctx, x, y, { look = 0, blink = false } = {}) {
  const spr = sprite(OCTO_ROWS, OCTO_KEY, 'hamsi-octo');
  ctx.drawImage(spr, Math.round(x), Math.round(y));
  if (!blink) { px(ctx, x + 2 + (look > 0 ? 0 : 0), y + 4, 'ink0'); px(ctx, x + 5, y + 4, 'ink0'); }
  else { px(ctx, x + 2, y + 3, 'pu3', 1, 2); px(ctx, x + 5, y + 3, 'pu3', 1, 2); px(ctx, x + 2, y + 4, 'pu0'); px(ctx, x + 5, y + 4, 'pu0'); }
}

// *-*-*-*-*-*-*-*-*-*-*-* the treasure chest *-*-*-*-*-*-*-*-*-*-*-*
export const CHEST_W = 16;
// (x, y): bottom-left corner. open: 0..1 lid progress.
export function chest(ctx, x, y, open = 0, t = 0) {
  x = Math.round(x); y = Math.round(y);
  if (open > 0) {
    // the lid swings back: its inside shows, then a heap of gold spills over the rim
    const lh = Math.max(2, Math.round(7 * open));
    px(ctx, x + 1, y - 8 - lh - 1, 'wd0', 14, lh + 2); px(ctx, x + 2, y - 8 - lh, 'wd2', 12, lh); px(ctx, x + 2, y - 8 - lh, 'wd3', 12, 1);
    px(ctx, x + 3, y - 8 - lh, 'go2', 2, lh); px(ctx, x + 11, y - 8 - lh, 'go2', 2, lh); px(ctx, x + 3, y - 8 - lh, 'go4', 1, 1); px(ctx, x + 11, y - 8 - lh, 'go4', 1, 1);
    if (open >= 1) {
      const heap = [2, 3, 4, 4, 5, 5, 5, 5, 5, 4, 4, 3];
      heap.forEach((hh, i) => { px(ctx, x + 2 + i, y - 8 - hh + 2, 'go2', 1, hh); px(ctx, x + 2 + i, y - 8 - hh + 2, i % 2 ? 'go3' : 'go4', 1, Math.max(1, hh - 2)); });
      px(ctx, x + 4, y - 10, 'cr0'); px(ctx, x + 8, y - 12, 'cr0'); px(ctx, x + 11, y - 10, 'cr0');
      px(ctx, x + 6, y - 11, 'ro3', 2, 2); px(ctx, x + 6, y - 11, 'ro4'); px(ctx, x + 10, y - 9, 'te4', 1, 2);
      const tw = (t * 6 | 0) % 4; px(ctx, x + 3 + tw * 3, y - 13 - (tw & 1), 'cr0'); px(ctx, x + 2 + tw * 3, y - 13 - (tw & 1) + 1, 'go4'); px(ctx, x + 4 + tw * 3, y - 13 - (tw & 1) + 1, 'go4');
    }
  }
  px(ctx, x, y - 8, 'wd0', 16, 8);
  px(ctx, x + 1, y - 7, 'wd2', 14, 6); px(ctx, x + 1, y - 7, 'wd3', 14, 1); px(ctx, x + 1, y - 4, 'wd1', 14, 1);
  px(ctx, x + 3, y - 7, 'go2', 2, 6); px(ctx, x + 11, y - 7, 'go2', 2, 6); px(ctx, x + 3, y - 7, 'go3', 1, 6); px(ctx, x + 11, y - 7, 'go3', 1, 6);
  if (open <= 0) {
    px(ctx, x + 1, y - 12, 'wd0', 14, 4); px(ctx, x + 2, y - 13, 'wd0', 12, 1);
    px(ctx, x + 2, y - 12, 'wd3', 12, 3); px(ctx, x + 2, y - 12, 'wd4', 12, 1); px(ctx, x + 2, y - 9, 'wd2', 12, 1);
    px(ctx, x + 3, y - 12, 'go2', 2, 3); px(ctx, x + 11, y - 12, 'go2', 2, 3); px(ctx, x + 3, y - 12, 'go4', 1, 1); px(ctx, x + 11, y - 12, 'go4', 1, 1);
  }
  px(ctx, x + 7, y - 8, 'go3', 2, 3); px(ctx, x + 7, y - 8, 'go4', 1, 1); px(ctx, x + 8, y - 6, 'ink0');
  if (open <= 0 && (t % 5) < 0.25) { px(ctx, x + 8, y - 10, 'cr0'); px(ctx, x + 7, y - 9, 'cr0', 3, 1); }
}

// *-*-*-*-*-*-*-*-*-*-*-* weeds, starfish, snail *-*-*-*-*-*-*-*-*-*-*-*
// One swaying strand. grow 0..1 scales its height.
export function weed(ctx, w, t, grow) {
  const h = Math.round(w.h * grow); if (h < 2) { return; }
  const [main, lit, dark] = w.c;
  let lastX = w.x;
  for (let s = 0; s < h; s++) {
    const k = s / w.h, x = Math.round(w.x + Math.sin(t * w.speed + w.phase + s * 0.16) * w.amp * k), y = w.y - s;
    px(ctx, x, y, main, 2, 1); px(ctx, x, y, lit, 1, 1);
    if (Math.abs(x - lastX) > 1) { px(ctx, Math.min(x, lastX) + 1, y + 1, main, 1, 1); }
    if (s > 3 && s % 4 === 0) { const side = (s / 4) & 1 ? 1 : -1; px(ctx, x + (side > 0 ? 2 : -1), y - 1, main); px(ctx, x + (side > 0 ? 3 : -2), y - 2, lit); px(ctx, x + (side > 0 ? 2 : -1), y, dark); }
    lastX = x;
  }
}
const STAR_ROWS = ['...c...', '..ccc..', 'cccyccC', '.ccycC.', '..cCc..', '.cC.cC.', 'cC...cC'];
const SNAIL_ROWS = ['......k.k', '..ooo.k.k', '.oyYyo.bb', 'oyyoyyobb', 'oyyyyyobb', 'bbbbbbbbb'];
export function starfish(ctx, x, y) { ctx.drawImage(sprite(STAR_ROWS, { c: 'co3', C: 'co2', y: 'go4' }, 'hamsi-star'), Math.round(x), Math.round(y)); }
export function snail(ctx, x, y) { ctx.drawImage(sprite(SNAIL_ROWS, { o: 'go1', y: 'go3', Y: 'go4', b: 'cr2', k: 'wd2' }, 'hamsi-snail'), Math.round(x), Math.round(y)); }

// *-*-*-*-*-*-*-*-*-*-*-* the gull *-*-*-*-*-*-*-*-*-*-*-*
const GULL_SIT = [
  '......ooo.....',
  '.....owwwo....',
  '....owwweoo...',
  '....owwwwyyyo.',
  '...owwwwworyo.',
  '..owWwwwwoo...',
  '.owWgggggWo...',
  'okkgGGGGgWwo..',
  '.okkgggggWWo..',
  '..oooWWWWWo...',
  '......l..l....',
  '.....ll.ll....'
];
const GULL_FLY = [
  ['k...........k', 'kg.........gk', '.gg.......gg.', '..ggwwwwwgg..', '....owwwyy...', '.....ooo.....'],
  ['.............', '.............', 'kkggwwwwwggkk', '...owwwwwyy..', '....ooooo....', '.............'],
  ['.............', '....owwwo....', '..ggwwwwwyy..', '.gg.ooooo.gg.', 'kg.........gk', 'k...........k']
];
const GULL_KEY = { o: 'ink1', w: 'cr0', W: 'mt4', g: 'mt3', G: 'mt2', k: 'ink0', y: 'go3', r: 'co2', e: 'ink0', l: 'co3' };
export const GULL_W = 14, GULL_H = 12;
export function gull(ctx, x, y, { fly = -1, flip = false, blink = false } = {}) {
  const spr = fly < 0 ? sprite(GULL_SIT, GULL_KEY, 'hamsi-gull') : sprite(GULL_FLY[fly % 3], GULL_KEY, 'hamsi-gull-f' + (fly % 3));
  const ox = Math.round(x - spr.width / 2), oy = Math.round(y - spr.height);
  if (flip) { ctx.save(); ctx.translate(ox + spr.width, oy); ctx.scale(-1, 1); ctx.drawImage(spr, 0, 0); ctx.restore(); }
  else { ctx.drawImage(spr, ox, oy); }
  if (fly < 0 && blink) { px(ctx, flip ? ox + spr.width - 9 : ox + 8, oy + 2, 'cr0'); }
}

// *-*-*-*-*-*-*-*-*-*-*-* the bottle with a letter *-*-*-*-*-*-*-*-*-*-*-*
export const BOTTLE_W = 21, BOTTLE_H = 9;
export function bottle(ctx, x, y, glint = false) {
  x = Math.round(x); y = Math.round(y - BOTTLE_H);
  oval(ctx, x + 7, y + 4, 7, 4, 'lf0'); oval(ctx, x + 7, y + 4, 6, 3, 'lf2');
  px(ctx, x + 13, y + 2, 'lf0', 5, 5); px(ctx, x + 13, y + 3, 'lf2', 5, 3); px(ctx, x + 14, y + 3, 'lf3', 3, 1);
  px(ctx, x + 18, y + 2, 'wd0', 3, 5); px(ctx, x + 18, y + 3, 'wd3', 2, 3); px(ctx, x + 18, y + 3, 'wd4', 2, 1);
  px(ctx, x + 3, y + 3, 'cr1', 8, 3); px(ctx, x + 3, y + 5, 'cr2', 8, 1); px(ctx, x + 2, y + 3, 'cr2', 1, 3); px(ctx, x + 7, y + 3, 'ro3', 1, 3);
  px(ctx, x + 2, y + 1, 'lf5', 6, 1); px(ctx, x + 1, y + 2, 'lf4', 1, 2); px(ctx, x + 3, y + 7, 'lf1', 8, 1);
  if (glint) { px(ctx, x + 4, y + 1, 'cr0', 2, 1); px(ctx, x + 5, y, 'cr0'); }
}

// *-*-*-*-*-*-*-*-*-*-*-* bubbles and the timer tube *-*-*-*-*-*-*-*-*-*-*-*
const RINGS = { 2: ['.ooo.', 'o...o', 'o...o', 'o...o', '.ooo.'], 3: ['..ooo..', '.o...o.', 'o.....o', 'o.....o', 'o.....o', '.o...o.', '..ooo..'] };
export function bubble(ctx, x, y, r, c = 'te5', hi = 'cr0') {
  x = Math.round(x); y = Math.round(y);
  if (r <= 0) { px(ctx, x, y, c); return; }
  if (r === 1) { px(ctx, x - 1, y, c); px(ctx, x + 1, y, c); px(ctx, x, y - 1, c); px(ctx, x, y + 1, c); return; }
  const rows = RINGS[Math.min(3, r)], o = rows.length >> 1;
  ctx.fillStyle = col(c);
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { if (row[i] === 'o') { ctx.fillRect(x - o + i, y - o + j, 1, 1); } } });
  px(ctx, x - o + 1, y - o + 1, hi);
}
// T: {x, top, bottom, w}. n bubbles left of total; low turns them warm.
export function tube(ctx, T, n, total, low, t, shake = 0) {
  const x = Math.round(T.x + shake), w = T.w, top = T.top, bottom = T.bottom;
  px(ctx, x - 1, top, 'nt0', w + 2, bottom - top + 1);
  for (let y = top + 3; y < bottom - 2; y++) { px(ctx, x, y, y - top < (bottom - top) * 0.35 ? 'te2' : 'te1', w, 1); }
  dspan(ctx, x, x + w - 1, Math.round(top + (bottom - top) * 0.35), 'te1', 2);
  px(ctx, x, top + 3, 'te4', 1, bottom - top - 5); px(ctx, x + w - 1, top + 3, 'te1', 1, bottom - top - 5); px(ctx, x + 1, top + 4, 'cr0', 1, Math.max(2, Math.round((bottom - top) * 0.25)));
  px(ctx, x - 2, top, 'mt1', w + 4, 3); px(ctx, x - 2, top, 'mt4', w + 4, 1); px(ctx, x - 1, top + 1, 'mt3', w + 2, 1);
  px(ctx, x - 3, bottom - 2, 'mt1', w + 6, 3); px(ctx, x - 3, bottom - 2, 'mt3', w + 6, 1); px(ctx, x - 3, bottom, 'mt0', w + 6, 1);
  const bs = Math.max(3, Math.min(7, Math.floor((bottom - top - 8) / total))), r = bs >= 6 ? 2 : 1;
  const c = low ? 'co3' : 'te5', hi = low ? 'go4' : 'cr0';
  for (let i = 0; i < n; i++) {
    const by = bottom - 3 - Math.round((i + 0.5) * bs), wob = i === n - 1 ? Math.round(Math.sin(t * 9) * 0.6) : 0;
    bubble(ctx, x + (w >> 1) + wob, by, r, c, hi);
  }
  return bs;
}

// *-*-*-*-*-*-*-*-*-*-*-* cards *-*-*-*-*-*-*-*-*-*-*-*
// Title art: a little fanus with the hamsi, the diver on the rim and the gull.
export function titleArt(mood = 'happy') {
  const W = 72, H = 58, c = canvas(W, H), ctx = c.getContext('2d');
  const B = bowlGeom(36, 32, 25);
  oval(ctx, B.cx, B.baseY + 2, 15, 2, 'cr2'); oval(ctx, B.cx, B.baseY + 2, 13, 1, 'cr1');
  bowlBack(ctx, B);
  hamsi(ctx, B.cx - 2, B.waterY + 12, { dir: 1, mood });
  for (const [bx, by, r] of [[B.cx + 12, B.waterY + 6, 1], [B.cx + 14, B.waterY + 2, 0], [B.cx - 12, B.waterY + 16, 1]]) { bubble(ctx, bx, by, r); }
  diver(ctx, B.cx + 15, B.lipY + 16, { mood: 'happy' });
  bowlFront(ctx, B);
  gull(ctx, B.cx - 12, B.lipY + 2);
  return c;
}
// Result art: the dive profile, one step per question, coloured by tier.
export function profileArt(results, { perfect = false } = {}) {
  const W = 120, H = 54, c = canvas(W, H), ctx = c.getContext('2d');
  const top = 7, bottom = H - 9;
  px(ctx, 0, 0, 'nt1', W, top - 2);
  for (let y = top - 2; y < H; y++) { const f = (y - top) / (bottom - top); px(ctx, 0, y, f < 0.08 ? 'te4' : f < 0.35 ? 'te3' : f < 0.65 ? 'te2' : f < 0.9 ? 'te1' : 'nt1', W, 1); }
  for (let x = 0; x < W; x++) { px(ctx, x, top - 2 + ((x >> 2) & 1), 'te5'); }
  for (let y = bottom + 2; y < H; y++) { px(ctx, 0, y, y === bottom + 2 ? 'wd4' : 'wd2', W, 1); }
  const r = rng(9); for (let i = 0; i < 40; i++) { px(ctx, Math.floor(r() * W), bottom + 3 + Math.floor(r() * 5), PEBBLES[Math.floor(r() * PEBBLES.length)][0], 2, 1); }
  chest(ctx, W - 20, bottom + 4, perfect ? 1 : 0, 1);
  const step = (W - 34) / 7; let x = 6, y = top + 1, total = 0;
  px(ctx, x - 2, y, 'cr0', 3, 1);
  results.forEach((res, i) => {
    total += res.score;
    const nx = Math.round(6 + (i + 1) * step), ny = Math.round(top + 1 + (total / 700) * (bottom - top - 4));
    const c2 = res.tier >= 0 ? TIER_COLORS[res.tier] : 'mt2';
    line(ctx, x, y, nx, ny, c2); line(ctx, x, y + 1, nx, ny + 1, c2);
    px(ctx, nx - 1, ny - 1, 'ink0', 3, 3); px(ctx, nx, ny, res.tier >= 0 ? 'cr0' : 'mt3');
    x = nx; y = ny;
  });
  hamsi(ctx, Math.min(perfect ? W - 34 : W - 13, x + 11), y, { dir: 1, mood: total > 0 ? 'happy' : 'sad', frame: 0, tilt: 0 });
  return c;
}
