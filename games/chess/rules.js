// chess rules: a pure engine (no DOM). 0x88 board, integer moves, make/unmake,
// full legality (castling through check, en passant, promotion), game status
// (mate, stalemate, threefold, fifty moves, insufficient material), FEN and SAN.
// The bot searches on the same position object; the UI and the network use the
// game wrapper at the bottom (start FEN + list of uci moves).

// *-*-*-*-*-*-*-*-*-*-*-* pieces and squares *-*-*-*-*-*-*-*-*-*-*-*
export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
export const WHITE = 0, BLACK = 8;
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const LETTER = '.pnbrqk';
const pieceOf = ch => { const t = LETTER.indexOf(ch.toLowerCase()); return t > 0 ? t | (ch === ch.toLowerCase() ? BLACK : WHITE) : 0; };
export const typeOf = p => p & 7;
export const colorOf = p => p & 8;

// 0x88 square: rank * 16 + file, rank 0 is the first rank (white's back rank).
export const sq = (file, rank) => rank * 16 + file;
export const fileOf = s => s & 7;
export const rankOf = s => s >> 4;
export const onBoard = s => (s & 0x88) === 0;
export const sqName = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
export function sqParse(name) {
  if (typeof name !== 'string' || !/^[a-h][1-8]$/.test(name)) {
    return -1;
  }
  return sq(name.charCodeAt(0) - 97, name.charCodeAt(1) - 49);
}

// *-*-*-*-*-*-*-*-*-*-*-* moves *-*-*-*-*-*-*-*-*-*-*-*
// move int: from | to << 7 | promo type << 14 | flags << 17
export const F_CAPTURE = 1, F_DOUBLE = 2, F_EP = 4, F_CASTLE = 8, F_PROMO = 16;
export const mFrom = m => m & 127;
export const mTo = m => (m >> 7) & 127;
export const mPromo = m => (m >> 14) & 7;
export const mFlags = m => m >> 17;
const enc = (from, to, promo, flags) => from | (to << 7) | (promo << 14) | (flags << 17);
export function uciOf(m) {
  const p = mPromo(m);
  return sqName(mFrom(m)) + sqName(mTo(m)) + (p ? LETTER[p] : '');
}

const KNIGHT_D = [14, 18, 31, 33, -14, -18, -31, -33];
const KING_D = [1, 15, 16, 17, -1, -15, -16, -17];
const ROOK_D = [1, -1, 16, -16];
const BISHOP_D = [15, 17, -15, -17];

// castling rights bits and the squares that clear them when touched
export const WK = 1, WQ = 2, BK = 4, BQ = 8;
const CASTLE_MASK = new Uint8Array(128).fill(15);
CASTLE_MASK[sq(4, 0)] = 15 & ~(WK | WQ); CASTLE_MASK[sq(7, 0)] = 15 & ~WK; CASTLE_MASK[sq(0, 0)] = 15 & ~WQ;
CASTLE_MASK[sq(4, 7)] = 15 & ~(BK | BQ); CASTLE_MASK[sq(7, 7)] = 15 & ~BK; CASTLE_MASK[sq(0, 7)] = 15 & ~BQ;

// *-*-*-*-*-*-*-*-*-*-*-* zobrist (two 32-bit halves) *-*-*-*-*-*-*-*-*-*-*-*
function xorshift(seed) {
  let s = seed >>> 0;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s | 0; };
}
const R32 = xorshift(0x9e3779b9);
const Z_PIECE = [new Int32Array(16 * 128), new Int32Array(16 * 128)];
for (let i = 0; i < 16 * 128; i++) { Z_PIECE[0][i] = R32(); Z_PIECE[1][i] = R32(); }
const Z_SIDE = [R32(), R32()];
const Z_CASTLE = [new Int32Array(16), new Int32Array(16)];
for (let i = 0; i < 16; i++) { Z_CASTLE[0][i] = R32(); Z_CASTLE[1][i] = R32(); }
const Z_EP = [new Int32Array(8), new Int32Array(8)];
for (let i = 0; i < 8; i++) { Z_EP[0][i] = R32(); Z_EP[1][i] = R32(); }

