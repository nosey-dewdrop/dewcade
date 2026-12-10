// photobooth art: the booth (curtains, valance, bulb ring around the camera
// window), the four strip frames, name cards and small icons. Everything is
// drawn at art resolution from the shared palette and scaled by whole pixels.
import { col, canvas, rect, dither, rng, text, measure, sprite } from '../common/pixel.js';
import { frameOf } from './core.js';

const px = (ctx, x, y, c, w = 1, h = 1) => {
  ctx.fillStyle = col(c);
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};
function disc(ctx, cx, cy, r, c) {
  ctx.fillStyle = col(c);
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt((r + .5) * (r + .5) - y * y));
    ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1);
  }
}

// *-*-*-*-*-*-*-*-*-*-*-* booth *-*-*-*-*-*-*-*-*-*-*-*
// L = {NW, NH, curtain, valance, win:{x,y,w,h}, band}
const FOLD = [1, 2, 2, 3, 3, 4, 3, 2];
function curtain(ctx, L, ramp, side, phase) {
  const { NH, curtain: w0, valance: top } = L;
  if (w0 < 3) {
    return;
  }
  const tieY = Math.round(top + (NH - top) * .56), tieW = Math.max(3, Math.round(w0 * .5)), botW = Math.max(tieW, Math.round(w0 * .82));
  const widthAt = y => {
    if (y <= tieY) {
      const k = y / tieY;
      return Math.round(w0 - (w0 - tieW) * k * k);
    }
    const k = (y - tieY) / Math.max(1, NH - tieY);
    return Math.round(tieW + (botW - tieW) * Math.pow(k, .6));
  };
  for (let y = 0; y < NH; y++) {
    const w = widthAt(y), sway = y > tieY + 2 ? Math.round(Math.sin(phase * Math.PI / 2 + y / 7) * .9) : 0;
    for (let i = 0; i < w; i++) {
      const f = Math.floor(i * w0 / w) + sway;
      let c = ramp[FOLD[((f % 8) + 8) % 8]];
      if (i === w - 1) {
        c = 'ink0';
      } else if (i === w - 2) {
        c = ramp[0];
      } else if (i === w - 3 && (y & 1)) {
        c = ramp[1];
      }
      px(ctx, side === 'l' ? i : L.NW - 1 - i, y, c);
    }
  }
  // gold tie-back rope with a tassel on the inner end
  const tw = widthAt(tieY);
  for (let i = 0; i < tw + 1; i++) {
    const x = side === 'l' ? i : L.NW - 1 - i;
    px(ctx, x, tieY - 2, 'ink0');
    px(ctx, x, tieY - 1, i % 2 ? 'go3' : 'go4');
    px(ctx, x, tieY, i % 2 ? 'go2' : 'go3');
    px(ctx, x, tieY + 1, 'go1');
    px(ctx, x, tieY + 2, 'ink0');
  }
  const tx = side === 'l' ? tw - 1 : L.NW - tw - 2;
  rect(ctx, tx - 1, tieY - 3, 4, 6, 'ink0');
  rect(ctx, tx, tieY - 2, 2, 4, 'go4');
  rect(ctx, tx - 1, tieY + 3, 4, 7, 'ink0');
  rect(ctx, tx, tieY + 3, 2, 6, 'go3');
  px(ctx, tx, tieY + 3, 'go4', 1, 5);
  px(ctx, tx + 1, tieY + 8, 'go1');
}
function valance(ctx, L, ramp) {
  const { NW, valance: V } = L;
  if (V < 4) {
    return;
  }
  const P = 10, depth = 3;
  for (let x = 0; x < NW; x++) {
    const bottom = V - depth + Math.round(depth * Math.sin(Math.PI * ((x % P) + .5) / P));
    for (let y = 0; y <= bottom; y++) {
      let c = ramp[[2, 3, 3, 4, 3, 3, 2, 2, 1, 1][x % P]];
      if (y === bottom) {
        c = 'ink0';
      } else if (y === bottom - 1) {
        c = ramp[0];
      } else if (y === bottom - 3) {
        c = x % 2 ? 'go2' : 'go4';
      } else if (y === bottom - 4) {
        c = 'go1';
      } else if (y === 0) {
        c = 'ink0';
      } else if (y === 1) {
        c = 'wd2';
      } else if (y === 2) {
        c = 'wd4';
      } else if (y === 3) {
        c = 'wd1';
      }
      px(ctx, x, y, c);
    }
  }
}
// Back wall: deep and quiet, the frame's darkest colour with a small diamond weave.
function wall(ctx, L, ramp) {
  rect(ctx, 0, 0, L.NW, L.NH, 'ink1');
  for (let y = 0; y < L.NH; y++) {
    for (let x = (y % 8 < 4 ? 0 : 4); x < L.NW; x += 8) {
      if (y % 4 === 0) {
        px(ctx, x, y, ramp[0]);
      }
    }
  }
  dither(ctx, 0, L.NH - 6, L.NW, 6, 'ink0', 1);
}
// The gold band with bulbs around the camera window. Returns bulb centres in ring order.
export function bulbRing(L) {
  const { win, band: B } = L, r = { x0: win.x - B + 2, y0: win.y - B + 2, x1: win.x + win.w + B - 3, y1: win.y + win.h + B - 3 };
  const out = [], edge = (ax, ay, bx, by) => {
    const len = Math.max(Math.abs(bx - ax), Math.abs(by - ay)), n = Math.max(1, Math.round(len / 7));
    for (let i = 0; i < n; i++) {
      out.push([Math.round(ax + (bx - ax) * i / n), Math.round(ay + (by - ay) * i / n)]);
    }
  };
  edge(r.x0, r.y0, r.x1, r.y0);
  edge(r.x1, r.y0, r.x1, r.y1);
  edge(r.x1, r.y1, r.x0, r.y1);
  edge(r.x0, r.y1, r.x0, r.y0);
  return out;
}
function band(ctx, L) {
  const { win, band: B } = L, x = win.x - B, y = win.y - B, w = win.w + B * 2, h = win.h + B * 2;
  rect(ctx, x - 1, y + 2, w + 2, h, 'ink0');
  rect(ctx, x, y, w, h, 'ink0');
  rect(ctx, x + 1, y + 1, w - 2, h - 2, 'go1');
  rect(ctx, x + 1, y + 1, w - 2, 1, 'go3');
  rect(ctx, x + 1, y + 1, 1, h - 2, 'go2');
  rect(ctx, x + 1, y + h - 2, w - 2, 1, 'go0');
  rect(ctx, x + w - 2, y + 1, 1, h - 2, 'go0');
  rect(ctx, win.x - 1, win.y - 1, win.w + 2, win.h + 2, 'ink0');
  rect(ctx, win.x, win.y, win.w, win.h, 'ink0');
}
// Static booth picture for one sway phase (0..3).
export function booth(L, frameId, phase = 0) {
  const ramp = frameOf(frameId).ramp, c = canvas(L.NW, L.NH), x = c.getContext('2d');
  wall(x, L, ramp);
  if (L.win.w > 0) {
    band(x, L);
  }
  curtain(x, L, ramp, 'l', phase);
  curtain(x, L, ramp, 'r', (phase + 2) % 4);
  valance(x, L, ramp);
  return c;
}
// One bulb: lit is warm cream, off is a dim amber glass.
export function bulb(ctx, cx, cy, lit) {
  const [a, b] = lit ? ['go4', 'cr0'] : ['wd2', 'wd3'];
  px(ctx, cx - 1, cy, a, 3, 1);
  px(ctx, cx, cy - 1, a, 1, 3);
  px(ctx, cx, cy, b);
  if (lit) {
    px(ctx, cx - 1, cy - 1, 'go2');
    px(ctx, cx + 1, cy + 1, 'go2');
  }
}

