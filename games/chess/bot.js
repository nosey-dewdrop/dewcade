// chess bot: a pure alpha-beta searcher on the rules engine. Material plus
// tapered piece-square tables, quiescence, a transposition table, killer and
// history ordering, iterative deepening under a hard time cap. Four levels:
// rookie (almost random, never the quick mate), easy (one move deep, often
// blind to captures), normal (short and a little loose), hard (as deep as the
// clock allows). In a browser it can run as a
// module Worker (new Worker(url_of_this_file, {type:'module'})) so the board
// never freezes while it thinks.
import * as R from './rules.js';

const { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, WHITE, BLACK } = R;
const MATE = 30000, INF = 32000;

// *-*-*-*-*-*-*-*-*-*-*-* evaluation *-*-*-*-*-*-*-*-*-*-*-*
const VAL = [0, 100, 320, 330, 500, 900, 0];
const PHASE = [0, 0, 1, 1, 2, 4, 0];
// Tables from white's point of view, index 0 = a8 ... 63 = h1 (reading order).
const PST_MG = {
  1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  6: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20]
};
const PST_EG = {
  ...PST_MG,
  1: [0, 0, 0, 0, 0, 0, 0, 0, 80, 80, 80, 80, 80, 80, 80, 80, 50, 50, 50, 50, 50, 50, 50, 50, 30, 30, 30, 30, 30, 30, 30, 30, 20, 20, 20, 20, 20, 20, 20, 20, 10, 10, 10, 10, 10, 10, 10, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  6: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]
};
// Flatten to 0x88-indexed tables per colour so evaluation is a lookup.
const MG = [new Int16Array(16 * 128), new Int16Array(16 * 128)], EG = [new Int16Array(16 * 128), new Int16Array(16 * 128)];
for (let t = 1; t <= 6; t++) {
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) continue;
    const f = s & 7, r = s >> 4;
    const wIdx = (7 - r) * 8 + f, bIdx = r * 8 + f;
    MG[0][(t | WHITE) * 128 + s] = VAL[t] + PST_MG[t][wIdx];
    EG[0][(t | WHITE) * 128 + s] = VAL[t] + PST_EG[t][wIdx];
    MG[0][(t | BLACK) * 128 + s] = VAL[t] + PST_MG[t][bIdx];
    EG[0][(t | BLACK) * 128 + s] = VAL[t] + PST_EG[t][bIdx];
  }
}
const centerDist = s => { const f = s & 7, r = s >> 4; return Math.max(3 - f, f - 4) + Math.max(3 - r, r - 4); };

// Score from the side to move's point of view, in centipawns.
export function evaluate(pos) {
  const b = pos.b;
  let mg = 0, eg = 0, phase = 0, matW = 0, matB = 0, pawns = 0, bishopsW = 0, bishopsB = 0;
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue; }
    const p = b[s];
    if (!p) continue;
    const t = p & 7, i = p * 128 + s;
    phase += PHASE[t];
    if (p & 8) {
      mg -= MG[0][i]; eg -= EG[0][i];
      if (t !== KING && t !== PAWN) matB += VAL[t];
      if (t === BISHOP) bishopsB++;
    } else {
      mg += MG[0][i]; eg += EG[0][i];
      if (t !== KING && t !== PAWN) matW += VAL[t];
      if (t === BISHOP) bishopsW++;
    }
    if (t === PAWN) pawns++;
  }
  if (bishopsW >= 2) { mg += 30; eg += 50; }
  if (bishopsB >= 2) { mg -= 30; eg -= 50; }
  const ph = Math.min(24, phase);
  let score = (mg * ph + eg * (24 - ph)) / 24;
  // Mop-up: with a clear material lead and few pieces left, drive the lone
  // king to the edge and walk our king closer, so won endings get finished.
  const diff = matW - matB;
  if (ph <= 10 && Math.abs(diff) >= 300) {
    const strong = diff > 0 ? 0 : 1, wk = pos.king[strong], lk = pos.king[1 - strong];
    const kd = Math.abs((wk & 7) - (lk & 7)) + Math.abs((wk >> 4) - (lk >> 4));
    const bonus = centerDist(lk) * 12 + (14 - kd) * 5 + (pawns === 0 ? 40 : 0);
    score += strong === 0 ? bonus : -bonus;
  }
  score = Math.round(score);
  return pos.side === WHITE ? score : -score;
}

