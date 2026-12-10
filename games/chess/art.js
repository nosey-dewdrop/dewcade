// chess art: an original hand-pixelled piece set (text grids, shared palette),
// the board with its warm wooden table edge, the rug it sits on, small icons
// and the effects helpers. Everything is drawn at art resolution; the adapter
// scales the canvas by whole device pixels.
import { col, sprite, canvas, rect, rng, recolor, outline } from '../common/pixel.js';

// *-*-*-*-*-*-*-*-*-*-*-* piece set *-*-*-*-*-*-*-*-*-*-*-*
// o outline, h lit edge, a body, b shade, c deep shade, r back rim, e detail, g gold
const SHAPES = {
  p: [
    '....oooo....',
    '...ohhaao...',
    '..ohhaaabo..',
    '..oaaaabro..',
    '...obbbro...',
    '..oooooooo..',
    '...ohaaro...',
    '..ohaaabro..',
    '.ohaaaaabro.',
    '.occcccccco.',
    '.oooooooooo.'
  ],
  n: [
    '.....oo.....',
    '....ohao....',
    '...ohaaooo..',
    '..ohaaaaaao.',
    '.ohayaaaabro',
    'ohaaaaaaabro',
    'oaaaoaaaabro',
    '.ooooaaaabro',
    '....ohaaabro',
    '...ohaaaabro',
    '..ohaaaaabro',
    '.ohaaaaaabo.',
    '.occcccccco.',
    '.oooooooooo.'
  ],
  b: [
    '.....oo.....',
    '....ohgo....',
    '.....oo.....',
    '....ohro....',
    '...ohaaro...',
    '..ohaaearo..',
    '..ohaeabro..',
    '..ohaaabro..',
    '...ohabro...',
    '..oooooooo..',
    '...ohaaro...',
    '.ohaaaaabro.',
    '.occcccccco.',
    '.oooooooooo.'
  ],
  r: [
    '.ooo.oo.ooo.',
    '.oho.oo.oro.',
    '.ohaoaaoaro.',
    '.ohaaaaabro.',
    '.oooooooooo.',
    '..ohaaabro..',
    '..ohaaabro..',
    '..ohaaabro..',
    '.oooooooooo.',
    '.ohaaaaabro.',
    'ohaaaaaaabro',
    'occcccccccco',
    'oooooooooooo'
  ],
  q: [
    '.o...oo...o.',
    'ogo.oggo.ogo',
    '.oo..oo..oo.',
    '.oho.oo.oro.',
    '.ohaoaaoaro.',
    '.ohaaaaabro.',
    '..ohagabro..',
    '..oooooooo..',
    '...ohaaro...',
    '...ohaaro...',
    '..ohaaabro..',
    '.ohaaaaabro.',
    'occcccccccco',
    'oooooooooooo'
  ],
  k: [
    '.....oo.....',
    '....oggo....',
    '...oggggo...',
    '....oggo....',
    '.....oo.....',
    '..oooooooo..',
    '.ohaaaaabro.',
    '.ohaagaabro.',
    '..ohaaabro..',
    '..oooooooo..',
    '...ohaaro...',
    '..ohaaabro..',
    '.ohaaaaabro.',
    'occcccccccco',
    'oooooooooooo'
  ]
};

export const SET = {
  w: { o: 'ink1', h: 'wh', a: 'cr0', b: 'cr2', c: 'wd4', r: 'cr2', e: 'wd2', y: 'ink1', g: 'go3' },
  b: { o: 'ink0', h: 'pu3', a: 'ink2', b: 'ink1', c: 'ink0', r: 'pu2', e: 'pu2', y: 'go4', g: 'go3' }
};
const cache = new Map();
// piece('w'|'b', 'p'|'n'|'b'|'r'|'q'|'k') -> canvas
export function piece(color, type) {
  const k = color + type;
  if (!cache.has(k)) cache.set(k, sprite(SHAPES[type], SET[color]));
  return cache.get(k);
}
// *-*-*-*-*-*-*-*-*-*-*-* board *-*-*-*-*-*-*-*-*-*-*-*
// Squares: cream wood for light, deep moss for dark, each with a little grain
// so the board reads as a made object and not a flat checker.
export const BOARD = {
  light: ['cr1', 'cr2', 'wd5'], dark: ['lf2', 'lf1', 'lf3']
};
export const FRAME = 7;

