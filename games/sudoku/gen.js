// sudoku generator and solver. Pure: no DOM, the same in the page, in a
// Worker and in node tests. A puzzle is 81 digits (0 = empty), row by row.
// generate(seed, level) is deterministic: the same seed and level give the
// same puzzle on every machine, which is how a race shares one board.

// *-*-*-*-*-*-*-*-*-*-*-* constants *-*-*-*-*-*-*-*-*-*-*-*
export const LEVELS = ['easy', 'medium', 'hard', 'expert'];
// Clue counts each level is carved down to, and what solving it takes:
// easy and medium fall to singles alone; hard needs locked candidates or
// pairs; expert needs more than that.
export const CLUES = { easy: 40, medium: 33, hard: 28, expert: 25 };
export const GRADE = {
  easy: g => singlesLeft(g) === 0,
  medium: g => singlesLeft(g) === 0,
  hard: g => singlesLeft(g) > 0 && logicLeft(g) === 0,
  expert: g => logicLeft(g) > 0
};
const ALL = 0x1ff;
export const ROW = new Uint8Array(81), COL = new Uint8Array(81), BOX = new Uint8Array(81);
for (let i = 0; i < 81; i++) { ROW[i] = (i / 9) | 0; COL[i] = i % 9; BOX[i] = ((ROW[i] / 3) | 0) * 3 + ((COL[i] / 3) | 0); }
// UNITS[u] lists the 9 cells of unit u: rows 0-8, columns 9-17, boxes 18-26.
export const UNITS = [];
for (let r = 0; r < 9; r++) UNITS.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
for (let c = 0; c < 9; c++) UNITS.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
for (let b = 0; b < 9; b++) { const r0 = ((b / 3) | 0) * 3, c0 = (b % 3) * 3; UNITS.push(Array.from({ length: 9 }, (_, k) => (r0 + ((k / 3) | 0)) * 9 + c0 + (k % 3))); }
export const PEERS = Array.from({ length: 81 }, (_, i) => {
  const s = new Set([...UNITS[ROW[i]], ...UNITS[9 + COL[i]], ...UNITS[18 + BOX[i]]]); s.delete(i); return Int8Array.from(s);
});
const POP = new Uint8Array(512);
for (let m = 1; m < 512; m++) POP[m] = POP[m >> 1] + (m & 1);
export const popcount = m => POP[m & ALL];
export const bit = d => 1 << (d - 1);

// *-*-*-*-*-*-*-*-*-*-*-* randomness *-*-*-*-*-*-*-*-*-*-*-*
// mulberry32: small, fast and identical across JS engines.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

// *-*-*-*-*-*-*-*-*-*-*-* solver *-*-*-*-*-*-*-*-*-*-*-*
// Backtracking on bitmasks, always branching on the emptiest cell.
// Counts solutions up to `limit`; keeps the first one found.
function search(g, rows, cols, boxes, limit, out, r) {
  let best = -1, bestMask = 0, bestN = 10;
  for (let i = 0; i < 81; i++) {
    if (g[i]) continue;
    const m = ~(rows[ROW[i]] | cols[COL[i]] | boxes[BOX[i]]) & ALL, n = POP[m];
    if (n < bestN) { best = i; bestMask = m; bestN = n; if (n <= 1) break; }
  }
  if (best < 0) { out.count++; if (!out.solution) out.solution = Int8Array.from(g); return out.count >= limit; }
  if (bestN === 0) return false;
  const ds = [];
  for (let d = 1; d <= 9; d++) if (bestMask & bit(d)) ds.push(d);
  if (r) shuffle(ds, r);
  const ri = ROW[best], ci = COL[best], bi = BOX[best];
  for (const d of ds) {
    const b = bit(d);
    g[best] = d; rows[ri] |= b; cols[ci] |= b; boxes[bi] |= b;
    const stop = search(g, rows, cols, boxes, limit, out, r);
    g[best] = 0; rows[ri] &= ~b; cols[ci] &= ~b; boxes[bi] &= ~b;
    if (stop) return true;
  }
  return false;
}
// solve(grid, limit) -> { count, solution } ; count is capped at limit.
// A grid that already breaks the rules has no solutions.
export function solve(grid, limit = 2, r = null) {
  const g = Int8Array.from(toCells(grid)), rows = new Int16Array(9), cols = new Int16Array(9), boxes = new Int16Array(9);
  for (let i = 0; i < 81; i++) {
    const d = g[i]; if (!d) continue;
    const b = bit(d);
    if ((rows[ROW[i]] | cols[COL[i]] | boxes[BOX[i]]) & b) return { count: 0, solution: null };
    rows[ROW[i]] |= b; cols[COL[i]] |= b; boxes[BOX[i]] |= b;
  }
  const out = { count: 0, solution: null };
  search(g, rows, cols, boxes, limit, out, r);
  return out;
}
export const unique = grid => solve(grid, 2).count === 1;

