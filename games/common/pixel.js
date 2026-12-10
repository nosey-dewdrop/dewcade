// dewcade pixel kit: one shared palette, indexed sprites authored as text grids,
// two bitmap fonts and integer (device-pixel) scaling. Every game and the arcade
// world draw through this so the studio looks like one studio.

// Hue-shifted ramps: shadows lean cool/purple, highlights lean warm/yellow.
export const PAL = {
  ink0:'#17131f', ink1:'#261f33', ink2:'#3a3047',
  wd0:'#3b2328', wd1:'#5b3431', wd2:'#7e4b3b', wd3:'#a5684a', wd4:'#c98d5e', wd5:'#e3b27c', wd6:'#f4d6a3',
  cr0:'#fff6e2', cr1:'#f5e3c0', cr2:'#e2c595',
  ro0:'#4b1f33', ro1:'#7d3650', ro2:'#b35468', ro3:'#df8590', ro4:'#f6b9b8',
  lf0:'#19302b', lf1:'#264d3a', lf2:'#3d7142', lf3:'#68994d', lf4:'#9fc566', lf5:'#d6ea98',
  te0:'#132a36', te1:'#1b4352', te2:'#28677a', te3:'#4799a0', te4:'#82c9bf', te5:'#c9efe1',
  go0:'#4a2a17', go1:'#7d4f1f', go2:'#b98428', go3:'#e2b649', go4:'#f8e08a',
  nt0:'#0f1430', nt1:'#1a2550', nt2:'#2a3f7a', nt3:'#4767ad', nt4:'#7a9ddb', nt5:'#bcd5f5',
  pu0:'#2c1b45', pu1:'#4f3175', pu2:'#7a52a6', pu3:'#b083d1', pu4:'#dcb8ee',
  co0:'#5c1d24', co1:'#9b3434', co2:'#d0563e', co3:'#f08a5d', co4:'#fbbf8f',
  mt0:'#2e2c38', mt1:'#4b4858', mt2:'#737084', mt3:'#a3a0b2', mt4:'#d4d2de', mt5:'#f3f2f7',
  wh:'#ffffff'
};
export const col = c => PAL[c] || c;

const make = (w, h) => {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
};
export const canvas = make;

// sprite(['..ab..', ...], {a:'wd3', b:'#123456'}) -> canvas. '.' and ' ' are transparent.
// Rows may differ in length; the widest row sets the width.
const spriteCache = new Map();
export function sprite(rows, key, id) {
  const cacheKey = id || null;
  if (cacheKey && spriteCache.has(cacheKey)) return spriteCache.get(cacheKey);
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const c = make(w, h), x = c.getContext('2d');
  for (let j = 0; j < h; j++) {
    const row = rows[j];
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '.' || ch === ' ') continue;
      const v = key[ch];
      if (!v) continue;
      x.fillStyle = col(v); x.fillRect(i, j, 1, 1);
    }
  }
  if (cacheKey) spriteCache.set(cacheKey, c);
  return c;
}

// Recolor an existing sprite: map from source hex/palette name to target.
export function recolor(src, map) {
  const w = src.width, h = src.height, c = make(w, h), x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  const img = x.getImageData(0, 0, w, h), d = img.data;
  const pairs = Object.entries(map).map(([a, b]) => [hex(col(a)), hex(col(b))]);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    for (const [a, b] of pairs) if (d[i] === a[0] && d[i + 1] === a[1] && d[i + 2] === a[2]) { d[i] = b[0]; d[i + 1] = b[1]; d[i + 2] = b[2]; break; }
  }
  x.putImageData(img, 0, 0); return c;
}
export function hex(s) { s = col(s).replace('#', ''); return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)); }

// One-pixel silhouette outline around a sprite (used for hover highlight).
export function outline(src, color = 'cr0') {
  const w = src.width + 2, h = src.height + 2, c = make(w, h), x = c.getContext('2d');
  const sx = src.getContext ? src : null;
  const tmp = make(src.width, src.height), t = tmp.getContext('2d'); t.drawImage(src, 0, 0);
  t.globalCompositeOperation = 'source-in'; t.fillStyle = col(color); t.fillRect(0, 0, src.width, src.height);
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) x.drawImage(tmp, dx, dy);
  x.globalCompositeOperation = 'destination-out'; x.drawImage(src, 1, 1);
  void sx; return c;
}