// The board with its frame: (8*S + 2*FRAME) square, white at the bottom when !flip.
export function board(S, flip = false) {
  const N = 8 * S + 2 * FRAME, c = canvas(N, N), x = c.getContext('2d'), r = rng(7 + S);
  // wooden table edge: dark rim, plank top with grain, a lit inner bevel
  rect(x, 0, 0, N, N, 'ink0');
  rect(x, 1, 1, N - 2, N - 2, 'wd1');
  rect(x, 1, 1, N - 2, N - 3, 'wd2');
  rect(x, 2, 2, N - 4, N - 5, 'wd3');
  for (let n = 0; n < N * 3; n++) {
    const side = n % 4, along = Math.floor(r() * (N - 6)) + 3, across = 2 + Math.floor(r() * (FRAME - 3));
    const len = 2 + Math.floor(r() * 6);
    const [gx, gy, gw, gh] = side === 0 ? [along, across, len, 1] : side === 1 ? [along, N - 1 - across, len, 1] : side === 2 ? [across, along, 1, len] : [N - 1 - across, along, 1, len];
    rect(x, gx, gy, Math.min(gw, N - 2 - gx), Math.min(gh, N - 2 - gy), r() < 0.6 ? 'wd2' : 'wd4');
  }
  rect(x, 2, 2, N - 4, 1, 'wd5');           // top lit edge
  rect(x, 2, 2, 1, N - 5, 'wd4');           // left lit edge
  // little brass pegs at the corners
  for (const [px, py] of [[2, 2], [N - 4, 2], [2, N - 5], [N - 4, N - 5]]) { rect(x, px, py, 2, 2, 'go2'); rect(x, px, py, 1, 1, 'go4'); }
  // inner groove around the playing field
  rect(x, FRAME - 1, FRAME - 1, 8 * S + 2, 8 * S + 2, 'wd0');
  for (let rr = 0; rr < 8; rr++) {
    for (let f = 0; f < 8; f++) {
      const light = (rr + f) % 2 === 1;   // a1 is dark
      const vx = flip ? 7 - f : f, vy = flip ? rr : 7 - rr;
      const sx = FRAME + vx * S, sy = FRAME + vy * S, [base, grain, glow] = light ? BOARD.light : BOARD.dark;
      rect(x, sx, sy, S, S, base);
      // grain: short horizontal strokes, slightly different per square
      for (let n = 0; n < 4; n++) {
        const gy = sy + 1 + Math.floor(r() * (S - 2)), gx = sx + Math.floor(r() * (S - 5));
        rect(x, gx, gy, 2 + Math.floor(r() * 4), 1, grain);
      }
      if (r() < 0.5) rect(x, sx + 1 + Math.floor(r() * (S - 3)), sy + 1 + Math.floor(r() * (S - 3)), 1, 1, glow);
    }
  }
  return c;
}
// Coordinates are carved into the wooden edge: files along the bottom, ranks
// along the left side, so they never sit under a piece. Own 3x5 lowercase
// glyphs, because the shared tiny font is capitals only.
const GLYPH = {
  a: ['...', '.##', '#.#', '#.#', '.##'], b: ['#..', '##.', '#.#', '#.#', '##.'], c: ['...', '.##', '#..', '#..', '.##'], d: ['..#', '.##', '#.#', '#.#', '.##'],
  e: ['...', '.#.', '###', '#..', '.##'], f: ['.##', '#..', '##.', '#..', '#..'], g: ['...', '.##', '#.#', '.##', '##.'], h: ['#..', '##.', '#.#', '#.#', '#.#'],
  1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '##.', '..#', '##.'], 6: ['.##', '#..', '##.', '#.#', '.#.'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['.#.', '#.#', '.#.', '#.#', '.#.']
};
function glyph(ctx, ch, x, y, c, shadow) {
  const g = GLYPH[ch];
  for (const [dy, color] of shadow ? [[1, shadow], [0, c]] : [[0, c]]) {
    ctx.fillStyle = col(color);
    g.forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '#') ctx.fillRect(x + i, y + j + dy, 1, 1); });
  }
}
export function coords(ctx, ox, oy, S, flip) {
  for (let i = 0; i < 8; i++) {
    const f = flip ? 7 - i : i, rk = flip ? i : 7 - i;
    glyph(ctx, 'abcdefgh'[f], ox + i * S + (S >> 1) - 1, oy + 8 * S + 1, 'cr1', 'wd0');
    glyph(ctx, String(rk + 1), ox - FRAME + 2, oy + i * S + (S >> 1) - 3, 'cr1', 'wd0');
  }
}

