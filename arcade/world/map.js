// dewcade world maps: one wide room for landscape screens and one tall room
// for phones. Same arcade, same props, composed separately for each shape.
import { col, rng, canvas } from '../../games/common/pixel.js';
import * as A from './art.js';

const R = (ctx, x, y, w, h, k) => {
  if (w > 0 && h > 0) {
    ctx.fillStyle = col(k); ctx.fillRect(x, y, w, h);
  }
};

// *-*-*-*-*-*-*-*-*-*-*-* room shell *-*-*-*-*-*-*-*-*-*-*-*
// bleed: dark brick cutaway used outside the room and beyond the map edge
export function brickTile() {
  const c = canvas(16, 8), x = c.getContext('2d');
  R(x, 0, 0, 16, 8, 'ink0');
  R(x, 0, 3, 16, 1, 'ink1'); R(x, 0, 7, 16, 1, 'ink1'); R(x, 4, 0, 1, 3, 'ink1'); R(x, 12, 4, 1, 3, 'ink1');
  return c;
}
function paintShell(ctx, M) {
  const { W, H, capY, wallY, wainY, floorY, frontY, left, right } = M;
  const pat = ctx.createPattern(brickTile(), 'repeat');
  ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H);
  // ceiling cut above the back wall: dark rafters
  R(ctx, left, 0, right - left + 6, capY, 'ink0');
  for (let x = left + 10; x < right; x += 28) {
    R(ctx, x, 0, 3, capY, 'ink1'); R(ctx, x, 0, 1, capY, 'ink2');
  }
  R(ctx, left, capY - 3, right - left + 6, 1, 'ink1');
  // wallpaper: deep indigo with a small diamond motif and fine stripes
  R(ctx, left + 6, wallY, right - left - 6, wainY - wallY, 'nt2');
  for (let x = left + 6; x < right; x += 8) {
    R(ctx, x, wallY, 1, wainY - wallY, 'nt1');
  }
  for (let y = wallY + 4, row = 0; y < wainY - 3; y += 8, row++) {
    for (let x = left + 10 + (row % 2) * 4; x < right - 2; x += 8) {
      R(ctx, x, y, 1, 1, 'nt3'); R(ctx, x - 1, y + 1, 3, 1, 'nt3'); R(ctx, x, y + 2, 1, 1, 'nt3'); R(ctx, x, y + 1, 1, 1, 'go2');
    }
  }
  // wainscot: rail, plank panels, baseboard
  R(ctx, left + 6, wainY, right - left - 6, 1, 'wd4');
  R(ctx, left + 6, wainY + 1, right - left - 6, 2, 'wd3');
  R(ctx, left + 6, wainY + 3, right - left - 6, 1, 'wd1');
  R(ctx, left + 6, wainY + 4, right - left - 6, floorY - wainY - 6, 'wd2');
  for (let x = left + 9; x < right; x += 6) {
    R(ctx, x, wainY + 4, 1, floorY - wainY - 6, 'wd1'); R(ctx, x + 1, wainY + 4, 1, floorY - wainY - 6, 'wd3');
  }
  R(ctx, left + 6, floorY - 2, right - left - 6, 1, 'wd1');
  R(ctx, left + 6, floorY - 1, right - left - 6, 1, 'ink1');
  // floor planks: long boards, quiet seams, a little grain and wear
  const rnd = rng(M.seed || 3);
  for (let y = floorY, row = 0; y < frontY; y += 7, row++) {
    R(ctx, left + 6, y, right - left - 6, 7, 'wd3');
    R(ctx, left + 6, y + 6, right - left - 6, 1, 'wd2');
    let x = left + 6 - Math.floor(rnd() * 70);
    while (x < right) {
      const len = 48 + Math.floor(rnd() * 56);
      if (x > left + 6) {
        R(ctx, x, y, 1, 6, 'wd2');
      }
      const tone = rnd(), x0 = Math.max(x + 1, left + 6), x1 = Math.min(x + len, right);
      if (tone < 0.18) {
        R(ctx, x0, y, x1 - x0, 6, 'wd4'); R(ctx, x0, y + 5, x1 - x0, 1, 'wd3');
      } else if (tone > 0.9) {
        R(ctx, x0, y + 1, x1 - x0, 5, 'wd2'); R(ctx, x0, y, x1 - x0, 1, 'wd3');
      }
      for (let g = 0; g < 2; g++) {
        if (rnd() < 0.6) {
          const gx = x + 4 + Math.floor(rnd() * (len - 16));
          R(ctx, gx, y + 1 + Math.floor(rnd() * 4), 3 + Math.floor(rnd() * 9), 1, tone < 0.18 ? 'wd3' : 'wd2');
        }
      }
      if (rnd() < 0.1) {
        const kx = x + 8 + Math.floor(rnd() * (len - 16));
        R(ctx, kx, y + 2, 2, 2, 'wd2'); R(ctx, kx, y + 2, 1, 1, 'wd1');
      }
      x += len;
    }
  }
  // wall caps: back (top trim), sides, front
  R(ctx, left, capY, right - left + 6, 6, 'wd1');
  R(ctx, left, capY, right - left + 6, 1, 'wd3');
  R(ctx, left, capY + 1, right - left + 6, 1, 'wd2');
  R(ctx, left, capY + 5, right - left + 6, 1, 'wd0');
  for (const sx of [left, right]) {
    R(ctx, sx, capY, 6, frontY + 8 - capY, 'wd1');
    R(ctx, sx + (sx === left ? 0 : 5), capY, 1, frontY + 8 - capY, sx === left ? 'wd3' : 'wd0');
    R(ctx, sx + 1, capY, 1, frontY + 8 - capY, 'wd2');
  }
  R(ctx, left, frontY, right - left + 6, 8, 'wd1');
  R(ctx, left, frontY, right - left + 6, 1, 'wd3');
  R(ctx, left, frontY + 1, right - left + 6, 1, 'wd2');
  R(ctx, left, frontY + 7, right - left + 6, 1, 'ink0');
}

