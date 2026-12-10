// sudoku art: the puzzle desk. A wooden desk under a warm lamp, a plum
// blotter, and the newspaper board with its grid. Static parts are baked once
// per layout at art resolution; digits, highlights and effects are drawn on
// top each frame. Everything comes from the shared palette, no gradients.
import { PAL, col, sprite, canvas, rect, rng, recolor, text } from '../common/pixel.js';

// *-*-*-*-*-*-*-*-*-*-*-* board geometry *-*-*-*-*-*-*-*-*-*-*-*
// M paper margin, 2 px outer and box lines, 1 px thin lines, S cell size.
export const M = 3;
export const boardSize = S => 2 * M + 9 * S + 14;
export const cellOff = (c, S) => M + 2 + c * S + c + Math.floor(c / 3);

// *-*-*-*-*-*-*-*-*-*-*-* desk *-*-*-*-*-*-*-*-*-*-*-*
// w,h: canvas size in art px. mat: {x,y,w,h} the blotter under the play area.
// light: [x,y] centre of the lamp's pool of light.
export function desk(w, h, mat, light, seed = 7, lampAt = null) {
  const c = canvas(w, h), x = c.getContext('2d'), r = rng(seed);
  // planks run across the desk, each its own warm tone, with seams and grain
  const PH = 13, tones = [['wd2', 'wd1', 'wd3'], ['wd3', 'wd2', 'wd4'], ['wd2', 'wd1', 'wd3'], ['co1', 'wd1', 'wd3']];
  for (let y = 0, k = 0; y < h; y += PH, k++) {
    const [base, dark, lite] = tones[k % 7 === 5 ? 3 : k % 3];
    rect(x, 0, y, w, PH, base);
    // grain: long wavy lines, darker and lighter
    for (let g = 0; g < 4; g++) {
      let gy = y + 2 + Math.floor(r() * (PH - 4));
      const tone = g % 2 ? dark : lite;
      for (let gx = 0; gx < w; gx++) {
        if (r() < 0.04) gy += r() < 0.5 ? -1 : 1;
        gy = Math.max(y + 1, Math.min(y + PH - 2, gy));
        if (r() < 0.82) rect(x, gx, gy, 1, 1, tone);
      }
    }
    // knots
    for (let n = 0; n < w / 70; n++) {
      const kx = Math.floor(r() * w), ky = y + 3 + Math.floor(r() * (PH - 6));
      rect(x, kx - 2, ky, 5, 1, dark); rect(x, kx - 1, ky - 1, 3, 3, dark); rect(x, kx, ky, 1, 1, 'wd0');
    }
    // seam with a lit lip on the plank below
    rect(x, 0, y + PH - 1, w, 1, 'wd0');
    rect(x, 0, y, w, 1, lite);
    // plank ends, staggered
    for (let ex = Math.floor(r() * 90); ex < w; ex += 80 + Math.floor(r() * 60)) { rect(x, ex, y, 1, PH - 1, 'wd0'); rect(x, ex + 1, y, 1, PH - 1, lite); }
  }
  // blotter: plum leather with gold stitching and dark corner pockets
  if (mat) blotter(x, mat);
  // the lamp object, then its warm light in dithered rings
  if (lampAt) light = deskLamp(x, lampAt[0], lampAt[1], lampAt[2]);
  if (light) lamp(x, w, h, light[0], light[1], Math.max(w, h) * 0.62);
  // a soft edge of shade around the desk border
  for (let i = 0; i < w; i += 2) { rect(x, i, 0, 1, 1, 'ink0'); rect(x, i + 1, h - 1, 1, 1, 'ink0'); }
  return c;
}
function lamp(x, w, h, cx, cy, R) {
  const img = x.getImageData(0, 0, w, h), d = img.data;
  const lift = PAL_LIFT;
  const m = [[0, 2], [3, 1]];
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
    const dx = (i - cx) / R, dy = (y - cy) / (R * 0.8), q = dx * dx + dy * dy;
    // two rings of light, each fading out through a 2x2 dither at its rim
    const band = q < 0.16 ? 2 : q < 0.42 ? 1 : 0;
    if (!band) continue;
    const lo = band === 2 ? 0.1 : 0.3, hi = band === 2 ? 0.16 : 0.42;
    const fade = q < lo ? 4 : Math.round((hi - q) / (hi - lo) * 4);
    let steps = band;
    if (m[y & 1][i & 1] >= fade) steps = band - 1;
    if (!steps) continue;
    const k = (y * w + i) * 4, key = (d[k] << 16) | (d[k + 1] << 8) | d[k + 2];
    let v = key;
    for (let s = 0; s < steps; s++) v = lift.get(v) ?? v;
    d[k] = v >> 16; d[k + 1] = (v >> 8) & 255; d[k + 2] = v & 255;
  }
  x.putImageData(img, 0, 0);
}
// Each colour lifts one step up its own ramp under the lamp.
const PAL_LIFT = (() => {
  const ramp = ['wd0', 'wd1', 'wd2', 'wd3', 'wd4', 'wd5', 'wd6'], m = new Map();
  const key = n => { const h = col(n).replace('#', ''); return parseInt(h, 16); };
  for (let i = 0; i < ramp.length - 1; i++) m.set(key(ramp[i]), key(ramp[i + 1]));
  m.set(key('co1'), key('co2')); m.set(key('ink0'), key('wd0'));
  m.set(key('ro0'), key('ro1')); m.set(key('pu1'), key('pu2')); m.set(key('pu0'), key('pu1')); m.set(key('nt1'), key('pu0'));
  m.set(key('go1'), key('go2')); m.set(key('go2'), key('go3'));
  return m;
})();
function blotter(x, { x: mx, y: my, w, h }) {
  mx = Math.round(mx); my = Math.round(my); w = Math.round(w); h = Math.round(h);
  rect(x, mx + 2, my + 3, w, h, 'ink0');
  rect(x, mx, my, w, h, 'pu0');
  rect(x, mx + 1, my + 1, w - 2, h - 2, 'pu1');
  // leather grain
  const r = rng(w * 31 + h);
  // leather grain: short dark creases and a few lighter scuffs
  for (let n = 0; n < w * h / 40; n++) {
    const gx = mx + 2 + Math.floor(r() * (w - 6)), gy = my + 2 + Math.floor(r() * (h - 4)), q = r();
    rect(x, gx, gy, q < 0.5 ? 2 : 1, 1, q < 0.7 ? 'pu0' : q < 0.85 ? 'nt1' : 'pu2');
  }
  // stitched border
  for (let i = mx + 4; i < mx + w - 4; i += 3) { rect(x, i, my + 3, 2, 1, 'go2'); rect(x, i, my + h - 4, 2, 1, 'go2'); }
  for (let j = my + 4; j < my + h - 4; j += 3) { rect(x, mx + 3, j, 1, 2, 'go2'); rect(x, mx + w - 4, j, 1, 2, 'go2'); }
  // corner pockets
  for (const [cx, cy, sx, sy] of [[mx, my, 1, 1], [mx + w - 1, my, -1, 1], [mx, my + h - 1, 1, -1], [mx + w - 1, my + h - 1, -1, -1]]) {
    for (let k = 0; k < 12; k++) for (let j = 0; j < 12 - k; j++) rect(x, cx + sx * k, cy + sy * j, 1, 1, k + j === 11 ? 'wd4' : (k + j) % 5 === 0 ? 'wd2' : 'wd1');
  }
}

