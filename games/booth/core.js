// photobooth core: pure parts with no DOM, so node tests can run them.
// Strip layout, the shoot timeline, the pixel filter (box downsample, levels,
// ordered dither, nearest colour of the shared palette) and strict validation
// of the two room messages. No image data ever leaves the device.
import { PAL, hex } from '../common/pixel.js';

// *-*-*-*-*-*-*-*-*-*-*-* timeline *-*-*-*-*-*-*-*-*-*-*-*
export const SHOTS = 4;
export const COUNT_MS = 800;              // one countdown digit (3, 2, 1)
export const FIRST_MS = COUNT_MS * 3;     // first shutter after the countdown
export const STEP_MS = 1200;              // between the next shots
export const SHOT_AT = Array.from({ length: SHOTS }, (_, i) => FIRST_MS + i * STEP_MS);
export const TOTAL_MS = SHOT_AT[SHOTS - 1];
export const SNAP_LEAD = 700;             // host waits this long so the guest hears the snap first
export const MAX_AT = 3000;

// Where a round is at `ms` after its start: countdown digit, shots due, done.
export function phaseAt(ms) {
  if (!(ms >= 0)) {
    return { digit: 0, due: 0, done: false, wait: true };
  }
  const digit = ms < FIRST_MS ? 3 - Math.floor(ms / COUNT_MS) : 0;
  let due = 0;
  for (const t of SHOT_AT) {
    if (ms >= t) {
      due++;
    }
  }
  return { digit, due, done: due >= SHOTS, wait: false };
}

// *-*-*-*-*-*-*-*-*-*-*-* frames *-*-*-*-*-*-*-*-*-*-*-*
// One frame per arcade machine. ramp = darkest..lightest of its colour family.
export const FRAMES = [
  { id: 'rose', game: 'bitbybit', ramp: ['ro0', 'ro1', 'ro2', 'ro3', 'ro4'] },
  { id: 'gold', game: 'ucuca', ramp: ['go0', 'go1', 'go2', 'go3', 'go4'] },
  { id: 'teal', game: 'boop', ramp: ['te0', 'te1', 'te2', 'te3', 'te4'] },
  { id: 'green', game: 'wiggle', ramp: ['lf0', 'lf1', 'lf2', 'lf3', 'lf4'] }
];
export const frameOf = id => FRAMES.find(f => f.id === id) || FRAMES[0];

// *-*-*-*-*-*-*-*-*-*-*-* strip layout *-*-*-*-*-*-*-*-*-*-*-*
// All numbers are art pixels. One photo cell is 64x48 alone; together it is
// two 40x48 cells side by side with a 2 px seam. On a portrait screen (a phone
// held upright, whose camera is upright too) the cells stand up: 48x64 alone,
// 36x60 each together, so the camera window and the strip use the tall screen.
export const CELLS = { solo: [64, 48], pair: [40, 48], soloTall: [48, 64], pairTall: [36, 60] }, SEAM = 2;
export function stripLayout(together, tall = false) {
  const [cellW, cellH] = CELLS[(together ? 'pair' : 'solo') + (tall ? 'Tall' : '')], cells = together ? 2 : 1;
  const photoW = cellW * cells + SEAM * (cells - 1), photoH = cellH;
  const side = 11, top = 10, between = 6, mat = 2, foot = 28;
  const W = photoW + side * 2, H = top + SHOTS * photoH + (SHOTS - 1) * between + mat + foot;
  const slots = Array.from({ length: SHOTS }, (_, i) => {
    const x = side, y = top + i * (photoH + between);
    return { x, y, w: photoW, h: photoH, cells: Array.from({ length: cells }, (_, j) => ({ x: x + j * (cellW + SEAM), y, w: cellW, h: cellH })) };
  });
  return { W, H, side, top, between, foot, footY: H - foot, cellW, cellH, cells, photoW, photoH, slots, aspect: photoW / photoH, tall: !!tall };
}

// Centre crop of a source frame to an aspect ratio: {sx, sy, sw, sh}.
export function cropTo(srcW, srcH, aspect) {
  if (!(srcW > 0 && srcH > 0 && aspect > 0)) {
    return { sx: 0, sy: 0, sw: 0, sh: 0 };
  }
  let sw = srcW, sh = Math.round(srcW / aspect);
  if (sh > srcH) { sh = srcH; sw = Math.round(srcH * aspect); }
  return { sx: Math.floor((srcW - sw) / 2), sy: Math.floor((srcH - sh) / 2), sw, sh };
}

// *-*-*-*-*-*-*-*-*-*-*-* pixel filter *-*-*-*-*-*-*-*-*-*-*-*
// The shared palette minus pure white, so photos sit in the game world's light.
export const PALETTE = Object.entries(PAL).filter(([k]) => k !== 'wh').map(([, v]) => hex(v));

// Box average: every destination pixel is the mean of the source area it covers.
export function downsample(src, sw, sh, dw, dh) {
  const out = new Uint8ClampedArray(dw * dh * 4);
  for (let y = 0; y < dh; y++) {
    const y0 = Math.floor(y * sh / dh), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sh / dh));
    for (let x = 0; x < dw; x++) {
      const x0 = Math.floor(x * sw / dw), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sw / dw));
      let r = 0, g = 0, b = 0, n = 0;
      for (let j = y0; j < y1; j++) {
        let i = (j * sw + x0) * 4;
        for (let k = x0; k < x1; k++, i += 4) { r += src[i]; g += src[i + 1]; b += src[i + 2]; n++; }
      }
      const o = (y * dw + x) * 4;
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
    }
  }
  return out;
}

