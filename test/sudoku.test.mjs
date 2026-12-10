// sudoku: generator, solver, levels, determinism, hints and the strict
// network checks. Run: node --test test/sudoku.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const G = await import(new URL('../games/sudoku/gen.js', import.meta.url));
const { cleanState, cleanDelta, cleanPut } = await import(new URL('../games/sudoku/index.js', import.meta.url));

const SEEDS = [1, 2, 3, 42, 777, 2026, 31337, 4294967295];
const clueCount = p => [...p].filter(c => c !== '0').length;

// *-*-*-*-*-*-*-*-*-*-*-* solver *-*-*-*-*-*-*-*-*-*-*-*
test('solver solves a known puzzle to its known answer', () => {
  const p = '530070000600195000098000060800060003400803001700020006060000280000419005000080079';
  const s = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
  const out = G.solve(p, 2);
  assert.equal(out.count, 1);
  assert.equal(G.toString(out.solution), s);
});
test('solver counts two solutions on an ambiguous grid and none on a broken one', () => {
  // blank a rectangle a,b / b,a that spans two boxes: the pair can swap
  const s = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
  let rect = null;
  for (let r1 = 0; r1 < 9 && !rect; r1++) for (let r2 = r1 + 1; r2 < 9 && !rect; r2++) for (let c1 = 0; c1 < 9 && !rect; c1++) for (let c2 = c1 + 1; c2 < 9 && !rect; c2++) {
    const boxes = new Set([r1, r2].flatMap(r => [c1, c2].map(c => ((r / 3) | 0) * 3 + ((c / 3) | 0))));
    if (boxes.size === 2 && s[r1 * 9 + c1] === s[r2 * 9 + c2] && s[r1 * 9 + c2] === s[r2 * 9 + c1]) rect = [r1 * 9 + c1, r1 * 9 + c2, r2 * 9 + c1, r2 * 9 + c2];
  }
  assert.ok(rect, 'the known grid has a swappable rectangle');
  const blank = [...s]; for (const i of rect) blank[i] = '0';
  assert.equal(G.solve(blank.join(''), 2).count, 2);
  assert.equal(G.solve('11' + '0'.repeat(79), 2).count, 0);
  assert.equal(G.solve('0'.repeat(81), 2).count, 2);
});
test('valid and complete reject repeated digits in rows, columns and boxes', () => {
  const s = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
  assert.ok(G.valid(s) && G.complete(s));
  const row = [...s]; [row[0], row[1]] = [row[1], row[0]]; assert.ok(!G.valid(row.join('')));
  const col = [...s]; col[9] = col[0]; assert.ok(!G.valid(col.join('')));
  assert.ok(!G.complete('0' + s.slice(1)));
});

// *-*-*-*-*-*-*-*-*-*-*-* generator *-*-*-*-*-*-*-*-*-*-*-*
for (const level of G.LEVELS) {
  test(`${level}: unique, valid, ${G.CLUES[level]} clues, graded, consistent with its solution`, () => {
    for (const seed of SEEDS) {
      const p = G.generate(seed, level);
      assert.equal(p.puzzle.length, 81); assert.equal(p.solution.length, 81);
      assert.ok(G.valid(p.puzzle), 'givens break no rule');
      assert.ok(G.complete(p.solution), 'the solution is a full valid grid');
      for (let i = 0; i < 81; i++) if (p.puzzle[i] !== '0') assert.equal(p.puzzle[i], p.solution[i]);
      const out = G.solve(p.puzzle, 2);
      assert.equal(out.count, 1, `seed ${seed} has exactly one solution`);
      assert.equal(G.toString(out.solution), p.solution, 'the solver finds the stored solution');
      assert.equal(clueCount(p.puzzle), G.CLUES[level]);
      assert.equal(p.clues, G.CLUES[level]);
      assert.ok(G.GRADE[level](G.toCells(p.puzzle)), `seed ${seed} needs the ${level} techniques`);
    }
  });
}
test('levels get harder: fewer clues and more technique', () => {
  const c = G.LEVELS.map(l => G.CLUES[l]);
  assert.deepEqual([...c].sort((a, b) => b - a), c);
  const p = G.generate(9, 'easy'), h = G.generate(9, 'hard'), x = G.generate(9, 'expert');
  assert.equal(G.singlesLeft(p.puzzle), 0, 'easy falls to singles');
  assert.ok(G.singlesLeft(h.puzzle) > 0 && G.logicLeft(h.puzzle) === 0, 'hard needs pairs or locked candidates, not guessing');
  assert.ok(G.logicLeft(x.puzzle) > 0, 'expert needs more than that');
});
test('the same seed and level give the same puzzle; other seeds or levels do not', () => {
  for (const level of G.LEVELS) {
    const a = G.generate(123456, level), b = G.generate(123456, level), c = G.generate(123457, level);
    assert.deepEqual(a, b);
    assert.notEqual(a.puzzle, c.puzzle);
  }
  assert.notEqual(G.generate(5, 'easy').solution, G.generate(5, 'medium').solution);
});
test('generation is quick enough for the page (each level under 250 ms in node)', () => {
  for (const level of G.LEVELS) {
    const t = performance.now();
    for (const seed of SEEDS) G.generate(seed, level);
    const per = (performance.now() - t) / SEEDS.length;
    assert.ok(per < 250, `${level} ${per.toFixed(1)} ms`);
  }
});