// *-*-*-*-*-*-*-*-*-*-*-* search *-*-*-*-*-*-*-*-*-*-*-*
const TT_BITS = 18, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
const ttKey = new Int32Array(TT_SIZE), ttMove = new Int32Array(TT_SIZE), ttScore = new Int16Array(TT_SIZE), ttDepth = new Int8Array(TT_SIZE), ttFlag = new Int8Array(TT_SIZE);
const EXACT = 1, LOWER = 2, UPPER = 3;
const MAX_PLY = 64;
const killers = new Int32Array(MAX_PLY * 2);
const history = new Int32Array(16 * 128);

class Timeout extends Error {}

function scoreMoves(pos, moves, ttm, ply) {
  const b = pos.b, out = new Int32Array(moves.length);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (m === ttm) { out[i] = 1e9; continue; }
    const from = m & 127, to = (m >> 7) & 127, flags = m >> 17, promo = (m >> 14) & 7;
    if (flags & R.F_CAPTURE) {
      const victim = flags & R.F_EP ? PAWN : b[to] & 7;
      out[i] = 1e8 + VAL[victim] * 10 - VAL[b[from] & 7] / 10 + (promo ? VAL[promo] : 0);
    } else if (promo) out[i] = 9e7 + VAL[promo];
    else if (m === killers[ply * 2]) out[i] = 8e7;
    else if (m === killers[ply * 2 + 1]) out[i] = 7e7;
    else out[i] = history[b[from] * 128 + to];
  }
  return out;
}
// Selection sort step: bring the best remaining move to index i.
function pickNext(moves, scores, i) {
  let best = i;
  for (let j = i + 1; j < moves.length; j++) if (scores[j] > scores[best]) best = j;
  if (best !== i) {
    const m = moves[i]; moves[i] = moves[best]; moves[best] = m;
    const s = scores[i]; scores[i] = scores[best]; scores[best] = s;
  }
  return moves[i];
}

function repeated(pos) {
  // Any earlier occurrence since the last irreversible move counts as a draw
  // inside the search (twofold), which is the usual and safe approximation.
  const h = pos.hist, n = h.length, back = Math.min(n, pos.half * 2);
  for (let i = n - 4; i >= n - back; i -= 4) {
    if (h[i] === pos.h1 && h[i + 1] === pos.h2) return true;
  }
  return false;
}