// *-*-*-*-*-*-*-*-*-*-*-* ceiling *-*-*-*-*-*-*-*-*-*-*-*
// The band above the back wall, from PAD pixels above the map down to the
// wall's top trim: roof boards, rafters, a beam the lamps hang from, a pipe.
export const PAD = 48;
function paintCeiling(M) {
  const { W, capY, left, right } = M, H = PAD + capY, c = canvas(W, H), ctx = c.getContext('2d');
  const y0 = PAD; // world y 0 is at canvas row PAD
  R(ctx, 0, 0, W, H, 'ink0');
  for (let y = 0; y < H; y += 6) {
    R(ctx, 0, y + 5, W, 1, 'ink1');
    for (let x = ((y * 37) % 50); x < W; x += 50 + ((y * 13) % 30)) {
      R(ctx, x, y, 1, 5, 'ink1');
    }
  }
  // roof boards get a lit edge so the band has texture, not just black
  for (let y = 0; y < H; y += 6) {
    R(ctx, 0, y, W, 1, 'ink2');
  }
  // rafters running back toward the wall
  M.rafters = [];
  for (let x = left + 8; x < right; x += 60) {
    R(ctx, x - 1, 0, 9, H, 'ink0');
    R(ctx, x, 0, 7, H, 'wd1'); R(ctx, x, 0, 1, H, 'wd2'); R(ctx, x + 5, 0, 2, H, 'wd0');
    for (let y = 4; y < H; y += 11) {
      R(ctx, x + 2, y, 2, 1, 'wd0');
    }
    M.rafters.push(x);
  }
  // copper pipe with brackets and a valve
  const py = y0 + capY - 12;
  R(ctx, 0, py, W, 1, 'co1'); R(ctx, 0, py + 1, W, 1, 'wd0'); R(ctx, 0, py - 1, W, 1, 'ink0');
  for (const x of M.rafters) {
    R(ctx, x + 1, py - 1, 4, 3, 'mt1'); R(ctx, x + 1, py - 1, 4, 1, 'mt2');
  }
  for (let x = 30; x < W; x += 47) {
    R(ctx, x, py, 2, 1, 'co2');
  }
  const vx = M.rafters[1] + 24;
  R(ctx, vx - 2, py - 3, 5, 1, 'ro2'); R(ctx, vx, py - 4, 1, 3, 'ro2'); R(ctx, vx - 1, py - 2, 3, 1, 'ro1');
  // the beam the lamps hang from, sitting on the wall's top trim
  const by = y0 + capY - 7;
  R(ctx, 0, by, W, 7, 'wd1'); R(ctx, 0, by, W, 1, 'wd2'); R(ctx, 0, by + 5, W, 1, 'wd0'); R(ctx, 0, by + 6, W, 1, 'ink0');
  for (let x = 12; x < W; x += 30) {
    R(ctx, x, by + 2, 1, 1, 'mt2'); R(ctx, x, by + 3, 1, 1, 'ink1');
  }
  for (const x of M.rafters) {
    R(ctx, x, by - 1, 7, 1, 'ink0');
    // knee braces from each rafter down onto the beam
    for (let i = 0; i < 5; i++) {
      R(ctx, x - 1 - i, by - 6 + i, 2, 1, 'wd1'); R(ctx, x + 7 + i, by - 6 + i, 2, 1, 'wd0');
    }
  }
  // a few things kept up on the beam, away from the sign corner
  const on = (x, rows, key) => {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (key[row[i]]) {
          R(ctx, x + i, by - rows.length + j, 1, 1, key[row[i]]);
        }
      }
    });
  };
  on(left + 30, ['.l.l.', 'lLlql', '.kkk.', '.ccc.'], { l: 'lf3', L: 'lf4', q: 'lf2', k: 'co1', c: 'co2' });
  on(left + 92, ['rrttgg', 'rRttgG', 'rrttgg'], { r: 'ro2', R: 'ro3', t: 'te2', g: 'go2', G: 'go3' });
  on(left + 150, ['.mmmmmm.', 'mkmmmmkm', 'mkmccmkm', 'mmmmmmmm'], { m: 'mt2', k: 'ink1', c: 'co3' });
  on(left + 206, ['.ww.', 'wWww', 'wwww'], { w: 'cr2', W: 'cr1' });
  return c;
}

