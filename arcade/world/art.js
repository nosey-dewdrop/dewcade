// dewcade world art: every prop, machine and character is authored here as
// pixel geometry (pen calls or text grids) in the shared PAL palette. Light
// comes from the top left; outlines are selective (coloured on lit sides,
// ink on shadow sides); no gradients, no anti-aliasing.
import { col, canvas, text } from '../../games/common/pixel.js';

// *-*-*-*-*-*-*-*-*-*-*-* pen *-*-*-*-*-*-*-*-*-*-*-*
export function pen(w, h) {
  const c = canvas(w, h), x = c.getContext('2d');
  const P = {
    c, x, w, h,
    p(i, j, k) {
      x.fillStyle = col(k); x.fillRect(i, j, 1, 1); return P;
    },
    r(i, j, ww, hh, k) {
      if (ww > 0 && hh > 0) {
        x.fillStyle = col(k); x.fillRect(i, j, ww, hh);
      }
      return P;
    },
    clr(i, j, ww = 1, hh = 1) {
      x.clearRect(i, j, ww, hh); return P;
    },
    // text grid at an offset; '.' and ' ' are transparent
    g(rows, key, ox = 0, oy = 0) {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const k = key[row[i]];
          if (k) {
            x.fillStyle = col(k); x.fillRect(ox + i, oy + j, 1, 1);
          }
        }
      });
      return P;
    },
    // flat pixel ellipse (no anti-aliasing)
    el(cx, cy, rx, ry, k) {
      x.fillStyle = col(k);
      for (let yy = -ry; yy <= ry; yy++) {
        const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (yy * yy) / (ry * ry + 0.25))));
        if (hw > 0) {
          x.fillRect(Math.round(cx - hw), Math.round(cy + yy), hw * 2, 1);
        }
      }
      return P;
    },
    line(x0, y0, x1, y1, k) {
      x.fillStyle = col(k);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let e = dx + dy;
      for (;;) {
        x.fillRect(x0, y0, 1, 1);
        if (x0 === x1 && y0 === y1) {
          break;
        }
        const e2 = 2 * e;
        if (e2 >= dy) { e += dy; x0 += sx; }
        if (e2 <= dx) { e += dx; y0 += sy; }
      }
      return P;
    },
    text(str, i, j, k, opt) {
      text(x, str, i, j, k, opt); return P;
    }
  };
  return P;
}

const flipX = src => {
  const c = canvas(src.width, src.height), x = c.getContext('2d');
  x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0);
  return c;
};

// bevelled toy block used by bitbybit (6x6 with shared outline)
function block(P, bx, by, r) {
  const R = { ro: ['ro4', 'ro3', 'ro2'], go: ['go4', 'go3', 'go2'], te: ['te4', 'te3', 'te2'], lf: ['lf4', 'lf3', 'lf2'] }[r];
  P.r(bx, by, 6, 6, 'ink1');
  P.r(bx + 1, by + 1, 4, 4, R[1]);
  P.r(bx + 1, by + 1, 4, 1, R[0]); P.r(bx + 1, by + 1, 1, 4, R[0]);
  P.r(bx + 1, by + 4, 4, 1, R[2]); P.r(bx + 4, by + 2, 1, 3, R[2]);
  P.p(bx + 1, by + 1, 'cr0');
}

// *-*-*-*-*-*-*-*-*-*-*-* machines *-*-*-*-*-*-*-*-*-*-*-*
// Each returns { frames:[canvas], screen:{x,y,w,h}, bg, corners }.

// bitbybit: chunky rose upright, stacked-block crown, two joysticks.
export function bitbybit() {
  const frames = [];
  for (let f = 0; f < 6; f++) {
    const P = pen(33, 61);
    const crown = [['lf'], ['ro', 'ro'], ['go'], ['te', 'te', 'ro'], ['go', 'lf'], ['ro']];
    crown.forEach((stack, i) => stack.forEach((r, j) => block(P, 1 + i * 5, 11 - j * 5, r)));
    // marquee with chasing bulbs
    P.r(1, 16, 31, 8, 'ink1').r(2, 17, 29, 6, 'ro1').r(2, 17, 29, 1, 'ro0');
    for (let i = 0; i < 7; i++) {
      const on = (i + f) % 3 === 0;
      P.r(4 + i * 4, 19, 2, 2, on ? 'go4' : 'ro0');
      if (on) {
        P.p(4 + i * 4, 19, 'cr0');
      }
    }
    // body
    P.r(1, 24, 31, 36, 'ro2');
    P.r(1, 24, 1, 36, 'ro1').r(2, 24, 2, 36, 'ro3').r(29, 24, 2, 36, 'ro1').r(31, 24, 1, 36, 'ink1');
    P.r(2, 24, 29, 1, 'ro3');
    // side-art blocks on the lit edge
    ['go3', 'te3', 'lf4', 'ro4', 'go3', 'te3'].forEach((k, i) => P.r(2, 45 + i * 2, 2, 1, k));
    // screen bezel
    P.r(4, 24, 24, 18, 'ink1').r(5, 25, 22, 1, 'ink2').r(4, 40, 24, 2, 'ink2').r(5, 41, 22, 1, 'mt1');
    // control panel, wider than the body
    P.r(0, 43, 33, 1, 'ro4').r(0, 44, 33, 2, 'ro3').r(0, 46, 33, 1, 'ro1').r(0, 47, 33, 1, 'ink1');
    P.r(0, 43, 1, 4, 'ro1').r(32, 43, 1, 4, 'ro0');
    // buttons
    P.r(12, 44, 2, 1, 'go3').p(12, 44, 'go4').r(15, 44, 2, 1, 'lf3').p(15, 44, 'lf4');
    P.r(18, 44, 2, 1, 'go3').p(18, 44, 'go4');
    // two joysticks: rose for player one, teal for player two
    for (const [jx, a, b, c] of [[7, 'ro4', 'ro3', 'ro1'], [23, 'te5', 'te3', 'te1']]) {
      P.r(jx, 45, 3, 1, 'mt1').r(jx + 1, 42, 1, 3, 'mt3');
      P.r(jx, 39, 3, 3, b).p(jx, 39, 'cr0').p(jx + 1, 39, a).p(jx, 40, a).p(jx + 2, 41, c).p(jx + 1, 41, c).p(jx + 2, 40, c);
    }
    // coin door with two lit slots (blinks "insert coin")
    P.r(11, 49, 11, 8, 'ink1').r(12, 50, 9, 6, 'mt1').r(12, 50, 9, 1, 'mt2');
    const slot = f % 2 ? 'co2' : 'co4';
    P.r(13, 52, 2, 2, slot).r(18, 52, 2, 2, slot).p(13, 52, 'cr0').p(18, 52, 'cr0');
    P.r(14, 55, 5, 1, 'mt2');
    // kick plate
    P.r(1, 57, 31, 3, 'ro1').r(1, 60, 31, 1, 'ink1').r(2, 57, 29, 1, 'ro0');
    frames.push(P.c);
  }
  return { frames, fps: 5, screen: { x: 6, y: 26, w: 20, h: 14 }, bg: 'nt0' };
}

// wiggle: leaf-green garden cabinet, planter with a peeking worm, pot base.
export function wiggle() {
  const frames = [];
  for (let f = 0; f < 4; f++) {
    const P = pen(33, 63);
    // body with rounded shoulders
    P.r(5, 21, 23, 1, 'lf1').r(4, 22, 25, 1, 'lf1').r(3, 23, 27, 26, 'lf2');
    P.r(5, 22, 23, 1, 'lf3');
    P.r(3, 23, 1, 26, 'lf1').r(4, 23, 2, 26, 'lf3').r(27, 23, 2, 26, 'lf1').r(29, 23, 1, 26, 'lf0');
    // wood trim and arched bezel around the screen
    P.r(6, 23, 21, 17, 'wd2').r(6, 23, 21, 1, 'wd3').r(6, 23, 1, 17, 'wd3').r(26, 24, 1, 16, 'wd1').r(7, 39, 20, 1, 'wd1');
    P.r(7, 24, 19, 15, 'ink1').p(7, 24, 'wd2').p(25, 24, 'wd2').r(8, 37, 17, 1, 'ink2');
    // planter box on top
    P.r(1, 13, 31, 1, 'wd1').r(2, 13, 29, 1, 'wd5').r(1, 14, 31, 1, 'wd1').r(2, 14, 29, 1, 'wd0');
    P.r(1, 15, 31, 6, 'wd3').r(1, 15, 31, 1, 'wd4').r(1, 20, 31, 1, 'wd1').r(1, 15, 1, 6, 'wd2').r(31, 15, 1, 6, 'wd1');
    P.r(11, 16, 1, 4, 'wd2').r(21, 16, 1, 4, 'wd2');
    P.p(5, 14, 'lf1').p(9, 14, 'wd2').p(24, 14, 'lf1').p(28, 14, 'wd2');
    // leafy sprout (left)
    P.r(6, 5, 1, 9, 'lf2');
    P.g(['..ll.', '.lLLl', 'lLLl.', '.ll..'], { l: 'lf3', L: 'lf4' }, 4, 1);
    P.g(['ll...', 'lLl..', '.lLl.', '..ll.'], { l: 'lf2', L: 'lf3' }, 1, 8);
    P.g(['...ll', '..lLl', '.lLl.', 'll...'], { l: 'lf3', L: 'lf5' }, 7, 6);
    // flower (centre)
    P.r(16, 7, 1, 7, 'lf2').g(['.ll', 'lLl', 'll.'], { l: 'lf3', L: 'lf4' }, 17, 9);
    P.g(['.rrr.', 'rRRrr', 'rRgrr', 'rrrrq', '.rqq.'], { r: 'ro3', R: 'ro4', g: 'go4', q: 'ro2' }, 14, 1);
    // berry bush (right)
    P.g(['..kkkk...', '.kLLlllk.', 'kLlllllqk', 'klllllllk', 'kllllllqk', '.kqqlqqk.', '..kkkkk..'],
      { k: 'lf1', l: 'lf3', L: 'lf4', q: 'lf2' }, 21, 7);
    P.p(23, 9, 'ro3').p(26, 11, 'ro3').p(24, 12, 'ro2').p(23, 8, 'ro4');
    // worm peeking from the soil (rises on some frames)
    const up = f === 1 || f === 2 ? 2 : 0;
    P.g(['.hh', 'heH', 'hhh', 'bb.', 'bB.'], { h: 'ro3', H: 'ro4', e: 'ink0', b: 'ro2', B: 'ro3' }, 10, 10 - up);
    P.r(10, 13, 3, 1, 'wd1');
    // vine trailing down the left side
    for (let y = 18; y < 46; y++) {
      const vx = 2 + Math.round(Math.sin(y / 3) * 1);
      P.p(vx, y, 'lf3');
      if (y % 5 === 0) {
        P.r(vx - 1, y, 2, 1, 'lf4').p(vx - 2, y + 1, 'lf3');
      }
    }
    // control ledge: wooden knob joystick and a flower button
    P.r(1, 40, 31, 1, 'wd5').r(1, 41, 31, 2, 'wd4').r(1, 43, 31, 2, 'wd2').r(1, 45, 31, 1, 'ink1').r(1, 40, 1, 5, 'wd3').r(31, 40, 1, 5, 'wd1');
    P.r(10, 39, 1, 3, 'wd1');
    P.g(['.ab', 'abc', 'bcc'], { a: 'wd6', b: 'wd4', c: 'wd2' }, 9, 36);
    P.p(20, 41, 'ro3').p(22, 41, 'ro3').p(21, 40, 'ro4').p(21, 42, 'ro2').p(21, 41, 'go4');
    // pot base
    P.r(0, 48, 33, 1, 'co4').r(0, 49, 33, 2, 'co3').r(0, 51, 33, 1, 'co1').r(0, 48, 1, 4, 'co2').r(32, 48, 1, 4, 'co1');
    for (let r = 0; r < 10; r++) {
      const ins = 2 + Math.floor(r / 3), y = 52 + r, w = 33 - ins * 2;
      P.r(ins, y, w, 1, 'co2').p(ins, y, 'co1').p(ins + 1, y, 'co3').p(ins + 2, y, 'co3').p(ins + w - 2, y, 'co1').p(ins + w - 1, y, 'co0');
    }
    for (let i = 0; i < 5; i++) {
      P.p(8 + i * 4, 56, 'lf3').p(9 + i * 4, 55, 'lf4');
    }
    P.r(6, 62, 21, 1, 'ink1');
    frames.push(P.c);
  }
  return { frames, fps: 2, seq: [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 2, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3], screen: { x: 8, y: 25, w: 17, h: 12 }, bg: 'lf0', corners: 'ink1' };
}