// *-*-*-*-*-*-*-*-*-*-*-* position *-*-*-*-*-*-*-*-*-*-*-*
// pos = { b: Int8Array(128), side, castle, ep, half, full, king: [w, b], h1, h2, stack }
function empty() {
  return { b: new Int8Array(128), side: WHITE, castle: 0, ep: -1, half: 0, full: 1, king: [-1, -1], h1: 0, h2: 0, stack: [], hist: [] };
}
export function hashPos(pos) {
  let h1 = 0, h2 = 0;
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue; }
    const p = pos.b[s];
    if (p) { h1 ^= Z_PIECE[0][p * 128 + s]; h2 ^= Z_PIECE[1][p * 128 + s]; }
  }
  if (pos.side) { h1 ^= Z_SIDE[0]; h2 ^= Z_SIDE[1]; }
  h1 ^= Z_CASTLE[0][pos.castle]; h2 ^= Z_CASTLE[1][pos.castle];
  if (pos.ep >= 0) { h1 ^= Z_EP[0][pos.ep & 7]; h2 ^= Z_EP[1][pos.ep & 7]; }
  pos.h1 = h1; pos.h2 = h2;
}

// Strict FEN parser: returns a position or null. Rejects anything the rules
// could not have produced (missing kings, pawns on the back rank, the side
// that just moved left in check, impossible en passant square).
export function parseFEN(fen) {
  if (typeof fen !== 'string' || fen.length > 100) {
    return null;
  }
  const parts = fen.trim().split(/\s+/);
  if (parts.length !== 6) {
    return null;
  }
  const [place, side, castle, ep, half, full] = parts;
  const rows = place.split('/');
  if (rows.length !== 8) {
    return null;
  }
  const pos = empty();
  const kings = [0, 0];
  for (let r = 0; r < 8; r++) {
    let f = 0;
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') {
        f += ch.charCodeAt(0) - 48;
        continue;
      }
      const p = pieceOf(ch);
      if (!p || f > 7) {
        return null;
      }
      const rank = 7 - r;
      if (typeOf(p) === PAWN && (rank === 0 || rank === 7)) {
        return null;
      }
      pos.b[sq(f, rank)] = p;
      if (typeOf(p) === KING) {
        kings[colorOf(p) >> 3]++;
        pos.king[colorOf(p) >> 3] = sq(f, rank);
      }
      f++;
    }
    if (f !== 8) {
      return null;
    }
  }
  if (kings[0] !== 1 || kings[1] !== 1) {
    return null;
  }
  if (side !== 'w' && side !== 'b') {
    return null;
  }
  pos.side = side === 'w' ? WHITE : BLACK;
  if (!/^(-|K?Q?k?q?)$/.test(castle) || castle === '') {
    return null;
  }
  for (const ch of castle) {
    pos.castle |= { K: WK, Q: WQ, k: BK, q: BQ }[ch] || 0;
  }
  // keep only rights that the king and rook placement still allow
  const at = (f, r, p) => pos.b[sq(f, r)] === p;
  if (!at(4, 0, KING) || !at(7, 0, ROOK)) pos.castle &= ~WK;
  if (!at(4, 0, KING) || !at(0, 0, ROOK)) pos.castle &= ~WQ;
  if (!at(4, 7, KING | BLACK) || !at(7, 7, ROOK | BLACK)) pos.castle &= ~BK;
  if (!at(4, 7, KING | BLACK) || !at(0, 7, ROOK | BLACK)) pos.castle &= ~BQ;
  if (ep !== '-') {
    const e = sqParse(ep);
    const wantRank = pos.side === WHITE ? 5 : 2;
    if (e < 0 || rankOf(e) !== wantRank) {
      return null;
    }
    const pawnSq = pos.side === WHITE ? e - 16 : e + 16, pawn = PAWN | (pos.side === WHITE ? BLACK : WHITE);
    if (pos.b[pawnSq] !== pawn || pos.b[e]) {
      return null;
    }
    pos.ep = e;
  }
  if (!/^\d{1,4}$/.test(half) || !/^\d{1,4}$/.test(full)) {
    return null;
  }
  pos.half = Number(half);
  pos.full = Math.max(1, Number(full));
  if (attacked(pos, pos.king[(pos.side ^ BLACK) >> 3], pos.side)) {
    return null;
  }
  hashPos(pos);
  return pos;
}