// woven rug: bordered bands, a diamond lattice and fringe on the short ends
function rug(ctx, x, y, w, h, [a, b, c, d, e]) {
  R(ctx, x, y, w, h, b);
  R(ctx, x + 2, y + 2, w - 4, h - 4, a);
  R(ctx, x + 4, y + 4, w - 8, h - 8, c);
  R(ctx, x + 5, y + 5, w - 10, h - 10, b);
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
  for (let j = 0; j < h - 14; j++) {
    for (let i = 0; i < w - 14; i++) {
      const u = (i + 8) % 16, v = (j + 8) % 16, dd = Math.abs(u - 8) + Math.abs(v - 8);
      const md = Math.abs(i + 7 - cx) + Math.abs(j + 7 - cy) * 1.6;
      if (md < 18) {
        if (md > 15) {
          R(ctx, x + 7 + i, y + 7 + j, 1, 1, d);
        } else if (md < 6) {
          R(ctx, x + 7 + i, y + 7 + j, 1, 1, md < 3 ? e : d);
        } else if (md < 9 && (i + j) % 2) {
          R(ctx, x + 7 + i, y + 7 + j, 1, 1, c);
        }
        continue;
      }
      if (dd === 3) {
        R(ctx, x + 7 + i, y + 7 + j, 1, 1, d);
      } else if (dd === 0) {
        R(ctx, x + 7 + i, y + 7 + j, 1, 1, e);
      }
    }
  }
  for (let i = x + 1; i < x + w - 1; i += 2) {
    R(ctx, i, y - 2, 1, 2, 'cr2'); R(ctx, i, y + h, 1, 2, 'cr2');
  }
  R(ctx, x, y + h, w, 1, 'ink1');
}
function mat(ctx, x, y, w, h) {
  R(ctx, x, y, w, h, 'wd1'); R(ctx, x + 1, y + 1, w - 2, h - 2, 'ro1');
  for (let i = x + 2; i < x + w - 2; i += 2) {
    R(ctx, i, y + 2, 1, h - 4, (i >> 1) % 3 ? 'ro2' : 'wd2');
  }
  R(ctx, x + 1, y + 1, w - 2, 1, 'ro2');
  R(ctx, x, y + h, w, 1, 'ink1');
}
function yarn(ctx, x, y) {
  R(ctx, x + 1, y, 3, 1, 'ro3'); R(ctx, x, y + 1, 5, 2, 'ro2'); R(ctx, x + 1, y + 3, 3, 1, 'ro1'); R(ctx, x + 1, y + 1, 2, 1, 'ro4');
  R(ctx, x + 5, y + 3, 3, 1, 'ro3'); R(ctx, x + 8, y + 2, 2, 1, 'ro3');
}
function token(ctx, x, y) {
  R(ctx, x, y, 3, 2, 'go3'); R(ctx, x, y, 1, 1, 'go4'); R(ctx, x + 1, y + 2, 2, 1, 'go1');
}
function puddle(ctx, x, y) {
  R(ctx, x - 5, y, 11, 1, 'nt3'); R(ctx, x - 6, y + 1, 13, 1, 'nt2'); R(ctx, x - 3, y + 2, 8, 1, 'nt3'); R(ctx, x - 2, y, 3, 1, 'nt4');
}

// *-*-*-*-*-*-*-*-*-*-*-* prop factory *-*-*-*-*-*-*-*-*-*-*-*
// A prop is a sprite (or frames) placed at x,y with a footprint that blocks
// walking; `base` is the y used for depth sorting.
function prop(id, spr, x, y, o = {}) {
  const frames = Array.isArray(spr) ? spr : [spr], w = frames[0].width, h = frames[0].height;
  const p = { id, frames, x, y, w, h, base: y + h, fps: 0, ...o };
  if (o.foot === undefined) {
    p.foot = { x: x + 1, y: y + h - 8, w: w - 2, h: 8 };
  }
  return p;
}

