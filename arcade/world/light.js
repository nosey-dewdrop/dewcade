// dewcade world lighting. Light never blends or blurs: every pixel moves along
// its own hand-picked palette ramp (shadows lean cool/purple, highlights warm),
// so a lit room still uses only PAL colours and stays crisp.
import { PAL, canvas } from '../../games/common/pixel.js';

// *-*-*-*-*-*-*-*-*-*-*-* ramps *-*-*-*-*-*-*-*-*-*-*-*
const DOWN = {
  ink0: 'ink0', ink1: 'ink0', ink2: 'ink1',
  wd0: 'ink1', wd1: 'wd0', wd2: 'wd1', wd3: 'wd2', wd4: 'wd3', wd5: 'wd4', wd6: 'wd5',
  cr0: 'cr1', cr1: 'cr2', cr2: 'wd5',
  ro0: 'ink1', ro1: 'ro0', ro2: 'ro1', ro3: 'ro2', ro4: 'ro3',
  lf0: 'ink0', lf1: 'lf0', lf2: 'lf1', lf3: 'lf2', lf4: 'lf3', lf5: 'lf4',
  te0: 'nt0', te1: 'te0', te2: 'te1', te3: 'te2', te4: 'te3', te5: 'te4',
  go0: 'wd0', go1: 'go0', go2: 'go1', go3: 'go2', go4: 'go3',
  nt0: 'ink0', nt1: 'nt0', nt2: 'nt1', nt3: 'nt2', nt4: 'nt3', nt5: 'nt4',
  pu0: 'ink1', pu1: 'pu0', pu2: 'pu1', pu3: 'pu2', pu4: 'pu3',
  co0: 'ro0', co1: 'co0', co2: 'co1', co3: 'co2', co4: 'co3',
  mt0: 'ink1', mt1: 'mt0', mt2: 'mt1', mt3: 'mt2', mt4: 'mt3', mt5: 'mt4',
  wh: 'cr0'
};
const UP = {
  ink0: 'ink1', ink1: 'ink2', ink2: 'mt1',
  wd0: 'wd1', wd1: 'wd2', wd2: 'wd3', wd3: 'wd4', wd4: 'wd5', wd5: 'wd6', wd6: 'cr1',
  cr2: 'cr1', cr1: 'cr0', cr0: 'wh',
  ro0: 'ro1', ro1: 'ro2', ro2: 'ro3', ro3: 'ro4', ro4: 'cr0',
  lf0: 'lf1', lf1: 'lf2', lf2: 'lf3', lf3: 'lf4', lf4: 'lf5', lf5: 'cr0',
  te0: 'te1', te1: 'te2', te2: 'te3', te3: 'te4', te4: 'te5', te5: 'wh',
  go0: 'go1', go1: 'go2', go2: 'go3', go3: 'go4', go4: 'cr0',
  nt0: 'nt1', nt1: 'nt2', nt2: 'nt3', nt3: 'nt4', nt4: 'nt5', nt5: 'mt5',
  pu0: 'pu1', pu1: 'pu2', pu2: 'pu3', pu3: 'pu4', pu4: 'mt5',
  co0: 'co1', co1: 'co2', co2: 'co3', co3: 'co4', co4: 'wd6',
  mt0: 'mt1', mt1: 'mt2', mt2: 'mt3', mt3: 'mt4', mt4: 'mt5', mt5: 'wh',
  wh: 'wh'
};
export const MIN = -3, MAX = 2;

const int = h => parseInt(h.slice(1), 16);
// rgb int -> Int32Array of shifted rgb ints, index (level - MIN)
const TABLE = new Map();
for (const name of Object.keys(PAL)) {
  const row = new Int32Array(MAX - MIN + 1);
  for (let lv = MIN; lv <= MAX; lv++) {
    let n = name;
    for (let s = 0; s < Math.abs(lv); s++) {
      n = (lv < 0 ? DOWN : UP)[n] || n;
    }
    row[lv - MIN] = int(PAL[n]);
  }
  TABLE.set(int(PAL[name]), row);
}