// Highlighted copies of the board keep the wood and moss grain: each colour of
// the squares maps to a lighter or warmer one (last move, selection, check).
const TINTS = {
  last: { cr1: 'go4', cr2: 'go3', wd5: 'go3', lf2: 'lf4', lf1: 'lf3', lf3: 'lf5' },
  sel: { cr1: 'te5', cr2: 'te4', wd5: 'te4', lf2: 'te3', lf1: 'te2', lf3: 'te4' },
  check: { cr1: 'co4', cr2: 'co3', wd5: 'co3', lf2: 'co2', lf1: 'co1', lf3: 'co3' },
  flash: { cr1: 'ro4', cr2: 'co4', wd5: 'co4', lf2: 'co3', lf1: 'co2', lf3: 'co4' },
  hint: { cr1: 'pu4', cr2: 'pu3', wd5: 'pu3', lf2: 'pu2', lf1: 'pu1', lf3: 'pu3' }
};
export function boardTints(b) {
  const out = {};
  for (const [k, map] of Object.entries(TINTS)) out[k] = recolor(b, map);
  return out;
}

// *-*-*-*-*-*-*-*-*-*-*-* ground: the tea-room rug *-*-*-*-*-*-*-*-*-*-*-*
// A rose rug with gold diamonds and a woven texture, the same rug the board
// sits on in the arcade room. Drawn to cover the whole screen box.
export function ground(w, h, seed = 3) {
  const c = canvas(w, h), x = c.getContext('2d'), r = rng(seed);
  rect(x, 0, 0, w, h, 'ro2');
  // woven texture: alternating short warp/weft strokes
  for (let y = 0; y < h; y += 2) {
    for (let i = (y >> 1) % 2 ? 0 : 2; i < w; i += 4) rect(x, i, y, 2, 1, 'ro1');
  }
  for (let n = 0; n < w * h / 30; n++) rect(x, Math.floor(r() * w), Math.floor(r() * h), 1, 1, r() < 0.5 ? 'ro3' : 'ro1');
  // diamond lattice in gold thread
  const step = 24;
  for (let cy = 12; cy < h + step; cy += step) {
    for (let cx = ((cy / step) | 0) % 2 ? 0 : 12; cx < w + step; cx += step) {
      for (let k = 0; k < 6; k++) {
        for (const [dx, dy] of [[k, -6 + k], [-k, -6 + k], [k, 6 - k], [-k, 6 - k]]) rect(x, cx + dx, cy + dy, 1, 1, 'go3');
      }
      rect(x, cx, cy, 1, 1, 'go4');
      rect(x, cx - 1, cy, 3, 1, 'ro4'); rect(x, cx, cy - 1, 1, 3, 'ro4');
      rect(x, cx, cy, 1, 1, 'go4');
    }
  }
  // fringe-like darker vignette at the very edge
  for (let i = 0; i < w; i += 2) { rect(x, i, 0, 1, 1, 'ro0'); rect(x, i + 1, h - 1, 1, 1, 'ro0'); }
  for (let j = 0; j < h; j += 2) { rect(x, 0, j, 1, 1, 'ro0'); rect(x, w - 1, j + 1, 1, 1, 'ro0'); }
  return c;
}

// *-*-*-*-*-*-*-*-*-*-*-* marks and effects *-*-*-*-*-*-*-*-*-*-*-*
// Soft legal-move dot: a round disc with a lit rim on top.
export function dot(ctx, cx, cy, r, c, lit) {
  ctx.fillStyle = col(c);
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt((r + 0.5) * (r + 0.5) - y * y));
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
  if (lit) {
    ctx.fillStyle = col(lit);
    const w = Math.floor(Math.sqrt((r + 0.5) * (r + 0.5) - (r - 1) * (r - 1)));
    ctx.fillRect(Math.round(cx - w + 1), Math.round(cy + r), w * 2 - 1, 1);
  }
}
// Capture target: four corner wedges.
export function corners(ctx, sx, sy, S, c) {
  const k = Math.max(3, Math.round(S / 4));
  ctx.fillStyle = col(c);
  for (let i = 0; i < k; i++) {
    const w = k - i;
    ctx.fillRect(sx, sy + i, w, 1); ctx.fillRect(sx + S - w, sy + i, w, 1);
    ctx.fillRect(sx, sy + S - 1 - i, w, 1); ctx.fillRect(sx + S - w, sy + S - 1 - i, w, 1);
  }
}
export function frameSq(ctx, sx, sy, S, c) {
  ctx.fillStyle = col(c);
  ctx.fillRect(sx, sy, S, 1); ctx.fillRect(sx, sy + S - 1, S, 1); ctx.fillRect(sx, sy, 1, S); ctx.fillRect(sx + S - 1, sy, 1, S);
}
export function shadow(ctx, cx, cy, rx, c = 'ink0') {
  ctx.fillStyle = col(c);
  for (let y = -1; y <= 1; y++) {
    const w = y === 0 ? rx : rx - 2;
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1);
  }
}