// *-*-*-*-*-*-*-*-*-*-*-* layouts *-*-*-*-*-*-*-*-*-*-*-*
export function buildLayout(kind, tod) {
  const M = kind === 'tall' ? tall() : wide();
  M.kind = kind;
  M.tod = tod;
  // paint the static shell + floor decor + wall decor
  const bg = canvas(M.W, M.H), ctx = bg.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  paintShell(ctx, M);
  for (const d of M.floorDecor) {
    d(ctx);
  }
  for (const d of M.wallDecor) {
    ctx.drawImage(d.spr, d.x, d.y);
  }
  M.bg = bg;
  M.ceil = paintCeiling(M);
  M.lightSpec = lights(M, tod);
  return M;
}

function pianoDef() {
  return { frames: [A.piano()], fps: 0, piano: true, screen: { x: 13, y: 8, w: 14, h: 8 }, bg: 'cr0' };
}
function sudokuDef() {
  return { frames: [A.sudokuDesk()], fps: 0, sudoku: { x: 18, y: 13 }, screen: { x: 14, y: 4, w: 13, h: 13 }, bg: 'cr1' };
}
function jukeDef() {
  const j = A.jukebox();
  return { frames: j.frames, fps: j.fps, jukebox: true, screen: { x: 7, y: 3, w: 14, h: 11 }, bg: 'go2' };
}
function chessDef() {
  return { frames: [A.lowTable()], fps: 0, chess: { x: 14, y: 3 }, screen: { x: 13, y: 2, w: 10, h: 10 }, bg: 'wd1' };
}

function machine(id, def, x, base, use) {
  const h = def.frames[0].height;
  return { id, kind: 'machine', game: id, def, frames: def.frames, fps: def.fps, seq: def.seq, x, y: base - h, w: def.frames[0].width, h, base, use, foot: null };
}