// Stretch levels (2nd..98th luma percentile), then add contrast and colour.
// Webcams are dim and grey; the game world is saturated.
export function enhance(px, { sat = 1.35, contrast = 1.08 } = {}) {
  const n = px.length / 4, hist = new Uint32Array(256);
  for (let i = 0; i < px.length; i += 4) {
    hist[(px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8]++;
  }
  let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * .02) { lo = v; break; } }
  acc = 0;
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * .02) { hi = v; break; } }
  if (hi - lo < 24) { const m = (hi + lo) / 2; lo = Math.max(0, m - 12); hi = Math.min(255, m + 12); }
  const k = 255 / (hi - lo), out = new Uint8ClampedArray(px.length);
  for (let i = 0; i < px.length; i += 4) {
    let r = (px[i] - lo) * k, g = (px[i + 1] - lo) * k, b = (px[i + 2] - lo) * k;
    const l = r * .299 + g * .587 + b * .114;
    r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat;
    out[i] = (r - 128) * contrast + 128; out[i + 1] = (g - 128) * contrast + 128; out[i + 2] = (b - 128) * contrast + 128; out[i + 3] = 255;
  }
  return out;
}

// Weighted ("redmean") distance: closer to how eyes compare colours than plain RGB.
function dist(r1, g1, b1, c) {
  const rm = (r1 + c[0]) / 2, dr = r1 - c[0], dg = g1 - c[1], db = b1 - c[2];
  return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
}
const caches = new WeakMap();
export function nearest(r, g, b, palette = PALETTE) {
  let cache = caches.get(palette);
  if (!cache) { cache = new Uint8Array(32768).fill(255); caches.set(palette, cache); }
  const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
  let best = cache[key];
  if (best !== 255) {
    return best;
  }
  // look up with the centre of the 5-bit bucket so the cache stays unbiased
  const cr = (r & 248) + 4, cg = (g & 248) + 4, cb = (b & 248) + 4;
  let d = Infinity; best = 0;
  for (let i = 0; i < palette.length; i++) { const e = dist(cr, cg, cb, palette[i]); if (e < d) { d = e; best = i; } }
  cache[key] = best;
  return best;
}
export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// Map every pixel to the palette with a 4x4 ordered dither (stable from frame
// to frame, so the live preview does not shimmer the way error diffusion does).
export function quantize(px, w, h, { palette = PALETTE, amp = 30 } = {}) {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, t = ((BAYER4[(y & 3) * 4 + (x & 3)] + .5) / 16 - .5) * amp;
      const c = palette[nearest(clamp(px[i] + t), clamp(px[i + 1] + t), clamp(px[i + 2] + t), palette)];
      out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255;
    }
  }
  return out;
}
const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v | 0;
// The whole filter: source RGBA (any size) -> w x h palette pixels.
export function pixelate(src, sw, sh, w, h, opts) { return quantize(enhance(downsample(src, sw, sh, w, h)), w, h, opts); }

// *-*-*-*-*-*-*-*-*-*-*-* room messages *-*-*-*-*-*-*-*-*-*-*-*
// {kind:'booth-snap', at, id}: host -> guest. `at` is milliseconds from
// arrival until the round starts (no shared clock between devices).
// {kind:'booth-ask'}: guest -> host, "please start a round".
// Anything else, from anyone else, or with extra keys is ignored.
export function readMessage(p, from, role) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) {
    return null;
  }
  const keys = Object.keys(p);
  if (p.kind === 'booth-snap') {
    if (role !== 'guest' || from !== 0) {
      return null;
    }
    if (keys.length !== 3 || !keys.every(k => k === 'kind' || k === 'at' || k === 'id')) {
      return null;
    }
    if (!Number.isInteger(p.at) || p.at < 0 || p.at > MAX_AT || !Number.isSafeInteger(p.id) || p.id < 1 || p.id > 1e9) {
      return null;
    }
    return { kind: 'snap', at: p.at, id: p.id };
  }
  if (p.kind === 'booth-ask') {
    if (role !== 'host' || from !== 1 || keys.length !== 1) {
      return null;
    }
    return { kind: 'ask' };
  }
  return null;
}

// *-*-*-*-*-*-*-*-*-*-*-* words on the strip *-*-*-*-*-*-*-*-*-*-*-*
const MONTHS = {
  en: ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'],
  tr: ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık']
};
export function dateStamp(d, lang = 'en') {
  const m = MONTHS[lang === 'tr' ? 'tr' : 'en'][d.getMonth()];
  return lang === 'tr' ? `${d.getDate()} ${m} ${d.getFullYear()}` : `${m} ${d.getDate()} ${d.getFullYear()}`;
}
// A name for a small plate: printable, trimmed, at most `max` characters.
export function cleanName(s, max = 12) {
  return String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}
export function fileName(d) {
  const p = n => String(n).padStart(2, '0');
  return `dewcade-strip-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.png`;
}
