// chess: rules engine (perft and special rules), bot timing and levels,
// and the strict network state check. Run: node --test test/chess.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const R = await import(new URL('../games/chess/rules.js', import.meta.url));
const B = await import(new URL('../games/chess/bot.js', import.meta.url));
const { cleanState } = await import(new URL('../games/chess/index.js', import.meta.url));

const perft = (fen, depth) => R.perft(R.parseFEN(fen), depth);
const moves = fen => R.legalMoves(R.parseFEN(fen)).map(R.uciOf).sort();
const KIWIPETE = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';

// *-*-*-*-*-*-*-*-*-*-*-* perft *-*-*-*-*-*-*-*-*-*-*-*
test('perft from the start position: 20, 400, 8902, 197281', () => {
  assert.deepEqual([1, 2, 3, 4].map(d => perft(R.START, d)), [20, 400, 8902, 197281]);
});
test('perft kiwipete: 48, 2039, 97862', () => {
  assert.deepEqual([1, 2, 3].map(d => perft(KIWIPETE, d)), [48, 2039, 97862]);
});
test('perft position 3 (en passant and pins on an open board)', () => {
  assert.deepEqual([1, 2, 3, 4].map(d => perft('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', d)), [14, 191, 2812, 43238]);
});
test('perft position 4 (promotions and castling under fire)', () => {
  assert.deepEqual([1, 2, 3].map(d => perft('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', d)), [6, 264, 9467]);
});
test('perft position 5', () => {
  assert.deepEqual([1, 2, 3].map(d => perft('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', d)), [44, 1486, 62379]);
});
test('make and unmake restore the position and its hash exactly', () => {
  const pos = R.parseFEN(KIWIPETE), fen = R.toFEN(pos), h = [pos.h1, pos.h2];
  for (const m of R.genPseudo(pos, [])) {
    if (R.make(pos, m)) {
      const inc = [pos.h1, pos.h2];
      R.hashPos(pos);
      assert.deepEqual([pos.h1, pos.h2], inc, 'incremental hash after ' + R.uciOf(m));
      R.unmake(pos);
    }
    assert.equal(R.toFEN(pos), fen);
    assert.deepEqual([pos.h1, pos.h2], h);
  }
});

