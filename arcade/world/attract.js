// Live attract loops drawn inside each machine's screen rectangle. Every loop
// advances in whole steps (8-12 per second) and paints whole pixels only.
import { col, rng, text } from '../../games/common/pixel.js';

const fill = (ctx, x, y, w, h, k) => {
  ctx.fillStyle = col(k); ctx.fillRect(x, y, w, h);
};

// *-*-*-*-*-*-*-*-*-*-*-* bitbybit *-*-*-*-*-*-*-*-*-*-*-*
// Two-pixel blocks fall, stack, and clear rows. Colours alternate between the
// two players' pieces (rose and teal) with gold and leaf accents.
function blocks(w, h, seed) {
  const R = rng(seed), cw = Math.floor(w / 2), ch = Math.floor(h / 2);
  const SH = [[[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [0, 1], [0, 2]]];
  const K = ['ro3', 'te3', 'go3', 'lf3'];
  let grid = [], piece = null, flash = 0, n = 0;
  const reset = () => {
    grid = Array.from({ length: ch }, () => Array(cw).fill(null));
  };
  reset();
  const fits = (p, dx, dy) => p.cells.every(([x, y]) => {
    const X = p.x + x + dx, Y = p.y + y + dy;
    return X >= 0 && X < cw && Y < ch && (Y < 0 || !grid[Y][X]);
  });
  const spawn = () => {
    const cells = SH[Math.floor(R() * SH.length)], wd = Math.max(...cells.map(c => c[0])) + 1;
    // lean toward the lowest column so the stack stays tidy
    let best = 0, bestH = -1;
    for (let x = 0; x <= cw - wd; x++) {
      let hgt = 0;
      while (hgt < ch && !grid[hgt][x]) {
        hgt++;
      }
      const score = hgt + R() * 2;
      if (score > bestH) {
        bestH = score; best = x;
      }
    }
    piece = { cells, x: best, y: -2, k: K[n++ % 4] };
    if (!fits(piece, 0, 0)) {
      reset();
    }
  };
  return {
    step() {
      if (flash) {
        flash--;
        if (!flash) {
          grid = grid.filter(r => r.some(c => !c));
          while (grid.length < ch) {
            grid.unshift(Array(cw).fill(null));
          }
        }
        return;
      }
      if (!piece) {
        spawn(); return;
      }
      if (fits(piece, 0, 1)) {
        piece.y++;
      } else {
        for (const [x, y] of piece.cells) {
          if (piece.y + y >= 0) {
            grid[piece.y + y][piece.x + x] = piece.k;
          }
        }
        piece = null;
        if (grid.some(r => r.every(c => c))) {
          flash = 4;
        } else if (grid[1].some(c => c)) {
          reset();
        }
      }
    },
    draw(ctx, X, Y, tick) {
      fill(ctx, X, Y, w, h, 'nt0');
      for (let j = 0; j < ch; j++) {
        const full = flash && grid[j].every(c => c);
        for (let i = 0; i < cw; i++) {
          const k = grid[j][i];
          if (k) {
            fill(ctx, X + i * 2, Y + j * 2, 2, 2, full ? (tick % 2 ? 'cr0' : 'go4') : k);
            ctx.fillStyle = col('cr0'); ctx.fillRect(X + i * 2, Y + j * 2, 1, 1);
          } else if ((i + j) % 4 === 0) {
            fill(ctx, X + i * 2 + 1, Y + j * 2 + 1, 1, 1, 'nt1');
          }
        }
      }
      if (piece) {
        for (const [x, y] of piece.cells) {
          const yy = piece.y + y;
          if (yy >= 0) {
            fill(ctx, X + (piece.x + x) * 2, Y + yy * 2, 2, 2, piece.k);
            fill(ctx, X + (piece.x + x) * 2, Y + yy * 2, 1, 1, 'cr0');
          }
        }
      }
    }
  };
}

// *-*-*-*-*-*-*-*-*-*-*-* ucuca *-*-*-*-*-*-*-*-*-*-*-*
// A word chain: each word starts with the last letter of the one before.
const CHAIN = ['UCUCA', 'APPLE', 'EAR', 'RAIN', 'NEST', 'TEA', 'ACORN', 'NEW', 'WORD', 'DEW', 'WAVE', 'ECHO', 'OWL', 'LEMON', 'NAP', 'PLAY', 'YAM', 'MENU'];
function words(w, h) {
  let i = 0, typed = 1, hold = 0;
  return {
    step() {
      const cur = CHAIN[(i + 1) % CHAIN.length];
      if (typed < cur.length) {
        typed++; hold = 0;
      } else if (++hold > 10) {
        i = (i + 1) % CHAIN.length; typed = 1;
      }
    },
    draw(ctx, X, Y, tick) {
      fill(ctx, X, Y, w, h, 'lf0');
      const prev = CHAIN[i], cur = CHAIN[(i + 1) % CHAIN.length];
      const px = X + Math.floor((w - (prev.length * 4 - 1)) / 2);
      text(ctx, prev.slice(0, -1), px, Y + 1, 'lf2');
      text(ctx, prev.slice(-1), px + (prev.length - 1) * 4, Y + 1, 'go4');
      const cx = X + Math.floor((w - (cur.length * 4 - 1)) / 2);
      text(ctx, cur.slice(0, typed), cx, Y + 7, hold > 2 ? 'cr0' : 'cr1');
      text(ctx, cur[0], cx, Y + 7, 'go4');
      if (typed < cur.length && tick % 2) {
        fill(ctx, cx + typed * 4, Y + 11, 3, 1, 'lf4');
      }
    }
  };
}

// *-*-*-*-*-*-*-*-*-*-*-* boop *-*-*-*-*-*-*-*-*-*-*-*
// A tiny rally: a ball bounces between two paddles that track it lazily.
function rally(w, h, seed) {
  const R = rng(seed);
  let bx = 4, by = 3, vx = 1, vy = 1, p = [3, 3], hits = 0;
  return {
    step() {
      bx += vx; by += vy;
      if (by <= 0 || by >= h - 1) {
        vy = -vy; by = Math.max(0, Math.min(h - 1, by));
      }
      for (const s of [0, 1]) {
        const target = (s === 0) === (vx < 0) ? by - 1 : Math.floor(h / 2) - 1;
        if (R() < 0.8) {
          p[s] += Math.sign(target - p[s]);
        }
        p[s] = Math.max(0, Math.min(h - 3, p[s]));
      }
      if (bx <= 2 && vx < 0) {
        vx = 1; hits++; bx = 2;
        if (R() < 0.4) { vy = -vy; }
      }
      if (bx >= w - 3 && vx > 0) {
        vx = -1; hits++; bx = w - 3;
        if (R() < 0.4) { vy = -vy; }
      }
    },
    draw(ctx, X, Y) {
      fill(ctx, X, Y, w, h, 'te0');
      for (let y = 0; y < h; y += 2) {
        fill(ctx, X + Math.floor(w / 2), Y + y, 1, 1, 'te1');
      }
      fill(ctx, X + 1, Y + p[0], 1, 3, 'te4');
      fill(ctx, X + w - 2, Y + p[1], 1, 3, 'ro3');
      fill(ctx, X + bx - vx, Y + by - vy, 1, 1, 'te2');
      fill(ctx, X + bx, Y + by, 1, 1, 'cr0');
      text(ctx, String(hits % 100), X + Math.floor(w / 2) - 6, Y + 2, 'te1', { align: 'right' });
    }
  };
}

// *-*-*-*-*-*-*-*-*-*-*-* wiggle *-*-*-*-*-*-*-*-*-*-*-*
// A worm wiggles through the garden toward a berry, eats it and grows.
function worm(w, h, seed) {
  const R = rng(seed), cw = Math.floor(w / 2), ch = Math.floor(h / 2);
  let body = [[2, 2], [1, 2], [0, 2]], berry = [6, 4], grow = 0;
  const place = () => {
    for (let t = 0; t < 40; t++) {
      const b = [Math.floor(R() * cw), Math.floor(R() * ch)];
      if (!body.some(s => s[0] === b[0] && s[1] === b[1])) {
        berry = b; return;
      }
    }
  };
  return {
    step() {
      const [hx, hy] = body[0];
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [(hx + dx + cw) % cw, (hy + dy + ch) % ch])
        .filter(([x, y]) => !body.slice(0, -1).some(s => s[0] === x && s[1] === y));
      if (!opts.length) {
        body = [[2, 2], [1, 2], [0, 2]]; return;
      }
      opts.sort((a, b) => (Math.abs(a[0] - berry[0]) + Math.abs(a[1] - berry[1])) - (Math.abs(b[0] - berry[0]) + Math.abs(b[1] - berry[1])) + (R() - 0.5) * 0.6);
      const nx = opts[0];
      body.unshift(nx);
      if (nx[0] === berry[0] && nx[1] === berry[1]) {
        grow += 2; place();
      }
      if (grow > 0) {
        grow--;
      } else {
        body.pop();
      }
      if (body.length > 12) {
        body = body.slice(0, 4);
      }
    },
    draw(ctx, X, Y, tick) {
      fill(ctx, X, Y, w, h, 'lf0');
      for (let j = 0; j < ch; j++) {
        for (let i = 0; i < cw; i++) {
          if ((i * 3 + j * 5) % 7 === 0) {
            fill(ctx, X + i * 2, Y + j * 2 + 1, 1, 1, 'lf1');
          }
        }
      }
      fill(ctx, X + berry[0] * 2, Y + berry[1] * 2, 2, 2, 'ro3');
      fill(ctx, X + berry[0] * 2, Y + berry[1] * 2, 1, 1, 'ro4');
      fill(ctx, X + berry[0] * 2 + 1, Y + berry[1] * 2 - (tick % 4 < 2 ? 1 : 0), 1, 1, 'lf4');
      body.forEach(([x, y], n) => {
        fill(ctx, X + x * 2, Y + y * 2, 2, 2, n === 0 ? 'lf5' : n % 2 ? 'lf3' : 'lf4');
      });
      const [hx, hy] = body[0];
      fill(ctx, X + hx * 2 + 1, Y + hy * 2, 1, 1, 'ink0');
    }
  };
}

export function attract(id, w, h) {
  if (id === 'bitbybit') {
    return blocks(w, h, 7);
  }
  if (id === 'ucuca') {
    return words(w, h);
  }
  if (id === 'boop') {
    return rally(w, h, 11);
  }
  return worm(w, h, 5);
}