// ucuca: low wooden word desk, small monitor, letter tiles and a desk lamp.
export function ucuca() {
  const frames = [];
  for (let f = 0; f < 6; f++) {
    const P = pen(50, 43);
    // desk top surface (seen from above) and front
    P.r(0, 19, 50, 11, 'wd4').r(0, 19, 50, 1, 'wd3').r(0, 29, 50, 1, 'wd5').r(0, 19, 1, 11, 'wd3').r(49, 19, 1, 11, 'wd2');
    for (const [gx, gy, gw] of [[4, 22, 6], [30, 25, 9], [41, 27, 5], [14, 28, 7]]) {
      P.r(gx, gy, gw, 1, 'wd3');
    }
    P.r(0, 30, 50, 6, 'wd2').r(0, 30, 50, 1, 'wd3').r(0, 30, 1, 6, 'wd3').r(49, 30, 1, 6, 'wd1');
    P.r(17, 31, 16, 4, 'wd1').r(18, 32, 14, 2, 'wd3').r(18, 32, 14, 1, 'wd4').r(24, 32, 2, 1, 'go3').p(24, 32, 'go4');
    P.r(1, 36, 48, 2, 'ink1');
    P.r(1, 36, 3, 7, 'wd1').r(1, 36, 1, 7, 'wd2').r(46, 36, 3, 7, 'wd1').r(46, 36, 1, 7, 'wd2').r(1, 42, 3, 1, 'wd0').r(46, 42, 3, 1, 'wd0');
    // monitor in a wooden case with a leaf stripe
    P.r(11, 2, 28, 1, 'wd4').r(11, 3, 28, 1, 'wd3');
    P.r(11, 4, 28, 18, 'wd2').r(11, 4, 1, 18, 'wd1').r(12, 4, 2, 18, 'wd3').r(36, 4, 2, 18, 'wd1').r(38, 4, 1, 18, 'wd0');
    P.r(13, 5, 24, 14, 'ink1').r(13, 18, 24, 1, 'ink2');
    P.r(12, 20, 26, 1, 'lf2').r(12, 20, 10, 1, 'lf3').p(35, 20, f % 3 ? 'lf4' : 'go4');
    P.r(11, 21, 28, 1, 'wd1').r(20, 22, 10, 1, 'wd0');
    // letter tiles on the desk, lit in step with the screen
    const word = ['U', 'C', 'U', 'C', 'A'];
    for (let i = 0; i < 5; i++) {
      const tx = 10 + i * 6, lit = i === f % 6 || (f === 5);
      P.r(tx, 23, 5, 5, 'wd2');
      P.r(tx, 23, 5, 4, lit ? 'go3' : 'cr1').r(tx, 23, 5, 1, lit ? 'go4' : 'cr0').r(tx, 26, 5, 1, lit ? 'go2' : 'cr2');
      const glyph = { U: ['#.#', '#.#', '###'], C: ['###', '#..', '###'], A: ['.#.', '###', '#.#'] }[word[i]];
      P.g(glyph, { '#': lit ? 'wd1' : 'wd2' }, tx + 1, 23);
    }
    // pencil cup and paper stack (left)
    P.g(['.g.c.', '.g.c.t', '.G.C.T', 'kffffk', 'kfFffk', 'kfFffk', 'kffffk', 'kffffk', '.kkkk.'],
      { g: 'go4', G: 'go2', c: 'co3', C: 'co1', t: 'te4', T: 'te2', f: 'lf2', F: 'lf3', k: 'lf0' }, 2, 11);
    P.r(1, 21, 9, 1, 'cr0').r(1, 22, 9, 1, 'cr1').r(2, 23, 8, 1, 'cr0').r(2, 24, 8, 1, 'cr2').r(5, 22, 1, 3, 'ro2');
    // desk lamp (right): base, arm, brass shade; the bulb glows
    P.r(41, 25, 6, 1, 'mt1').r(42, 24, 4, 1, 'mt3').p(42, 24, 'mt4');
    P.line(44, 23, 44, 15, 'mt3').line(44, 14, 42, 9, 'mt3').p(43, 15, 'mt4');
    P.g(['....ab..', '..aabbc.', '.abbbbbc', 'abbbbbbc', 'dddddddd', '..eLLe..'],
      { a: 'go4', b: 'go2', c: 'go1', d: 'go1', e: 'go3', L: 'cr0' }, 37, 3);
    frames.push(P.c);
  }
  return { frames, fps: 2.5, screen: { x: 14, y: 6, w: 22, h: 12 }, bg: 'lf0' };
}
export function chair() {
  const P = pen(16, 19);
  P.r(1, 0, 14, 1, 'wd4').r(1, 1, 14, 1, 'wd3').r(1, 2, 14, 1, 'wd1');
  P.r(1, 3, 2, 8, 'wd3').r(2, 3, 1, 8, 'wd2').r(13, 3, 2, 8, 'wd2').r(14, 3, 1, 8, 'wd1');
  P.r(3, 5, 10, 1, 'wd3').r(3, 6, 10, 1, 'wd1');
  P.r(0, 10, 16, 4, 'lf3').r(0, 10, 16, 1, 'lf4').r(0, 13, 16, 1, 'lf2').r(0, 10, 1, 4, 'lf2').r(15, 10, 1, 4, 'lf1');
  P.r(1, 3, 2, 8, 'wd3').r(13, 3, 2, 8, 'wd2');
  P.r(1, 14, 2, 5, 'wd2').r(13, 14, 2, 5, 'wd1').r(4, 14, 1, 3, 'wd0').r(11, 14, 1, 3, 'wd0');
  return P.c;
}

// boop: teal cocktail table cabinet with paddle knobs, played from two stools.
export function boop() {
  const frames = [];
  for (let f = 0; f < 2; f++) {
    const P = pen(52, 35);
    // table top seen from above: light horizontal surface, glass inset
    P.r(1, 0, 50, 14, 'te1').r(0, 1, 52, 12, 'te1');
    P.r(1, 1, 50, 12, 'te4').r(2, 1, 48, 1, 'te5').r(1, 2, 1, 10, 'te5').r(2, 12, 49, 1, 'te3').r(50, 2, 1, 10, 'te3');
    P.r(6, 2, 40, 10, 'ink1').r(6, 11, 40, 1, 'ink2');
    for (const kx of [1, 47]) {
      P.g(['.ab.', 'abbc', 'bbcc', '.cd.'], { a: 'mt5', b: 'mt4', c: 'mt3', d: 'mt1' }, kx, 4);
    }
    P.p(2, 5, f ? 'te5' : 'mt5');
    // thickness of the overhanging top
    P.r(0, 13, 52, 1, 'te3').r(0, 14, 52, 2, 'te2').r(0, 16, 52, 1, 'ink1');
    // recessed apron with grilles and the name plate
    P.r(4, 17, 44, 7, 'te1').r(4, 17, 44, 1, 'te0');
    for (const gx of [8, 36]) {
      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 8; i++) {
          P.p(gx + i, 19 + j, (i + j) % 2 ? 'te2' : 'ink1');
        }
      }
    }
    P.r(17, 17, 18, 7, 'te0').r(18, 18, 16, 5, 'ink1').text('BOOP', 19, 18, 'te4').p(19, 18, 'te5');
    P.r(4, 24, 44, 1, 'ink1');
    P.r(21, 25, 10, 6, 'te1').r(21, 25, 2, 6, 'te2').r(30, 25, 1, 6, 'te0');
    P.r(14, 31, 24, 1, 'te2').r(13, 32, 26, 2, 'te1').r(13, 34, 26, 1, 'ink1');
    frames.push(P.c);
  }
  return { frames, fps: 1, screen: { x: 7, y: 3, w: 38, h: 8 }, bg: 'te0' };
}
export function stool(k = 'co') {
  const R = k === 'co' ? ['co4', 'co3', 'co2', 'co1'] : ['go4', 'go3', 'go2', 'go1'];
  const P = pen(14, 17);
  P.el(7, 3, 6, 3, R[3]).el(7, 3, 5, 2, R[1]).r(4, 1, 4, 1, R[0]).r(3, 2, 2, 1, R[0]);
  P.r(1, 5, 12, 2, R[2]).r(1, 6, 12, 1, R[3]).p(1, 5, R[1]);
  P.r(6, 7, 2, 7, 'mt3').p(6, 7, 'mt4').r(4, 11, 6, 1, 'mt2');
  P.r(3, 14, 8, 2, 'mt2').r(3, 14, 8, 1, 'mt3').r(3, 16, 8, 1, 'ink1');
  return P.c;
}

// *-*-*-*-*-*-*-*-*-*-*-* diegetic props *-*-*-*-*-*-*-*-*-*-*-*
// jukebox: arched wooden case, bubble tubes cycling colours.
export function jukebox() {
  const W = 28, H = 46, frames = [];
  const tubes = ['go4', 'ro3', 'te4', 'lf4', 'pu3', 'co3'];
  const arch = (y, inset) => {
    // half-width of the arch at row y for a given inset
    const r = 14 - inset, cy = 14, dy = cy - y;
    if (y < inset) {
      return -1;
    }
    if (dy <= 0) {
      return r;
    }
    return Math.sqrt(Math.max(0, r * r - dy * dy));
  };
  for (let f = 0; f < 6; f++) {
    const P = pen(W, H);
    const fillArch = (inset, k, yEnd) => {
      for (let y = 0; y < yEnd; y++) {
        const hw = arch(y, inset);
        if (hw > 0.5) {
          const a = Math.round(14 - hw), b = Math.round(14 + hw);
          P.r(a, y, b - a, 1, typeof k === 'function' ? k(y) : k);
        }
      }
    };
    fillArch(0, 'wd0', 42);
    fillArch(1, 'wd3', 42);
    // tube band: colour per row segment, shifted each frame
    for (let y = 0; y < 41; y++) {
      const hw = arch(y, 3);
      if (hw <= 0.5) {
        continue;
      }
      const a = Math.round(14 - hw), b = Math.round(14 + hw), k = tubes[(Math.floor(y / 4) + f) % tubes.length];
      const k2 = tubes[(Math.floor(y / 4) + f + 3) % tubes.length];
      P.r(a, y, 2, 1, k).r(b - 2, y, 2, 1, k2);
      if (y < 12) {
        P.r(a, y, b - a, 1, y % 4 === 0 ? 'cr0' : k);
      }
    }
    fillArch(5, 'mt4', 15);
    fillArch(6, 'go2', 15);
    // dome glass with a spinning record
    P.el(14, 11, 6, 2, 'ink1').el(14, 11, 2, 1, f % 2 ? 'go4' : 'ro3').p(10 + (f % 3), 10, 'ink2');
    P.line(19, 6, 17, 10, 'mt4');
    P.r(9, 5, 2, 1, 'go4').p(9, 6, 'go3');
    // wood shading on the lit/dark sides
    P.r(1, 14, 1, 27, 'wd4').r(26, 14, 1, 27, 'wd1');
    // selector cards
    P.r(5, 15, 18, 11, 'mt4').r(6, 16, 16, 9, 'cr2');
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        P.r(7 + c * 8, 17 + r * 3, 6, 2, 'cr0').r(8 + c * 8, 18 + r * 3, 3, 1, 'wd2');
      }
    }
    P.r(5, 26, 18, 2, 'mt3').p(8, 26, 'ro3').p(11, 26, 'go4').p(14, 26, 'te4').p(17, 26, 'mt5');
    // speaker grille with warm backlight
    P.r(5, 28, 18, 12, 'wd1');
    for (let i = 0; i < 9; i++) {
      P.r(6 + i * 2, 29, 1, 10, i % 2 ? 'go2' : 'go3');
    }
    P.r(5, 28, 18, 1, 'wd0');
    // plinth
    P.r(0, 41, 28, 1, 'wd2').r(0, 42, 28, 3, 'wd1').r(0, 45, 28, 1, 'ink1').r(1, 42, 26, 1, 'wd2');
    frames.push(P.c);
  }
  return { frames, fps: 4 };
}

// records board: chalk high-score board with trophies on the picture rail.
export function scoreboard() {
  const P = pen(38, 32);
  P.r(0, 0, 36, 24, 'wd1').r(1, 1, 34, 22, 'wd3').r(1, 1, 34, 1, 'wd4').r(1, 1, 1, 22, 'wd4').r(34, 2, 1, 21, 'wd2').r(2, 22, 33, 1, 'wd2');
  P.r(3, 3, 30, 18, 'lf0');
  for (let i = 0; i < 18; i++) {
    P.p(5 + ((i * 7) % 27), 4 + ((i * 5) % 16), 'lf1');
  }
  // title only; the two best local scores are chalked on live by the room
  P.text('HI', 5, 4, 'cr0').p(13, 5, 'go4').p(12, 6, 'go4').p(14, 6, 'go4').p(13, 7, 'go3');
  P.r(5, 16, 27, 1, 'lf1');
  // chalk tray
  P.r(2, 23, 32, 2, 'wd2').r(2, 23, 32, 1, 'wd4').r(6, 22, 4, 1, 'cr0').r(12, 22, 2, 1, 'ro4');
  // trophies standing on the rail
  P.g(['ggggg', 'Gg.gG', 'Gg.gG', '.ggg.', '..h..', '..h..', '.bbb.', 'bbbbb'],
    { g: 'go3', G: 'go2', h: 'go2', b: 'wd1' }, 26, 22);
  P.p(27, 22, 'go4').p(27, 23, 'go4');
  P.g(['.ccc.', 'cCccd', '.ccd.', '..d..', '.bbb.'], { c: 'mt4', C: 'mt5', d: 'mt3', b: 'wd1' }, 32, 25);
  P.r(20, 26, 3, 2, 'ro3').r(21, 28, 1, 2, 'ro2').p(20, 26, 'ro4');
  return P.c;
}

// phone: coral wall phone with a curly cord and a little heart note.
export function phone() {
  const P = pen(16, 24);
  P.r(4, 2, 9, 13, 'co1').r(5, 2, 7, 12, 'co2').r(5, 2, 7, 1, 'co3').r(5, 2, 1, 12, 'co3').r(12, 3, 1, 12, 'co0');
  P.el(9, 7, 3, 3, 'cr1').el(9, 7, 1, 1, 'co1');
  for (const [dx, dy] of [[-2, -1], [0, -2], [2, -1], [2, 1], [0, 2], [-2, 1]]) {
    P.p(9 + dx, 7 + dy, 'mt2');
  }
  P.r(6, 12, 6, 1, 'co1');
  // handset on the hook
  P.r(1, 1, 3, 2, 'ink2').r(2, 3, 2, 10, 'ink1').r(1, 13, 3, 2, 'ink2').p(1, 1, 'mt1').p(1, 13, 'mt1');
  // cord
  for (const [cx, cy] of [[2, 15], [3, 16], [2, 17], [3, 18], [4, 19], [5, 18], [6, 19], [7, 18], [8, 19], [9, 18], [9, 17], [9, 16], [9, 15]]) {
    P.p(cx, cy, 'ink1');
  }
  // sticky note with a heart
  P.r(12, 14, 4, 4, 'go4').r(12, 17, 4, 1, 'go3').p(13, 15, 'ro3').p(14, 15, 'ro3').p(13, 16, 'ro2');
  return P.c;
}