export function toFEN(pos) {
  let out = '';
  for (let r = 7; r >= 0; r--) {
    let gap = 0;
    for (let f = 0; f < 8; f++) {
      const p = pos.b[sq(f, r)];
      if (!p) { gap++; continue; }
      if (gap) { out += gap; gap = 0; }
      const ch = LETTER[typeOf(p)];
      out += colorOf(p) ? ch : ch.toUpperCase();
    }
    if (gap) out += gap;
    if (r) out += '/';
  }
  let c = '';
  if (pos.castle & WK) c += 'K';
  if (pos.castle & WQ) c += 'Q';
  if (pos.castle & BK) c += 'k';
  if (pos.castle & BQ) c += 'q';
  return `${out} ${pos.side ? 'b' : 'w'} ${c || '-'} ${pos.ep >= 0 ? sqName(pos.ep) : '-'} ${pos.half} ${pos.full}`;
}

export function clonePos(pos) {
  return { b: Int8Array.from(pos.b), side: pos.side, castle: pos.castle, ep: pos.ep, half: pos.half, full: pos.full, king: pos.king.slice(), h1: pos.h1, h2: pos.h2, stack: [], hist: pos.hist.slice() };
}

// *-*-*-*-*-*-*-*-*-*-*-* attacks *-*-*-*-*-*-*-*-*-*-*-*
// Is square s attacked by any piece of colour `by`?
export function attacked(pos, s, by) {
  const b = pos.b;
  if (by === WHITE) {
    if (!((s - 15) & 0x88) && b[s - 15] === PAWN) return true;
    if (!((s - 17) & 0x88) && b[s - 17] === PAWN) return true;
  } else {
    if (!((s + 15) & 0x88) && b[s + 15] === (PAWN | BLACK)) return true;
    if (!((s + 17) & 0x88) && b[s + 17] === (PAWN | BLACK)) return true;
  }
  const kn = KNIGHT | by, kg = KING | by, rk = ROOK | by, bs = BISHOP | by, qn = QUEEN | by;
  for (let i = 0; i < 8; i++) {
    const t = s + KNIGHT_D[i];
    if (!(t & 0x88) && b[t] === kn) return true;
    const k = s + KING_D[i];
    if (!(k & 0x88) && b[k] === kg) return true;
  }
  for (let i = 0; i < 4; i++) {
    const d = ROOK_D[i];
    for (let t = s + d; !(t & 0x88); t += d) {
      const p = b[t];
      if (p) { if (p === rk || p === qn) return true; break; }
    }
    const e = BISHOP_D[i];
    for (let t = s + e; !(t & 0x88); t += e) {
      const p = b[t];
      if (p) { if (p === bs || p === qn) return true; break; }
    }
  }
  return false;
}
export const inCheck = pos => attacked(pos, pos.king[pos.side >> 3], pos.side ^ BLACK);