// A brass desk lamp with a red shade, standing with its base centre at
// (cx, by), drawn at integer scale s. Returns where the bulb shines from.
export function deskLamp(x, cx, by, s = 1) {
  const p = (px, py, w, hh, c) => rect(x, cx + px * s, by + py * s, w * s, hh * s, c);
  // contact shadow and base
  for (let j = 0; j < 4; j++) { const w = [22, 26, 26, 22][j]; p(-w / 2, -4 + j, w, 1, j === 3 ? 'ink0' : j === 0 ? 'go3' : 'go2'); }
  p(-11, -5, 22, 1, 'go1'); p(-8, -6, 16, 1, 'go2'); p(-6, -6, 4, 1, 'go4');
  // stem and elbow
  p(-1, -34, 3, 28, 'go1'); p(-1, -34, 1, 28, 'go3'); p(0, -34, 1, 28, 'go2');
  p(-2, -37, 5, 4, 'go1'); p(-1, -36, 2, 2, 'go4');
  // the arm reaching toward the page
  for (let k = 0; k < 14; k++) { p(1 + k, -38 - Math.floor(k / 2), 2, 2, 'go1'); p(1 + k, -38 - Math.floor(k / 2), 1, 1, 'go3'); }
  // the shade: a red dome, lit rim, the warm bulb under it
  const sx = 12, sy = -52;
  const rows = [[6, 6], [4, 10], [3, 12], [2, 14], [1, 16], [1, 16], [0, 18], [0, 18]];
  rows.forEach(([o, w], j) => { p(sx + o, sy + j, w, 1, j < 2 ? 'co3' : j < 5 ? 'co2' : 'co1'); });
  p(sx + 2, sy + 2, 3, 1, 'co4'); p(sx + 7, sy + 1, 3, 1, 'co4');
  p(sx, sy + 8, 18, 1, 'go3');
  p(sx + 5, sy + 9, 8, 2, 'go4'); p(sx + 7, sy + 11, 4, 1, 'cr0');
  return [cx + (sx + 9) * s, by + (sy + 11) * s];
}