// door with glass (outside drawn by the room), hanging OPEN sign, brass knob.
export function door() {
  const P = pen(32, 43);
  P.r(0, 0, 32, 43, 'wd1').r(1, 1, 30, 42, 'wd3').r(1, 1, 30, 1, 'wd4').r(1, 1, 1, 42, 'wd4');
  P.r(3, 3, 26, 40, 'wd2').r(4, 4, 24, 39, 'wd3').r(4, 4, 24, 1, 'wd4').r(27, 4, 1, 39, 'wd2');
  // glass opening is cleared; the room paints the street behind it
  P.r(6, 6, 20, 19, 'wd1').clr(7, 7, 18, 17);
  P.r(6, 25, 20, 1, 'wd4');
  // lower panel and mail slot
  P.r(7, 28, 18, 11, 'wd2').r(8, 29, 16, 9, 'wd3').r(8, 29, 16, 1, 'wd2').r(12, 32, 8, 2, 'mt1').r(12, 32, 8, 1, 'mt3');
  P.r(23, 26, 3, 3, 'go2').p(23, 26, 'go4').p(24, 26, 'go3');
  P.r(4, 40, 24, 3, 'mt3').r(4, 40, 24, 1, 'mt4');
  return P.c;
}
export function openSign(on) {
  const P = pen(18, 12);
  P.p(3, 0, 'mt3').p(14, 0, 'mt3').p(4, 1, 'mt3').p(13, 1, 'mt3').p(5, 2, 'mt3').p(12, 2, 'mt3');
  P.r(0, 3, 18, 9, 'ink1').r(0, 3, 18, 1, 'ink2');
  P.text('OPEN', 1, 5, on ? 'co3' : 'co1', { shadow: on ? null : null });
  if (on) {
    P.p(1, 5, 'co4');
  }
  return P.c;
}
export function bell() {
  return pen(5, 5).g(['.k.', '.g.', 'gGg', 'ggg', '.h.'], { k: 'ink2', g: 'go3', G: 'go4', h: 'go2' }, 1, 0).c;
}

// neon sign "dewcade": core tube, halo, and per-letter flicker states.
export function neon(word = 'dewcade') {
  const P = pen(48, 13);
  const core = pen(48, 13);
  text(core.x, word, 3, 1, 'ro4', { font: 'sign' });
  const tube = core.c;
  const make = (dim = []) => {
    const Q = pen(48, 13);
    // backing rail and halo
    Q.r(1, 11, 46, 1, 'mt1').p(4, 12, 'mt2').p(43, 12, 'mt2');
    const halo = pen(48, 13);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      halo.x.drawImage(tube, dx, dy);
    }
    halo.x.globalCompositeOperation = 'source-in'; halo.r(0, 0, 48, 13, 'ro1');
    Q.x.drawImage(halo.c, 0, 0);
    Q.x.drawImage(tube, 0, 0);
    // dim letters: repaint their columns in the off colour
    for (const [x0, x1] of dim) {
      const img = Q.x.getImageData(x0, 0, x1 - x0, 13);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3]) {
          const lit = d[i] > 200;
          const c = lit ? [0x7d, 0x36, 0x50] : [0x4b, 0x1f, 0x33];
          d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
        }
      }
      Q.x.putImageData(img, x0, 0);
    }
    return Q.c;
  };
  void P;
  return { on: make(), flick: [make([[21, 28]]), make([[3, 9], [33, 40]]), make([[0, 48]])] };
}

// window with curtains and a sill plant; panes are cleared for the outside.
export function windowFrame(W = 48) {
  const P = pen(W, 40), gw = W - 16, pw = (gw - 4) / 2;
  P.r(5, 3, W - 10, 30, 'wd1').r(6, 4, W - 12, 28, 'wd2').r(6, 4, W - 12, 1, 'wd3').r(6, 4, 1, 28, 'wd3');
  const panes = [[8, 6, pw, 11], [12 + pw, 6, pw, 11], [8, 19, pw, 11], [12 + pw, 19, pw, 11]];
  for (const [x, y, w, h] of panes) {
    P.clr(x, y, w, h);
  }
  P.r(8 + pw, 6, 4, 24, 'wd2').r(8 + pw, 6, 1, 24, 'wd3').r(8, 17, gw, 2, 'wd2').r(8, 17, gw, 1, 'wd3');
  P.r(3, 31, W - 6, 1, 'wd5').r(3, 32, W - 6, 2, 'wd4').r(3, 34, W - 6, 2, 'wd2').r(3, 36, W - 6, 1, 'ink1').r(3, 31, 1, 5, 'wd3');
  const curtain = (x0, dir) => {
    for (let y = 1; y < 36; y++) {
      const tie = 22;
      let w = y < tie ? 7 - Math.floor(y / 8) : 4 + Math.min(3, Math.floor((y - tie) / 3));
      if (y === tie || y === tie + 1) {
        w = 3;
      }
      for (let i = 0; i < w; i++) {
        const xx = dir > 0 ? x0 + i : x0 - i;
        const fold = (i + (y > tie ? 1 : 0)) % 3;
        P.p(xx, y, fold === 0 ? 'ro3' : fold === 1 ? 'ro2' : 'ro1');
      }
      P.p(dir > 0 ? x0 + w - 1 : x0 - w + 1, y, 'ro1');
    }
    P.r(dir > 0 ? x0 : x0 - 3, 22, 4, 2, 'go3').p(dir > 0 ? x0 : x0 - 3, 22, 'go4');
  };
  curtain(0, 1);
  curtain(W - 1, -1);
  P.r(0, 0, W, 3, 'ro1').r(0, 0, W, 1, 'ro2');
  for (let i = 0; i < W; i += 4) {
    P.r(i + 1, 3, 2, 1, 'ro1');
  }
  P.r(0, 0, W, 1, 'wd1');
  P.g(['..l.l..', '.lLlLl.', 'lLllllq', '.qlLlq.', '..qlq..', '.kkkkk.', '.cCccd.', '.cCccd.', '..ccd..'],
    { l: 'lf3', L: 'lf4', q: 'lf2', k: 'co1', c: 'co2', C: 'co3', d: 'co1' }, W - 15, 23);
  return { c: P.c, panes };
}

// sofa seen from behind, facing the machines, a blanket over the back
export function sofaBack() {
  const P = pen(56, 30);
  P.r(3, 4, 50, 19, 'te1').r(4, 3, 48, 1, 'te1');
  P.r(4, 4, 48, 2, 'te4').r(4, 6, 48, 16, 'te2').r(4, 6, 48, 1, 'te3');
  for (const x of [12, 20, 28, 36, 44]) {
    P.r(x, 8, 1, 12, 'te1').p(x, 7, 'te3');
  }
  for (const ax of [0, 47]) {
    P.r(ax, 7, 9, 17, 'te1').r(ax + 1, 7, 7, 15, ax ? 'te2' : 'te3').r(ax + 1, 7, 7, 2, 'te4').r(ax + 1, 6, 7, 1, 'te1');
  }
  P.g(['.rrrr.', 'rRRrrq', 'rRrrrq'], { r: 'ro3', R: 'ro4', q: 'ro2' }, 13, 1);
  P.g(['.gggg..', 'gGgggh.', 'gGggggh'], { g: 'go3', G: 'go4', h: 'go2' }, 34, 1);
  // blanket over the back with a fringe
  for (let y = 4; y < 17; y++) {
    for (let x = 24; x < 33; x++) {
      P.p(x, y, (x + Math.floor(y / 3)) % 3 === 0 ? 'cr0' : (y % 6 < 3 ? 'ro2' : 'cr1'));
    }
  }
  P.r(24, 4, 9, 1, 'cr0');
  for (let x = 24; x < 33; x += 2) {
    P.p(x, 17, 'cr1');
  }
  P.r(1, 24, 54, 1, 'ink1').r(4, 25, 3, 4, 'wd1').r(49, 25, 3, 4, 'wd1').r(4, 25, 1, 4, 'wd2');
  return P.c;
}

// low coffee table with a board game, cards and a mug
export function coffeeTable() {
  const P = pen(40, 18);
  P.r(0, 2, 40, 9, 'wd4').r(0, 2, 40, 1, 'wd5').r(0, 2, 1, 9, 'wd5').r(39, 3, 1, 8, 'wd3');
  P.r(0, 11, 40, 2, 'wd2').r(0, 13, 40, 1, 'ink1');
  P.r(2, 14, 2, 4, 'wd1').r(36, 14, 2, 4, 'wd1').r(2, 14, 1, 4, 'wd2');
  // a jigsaw in progress
  P.r(6, 3, 14, 7, 'wd1').r(7, 4, 12, 5, 'te2').r(7, 4, 5, 2, 'go3').r(12, 6, 4, 3, 'lf3').r(15, 4, 4, 2, 'ro3').p(9, 7, 'cr1').p(17, 8, 'pu3');
  P.r(4, 8, 2, 2, 'go3').r(20, 3, 2, 2, 'lf3');
  // cards and mug
  P.r(23, 6, 5, 3, 'cr0').r(24, 5, 5, 3, 'cr1').p(26, 6, 'ro3');
  P.r(31, 1, 5, 6, 'cr0').r(35, 1, 1, 6, 'cr2').r(31, 1, 5, 1, 'wd1').r(31, 3, 5, 1, 'go3').r(36, 2, 1, 3, 'cr1');
  return P.c;
}

// free-standing chalk easel used for records in the tall room
export function easel() {
  const P = pen(40, 46);
  P.line(8, 2, 3, 44, 'wd1').line(31, 2, 36, 44, 'wd1');
  P.x.drawImage(scoreboard(), 1, 4);
  P.line(9, 28, 6, 45, 'wd3').line(30, 28, 33, 45, 'wd2').p(6, 45, 'wd1').p(33, 45, 'wd1');
  P.r(10, 38, 20, 1, 'wd2');
  return P.c;
}

// snack bar counter with a register, token jar, plant, mug and flyers
export function counter() {
  const P = pen(76, 40);
  P.r(0, 8, 76, 10, 'wd4').r(0, 8, 76, 1, 'wd3').r(0, 17, 76, 1, 'wd5').r(0, 8, 1, 10, 'wd3').r(75, 8, 1, 10, 'wd2');
  P.r(6, 12, 12, 1, 'wd3').r(44, 14, 18, 1, 'wd3');
  P.r(0, 18, 76, 18, 'wd2').r(0, 18, 76, 1, 'wd1').r(0, 18, 1, 18, 'wd3').r(75, 18, 1, 18, 'wd1');
  for (let x = 3; x < 70; x += 18) {
    P.r(x, 21, 15, 12, 'wd1').r(x + 1, 22, 13, 10, 'wd3').r(x + 1, 22, 13, 1, 'wd4').r(x + 13, 23, 1, 9, 'wd2');
  }
  P.r(0, 36, 76, 3, 'wd1').r(0, 39, 76, 1, 'ink1');
  // register
  P.r(6, 0, 3, 4, 'cr0').p(7, 1, 'mt3');
  P.r(4, 3, 14, 9, 'mt1').r(5, 3, 12, 6, 'mt2').r(5, 3, 12, 1, 'mt3').r(6, 5, 2, 1, 'ro3').r(9, 5, 2, 1, 'go4').r(12, 5, 2, 1, 'mt5').r(6, 7, 8, 1, 'mt3').r(4, 10, 14, 2, 'mt1').r(5, 10, 12, 1, 'mt3');
  // token jar
  P.r(24, 2, 7, 2, 'ro2').r(24, 2, 7, 1, 'ro3');
  P.r(24, 4, 7, 9, 'mt4').r(25, 4, 5, 8, 'cr0').r(25, 8, 5, 4, 'go3').p(26, 8, 'go4').p(28, 9, 'go4').p(27, 11, 'go2').p(25, 5, 'wh');
  // plant
  P.g(['.l.l.', 'lLlql', '.lLl.', '..l..'], { l: 'lf3', L: 'lf4', q: 'lf2' }, 36, 3);
  P.r(36, 7, 6, 5, 'co2').r(36, 7, 6, 1, 'co3').r(41, 8, 1, 4, 'co1');
  // mug
  P.r(50, 7, 5, 6, 'cr0').r(54, 7, 1, 6, 'cr2').r(50, 7, 5, 1, 'wd1').r(50, 9, 5, 1, 'te2').r(55, 8, 1, 3, 'cr1');
  // flyers
  P.r(60, 10, 11, 3, 'cr1').r(60, 10, 11, 1, 'cr0').r(62, 11, 6, 1, 'ro3').r(61, 12, 8, 1, 'te3');
  return P.c;
}