// *-*-*-*-*-*-*-*-*-*-*-* generation *-*-*-*-*-*-*-*-*-*-*-*
// Pseudo-legal moves into `out` (an array); capturesOnly for quiescence search.
export function genPseudo(pos, out, capturesOnly = false) {
  const b = pos.b, us = pos.side, them = us ^ BLACK;
  const fwd = us === WHITE ? 16 : -16, startRank = us === WHITE ? 1 : 6, lastRank = us === WHITE ? 7 : 0;
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue; }
    const p = b[s];
    if (!p || (p & 8) !== us) continue;
    const t = p & 7;
    if (t === PAWN) {
      const one = s + fwd;
      if (!(one & 0x88) && !b[one]) {
        if ((one >> 4) === lastRank) {
          for (let pr = QUEEN; pr >= KNIGHT; pr--) out.push(enc(s, one, pr, F_PROMO));
        } else if (!capturesOnly) {
          out.push(enc(s, one, 0, 0));
          const two = one + fwd;
          if ((s >> 4) === startRank && !b[two]) out.push(enc(s, two, 0, F_DOUBLE));
        }
      }
      for (const d of [fwd - 1, fwd + 1]) {
        const c = s + d;
        if (c & 0x88) continue;
        const q = b[c];
        if (q && (q & 8) === them) {
          if ((c >> 4) === lastRank) {
            for (let pr = QUEEN; pr >= KNIGHT; pr--) out.push(enc(s, c, pr, F_PROMO | F_CAPTURE));
          } else out.push(enc(s, c, 0, F_CAPTURE));
        } else if (c === pos.ep) {
          out.push(enc(s, c, 0, F_EP | F_CAPTURE));
        }
      }
      continue;
    }
    if (t === KNIGHT || t === KING) {
      const D = t === KNIGHT ? KNIGHT_D : KING_D;
      for (let i = 0; i < 8; i++) {
        const c = s + D[i];
        if (c & 0x88) continue;
        const q = b[c];
        if (!q) { if (!capturesOnly) out.push(enc(s, c, 0, 0)); }
        else if ((q & 8) === them) out.push(enc(s, c, 0, F_CAPTURE));
      }
      if (t === KING && !capturesOnly) genCastles(pos, s, out);
      continue;
    }
    const dirs = t === ROOK ? ROOK_D : t === BISHOP ? BISHOP_D : KING_D;
    for (let i = 0; i < dirs.length; i++) {
      const d = dirs[i];
      for (let c = s + d; !(c & 0x88); c += d) {
        const q = b[c];
        if (!q) { if (!capturesOnly) out.push(enc(s, c, 0, 0)); continue; }
        if ((q & 8) === them) out.push(enc(s, c, 0, F_CAPTURE));
        break;
      }
    }
  }
  return out;
}
function genCastles(pos, k, out) {
  const b = pos.b, us = pos.side, them = us ^ BLACK, r = us === WHITE ? 0 : 7;
  if (k !== sq(4, r)) return;
  const kSide = us === WHITE ? WK : BK, qSide = us === WHITE ? WQ : BQ;
  if ((pos.castle & kSide) && !b[sq(5, r)] && !b[sq(6, r)] && b[sq(7, r)] === (ROOK | us) &&
      !attacked(pos, k, them) && !attacked(pos, sq(5, r), them) && !attacked(pos, sq(6, r), them)) {
    out.push(enc(k, sq(6, r), 0, F_CASTLE));
  }
  if ((pos.castle & qSide) && !b[sq(3, r)] && !b[sq(2, r)] && !b[sq(1, r)] && b[sq(0, r)] === (ROOK | us) &&
      !attacked(pos, k, them) && !attacked(pos, sq(3, r), them) && !attacked(pos, sq(2, r), them)) {
    out.push(enc(k, sq(2, r), 0, F_CASTLE));
  }
}