// *-*-*-*-*-*-*-*-*-*-*-* special rules *-*-*-*-*-*-*-*-*-*-*-*
test('castling: both sides when clear, never through, into or out of check', () => {
  assert.ok(moves('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1').includes('e1g1'));
  assert.ok(moves('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1').includes('e1c1'));
  // f1 attacked by a rook on f8: no king-side castling
  assert.ok(!moves('1k3r2/8/8/8/8/8/8/R3K2R w KQ - 0 1').includes('e1g1'));
  // g1 attacked: no king-side castling, queen side still fine
  assert.ok(!moves('1k4r1/8/8/8/8/8/8/R3K2R w KQ - 0 1').includes('e1g1'));
  assert.ok(moves('1k4r1/8/8/8/8/8/8/R3K2R w KQ - 0 1').includes('e1c1'));
  // in check: no castling at all
  const inCheck = moves('1k2r3/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  assert.ok(!inCheck.includes('e1g1') && !inCheck.includes('e1c1'));
  // b1 attacked does not stop queen-side castling, b1 occupied does
  assert.ok(moves('1r2k3/8/8/8/8/8/8/R3K2R w KQ - 0 1').includes('e1c1'));
  assert.ok(!moves('4k3/8/8/8/8/8/8/RN2K2R w KQ - 0 1').includes('e1c1'));
  // black castles too, and the rook lands next to the king
  const b = R.replay('r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1', ['e8c8']);
  assert.equal(R.toFEN(b.pos).split(' ')[0], '2kr3r/8/8/8/8/8/8/R3K2R');
  assert.equal(b.sans[0], 'O-O-O');
  // rights are lost once the rook moves and comes back
  const g = R.newGame('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  for (const u of ['h1h2', 'a8a7', 'h2h1', 'a7a8']) assert.ok(R.play(g, u), u);
  assert.equal(R.toFEN(g.pos).split(' ')[2], 'Qk');
});
test('en passant: available right after the double step, illegal when it exposes the king', () => {
  const g2 = R.newGame('4k3/2p5/8/3P4/8/8/8/4K3 b - - 0 1');
  assert.ok(R.play(g2, 'c7c5'));
  const mv = R.play(g2, 'd5c6');
  assert.ok(mv && (mv.flags & R.F_EP) && mv.san === 'dxc6');
  assert.equal(R.pieceAt(g2.pos, 'c5'), 0);
  // the capture would open the fifth rank to the rook: not allowed
  assert.ok(!moves('8/8/8/K1pP3r/8/8/8/7k w - c6 0 1').includes('d5c6'));
  // and the chance is gone one move later
  const g3 = R.newGame('4k3/2p5/8/3P4/8/8/8/4K3 b - - 0 1');
  R.play(g3, 'c7c5'); R.play(g3, 'e1e2'); R.play(g3, 'e8e7');
  assert.ok(!R.legalMoves(g3.pos).some(m => R.mFlags(m) & R.F_EP));
});
test('promotion offers all four pieces and the choice is played', () => {
  const ms = moves('8/P6k/8/8/8/8/8/K7 w - - 0 1').filter(u => u.startsWith('a7a8'));
  assert.deepEqual(ms, ['a7a8b', 'a7a8n', 'a7a8q', 'a7a8r']);
  const g = R.newGame('8/P6k/8/8/8/8/8/K7 w - - 0 1');
  const mv = R.play(g, 'a7', 'a8', 'n');
  assert.equal(mv.san, 'a8=N');
  assert.equal(R.pieceAt(g.pos, 'a8'), R.KNIGHT);
  assert.equal(R.play(R.newGame('8/P6k/8/8/8/8/8/K7 w - - 0 1'), 'a7a8'), null, 'a promotion needs a piece');
});
test('checkmate and stalemate', () => {
  const fool = R.replay(R.START, ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
  assert.deepEqual([R.status(fool).over, R.status(fool).reason, R.status(fool).winner], [true, 'checkmate', 'b']);
  assert.equal(fool.sans.at(-1), 'Qh4#');
  const stale = R.newGame('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.deepEqual([R.status(stale).over, R.status(stale).reason, R.status(stale).winner], [true, 'stalemate', null]);
});
test('threefold repetition draws, including the start position', () => {
  const g = R.newGame();
  const shuffle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  for (const u of shuffle) R.play(g, u);
  assert.equal(R.status(g).over, false, 'twice is not enough');
  for (const u of shuffle) R.play(g, u);
  assert.deepEqual([R.status(g).over, R.status(g).reason], [true, 'threefold']);
  assert.equal(R.play(g, 'e2e4'), null, 'no moves after the game ends');
});
test('repetition ignores an en passant square that cannot be used', () => {
  const g = R.newGame();
  R.play(g, 'e2e4');
  assert.ok(!g.keys.at(-1).endsWith('e3'), 'no black pawn can take on e3');
});
test('fifty-move rule, but mate on the hundredth half-move still wins', () => {
  const g = R.newGame('7k/8/8/8/8/8/R7/K7 w - - 99 80');
  R.play(g, 'a2b2');
  assert.deepEqual([R.status(g).over, R.status(g).reason], [true, 'fifty']);
  const m = R.newGame('7k/8/6K1/8/8/8/8/R7 w - - 99 80');
  R.play(m, 'a1a8');
  assert.equal(R.status(m).reason, 'checkmate');
});
test('insufficient material', () => {
  const dead = fen => R.insufficient(R.parseFEN(fen));
  assert.ok(dead('8/8/4k3/8/8/4K3/8/8 w - - 0 1'));
  assert.ok(dead('8/8/4k3/8/8/4KB2/8/8 w - - 0 1'));
  assert.ok(dead('8/8/4k3/8/8/4KN2/8/8 w - - 0 1'));
  assert.ok(dead('8/8/2b1k3/8/8/4KB2/8/8 w - - 0 1'), 'bishops on the same colour');
  assert.ok(!dead('8/8/3bk3/8/8/4KB2/8/8 w - - 0 1'), 'bishops on opposite colours can mate');
  assert.ok(!dead('8/8/4k3/8/8/4KN2/6N1/8 w - - 0 1'));
  assert.ok(!dead('8/8/4k3/8/8/4K3/4P3/8 w - - 0 1'));
  const g = R.newGame('8/8/4k3/8/3q4/4K3/8/8 w - - 0 1');
  R.play(g, 'e3d4');
  assert.deepEqual([R.status(g).over, R.status(g).reason], [true, 'material']);
});
test('SAN disambiguates by file, rank or square', () => {
  const g = R.newGame('4k3/8/8/8/8/8/4K3/R6R w - - 0 1');
  assert.equal(R.san(g.pos, R.findMove(g.pos, 'a1', 'd1')), 'Rad1');
  const g2 = R.newGame('7k/8/8/R7/8/8/8/R3K3 w Q - 0 1');
  assert.equal(R.san(g2.pos, R.findMove(g2.pos, 'a1', 'a3')), 'R1a3');
  const g3 = R.newGame('7k/8/8/8/8/1Q1Q4/8/1Q2K3 w - - 0 1');
  assert.equal(R.san(g3.pos, R.findMove(g3.pos, 'b3', 'c2')), 'Qb3c2');
  assert.equal(R.replay(R.START, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'e1g1']).sans.at(-1), 'O-O');
});
test('FEN: round trip and strict rejection', () => {
  for (const f of [R.START, KIWIPETE, '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1']) assert.equal(R.toFEN(R.parseFEN(f)), f);
  for (const bad of ['', 'nonsense', '8/8/8/8/8/8/8/8 w - - 0 1', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR x KQkq - 0 1',
    'rnbqkbnr/pppppppp/9/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'Pnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    '4k3/8/8/8/8/8/8/4K2r b - - 0 1', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq e3 0 1', 'x'.repeat(101)]) {
    assert.equal(R.parseFEN(bad), null, bad);
  }
});
test('undo rebuilds the game with its repetition history', () => {
  const g = R.replay(R.START, ['e2e4', 'e7e5', 'g1f3']);
  R.undo(g, 2);
  assert.deepEqual(g.moves, ['e2e4']);
  assert.equal(g.keys.length, 2);
  assert.equal(R.toFEN(g.pos), R.toFEN(R.replay(R.START, ['e2e4']).pos));
});

// *-*-*-*-*-*-*-*-*-*-*-* bot *-*-*-*-*-*-*-*-*-*-*-*
const SAMPLES = [R.START, KIWIPETE, 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10',
  '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 'r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N1PN2/PP3PPP/R2QKB1R w KQ - 0 8', '8/5k2/8/3K4/8/8/8/4Q3 w - - 0 1'];
test('every level answers with a legal move within about 300 ms', () => {
  for (const level of ['rookie', 'easy', 'normal', 'hard']) {
    for (const fen of SAMPLES) {
      const t = performance.now(), r = B.think({ fen }, { level }), ms = performance.now() - t;
      assert.ok(R.findMove(R.parseFEN(fen), r.uci.slice(0, 2), r.uci.slice(2, 4), r.uci[4]), `${level} ${r.uci}`);
      assert.ok(ms < 320, `${level} took ${Math.round(ms)} ms on ${fen}`);
    }
  }
});
test('normal and hard find a mate in one; hard finds a mate in two', () => {
  for (const level of ['normal', 'hard']) {
    assert.equal(B.think({ fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1' }, { level }).uci, 'd1d8');
    assert.equal(B.think({ fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4' }, { level }).uci, 'h5f7');
  }
  const r = B.think({ fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1' }, { level: 'hard' });
  const g = R.newGame('k7/8/1K6/8/8/8/8/7R w - - 0 1');
  R.play(g, r.uci);
  assert.ok(r.score > 29000, 'hard sees the mate');
});
test('hard takes a hanging queen, both stronger levels see a fork, easy varies', () => {
  const middle = 'r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N1PN2/PP3PPP/R2QKB1R w KQ - 0 8';
  let seed = 7; const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const easy = new Set();
  for (let i = 0; i < 24; i++) easy.add(B.think({ fen: middle }, { level: 'easy', random }).uci);
  assert.ok(easy.size >= 4, `easy varies (${[...easy].join(' ')})`);
  // a knight fork of king and rook: normal and hard both see it
  const fork = 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1';
  for (const level of ['normal', 'hard']) assert.equal(B.think({ fen: fork }, { level, random }).uci, 'b5c7', level);
  const free = '4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1';
  assert.equal(B.think({ fen: free }, { level: 'hard' }).uci, 'd2d5');
});
test('the bot replays the game history and steps away from a repetition when winning', () => {
  // white is a queen up and has already shuffled once; going back to a1 would repeat
  const start = '6k1/8/6K1/8/8/8/8/Q7 w - - 0 1';
  const hist = ['a1a2', 'g8h8', 'a2a1', 'h8g8'];
  const r = B.think({ start, moves: hist }, { level: 'hard' });
  assert.ok(r.score > 500, 'winning');
  const g = R.replay(start, hist);
  R.play(g, r.uci);
  assert.notEqual(R.status(g).reason, 'threefold');
});

// *-*-*-*-*-*-*-*-*-*-*-* the gentle levels against a simple greedy player *-*-*-*-*-*-*-*-*-*-*-*
const seeded = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const PV = [0, 1, 3, 3, 5, 9, 0];
// Greedy: mate in one if there is one, else the biggest material gain that is
// not handed straight back, a small nudge for checks, random ties.
function greedy(pos, rand) {
  let best = 0, bs = -1e9;
  for (const m of R.legalMoves(pos)) {
    const to = R.mTo(m), piece = R.mPromo(m) || (pos.b[R.mFrom(m)] & 7);
    const gain = (R.mFlags(m) & R.F_EP ? 1 : PV[pos.b[to] & 7]) + (R.mPromo(m) ? PV[R.mPromo(m)] - 1 : 0);
    R.make(pos, m);
    const them = pos.side, check = R.inCheck(pos), mate = check && !R.legalMoves(pos).length;
    const hit = R.attacked(pos, to, them), guard = R.attacked(pos, to, them ^ R.BLACK);
    R.unmake(pos);
    if (mate) return m;
    const loss = hit && !guard ? PV[piece] : hit && PV[piece] > gain ? PV[piece] - gain : 0;
    const sc = gain - loss + (check ? 0.3 : 0) + rand() * 0.2;
    if (sc > bs) { bs = sc; best = m; }
  }
  return best;
}
function versusGreedy(level, seed, greedyWhite) {
  const g = R.newGame(), rand = seeded(seed), botRand = seeded(seed * 7 + 1);
  while (g.moves.length < 400) {
    const st = R.status(g);
    if (st.over) return st.winner ? (st.winner === (greedyWhite ? 'w' : 'b') ? 'greedy' : 'bot') : 'draw';
    const mine = (g.pos.side === R.WHITE) === greedyWhite;
    const u = mine ? R.uciOf(greedy(g.pos, rand)) : B.think({ start: g.start, moves: g.moves }, { level, random: botRand }).uci;
    assert.ok(R.play(g, u), `${level} played an illegal move ${u}`);
  }
  return 'draw';
}
test('rookie loses to a simple greedy player in most seeded games', () => {
  const tally = { greedy: 0, bot: 0, draw: 0 };
  for (let i = 1; i <= 16; i++) tally[versusGreedy('rookie', i, i % 2 === 1)]++;
  assert.ok(tally.greedy >= 12, JSON.stringify(tally));
  assert.equal(tally.bot, 0, JSON.stringify(tally));
});
test('easy loses to the greedy player at least sometimes', () => {
  const tally = { greedy: 0, bot: 0, draw: 0 };
  for (let i = 1; i <= 16; i++) tally[versusGreedy('easy', i, i % 2 === 1)]++;
  assert.ok(tally.greedy >= 4, JSON.stringify(tally));
});
test('rookie never takes a mate in one when anything else is legal', () => {
  const fen = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
  const random = seeded(5);
  for (let i = 1; i <= 40; i++) assert.notEqual(B.think({ fen }, { level: 'rookie', random }).uci, 'd1d8');
});
test('easy sometimes misses a free capture, normal never does', () => {
  const fen = '4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1';
  let missed = 0;
  const random = seeded(11);
  for (let i = 1; i <= 40; i++) if (B.think({ fen }, { level: 'easy', random }).uci !== 'd2d5') missed++;
  assert.ok(missed >= 6 && missed <= 30, `easy missed the free queen ${missed} of 40 times`);
  for (let i = 1; i <= 5; i++) assert.equal(B.think({ fen }, { level: 'normal', random: seeded(i) }).uci, 'd2d5');
});
test('the hint is a legal, deterministic, normal-strength move', () => {
  const fen = 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1';
  assert.equal(B.hint({ fen }).uci, 'b5c7');
  const a = B.hint({ start: R.START, moves: ['e2e4', 'e7e5'] }).uci, b = B.hint({ start: R.START, moves: ['e2e4', 'e7e5'] }).uci;
  assert.equal(a, b);
  assert.ok(R.play(R.replay(R.START, ['e2e4', 'e7e5']), a));
});

// *-*-*-*-*-*-*-*-*-*-*-* network state *-*-*-*-*-*-*-*-*-*-*-*
const stateOf = (moves, extra = {}) => {
  const g = R.replay(R.START, moves);
  return { v: 1, phase: 'play', mode: 'friend', hostColor: 'w', level: 'normal', n: moves.length, start: R.START, moves, fen: g ? R.toFEN(g.pos) : R.START, ...extra };
};
test('cleanState accepts a verified game and rejects anything off', () => {
  const ok = cleanState(stateOf(['e2e4', 'e7e5']));
  assert.ok(ok && ok.game.moves.length === 2);
  assert.equal(cleanState(stateOf(['e2e5'])), null, 'illegal move');
  assert.equal(cleanState({ ...stateOf(['e2e4']), fen: R.START }), null, 'fen does not match the moves');
  assert.equal(cleanState({ ...stateOf([]), phase: 'over' }), null, 'claims an ending that is not there');
  assert.equal(cleanState({ ...stateOf([]), mode: 'chaos' }), null);
  assert.ok(cleanState({ ...stateOf([]), mode: 'bot', level: 'rookie' }), 'rookie is a level');
  assert.equal(cleanState({ ...stateOf([]), level: 'godlike' }), null);
  assert.equal(cleanState({ ...stateOf([]), hostColor: 'x' }), null);
  assert.equal(cleanState({ ...stateOf([]), moves: ['e2e4'.repeat(3)] }), null);
  assert.equal(cleanState({ ...stateOf([]), moves: new Array(R.MAX_PLIES + 1).fill('g1f3') }), null, 'too long');
  assert.equal(cleanState({ ...stateOf([]), start: 'x'.repeat(200) }), null);
  assert.equal(cleanState(null), null);
  assert.equal(cleanState([]), null);
  const mate = stateOf(['f2f3', 'e7e5', 'g2g4', 'd8h4'], { phase: 'over' });
  assert.ok(cleanState(mate));
  assert.equal(cleanState({ ...mate, phase: 'play' }), null, 'a finished game cannot still be in play');
});
test('cleanState fast path extends a verified game without replaying it', () => {
  const prev = R.replay(R.START, ['e2e4', 'e7e5']);
  const next = cleanState(stateOf(['e2e4', 'e7e5', 'g1f3']), prev);
  assert.deepEqual(next.game.moves, ['e2e4', 'e7e5', 'g1f3']);
  assert.deepEqual(prev.moves, ['e2e4', 'e7e5'], 'the previous game is untouched');
  assert.equal(JSON.stringify(stateOf(new Array(0))).length < 16384, true);
});