// coat rack by the door: a dripping yellow raincoat, a striped scarf, a hat
export function coatRack() {
  const P = pen(18, 42);
  P.r(8, 4, 2, 35, 'wd2').r(8, 4, 1, 35, 'wd3');
  P.r(7, 2, 4, 2, 'wd4').p(7, 2, 'wd5');
  P.r(3, 6, 12, 1, 'wd2').p(3, 5, 'wd2').p(14, 5, 'wd2');
  P.r(4, 39, 10, 1, 'wd2').r(3, 40, 3, 2, 'wd1').r(12, 40, 3, 2, 'wd1').r(7, 40, 4, 1, 'wd1');
  // hat on the knob
  P.g(['..aaaa..', '.abbbbc.', 'dddddddd'], { a: 'te3', b: 'te2', c: 'te1', d: 'te1' }, 5, 0);
  // raincoat on the left hook
  P.g(['..kggk...', '.kgGggk..', 'kgGgggggk', 'kgGgyggqk', 'kgGgggggk', 'kgGgyggqk', 'kgGgggqgk', 'kgGgggqgk', 'kgggggqgk', 'kgGgggqqk', 'kgGggggqk', 'kggggggqk', 'kgggggqqk', 'kgggggqqk', '.kqqqqqk.', '..kkkkk..'],
    { k: 'go1', g: 'go3', G: 'go4', q: 'go2', y: 'wd1' }, 0, 6);
  P.p(3, 23, 'nt4').p(5, 25, 'nt3');
  // scarf on the right hook
  for (let y = 7; y < 21; y++) {
    P.r(12, y, 3, 1, y % 4 < 2 ? 'ro3' : 'cr1').p(14, y, y % 4 < 2 ? 'ro2' : 'cr2');
  }
  P.r(12, 21, 3, 1, 'cr2');
  return P.c;
}

// small bench under the window with a cushion and a stack of comics
export function bench() {
  const P = pen(38, 18);
  P.r(0, 6, 38, 1, 'wd5').r(0, 7, 38, 3, 'wd4').r(0, 10, 38, 2, 'wd2').r(0, 12, 38, 1, 'ink1');
  P.r(2, 13, 3, 5, 'wd1').r(33, 13, 3, 5, 'wd1').r(2, 13, 1, 5, 'wd2').r(33, 13, 1, 5, 'wd2');
  P.g(['.rrrrrrrr.', 'rRRrrrrrrq', 'rRrrrrrrrq', '.qqqqqqqq.'], { r: 'ro3', R: 'ro4', q: 'ro2' }, 3, 3);
  P.r(22, 3, 10, 1, 'te3').r(22, 4, 10, 1, 'cr1').r(23, 5, 10, 1, 'ro2').r(22, 6, 10, 1, 'go3').p(22, 3, 'te4');
  return P.c;
}

// low tea table on the rug with a chess game in progress and two cups;
// the pieces are drawn live by the room so one can nudge now and then
export function lowTable() {
  const P = pen(36, 18);
  P.el(18, 8, 17, 6, 'wd1').el(18, 7, 17, 6, 'wd4').r(7, 1, 20, 1, 'wd5').r(3, 4, 1, 4, 'wd5');
  P.r(6, 13, 2, 5, 'wd1').r(28, 13, 2, 5, 'wd1').r(6, 13, 1, 5, 'wd2').r(28, 13, 1, 5, 'wd2').r(6, 17, 2, 1, 'ink1').r(28, 17, 2, 1, 'ink1');
  // board: wooden frame, 8x8 squares
  P.r(13, 2, 10, 10, 'wd0').r(13, 2, 10, 1, 'wd2');
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 8; i++) {
      P.p(14 + i, 3 + j, (i + j) % 2 ? 'wd2' : 'cr1');
    }
  }
  // tea cups and a little bowl of nuts
  P.r(5, 5, 4, 4, 'cr0').r(5, 5, 4, 1, 'wd1').r(8, 6, 1, 3, 'cr2').r(9, 6, 1, 2, 'cr1');
  P.r(27, 6, 4, 4, 'cr0').r(27, 6, 4, 1, 'go2').r(30, 7, 1, 3, 'cr2').r(31, 7, 1, 2, 'cr1');
  P.el(29, 3, 3, 1, 'te2').p(28, 2, 'go3').p(30, 2, 'go4');
  return P.c;
}
export function floorCushion(k = 'go') {
  const R = { go: ['go4', 'go3', 'go2', 'go1'], te: ['te4', 'te3', 'te2', 'te1'], ro: ['ro4', 'ro3', 'ro2', 'ro1'] }[k];
  const P = pen(16, 10);
  P.r(1, 0, 14, 1, R[3]).r(0, 1, 16, 6, R[3]).r(1, 1, 14, 5, R[1]).r(1, 1, 14, 1, R[0]).r(1, 1, 1, 4, R[0]);
  P.r(0, 7, 16, 2, R[2]).r(1, 9, 14, 1, R[3]).p(7, 3, R[2]).p(8, 3, R[2]);
  return P.c;
}

// things hanging from the ceiling beam: a brass pendant lamp and a plant basket
export function pendant() {
  return pen(9, 5).g(['..aaaaa..', '.abbbbbc.', 'abbbbbbbc', 'ddddddddd', '...eLe...'], { a: 'go3', b: 'go2', c: 'go1', d: 'go1', e: 'go4', L: 'cr0' }).c;
}
export function basket(f = 0) {
  const P = pen(15, 20);
  // macrame strings from three hooks to the pot
  P.line(1, 0, 4, 6, 'cr2').line(7, 0, 7, 6, 'cr2').line(13, 0, 10, 6, 'cr2').p(7, 3, 'cr1');
  P.g(['.l.l.l.', 'lLlqlLl'], { l: 'lf3', L: 'lf4', q: 'lf2' }, 4, 4);
  P.r(4, 6, 7, 1, 'co3').r(4, 7, 7, 3, 'co2').r(4, 7, 1, 3, 'co3').r(10, 7, 1, 3, 'co1').r(5, 10, 5, 1, 'co1');
  // trailing vines sway by a pixel
  const vines = [[4, 9], [6, 12], [10, 8], [11, 5]];
  for (const [vx, len] of vines) {
    for (let j = 0; j < len; j++) {
      const x = vx + (j > 3 ? f * (vx < 8 ? -1 : 1) : 0) + (j % 5 === 4 ? 1 : 0);
      P.p(x, 9 + j, j % 3 === 1 ? 'lf4' : 'lf3');
      if (j % 4 === 2) {
        P.p(x - 1, 9 + j, 'lf2');
      }
    }
  }
  return P.c;
}

// photobooth: rose and plum cabin, scalloped striped awning, lit sign in a
// ring of bulbs, a striped curtain on a rail with a gap showing the stool,
// and a print slot on the side. Curtain, bulbs, strip and flash are drawn
// live by the room on top of this base.
export function booth(word = 'photo') {
  const W = 46, H = 68, P = pen(W, H);
  // sign board with room for a ring of bulbs
  P.r(5, 0, 36, 13, 'pu0').r(6, 1, 34, 11, 'pu1').r(6, 1, 34, 1, 'pu2');
  const sw = text(pen(1, 1).x, word, 0, 0, 'cr0', { font: 'sign' });
  P.r(8, 3, 30, 8, 'ink1');
  text(P.x, word, Math.round(23 - sw / 2), 3, 'go4', { font: 'sign' });
  // cabin body
  P.r(1, 13, 44, 49, 'pu0');
  P.r(2, 14, 42, 47, 'ro2').r(2, 14, 2, 47, 'ro3').r(42, 14, 2, 47, 'ro1');
  // scalloped awning with rose and cream stripes
  for (let x = 1; x < 45; x++) {
    const k = Math.floor((x - 1) / 3) % 2 ? 'cr1' : 'ro3', d = Math.floor((x - 1) / 3) % 2 ? 'cr2' : 'ro2';
    P.r(x, 13, 1, 4, k).p(x, 16, d);
    if ((x - 1) % 6 === 1 || (x - 1) % 6 === 4) {
      P.p(x, 17, d);
    }
  }
  P.r(1, 13, 44, 1, 'pu1');
  // opening: dark inside, a lens on the back wall, the stool
  P.r(5, 19, 25, 39, 'ink1').r(5, 19, 25, 39, 'pu0');
  P.r(12, 24, 7, 5, 'ink1').r(13, 25, 5, 3, 'mt1').p(15, 26, 'te4').p(14, 25, 'mt3');
  P.r(18, 48, 9, 2, 'go3').r(18, 48, 9, 1, 'go4').r(19, 50, 1, 7, 'mt2').r(25, 50, 1, 7, 'mt1').r(19, 54, 7, 1, 'mt2');
  P.r(5, 57, 25, 1, 'pu1');
  // curtain rail
  P.r(4, 18, 27, 1, 'mt4').r(4, 19, 27, 1, 'mt2');
  // side panel: coin slot, a button, the print slot
  P.r(32, 21, 8, 6, 'pu1').r(33, 22, 6, 4, 'ink1').r(35, 23, 2, 2, 'go4').p(35, 23, 'cr0');
  P.r(33, 30, 3, 3, 'te3').p(33, 30, 'te5').r(37, 30, 3, 3, 'lf3').p(37, 30, 'lf5');
  P.r(32, 40, 9, 3, 'pu0').r(33, 41, 7, 1, 'ink0');
  // base
  P.r(1, 61, 44, 4, 'pu1').r(1, 61, 44, 1, 'pu2').r(1, 65, 44, 1, 'ink1').r(3, 66, 4, 2, 'ink1').r(39, 66, 4, 2, 'ink1');
  // curtain frames: striped, hung from rings, the gap changes as it sways
  const curtains = [];
  for (const [gap, hem] of [[8, 0], [6, 1], [9, -1]]) {
    const C = pen(W, H), right = 30 - gap;
    for (let x = 5; x < right; x++) {
      const band = Math.floor((x - 5) / 2) % 2;
      for (let y = 20; y < 57; y++) {
        const fold = (x - 5) % 2 === 1;
        const k = band ? (fold ? 'pu1' : 'pu2') : (fold ? 'ro2' : 'ro3');
        const sway = y > 40 ? Math.round(hem * (y - 40) / 16) : 0;
        if (x + sway < 30 && x + sway >= 5) {
          C.p(x + sway, y, k);
        }
      }
      if ((x - 5) % 3 === 0) {
        C.p(x, 19, 'mt4');
      }
    }
    // hem and the edge fold catching the light
    for (let x = 5; x < right + Math.max(0, hem); x++) {
      C.p(x, 57, 'pu0');
    }
    for (let y = 20; y < 57; y++) {
      const sway = y > 40 ? Math.round(hem * (y - 40) / 16) : 0;
      C.p(right - 1 + sway, y, 'ro4');
    }
    curtains.push(C.c);
  }
  const bulbs = [];
  for (let x = 6; x < 40; x += 3) {
    bulbs.push([x, 0], [x, 12]);
  }
  for (let y = 3; y < 12; y += 3) {
    bulbs.push([5, y], [40, y]);
  }
  return {
    frames: [P.c], fps: 0, booth: true, curtains, bulbs,
    strip: { x: 34, y: 42, w: 5, max: 16 },
    screen: { x: 22, y: 20, w: 8, h: 30 }, bg: 'pu0'
  };
}

// fanus: a glass fishbowl on a little wooden stand. Water, pebbles, weeds
// and glass are authored here; the hamsi and its bubbles swim live.
export function fishbowl() {
  const frames = [];
  const cx = 12, cy = 12, rx = 10, ry = 10, surf = 6;
  const inside = (x, y, r = 0) => {
    const dx = (x + 0.5 - cx) / (rx - r), dy = (y + 0.5 - cy) / (ry - r);
    return dx * dx + dy * dy <= 1;
  };
  for (let f = 0; f < 2; f++) {
    const P = pen(24, 36);
    // stand with a lower shelf and a tin of fish food
    P.r(2, 22, 20, 1, 'wd5').r(2, 23, 20, 2, 'wd4').r(2, 25, 20, 1, 'wd2');
    for (const lx of [4, 11, 18]) {
      P.r(lx, 26, 2, 10, 'wd2').p(lx, 26, 'wd3');
    }
    P.r(4, 31, 16, 1, 'wd3').r(4, 32, 16, 1, 'wd1');
    P.r(13, 27, 4, 4, 'go3').r(13, 28, 4, 1, 'ro2').p(13, 27, 'go4');
    P.r(3, 35, 18, 1, 'ink1');
    // water inside the glass below the surface line
    for (let y = 2; y < 22; y++) {
      for (let x = 2; x < 22; x++) {
        if (!inside(x, y, 1) || y < surf) {
          continue;
        }
        const k = y === surf ? 'te5' : y < surf + 3 ? 'te4' : y < 15 ? 'te3' : 'te2';
        P.p(x, y, k);
      }
    }
    // curvature: a lighter column toward the right, a darker one at the left
    for (let y = surf + 1; y < 19; y++) {
      if (inside(18, y, 1)) {
        P.p(18, y, y < 15 ? 'te4' : 'te3');
      }
      if (inside(4, y, 1)) {
        P.p(4, y, 'te2');
      }
    }
    // pebble floor
    const peb = ['go2', 'co2', 'cr2', 'te1', 'wd3', 'go3', 'ro2'];
    for (let y = 18; y < 22; y++) {
      for (let x = 3; x < 21; x++) {
        if (inside(x, y, 1)) {
          P.p(x, y, peb[(x * 7 + y * 3) % peb.length]);
        }
      }
    }
    // weeds swaying
    for (const [wx, top, k] of [[6, 10, 'lf3'], [7, 13, 'lf4'], [16, 9, 'lf3'], [17, 12, 'lf2']]) {
      for (let y = top; y < 19; y++) {
        const sway = (y < 14 ? (f ? 1 : 0) : 0) * (wx < 10 ? 1 : -1);
        P.p(wx + sway + ((y + wx) % 3 === 0 ? 1 : 0), y, k);
      }
    }
    // glass: thin rim, outline lighter on the lit side, highlight arcs
    for (let y = 1; y < 23; y++) {
      for (let x = 1; x < 23; x++) {
        if (inside(x, y) && !inside(x, y, 1)) {
          P.p(x, y, x < cx && y < cy ? 'te5' : x >= cx && y >= cy ? 'te2' : 'te4');
        }
      }
    }
    P.clr(7, 1, 10, 2);
    P.r(7, 2, 10, 1, 'te5').r(8, 1, 8, 1, 'mt4').p(7, 1, 'te4').p(16, 1, 'te4');
    P.p(5, 7, 'wh').p(4, 8, 'wh').p(4, 9, 'cr0').p(5, 6, 'cr0');
    P.p(17, 17, 'te5').p(18, 16, 'te5');
    frames.push(P.c);
  }
  return { frames, fps: 0.7, fish: { x0: 5, x1: 18, y0: 8, y1: 16, surf }, screen: { x: 3, y: 4, w: 18, h: 16 }, bg: 'te3' };
}