// *-*-*-*-*-*-*-*-*-*-*-* checks *-*-*-*-*-*-*-*-*-*-*-*
export function toCells(grid) {
  if (typeof grid === 'string') return Int8Array.from(grid, ch => (ch >= '1' && ch <= '9' ? ch.charCodeAt(0) - 48 : 0));
  return grid;
}
export const toString = cells => Array.from(cells, d => String(d || 0)).join('');
// No digit twice in any row, column or box (empty cells allowed).
export function valid(grid) {
  const g = toCells(grid);
  if (!g || g.length !== 81) return false;
  for (const u of UNITS) { let seen = 0; for (const i of u) { const d = g[i]; if (!d) continue; if (d < 1 || d > 9 || (seen & bit(d))) return false; seen |= bit(d); } }
  return true;
}
export const complete = grid => { const g = toCells(grid); for (let i = 0; i < 81; i++) if (!g[i]) return false; return valid(g); };
// Candidates of cell i given the digits on the board (a 9-bit mask).
export function candidates(g, i) {
  if (g[i]) return 0;
  let used = 0;
  for (const p of PEERS[i]) if (g[p]) used |= bit(g[p]);
  return ~used & ALL;
}
export const digitsOf = m => { const out = []; for (let d = 1; d <= 9; d++) if (m & bit(d)) out.push(d); return out; };

// *-*-*-*-*-*-*-*-*-*-*-* logic: singles *-*-*-*-*-*-*-*-*-*-*-*
// One deduction a person would make: a naked single (the cell has one
// candidate) or a hidden single (a digit has one place left in a unit).
// prefer: a cell index to look at first. Returns {i, d, why, unit} or null.
export function single(g, prefer = -1) {
  const order = [];
  if (prefer >= 0 && prefer < 81) order.push(prefer);
  // then nearest cells first, so a hint lands close to where you are looking
  const base = prefer >= 0 && prefer < 81 ? prefer : 40;
  const rest = []; for (let i = 0; i < 81; i++) if (i !== prefer) rest.push(i);
  rest.sort((a, b) => dist(a, base) - dist(b, base) || a - b);
  order.push(...rest);
  for (const i of order) {
    if (g[i]) continue;
    const m = candidates(g, i);
    if (POP[m] === 1) return { i, d: digitsOf(m)[0], why: 'naked', unit: -1 };
  }
  for (const i of order) {
    if (g[i]) continue;
    const m = candidates(g, i);
    for (const [k, u] of [[0, ROW[i]], [1, 9 + COL[i]], [2, 18 + BOX[i]]]) {
      let others = 0;
      for (const j of UNITS[u]) if (j !== i && !g[j]) others |= candidates(g, j);
      const only = m & ~others;
      if (POP[only] === 1) return { i, d: digitsOf(only)[0], why: ['row', 'col', 'box'][k], unit: u };
    }
  }
  return null;
}
const dist = (a, b) => Math.abs(ROW[a] - ROW[b]) + Math.abs(COL[a] - COL[b]);
// Does the puzzle fall to singles alone? Returns the number of cells left.
export function singlesLeft(grid) {
  const g = Int8Array.from(toCells(grid));
  for (;;) {
    let progress = false;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = candidates(g, i);
      if (!m) return 81;
      if (POP[m] === 1) { g[i] = digitsOf(m)[0]; progress = true; }
    }
    if (!progress) {
      const s = single(g);
      if (!s) break;
      g[s.i] = s.d;
    }
  }
  let left = 0; for (let i = 0; i < 81; i++) if (!g[i]) left++;
  return left;
}

