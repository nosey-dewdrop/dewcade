// *-*-*-*-*-*-*-*-*-*-*-* jukebox art *-*-*-*-*-*-*-*-*-*-*-*
// The whole instrument is one pixel canvas: a wooden jukebox face with glowing bubble tubes, a
// vinyl behind an arched window, a VU ladder, brass plaque and dials on the left; a plum control
// deck with track tabs, synth knobs, the step grid and a keyboard on the right. Static wood,
// panels and captions are baked once per layout; everything that moves is drawn every frame.
import { PAL, col, canvas, rect, text, measure, sprite } from '../common/pixel.js';

export const LABELS = [
  { d: 'ro0', m: 'ro1', b: 'ro2', l: 'ro3', h: 'ro4' }, { d: 'te0', m: 'te2', b: 'te3', l: 'te4', h: 'te5' }, { d: 'pu0', m: 'pu1', b: 'pu2', l: 'pu3', h: 'pu4' },
  { d: 'go0', m: 'go1', b: 'go2', l: 'go3', h: 'go4' }, { d: 'co0', m: 'co1', b: 'co2', l: 'co3', h: 'co4' }, { d: 'lf1', m: 'lf2', b: 'lf3', l: 'lf4', h: 'lf5' }
];
export const labelFor = id => LABELS[[...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % LABELS.length];
export const TC = [
  { d: 'ro0', m: 'ro1', b: 'ro2', l: 'ro3', h: 'ro4' },
  { d: 'te0', m: 'te2', b: 'te3', l: 'te4', h: 'te5' },
  { d: 'pu0', m: 'pu1', b: 'pu2', l: 'pu3', h: 'pu4' },
  { d: 'go0', m: 'go1', b: 'go2', l: 'go3', h: 'go4' }
];
const TUBE = [['ro1', 'ro3', 'ro4'], ['co1', 'co3', 'co4'], ['go1', 'go3', 'go4'], ['lf2', 'lf4', 'lf5'], ['te2', 'te4', 'te5'], ['nt2', 'nt4', 'nt5'], ['pu1', 'pu3', 'pu4']];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = (x, y, w, h) => ({ x, y, w, h });

// *-*-*-*-*-*-*-*-*-*-*-* text: the studio's sign font plus # ( ) *-*-*-*-*-*-*-*-*-*-*-*
const EXTRA = {
  '#': ['.#.#.', '#####', '.#.#.', '#####', '.#.#.'],
  '(': ['.#', '#.', '#.', '#.', '#.', '#.', '.#'],
  ')': ['#.', '.#', '.#', '.#', '.#', '.#', '#.']
};
const KNOWN = /[a-zçşğüöı0-9!?.,:\-+'&/♥★ ]/;
export function norm(str, lang = 'en') {
  let s = String(str);
  s = lang === 'tr' ? s.replace(/İ/g, 'i').replace(/I/g, 'ı') : s.replace(/İ/g, 'i');
  s = s.toLowerCase();
  let out = '';
  for (const ch of s) {
    if (KNOWN.test(ch) || EXTRA[ch]) { out += ch; continue; }
    const base = ch.normalize('NFD').replace(/\p{M}/gu, '');
    out += KNOWN.test(base) ? base : '';
  }
  return out;
}
function runs(str) { const out = []; let cur = ''; for (const ch of str) { if (EXTRA[ch]) { if (cur) out.push(cur); out.push(ch); cur = ''; } else cur += ch; } if (cur) out.push(cur); return out; }
export function textW(str) {
  let w = 0, first = true;
  for (const r of runs(str)) { w += (first ? 0 : 1) + (EXTRA[r] ? EXTRA[r][0].length : measure(r, { font: 'sign' })); first = false; }
  return w;
}
export function say(ctx, str, x, y, c = 'cr0', { align = 'left', shadow = null } = {}) {
  const w = textW(str);
  let cx = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  for (const r of runs(str)) {
    if (EXTRA[r]) {
      const g = EXTRA[r], top = y + (r === '#' ? 2 : 0);
      for (const [color, oy] of shadow ? [[shadow, 1], [c, 0]] : [[c, 0]]) { ctx.fillStyle = col(color); g.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') ctx.fillRect(cx + i, top + j + oy, 1, 1); }); }
      cx += g[0].length + 1;
    } else { text(ctx, r, cx, y, c, { font: 'sign', shadow }); cx += measure(r, { font: 'sign' }) + 1; }
  }
  return w;
}
// Fit a string into a width, cutting letters off the end.
export function fit(str, w) { if (textW(str) <= w) return str; let s = str; while (s.length > 1 && textW(s + '.') > w) s = s.slice(0, -1); return s.trimEnd() + '.'; }

// *-*-*-*-*-*-*-*-*-*-*-* icons *-*-*-*-*-*-*-*-*-*-*-*
const ICON_ROWS = {
  play: ['#....', '##...', '###..', '####.', '###..', '##...', '#....'],
  stop: ['#####', '#####', '#####', '#####', '#####'],
  rec: ['.###.', '#####', '#####', '#####', '.###.'],
  undo: ['.#.....', '##.....', '######.', '.#....#', '......#', '..####.'],
  clear: ['..#..', '#####', '.....', '.###.', '.#.#.', '.#.#.', '.###.'],
  shelf: ['..###..', '.#...#.', '#..#..#', '#.#.#.#', '#..#..#', '.#...#.', '..###..'],
  press: ['..#..', '..#..', '#.#.#', '.###.', '..#..', '.....', '#####'],
  heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  remix: ['.####.#', '#....##', '#...###', '.......', '###...#', '##....#', '#.####.'],
  back: ['..#....', '.##....', '#######', '.##....', '..#....'],
  wave: ['###..##', '#.#..#.', '#.#..#.', '#.#..#.', '#.####.'],
  attack: ['....###', '...#...', '..#....', '.#.....', '#......'],
  release: ['###....', '...#...', '....#..', '.....#.', '......#'],
  cutoff: ['####...', '....#..', '.....#.', '.....#.', '......#'],
  volume: ['...#...', '..##.#.', '####..#', '..##.#.', '...#...'],
  fx: ['#......', '#.#....', '#.#.#..', '#.#.#.#', '#######'],
  flag: ['####.', '#.###', '####.', '#....', '#....', '#....'],
  close: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  save: ['...#...', '...#...', '.#.#.#.', '..###..', '#..#..#', '#.....#', '#######']
};
const iconCache = new Map();
export function icon(name, c) {
  const k = name + c; if (iconCache.has(k)) return iconCache.get(k);
  const s = sprite(ICON_ROWS[name], { '#': c }); iconCache.set(k, s); return s;
}
export const iconSize = name => [ICON_ROWS[name][0].length, ICON_ROWS[name].length];

// *-*-*-*-*-*-*-*-*-*-*-* layout *-*-*-*-*-*-*-*-*-*-*-*
// Every rectangle the instrument has, in art pixels, for a wide (desktop) or tall (phone) box.
export function layout(W, H) {
  return W / H >= 1.05 ? wide(W, H) : tall(W, H);
}
function wide(W, H) {
  const M = 4, G = 3, lw = clamp(Math.floor(W * 0.29), 108, 164);
  const left = R(M, M, lw, H - 2 * M), tube = R(M + lw + 2, M, 6, H - 2 * M);
  const rx = tube.x + tube.w + 2, right = R(rx, M, W - M - rx, H - 2 * M);
  const plaqueH = 22, transportH = 20, actionsH = 15;
  const dialsH = 40, archH = left.h - (plaqueH + transportH + dialsH + actionsH + 4 * G);
  const arch = R(left.x, left.y, lw, archH);
  const plaque = R(left.x, arch.y + arch.h + G, lw, plaqueH);
  const transport = R(left.x, plaque.y + plaqueH + G, lw, transportH);
  const dials = R(left.x, transport.y + transportH + G, lw, dialsH);
  const actions = R(left.x, H - M - actionsH, lw, actionsH);
  const tabs = R(right.x, right.y, right.w, 13);
  const knobs = R(right.x, tabs.y + tabs.h + G, right.w, 24);
  const keysH = clamp(Math.floor(right.h * 0.19), 26, 52);
  const keys = R(right.x, right.y + right.h - keysH, right.w, keysH);
  const gy = knobs.y + knobs.h + G, grid = R(right.x, gy, right.w, keys.y - G - gy);
  return finish({ wide: true, W, H, M, G, left, right, tube, arch, plaque, transport, dials, actions, tabs, knobs, keys, grid, tools: 'knobs' });
}
function tall(W, H) {
  const M = 3, G = 3, inner = W - 2 * M;
  const bandH = clamp(Math.floor(H * 0.2), 63, 96);
  const archW = clamp(Math.min(bandH, Math.floor(inner * 0.42)), 50, 110);
  const arch = R(M, M, archW, bandH), sx = arch.x + archW + G, side = R(sx, M, W - M - sx, bandH);
  const plaque = R(side.x, side.y, side.w, 22);
  const actions = R(side.x, side.y + side.h - 15, side.w, 15);
  const transport = R(side.x, plaque.y + 22 + G, side.w, Math.min(20, actions.y - G - (plaque.y + 22 + G)));
  const dials = R(M, M + bandH + G, inner, 40);
  const tabs = R(M, dials.y + dials.h + G, inner, 13);
  const knobs = R(M, tabs.y + tabs.h + G, inner, 24);
  const keysH = clamp(Math.floor(H * 0.13), 32, 64);
  const keys = R(M, H - M - keysH, inner, keysH);
  const gy = knobs.y + knobs.h + G, grid = R(M, gy, inner, keys.y - G - gy);
  return finish({ wide: false, W, H, M, G, left: R(M, M, inner, bandH), right: R(M, dials.y, inner, H - M - dials.y), arch, plaque, transport, dials, actions, tabs, knobs, keys, grid, tools: 'dials' });
}
function finish(L) {
  const { arch, transport, dials, knobs, tabs } = L;
  // the record and its two VU ladders inside the arch window
  const vuW = arch.w >= 130 ? 6 : 4, inset = 7;
  const r = Math.max(8, Math.min(Math.floor((arch.w - 2 * (inset + vuW + 6)) / 2), Math.floor((arch.h - 14) / 2)));
  L.vinyl = { cx: arch.x + Math.floor(arch.w / 2), cy: arch.y + arch.h - 6 - r, r };
  const vuH = Math.min(arch.h - 24, L.vinyl.r * 2 + 2), vuY = arch.y + arch.h - 6 - vuH;
  L.vu = [R(arch.x + inset, vuY, vuW, vuH), R(arch.x + arch.w - inset - vuW, vuY, vuW, vuH)];
  L.play = R(transport.x, transport.y, 20, transport.h);
  L.rec = R(transport.x + 23, transport.y, 20, transport.h);
  L.lcd = R(transport.x + 47, transport.y + 2, transport.w - 47, transport.h - 4);
  const dialIds = L.tools === 'dials' ? ['tempo', 'key', 'scale', 'steps', 'undo', 'clear'] : ['tempo', 'key', 'scale', 'steps'];
  const per = L.tools === 'dials' ? 3 : 2, dw = Math.floor(dials.w / per), dh = Math.floor(dials.h / 2);
  L.dialCells = dialIds.map((id, i) => ({ id, ...R(dials.x + (i % per) * dw, dials.y + Math.floor(i / per) * dh, i % per === per - 1 ? dials.w - (per - 1) * dw : dw, dh) }));
  const tw = Math.floor(tabs.w / 4);
  L.tabCells = [0, 1, 2, 3].map(i => R(tabs.x + i * tw, tabs.y, i === 3 ? tabs.w - 3 * tw : tw - 1, tabs.h));
  const kw = clamp(Math.floor((knobs.w - (L.tools === 'knobs' ? 110 : 0)) / 6), 17, 30);
  L.knobCells = [0, 1, 2, 3, 4, 5].map(i => R(knobs.x + i * kw, knobs.y, kw, knobs.h));
  if (L.tools === 'knobs') {
    L.undo = R(knobs.x + knobs.w - 46, knobs.y + 3, 22, 17); L.clear = R(knobs.x + knobs.w - 22, knobs.y + 3, 22, 17);
    const sx = knobs.x + 6 * kw + 4, ex = L.undo.x - 5;
    if (ex - sx >= 30) L.scope = R(sx, knobs.y + 3, Math.min(ex - sx, 140), 17);
  }
  return L;
}
// The step grid inside its box: gutter for key letters, an optional page strip, cell sizes.
export function gridGeom(L, rows, len) {
  const g = L.grid, gutter = 8, all = Math.floor((g.w - gutter) / len) >= 6;
  const cols = all ? len : 16, paged = !all;
  const top = paged ? 7 : 0;
  const cw = Math.floor((g.w - gutter) / cols);
  const ch = clamp(Math.floor((g.h - top) / rows), 4, rows <= 3 ? 48 : 18);
  const gw = cw * cols, gh = ch * rows;
  const x = g.x + gutter + Math.floor((g.w - gutter - gw) / 2), y = g.y + top + Math.floor((g.h - top - gh) / 2);
  return { x, y, cw, ch, cols, rows, paged, gutterX: g.x, strip: paged ? R(g.x + gutter, g.y, g.w - gutter, 5) : null };
}

// *-*-*-*-*-*-*-*-*-*-*-* baked background *-*-*-*-*-*-*-*-*-*-*-*
function rgb(c) { const h = col(c).replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
function fillTexture(img, W, r, pick) {
  const d = img.data;
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
    const c = pick(x, y), i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
}
function hash(x, y) { let h = Math.imul(x, 374761393) ^ Math.imul(y + 7919, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function bevel(x, r, light, dark, w = 1) { rect(x, r.x, r.y, r.w, w, light); rect(x, r.x, r.y, w, r.h, light); rect(x, r.x, r.y + r.h - w, r.w, w, dark); rect(x, r.x + r.w - w, r.y, w, r.h, dark); }
function chrome(x, r) { rect(x, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 'ink0'); rect(x, r.x - 1, r.y - 1, r.w + 2, 1, 'mt4'); rect(x, r.x - 1, r.y - 1, 1, r.h + 2, 'mt3'); rect(x, r.x - 1, r.y + r.h, r.w + 2, 1, 'mt1'); rect(x, r.x + r.w, r.y - 1, 1, r.h + 2, 'mt2'); }

export function background(L, words) {
  const { W, H } = L, c = canvas(W, H), x = c.getContext('2d');
  const img = x.createImageData(W, H);
  // walnut body: wavy vertical grain with knots of light and dark
  const wood = [rgb('wd1'), rgb('wd2'), rgb('wd3'), rgb('wd0')];
  fillTexture(img, W, R(0, 0, W, H), (px, py) => {
    const g = Math.sin((px + Math.sin(py * 0.023 + px * 0.05) * 7) * 0.45) + (hash(px, py >> 3) - 0.5) * 0.35;
    return g > 0.9 ? wood[2] : g < -0.93 ? wood[0] : (hash(px, py) < 0.012 ? wood[0] : wood[1]);
  });
  // plum control deck with a woven diagonal texture
  const deck = L.wide ? R(L.right.x - 1, L.right.y - 1, L.right.w + 2, L.right.h + 2) : R(L.right.x - 1, L.right.y - 1, L.right.w + 2, L.right.h + 2);
  const pu = [rgb('pu0'), rgb('pu1'), rgb('ink1')];
  fillTexture(img, W, deck, (px, py) => ((px + py) % 4 === 0 && (px - py) % 8 !== 0) ? pu[1] : (hash(px, py) < 0.06 ? pu[2] : pu[0]));
  // the glass the grid sits under: deep night blue, faint scanlines
  const nt = [rgb('nt0'), rgb('ink0'), rgb('nt1')];
  fillTexture(img, W, L.grid, (px, py) => py % 2 ? nt[0] : (hash(px, py) < 0.08 ? nt[2] : nt[1]));
  // the window behind the record: night sky glass
  const glass = [rgb('nt2'), rgb('nt1'), rgb('nt0'), rgb('pu0')], star = [rgb('nt5'), rgb('cr0')];
  const B = [[0, 2], [3, 1]];
  fillTexture(img, W, L.arch, (px, py) => {
    const k = (py - L.arch.y) / L.arch.h * 4, band = Math.floor(k), f = k - band, lo = glass[Math.min(3, band)], hi = glass[Math.min(3, band + 1)];
    const streak = Math.abs((px - L.arch.x) - (py - L.arch.y) * 0.45 - L.arch.w * 0.18) < 1.5 && (px + py) % 2 === 0;
    if (streak) return glass[0];
    if (hash(px, py) < 0.006) return star[hash(py, px) < 0.5 ? 0 : 1];
    return B[py & 1][px & 1] < f * 4 ? hi : lo;
  });
  x.putImageData(img, 0, 0);
  // frames
  chrome(x, deck);
  rect(x, L.grid.x - 1, L.grid.y - 1, L.grid.w + 2, 1, 'ink0'); rect(x, L.grid.x - 1, L.grid.y + L.grid.h, L.grid.w + 2, 1, 'pu1');
  archFrame(x, L);
  // brass plaque
  const p = L.plaque;
  rect(x, p.x, p.y, p.w, p.h, 'go1'); rect(x, p.x + 1, p.y + 1, p.w - 2, p.h - 2, 'go3'); rect(x, p.x + 1, p.y + 1, p.w - 2, 1, 'go4'); rect(x, p.x + 1, p.y + p.h - 2, p.w - 2, 1, 'go2');
  for (const [sx, sy] of [[p.x + 2, p.y + 2], [p.x + p.w - 3, p.y + 2], [p.x + 2, p.y + p.h - 3], [p.x + p.w - 3, p.y + p.h - 3]]) rect(x, sx, sy, 1, 1, 'go1');
  // lcd window
  const l = L.lcd;
  rect(x, l.x - 1, l.y - 1, l.w + 2, l.h + 2, 'ink0'); rect(x, l.x, l.y, l.w, l.h, 'te0');
  for (let yy = l.y + 1; yy < l.y + l.h; yy += 2) rect(x, l.x, yy, l.w, 1, 'te1');
  rect(x, l.x - 1, l.y + l.h + 1, l.w + 2, 1, 'wd3');
  // knob icons
  ['wave', 'attack', 'release', 'cutoff', 'volume', 'fx'].forEach((n, i) => { const k = L.knobCells[i], [iw] = iconSize(n); x.drawImage(icon(n, 'pu4'), k.x + Math.floor((k.w - iw) / 2), k.y + 18); });
  return c;
}
function archFrame(x, L) {
  const a = L.arch, rr = Math.floor(a.w / 2);
  // round the window top: paint wood outside the arch curve
  for (let yy = 0; yy < rr; yy++) for (let xx = 0; xx < a.w; xx++) {
    const dx = xx - rr + 0.5, dy = rr - yy - 0.5;
    if (dx * dx + dy * dy > rr * rr) rect(x, a.x + xx, a.y + yy, 1, 1, ((xx + yy) % 5 ? 'wd2' : 'wd1'));
  }
  // floor of the window: a chrome sill
  rect(x, a.x, a.y + a.h - 3, a.w, 1, 'mt4'); rect(x, a.x, a.y + a.h - 2, a.w, 1, 'mt2'); rect(x, a.x, a.y + a.h - 1, a.w, 1, 'mt1');
}

// The arch's glowing tube: pixels along the window outline, coloured every frame.
export function tubePath(L) {
  const a = L.arch, rr = Math.floor(a.w / 2), cx = a.x + rr - 0.5, cy = a.y + rr - 0.5, pts = [];
  const seen = new Set(), add = (px, py, layer, u) => { const k = px + ',' + py; if (seen.has(k)) return; seen.add(k); pts.push({ x: px, y: py, layer, u }); };
  for (let layer = 0; layer < 5; layer++) {
    const rad = rr - 0.5 - layer;
    // left side up, arc over the top, right side down
    for (let yy = a.y + a.h - 4; yy >= cy; yy--) add(a.x + layer, yy, layer, (a.y + a.h - yy));
    const arcLen = Math.PI * rad;
    for (let i = 0; i <= arcLen * 2; i++) { const t = Math.PI - (i / (arcLen * 2)) * Math.PI; add(Math.round(cx + Math.cos(t) * rad), Math.round(cy - Math.sin(t) * rad), layer, (a.y + a.h - cy) + (i / 2)); }
    for (let yy = Math.ceil(cy); yy <= a.y + a.h - 4; yy++) add(a.x + a.w - 1 - layer, yy, layer, (a.y + a.h - cy) + arcLen + (yy - cy));
  }
  return pts;
}
export function drawTubes(ctx, L, path, t, level, still) {
  const flow = still ? 0 : t * 9, glow = level > 0.55;
  for (const p of path) {
    const band = TUBE[Math.floor((p.u + flow) / 10) % TUBE.length];
    if (p.layer === 4) { if ((p.x + p.y) % 2 === 0) rect(ctx, p.x, p.y, 1, 1, glow ? band[1] : band[0]); continue; }
    const bubble = !still && p.layer === 2 && ((Math.floor(p.u - t * 26) % 19 + 19) % 19 === 0);
    rect(ctx, p.x, p.y, 1, 1, bubble ? 'cr0' : band[[0, 1, 2, 1][p.layer]]);
  }
  // inner glow on the glass: every other pixel just inside the tube
  if (L.tube) {
    const tb = L.tube;
    rect(ctx, tb.x, tb.y, tb.w, tb.h, 'ink0');
    for (let yy = tb.y + 1; yy < tb.y + tb.h - 1; yy++) {
      const u = (tb.y + tb.h - yy), band = TUBE[Math.floor((u + flow) / 12) % TUBE.length];
      rect(ctx, tb.x + 1, yy, 1, 1, band[0]); rect(ctx, tb.x + 2, yy, 1, 1, band[2]); rect(ctx, tb.x + 3, yy, 1, 1, band[glow ? 2 : 1]); rect(ctx, tb.x + 4, yy, 1, 1, band[1]);
    }
    // bubbles rising
    if (!still) for (let i = 0; i < 6; i++) {
      const by = tb.y + tb.h - 2 - ((t * (14 + i * 3) + i * 37) % (tb.h - 3)), bx = tb.x + 2 + (i % 2);
      rect(ctx, bx, Math.round(by), 2, 1, 'cr0'); rect(ctx, bx, Math.round(by) + 1, 2, 1, 'cr1');
    }
  }
}

// *-*-*-*-*-*-*-*-*-*-*-* the record *-*-*-*-*-*-*-*-*-*-*-*
let vinylCanvas = null, vinylKey = '';
export function drawVinyl(ctx, v, rot, ramp, playing) {
  const D = v.r * 2 + 1, key = D + ramp.l;
  if (!vinylCanvas || vinylKey !== key) { vinylCanvas = canvas(D, D); vinylKey = key; }
  const c = vinylCanvas, x = c.getContext('2d'), img = x.createImageData(D, D), d = img.data;
  const C = { ink0: rgb('ink0'), ink1: rgb('ink1'), ink2: rgb('ink2'), mt1: rgb('mt1'), mt2: rgb('mt2'), l: rgb(ramp.l), b: rgb(ramp.b), h: rgb(ramp.h), m: rgb(ramp.m), cr0: rgb('cr0') };
  const lab = v.r * 0.4;
  for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) {
    const dx = i - v.r, dy = j - v.r, dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > v.r + 0.3) continue;
    const ang = Math.atan2(dy, dx), spin = ((ang - rot) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    let c3;
    if (dist > v.r - 0.7) c3 = C.ink0;
    else if (dist < 1.2) c3 = C.ink0;
    else if (dist < 2.2) c3 = C.cr0;
    else if (dist < lab - 0.8) c3 = spin < Math.PI ? C.l : C.b;
    else if (dist < lab + 0.2) c3 = C.m;
    else {
      // fixed light from the upper left: a sheen across the grooves that does not turn
      const sheen = Math.abs(((ang + 2.36) % Math.PI + Math.PI) % Math.PI - Math.PI / 2) > 1.25;
      c3 = Math.floor(dist) % 3 === 0 ? C.ink2 : C.ink1;
      if (sheen && dist > lab + 2 && dist < v.r - 2) c3 = Math.floor(dist) % 2 ? C.mt1 : C.mt2;
    }
    // printed sparkle on the label that turns with the record
    if (dist > 2.5 && dist < lab - 1.5 && Math.abs(spin - 0.6) < 0.35 && Math.round(dist) === Math.round(lab * 0.65)) c3 = C.h;
    const k = (j * D + i) * 4; d[k] = c3[0]; d[k + 1] = c3[1]; d[k + 2] = c3[2]; d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  ctx.drawImage(c, v.cx - v.r, v.cy - v.r);
  // tone arm: a chrome bar from a pivot at the upper right, resting on the groove while playing
  const px = v.cx + v.r + 1, py = v.cy - v.r + 2;
  const tip = playing ? [v.cx + Math.round(v.r * 0.55), v.cy - Math.round(v.r * 0.35)] : [px + 1, v.cy + Math.round(v.r * 0.4)];
  line(ctx, px, py, tip[0], tip[1], 'mt3', 'mt1');
  rect(ctx, tip[0] - 1, tip[1] - 1, 3, 3, 'mt4'); rect(ctx, tip[0], tip[1] + 1, 1, 1, 'ink0');
  rect(ctx, px - 2, py - 2, 5, 5, 'mt1'); rect(ctx, px - 1, py - 1, 3, 3, 'mt4'); rect(ctx, px, py, 1, 1, 'mt2');
}
function line(ctx, x0, y0, x1, y1, c, shade) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) { const xx = Math.round(x0 + (x1 - x0) * i / n), yy = Math.round(y0 + (y1 - y0) * i / n); rect(ctx, xx, yy, 1, 1, c); if (shade) rect(ctx, xx, yy + 1, 1, 1, shade); }
}

// *-*-*-*-*-*-*-*-*-*-*-* meters, dials, buttons *-*-*-*-*-*-*-*-*-*-*-*
const VU_ON = ['lf4', 'lf4', 'lf4', 'lf5', 'lf5', 'go3', 'go3', 'co3', 'co2', 'ro2'], VU_OFF = ['lf1', 'lf1', 'lf1', 'lf2', 'lf2', 'go1', 'go1', 'co1', 'co0', 'ro0'];
export function drawVU(ctx, r, level, peak) {
  const n = VU_ON.length, sh = Math.max(1, Math.floor((r.h - (n - 1)) / n)), total = n * sh + (n - 1), y0 = r.y + r.h - total;
  rect(ctx, r.x - 1, y0 - 1, r.w + 2, total + 2, 'ink0');
  const lit = Math.round(level * n), pk = Math.min(n - 1, Math.round(peak * n) - 1);
  for (let i = 0; i < n; i++) rect(ctx, r.x, y0 + total - (i + 1) * sh - i, r.w, sh, i < lit || i === pk ? VU_ON[i] : VU_OFF[i]);
}
const RING = 11;
export function drawDial(ctx, cx, cy, v01, ramp, { hot = false, off = false } = {}) {
  for (let i = 0; i < RING; i++) {
    const a = (135 + i * 270 / (RING - 1)) * Math.PI / 180;
    rect(ctx, Math.round(cx + Math.cos(a) * 6), Math.round(cy + Math.sin(a) * 6), 1, 1, !off && i <= Math.round(v01 * (RING - 1)) ? ramp.h : 'ink0');
  }
  // knob cap
  for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) {
    const d2 = xx * xx + yy * yy;
    if (d2 > 18) continue;
    const c = d2 > 12 ? 'ink0' : (xx + yy < -3 ? ramp.h : xx + yy > 3 ? ramp.m : ramp.b);
    rect(ctx, cx + xx, cy + yy, 1, 1, off ? (d2 > 12 ? 'ink0' : 'mt1') : c);
  }
  const a = (135 + v01 * 270) * Math.PI / 180;
  for (let s = 0; s <= 3; s++) rect(ctx, Math.round(cx + Math.cos(a) * s), Math.round(cy + Math.sin(a) * s), 1, 1, hot ? 'cr0' : 'cr1');
  if (hot) { rect(ctx, cx - 1, cy - 8, 3, 1, ramp.h); }
}
export function drawSwitch(ctx, cx, cy, on, ramp) {
  rect(ctx, cx - 7, cy - 3, 14, 7, 'ink0'); rect(ctx, cx - 6, cy - 2, 12, 5, on ? ramp.m : 'ink1');
  const kx = on ? cx : cx - 6;
  rect(ctx, kx, cy - 3, 6, 7, 'mt1'); rect(ctx, kx, cy - 3, 6, 6, 'mt4'); rect(ctx, kx + 1, cy - 2, 4, 1, 'mt5'); rect(ctx, kx + 2, cy, 2, 1, 'mt2');
}
// Round arcade button: rim, dome, highlight, icon; pressed sinks one pixel; lit glows.
export function drawRound(ctx, r, kind, { pressed = false, lit = false, blink = false, iconName }) {
  const ramp = kind === 'rec' ? ['co0', 'co1', 'co2', 'co3', 'co4'] : ['lf0', 'lf2', 'lf3', 'lf4', 'lf5'];
  const cx = r.x + Math.floor(r.w / 2), cy = r.y + Math.floor(r.h / 2) + (pressed ? 1 : 0), rad = Math.floor(Math.min(r.w, r.h) / 2) - 1;
  if (!pressed) for (let xx = -rad + 1; xx <= rad - 1; xx++) rect(ctx, cx + xx, cy + rad, 1, 1, 'ink0');
  for (let yy = -rad; yy <= rad; yy++) for (let xx = -rad; xx <= rad; xx++) {
    const d2 = xx * xx + yy * yy; if (d2 > rad * rad + 1) continue;
    let c = d2 > (rad - 1) * (rad - 1) ? 'ink0' : lit ? ramp[4] : ramp[2];
    if (d2 <= (rad - 1) * (rad - 1)) { if (xx + yy < -rad * 0.9) c = lit ? 'cr0' : ramp[3]; else if (xx + yy > rad * 0.9) c = lit ? ramp[3] : ramp[1]; }
    rect(ctx, cx + xx, cy + yy, 1, 1, c);
  }
  if (blink) for (let yy = -rad - 1; yy <= rad + 1; yy++) for (let xx = -rad - 1; xx <= rad + 1; xx++) { const d2 = xx * xx + yy * yy; if (d2 > rad * rad + 1 && d2 <= (rad + 1) * (rad + 1) + 1 && (xx + yy) % 2 === 0) rect(ctx, cx + xx, cy + yy, 1, 1, 'co4'); }
  const [iw, ih] = iconSize(iconName);
  ctx.drawImage(icon(iconName, lit ? ramp[0] : 'cr0'), cx - Math.floor(iw / 2) + (iconName === 'play' ? 1 : 0), cy - Math.floor(ih / 2));
}
// Keycap button with icon and an optional word, like the arcade's px-btn but drawn in pixels.
export function drawKey(ctx, r, { label = '', iconName = null, pressed = false, tone = 'cream', off = false, hot = false }) {
  const T = { cream: ['ink1', 'cr0', 'cr2', 'wd0', 'cr1'], gold: ['ink1', 'go3', 'go1', 'ink1', 'go4'], rose: ['ink1', 'ro3', 'ro1', 'ink1', 'ro4'], chrome: ['ink1', 'mt4', 'mt2', 'ink1', 'mt5'], dark: ['ink0', 'ink2', 'ink1', 'cr1', 'mt1'] }[tone];
  const y = r.y + (pressed ? 1 : 0), h = r.h - 1;
  rect(ctx, r.x + 1, y, r.w - 2, h, T[0]); rect(ctx, r.x, y + 1, r.w, h - 2, T[0]);
  rect(ctx, r.x + 1, y + 1, r.w - 2, h - 2, hot ? T[4] : T[1]);
  if (!pressed) { rect(ctx, r.x + 1, y + h - 2, r.w - 2, 1, T[2]); rect(ctx, r.x + 1, r.y + r.h - 1, r.w - 2, 1, 'ink0'); }
  rect(ctx, r.x + 1, y + 1, r.w - 2, 1, T[4]);
  const ink = off ? T[2] : T[3];
  // a word that would be cut loses its icon first
  if (iconName && label && textW(label) + iconSize(iconName)[0] + 3 > r.w - 6) iconName = null;
  let w = 0; const [iw, ih] = iconName ? iconSize(iconName) : [0, 0];
  if (iconName) w += iw;
  const word = label ? fit(label, r.w - 6 - (iconName ? iw + 3 : 0)) : '';
  if (word) w += (iconName ? 3 : 0) + textW(word);
  let x = r.x + Math.floor((r.w - w) / 2);
  if (iconName) { ctx.drawImage(icon(iconName, ink), x, y + Math.floor((h - ih) / 2)); x += iw + 3; }
  if (word) say(ctx, word, x, y + Math.floor((h - 7) / 2) - 1, ink);
}

// *-*-*-*-*-*-*-*-*-*-*-* deck pieces *-*-*-*-*-*-*-*-*-*-*-*
export function drawTab(ctx, r, name, ramp, { on, led }) {
  rect(ctx, r.x, r.y, r.w, r.h, 'ink0');
  rect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 1, on ? ramp.l : ramp.d);
  rect(ctx, r.x + 1, r.y + 1, r.w - 2, 1, on ? ramp.h : ramp.m);
  rect(ctx, r.x + 3, r.y + 4, 3, 3, 'ink0'); rect(ctx, r.x + 4, r.y + 5, 1, 1, led ? 'cr0' : on ? ramp.m : ramp.b);
  if (led) { rect(ctx, r.x + 3, r.y + 5, 3, 1, ramp.h); rect(ctx, r.x + 4, r.y + 4, 1, 3, ramp.h); rect(ctx, r.x + 4, r.y + 5, 1, 1, 'cr0'); }
  say(ctx, fit(name, r.w - 11), r.x + 8, r.y + 2, on ? 'ink1' : ramp.h);
}
// A little oscilloscope: the live output, held still on a rising edge.
export function drawScope(ctx, r, data, ramp) {
  rect(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, 'ink0'); rect(ctx, r.x, r.y, r.w, r.h, 'te0');
  for (let xx = r.x + 4; xx < r.x + r.w; xx += 6) for (let yy = r.y + 2; yy < r.y + r.h; yy += 4) rect(ctx, xx, yy, 1, 1, 'te1');
  const mid = r.y + Math.floor(r.h / 2);
  rect(ctx, r.x, mid, r.w, 1, 'te1');
  if (!data) return;
  let start = 0;
  for (let i = 1; i < data.length / 2; i++) if (data[i - 1] < 0 && data[i] >= 0) { start = i; break; }
  const span = Math.min(data.length - start, 512), amp = (r.h / 2 - 1) * 1.6;
  let prev = null;
  for (let xx = 0; xx < r.w; xx++) {
    const v = data[start + Math.floor(xx / r.w * span)] || 0, yy = Math.max(r.y, Math.min(r.y + r.h - 1, Math.round(mid - v * amp)));
    const a = prev === null ? yy : prev, lo = Math.min(a, yy), hi = Math.max(a, yy);
    rect(ctx, r.x + xx, lo, 1, hi - lo + 1, ramp.h); prev = yy;
  }
}
export function drawLCD(ctx, r, str, t, still) {
  ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  const w = textW(str), y = r.y + Math.floor((r.h - 7) / 2) - 1;
  if (w <= r.w - 4) say(ctx, str, r.x + 2, y, 'lf5');
  else { const span = w + 24, off = still ? 0 : Math.floor((t * 22) % span); say(ctx, str, r.x + 2 - off, y, 'lf5'); say(ctx, str, r.x + 2 - off + span, y, 'lf5'); }
  ctx.restore();
}

// A small record for the shelf rows: grooves, a two-tone label, a hole.
export function miniDisc(ramp, r = 7) {
  const D = r * 2 + 1, c = canvas(D, D), x = c.getContext('2d');
  for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) {
    const dx = i - r, dy = j - r, d = Math.sqrt(dx * dx + dy * dy);
    if (d > r + 0.3) continue;
    const cc = d > r - 0.7 ? 'ink0' : d < 1 ? 'ink0' : d < r * 0.45 ? (dy < 0 ? ramp.l : ramp.b) : (Math.floor(d) % 2 ? 'ink2' : 'ink1');
    rect(x, i, j, 1, 1, (dx + dy < -r && d > r * 0.5 && d < r - 1) ? 'mt2' : cc);
  }
  return c;
}