// *-*-*-*-*-*-*-*-*-*-*-* hints *-*-*-*-*-*-*-*-*-*-*-*
test('a hint is a true deduction: naked or hidden single that matches the solution', () => {
  for (const seed of SEEDS) {
    const p = G.generate(seed, 'medium'), g = G.toCells(p.puzzle), sol = G.toCells(p.solution);
    const h = G.single(g, 40);
    assert.ok(h, 'medium always has a single');
    assert.equal(h.d, sol[h.i]);
    if (h.why === 'naked') assert.equal(G.popcount(G.candidates(g, h.i)), 1);
    else assert.ok(['row', 'col', 'box'].includes(h.why));
  }
  // a cell whose row, column and box hold the other eight digits
  const s = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
  const g = G.toCells('0' + s.slice(1));
  assert.deepEqual(G.single(g, 0), { i: 0, d: 5, why: 'naked', unit: -1 });
});

// *-*-*-*-*-*-*-*-*-*-*-* network checks *-*-*-*-*-*-*-*-*-*-*-*
const P = G.generate(77, 'easy');
const base = () => ({ v: 1, phase: 'play', mode: 'coop', level: 'easy', seed: 77, n: 3, paused: false, el: 1000, p: P.puzzle, s: P.solution, b: P.puzzle, o: '0'.repeat(81), hearts: 3, hints: 3, cur: [-1, -1], pick: { mode: 'coop', level: 'easy' }, race: null, done: null });
test('cleanState accepts a well-formed host state', () => {
  const s = cleanState(base());
  assert.ok(s);
  assert.equal(s.b.length, 81);
});
test('cleanState rejects broken shapes, wrong lengths, foreign digits and lies', () => {
  const bad = [
    null, [], 'x', { ...base(), v: 2 }, { ...base(), phase: 'won' }, { ...base(), mode: 'versus' }, { ...base(), level: 'insane' },
    { ...base(), n: -1 }, { ...base(), n: 1.5 }, { ...base(), seed: -4 }, { ...base(), el: -1 }, { ...base(), el: 1e12 },
    { ...base(), p: P.puzzle.slice(1) }, { ...base(), s: P.solution.replace('1', '2') }, { ...base(), p: 'x' + P.puzzle.slice(1) },
    { ...base(), b: P.puzzle.slice(0, 80) + 'a' }, { ...base(), o: '9'.repeat(81) }, { ...base(), hearts: 4 }, { ...base(), hints: -1 },
    { ...base(), cur: [99, 0] }, { ...base(), cur: 'a' },
    // a board that contradicts its givens
    { ...base(), b: (() => { const j = [...P.puzzle].findIndex(c => c !== '0'); const b = [...P.puzzle]; b[j] = String(+b[j] % 9 + 1); return b.join(''); })() },
    // an owner on an empty cell
    { ...base(), o: (() => { const j = [...P.puzzle].findIndex(c => c === '0'); const o = [...'0'.repeat(81)]; o[j] = '1'; return o.join(''); })() },
    // a puzzle that is not solved by its solution
    { ...base(), p: '0'.repeat(81) }
  ];
  bad.forEach((v, k) => assert.equal(cleanState(v), null, `case ${k}`));
});
test('cleanState checks race progress strictly', () => {
  const race = { ...base(), mode: 'race', b: null, o: null, race: [{ f: '0'.repeat(81), m: 0, h: 3, t: null, q: false }, { f: '0'.repeat(81), m: 2, h: 1, t: null, q: false }] };
  assert.ok(cleanState(race));
  assert.equal(cleanState({ ...race, race: [race.race[0]] }), null);
  assert.equal(cleanState({ ...race, race: [race.race[0], { ...race.race[1], f: '2'.repeat(81) }] }), null);
  assert.equal(cleanState({ ...race, race: [race.race[0], { ...race.race[1], m: 'many' }] }), null);
  assert.equal(cleanState({ ...race, race: [race.race[0], { ...race.race[1], t: -5 }] }), null);
});
test('cleanDelta and cleanPut take only exact, small payloads', () => {
  assert.ok(cleanDelta({ kind: 'd', n: 4, b: 0, i: 10, v: 3, by: 1, ok: true, hearts: 3, hints: 2, why: null, el: 5 }));
  for (const v of [{ kind: 'd', n: 4, b: 0, i: 81, v: 3, by: 1, ok: true, hearts: 3, hints: 2, el: 5 }, { kind: 'd', n: 4, b: 0, i: 1, v: 10, by: 1, ok: true, hearts: 3, hints: 2, el: 5 }, { kind: 'd', n: 4, b: 2, i: 1, v: 1, by: 1, ok: true, hearts: 3, hints: 2, el: 5 }, { kind: 'd', n: 4, b: 0, i: 1, v: 1, by: 5, ok: true, hearts: 3, hints: 2, el: 5 }, { kind: 'd', n: 4, b: 0, i: 1, v: 1, by: 1, ok: 'yes', hearts: 3, hints: 2, el: 5 }, { kind: 'd', n: 4, b: 0, i: 1, v: 1, by: 1, ok: true, hearts: 3, hints: 2, why: 'magic', el: 5 }])
    assert.equal(cleanDelta(v), null);
  assert.deepEqual(cleanPut({ kind: 'put', i: 0, v: 9 }), { i: 0, v: 9 });
  for (const v of [{ kind: 'put', i: -1, v: 1 }, { kind: 'put', i: 3, v: 1.5 }, { kind: 'put', i: '3', v: 1 }, { kind: 'put', i: 3 }, null])
    assert.equal(cleanPut(v), null);
});