export function draw(ctx, spr, x, y, { flip = false, alpha = 1 } = {}) {
  x = Math.round(x); y = Math.round(y);
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (flip) { ctx.save(); ctx.translate(x + spr.width, y); ctx.scale(-1, 1); ctx.drawImage(spr, 0, 0); ctx.restore(); }
  else ctx.drawImage(spr, x, y);
  if (alpha !== 1) ctx.globalAlpha = 1;
}
export function rect(ctx, x, y, w, h, c) { ctx.fillStyle = col(c); ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
// Flat pixel ellipse (contact shadows, puddles of light). No anti-aliasing.
export function ellipse(ctx, cx, cy, rx, ry, c) {
  ctx.fillStyle = col(c);
  for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + .01)))); if (w > 0) ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1); }
}
// Ordered 2x2 dither fill: pattern 0..4 (0 none, 4 solid).
export function dither(ctx, x, y, w, h, c, level = 2) {
  ctx.fillStyle = col(c); const m = [[0, 2], [3, 1]];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (m[(y + j) & 1][(x + i) & 1] < level) ctx.fillRect(x + i, y + j, 1, 1);
}

// Deterministic randomness so a room or garden looks the same on every visit.
export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---- bitmap fonts -------------------------------------------------------
// TINY: 3x5 caps + digits for scores and labels inside game canvases.
const T = {
  A:'.#.#.####.##.#', B:'##.#.###.#.###.', C:'.###..#..#...##', D:'##.#.##.##.###.', E:'####..##.#..###', F:'####..##.#..#..',
  G:'.###..#.##.#.##', H:'#.##.####.##.#', I:'###.#..#..#.###', J:'..#..#..##.#.#.', K:'#.##.###.#.##.#', L:'#..#..#..#..###',
  M:'#.#####.##.##.#', N:'##.#.##.##.##.#', O:'.#.#.##.##.#.#.', P:'##.#.###.#..#..', Q:'.#.#.##.###..##', R:'##.#.###.#.##.#',
  S:'.###...#...###.', T:'###.#..#..#..#.', U:'#.##.##.##.####', V:'#.##.##.##.#.#.', W:'#.##.#######.#', X:'#.##.#.#.#.##.#',
  Y:'#.##.#.#..#..#.', Z:'###..#.#.#..###',
  0:'####.##.##.####', 1:'.#.##..#..#.###', 2:'##...#.#.#..###', 3:'##...#.#...###.', 4:'#.##.####..#..#', 5:'####..##...###.',
  6:'.###..####.####', 7:'###..#.#..#..#.', 8:'####.#####.####', 9:'####.####..###.',
  '.':'............#.', ',':'..........#.#..', '!':'.#..#..#.....#.', '?':'##...#.#.....#.', ':':'....#.....#....',
  '-':'......###......', '+':'....#.###.#....', '/':'..#..#.#.#..#..', "'":'.#..#..........', '%':'#.#..#.#.#..#.#',
  '(':'.#.#..#..#...#.', ')':'.#...#..#..#.#.', '#':'#.####.####.#.#', '*':'#.#.#.###.#.#.#', '<':'..#.#.#...#...#', '>':'#...#...#.#.#..',
  ' ':'...............'
};
// Some rows above are 14 chars when the final column was implied; normalise.
const TINY = {}; for (const [k, v] of Object.entries(T)) { const s = v.padEnd(15, '.'); TINY[k] = [0, 1, 2, 3, 4].map(r => s.slice(r * 3, r * 3 + 3)); }
// Hand-fixed glyphs whose 15-char strings were authored row by row.
Object.assign(TINY, {
  A:['.#.','#.#','###','#.#','#.#'], H:['#.#','#.#','###','#.#','#.#'], M:['#.#','###','###','#.#','#.#'], W:['#.#','#.#','###','###','#.#']
});