// sudoku desk: a little writing desk under a brass lamp, a folded newspaper
// with a sudoku half filled in two inks, a coffee cup. The pencil is drawn
// live so it can tap now and then.
export function sudokuDesk() {
  const P = pen(38, 28);
  // desk top (deep enough for the paper), front, legs
  P.r(0, 4, 38, 14, 'wd4').r(0, 4, 38, 1, 'wd3').r(0, 17, 38, 1, 'wd5').r(0, 4, 1, 14, 'wd3').r(37, 4, 1, 14, 'wd2');
  P.r(0, 18, 38, 4, 'wd2').r(0, 18, 38, 1, 'wd3').r(14, 19, 10, 2, 'wd1').r(18, 19, 2, 1, 'go3');
  P.r(1, 22, 36, 1, 'ink1').r(2, 22, 2, 6, 'wd1').r(34, 22, 2, 6, 'wd1').r(2, 22, 1, 6, 'wd2').r(34, 22, 1, 6, 'wd2');
  // folded newspaper: a column of text on the left, the grid on the right
  P.r(9, 4, 20, 14, 'cr2').r(9, 4, 20, 13, 'cr1').r(9, 4, 20, 1, 'cr0');
  for (let y = 6; y < 16; y += 2) {
    P.r(10, y, 3, 1, 'mt3');
  }
  P.r(10, 5, 3, 1, 'ink2');
  const gx = 14, gy = 4;
  P.r(gx, gy, 13, 13, 'cr0');
  for (let k = 0; k < 13; k += 4) {
    P.r(gx + k, gy, 1, 13, 'ink2').r(gx, gy + k, 13, 1, 'ink2');
  }
  // printed givens, then two players' pencil marks (teal and rose)
  const marks = [[0, 0, 'ink1'], [2, 1, 'ink1'], [4, 0, 'ink1'], [7, 2, 'ink1'], [1, 4, 'ink1'], [5, 5, 'ink1'], [8, 6, 'ink1'], [3, 7, 'ink1'], [6, 8, 'ink1'],
    [1, 1, 'te2'], [3, 2, 'te2'], [6, 1, 'te2'], [0, 6, 'te2'], [4, 4, 'ro2'], [7, 4, 'ro2'], [2, 7, 'ro2'], [8, 8, 'ro2']];
  for (const [i, j, k] of marks) {
    P.p(gx + 1 + i + Math.floor(i / 3), gy + 1 + j + Math.floor(j / 3), k);
  }
  // brass lamp on the left; the bulb glows
  P.r(2, 13, 6, 2, 'mt1').r(3, 12, 4, 1, 'mt3');
  P.line(5, 11, 5, 4, 'mt3').line(5, 4, 3, 2, 'mt3');
  P.g(['..aaaa.', '.abbbbc', 'ddddddd', '..eLe..'], { a: 'go4', b: 'go2', c: 'go1', d: 'go1', e: 'go4', L: 'cr0' }, 0, 0);
  // coffee cup on a saucer
  P.r(30, 12, 7, 2, 'cr2').r(30, 12, 7, 1, 'cr1');
  P.r(31, 8, 4, 5, 'cr0').r(34, 8, 1, 5, 'cr2').r(31, 8, 4, 1, 'wd1').r(35, 9, 1, 3, 'cr1');
  return P.c;
}

export function clock() {
  const P = pen(13, 13);
  P.el(6.5, 6.5, 6, 6, 'wd1').el(6.5, 6.5, 5, 5, 'cr1').el(6.5, 6.5, 4, 4, 'cr0');
  for (const [x, y] of [[6, 2], [10, 6], [6, 10], [2, 6]]) {
    P.p(x, y, 'wd2');
  }
  return P.c;
}

export function posterBoop() {
  const P = pen(14, 18);
  P.r(0, 0, 14, 18, 'te0').r(1, 1, 12, 16, 'te1').r(1, 1, 12, 1, 'te2');
  for (let y = 2; y < 16; y += 2) {
    P.p(7, y, 'te2');
  }
  P.r(2, 5, 1, 4, 'cr0').r(11, 9, 1, 4, 'cr0').p(8, 7, 'go4').p(9, 8, 'go3');
  P.text('2P', 4, 12, 'ro3');
  P.p(1, 0, 'mt4').p(12, 0, 'mt4').p(12, 17, 'te2').p(13, 16, 'te2');
  return P.c;
}
export function posterMoon() {
  const P = pen(14, 18);
  P.r(0, 0, 14, 18, 'pu0').r(1, 1, 12, 16, 'pu1');
  P.el(8, 6, 3, 3, 'go4').el(9, 5, 2, 2, 'pu1').p(3, 3, 'cr0').p(5, 9, 'pu3').p(11, 11, 'cr1');
  P.r(1, 13, 12, 4, 'ink1').g(['k.k', 'kkk', 'kkk'], { k: 'ink0' }, 4, 10).p(7, 12, 'ink0');
  P.p(5, 11, 'go4');
  P.p(1, 0, 'mt4').p(12, 0, 'mt4');
  return P.c;
}

// shelf with books, a cassette and a trailing pothos.
export function shelf() {
  const P = pen(42, 30);
  const books = [['ro2', 9], ['te2', 10], ['go2', 8], ['lf2', 10], ['pu2', 9], ['co2', 7]];
  let bx = 3;
  books.forEach(([k, h], i) => {
    const w = i === 2 ? 3 : 2;
    P.r(bx, 14 - h, w, h, k).r(bx, 14 - h, 1, h, k.slice(0, 2) + (+k[2] + 1)).p(bx, 14 - h + 2, 'cr1');
    bx += w + (i === 3 ? 1 : 0);
  });
  P.g(['...k', '..kk', '.kk.', 'kk..'], { k: 'wd2' }, bx, 10);
  // cassette
  P.r(22, 10, 7, 4, 'mt2').r(23, 11, 5, 2, 'cr1').p(24, 11, 'ink1').p(26, 11, 'ink1');
  // pothos pot with vines
  P.r(31, 8, 7, 6, 'co2').r(31, 8, 7, 1, 'co3').r(37, 9, 1, 5, 'co1').r(32, 9, 1, 5, 'co3');
  P.g(['.l.l.', 'lLlLl', '.lql.'], { l: 'lf3', L: 'lf4', q: 'lf2' }, 32, 5);
  // plank and brackets
  P.r(0, 14, 42, 1, 'wd5').r(0, 15, 42, 2, 'wd3').r(0, 17, 42, 1, 'wd1');
  P.r(5, 18, 2, 3, 'ink2').r(35, 18, 2, 3, 'ink2').p(6, 21, 'ink2').p(36, 21, 'ink2');
  for (const [vx, len] of [[33, 9], [36, 12], [38, 6]]) {
    for (let j = 0; j < len; j++) {
      P.p(vx + (j % 4 === 3 ? 1 : 0), 15 + j, j % 3 === 0 ? 'lf4' : 'lf3');
    }
  }
  return P.c;
}

export function bookcase() {
  const P = pen(36, 62);
  P.r(0, 0, 36, 62, 'wd1').r(1, 1, 34, 60, 'wd3').r(1, 1, 34, 1, 'wd4').r(1, 1, 1, 60, 'wd4');
  const kinds = ['ro2', 'te2', 'go2', 'lf2', 'pu2', 'co2', 'nt3', 'cr2'];
  for (let s = 0; s < 4; s++) {
    const y0 = 3 + s * 14;
    P.r(3, y0, 30, 12, 'wd0');
    let x = 3, i = s * 3;
    while (x < 31) {
      const k = kinds[i % kinds.length], w = 2 + (i % 2), h = 8 + ((i * 5) % 4);
      if ((i * 7) % 11 === 3) {
        P.g(['...k', '..kk', '.kk.', 'kk..'], { k: k }, x, y0 + 8); x += 5; i++; continue;
      }
      P.r(x, y0 + 12 - h, w, h, k).p(x, y0 + 12 - h, 'cr1');
      x += w; i++;
    }
    P.r(2, y0 + 12, 32, 2, 'wd4').r(2, y0 + 13, 32, 1, 'wd2');
  }
  P.r(1, 59, 34, 3, 'wd2').r(1, 61, 34, 1, 'ink1');
  return P.c;
}

// an upright piano in plum with gold candle sconces, a sheet on the stand and a vase on the lid
export function piano() {
  const P = pen(40, 36);
  // vase of flowers on the lid
  P.r(31, 1, 3, 4, 'ink1').r(32, 2, 1, 2, 'te3').p(31, 0, 'ro3').p(33, 0, 'go4').p(32, 0, 'lf3').p(30, 1, 'lf3');
  // lid
  P.r(0, 4, 40, 3, 'ink1').r(1, 4, 38, 2, 'pu2').r(1, 4, 38, 1, 'pu3');
  // upper case with the music stand and a sheet
  P.r(0, 7, 40, 13, 'ink1').r(1, 7, 38, 12, 'pu1').r(1, 7, 1, 12, 'pu2');
  P.r(4, 8, 32, 10, 'pu0').r(5, 9, 30, 8, 'pu1');
  P.r(13, 8, 14, 8, 'cr0').r(13, 15, 14, 1, 'cr2');
  for (const y of [10, 12, 14]) {
    P.r(14, y, 12, 1, 'mt3');
  }
  P.p(16, 9, 'ink1').p(17, 9, 'ink1').p(19, 11, 'ink1').p(22, 13, 'ink1').p(24, 11, 'ink1').p(24, 10, 'ink1');
  P.r(11, 16, 18, 1, 'pu3').r(11, 17, 18, 1, 'pu0');
  P.r(6, 10, 2, 3, 'go2').p(6, 9, 'go4').r(32, 10, 2, 3, 'go2').p(33, 9, 'go4');
  // key slip and keys
  P.r(0, 19, 40, 2, 'ink1').r(1, 19, 38, 1, 'pu3');
  P.r(1, 21, 38, 3, 'cr0').r(1, 23, 38, 1, 'cr2');
  for (let x = 4; x < 38; x += 3) {
    P.r(x, 21, 1, 3, 'cr2');
  }
  for (const x of [3, 6, 12, 15, 18, 24, 27, 33, 36]) {
    P.r(x, 21, 2, 2, 'ink1');
  }
  P.r(0, 21, 1, 3, 'ink1').r(39, 21, 1, 3, 'ink1');
  // lower case, panels, pedals and feet
  P.r(0, 24, 40, 10, 'ink1').r(1, 24, 38, 9, 'pu1').r(1, 24, 38, 1, 'pu2');
  P.r(4, 26, 14, 5, 'pu0').r(22, 26, 14, 5, 'pu0').r(5, 27, 12, 3, 'pu1').r(23, 27, 12, 3, 'pu1');
  P.r(16, 32, 2, 1, 'go3').r(19, 32, 2, 1, 'go3').r(22, 32, 2, 1, 'go3');
  P.r(1, 34, 4, 2, 'ink1').r(35, 34, 4, 2, 'ink1');
  return P.c;
}

export function vending(f = 0) {
  const P = pen(30, 56);
  P.r(0, 0, 30, 55, 'co1').r(1, 1, 28, 53, 'co2').r(1, 1, 28, 1, 'co3').r(1, 1, 2, 53, 'co3').r(27, 2, 2, 52, 'co1');
  P.r(4, 3, 22, 7, 'cr0').r(4, 9, 22, 1, 'cr2').text('SNACK', 5, 4, 'co1');
  P.r(3, 11, 18, 31, 'ink1').r(4, 12, 16, 29, 'mt5');
  const snacks = ['ro3', 'go3', 'lf3', 'te3', 'pu3', 'co3', 'go4', 'ro2'];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const k = snacks[(r * 3 + c * 5) % snacks.length];
      P.r(5 + c * 4, 13 + r * 7, 3, 5, k).p(5 + c * 4, 13 + r * 7, 'cr0');
    }
    P.r(4, 18 + r * 7, 16, 1, 'mt3');
  }
  P.line(16, 13, 12, 22, 'wh').line(18, 14, 15, 20, 'wh');
  if (f) {
    P.r(4, 12, 16, 1, 'mt4');
  }
  P.r(22, 12, 5, 29, 'mt2').r(22, 12, 5, 1, 'mt3').r(23, 14, 3, 3, f ? 'te4' : 'te5');
  for (let r = 0; r < 4; r++) {
    P.p(23, 19 + r * 3, 'mt4').p(25, 19 + r * 3, 'mt4');
  }
  P.r(23, 32, 3, 1, 'ink1').r(23, 36, 3, 3, 'mt1');
  P.r(4, 44, 18, 7, 'ink1').r(5, 45, 16, 3, 'mt2').r(5, 45, 16, 1, 'mt3');
  P.r(0, 55, 30, 1, 'ink1');
  return P.c;
}