function makeSearch(pos, { deadline, quiesce = true, maxDepth = 64 }) {
  let nodes = 0;
  const check = () => { if ((++nodes & 1023) === 0 && performance.now() > deadline) throw new Timeout(); };

  function qsearch(alpha, beta, ply) {
    check();
    const stand = evaluate(pos);
    if (!quiesce || ply >= MAX_PLY - 1) return stand;
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    const moves = R.genPseudo(pos, [], true);
    const scores = scoreMoves(pos, moves, 0, Math.min(ply, MAX_PLY - 1));
    for (let i = 0; i < moves.length; i++) {
      const m = pickNext(moves, scores, i);
      // delta pruning: a capture that cannot lift us near alpha is skipped
      const victim = (m >> 17) & R.F_EP ? PAWN : pos.b[(m >> 7) & 127] & 7;
      if (stand + VAL[victim] + 200 + ((m >> 14) & 7 ? 800 : 0) < alpha) continue;
      if (!R.make(pos, m)) continue;
      const sc = -qsearch(-beta, -alpha, ply + 1);
      R.unmake(pos);
      if (sc >= beta) return sc;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function search(depth, alpha, beta, ply, allowNull) {
    check();
    if (ply > 0 && (pos.half >= 100 || repeated(pos))) return 0;
    const incheck = R.inCheck(pos);
    if (incheck && ply < MAX_PLY - 8) depth++;
    if (depth <= 0) return qsearch(alpha, beta, ply);
    const idx = pos.h1 & TT_MASK;
    let ttm = 0;
    if (ttKey[idx] === pos.h2) {
      ttm = ttMove[idx];
      if (ply > 0 && ttDepth[idx] >= depth) {
        let sc = ttScore[idx];
        if (sc > MATE - 200) sc -= ply; else if (sc < -MATE + 200) sc += ply;
        const fl = ttFlag[idx];
        if (fl === EXACT || (fl === LOWER && sc >= beta) || (fl === UPPER && sc <= alpha)) return sc;
      }
    }
    // null move: skip a turn; if we are still above beta the position is good enough
    if (allowNull && !incheck && depth >= 3 && ply > 0 && beta < MATE - 200) {
      let big = 0;
      for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const p = pos.b[s]; if (p && (p & 8) === pos.side && (p & 7) > PAWN && (p & 7) < KING) { big++; if (big > 1) break; } }
      if (big > 1) {
        R.makeNull(pos);
        const sc = -search(depth - 3, -beta, -beta + 1, ply + 1, false);
        R.unmakeNull(pos);
        if (sc >= beta) return beta;
      }
    }
    const moves = R.genPseudo(pos, []);
    const scores = scoreMoves(pos, moves, ttm, Math.min(ply, MAX_PLY - 1));
    let best = -INF, bestMove = 0, legal = 0;
    const a0 = alpha;
    for (let i = 0; i < moves.length; i++) {
      const m = pickNext(moves, scores, i);
      if (!R.make(pos, m)) continue;
      legal++;
      let sc;
      const quiet = !((m >> 17) & (R.F_CAPTURE | R.F_PROMO));
      // late move reduction for quiet moves far down the list
      if (legal > 4 && depth >= 3 && quiet && !incheck && !R.inCheck(pos)) {
        sc = -search(depth - 2, -alpha - 1, -alpha, ply + 1, true);
        if (sc > alpha) sc = -search(depth - 1, -beta, -alpha, ply + 1, true);
      } else if (legal > 1) {
        sc = -search(depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (sc > alpha && sc < beta) sc = -search(depth - 1, -beta, -alpha, ply + 1, true);
      } else sc = -search(depth - 1, -beta, -alpha, ply + 1, true);
      R.unmake(pos);
      if (sc > best) { best = sc; bestMove = m; }
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) {
        if (quiet && ply < MAX_PLY) {
          if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
          history[pos.b[m & 127] * 128 + ((m >> 7) & 127)] += depth * depth;
        }
        break;
      }
    }
    if (!legal) return incheck ? -MATE + ply : 0;
    let store = best;
    if (store > MATE - 200) store += ply; else if (store < -MATE + 200) store -= ply;
    ttKey[idx] = pos.h2; ttMove[idx] = bestMove; ttScore[idx] = store; ttDepth[idx] = depth;
    ttFlag[idx] = best <= a0 ? UPPER : best >= beta ? LOWER : EXACT;
    return best;
  }

  // Root: score every legal move at this depth (for the noisy levels) and
  // remember the best fully searched one.
  function root(depth, moves, prevBest, exact) {
    let alpha = -INF;
    const out = [];
    const order = prevBest ? [prevBest, ...moves.filter(m => m !== prevBest)] : moves;
    for (const m of order) {
      R.make(pos, m);
      let sc;
      if (!out.length || exact) sc = -search(depth - 1, -INF, INF, 1, true);
      else {
        sc = -search(depth - 1, -alpha - 1, -alpha, 1, true);
        if (sc > alpha) sc = -search(depth - 1, -INF, -alpha, 1, true);
      }
      R.unmake(pos);
      out.push([m, sc]);
      if (sc > alpha) alpha = sc;
    }
    return out;
  }
  return { search, root, qsearch, nodes: () => nodes, maxDepth };
}

// *-*-*-*-*-*-*-*-*-*-*-* levels *-*-*-*-*-*-*-*-*-*-*-*
export const LEVELS = {
  rookie: { maxDepth: 0, timeMs: 20, grab: 0.2 },
  easy: { maxDepth: 1, timeMs: 120, noise: 60, slip: 0.25, slipRange: 250, quiesce: false, blind: 0.4 },
  normal: { maxDepth: 4, timeMs: 240, noise: 18, slip: 0.07, slipRange: 60, quiesce: true },
  hard: { maxDepth: 64, timeMs: 270, noise: 0, slip: 0, slipRange: 0, quiesce: true }
};

// think({start, moves} | {fen}, {level, timeMs, random}) -> {uci, score, depth, nodes, ms}
export function think(input, { level = 'normal', timeMs, random = Math.random, maxDepth } = {}) {
  const t0 = performance.now();
  const L = LEVELS[level] || LEVELS.normal;
  const game = input.fen ? R.newGame(input.fen) : R.replay(input.start || R.START, input.moves || []);
  if (!game) return null;
  const pos = game.pos;
  pos.stack.length = 0;
  const legal = R.legalMoves(pos);
  if (!legal.length) return null;
  if (level === 'rookie') return { uci: R.uciOf(rookie(pos, legal, random, L.grab)), score: 0, depth: 0, nodes: 0, ms: Math.round(performance.now() - t0) };
  const budget = timeMs ?? L.timeMs;
  const deadline = t0 + budget;
  const depthCap = maxDepth ?? L.maxDepth;
  history.fill(0); killers.fill(0);
  const S = makeSearch(pos, { deadline, quiesce: L.quiesce, maxDepth: depthCap });
  let scored = legal.map(m => [m, 0]), done = 0, best = legal[0];
  if (legal.length === 1) return finish(legal[0], 0, 0);
  // the softer levels (and the first moves) need true scores for every root move
  const exact = !!(L.noise || L.slip) || game.moves.length < 6;
  for (let d = 1; d <= depthCap; d++) {
    try {
      const res = S.root(d, legal, best, exact);
      res.sort((a, b) => b[1] - a[1]);
      scored = res; best = res[0][0]; done = d;
      if (Math.abs(res[0][1]) > MATE - 200) break;
    } catch (e) {
      if (!(e instanceof Timeout)) throw e;
      pos.stack.length = 0;
      break;
    }
    // do not start a deeper pass that cannot finish
    if (performance.now() - t0 > budget * 0.55) break;
  }
  let pick = best, pickScore = scored[0][1];
  if (L.noise || L.slip) {
    // easy does not notice captures about four moves in ten
    const quietOnly = L.blind && random() < L.blind ? scored.filter(([m]) => !((m >> 17) & R.F_CAPTURE)) : [];
    const pool = quietOnly.length ? quietOnly : scored;
    // opening variety for every level, human slips for the softer ones
    const noisy = pool.map(([m, s]) => [m, s + (random() * 2 - 1) * (L.noise + (game.moves.length < 8 ? 12 : 0))]);
    noisy.sort((a, b) => b[1] - a[1]);
    pick = noisy[0][0];
    const top = scored[0][1];
    if (L.slip && random() < L.slip && Math.abs(top) < MATE - 200) {
      const near = pool.filter(([, s]) => s < top && s >= top - L.slipRange);
      if (near.length) pick = near[Math.floor(random() * near.length)][0];
    }
    // never throw away a found mate, never walk into a mate in one when it was avoidable
    if (top > MATE - 200) pick = scored[0][0];
    const chosen = scored.find(([m]) => m === pick);
    if (chosen && chosen[1] < -MATE + 200 && scored[0][1] > -MATE + 200) pick = scored[0][0];
    pickScore = scored.find(([m]) => m === pick)?.[1] ?? pickScore;
  } else if (game.moves.length < 6) {
    // hard: a little opening variety among moves within a few centipawns
    const top = scored[0][1];
    const near = scored.filter(([, s]) => s >= top - 12);
    pick = near[Math.floor(random() * near.length)][0];
    pickScore = scored.find(([m]) => m === pick)[1];
  }
  return finish(pick, pickScore, done);

  function finish(m, score, depth) {
    return { uci: R.uciOf(m), score, depth, nodes: S ? S.nodes() : 0, ms: Math.round(performance.now() - t0) };
  }
}

// Rookie: a random legal move, now and then a grab at the biggest piece in
// reach (without looking back), and never the mate in one.
function rookie(pos, legal, random, grab) {
  const calm = legal.filter(m => {
    R.make(pos, m);
    const mate = R.inCheck(pos) && !R.legalMoves(pos).length;
    R.unmake(pos);
    return !mate;
  });
  const pool = calm.length ? calm : legal;
  if (random() < grab) {
    let best = 0, bv = 0;
    for (const m of pool) {
      if (!((m >> 17) & R.F_CAPTURE)) continue;
      const v = (m >> 17) & R.F_EP ? VAL[PAWN] : VAL[pos.b[(m >> 7) & 127] & 7];
      if (v > bv) { bv = v; best = m; }
    }
    if (best) return best;
  }
  return pool[Math.floor(random() * pool.length)];
}

// Hint: one good move for the player, at normal strength without the noise.
export function hint(input) {
  return think(input, { level: 'normal', random: () => 0.5 });
}

// *-*-*-*-*-*-*-*-*-*-*-* worker entry *-*-*-*-*-*-*-*-*-*-*-*
if (typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = e => {
    const { id, start, moves, level, timeMs, kind } = e.data || {};
    let res = null;
    try { res = kind === 'hint' ? hint({ start, moves }) : think({ start, moves }, { level, timeMs }); } catch (err) { res = { error: String(err && err.message || err) }; }
    self.postMessage({ id, kind, ...res });
  };
}