// SIGN: 5-wide lowercase with ascenders/descenders, 9 rows (2 asc, 5 x-height, 2 desc).
const S = {
  a:['.....','.....','.###.','....#','.####','#...#','.####','.....','.....'],
  b:['#....','#....','####.','#...#','#...#','#...#','####.','.....','.....'],
  c:['.....','.....','.###.','#....','#....','#....','.###.','.....','.....'],
  d:['....#','....#','.####','#...#','#...#','#...#','.####','.....','.....'],
  e:['.....','.....','.###.','#...#','#####','#....','.###.','.....','.....'],
  f:['..##.','.#...','###..','.#...','.#...','.#...','.#...','.....','.....'],
  g:['.....','.....','.####','#...#','#...#','#...#','.####','....#','.###.'],
  h:['#....','#....','####.','#...#','#...#','#...#','#...#','.....','.....'],
  i:['..#..','.....','.##..','..#..','..#..','..#..','.###.','.....','.....'],
  j:['...#.','.....','..##.','...#.','...#.','...#.','...#.','#..#.','.##..'],
  k:['#....','#....','#..#.','#.#..','##...','#.#..','#..#.','.....','.....'],
  l:['.##..','..#..','..#..','..#..','..#..','..#..','.###.','.....','.....'],
  m:['.....','.....','##.#.','#.#.#','#.#.#','#.#.#','#.#.#','.....','.....'],
  n:['.....','.....','####.','#...#','#...#','#...#','#...#','.....','.....'],
  o:['.....','.....','.###.','#...#','#...#','#...#','.###.','.....','.....'],
  p:['.....','.....','####.','#...#','#...#','#...#','####.','#....','#....'],
  q:['.....','.....','.####','#...#','#...#','#...#','.####','....#','....#'],
  r:['.....','.....','#.##.','##..#','#....','#....','#....','.....','.....'],
  s:['.....','.....','.####','#....','.###.','....#','####.','.....','.....'],
  t:['.#...','.#...','###..','.#...','.#...','.#...','..##.','.....','.....'],
  u:['.....','.....','#...#','#...#','#...#','#...#','.####','.....','.....'],
  v:['.....','.....','#...#','#...#','#...#','.#.#.','..#..','.....','.....'],
  w:['.....','.....','#...#','#...#','#.#.#','#.#.#','.#.#.','.....','.....'],
  x:['.....','.....','#...#','.#.#.','..#..','.#.#.','#...#','.....','.....'],
  y:['.....','.....','#...#','#...#','#...#','#...#','.####','....#','.###.'],
  z:['.....','.....','#####','...#.','..#..','.#...','#####','.....','.....'],
  'ç':['.....','.....','.###.','#....','#....','#....','.###.','..#..','.##..'],
  'ş':['.....','.....','.####','#....','.###.','....#','####.','..#..','.##..'],
  'ğ':['.#.#.','..#..','.####','#...#','#...#','#...#','.####','....#','.###.'],
  'ü':['.....','.#.#.','.....','#...#','#...#','#...#','.####','.....','.....'],
  'ö':['.....','.#.#.','.....','.###.','#...#','#...#','.###.','.....','.....'],
  'ı':['.....','.....','.##..','..#..','..#..','..#..','.###.','.....','.....'],
  0:['.###.','#...#','#..##','#.#.#','##..#','#...#','.###.','.....','.....'],
  1:['..#..','.##..','..#..','..#..','..#..','..#..','.###.','.....','.....'],
  2:['.###.','#...#','....#','...#.','..#..','.#...','#####','.....','.....'],
  3:['####.','....#','....#','.###.','....#','....#','####.','.....','.....'],
  4:['...#.','..##.','.#.#.','#..#.','#####','...#.','...#.','.....','.....'],
  5:['#####','#....','####.','....#','....#','#...#','.###.','.....','.....'],
  6:['..##.','.#...','#....','####.','#...#','#...#','.###.','.....','.....'],
  7:['#####','....#','...#.','..#..','.#...','.#...','.#...','.....','.....'],
  8:['.###.','#...#','#...#','.###.','#...#','#...#','.###.','.....','.....'],
  9:['.###.','#...#','#...#','.####','....#','...#.','.##..','.....','.....'],
  '!':['..#..','..#..','..#..','..#..','..#..','.....','..#..','.....','.....'],
  '?':['.###.','#...#','....#','...#.','..#..','.....','..#..','.....','.....'],
  '.':['.....','.....','.....','.....','.....','.....','..#..','.....','.....'],
  ',':['.....','.....','.....','.....','.....','..#..','..#..','.#...','.....'],
  ':':['.....','.....','..#..','.....','.....','.....','..#..','.....','.....'],
  '-':['.....','.....','.....','.....','.###.','.....','.....','.....','.....'],
  '+':['.....','.....','..#..','..#..','#####','..#..','..#..','.....','.....'],
  "'":['..#..','..#..','.....','.....','.....','.....','.....','.....','.....'],
  '&':['.##..','#..#.','.##..','#.#.#','#..#.','#..#.','.##.#','.....','.....'],
  '/':['....#','...#.','...#.','..#..','.#...','.#...','#....','.....','.....'],
  '♥':['.....','.#.#.','#####','#####','.###.','..#..','.....','.....','.....'],
  '★':['..#..','..#..','#####','.###.','.#.#.','#...#','.....','.....','.....'],
  ' ':['...','...','...','...','...','...','...','...','...']
};
function trim(g) {
  let a = g[0].length, b = -1;
  g.forEach(r => { for (let i = 0; i < r.length; i++) if (r[i] === '#') { a = Math.min(a, i); b = Math.max(b, i); } });
  return b < 0 ? g : g.map(r => r.slice(a, b + 1));
}
const FONTS = {
  tiny: { h: 5, gap: 1, glyph: ch => TINY[ch.toUpperCase()] || TINY[fold(ch).toUpperCase()] || TINY['?'], trim: false },
  sign: { h: 9, gap: 1, glyph: ch => { const k = ch === 'İ' ? 'i' : ch === 'I' ? 'ı' : ch.toLowerCase(); return S[k] || S[fold(k)] || S['?']; }, trim: true }
};
function fold(ch) { return ({ 'ç':'c','ş':'s','ğ':'g','ü':'u','ö':'o','ı':'i','İ':'i','Ç':'c','Ş':'s','Ğ':'g','Ü':'u','Ö':'o' })[ch] || ch; }
const glyphCache = new Map();
function glyphOf(font, ch) {
  const k = font + ch; if (glyphCache.has(k)) return glyphCache.get(k);
  const f = FONTS[font]; let g = f.glyph(ch); if (f.trim && ch !== ' ') g = trim(g);
  glyphCache.set(k, g); return g;
}
export function measure(str, { font = 'tiny', scale = 1 } = {}) {
  const f = FONTS[font]; let w = 0;
  for (const ch of String(str)) w += (glyphOf(font, ch)[0].length + f.gap) * scale;
  return Math.max(0, w - f.gap * scale);
}
// text(ctx, 'score 12', x, y, 'cr0', {font:'tiny'|'sign', scale, align:'left'|'center'|'right', shadow:'ink0'})
export function text(ctx, str, x, y, c = 'cr0', { font = 'tiny', scale = 1, align = 'left', shadow = null } = {}) {
  const f = FONTS[font]; str = String(str);
  const w = measure(str, { font, scale });
  let cx = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x); y = Math.round(y);
  const paint = (ox, oy, color) => {
    ctx.fillStyle = col(color); let px = cx + ox;
    for (const ch of str) { const g = glyphOf(font, ch); g.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') ctx.fillRect(px + i * scale, y + oy + j * scale, scale, scale); }); px += (g[0].length + f.gap) * scale; }
  };
  if (shadow) paint(0, scale, shadow);
  paint(0, 0, c);
  return w;
}
export const fontHeight = (font = 'tiny', scale = 1) => FONTS[font].h * scale;

// ---- integer scaling ----------------------------------------------------
// Fit a low-res canvas into a box using a whole number of *device* pixels per
// art pixel, so pixels stay square and crisp on phones (dpr 2-3) and desktops.
export function fitInteger(cv, boxW, boxH, { min = 1, cover = false } = {}) {
  const dpr = window.devicePixelRatio || 1;
  const sx = boxW * dpr / cv.width, sy = boxH * dpr / cv.height;
  const s = Math.max(min, Math.floor(cover ? Math.max(sx, sy) : Math.min(sx, sy)));
  cv.style.width = (cv.width * s / dpr) + 'px'; cv.style.height = (cv.height * s / dpr) + 'px';
  cv.style.imageRendering = 'pixelated';
  return s / dpr;
}
export function crisp(ctx) { ctx.imageSmoothingEnabled = false; return ctx; }
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