// *-*-*-*-*-*-*-*-*-*-*-* make / unmake *-*-*-*-*-*-*-*-*-*-*-*
// make returns false (and leaves the position unchanged) if the move would
// leave the mover's own king in check.
export function make(pos, m) {
  const b = pos.b, from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flags = m >> 17;
  const us = pos.side, them = us ^ BLACK, p = b[from];
  let captured = b[to], capSq = to;
  if (flags & F_EP) { capSq = us === WHITE ? to - 16 : to + 16; captured = b[capSq]; }
  pos.stack.push(m, captured, pos.castle, pos.ep, pos.half, pos.h1, pos.h2);
  pos.hist.push(pos.h1, pos.h2);
  let h1 = pos.h1, h2 = pos.h2;
  const Z0 = Z_PIECE[0], Z1 = Z_PIECE[1];
  // lift the mover
  h1 ^= Z0[p * 128 + from]; h2 ^= Z1[p * 128 + from];
  if (captured) { h1 ^= Z0[captured * 128 + capSq]; h2 ^= Z1[captured * 128 + capSq]; b[capSq] = 0; }
  const placed = promo ? promo | us : p;
  b[from] = 0; b[to] = placed;
  h1 ^= Z0[placed * 128 + to]; h2 ^= Z1[placed * 128 + to];
  if ((p & 7) === KING) pos.king[us >> 3] = to;
  if (flags & F_CASTLE) {
    const r = to >> 4, kingSide = (to & 7) === 6;
    const rf = sq(kingSide ? 7 : 0, r), rt = sq(kingSide ? 5 : 3, r), rook = ROOK | us;
    b[rf] = 0; b[rt] = rook;
    h1 ^= Z0[rook * 128 + rf] ^ Z0[rook * 128 + rt]; h2 ^= Z1[rook * 128 + rf] ^ Z1[rook * 128 + rt];
  }
  if (pos.ep >= 0) { h1 ^= Z_EP[0][pos.ep & 7]; h2 ^= Z_EP[1][pos.ep & 7]; }
  pos.ep = flags & F_DOUBLE ? (from + to) >> 1 : -1;
  if (pos.ep >= 0) { h1 ^= Z_EP[0][pos.ep & 7]; h2 ^= Z_EP[1][pos.ep & 7]; }
  const nc = pos.castle & CASTLE_MASK[from] & CASTLE_MASK[to];
  if (nc !== pos.castle) { h1 ^= Z_CASTLE[0][pos.castle] ^ Z_CASTLE[0][nc]; h2 ^= Z_CASTLE[1][pos.castle] ^ Z_CASTLE[1][nc]; pos.castle = nc; }
  pos.half = (p & 7) === PAWN || captured ? 0 : pos.half + 1;
  if (us === BLACK) pos.full++;
  pos.side = them;
  h1 ^= Z_SIDE[0]; h2 ^= Z_SIDE[1];
  pos.h1 = h1; pos.h2 = h2;
  if (attacked(pos, pos.king[us >> 3], them)) { unmake(pos); return false; }
  return true;
}
export function unmake(pos) {
  const st = pos.stack, b = pos.b;
  const h2 = st.pop(), h1 = st.pop(), half = st.pop(), ep = st.pop(), castle = st.pop(), captured = st.pop(), m = st.pop();
  pos.hist.length -= 2;
  const from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, flags = m >> 17;
  const them = pos.side, us = them ^ BLACK;
  const moved = promo ? PAWN | us : b[to];
  b[from] = moved; b[to] = 0;
  if (flags & F_EP) b[us === WHITE ? to - 16 : to + 16] = captured;
  else b[to] = captured;
  if ((moved & 7) === KING) pos.king[us >> 3] = from;
  if (flags & F_CASTLE) {
    const r = to >> 4, kingSide = (to & 7) === 6;
    b[sq(kingSide ? 7 : 0, r)] = ROOK | us; b[sq(kingSide ? 5 : 3, r)] = 0;
  }
  if (us === BLACK) pos.full--;
  pos.side = us; pos.castle = castle; pos.ep = ep; pos.half = half; pos.h1 = h1; pos.h2 = h2;
}
// Null move for search pruning (side to move passes). Not legal in games.
export function makeNull(pos) {
  pos.stack.push(0, 0, pos.castle, pos.ep, pos.half, pos.h1, pos.h2);
  pos.hist.push(pos.h1, pos.h2);
  if (pos.ep >= 0) { pos.h1 ^= Z_EP[0][pos.ep & 7]; pos.h2 ^= Z_EP[1][pos.ep & 7]; pos.ep = -1; }
  pos.side ^= BLACK; pos.h1 ^= Z_SIDE[0]; pos.h2 ^= Z_SIDE[1]; pos.half++;
}
export function unmakeNull(pos) {
  const st = pos.stack;
  pos.h2 = st.pop(); pos.h1 = st.pop(); pos.half = st.pop(); pos.ep = st.pop(); pos.castle = st.pop(); st.pop(); st.pop();
  pos.hist.length -= 2;
  pos.side ^= BLACK;
}