export function sofa() {
  const P = pen(46, 28);
  P.r(4, 1, 38, 12, 'te1').r(5, 1, 36, 11, 'te2').r(5, 1, 36, 1, 'te3').r(5, 2, 1, 10, 'te3');
  P.r(23, 3, 1, 9, 'te1');
  P.r(4, 11, 38, 8, 'te3').r(4, 11, 38, 1, 'te4').r(23, 11, 1, 8, 'te2').r(4, 18, 38, 1, 'te2');
  P.r(4, 19, 38, 4, 'te1').r(4, 19, 38, 1, 'te2');
  for (const ax of [0, 40]) {
    P.r(ax, 6, 6, 17, 'te1').r(ax + 1, 6, 4, 16, ax ? 'te2' : 'te3').r(ax + 1, 6, 4, 1, 'te4').r(ax, 5, 6, 1, 'te1');
  }
  P.r(1, 5, 4, 1, 'te1').r(41, 5, 4, 1, 'te1');
  P.g(['.rrrr.', 'rRRrrq', 'rRrrrq', 'rrrrrq', '.qqqq.'], { r: 'ro3', R: 'ro4', q: 'ro2' }, 8, 6);
  P.g(['.gggg.', 'gGggg', 'gGgggh', 'gggggh', '.hhhh.'], { g: 'go3', G: 'go4', h: 'go2' }, 31, 7);
  P.r(4, 23, 38, 1, 'ink1').r(5, 24, 3, 3, 'wd1').r(38, 24, 3, 3, 'wd1');
  return P.c;
}

export function sideTable() {
  const P = pen(16, 22);
  P.el(8, 10, 7, 3, 'wd2').el(8, 9, 7, 3, 'wd4').r(4, 8, 6, 1, 'wd5');
  P.r(7, 13, 2, 6, 'wd2').p(7, 13, 'wd3').r(4, 19, 8, 2, 'wd1').r(4, 21, 8, 1, 'ink1');
  // mug
  P.r(6, 3, 4, 5, 'cr0').r(9, 3, 1, 5, 'cr2').r(6, 3, 4, 1, 'wd1').r(6, 5, 4, 1, 'ro2').r(10, 4, 1, 3, 'cr1');
  return P.c;
}

export function floorLamp() {
  const P = pen(14, 46);
  P.g(['...aaaaaaa..', '..abbbbbbbc.', '..abbbbbbbc.', '.abbbbbbbbbc', '.abbbbbbbbbc', 'abbbbbbbbbbbc', 'ddddddddddddd', '...eeLLLee...'],
    { a: 'go3', b: 'go2', c: 'go1', d: 'go1', e: 'go4', L: 'cr0' }, 0, 0);
  P.r(6, 8, 2, 34, 'mt2').p(6, 9, 'mt3').r(6, 10, 1, 32, 'mt3');
  P.el(7, 43, 4, 1, 'mt1').r(4, 42, 6, 1, 'mt3').r(3, 45, 8, 1, 'ink1');
  return P.c;
}

export function catBed() {
  const P = pen(24, 12);
  P.el(12, 6, 11, 5, 'ro1').el(12, 5, 10, 4, 'ro3').el(12, 6, 8, 3, 'ro2').r(5, 2, 10, 1, 'ro4');
  P.r(3, 10, 18, 1, 'ink1');
  return P.c;
}

export function beanbag() {
  const P = pen(24, 18);
  P.el(12, 10, 11, 7, 'go1').el(12, 9, 10, 6, 'go3').el(10, 7, 6, 3, 'go4').el(14, 12, 7, 3, 'go2');
  P.line(8, 11, 13, 10, 'go2');
  return P.c;
}

export function umbrellaStand() {
  const P = pen(12, 26);
  P.g(['.hh..', 'h..h.', '...h.', '...hu', '...uu', '..uUu', '..uUu', '..uuu', '..uUu', '..uu.', '..uU.', '...u.', '...u.'],
    { h: 'wd2', u: 'pu2', U: 'pu3' }, 2, 0);
  P.r(1, 13, 10, 12, 'mt2').r(1, 13, 10, 2, 'mt4').r(2, 14, 8, 1, 'ink1').r(1, 15, 2, 10, 'mt3').r(9, 15, 2, 10, 'mt1').r(1, 25, 10, 1, 'ink1');
  P.r(1, 19, 10, 1, 'mt1');
  return P.c;
}

// monstera in a terracotta pot, two sway frames.
export function monstera(f = 0) {
  const P = pen(26, 34);
  const leaves = [[6, 9, -1], [19, 7, 1], [12, 4, 0], [4, 16, -1], [21, 15, 1], [13, 11, 0]];
  for (const [lx, ly] of leaves) {
    P.line(13, 24, lx + (ly < 10 ? f : 0), ly + 2, 'lf1');
  }
  leaves.forEach(([lx, ly, d], n) => {
    const x0 = lx + (ly < 10 ? f : 0);
    P.el(x0, ly, 5, 3, 'lf1').el(x0, ly, 4, 2, 'lf3').r(x0 - 3, ly - 2, 4, 1, 'lf4').p(x0 - 4, ly - 1, 'lf4');
    P.r(x0 - 3, ly + 1, 7, 1, 'lf2');
    // splits
    P.clr(x0 + (d >= 0 ? 2 : -3), ly - 1, 1, 1).clr(x0 + (d >= 0 ? 3 : -4), ly + 1, 1, 1);
    if (n % 2) {
      P.clr(x0 - 1, ly + 2, 1, 1);
    }
    P.line(x0 - 3, ly, x0 + 3, ly, 'lf2');
  });
  P.r(7, 23, 12, 2, 'co3').r(7, 23, 12, 1, 'co4').r(8, 25, 10, 8, 'co2').r(8, 25, 2, 8, 'co3').r(16, 25, 2, 8, 'co1').r(8, 28, 10, 1, 'co1');
  P.r(9, 33, 8, 1, 'ink1');
  return P.c;
}

export function snakePlant(f = 0) {
  const P = pen(14, 26);
  const blades = [[4, 3, 'lf3'], [7, 0, 'lf2'], [10, 4, 'lf3'], [6, 6, 'lf4']];
  for (const [bx, top, k] of blades) {
    const x0 = bx + (top < 4 ? f : 0);
    P.r(x0, top + 1, 2, 16 - top, k).p(x0, top, k).p(x0 + 1, top + 4, 'go3').p(x0, top + 9, 'lf1');
  }
  P.r(2, 16, 10, 1, 'cr0').r(2, 17, 10, 8, 'cr1').r(2, 17, 2, 8, 'cr0').r(10, 17, 2, 8, 'cr2').r(3, 25, 8, 1, 'ink1');
  return P.c;
}

// *-*-*-*-*-*-*-*-*-*-*-* player *-*-*-*-*-*-*-*-*-*-*-*
// An original little visitor in a mustard beanie, rose scarf and teal raincoat.
const PK = {
  k: 'ink1', o: 'go1', p: 'cr2', P: 'cr0', h: 'go3', H: 'go4', b: 'go2', R: 'go1',
  a: 'wd1', A: 'wd2', s: 'wd5', S: 'wd4', e: 'ink0', C: 'ro3', c: 'go2', m: 'ro2',
  f: 'ro2', F: 'ro3', g: 'ro1', t: 'te3', T: 'te4', u: 'te2', v: 'te1',
  n: 'nt1', N: 'nt2', w: 'wd1', W: 'wd2', y: 'go3', r: 'co1', Q: 'co3', q: 'co2'
};
const HAT = [
  '.......PP.......',
  '......pPPp......',
  '....ohhpphho....',
  '...ohHHhhhhho...',
  '..ocRcRcRcRcRo..',
  '..oRcRcRcRcRco..'
];
const FRONT_HEAD = [
  '.kaaaaaaaaaaaak.',
  '.kaaasssssssaak.',
  '.kassssssssssak.',
  '.kassessssessak.',
  '.kasCessssesCak.',
  '.kasssssmssssak.',
  '..kSssssssssSk..'
];
const BLINK_HEAD = FRONT_HEAD.slice();
BLINK_HEAD[3] = '.kassssssssssak.';
BLINK_HEAD[4] = '.kasCSsssSsCak.';
const FRONT_BODY = [
  '..kfFFfffffffk..',
  '.kTttfftttttuuk.',
  '.kTttfgtytttuuk.',
  '.kTttgftytttuuk.',
  '.kTtttgtytttuuk.',
  '.ksttttytttttSk.',
  '..kvvvvvvvvvvk..'
];
const BACK_HEAD = [
  '.kaaaaaaaaaaaak.',
  '.kaAaaaaaaaaaak.',
  '.kaAAaaaaaaaaak.',
  '.kaaaaaaaaaaaak.',
  '.kaaaaaaaaaaaak.',
  '..kaaaaaaaaaak..',
  '..kaaaaaaaaaak..'
];
const BACK_BODY = [
  '..kfFFffffgffk..',
  '.kTtrQQQQQQrtuk.',
  '.kTtrqqqqqqrtuk.',
  '.kTtrqqyyqqrtuk.',
  '.kTtrqqqqqqrtuk.',
  '.kstrrrrrrrrtSk.',
  '..kvvvvvvvvvvk..'
];
const SIDE_HAT = [
  '........PP......',
  '.......pPPp.....',
  '.....ohhpphho...',
  '....ohHHhhhhho..',
  '...ocRcRcRcRco..',
  '...oRcRcRcRcRo..'
];
const SIDE_HEAD = [
  '...kaaaaaaaaaak.',
  '..ksssaaaaaaaak.',
  '..kssssaasSaaak.',
  '.ksesssaaSsaaak.',
  'kSssCssaaaaaak..',
  '.ksmssaaaaaak...',
  '..kSsssaaak.....'
];
const SIDE_BLINK = [
  '...kaaaaaaaaaak.',
  '..ksssaaaaaaaak.',
  '..kssssaasSaaak.',
  '.ksSsssaaSsaaak.',
  'kSssCssaaaaaak..',
  '.ksmssaaaaaak...',
  '..kSsssaaak.....'
];
const SIDE_BODY = [
  '...kfFFfffgk....',
  '...kTttttuuk....',
  '...kTttuttuk....',
  '...kTttuttuk....',
  '...kTttuttuk....',
  '...kTttsttuk....',
  '...kvvvvvvvk....'
];
const SIDE_BODY_A = [
  '...kfFFfffgk....',
  '...kTttttuuk....',
  '...kTtutttuk....',
  '...kTuttttuk....',
  '...ksTtttttk....',
  '...kTtttttuk....',
  '...kvvvvvvvk....'
];
const SIDE_BODY_B = [
  '...kfFFfffgk....',
  '...kTttttuuk....',
  '...kTttttutk....',
  '...kTtttttuk....',
  '...kTtttttsk....',
  '...kTttttttk....',
  '...kvvvvvvvk....'
];
const LEG = {
  down: ['.knnk', '.knnk', 'kWwwk', 'kkkkk'],
  up: ['.knnk', 'kWwwk', 'kkkkk', '.....']
};
function legsFront(l, r) {
  const L = LEG[l], R = LEG[r].map(s => s.split('').reverse().join('').replace('wwW', 'Www'));
  return [0, 1, 2, 3].map(i => '..' + L[i] + '..' + R[i] + '..');
}
// what sits above the face: the beanie, or the visitor's own hair
const NO_HAT = ['................', '................', '................'];
const B_TOPS = {
  beanie: { front: HAT, back: HAT, side: SIDE_HAT },
  short: {
    front: [...NO_HAT, '....kkkkkkkk....', '...kaAAaaaaak...', '..kaAaaaaaaaak..'],
    back: [...NO_HAT, '....kkkkkkkk....', '...kaAAaaaaak...', '..kaAaaaaaaaak..'],
    side: [...NO_HAT, '.....kkkkkkk....', '....kaAAaaaak...', '...kaAaaaaaaak..']
  },
  cap: {
    front: ['................', '................', '.....kkkkkk.....', '....kHHhhhhk....', '...kHhhhhhhhk...', '..kkbbbbbbbbkk..'],
    back: ['................', '................', '.....kkkkkk.....', '....kHhhhhhk....', '...kHhhhhhhhk...', '..kRhhbbbbhhRk..'],
    side: ['................', '................', '......kkkkkk....', '.....kHHhhhhk...', '....kHhhhhhhhk..', 'kbbbbkhhhhhhhk..']
  },
  curly: {
    front: ['................', '....kk.kk.kk....', '...kAakAakAak...', '..kaAaaAaaAaak..', '.kAaaAaaaaAaaAk.', '.kaaAaaaaAaaaak.'],
    back: ['................', '....kk.kk.kk....', '...kAakAakAak...', '..kaAaaAaaAaak..', '.kAaaAaaaAaaAak.', '.kaaAaaaaAaaaak.'],
    side: ['................', '.....kk.kk.k....', '....kAakAakAk...', '...kaAaaAaaAak..', '..kAaaAaaaAaaak.', '..kaaAaaaaAaaak.']
  }
};
const SIDE_LEGS = {
  stand: ['....knnnnk......', '....knnnnk......', '...kWwwwwk......', '...kkkkkkk......'],
  a: ['...kNNk.knnk....', '..kNNk...knnk...', '.kWwwk...kWwk...', '.kkkkk...kkkk...'],
  b: ['...knnk.kNNk....', '..knnk...kNNk...', '.kWwwk...kWwk...', '.kkkkk...kkkk...']
};
export function playerFrames(keys = PK, style = 'beanie') {
  const mk = rows => {
    const P = pen(16, 24); P.g(rows, keys); return P.c;
  };
  const top = B_TOPS[style] || B_TOPS.beanie;
  const front = (head, legs) => mk([...top.front, ...head, ...FRONT_BODY, ...legs]);
  const back = legs => mk([...top.back, ...BACK_HEAD, ...BACK_BODY, ...legs]);
  const side = (head, legs, body = SIDE_BODY) => mk([...top.side, ...head, ...body, ...legs]);
  const stand = legsFront('down', 'down'), wa = legsFront('up', 'down'), wb = legsFront('down', 'up');
  const F = {
    down: [front(FRONT_HEAD, stand), front(FRONT_HEAD, wa), front(FRONT_HEAD, stand), front(FRONT_HEAD, wb)],
    up: [back(stand), back(wa), back(stand), back(wb)],
    left: [side(SIDE_HEAD, SIDE_LEGS.stand), side(SIDE_HEAD, SIDE_LEGS.a, SIDE_BODY_A), side(SIDE_HEAD, SIDE_LEGS.stand), side(SIDE_HEAD, SIDE_LEGS.b, SIDE_BODY_B)],
    blinkDown: front(BLINK_HEAD, stand),
    blinkLeft: side(SIDE_BLINK, SIDE_LEGS.stand)
  };
  const SIT_LEGS = ['..knnnnnk.......', '..kWwkkkk.......', '..kkk...........', '................'];
  F.sitLeft = side(SIDE_HEAD, SIT_LEGS);
  F.sitRight = flipX(F.sitLeft);
  F.right = F.left.map(flipX);
  F.blinkRight = flipX(F.blinkLeft);
  return F;
}