// *-*-*-*-*-*-*-*-*-*-*-* icons *-*-*-*-*-*-*-*-*-*-*-*
const ICON_ROWS = {
  bulb: [
    '..ooo..',
    '.occco.',
    'occhcco',
    'occccco',
    'occccco',
    '.occco.',
    '..ogo..',
    '..ogo..',
    '...o...'
  ],
  undo: [
    '...oo.....',
    '..oco.....',
    '.occooooo.',
    'occcccccco',
    '.occooooco',
    '..oco..oco',
    '...oo..oco',
    '.......oco',
    '...oooocco',
    '...occccco',
    '...oooooo.'
  ],
  pause: [
    'oooo.oooo',
    'occo.occo',
    'occo.occo',
    'occo.occo',
    'occo.occo',
    'occo.occo',
    'occo.occo',
    'occo.occo',
    'oooo.oooo'
  ]
};
// icon('undo') sprites are built on first use so the module loads without a DOM.
export function iconSprite(name) {
  const k = 'icon' + name;
  if (!cache.has(k)) cache.set(k, sprite(ICON_ROWS[name], name === 'bulb' ? { o: 'ink1', c: 'go4', h: 'cr0', g: 'mt3' } : { o: 'ink1', c: 'cr0' }));
  return cache.get(k);
}

// A soft red ring around a piece that stands attacked and undefended.
export function threatRing(color, type) {
  const k = 'ring' + color + type;
  if (!cache.has(k)) cache.set(k, outline(piece(color, type), 'co2'));
  return cache.get(k);
}

// A pixel arrow from (x0,y0) to (x1,y1): a two-pixel shaft with a dark edge
// and a solid head, rasterised by hand so it never blurs.
export function arrow(ctx, x0, y0, x1, y1, fill = 'go4', edge = 'ink0') {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  if (len < 4) return;
  const ux = dx / len, uy = dy / len, nx = -uy, ny = ux, head = 6;
  const shaftEnd = len - head;
  for (const [c, r] of [[edge, 2], [fill, 1]]) {
    ctx.fillStyle = col(c);
    for (let t = 0; t <= shaftEnd; t += 0.5) {
      const px = Math.round(x0 + ux * t), py = Math.round(y0 + uy * t);
      ctx.fillRect(px - r + 1, py - r + 1, r * 2 - (r === 1 ? 0 : 1), r * 2 - (r === 1 ? 0 : 1));
    }
    // head: a filled triangle, widest at its base
    const grow = r === 2 ? 1.2 : 0;
    for (let t = 0; t <= head + grow; t += 0.5) {
      const w = (head + grow - t) * 0.75 + (r === 2 ? 0.6 : 0);
      for (let q = -w; q <= w; q += 0.5) {
        const px = Math.round(x0 + ux * (shaftEnd - (r === 2 ? 1 : 0) + t) + nx * q), py = Math.round(y0 + uy * (shaftEnd - (r === 2 ? 1 : 0) + t) + ny * q);
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }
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

// The winner's portrait for the result card: the king on a little plinth with
// sparkles; a toppled king for the side that lost; two kings for a draw.
export function portrait(kind, color) {
  const W = 40, H = 30, c = canvas(W, H), x = c.getContext('2d');
  const plinth = (cx) => { rect(x, cx - 9, 25, 18, 3, 'wd1'); rect(x, cx - 9, 25, 18, 1, 'wd4'); rect(x, cx - 8, 28, 16, 1, 'ink0'); };
  if (kind === 'draw') {
    plinth(11); plinth(29);
    x.drawImage(piece('w', 'k'), 5, 25 - 17);
    x.drawImage(piece('b', 'k'), 23, 25 - 17);
    return c;
  }
  plinth(20);
  if (kind === 'win') {
    x.drawImage(piece(color, 'k'), 14, 25 - 17);
    for (const [sx, sy, s] of [[6, 6, 'go4'], [33, 4, 'cr0'], [31, 15, 'go3'], [8, 17, 'cr0']]) { rect(x, sx, sy, 1, 1, s); rect(x, sx - 1, sy + 1, 3, 1, s); rect(x, sx, sy + 2, 1, 1, s); }
  } else {
    // toppled: draw the king rotated a quarter turn, lying on the plinth
    const k = piece(color, 'k');
    x.save(); x.translate(20 + 8, 25 - 12); x.rotate(Math.PI / 2); x.drawImage(k, -6, 0); x.restore();
  }
  return c;
}