export function shiftName(name, lv) {
  let n = name;
  for (let s = 0; s < Math.abs(lv); s++) {
    n = (lv < 0 ? DOWN : UP)[n] || n;
  }
  return n;
}

// *-*-*-*-*-*-*-*-*-*-*-* relight *-*-*-*-*-*-*-*-*-*-*-*
// levelAt(x, y) -> integer level for that pixel (0 = authored colour).
export function relight(src, levelAt) {
  const w = src.width, h = src.height, c = canvas(w, h), x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  const img = x.getImageData(0, 0, w, h), d = img.data;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4;
      if (!d[o + 3]) {
        continue;
      }
      const lv = levelAt(i, j);
      if (!lv) {
        continue;
      }
      const row = TABLE.get((d[o] << 16) | (d[o + 1] << 8) | d[o + 2]);
      if (!row) {
        continue;
      }
      const v = row[Math.max(MIN, Math.min(MAX, lv)) - MIN];
      d[o] = v >> 16; d[o + 1] = (v >> 8) & 255; d[o + 2] = v & 255;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}
export const shift = (src, lv) => (lv ? relight(src, () => lv) : src);

// *-*-*-*-*-*-*-*-*-*-*-* light map *-*-*-*-*-*-*-*-*-*-*-*
// A per-pixel level grid for a map: base level, then lights (max), then
// shadows (added), then emissive areas (forced to a level).
export function lightMap(W, H, { base = 0, lights = [], shadows = [], force = [] }) {
  const L = new Int8Array(W * H).fill(base);
  const each = (s, fn) => {
    if (s.rx) {
      const x0 = Math.max(0, Math.floor(s.x - s.rx)), x1 = Math.min(W - 1, Math.ceil(s.x + s.rx));
      const y0 = Math.max(0, Math.floor(s.y - s.ry)), y1 = Math.min(H - 1, Math.ceil(s.y + s.ry));
      // a stepped band: solid inside, a checker ring `edge` pixels thick
      const edge = s.edge === undefined ? 2 : s.edge, band = edge / Math.min(s.rx, s.ry);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const dx = (x + 0.5 - s.x) / s.rx, dy = (y + 0.5 - s.y) / s.ry;
          const d = Math.sqrt(dx * dx + dy * dy);
          const inside = d <= 1 - band || (d <= 1 && ((x + y) & 1) === 0);
          if (inside !== !!s.invert) {
            fn(y * W + x);
          }
        }
      }
      if (s.invert) {
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            if (y < y0 || y > y1 || x < x0 || x > x1) {
              fn(y * W + x);
            }
          }
        }
      }
    } else if (s.skew !== undefined) {
      // parallelogram: top edge x..x+w at y, sliding right by skew per row
      for (let r = 0; r < s.h; r++) {
        const y = s.y + r, off = Math.round(r * s.skew);
        if (y < 0 || y >= H) {
          continue;
        }
        for (let x = s.x + off; x < s.x + off + s.w; x++) {
          if (x < 0 || x >= W) {
            continue;
          }
          // checker only on the last two rows and the two side columns
          const edgeRow = r >= s.h - 2, edgeCol = x === s.x + off || x === s.x + off + s.w - 1;
          if ((edgeRow || edgeCol) && ((x + y) & 1)) {
            continue;
          }
          if (s.gaps && s.gaps.some(g => x - off - s.x >= g[0] && x - off - s.x < g[0] + g[1])) {
            continue;
          }
          fn(y * W + x);
        }
      }
    } else {
      for (let y = Math.max(0, s.y); y < Math.min(H, s.y + s.h); y++) {
        for (let x = Math.max(0, s.x); x < Math.min(W, s.x + s.w); x++) {
          fn(y * W + x);
        }
      }
    }
  };
  for (const s of lights) {
    each(s, i => { if (L[i] < s.lv) { L[i] = s.lv; } });
  }
  for (const s of shadows) {
    each(s, i => { L[i] = Math.max(MIN, L[i] + s.lv); });
  }
  for (const s of force) {
    each(s, i => { L[i] = s.lv; });
  }
  return { W, H, L, at: (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? base : L[(y | 0) * W + (x | 0)]) };
}