// *-*-*-*-*-*-*-*-*-*-*-* girl *-*-*-*-*-*-*-*-*-*-*-*
// A second visitor on the boy's exact grid and frame set: brown 60s volume
// hair with a headband and flipped ends, a puff-sleeve blouse with a little
// bow, an A-line skirt, white socks and Mary Jane flats.
const GK = {
  K: 'wd0', k: 'ink1', h: 'wd2', H: 'wd3', d: 'wd1', b: 'ro3', s: 'wd5', S: 'wd4', e: 'ink0', C: 'ro4', m: 'co2',
  w: 'cr1', W: 'cr2', p: 'cr0', r: 'ro2', R: 'ro2', Q: 'ro3', q: 'ro1', t: 'mt5', n: 'ink1', N: 'ink2'
};
const G_FRONT_HEAD = [
  '....KKKKKKKK....',
  '...KHHHhhhhhK...',
  '..KHHhhhhhhhhK..',
  '..KHhhhhhhhhdK..',
  '.KHhhhhhhhhhhdK.',
  '.KhbbbbbbbbbbdK.',
  '.KhhhsssssshhdK.',
  '.KhhsssssssshdK.',
  '.KhssessssesshK.',
  '.KhsCessssesChK.',
  '.KhssssmssssshK.',
  '.KhdssssssssdhK.',
  '.KhdKSkssk.KdhK.'
];
const G_BLINK = [
  '....KKKKKKKK....',
  '...KHHHhhhhhK...',
  '..KHHhhhhhhhhK..',
  '..KHhhhhhhhhdK..',
  '.KHhhhhhhhhhhdK.',
  '.KhbbbbbbbbbbdK.',
  '.KhhhsssssshhdK.',
  '.KhhsssssssshdK.',
  '.KhsssssssssshK.',
  '.KhsCSssssSCshK.',
  '.KhssssmssssshK.',
  '.KhdssssssssdhK.',
  '.KhdKSkssk.KdhK.'
];
const G_FRONT_BODY = [
  'HhhKppwrrwppKhhH',
  'KKKkppwwwwppkKKK',
  '...kSWwwwwWSk...',
  '...ksWwwwwWsk...',
  '...kqRRRRRRqk...',
  '..kqRQRRRRRRqk..',
  '.kqRQRRRRRRRRqk.',
  '.kqqqqqqqqqqqqk.'
];
const G_BACK_HEAD = [
  '....KKKKKKKK....',
  '...KHHHhhhhhK...',
  '..KHHhhhhhhhhK..',
  '..KHhhhhhhhhdK..',
  '.KHhhhhhhhhhhdK.',
  '.KhbbbbbbbbbbdK.',
  '.KhhhhhhhhhhhdK.',
  '.KhHhhhhhhhhhdK.',
  '.KhHhhhhhhhhhdK.',
  '.KhhhhhhhhhhhdK.',
  '.KhhhhhhhhhhhdK.',
  '.KhdhhhhhhhhdhK.',
  '.KhdKdhhhhdKdhK.'
];
const G_BACK_BODY = [
  'HhhKppwwwwppKhhH',
  'KKKkppwwwwppkKKK',
  '...kSWwwwwWSk...',
  '...ksWwrrwWsk...',
  '...kqRRRRRRqk...',
  '..kqRQRRRRRRqk..',
  '.kqRQRRRRRRRRqk.',
  '.kqqqqqqqqqqqqk.'
];
const G_SIDE_HEAD = [
  '.....KKKKKKK....',
  '....KHHHhhhhK...',
  '...KHHhhhhhhhK..',
  '...KHhhhhhhhhdK.',
  '..KHhhhhhhhhhhdK',
  '..KhbbbbbbhhhhdK',
  '..KssshhhhhhhhdK',
  '.KssssshhhhhhhdK',
  '.KsesssshhhhhhdK',
  'KSsCsssshhhhhhdK',
  '.KsmsssshhhhhhdK',
  '..KsssKdhhhhhhK.',
  '...KssKdhhhhhdK.'
];
const G_SIDE_BLINK = [
  '.....KKKKKKK....',
  '....KHHHhhhhK...',
  '...KHHhhhhhhhK..',
  '...KHhhhhhhhhdK.',
  '..KHhhhhhhhhhhdK',
  '..KhbbbbbbhhhhdK',
  '..KssshhhhhhhhdK',
  '.KssssshhhhhhhdK',
  '.KsSsssshhhhhhdK',
  'KSsCsssshhhhhhdK',
  '.KsmsssshhhhhhdK',
  '..KsssKdhhhhhhhK',
  '...KssKdhhhhhhHK'
];
const G_SIDE_BODY = [
  '....Kwwppwk.KhhH',
  '....KwWppWk..KKK',
  '....KwWsWWk.....',
  '....KwwwwWk.....',
  '....KQRRRqk.....',
  '...KQRRRRRqk....',
  '..KQRRRRRRRqk...',
  '..KqqqqqqqqqK...'
];
const G_SIT_BOTTOM = [
  '...KQRRRRqk.....',
  '.KQRRRRRRRqk....',
  '.KqqqqqqqqqK....',
  '.KssK...........',
  '.KttK...........',
  'KNnnK...........',
  '................'
];
const G_SIDE_LEGS = {
  stand: ['.....kssk.......', '.....kttk.......', '....kNnnk.......'],
  a: ['....ksk.ksk.....', '...ktk...ktk....', '..kNnk...kNnk...'],
  b: ['.....kskksk.....', '....ktkktk......', '...kNnkkNnk.....']
};
const G_LEG = { down: ['kssk', 'kttk', 'kNnk'], up: ['kttk', 'kNnk', '....'] };
// hair styles: head rows (front, blink, back, side, side blink) and the two
// shoulder rows where loose hair falls; the face rows are shared
const blinkOf = rows => rows.map((r, j) => (j === 8 ? r.replace(/e/g, 's') : j === 9 ? r.replace(/Ce/, 'CS').replace(/eC/, 'SC') : r));
const sideBlinkOf = rows => rows.map((r, j) => (j === 8 ? r.replace('e', 'S') : r));
const G_FACE = G_FRONT_HEAD.slice(6);
const G_LONG_FRONT = [
  '.....KKKKKK.....',
  '...KKhhhdhhKK...',
  '..KhhhhhdHhhhK..',
  '.KhhhhhdhHhhhhK.',
  '.KhhhhhdhhHhhhK.',
  '.KhhhhdsshhhhdK.',
  ...G_FACE
];
const G_LONG_SIDE = [
  '.....KKKKKKK....',
  '....KhhhhhhHK...',
  '...KhhhhhhhHhK..',
  '...KhhhhhhhhHdK.',
  '..KhhhhhhhhhhhdK',
  '..KhhhhhhhhhhhdK',
  ...G_SIDE_HEAD.slice(6, 11),
  '..KsssKdhhhhhhdK',
  '...KssKdhhhhhhdK'
];
const G_BUN_FRONT = [
  '......KKKK......',
  '.....KHhhdK.....',
  '.....KhhhdK.....',
  '....KKbbbbKK....',
  '...KHHhhhhhhK...',
  '..KHhhhhhhhhdK..',
  '..KhhsssssshdK..',
  '..KhssssssssdK..',
  '..KssessssessK..',
  '..KsCessssesCK..',
  '..KssssmsssssK..',
  '...KssssssssK...',
  '....KSkssk.K....'
];
const G_BUN_SIDE = [
  '.........KKKK...',
  '........KHhhdK..',
  '........KhhhdK..',
  '.......KbbbbK...',
  '....KKKhhhhhK...',
  '...KHhhhhhhhhK..',
  '..KssshhhhhhhdK.',
  '.KssssshhhhhhdK.',
  '.KsesssshhhhhdK.',
  'KSsCsssshhhhhdK.',
  '.KsmssssshhhdK..',
  '..KsssKKdhhdK...',
  '...KssK.KKKK....'
];
const G_BOB_FRONT = G_FRONT_HEAD.map((r, j) => (j === 5 ? '.KhhhhhhhhhhhdK.' : j === 6 ? '.KhhhhhhhhhhhdK.' : j === 12 ? '..KKKSkssk.KKK..' : r));
const G_BOB_SIDE = G_SIDE_HEAD.map((r, j) => (j === 5 ? '..KhhhhhhhhhhhdK' : j === 11 ? '..KsssKdhhhhhdK.' : j === 12 ? '...KssKKKKKKK...' : r));
const G_HAIR = {
  bob: {
    front: G_BOB_FRONT, blink: blinkOf(G_BOB_FRONT),
    back: G_BACK_HEAD.map((r, j) => (j === 5 ? '.KhhhhhhhhhhhdK.' : j === 12 ? '..KKKKKKKKKKKK..' : r)),
    side: G_BOB_SIDE, sideBlink: sideBlinkOf(G_BOB_SIDE),
    frontBody: ['...KppwrrwppK...', '...kppwwwwppk...', ...G_FRONT_BODY.slice(2)],
    backBody: ['...KppwwwwppK...', '...kppwwwwppk...', ...G_BACK_BODY.slice(2)],
    sideBody: ['....Kwwppwk.....', '....KwWppWk.....', ...G_SIDE_BODY.slice(2)],
    sway: false
  },
  flip: {
    front: G_FRONT_HEAD, blink: G_BLINK, back: G_BACK_HEAD, side: G_SIDE_HEAD, sideBlink: G_SIDE_BLINK,
    frontBody: G_FRONT_BODY, backBody: G_BACK_BODY, sideBody: G_SIDE_BODY, sway: true
  },
  long: {
    front: G_LONG_FRONT, blink: blinkOf(G_LONG_FRONT),
    back: G_BACK_HEAD.map((r, j) => (j === 5 ? '.KhhhhhhhhhhhdK.' : j === 12 ? '.KhhhhhhhhhhhhK.' : r)),
    side: G_LONG_SIDE, sideBlink: sideBlinkOf(G_LONG_SIDE),
    frontBody: ['KhhKppwrrwppKhhK', 'KhhkppwwwwppkhhK', 'KhdkSWwwwwWSkdhK', '.KKksWwwwwWskKK.', ...G_FRONT_BODY.slice(4)],
    backBody: ['KhhhhhhhhhhhhhhK', 'KhhhhhhhhhhhhhdK', '...kShhhhhhSk...', '...ksKhhhhKsk...', ...G_BACK_BODY.slice(4)],
    sideBody: ['....KwwppwkKhhdK', '....KwWppWkKhdK.', '....KwWsWWk.KK..', ...G_SIDE_BODY.slice(3)],
    sway: true
  },
  bun: {
    front: G_BUN_FRONT, blink: blinkOf(G_BUN_FRONT),
    back: ['......KKKK......', '.....KHhhdK.....', '.....KhhhdK.....', '....KKbbbbKK....', '...KHHhhhhhhK...', '..KHhhhhhhhhdK..', '..KhhhhhhhhhdK..', '..KhHhhhhhhhdK..', '..KhHhhhhhhhdK..', '..KhhhhhhhhhdK..', '..KhhhhhhhhhdK..', '...KdhhhhhhdK...', '.....KSssSK.....'],
    side: G_BUN_SIDE, sideBlink: sideBlinkOf(G_BUN_SIDE),
    frontBody: ['...KppwrrwppK...', '...kppwwwwppk...', ...G_FRONT_BODY.slice(2)],
    backBody: ['...KppwwwwppK...', '...kppwwwwppk...', ...G_BACK_BODY.slice(2)],
    sideBody: ['....Kwwppwk.....', '....KwWppWk.....', ...G_SIDE_BODY.slice(2)],
    sway: false
  }
};