function wide() {
  const M = { W: 480, H: 272, capY: 20, wallY: 26, wainY: 60, floorY: 78, frontY: 252, left: 16, right: 458, seed: 7 };
  M.core = { x: 80, y: 17, w: 320, h: 190 };
  M.focusX = 240;
  M.top = 12;
  const win = A.windowFrame(48);
  const wallDecor = [
    { id: 'window', spr: win.c, x: 86, y: 27 },
    { id: 'records', spr: A.scoreboard(), x: 178, y: 32 },
    { id: 'door', spr: A.door(), x: 220, y: 35 },
    { id: 'invite', spr: A.phone(), x: 256, y: 44 },
    { id: 'poster1', spr: A.posterMoon(), x: 68, y: 36 },
    { id: 'poster2', spr: A.posterBoop(), x: 434, y: 36 },
    { id: 'clock', spr: A.clock(), x: 284, y: 33 }
  ];
  M.wallDecor = wallDecor;
  M.panes = win.panes.map(([x, y, w, h]) => ({ x: 86 + x, y: 27 + y, w, h })).concat([{ x: 227, y: 42, w: 18, h: 17 }]);
  M.neon = { x: 213, y: 25 };
  M.openSign = { x: 227, y: 44 };
  M.clock = { cx: 290, cy: 39 };
  M.floorDecor = [
    ctx => rug(ctx, 160, 110, 116, 62, ['ro1', 'ro2', 'ro3', 'go3', 'cr1']),
    ctx => mat(ctx, 220, 81, 32, 9),
    ctx => puddle(ctx, 257, 101), ctx => puddle(ctx, 205, 100),
    ctx => rug(ctx, 118, 196, 176, 40, ['te1', 'te2', 'te3', 'cr2', 'go3']),
    ctx => yarn(ctx, 270, 214),
    ctx => token(ctx, 178, 104), ctx => token(ctx, 183, 107), ctx => token(ctx, 352, 176), ctx => token(ctx, 150, 184), ctx => token(ctx, 284, 112)
  ];
  const m = {
    bitbybit: machine('bitbybit', A.bitbybit(), 140, 98, { x: 156, y: 108, face: 'up' }),
    wiggle: machine('wiggle', A.wiggle(), 310, 98, { x: 326, y: 108, face: 'up' }),
    ucuca: machine('ucuca', A.ucuca(), 96, 170, { x: 121, y: 180, face: 'up' }),
    boop: machine('boop', A.boop(), 292, 170, { x: 318, y: 180, face: 'up' }),
    booth: machine('booth', A.booth(), 348, 98, { x: 371, y: 108, face: 'up' }),
    chess: machine('chess', chessDef(), 200, 144, { x: 176, y: 146, face: 'right' }),
    hamsi: machine('hamsi', A.fishbowl(), 64, 142, { x: 76, y: 152, face: 'up' }),
    jukebox: machine('jukebox', jukeDef(), 276, 98, { x: 290, y: 108, face: 'up' }),
    sudoku: machine('sudoku', sudokuDef(), 384, 158, { x: 366, y: 160, face: 'right' }),
    piano: machine('piano', pianoDef(), 72, 234, { x: 92, y: 246, face: 'up' })
  };
  m.piano.foot = { x: 72, y: 222, w: 40, h: 12 };
  m.jukebox.foot = { x: 276, y: 86, w: 28, h: 12 };
  m.sudoku.foot = { x: 386, y: 146, w: 34, h: 12 };
  m.sudoku.sit = { x: 375, y: 142, face: 'right', base: 159 };
  m.sudoku.seat2 = { x: 429, y: 142, face: 'left', base: 159 };
  m.hamsi.foot = { x: 65, y: 132, w: 22, h: 10 };
  m.booth.foot = { x: 348, y: 86, w: 46, h: 12 };
  m.chess.foot = { x: 203, y: 132, w: 30, h: 12 };
  m.chess.sit = { x: 189, y: 142, face: 'right' };
  m.ucuca.foot = { x: 96, y: 150, w: 50, h: 20 };
  m.boop.foot = { x: 293, y: 152, w: 50, h: 18 };
  m.bitbybit.foot = { x: 140, y: 86, w: 33, h: 12 };
  m.wiggle.foot = { x: 310, y: 86, w: 33, h: 12 };
  M.machines = m;
  const plantA = [A.monstera(0), A.monstera(1)], plantB = [A.snakePlant(0), A.snakePlant(1)];
  M.props = [
    m.bitbybit, m.wiggle, m.ucuca, m.boop, m.booth, m.chess, m.hamsi, m.jukebox, m.sudoku, m.piano,
    prop('sstoolL', A.stool('go'), 368, 141, { foot: { x: 369, y: 150, w: 12, h: 8 } }),
    prop('sstoolR', A.stool('go'), 422, 141, { foot: { x: 423, y: 150, w: 12, h: 8 } }),
    prop('bookcase', A.bookcase(), 26, 34, { foot: { x: 26, y: 84, w: 36, h: 12 } }),
    prop('plant1', plantA, 62, 70, { fps: 0.8, foot: { x: 68, y: 98, w: 14, h: 6 } }),
    prop('plant2', plantA, 430, 70, { fps: 0.7, phase: 1, foot: { x: 436, y: 98, w: 14, h: 6 } }),
    prop('vending', [A.vending(0), A.vending(1)], 398, 42, { fps: 0.25, glow: true, foot: { x: 398, y: 86, w: 30, h: 12 } }),
    prop('umbrella', A.umbrellaStand(), 251, 74, { foot: { x: 252, y: 94, w: 10, h: 6 } }),
    prop('coats', A.coatRack(), 198, 57, { foot: { x: 201, y: 93, w: 12, h: 6 } }),
    prop('bench', A.bench(), 91, 84, { foot: { x: 91, y: 92, w: 38, h: 10 } }),
    prop('cushionL', A.floorCushion('go'), 181, 134, { foot: { x: 182, y: 136, w: 14, h: 7 } }),
    prop('cushionR', A.floorCushion('te'), 238, 135, { foot: { x: 239, y: 137, w: 14, h: 7 } }),
    prop('chair', A.chair(), 76, 157, { foot: { x: 77, y: 168, w: 14, h: 8 } }),
    prop('stoolL', A.stool('co'), 276, 146, { foot: { x: 277, y: 154, w: 12, h: 8 } }),
    prop('stoolR', A.stool('co'), 346, 146, { foot: { x: 347, y: 154, w: 12, h: 8 } }),
    prop('sofa', A.sofaBack(), 168, 206, { foot: { x: 168, y: 218, w: 56, h: 18 } }),
    prop('coffee', A.coffeeTable(), 176, 184, { foot: { x: 176, y: 192, w: 40, h: 10 } }),
    prop('lamp', A.floorLamp(), 226, 190, { glow: true, foot: { x: 228, y: 228, w: 10, h: 8 } }),
    prop('catbed', A.catBed(), 244, 202, { foot: { x: 246, y: 204, w: 20, h: 8 }, base: 210 }),
    prop('beanbag', A.beanbag(), 132, 208, { foot: { x: 134, y: 214, w: 20, h: 12 } }),
    prop('sidetable', A.sideTable(), 362, 208, { foot: { x: 364, y: 222, w: 12, h: 8 } }),
    prop('beanbag2', A.beanbag(), 380, 210, { foot: { x: 382, y: 216, w: 20, h: 12 } }),
    prop('plant3', plantB, 300, 208, { fps: 0.6, foot: { x: 302, y: 226, w: 10, h: 8 } }),
    prop('plant4', plantA, 40, 200, { fps: 0.9, foot: { x: 46, y: 228, w: 14, h: 6 } }),
    prop('plant5', plantB, 438, 210, { fps: 0.5, phase: 1, foot: { x: 440, y: 228, w: 10, h: 8 } })
  ];
  M.cat = { x: 245, y: 197, base: 211 };
  M.steam = { x: 209, y: 182 };
  M.steam2 = { x: 369, y: 206 };
  M.steam3 = { x: 417, y: 136 };
  M.actions = [
    { id: 'records', action: 'records', ...wallDecor[1], use: { x: 196, y: 102, face: 'up' } },
    { id: 'invite', action: 'invite', ...wallDecor[3], use: { x: 262, y: 104, face: 'up' } }
  ];
  M.stringLights = [[24, 84], [84, 132], [134, 178], [178, 212], [260, 306], [306, 350], [350, 398], [398, 456]];
  M.hangers = [{ k: 'plant', x: 40 }, { k: 'lamp', x: 72 }, { k: 'plant', x: 120 }, { k: 'lamp', x: 166 }, { k: 'plant', x: 268 }, { k: 'lamp', x: 300 }, { k: 'plant', x: 412 }, { k: 'lamp', x: 446 }];
  M.scores = { x: 178, y: 32 };
  // the photo stands as a tiny frame among the books on the bookcase's second shelf
  M.egg = { x: 48, y: 55, on: 'bookcase' };
  M.start = { x: 236, y: 104, dir: 'down' };
  M.lightsAt = {
    ambient: [{ x: 222, y: 136, rx: 74, ry: 30 }],
    lamps: [{ x: 132, y: 152, rx: 38, ry: 18, inner: 0.45 }, { x: 233, y: 214, rx: 56, ry: 24, inner: 0.42 }, { x: 398, y: 156, rx: 40, ry: 18, inner: 0.45 }],
    glows: [
      { x: 156, y: 104, rx: 24, ry: 9 }, { x: 326, y: 104, rx: 24, ry: 9 }, { x: 290, y: 102, rx: 20, ry: 8 }, { x: 318, y: 162, rx: 40, ry: 16 },
      { x: 414, y: 102, rx: 26, ry: 10 }, { x: 290, y: 66, rx: 22, ry: 24 }, { x: 414, y: 66, rx: 24, ry: 30 }, { x: 236, y: 31, rx: 36, ry: 11 },
      { x: 156, y: 62, rx: 24, ry: 26 }, { x: 326, y: 62, rx: 24, ry: 26 }, { x: 371, y: 104, rx: 26, ry: 9 }, { x: 371, y: 60, rx: 26, ry: 30 }
    ],
    windows: [{ x: 95, y: 79, w: 30, h: 34, skew: 0.55, gaps: [[14, 3]] }, { x: 228, y: 79, w: 16, h: 14, skew: 0.55 }],
    vignette: { x: 240, y: 150, rx: 226, ry: 136 }
  };
  return M;
}