// *-*-*-*-*-*-*-*-*-*-*-* the newspaper board *-*-*-*-*-*-*-*-*-*-*-*
// Paper with newsprint flecks, then the ink grid. Tinted copies of the paper
// let a highlight keep the texture of the page.
export function paper(S, seed = 11) {
  const N = boardSize(S), c = canvas(N, N), x = c.getContext('2d'), r = rng(seed);
  rect(x, 0, 0, N, N, 'cr0');
  // newsprint: faint fibres, mostly cr1, now and then a darker fleck
  for (let n = 0; n < N * N / 34; n++) rect(x, Math.floor(r() * N), Math.floor(r() * N), r() < 0.3 ? 2 : 1, 1, r() < 0.88 ? 'cr1' : 'cr2');
  // the page's deckled edge
  for (let i = 0; i < N; i += 1) { if (r() < 0.35) rect(x, i, 0, 1, 1, 'cr2'); if (r() < 0.35) rect(x, i, N - 1, 1, 1, 'cr2'); if (r() < 0.35) rect(x, 0, i, 1, 1, 'cr2'); if (r() < 0.35) rect(x, N - 1, i, 1, 1, 'cr2'); }
  return c;
}
export function grid(ctx, ox, oy, S) {
  const N = boardSize(S), inner = N - 2 * M;
  // thin lines first, then the box lines on top
  for (let c = 1; c < 9; c++) {
    if (c % 3 === 0) continue;
    const p = cellOff(c, S) - 1;
    rect(ctx, ox + p, oy + M, 1, inner, 'wd4');
    rect(ctx, ox + M, oy + p, inner, 1, 'wd4');
  }
  for (const c of [0, 3, 6, 9]) {
    const p = c === 9 ? N - M - 2 : cellOff(c, S) - (c ? 2 : 2);
    rect(ctx, ox + p, oy + M, 2, inner, 'ink1');
    rect(ctx, ox + M, oy + p, inner, 2, 'ink1');
  }
}
export function board(S) {
  const N = boardSize(S), c = canvas(N, N), x = c.getContext('2d');
  x.drawImage(paper(S), 0, 0);
  grid(x, 0, 0, S);
  return c;
}
// Highlight tints: copies of the paper alone (no grid), recoloured.
export const TINTS = {
  peer: { cr0: 'cr1', cr1: 'cr2', cr2: 'wd5' },
  sel: { cr0: 'go4', cr1: 'go3', cr2: 'go3' },
  same: { cr0: 'ro4', cr1: 'ro3', cr2: 'ro3' },
  wrong: { cr0: 'co2', cr1: 'co1', cr2: 'co1' },
  hint: { cr0: 'lf5', cr1: 'lf4', cr2: 'lf4' },
  flash: { cr0: 'go4', cr1: 'wh', cr2: 'go3' },
  mate: { cr0: 'te5', cr1: 'te4', cr2: 'te4' },
  rosy: { cr0: 'ro4', cr1: 'ro3', cr2: 'ro3' },
  dim: { cr0: 'cr2', cr1: 'wd5', cr2: 'wd5' }
};
export function tints(S) {
  const p = paper(S), out = {};
  for (const [k, map] of Object.entries(TINTS)) out[k] = recolor(p, map);
  return out;
}