export function legalMoves(pos) {
  const out = [], all = genPseudo(pos, []);
  for (const m of all) {
    if (make(pos, m)) { unmake(pos); out.push(m); }
  }
  return out;
}

export function perft(pos, depth) {
  if (depth === 0) return 1;
  const moves = genPseudo(pos, []);
  let n = 0;
  for (const m of moves) {
    if (!make(pos, m)) continue;
    n += depth === 1 ? 1 : perft(pos, depth - 1);
    unmake(pos);
  }
  return n;
}

// *-*-*-*-*-*-*-*-*-*-*-* draws by material *-*-*-*-*-*-*-*-*-*-*-*
// Dead positions the rules call a draw: K v K, K+N v K, K+B v K, and any
// number of bishops when every bishop stands on the same square colour.
export function insufficient(pos) {
  const minors = [];
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) { s += 7; continue; }
    const p = pos.b[s];
    if (!p) continue;
    const t = p & 7;
    if (t === KING) continue;
    if (t === PAWN || t === ROOK || t === QUEEN) return false;
    minors.push([t, ((s >> 4) + (s & 7)) & 1]);
  }
  if (minors.length <= 1) return true;
  if (minors.every(([t]) => t === BISHOP)) return minors.every(([, c]) => c === minors[0][1]);
  return false;
}

// Repetition key per FIDE: placement, side, castling rights and an en passant
// square only when an en passant capture is actually legal.
export function repKey(pos) {
  const f = toFEN(pos).split(' ');
  let ep = '-';
  if (pos.ep >= 0) {
    for (const m of legalMoves(pos)) {
      if (mFlags(m) & F_EP) { ep = f[3]; break; }
    }
  }
  return `${f[0]} ${f[1]} ${f[2]} ${ep}`;
}

// *-*-*-*-*-*-*-*-*-*-*-* SAN *-*-*-*-*-*-*-*-*-*-*-*
export function san(pos, m, legal = legalMoves(pos)) {
  const from = mFrom(m), to = mTo(m), flags = mFlags(m), p = pos.b[from], t = p & 7;
  let out;
  if (flags & F_CASTLE) out = (to & 7) === 6 ? 'O-O' : 'O-O-O';
  else {
    out = t === PAWN ? '' : LETTER[t].toUpperCase();
    if (t === PAWN) {
      if (flags & F_CAPTURE) out += 'abcdefgh'[from & 7];
    } else {
      const twins = legal.filter(o => o !== m && mTo(o) === to && (pos.b[mFrom(o)] === p));
      if (twins.length) {
        const sameFile = twins.some(o => (mFrom(o) & 7) === (from & 7));
        const sameRank = twins.some(o => (mFrom(o) >> 4) === (from >> 4));
        if (!sameFile) out += 'abcdefgh'[from & 7];
        else if (!sameRank) out += (from >> 4) + 1;
        else out += sqName(from);
      }
    }
    if (flags & F_CAPTURE) out += 'x';
    out += sqName(to);
    if (mPromo(m)) out += '=' + LETTER[mPromo(m)].toUpperCase();
  }
  make(pos, m);
  if (inCheck(pos)) out += legalMoves(pos).length ? '+' : '#';
  unmake(pos);
  return out;
}

// *-*-*-*-*-*-*-*-*-*-*-* game wrapper *-*-*-*-*-*-*-*-*-*-*-*
// game = { start, pos, moves: [uci], sans: [san], keys: [repetition keys], caps: [captured piece or 0] }
export const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
export const MAX_PLIES = 1200;