function tall() {
  const M = { W: 220, H: 480, capY: 20, wallY: 26, wainY: 60, floorY: 78, frontY: 464, left: 4, right: 210, seed: 11 };
  M.core = { x: 12, y: 17, w: 194, h: 392 };
  M.focusX = 110;
  M.top = 12;
  const win = A.windowFrame(32);
  const wallDecor = [
    { id: 'window', spr: win.c, x: 48, y: 27 },
    { id: 'door', spr: A.door(), x: 88, y: 35 },
    { id: 'invite', spr: A.phone(), x: 123, y: 44 },
    { id: 'clock', spr: A.clock(), x: 143, y: 31 },
    { id: 'poster2', spr: A.posterBoop(), x: 158, y: 37 }
  ];
  M.wallDecor = wallDecor;
  M.panes = win.panes.map(([x, y, w, h]) => ({ x: 48 + x, y: 27 + y, w, h })).concat([{ x: 95, y: 42, w: 18, h: 17 }]);
  M.neon = { x: 81, y: 25 };
  M.openSign = { x: 95, y: 44 };
  M.clock = { cx: 149, cy: 37 };
  M.floorDecor = [
    ctx => rug(ctx, 40, 176, 136, 62, ['ro1', 'ro2', 'ro3', 'go3', 'cr1']),
    ctx => mat(ctx, 88, 81, 32, 9),
    ctx => puddle(ctx, 81, 99),
    ctx => rug(ctx, 28, 338, 160, 62, ['te1', 'te2', 'te3', 'cr2', 'go3']),
    ctx => yarn(ctx, 88, 232),
    ctx => token(ctx, 52, 106), ctx => token(ctx, 57, 109), ctx => token(ctx, 178, 258), ctx => token(ctx, 92, 176), ctx => puddle(ctx, 149, 100)
  ];
  const m = {
    bitbybit: machine('bitbybit', A.bitbybit(), 15, 98, { x: 31, y: 108, face: 'up' }),
    wiggle: machine('wiggle', A.wiggle(), 172, 98, { x: 188, y: 108, face: 'up' }),
    ucuca: machine('ucuca', A.ucuca(), 14, 170, { x: 39, y: 180, face: 'up' }),
    boop: machine('boop', A.boop(), 136, 224, { x: 162, y: 234, face: 'up' }),
    booth: machine('booth', A.booth(), 162, 176, { x: 185, y: 186, face: 'up' }),
    chess: machine('chess', chessDef(), 114, 264, { x: 94, y: 266, face: 'right' }),
    hamsi: machine('hamsi', A.fishbowl(), 118, 150, { x: 130, y: 160, face: 'up' }),
    jukebox: machine('jukebox', jukeDef(), 178, 308, { x: 192, y: 318, face: 'up' }),
    sudoku: machine('sudoku', sudokuDef(), 104, 344, { x: 86, y: 346, face: 'right' }),
    piano: machine('piano', pianoDef(), 22, 448, { x: 42, y: 460, face: 'up' })
  };
  m.piano.foot = { x: 22, y: 436, w: 40, h: 12 };
  m.jukebox.foot = { x: 178, y: 296, w: 28, h: 12 };
  m.sudoku.foot = { x: 106, y: 332, w: 34, h: 12 };
  m.sudoku.sit = { x: 95, y: 328, face: 'right', base: 345 };
  m.sudoku.seat2 = { x: 149, y: 328, face: 'left', base: 345 };
  m.hamsi.foot = { x: 119, y: 140, w: 22, h: 10 };
  m.booth.foot = { x: 162, y: 164, w: 46, h: 12 };
  m.chess.foot = { x: 117, y: 252, w: 30, h: 12 };
  m.chess.sit = { x: 103, y: 262, face: 'right' };
  m.ucuca.foot = { x: 14, y: 150, w: 50, h: 20 };
  m.boop.foot = { x: 137, y: 206, w: 50, h: 18 };
  m.bitbybit.foot = { x: 15, y: 86, w: 33, h: 12 };
  m.wiggle.foot = { x: 172, y: 86, w: 33, h: 12 };
  M.machines = m;
  const plantA = [A.monstera(0), A.monstera(1)], plantB = [A.snakePlant(0), A.snakePlant(1)];
  M.props = [
    m.bitbybit, m.wiggle, m.ucuca, m.boop, m.booth, m.chess, m.hamsi, m.jukebox, m.sudoku, m.piano,
    prop('sstoolL', A.stool('go'), 88, 327, { foot: { x: 89, y: 336, w: 12, h: 8 } }),
    prop('sstoolR', A.stool('go'), 142, 327, { foot: { x: 143, y: 336, w: 12, h: 8 } }),
    prop('records', A.easel(), 128, 262, { kind: 'action', action: 'records', use: { x: 148, y: 318, face: 'up' }, foot: { x: 130, y: 298, w: 36, h: 10 } }),
    prop('counter', A.counter(), 13, 268, { foot: { x: 13, y: 278, w: 76, h: 30 } }),
    prop('barstool1', A.stool('go'), 23, 300, { foot: { x: 21, y: 308, w: 12, h: 8 } }),
    prop('barstool2', A.stool('go'), 53, 300, { foot: { x: 51, y: 308, w: 12, h: 8 } }),
    prop('vending', [A.vending(0), A.vending(1)], 178, 346, { fps: 0.25, glow: true, foot: { x: 178, y: 390, w: 30, h: 12 } }),
    prop('umbrella', A.umbrellaStand(), 74, 72, { foot: { x: 75, y: 92, w: 10, h: 6 } }),
    prop('coats', A.coatRack(), 142, 57, { foot: { x: 145, y: 93, w: 12, h: 6 } }),
    prop('cushionL', A.floorCushion('go'), 95, 254, { foot: { x: 96, y: 256, w: 14, h: 7 } }),
    prop('cushionR', A.floorCushion('ro'), 152, 255, { foot: { x: 153, y: 257, w: 14, h: 7 } }),
    prop('chair', A.chair(), 66, 157, { foot: { x: 67, y: 168, w: 14, h: 8 } }),
    prop('stoolL', A.stool('co'), 120, 200, { foot: { x: 121, y: 208, w: 12, h: 8 } }),
    prop('stoolR', A.stool('co'), 190, 200, { foot: { x: 191, y: 208, w: 12, h: 8 } }),
    prop('catbed', A.catBed(), 62, 222, { foot: { x: 64, y: 224, w: 20, h: 8 }, base: 230 }),
    prop('sofa', A.sofaBack(), 60, 380, { foot: { x: 60, y: 392, w: 56, h: 18 } }),
    prop('coffee', A.coffeeTable(), 68, 356, { foot: { x: 68, y: 364, w: 40, h: 10 } }),
    prop('lamp', A.floorLamp(), 120, 362, { glow: true, foot: { x: 122, y: 400, w: 10, h: 8 } }),
    prop('beanbag', A.beanbag(), 26, 374, { foot: { x: 28, y: 380, w: 20, h: 12 } }),
    prop('plant1', plantA, 140, 374, { fps: 0.7, phase: 1, foot: { x: 146, y: 402, w: 14, h: 6 } }),
    prop('plant3', plantB, 10, 70, { fps: 0.5, foot: { x: 12, y: 88, w: 10, h: 8 } })
  ];
  M.cat = { x: 63, y: 217, base: 231 };
  M.steam = { x: 101, y: 354 };
  M.steam2 = { x: 65, y: 271 };
  M.steam3 = { x: 137, y: 322 };
  M.actions = [
    { id: 'invite', action: 'invite', ...wallDecor[2], use: { x: 130, y: 104, face: 'up' } }
  ];
  M.stringLights = [[10, 48], [48, 80], [128, 168], [168, 208]];
  M.hangers = [{ k: 'plant', x: 26 }, { k: 'lamp', x: 72 }, { k: 'lamp', x: 140 }, { k: 'plant', x: 186 }];
  M.scores = { x: 129, y: 266, prop: 'records' };
  // no bookcase in the tall room: the tiny frame stands at the end of the counter
  M.egg = { x: 76, y: 268, on: 'counter' };
  M.start = { x: 104, y: 104, dir: 'down' };
  M.lightsAt = {
    ambient: [{ x: 100, y: 205, rx: 70, ry: 34 }, { x: 100, y: 372, rx: 70, ry: 32 }],
    lamps: [{ x: 54, y: 152, rx: 36, ry: 17, inner: 0.45 }, { x: 127, y: 388, rx: 50, ry: 22, inner: 0.42 }, { x: 46, y: 284, rx: 44, ry: 16, inner: 0 }, { x: 118, y: 342, rx: 36, ry: 14, inner: 0.45 }],
    glows: [
      { x: 31, y: 104, rx: 22, ry: 8 }, { x: 188, y: 104, rx: 22, ry: 8 }, { x: 162, y: 216, rx: 40, ry: 16 }, { x: 192, y: 312, rx: 20, ry: 8 },
      { x: 185, y: 180, rx: 26, ry: 9 }, { x: 193, y: 404, rx: 22, ry: 8 }, { x: 104, y: 31, rx: 34, ry: 10 }, { x: 31, y: 62, rx: 22, ry: 26 }, { x: 188, y: 62, rx: 22, ry: 26 }
    ],
    windows: [{ x: 54, y: 79, w: 20, h: 30, skew: 0.55, gaps: [[8, 3]] }, { x: 96, y: 79, w: 16, h: 14, skew: 0.55 }],
    vignette: { x: 110, y: 220, rx: 130, ry: 250 }
  };
  return M;
}