// *-*-*-*-*-*-*-*-*-*-*-* sprites *-*-*-*-*-*-*-*-*-*-*-*
const HEART = [
  '.oo...oo.',
  'oRRo.oRRo',
  'oRhRoRRRo',
  'oRRRRRRro',
  '.oRRRRro.',
  '..oRRro..',
  '...oro...',
  '....o....'
];
export const heart = (on = true) => sprite(HEART, on ? { o: 'ink0', R: 'co2', h: 'cr0', r: 'co1' } : { o: 'ink0', R: 'ink2', h: 'ink2', r: 'ink2' }, 'sd-heart-' + on);
const BULB = [
  '..ooo..',
  '.oYYYo.',
  'oYWYYYo',
  'oYWYYyo',
  'oYYYYyo',
  '.oYYyo.',
  '..oyo..',
  '..mmm..',
  '..mMm..',
  '...m...'
];
export const bulb = (on = true) => sprite(BULB, on ? { o: 'ink0', Y: 'go3', W: 'cr0', y: 'go2', m: 'mt2', M: 'mt3' } : { o: 'ink0', Y: 'ink2', W: 'mt1', y: 'ink2', m: 'mt1', M: 'mt1' }, 'sd-bulb-' + on);
const PENCIL = [
  '.....................',
  'pPPmMmYYYYYYYYYYYyw...',
  'pPPmMmYyyyYyyyYyyyww..',
  'pPPmMmYYYYYYYYYYYYwwki',
  'pPPmMmyyyyyyyyyyyyww..',
  'pPPmMmyyyyyyyyyyyyw...'
];
export const pencil = () => sprite(PENCIL, { p: 'ro2', P: 'ro3', m: 'mt2', M: 'mt4', Y: 'go3', y: 'go2', w: 'wd5', k: 'ink1', i: 'ink2' }, 'sd-pencil');
const MUG = [
  '...s..s...',
  '..s..s....',
  '...s..s...',
  '.oooooooo.',
  'oTccccccTo.',
  'oTTTTTTtToooo',
  'oThTTTTtTo..o',
  'oThTTTTtTo..o',
  'oTTTTTTtToooo',
  'oTTTTTTtTo',
  '.otttttto.',
  '..oooooo..'
];
export const mug = () => sprite(MUG, { o: 'ink0', T: 'te2', t: 'te1', h: 'te4', c: 'wd1', s: 'cr2' }, 'sd-mug');
const EYE = [
  '.ooooo.',
  'oWWWWWo',
  'oWWiWWo',
  'oWWWWWo',
  '.ooooo.'
];
export const eye = () => sprite(EYE, { o: 'ink0', W: 'cr0', i: 'ink1' }, 'sd-eye');