export function newGame(fen = START) {
  const pos = parseFEN(fen);
  if (!pos) return null;
  return { start: toFEN(pos), pos, moves: [], sans: [], caps: [], keys: [repKey(pos)] };
}

// Find the legal move matching {from, to, promo} (squares as 'e2', promo 'q'|'r'|'b'|'n').
export function findMove(pos, from, to, promo) {
  const f = typeof from === 'number' ? from : sqParse(from), t = typeof to === 'number' ? to : sqParse(to);
  if (f < 0 || t < 0) return 0;
  const want = promo ? LETTER.indexOf(String(promo).toLowerCase()) : 0;
  for (const m of legalMoves(pos)) {
    if (mFrom(m) === f && mTo(m) === t && (mPromo(m) === want || (!want && !mPromo(m)))) return m;
  }
  return 0;
}

export function play(game, from, to, promo) {
  if (!game || game.moves.length >= MAX_PLIES || status(game).over) return null;
  let m = 0;
  if (typeof from === 'string' && to === undefined) {
    if (!UCI_RE.test(from)) return null;
    m = findMove(game.pos, from.slice(0, 2), from.slice(2, 4), from[4]);
  } else m = findMove(game.pos, from, to, promo);
  if (!m) return null;
  const pos = game.pos, legal = legalMoves(pos);
  const s = san(pos, m, legal);
  const flags = mFlags(m);
  const capSq = flags & F_EP ? (pos.side === WHITE ? mTo(m) - 16 : mTo(m) + 16) : mTo(m);
  const captured = pos.b[capSq], piece = pos.b[mFrom(m)];
  make(pos, m);
  pos.stack.length = 0;
  game.moves.push(uciOf(m)); game.sans.push(s); game.caps.push(captured);
  game.keys.push(repKey(pos));
  return { m, uci: uciOf(m), san: s, from: mFrom(m), to: mTo(m), capSq, captured, piece, flags, promo: mPromo(m) };
}

// Rebuild a game from a start FEN and uci moves; null if anything is illegal.
export function replay(start, moves) {
  if (!Array.isArray(moves) || moves.length > MAX_PLIES) return null;
  const g = newGame(start);
  if (!g) return null;
  for (const u of moves) {
    if (typeof u !== 'string' || !play(g, u)) return null;
  }
  return g;
}

export function cloneGame(g) {
  return { start: g.start, pos: clonePos(g.pos), moves: g.moves.slice(), sans: g.sans.slice(), caps: g.caps.slice(), keys: g.keys.slice() };
}

export function undo(game, plies = 1) {
  const keep = game.moves.slice(0, Math.max(0, game.moves.length - plies));
  const g = replay(game.start, keep);
  Object.assign(game, g);
  return game;
}

// status: who won and why. Checkmate wins over the fifty-move count.
export function status(game) {
  const pos = game.pos, legal = legalMoves(pos), check = inCheck(pos);
  const turn = pos.side === WHITE ? 'w' : 'b';
  if (!legal.length) {
    return check ? { over: true, winner: turn === 'w' ? 'b' : 'w', reason: 'checkmate', check, turn } : { over: true, winner: null, reason: 'stalemate', check, turn };
  }
  if (insufficient(pos)) return { over: true, winner: null, reason: 'material', check, turn };
  if (pos.half >= 100) return { over: true, winner: null, reason: 'fifty', check, turn };
  const key = game.keys[game.keys.length - 1];
  let n = 0;
  for (const k of game.keys) if (k === key) n++;
  if (n >= 3) return { over: true, winner: null, reason: 'threefold', check, turn };
  if (game.moves.length >= MAX_PLIES) return { over: true, winner: null, reason: 'length', check, turn };
  return { over: false, winner: null, reason: null, check, turn };
}

export const pieceAt = (pos, name) => pos.b[sqParse(name)] || 0;
export const LETTERS = LETTER;