// *-*-*-*-*-*-*-*-*-*-*-* lights *-*-*-*-*-*-*-*-*-*-*-*
function lights(M, tod) {
  const L = M.lightsAt, day = tod === 'day';
  const base = day ? 0 : -1;
  const lights = [], shadows = [], force = [];
  if (!day) {
    for (const a of L.ambient) {
      lights.push({ ...a, lv: 0 });
    }
    for (const g of L.glows) {
      lights.push({ ...g, lv: 0, edge: g.y < M.floorY ? 1 : 2 });
    }
    lights.push({ x: M.left + 6, y: M.wallY, w: M.right - M.left - 6, h: 7, lv: 0 });
  }
  for (const l of L.lamps) {
    lights.push({ x: l.x, y: l.y, rx: l.rx, ry: l.ry, lv: 0 });
    if (l.inner) {
      lights.push({ x: l.x, y: l.y, rx: Math.round(l.rx * l.inner), ry: Math.round(l.ry * l.inner), lv: 1 });
    }
  }
  for (const w of L.windows) {
    lights.push({ ...w, lv: day ? 1 : 0 });
  }
  if (!day) {
    shadows.push({ ...L.vignette, invert: true, lv: -1, edge: 2 });
  }
  // contact and cast shadows
  shadows.push({ x: M.left + 6, y: M.floorY, w: M.right - M.left - 6, h: 3, lv: -1 });
  shadows.push({ x: M.left + 6, y: M.wainY + 4, w: M.right - M.left - 6, h: 1, lv: -1 });
  shadows.push({ x: M.left + 6, y: M.wallY, w: M.right - M.left - 6, h: 2, lv: -1 });
  for (const p of M.props) {
    const cx = p.x + p.w / 2 + 2, wallStanding = p.base < M.floorY + 24;
    shadows.push({ x: cx, y: p.base - 1, rx: Math.max(5, p.w / 2), ry: 3, lv: -1, edge: 0 });
    if (wallStanding) {
      shadows.push({ x: p.x + p.w, y: Math.max(M.wallY, p.y + 4), w: 2, h: M.floorY - Math.max(M.wallY, p.y + 4), lv: -1 });
    }
  }
  for (const d of M.wallDecor) {
    shadows.push({ x: d.x + d.spr.width, y: d.y + 2, w: 1, h: d.spr.height - 1, lv: -1 });
  }
  for (const p of M.panes) {
    force.push({ ...p, lv: 0 });
  }
  return { base, lights, shadows, force };
}