// Singles plus the next two techniques people learn: locked candidates
// (pointing and claiming) and naked pairs. Returns the cells left unsolved.
export function logicLeft(grid) {
  const g = Int8Array.from(toCells(grid)), cand = new Int16Array(81);
  for (let i = 0; i < 81; i++) cand[i] = g[i] ? 0 : candidates(g, i);
  const place = (i, d) => { g[i] = d; cand[i] = 0; for (const p of PEERS[i]) cand[p] &= ~bit(d); };
  for (let guard = 0; guard < 400; guard++) {
    let did = false;
    for (let i = 0; i < 81; i++) if (!g[i] && POP[cand[i]] === 1) { place(i, digitsOf(cand[i])[0]); did = true; }
    if (did) continue;
    for (const u of UNITS) {
      for (let d = 1; d <= 9 && !did; d++) {
        const b = bit(d), spots = u.filter(i => !g[i] && (cand[i] & b));
        if (spots.length === 1) { place(spots[0], d); did = true; }
      }
      if (did) break;
    }
    if (did) continue;
    // locked candidates: a digit confined to one line inside a box (or one box inside a line)
    for (let a = 0; a < 27 && !did; a++) {
      for (let d = 1; d <= 9 && !did; d++) {
        const b = bit(d), spots = UNITS[a].filter(i => !g[i] && (cand[i] & b));
        if (spots.length < 2) continue;
        const others = a >= 18 ? [ROW[spots[0]], 9 + COL[spots[0]]] : [18 + BOX[spots[0]]];
        for (const o of others) {
          if (!spots.every(i => UNITS[o].includes(i))) continue;
          for (const j of UNITS[o]) if (!spots.includes(j) && !g[j] && (cand[j] & b)) { cand[j] &= ~b; did = true; }
        }
      }
    }
    if (did) continue;
    // naked pairs
    for (const u of UNITS) {
      const open = u.filter(i => !g[i]);
      for (let x = 0; x < open.length && !did; x++) {
        const m = cand[open[x]];
        if (POP[m] !== 2) continue;
        for (let y = x + 1; y < open.length; y++) {
          if (cand[open[y]] !== m) continue;
          for (const j of open) if (j !== open[x] && j !== open[y] && (cand[j] & m)) { cand[j] &= ~m; did = true; }
        }
      }
      if (did) break;
    }
    if (!did) break;
  }
  let left = 0; for (let i = 0; i < 81; i++) if (!g[i]) left++;
  return left;
}

// *-*-*-*-*-*-*-*-*-*-*-* generator *-*-*-*-*-*-*-*-*-*-*-*
// A random full grid, then clues removed one by one in a random order while
// the puzzle keeps exactly one solution, until the level's clue count.
function fullGrid(r) {
  const out = solve(new Int8Array(81), 1, r);
  return out.solution;
}
function carve(solution, target, r) {
  const g = Int8Array.from(solution);
  const order = shuffle(Array.from({ length: 81 }, (_, i) => i), r);
  let clues = 81;
  for (const i of order) {
    if (clues <= target) break;
    const v = g[i];
    g[i] = 0;
    if (solve(g, 2).count !== 1) g[i] = v; else clues--;
  }
  return { g, clues };
}
export function generate(seed, level = 'medium') {
  if (!LEVELS.includes(level)) level = 'medium';
  seed = seed >>> 0;
  const r = rng(seed ^ Math.imul(LEVELS.indexOf(level) + 1, 0x9e3779b1));
  const target = CLUES[level], grade = GRADE[level];
  let best = null;
  for (let tries = 0; tries < 80; tries++) {
    const solution = fullGrid(r);
    // a few carving orders per grid before a new grid
    for (let k = 0; k < 3; k++) {
      const { g, clues } = carve(solution, target, r);
      const graded = grade(g);
      const score = Math.abs(clues - target) * 2 + (graded ? 0 : 1);
      if (!best || score < best.score) best = { g, solution, clues, score };
      if (score === 0) return pack(seed, level, best);
    }
  }
  return pack(seed, level, best);
}
function pack(seed, level, { g, solution, clues }) {
  return { seed, level, puzzle: toString(g), solution: toString(solution), clues };
}
export const randomSeed = () => (Math.random() * 4294967296) >>> 0;

// *-*-*-*-*-*-*-*-*-*-*-* worker entry *-*-*-*-*-*-*-*-*-*-*-*
if (typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = e => {
    const { id, seed, level } = e.data || {};
    let res;
    try { const t = performance.now(); res = generate(seed, level); res.ms = performance.now() - t; } catch (err) { res = { error: String(err && err.message || err) }; }
    self.postMessage({ id, ...res });
  };
}