// *-*-*-*-*-*-*-*-*-*-*-* strip motifs *-*-*-*-*-*-*-*-*-*-*-*
const BLOCK_COLORS = [['co4', 'co3', 'co1'], ['go4', 'go3', 'go1'], ['te5', 'te4', 'te2'], ['lf5', 'lf4', 'lf2'], ['pu4', 'pu3', 'pu1'], ['cr0', 'cr1', 'cr2']];
function faceBlock(ctx, x, y, [hi, base, sh]) {
  rect(ctx, x - 1, y - 1, 7, 7, 'ink0');
  rect(ctx, x, y, 5, 5, base);
  rect(ctx, x, y, 5, 1, hi);
  rect(ctx, x, y, 1, 5, hi);
  rect(ctx, x + 4, y + 1, 1, 4, sh);
  rect(ctx, x + 1, y + 4, 4, 1, sh);
  px(ctx, x + 1, y + 2, 'ink0');
  px(ctx, x + 3, y + 2, 'ink0');
}
const PIECES = [[[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [0, 1], [1, 1], [0, 2]], [[1, 0], [1, 1], [0, 1], [0, 2]]];
function piece(ctx, x, y, cells, [hi, base, sh]) {
  for (const [i, j] of cells) {
    rect(ctx, x + i * 2 - 1, y + j * 2 - 1, 4, 4, 'ink0');
  }
  for (const [i, j] of cells) {
    rect(ctx, x + i * 2, y + j * 2, 2, 2, base);
    px(ctx, x + i * 2, y + j * 2, hi);
    px(ctx, x + i * 2 + 1, y + j * 2 + 1, sh);
  }
}
function tile(ctx, x, y, ch) {
  rect(ctx, x - 1, y - 1, 7, 9, 'ink0');
  rect(ctx, x, y, 5, 7, 'cr0');
  rect(ctx, x, y + 6, 5, 1, 'cr2');
  rect(ctx, x + 4, y, 1, 7, 'cr2');
  text(ctx, ch, x + 1, y + 1, 'wd1', { font: 'tiny' });
}
const PAD = sprite(['.hLL.', 'hLLLd', 'LLdLd', '.d.d.'], { h: 'lf5', L: 'lf4', d: 'lf2' }, 'booth-pad');
const LOTUS = sprite(['.a.', 'aya', '.b.'], { a: 'ro4', y: 'go4', b: 'ro3' }, 'booth-lotus');
const FISH = sprite(['.oo.o', 'ooooo', '.oo.o'], { o: 'co3' }, 'booth-fish');
const FLOWERS = [['ro4', 'go4'], ['go4', 'co2'], ['pu4', 'go4'], ['cr0', 'go3'], ['co4', 'cr0']];
function flower(ctx, x, y, [petal, eye]) {
  px(ctx, x + 1, y, petal);
  px(ctx, x, y + 1, petal);
  px(ctx, x + 2, y + 1, petal);
  px(ctx, x + 1, y + 2, petal);
  px(ctx, x + 1, y + 1, eye);
  px(ctx, x + 1, y + 3, 'lf1', 1, 2);
  px(ctx, x + 2, y + 4, 'lf4');
}
function tuft(ctx, x, y) {
  px(ctx, x, y + 1, 'lf4', 1, 2);
  px(ctx, x + 1, y, 'lf5', 1, 3);
  px(ctx, x + 2, y + 1, 'lf4', 1, 2);
}
function heart(ctx, x, y, c, s = 'ink0') {
  const H = ['.#.#.', '#####', '#####', '.###.', '..#..'];
  H.forEach((r, j) => {
    for (let i = 0; i < 5; i++) {
      if (r[i] === '#') {
        px(ctx, x + i, y + j + 1, s);
      }
    }
  });
  H.forEach((r, j) => {
    for (let i = 0; i < 5; i++) {
      if (r[i] === '#') {
        px(ctx, x + i, y + j, c);
      }
    }
  });
}
// The garden worm (pip from wiggle), 22 px long; x is its tail, y its middle row.
function worm(ctx, x, y) {
  for (let i = 0; i < 4; i++) {
    disc(ctx, x + i * 4, y + (i % 2), 2, 'ro2');
  }
  for (let i = 0; i < 4; i++) {
    disc(ctx, x + i * 4, y + (i % 2) - 1, 1, 'ro3');
    px(ctx, x + i * 4 - 1, y + (i % 2) - 2, 'ro4');
  }
  disc(ctx, x + 16, y - 1, 3, 'ro3');
  px(ctx, x + 15, y - 3, 'ro4', 2, 1);
  px(ctx, x + 16, y - 1, 'ink0');
  px(ctx, x + 18, y - 1, 'ink0');
  px(ctx, x + 19, y, 'ro4');
  px(ctx, x + 15, y - 5, 'ink0', 1, 2);
  px(ctx, x + 18, y - 5, 'ink0', 1, 2);
}

const STYLE = {
  rose: { paper: 'ro3', grain: 'ro2', hi: 'ro4', lo: 'ro1', ink: 'ro0', date: 'ro0', mark: 'cr0' },
  gold: { paper: 'go3', grain: 'go2', hi: 'go4', lo: 'go1', ink: 'go0', date: 'go0', mark: 'cr0' },
  teal: { paper: 'te2', grain: 'te1', hi: 'te3', lo: 'te0', ink: 'te0', date: 'te5', mark: 'cr0' },
  green: { paper: 'lf3', grain: 'lf2', hi: 'lf4', lo: 'lf1', ink: 'lf0', date: 'lf0', mark: 'cr0' }
};

// Free spots in the side margins (7 px wide inside the rim), top to bottom, alternating sides.
function sideSpots(lay, step) {
  const out = [];
  for (let y = 4, k = 0; y < lay.footY - 8; y += step, k++) {
    out.push([k % 2 ? lay.W - lay.side + 2 : 2, y, k % 2]);
  }
  return out;
}
function motifs(ctx, lay, id, R) {
  if (id === 'rose') {
    sideSpots(lay, 11).forEach(([x, y], k) => {
      const c = BLOCK_COLORS[Math.floor(R() * BLOCK_COLORS.length)];
      if (k % 3 === 1) {
        faceBlock(ctx, x + 1, y, c);
      } else {
        piece(ctx, x + 2, y, PIECES[Math.floor(R() * PIECES.length)], c);
      }
    });
  } else if (id === 'gold') {
    const words = 'smilecheesedewcadeplaytogether';
    sideSpots(lay, 12).forEach(([x, y], k) => tile(ctx, x + 1, y + (k % 3), words[k % words.length]));
  } else if (id === 'teal') {
    for (let y = 3; y < lay.footY; y += 6) {
      for (let x = (y % 12 === 3 ? 2 : 6); x < lay.W; x += 9) {
        px(ctx, x, y, 'te3', 2, 1);
      }
    }
    sideSpots(lay, 10).forEach(([x, y], k) => {
      if (k % 4 === 3) {
        ctx.drawImage(FISH, x + 1, y + 2);
      } else {
        ctx.drawImage(PAD, x + 1, y + 1);
        if (k % 2 === 0) {
          ctx.drawImage(LOTUS, x + 2, y);
        }
      }
    });
  } else {
    sideSpots(lay, 9).forEach(([x, y], k) => {
      if (k % 3 === 2) {
        tuft(ctx, x + 2, y + 2);
      } else {
        flower(ctx, x + 2, y, FLOWERS[Math.floor(R() * FLOWERS.length)]);
      }
    });
  }
}
function footIcon(ctx, id, x, y) {
  if (id === 'rose') {
    heart(ctx, x, y, 'cr0');
  } else if (id === 'gold') {
    const S = ['..#..', '.###.', '#####', '.###.', '.#.#.'];
    S.forEach((r, j) => {
      for (let i = 0; i < 5; i++) {
        if (r[i] === '#') {
          px(ctx, x + i, y + j + 1, 'go0');
          px(ctx, x + i, y + j, 'cr0');
        }
      }
    });
  } else if (id === 'teal') {
    ctx.drawImage(PAD, x, y + 2);
    ctx.drawImage(LOTUS, x + 1, y);
  } else {
    flower(ctx, x + 1, y, ['ro4', 'go4']);
  }
}

// The strip paper for a frame style: everything but the photos.
// lay = stripLayout(); words = {top: 'names', date: 'dec 10 2026'}
export function stripArt(lay, frameId, { top = '', date = '' } = {}) {
  const id = frameOf(frameId).id, S = STYLE[id], R = rng(id.length * 977 + lay.W);
  const c = canvas(lay.W, lay.H), x = c.getContext('2d'), { W, H } = lay;
  rect(x, 0, 0, W, H, S.paper);
  dither(x, 0, 0, W, H, S.grain, 1);
  rect(x, 0, 0, W, 1, 'ink0');
  rect(x, 0, H - 1, W, 1, 'ink0');
  rect(x, 0, 0, 1, H, 'ink0');
  rect(x, W - 1, 0, 1, H, 'ink0');
  rect(x, 1, 1, W - 2, 1, S.hi);
  rect(x, 1, 1, 1, H - 2, S.hi);
  rect(x, 1, H - 2, W - 2, 1, S.lo);
  rect(x, W - 2, 1, 1, H - 2, S.lo);
  motifs(x, lay, id, R);
  for (const s of lay.slots) {
    rect(x, s.x - 2, s.y - 2, s.w + 4, s.h + 4, 'cr0');
    rect(x, s.x - 2, s.y + s.h + 1, s.w + 4, 1, 'cr2');
    rect(x, s.x - 1, s.y - 1, s.w + 2, s.h + 2, 'ink0');
  }
  if (top) {
    text(x, top, W / 2, 2, 'cr0', { font: 'tiny', align: 'center', shadow: S.ink });
  }
  // footer: the dewcade mark between two little icons, then the date stamp
  const fy = lay.footY, mw = measure('dewcade', { font: 'sign' });
  text(x, 'dewcade', W / 2, fy + 3, S.mark, { font: 'sign', align: 'center', shadow: 'ink0' });
  footIcon(x, id, Math.round(W / 2 - mw / 2) - 9, fy + 5);
  footIcon(x, id, Math.round(W / 2 + mw / 2) + 4, fy + 5);
  if (date) {
    text(x, date, W / 2, fy + 16, S.date, { font: 'tiny', align: 'center' });
  }
  // the garden worm crawls beside the date when the strip is wide enough for it
  const wx = Math.ceil(W / 2 + measure(date, { font: 'tiny' }) / 2) + 5;
  if (id === 'green' && wx + 20 <= W - 3) {
    worm(x, wx, fy + 19);
  }
  return c;
}

// *-*-*-*-*-*-*-*-*-*-*-* cards and icons *-*-*-*-*-*-*-*-*-*-*-*
// A friend whose camera is off: a little round pixel buddy with their name.
export function nameCard(w, h, name, frameId) {
  const ramp = frameOf(frameId).ramp, c = canvas(w, h), x = c.getContext('2d');
  rect(x, 0, 0, w, h, ramp[1]);
  dither(x, 0, 0, w, h, ramp[2], 1);
  const cx = Math.floor(w / 2), r = Math.max(5, Math.round(Math.min(w, h) * .2)), hy = Math.round(h * .4);
  disc(x, cx, h + Math.round(r * .8), Math.round(r * 2), 'ink0');
  disc(x, cx, h + Math.round(r * .8) + 1, Math.round(r * 2) - 1, ramp[0]);
  disc(x, cx, hy, r + 1, 'ink0');
  disc(x, cx, hy, r, ramp[3]);
  disc(x, cx - Math.round(r * .3), hy - Math.round(r * .35), Math.max(1, Math.round(r * .3)), ramp[4]);
  const ey = hy + Math.round(r * .1), ex = Math.max(2, Math.round(r * .4));
  px(x, cx - ex, ey, 'ink0', 1, 2);
  px(x, cx + ex, ey, 'ink0', 1, 2);
  px(x, cx - ex - 2, ey + 2, 'ro4', 2, 1);
  px(x, cx + ex + 1, ey + 2, 'ro4', 2, 1);
  px(x, cx - 1, ey + 2, 'ink0', 3, 1);
  const n = String(name || '').toLowerCase();
  const font = measure(n, { font: 'sign' }) <= w - 4 ? 'sign' : 'tiny';
  let s = n;
  while (s.length > 1 && measure(s, { font }) > w - 4) {
    s = s.slice(0, -1);
  }
  text(x, s, w / 2, h - (font === 'sign' ? 11 : 8), 'cr0', { font, align: 'center', shadow: 'ink0' });
  return c;
}

// The start card's picture: a boxy booth camera with a flash bulb.
export function cameraArt() {
  const c = canvas(30, 24), x = c.getContext('2d');
  rect(x, 18, 1, 7, 6, 'ink0');
  rect(x, 19, 2, 5, 4, 'go4');
  rect(x, 20, 3, 3, 2, 'cr0');
  rect(x, 20, 7, 3, 2, 'mt2');
  rect(x, 6, 3, 7, 5, 'ink0');
  rect(x, 7, 4, 5, 4, 'mt2');
  rect(x, 2, 7, 26, 15, 'ink0');
  rect(x, 3, 8, 24, 13, 'pu2');
  rect(x, 3, 8, 24, 1, 'pu3');
  rect(x, 3, 19, 24, 2, 'pu1');
  rect(x, 3, 12, 24, 2, 'ro3');
  rect(x, 3, 13, 24, 1, 'ro2');
  disc(x, 15, 14, 6, 'ink0');
  disc(x, 15, 14, 5, 'mt3');
  disc(x, 15, 14, 4, 'nt1');
  disc(x, 15, 14, 2, 'nt3');
  px(x, 13, 12, 'nt5', 2, 1);
  px(x, 13, 13, 'cr0');
  rect(x, 23, 9, 2, 2, 'ro4');
  return c;
}
// Little swatch for each frame choice.
export function frameIcon(frameId) {
  const id = frameOf(frameId).id, c = canvas(11, 11), x = c.getContext('2d');
  if (id === 'rose') {
    faceBlock(x, 3, 3, ['ro4', 'ro3', 'ro1']);
    rect(x, 0, 8, 3, 3, 'ink0');
    rect(x, 0, 9, 2, 2, 'go3');
  } else if (id === 'gold') {
    tile(x, 3, 2, 'a');
  } else if (id === 'teal') {
    x.drawImage(PAD, 3, 5);
    x.drawImage(LOTUS, 4, 3);
    px(x, 0, 2, 'te4', 2, 1);
    px(x, 8, 9, 'te4', 2, 1);
  } else {
    flower(x, 4, 2, ['ro4', 'go4']);
    tuft(x, 0, 7);
    tuft(x, 7, 7);
  }
  return c;
}

// Printer slot the finished strip slides out of: a metal lip with a dark slit.
export function slot(ctx, { x, y, w }) {
  rect(ctx, x - 2, y - 1, w + 4, 6, 'ink0');
  rect(ctx, x - 1, y, w + 2, 3, 'mt2');
  rect(ctx, x - 1, y, w + 2, 1, 'mt4');
  rect(ctx, x - 1, y + 2, w + 2, 1, 'mt1');
  px(ctx, x, y + 1, 'mt0');
  px(ctx, x + w - 1, y + 1, 'mt0');
  rect(ctx, x + 1, y + 3, w - 2, 2, 'ink0');
}

// Film-leader countdown: a see-through dark disc with a gold rim and a sweep
// that fills clockwise while the digit lasts (k = 0..1).
export function leader(ctx, cx, cy, r, k) {
  ctx.globalAlpha = .55;
  disc(ctx, cx, cy, r, 'ink0');
  ctx.globalAlpha = .35;
  ctx.fillStyle = col('go3');
  const a = k * Math.PI * 2;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) {
        continue;
      }
      let ang = Math.atan2(x, -y);
      if (ang < 0) {
        ang += Math.PI * 2;
      }
      if (ang < a) {
        ctx.fillRect(cx + x, cy + y, 1, 1);
      }
    }
  }
  ctx.globalAlpha = 1;
  ring(ctx, cx, cy, r + 1, 'ink0');
  ring(ctx, cx, cy, r, 'go3');
  ring(ctx, cx, cy, r - 1, 'go1');
  rect(ctx, cx - r + 2, cy, Math.round(r * .3), 1, 'go2');
  rect(ctx, cx + r - 1 - Math.round(r * .3), cy, Math.round(r * .3), 1, 'go2');
}
function ring(ctx, cx, cy, r, c) {
  ctx.fillStyle = col(c);
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt((r + .5) * (r + .5) - y * y)), wi = Math.floor(Math.sqrt(Math.max(0, (r - .5) * (r - .5) - y * y)));
    ctx.fillRect(cx - w, cy + y, w - wi, 1);
    ctx.fillRect(cx + wi + 1, cy + y, w - wi, 1);
  }
}
// Big text with a solid outline all around (reads on any face or wall).
export function bigText(ctx, str, x, y, c, scale) {
  const o = Math.max(1, Math.round(scale / 3));
  for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, -o], [-o, o], [o, o], [0, o * 2], [o, o * 2], [-o, o * 2]]) {
    text(ctx, str, x + dx, y + dy, 'ink0', { font: 'sign', scale, align: 'center' });
  }
  text(ctx, str, x, y, c, { font: 'sign', scale, align: 'center' });
}