// *-*-*-*-*-*-*-*-*-*-*-* avatars *-*-*-*-*-*-*-*-*-*-*-*
// An avatar is five choices, sent between friends as 'body.hair.colour.skin.outfit'.
// Frames are drawn straight from the text grids with a key map per avatar, so
// every combination is clean palette pixels.
export const AVATAR = {
  hair: { girl: ['flip', 'long', 'bun', 'bob'], boy: ['beanie', 'short', 'curly', 'cap'] },
  // [highlight, base, shade]
  hairColor: {
    brown: ['wd3', 'wd2', 'wd1'], black: ['mt1', 'ink2', 'ink1'], blonde: ['go4', 'go3', 'go2'],
    ginger: ['co3', 'co2', 'co1'], pink: ['ro4', 'ro3', 'ro2'], lilac: ['pu3', 'pu2', 'pu1'],
    white: ['cr0', 'mt4', 'mt3'], blue: ['nt4', 'nt3', 'nt2']
  },
  // [light, shade]
  skin: [['wd6', 'wd5'], ['wd5', 'wd4'], ['wd4', 'wd3'], ['wd3', 'wd2'], ['wd2', 'wd1']],
  outfit: { rose: 'ro', teal: 'te', leaf: 'lf', lilac: 'pu', gold: 'go', night: 'nt', coral: 'co', grey: 'mt' },
  item: ['none', 'balloon', 'puppy', 'flower', 'icecream']
};
export const DEFAULT_AVATAR = { girl: 'girl.flip.brown.1.rose', boy: 'boy.beanie.brown.1.teal' };
export function parseAvatar(v) {
  if (typeof v !== 'string' || v.length > 48) {
    return null;
  }
  const [body, hair, hc, skin, fit, item = 'none', extra] = v.split('.');
  const sk = Number(skin);
  if (extra !== undefined || !AVATAR.hair[body] || !AVATAR.hair[body].includes(hair) || !AVATAR.hairColor[hc] || !Number.isInteger(sk) || !AVATAR.skin[sk] || !AVATAR.outfit[fit] || !AVATAR.item.includes(item)) {
    return null;
  }
  return { body, hair, hc, skin: sk, fit, item };
}
export const avatarKey = a => [a.body, a.hair, a.hc, a.skin, a.fit, a.item || 'none'].join('.');
const SCARF = { ro: 'te', te: 'ro', lf: 'ro', pu: 'te', go: 'ro', nt: 'ro', co: 'te', mt: 'ro' };
export function avatarFrames(v) {
  const a = parseAvatar(v) || parseAvatar(DEFAULT_AVATAR.girl);
  const [hi, base, shade] = AVATAR.hairColor[a.hc], [sk, sks] = AVATAR.skin[a.skin], f = AVATAR.outfit[a.fit];
  if (a.body === 'boy') {
    const sc = SCARF[f], hat = f === 'go' ? 'ro' : 'go';
    // the boy's hair sits a step darker; black stays off the ink outline
    const [ha, hA] = shade === 'ink1' ? [base, hi] : [shade, base];
    return playerFrames({
      ...PK, a: ha, A: hA, s: sk, S: sks,
      T: f + 4, t: f + 3, u: f + 2, v: f + 1, F: sc + 3, f: sc + 2, g: sc + 1,
      H: hat + 4, h: hat + 3, b: hat + 2, c: hat + 2, R: hat + 1, o: hat + 1
    }, a.hair);
  }
  return girlFrames({ ...GK, H: hi, h: base, d: shade, s: sk, S: sks, Q: f + 3, R: f + 2, q: f + 1, b: f + 3, r: f + 2 }, a.hair);
}

// a step: the hair flips lift a pixel and the hem swings a pixel
function bounce(rows, hem, sway = true) {
  const out = rows.map(r => r.split(''));
  for (let j = 10; j < (sway ? 14 : 10); j++) {
    for (const i of [0, 1, 2, 3, 12, 13, 14, 15]) {
      out[j][i] = rows[j + 1][i];
    }
  }
  for (const j of [19, 20]) {
    const src = rows[j];
    out[j] = (hem > 0 ? '.' + src.slice(0, 15) : src.slice(1) + '.').split('');
  }
  return out.map(r => r.join(''));
}
export function girlFrames(keys = GK, style = 'flip') {
  const mk = rows => {
    const P = pen(16, 24); P.g(rows, keys); return P.c;
  };
  const H = G_HAIR[style] || G_HAIR.flip;
  const sway = (rows, hem) => (hem ? bounce(rows, hem, H.sway) : rows);
  const legs = (l, r) => [0, 1, 2].map(i => '....' + G_LEG[l][i] + G_LEG[r][i] + '....');
  const stand = legs('down', 'down'), wa = legs('up', 'down'), wb = legs('down', 'up');
  const front = (head, lg, hem = 0) => mk(sway([...head, ...H.frontBody, ...lg], hem));
  const back = (lg, hem = 0) => mk(sway([...H.back, ...H.backBody, ...lg], hem));
  const side = (head, lg, hem = 0) => mk(sway([...head, ...H.sideBody, ...lg], hem));
  const F = {
    down: [front(H.front, stand), front(H.front, wa, 1), front(H.front, stand), front(H.front, wb, -1)],
    up: [back(stand), back(wa, 1), back(stand), back(wb, -1)],
    left: [side(H.side, G_SIDE_LEGS.stand), side(H.side, G_SIDE_LEGS.a, 1), side(H.side, G_SIDE_LEGS.stand), side(H.side, G_SIDE_LEGS.b, -1)],
    blinkDown: front(H.blink, stand),
    blinkLeft: side(H.sideBlink, G_SIDE_LEGS.stand),
    sitLeft: mk([...H.side, ...H.sideBody.slice(0, 4), ...G_SIT_BOTTOM])
  };
  F.right = F.left.map(flipX);
  F.blinkRight = flipX(F.blinkLeft);
  F.sitRight = flipX(F.sitLeft);
  return F;
}

// *-*-*-*-*-*-*-*-*-*-*-* cat *-*-*-*-*-*-*-*-*-*-*-*
// A ginger tabby that naps on its cushion. Frames: sleep a/b (breathing),
// tail flick, sitting up (awake), stretch.
const CK = { K: 'wd1', o: 'co3', O: 'co4', q: 'co2', Q: 'co1', c: 'cr1', C: 'cr0', e: 'ink0', w: 'wd1', n: 'ro3' };
const CAT = {
  sleepA: [
    '......................',
    '......................',
    '..K...K...............',
    '.KnK.KnK....KKKKKK....',
    '.KOOKOOK..KKOOqOOqKK..',
    'KOOOOOOOKKOOooqoooqooK',
    'KOwwOOwwKOoooqoooqoooK',
    'KOOOnOOOOooooqoooqooqK',
    '.KOcccOOoooooooooooqqK',
    '..KcccQQQQQQQQQQQQqqqK',
    '..KCCcoqooqooqooooqqK.',
    '...KKKKKKKKKKKKKKKKK..',
    '......................',
    '......................'
  ],
  flick: [
    '......................',
    '......................',
    '..K...K...............',
    '.KnK.KnK....KKKKKK....',
    '.KOOKOOK..KKOOqOOqKK..',
    'KOOOOOOOKKOOooqoooqooK',
    'KOwwOOwwKOoooqoooqoooK',
    'KOOOnOOOOooooqoooqooqK',
    '.KOcccOOoooooooooooqqK',
    '..KCCcQQQQQQQQQQQQqqqK',
    '...KcoqooqooqooooqqK..',
    '...KKKKKKKKKKKKKKKKK..',
    '......................',
    '......................'
  ],
  sit: [
    '....K....K............',
    '...KnK..KnK...........',
    '...KOOKKOOK...........',
    '..KOOOOOOOOK..........',
    '..KOeOOOOeOK..........',
    '..KOOcnncOOK..........',
    '...KOccccOK......KK...',
    '...KOOccOOOK....KoK...',
    '..KOOOccOOOOK...KqK...',
    '..KOOOccOqOOOK..KoK...',
    '..KOOOccOqOOOOKKqK....',
    '..KOcOOOOqqOOoooqK....',
    '..KccKKKKKccKKKKKK....',
    '......................'
  ],
  stretch: [
    '...................KK.',
    '..................KoK.',
    '..................KqK.',
    '..K...K..........KoK..',
    '.KnK.KnK.......KKKqK..',
    '.KOOKOOK....KKKOOooK..',
    'KOOOOOOOKKKKOOOqooqoK.',
    'KOwwOOwwOOOOqoooqooqK.',
    'KOOOnOOOOooqoooqoooqK.',
    '.KOcccOOoooooqqqKqqqK.',
    'KcccKKKQQQQK..KqK.KqK.',
    'KCcK..........KcK.KcK.',
    '.KK...........KK..KK..',
    '......................'
  ]
};
export function catFrames() {
  const out = {};
  for (const [k, rows] of Object.entries(CAT)) {
    const P = pen(22, 14); P.g(rows, CK); out[k] = P.c;
  }
  // breathing: the curled back rises one pixel, the head stays put
  const B = CAT.sleepA.map(r => r.split(''));
  for (let r = 2; r < 8; r++) {
    for (let c = 10; c < 22; c++) {
      B[r][c] = CAT.sleepA[r + 1][c];
    }
  }
  const P = pen(22, 14); P.g(B.map(r => r.join('')), CK); out.sleepB = P.c;
  return out;
}

// heart that floats above the cat when petted
export function heart() {
  return pen(5, 5).g(['.r.r.', 'rRrrr', 'rrrrq', '.rrq.', '..q..'], { r: 'ro3', R: 'ro4', q: 'ro2' }).c;
}

// the big heart that pops between two sweethearts when they kiss
export function bigHeart() {
  return pen(11, 10).g([
    '.kkk...kkk.',
    'krrrk.krrrk',
    'kRWrrkrrrqk',
    'kRrrrrrrrqk',
    'krrrrrrrrqk',
    '.krrrrrrqk.',
    '..krrrrqk..',
    '...krrqk...',
    '....kqk....',
    '.....k.....'
  ], { k: 'ink0', r: 'ro3', R: 'ro4', W: 'cr0', q: 'ro2' }).c;
}

// name tag pointer and frame live in index.js (they depend on text length)

// *-*-*-*-*-*-*-*-*-*-*-* things to hold, and a puppy *-*-*-*-*-*-*-*-*-*-*-*
const HK = { k: 'ink1', r: 'ro3', R: 'ro4', W: 'cr0', q: 'ro2', p: 'pu3', P: 'pu4', l: 'lf3', L: 'lf2', w: 'cr1', c: 'go3', C: 'go2', m: 'te4', M: 'te5' };
// [rows, x and y of the pixel that sits in the hand]
const HELD = {
  balloon: [['..kkkkk..', '.kRRrrrk.', 'kRWRrrrrk', 'kRWrrrrrk', 'kRrrrrrqk', 'krrrrrrqk', '.krrrrqk.', '..krrqk..', '...kqk...', '....k....'], 4, 9],
  flower: [['.kk.kk.', 'krRkpPk', 'krrkppk', '.kLlLk.', '..kLk..', '..wLw..', '...w...'], 3, 5],
  icecream: [['.kkk.', 'kMmmk', 'kmmmk', 'kcCck', '.kck.', '.kc..', '..k..'], 2, 4]
};
const heldArt = {};
export function heldThing(item) {
  if (!HELD[item]) {
    return null;
  }
  if (!heldArt[item]) {
    const [rows] = HELD[item];
    heldArt[item] = pen(rows[0].length, rows.length).g(rows, HK).c;
  }
  return heldArt[item];
}
// where the hand is, from the visitor's feet, per body and facing
const HAND = { girl: { down: [4, -7], up: [-5, -7], left: [-2, -8], right: [1, -8] }, boy: { down: [5, -6], up: [-6, -6], left: [-2, -6], right: [1, -6] } };
// what the visitor holds, in two passes around the sprite: layer 'back' before
// it, 'front' after. The balloon always floats behind, beside the head, so its
// string never crosses a face; t is a clock in seconds (0 for a still frame).
export function drawHeld(ctx, x, y, body, dir, item, layer, t = 0, sit = false) {
  const img = heldThing(item);
  if (!img) {
    return;
  }
  const [ox, oy] = (HAND[body] || HAND.girl)[dir] || HAND.girl.down;
  const hx = Math.round(x) + ox, hy = Math.round(y) + oy + (sit ? 1 : 0);
  if (item === 'balloon') {
    if (layer !== 'back') {
      return;
    }
    const sway = Math.round(Math.sin(t * 1.7) * 1.4), lift = Math.round(Math.sin(t * 2.3) * 0.6);
    const side = dir === 'down' || dir === 'left' ? 1 : -1;
    const bx = Math.round(x) + (side > 0 ? 5 : -14) + sway, by = Math.round(y) - 44 + lift, kx = bx + 4, ky = by + 9;
    ctx.fillStyle = col('ink2');
    const n = Math.max(1, Math.abs(kx - hx), Math.abs(ky - hy));
    for (let i = 0; i <= n; i++) {
      ctx.fillRect(Math.round(hx + (kx - hx) * i / n), Math.round(hy + (ky - hy) * i / n), 1, 1);
    }
    ctx.drawImage(img, bx, by);
    return;
  }
  if ((layer === 'back') !== (dir === 'up')) {
    return;
  }
  const [, ax, ay] = HELD[item];
  ctx.drawImage(img, hx - ax, hy - ay);
}
// a cream puppy with a floppy ear that trots beside its person; facing right, then mirrored
const DK = { k: 'ink1', f: 'wd5', F: 'wd6', E: 'wd2', e: 'ink0', N: 'ink0', t: 'ro3' };
const PUP = [
  '..........kk...',
  '.........kEkkk.',
  '........kEfFffk',
  '........kEfefNk',
  '..kk....kEffffk',
  '.kfk...kkkttkk.',
  '.kfkkkkffffk...',
  '..kfFFffffffk..',
  '..kfffffffffk..'
];
const PUP_LEGS = {
  stand: ['..kfkk...kfkk..', '..kkk....kkk...'],
  a: ['.kfk......kfk..', '.kk.......kkk..'],
  b: ['...kfk..kfk....', '...kkk..kkk....']
};
export function puppyFrames() {
  const mk = (wag, legs) => {
    const rows = [...PUP, ...PUP_LEGS[legs]];
    if (wag) {
      rows[4] = '....' + rows[4].slice(4); rows[5] = '..kk' + rows[5].slice(4); rows[6] = '.kfk' + rows[6].slice(4);
    }
    return pen(15, 11).g(rows, DK).c;
  };
  const right = [mk(false, 'stand'), mk(true, 'stand'), mk(false, 'a'), mk(true, 'b')];
  return { right, left: right.map(flipX) };
}