// A tiny printed sudoku in the corner of the title card, with the pencil on it.
export function portrait(kind) {
  const W = 44, H = 30, c = canvas(W, H), x = c.getContext('2d');
  if (kind === 'title' || kind === 'pause') {
    // the folded newspaper
    rect(x, 7, 4, 30, 24, 'ink0'); rect(x, 6, 3, 30, 24, 'cr2'); rect(x, 6, 3, 29, 23, 'cr0');
    rect(x, 8, 5, 12, 1, 'ink2'); rect(x, 8, 7, 8, 1, 'mt3');
    for (let k = 0; k < 4; k++) rect(x, 24, 5 + k * 2, 9, 1, 'mt3');
    // its little grid
    const gx = 8, gy = 10;
    rect(x, gx, gy, 19, 14, 'cr1');
    for (let i = 0; i <= 6; i++) rect(x, gx + i * 3, gy, 1, 14, i % 3 === 0 ? 'ink1' : 'mt3');
    for (let j = 0; j <= 4; j++) rect(x, gx, gy + j * 3 + (j === 4 ? 1 : 0), 19, 1, j % 2 === 0 || j === 4 ? 'ink1' : 'mt3');
    for (const [i, j, k] of [[0, 0, 'ink1'], [2, 1, 'ro2'], [4, 0, 'ink1'], [1, 3, 'te2'], [5, 2, 'ro2'], [3, 2, 'ink1']]) rect(x, gx + 1 + i * 3, gy + 1 + j * 3, 2, 2, k);
    for (let k = 0; k < 6; k++) rect(x, 29, 13 + k * 2, 5, 1, 'mt3');
    if (kind === 'pause') { x.drawImage(mug(), 30, 15); return c; }
    x.save(); x.translate(18, 27); x.rotate(-0.5); x.drawImage(pencil(), 0, 0); x.restore();
    return c;
  }
  if (kind === 'win' || kind === 'race' || kind === 'together') {
    // a rosette: ribbon tails and a ring of petals around a gold centre
    // (rose for the host, teal for the guest, both for a board solved together)
    const cx = 22, cy = 12, ring = kind === 'race' ? ['te2', 'te3'] : kind === 'together' ? ['ro3', 'te3'] : ['ro2', 'ro3'];
    for (const [dx, k] of [[-5, ring[0]], [2, ring[1]]]) { rect(x, cx + dx, cy + 6, 4, 11, k); rect(x, cx + dx + 1, cy + 17, 2, 1, k); rect(x, cx + dx, cy + 17, 1, 2, k); rect(x, cx + dx + 3, cy + 17, 1, 2, k); }
    for (let a = 0; a < 12; a++) {
      const t = a / 12 * Math.PI * 2, px = Math.round(cx + Math.cos(t) * 8), py = Math.round(cy + Math.sin(t) * 8);
      rect(x, px - 2, py - 2, 5, 5, 'ink0'); rect(x, px - 2, py - 3, 4, 4, a % 2 ? ring[0] : ring[1]);
    }
    for (let y = -6; y <= 6; y++) { const w = Math.floor(Math.sqrt(42 - y * y)); rect(x, cx - w, cy + y, w * 2 + 1, 1, y < -2 ? 'go4' : y > 3 ? 'go2' : 'go3'); }
    text(x, kind === 'together' ? '2' : kind === 'race' ? '1' : '9', cx, cy - 4, 'wd0', { font: 'sign', align: 'center' });
    for (const [sx, sy, s] of [[4, 4, 'go4'], [39, 6, 'cr0'], [37, 22, 'go3'], [6, 20, 'cr0']]) { rect(x, sx, sy, 1, 1, s); rect(x, sx - 1, sy + 1, 3, 1, s); rect(x, sx, sy + 2, 1, 1, s); }
    return c;
  }
  // lose: a cracked heart beside the page
  const hx = 13, hy = 7, big = sprite(HEART, { o: 'ink0', R: 'co2', h: 'cr0', r: 'co1' }, 'sd-heart-true');
  x.save(); x.translate(hx, hy); x.scale(2, 2); x.drawImage(big, 0, 0); x.restore();
  for (const [i, j] of [[8, 0], [9, 2], [8, 4], [9, 6], [8, 8], [9, 10], [9, 12]]) rect(x, hx + i, hy + j, 1, 2, 'ink0');
  return c;
}

// Canvas element for DOM use (HUD, overlay art), scaled by CSS.
export function icon(spr, scale = 3, cls = '') {
  const c = document.createElement('canvas');
  c.width = spr.width; c.height = spr.height;
  const x = c.getContext('2d');
  if (x) { x.imageSmoothingEnabled = false; x.drawImage(spr, 0, 0); }
  c.style.width = spr.width * scale + 'px'; c.style.height = spr.height * scale + 'px';
  c.style.imageRendering = 'pixelated';
  if (cls) c.className = cls;
  c.setAttribute('aria-hidden', 'true');
  return c;
}

// The friend's board as a silhouette: which cells are filled, never the digits.
// fill: 81 chars '0'/'1' for cells the player filled; givens: the puzzle.
export function silhouette(ctx, ox, oy, cell, givens, fill, mine) {
  const gap = 1, N = 9 * cell + 8 * gap + 2 * 2 + 2;
  rect(ctx, ox, oy, N, N, 'ink0');
  rect(ctx, ox + 1, oy + 1, N - 2, N - 2, 'cr2');
  for (let i = 0; i < 81; i++) {
    const r = (i / 9) | 0, c = i % 9;
    const x = ox + 2 + c * (cell + gap) + Math.floor(c / 3), y = oy + 2 + r * (cell + gap) + Math.floor(r / 3);
    const given = givens && givens[i] !== '0' && givens[i] !== 0;
    rect(ctx, x, y, cell, cell, given ? 'mt3' : fill && fill[i] === '1' ? mine : 'cr0');
  }
  return N;
}
export const silhouetteSize = cell => 9 * cell + 8 + 2 * 2 + 2;
