// wiggle garden rules. Pure data, no DOM: the host runs step(), guests only
// render validated snapshots. Two worms share one walled cottage garden, one
// score and three hearts. Bites grow the garden through five stages; each
// stage is faster and plants new hedge bushes. Sixty bites = full bloom.

// *-*-*-*-*-*-*-*-*-*-*-* rules *-*-*-*-*-*-*-*-*-*-*-*
export const TILE = 12;
export const FOOD = { berry: 1, blue: 1, carrot: 2, plum: 2, gold: 5 };
export const KINDS = Object.keys(FOOD);
export const STAGE_AT = [0, 6, 15, 27, 42];
export const BLOOM_AT = 60;
export const HEARTS = 3;
export const LIMITS = { min: 10, max: 32 };
export const RESULTS = ['', 'bloomed', 'rested', 'garden-full'];
export const EVENTS = ['eat', 'together', 'bonk', 'boop', 'stage', 'wake', 'respawn', 'fade', 'end'];
const SPEED = [170, 154, 140, 128, 118];
const PLANT = [0, 2, 2, 3, 3];
export const DIZZY = 9;
export const SPROUT = 12;
export const TOGETHER = 7;
export const GOLD_LIFE = 70;
const COMBO = 9;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// *-*-*-*-*-*-*-*-*-*-*-* layout *-*-*-*-*-*-*-*-*-*-*-*
// Garden furniture in the corners. It is solid: worms bonk into it.
export function decor(w, h) {
  return [
    { k: 'shed', x: 0, y: 0, w: 3, h: 2 },
    { k: 'pots', x: w - 2, y: 0, w: 2, h: 1 },
    { k: 'hive', x: 0, y: h - 1, w: 1, h: 1 },
    { k: 'pond', x: w - 3, y: h - 2, w: 3, h: 2 }
  ];
}
function decorMask(w, h) {
  const m = new Uint8Array(w * h);
  for (const d of decor(w, h)) {
    for (let y = d.y; y < d.y + d.h; y++) {
      for (let x = d.x; x < d.x + d.w; x++) {
        m[y * w + x] = 1;
      }
    }
  }
  return m;
}

// Pick a grid for the board box (device pixels) so cells stay a comfortable size.
// Returns {w, h}. Frame = hedge + path around the lawn, in art pixels.
export const FRAME = 14;
export const need = (w, h) => [w * TILE + 2 * FRAME, h * TILE + 2 * FRAME + 6];
export function chooseGrid(boxW, boxH, target = 380) {
  let bestGrid = { w: 24, h: 16 }, bestScore = Infinity;
  const [fw, fh] = need(0, 0);
  for (let s = 1; s <= 10; s++) {
    const cols = Math.min(30, Math.floor((boxW / s - fw) / TILE));
    const rows = Math.min(30, Math.floor((boxH / s - fh) / TILE));
    if (cols < 14 || rows < 12) {
      continue;
    }
    const score = Math.abs(Math.log(cols * rows / target));
    if (score < bestScore) {
      bestScore = score;
      bestGrid = { w: cols, h: rows };
    }
  }
  if (bestScore === Infinity) {
    bestGrid = boxW >= boxH ? { w: 22, h: 14 } : { w: 14, h: 20 };
  }
  return bestGrid;
}

// *-*-*-*-*-*-*-*-*-*-*-* state *-*-*-*-*-*-*-*-*-*-*-*
export function newGame(w, h, rand = Math.random) {
  const a = Math.max(3, Math.floor(h / 3)), b = Math.min(h - 4, h - 1 - Math.floor(h / 3));
  const s = {
    v: 1, w, h, seed: Math.floor(rand() * 2147483647), tick: 0, ms: SPEED[0], cd: 0, on: false,
    snakes: [
      { body: [[3, a], [2, a], [1, a]], d: [1, 0], g: 0, dz: 0, ate: -99, au: false },
      { body: [[w - 4, b], [w - 3, b], [w - 2, b]], d: [-1, 0], g: 0, dz: 0, ate: -99, au: false }
    ],
    food: [], bushes: [], score: 0, bites: 0, stage: 0, hearts: HEARTS, together: 0,
    combo: 0, comboAt: -99, pairAt: -99, over: false, paused: false, result: '', ev: [], evn: 0
  };
  refill(s, rand);
  return s;
}

function emit(s, e) {
  s.evn++;
  s.ev.push({ n: s.evn, ...e });
  if (s.ev.length > 10) {
    s.ev.splice(0, s.ev.length - 10);
  }
}

export const solid = (s, b) => s.tick - b.t >= SPROUT;

// 0 free, 1 decor, 2 solid bush, 3 sprout, 4 worm.
export function occupancy(s) {
  const m = decorMask(s.w, s.h);
  for (const b of s.bushes) {
    m[b.y * s.w + b.x] = solid(s, b) ? 2 : 3;
  }
  for (const a of s.snakes) {
    for (const [x, y] of a.body) {
      m[y * s.w + x] = 4;
    }
  }
  return m;
}
const inside = (s, x, y) => x >= 0 && y >= 0 && x < s.w && y < s.h;
const foodAt = (s, x, y) => s.food.findIndex(f => f.x === x && f.y === y);

// *-*-*-*-*-*-*-*-*-*-*-* growth *-*-*-*-*-*-*-*-*-*-*-*
function pickKind(s, rand) {
  if (s.stage >= 1 && !s.food.some(f => f.k === 'gold') && rand() < 0.07) {
    return 'gold';
  }
  const pool = ['berry', 'blue'];
  if (s.stage >= 1) {
    pool.push('carrot');
  }
  if (s.stage >= 2) {
    pool.push('plum');
  }
  return pool[Math.floor(rand() * pool.length)];
}
export function refill(s, rand = Math.random) {
  const want = s.stage >= 2 ? 3 : 2;
  while (s.food.length < want) {
    const m = occupancy(s), free = [];
    const heads = s.snakes.map(a => a.body[0]);
    for (let y = 0; y < s.h; y++) {
      for (let x = 0; x < s.w; x++) {
        if (m[y * s.w + x] || foodAt(s, x, y) >= 0) {
          continue;
        }
        // Never directly under a head's next cell: it would feel like a free gift.
        if (heads.some(([hx, hy]) => Math.abs(hx - x) + Math.abs(hy - y) < 2)) {
          continue;
        }
        free.push([x, y]);
      }
    }
    if (!free.length) {
      return false;
    }
    const [x, y] = free[Math.min(free.length - 1, Math.floor(rand() * free.length))];
    s.food.push({ x, y, k: pickKind(s, rand), t: s.tick });
  }
  return true;
}
function plant(s, rand, count) {
  for (let n = 0; n < count; n++) {
    const m = occupancy(s), spots = [];
    for (let y = 0; y < s.h; y++) {
      for (let x = 0; x < s.w; x++) {
        if (m[y * s.w + x] || foodAt(s, x, y) >= 0) {
          continue;
        }
        let ok = true;
        // Keep a free ring so bushes never seal a corridor or hug furniture.
        for (let j = -1; j <= 1 && ok; j++) {
          for (let i = -1; i <= 1 && ok; i++) {
            const xx = x + i, yy = y + j;
            if (inside(s, xx, yy) && (m[yy * s.w + xx] === 1 || m[yy * s.w + xx] === 2 || m[yy * s.w + xx] === 3)) {
              ok = false;
            }
          }
        }
        for (const a of s.snakes) {
          const [hx, hy] = a.body[0];
          if (Math.abs(hx - x) + Math.abs(hy - y) < 5) {
            ok = false;
          }
        }
        if (ok) {
          spots.push([x, y]);
        }
      }
    }
    if (!spots.length) {
      return;
    }
    const [x, y] = spots[Math.floor(rand() * spots.length)];
    s.bushes.push({ x, y, t: s.tick });
  }
}

// *-*-*-*-*-*-*-*-*-*-*-* movement *-*-*-*-*-*-*-*-*-*-*-*
const reverseOf = (a, d) => a.body.length > 1 && a.body[0][0] + d[0] === a.body[1][0] && a.body[0][1] + d[1] === a.body[1][1];
export function canTurn(a, d) {
  return !reverseOf(a, d);
}
function freeCell(s, m, x, y) {
  return inside(s, x, y) && (m[y * s.w + x] === 0 || m[y * s.w + x] === 3);
}
function area(s, m, x, y, limit) {
  const seen = new Uint8Array(s.w * s.h), q = [[x, y]];
  seen[y * s.w + x] = 1;
  let n = 0;
  while (q.length && n < limit) {
    const [cx, cy] = q.pop();
    n++;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (freeCell(s, m, nx, ny) && !seen[ny * s.w + nx]) {
        seen[ny * s.w + nx] = 1;
        q.push([nx, ny]);
      }
    }
  }
  return n;
}
// A bonked worm wakes up facing a free way, or pops out of the soil somewhere safe.
function wake(s, i, rand) {
  const a = s.snakes[i], m = occupancy(s), [hx, hy] = a.body[0];
  const options = DIRS.filter(d => canTurn(a, d) && freeCell(s, m, hx + d[0], hy + d[1]));
  if (options.length) {
    const keep = options.find(d => d[0] === a.d[0] && d[1] === a.d[1]);
    a.d = keep || options.map(d => [d, area(s, m, hx + d[0], hy + d[1], 200)]).sort((p, q) => q[1] - p[1])[0][0];
    emit(s, { k: 'wake', s: i, x: hx, y: hy });
    return;
  }
  const len = a.body.length;
  a.body = [];
  const m2 = occupancy(s), spots = [];
  const other = s.snakes[1 - i].body[0];
  for (let y = 1; y < s.h - 1; y++) {
    for (let x = 1; x < s.w - 1; x++) {
      for (const d of DIRS) {
        const bx = x - d[0], by = y - d[1];
        if (freeCell(s, m2, x, y) && freeCell(s, m2, bx, by) && freeCell(s, m2, x + d[0], y + d[1]) && foodAt(s, x, y) < 0
          && (!other || Math.abs(other[0] - x) + Math.abs(other[1] - y) > 4)) {
          spots.push([x, y, d, area(s, m2, x + d[0], y + d[1], 60)]);
        }
      }
    }
  }
  spots.sort((p, q) => q[3] - p[3]);
  const top = spots.slice(0, Math.max(1, Math.ceil(spots.length / 4)));
  const pick = top[Math.floor(rand() * top.length)];
  if (!pick) {
    a.body = [[hx, hy]];
    a.d = [1, 0];
    return;
  }
  const [x, y, d] = pick;
  a.body = [[x, y], [x - d[0], y - d[1]]];
  a.d = d;
  a.g = Math.max(0, len - 2);
  emit(s, { k: 'respawn', s: i, x, y });
}

// One garden tick. want[i] is the direction seat i asked for (or null).
export function step(s, rand = Math.random, want = [null, null]) {
  if (!s.on || s.over || s.paused || s.cd > 0) {
    return;
  }
  s.tick++;
  const moving = [];
  s.snakes.forEach((a, i) => {
    const d = want[i];
    if (d && canTurn(a, d)) {
      a.d = d;
    }
    if (a.dz > 0) {
      a.dz--;
      if (a.dz === 0) {
        wake(s, i, rand);
      }
      return;
    }
    moving.push(i);
  });
  // Sprouts wait while a worm lies on them, so a bush never grows inside a body.
  const m0 = occupancy(s);
  for (const b of s.bushes) {
    if (!solid(s, b) && m0[b.y * s.w + b.x] === 4) {
      b.t++;
    }
  }
  const m = occupancy(s);
  const next = new Map();
  for (const i of moving) {
    const a = s.snakes[i];
    next.set(i, [a.body[0][0] + a.d[0], a.body[0][1] + a.d[1]]);
  }
  const vacated = new Set();
  for (const i of moving) {
    const a = s.snakes[i], [nx, ny] = next.get(i);
    const eats = inside(s, nx, ny) && foodAt(s, nx, ny) >= 0;
    if (!eats && a.g === 0) {
      const [tx, ty] = a.body[a.body.length - 1];
      vacated.add(ty * s.w + tx);
    }
  }
  const bonked = [];
  for (const i of moving) {
    const [nx, ny] = next.get(i);
    let hit = !inside(s, nx, ny);
    if (!hit) {
      const v = m[ny * s.w + nx];
      hit = v === 1 || v === 2 || (v === 4 && !vacated.has(ny * s.w + nx));
    }
    const j = moving.find(k => k !== i && next.get(k)[0] === nx && next.get(k)[1] === ny);
    if (j !== undefined) {
      hit = true;
    }
    if (hit) {
      bonked.push(i);
    }
  }
  // Two heads meeting is a "boop": both see stars, the garden loses one heart.
  const boop = bonked.length === 2 && (() => {
    const [p, q] = [next.get(0), next.get(1)], [h0, h1] = [s.snakes[0].body[0], s.snakes[1].body[0]];
    return (p[0] === q[0] && p[1] === q[1]) || (p[0] === h1[0] && p[1] === h1[1]) || (q[0] === h0[0] && q[1] === h0[1]);
  })();
  if (bonked.length) {
    s.combo = 0;
    s.hearts = Math.max(0, s.hearts - (boop ? 1 : bonked.length));
    for (const i of bonked) {
      const [nx, ny] = next.get(i), [hx, hy] = s.snakes[i].body[0];
      s.snakes[i].dz = DIZZY;
      emit(s, { k: boop ? 'boop' : 'bonk', s: i, x: inside(s, nx, ny) ? nx : hx, y: inside(s, nx, ny) ? ny : hy });
    }
  }
  for (const i of moving) {
    if (bonked.includes(i)) {
      continue;
    }
    const a = s.snakes[i], [nx, ny] = next.get(i);
    a.body.unshift([nx, ny]);
    const fi = foodAt(s, nx, ny);
    if (fi >= 0) {
      const f = s.food.splice(fi, 1)[0], p = FOOD[f.k];
      s.score += p;
      s.bites++;
      s.combo = s.tick - s.comboAt <= COMBO ? s.combo + 1 : 1;
      s.comboAt = s.tick;
      a.g += 1;
      emit(s, { k: 'eat', s: i, x: nx, y: ny, f: f.k, p, c: Math.min(99, s.combo) });
      const o = s.snakes[1 - i];
      if (s.tick - o.ate <= TOGETHER && o.ate > s.pairAt) {
        s.score += 3;
        s.together++;
        s.pairAt = s.tick;
        emit(s, { k: 'together', s: i, x: nx, y: ny, p: 3 });
      }
      a.ate = s.tick;
    }
    if (a.g > 0) {
      a.g--;
    } else {
      a.body.pop();
    }
  }
  for (let n = s.food.length - 1; n >= 0; n--) {
    const f = s.food[n];
    if (f.k === 'gold' && s.tick - f.t > GOLD_LIFE) {
      s.food.splice(n, 1);
      emit(s, { k: 'fade', x: f.x, y: f.y, f: 'gold' });
    }
  }
  let st = 0;
  while (st + 1 < STAGE_AT.length && s.bites >= STAGE_AT[st + 1]) {
    st++;
  }
  if (st > s.stage) {
    s.stage = st;
    plant(s, rand, PLANT[st]);
    emit(s, { k: 'stage', p: st });
  }
  s.ms = Math.max(106, SPEED[s.stage] - (s.bites - STAGE_AT[s.stage]));
  if (s.bites >= BLOOM_AT) {
    s.score += s.hearts * 5;
    finish(s, 'bloomed');
    return;
  }
  if (s.hearts <= 0) {
    finish(s, 'rested');
    return;
  }
  if (!refill(s, rand) && !s.food.length) {
    finish(s, 'garden-full');
  }
}
function finish(s, result) {
  s.over = true;
  s.result = result;
  emit(s, { k: 'end', p: RESULTS.indexOf(result) });
}

// *-*-*-*-*-*-*-*-*-*-*-* friendly bot *-*-*-*-*-*-*-*-*-*-*-*
// Fern, the bot gardener: walks to food by BFS, leaves fruit that is closer to
// you, never walks into a pocket smaller than itself and sometimes stops to sniff.
export function botWant(s, i, rand = Math.random) {
  const a = s.snakes[i], o = s.snakes[1 - i];
  if (!s.on || s.over || s.cd > 0 || !a.body.length) {
    return null;
  }
  const m = occupancy(s), [hx, hy] = a.body[0];
  // Our tail moves away this tick; the other head may step anywhere next to it.
  if (a.g === 0 && a.body.length > 1) {
    const [tx, ty] = a.body[a.body.length - 1];
    m[ty * s.w + tx] = 0;
  }
  for (const b of s.bushes) {
    if (SPROUT - (s.tick - b.t) <= 3) {
      m[b.y * s.w + b.x] = 2;
    }
  }
  if (o.body.length && o.dz === 0) {
    const [ox, oy] = o.body[0];
    for (const [dx, dy] of DIRS) {
      if (inside(s, ox + dx, oy + dy) && m[(oy + dy) * s.w + ox + dx] === 0) {
        m[(oy + dy) * s.w + ox + dx] = 5;
      }
    }
  }
  const pass = (x, y) => inside(s, x, y) && (m[y * s.w + x] === 0 || m[y * s.w + x] === 3);
  const first = new Int16Array(s.w * s.h).fill(-1), dist = new Int16Array(s.w * s.h).fill(-1), q = [];
  const options = DIRS.map((d, k) => [d, k]).filter(([d]) => canTurn(a, d) && pass(hx + d[0], hy + d[1]));
  for (const [d, k] of options) {
    const c = (hy + d[1]) * s.w + hx + d[0];
    first[c] = k;
    dist[c] = 1;
    q.push(c);
  }
  for (let h = 0; h < q.length; h++) {
    const c = q[h], x = c % s.w, y = (c - x) / s.w;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, n = ny * s.w + nx;
      if (pass(nx, ny) && dist[n] < 0) {
        dist[n] = dist[c] + 1;
        first[n] = first[c];
        q.push(n);
      }
    }
  }
  const safe = new Map();
  for (const [d, k] of options) {
    safe.set(k, area(s, m, hx + d[0], hy + d[1], a.body.length + 8));
  }
  const need = a.body.length + 2;
  let choice = -1, bestCost = Infinity;
  const oh = o.body[0];
  for (const f of s.food) {
    const c = f.y * s.w + f.x;
    if (dist[c] < 0 || safe.get(first[c]) < need) {
      continue;
    }
    const theirs = oh ? Math.abs(oh[0] - f.x) + Math.abs(oh[1] - f.y) : 99;
    let cost = dist[c];
    if (theirs + 1 < dist[c]) {
      cost += 9;
    }
    if (f.k === 'gold') {
      cost -= 4;
    }
    if (s.tick - o.ate <= TOGETHER - 2 && o.ate > s.pairAt) {
      cost -= 2;
    }
    if (cost < bestCost) {
      bestCost = cost;
      choice = first[c];
    }
  }
  const safest = [...safe.entries()].sort((p, q2) => q2[1] - p[1]);
  if (choice < 0 || rand() < 0.07) {
    const calm = safest.filter(([, n]) => n >= need);
    const pool = calm.length ? calm : safest.slice(0, 1);
    if (!pool.length) {
      return a.d;
    }
    const same = pool.find(([k]) => DIRS[k][0] === a.d[0] && DIRS[k][1] === a.d[1]);
    const pick = choice < 0 && same && rand() < 0.7 ? same : pool[Math.floor(rand() * pool.length)];
    return DIRS[pick[0]];
  }
  return DIRS[choice];
}

// Gentle autopilot for a partner who stepped away: no food chasing, it only
// keeps the worm out of walls, bushes and small pockets until they steer again.
export function safeWant(s, i) {
  const a = s.snakes[i];
  if (!s.on || s.over || s.cd > 0 || !a.body.length || a.dz > 0) {
    return null;
  }
  const m = occupancy(s), [hx, hy] = a.body[0];
  if (a.g === 0 && a.body.length > 1) {
    const [tx, ty] = a.body[a.body.length - 1];
    m[ty * s.w + tx] = 0;
  }
  for (const b of s.bushes) {
    if (SPROUT - (s.tick - b.t) <= 3) {
      m[b.y * s.w + b.x] = 2;
    }
  }
  const o = s.snakes[1 - i];
  if (o.body.length && o.dz === 0) {
    const [ox, oy] = o.body[0];
    for (const [dx, dy] of DIRS) {
      if (inside(s, ox + dx, oy + dy) && m[(oy + dy) * s.w + ox + dx] === 0) {
        m[(oy + dy) * s.w + ox + dx] = 5;
      }
    }
  }
  const need = a.body.length + 2;
  const options = DIRS.filter(d => canTurn(a, d) && freeCell(s, m, hx + d[0], hy + d[1]))
    .map(d => [d, area(s, m, hx + d[0], hy + d[1], need + 8)]);
  const ahead = options.find(([d]) => d[0] === a.d[0] && d[1] === a.d[1]);
  if (ahead && ahead[1] >= need) {
    return null;
  }
  options.sort((p, q) => q[1] - p[1]);
  return options.length ? options[0][0] : null;
}

// *-*-*-*-*-*-*-*-*-*-*-* snapshot validation *-*-*-*-*-*-*-*-*-*-*-*
// Guests trust nothing: every field is type- and range-checked and copied.
const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const unit = d => Array.isArray(d) && d.length === 2 && d.every(Number.isInteger) && Math.abs(d[0]) + Math.abs(d[1]) === 1;
export function clean(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v) || v.v !== 1) {
    return null;
  }
  const { w, h } = v;
  if (!int(w, LIMITS.min, LIMITS.max) || !int(h, LIMITS.min, LIMITS.max)) {
    return null;
  }
  const pt = p => Array.isArray(p) && p.length === 2 && int(p[0], 0, w - 1) && int(p[1], 0, h - 1);
  const big = 1e7;
  if (!Array.isArray(v.snakes) || v.snakes.length !== 2) {
    return null;
  }
  const snakes = [];
  for (const a of v.snakes) {
    if (!a || typeof a !== 'object' || !Array.isArray(a.body) || a.body.length < 1 || a.body.length > w * h || !a.body.every(pt)
      || !unit(a.d) || !int(a.g, 0, w * h) || !int(a.dz, 0, DIZZY) || !int(a.ate, -99, big) || typeof a.au !== 'boolean') {
      return null;
    }
    snakes.push({ body: a.body.map(p => [p[0], p[1]]), d: [a.d[0], a.d[1]], g: a.g, dz: a.dz, ate: a.ate, au: a.au });
  }
  if (!Array.isArray(v.food) || v.food.length > 4 || !Array.isArray(v.bushes) || v.bushes.length > 24 || !Array.isArray(v.ev) || v.ev.length > 10) {
    return null;
  }
  const food = [];
  for (const f of v.food) {
    if (!f || typeof f !== 'object' || !pt([f.x, f.y]) || !KINDS.includes(f.k) || !int(f.t, 0, big)) {
      return null;
    }
    food.push({ x: f.x, y: f.y, k: f.k, t: f.t });
  }
  const bushes = [];
  for (const b of v.bushes) {
    if (!b || typeof b !== 'object' || !pt([b.x, b.y]) || !int(b.t, 0, big)) {
      return null;
    }
    bushes.push({ x: b.x, y: b.y, t: b.t });
  }
  const ev = [];
  for (const e of v.ev) {
    if (!e || typeof e !== 'object' || !int(e.n, 1, big) || !EVENTS.includes(e.k)) {
      return null;
    }
    const out = { n: e.n, k: e.k };
    if (e.s !== undefined) {
      if (!int(e.s, 0, 1)) {
        return null;
      }
      out.s = e.s;
    }
    if (e.x !== undefined || e.y !== undefined) {
      if (!pt([e.x, e.y])) {
        return null;
      }
      out.x = e.x;
      out.y = e.y;
    }
    if (e.f !== undefined) {
      if (!KINDS.includes(e.f)) {
        return null;
      }
      out.f = e.f;
    }
    for (const key of ['p', 'c']) {
      if (e[key] !== undefined) {
        if (!int(e[key], 0, 99)) {
          return null;
        }
        out[key] = e[key];
      }
    }
    ev.push(out);
  }
  const ok = int(v.seed, 0, 2147483647) && int(v.tick, 0, big) && int(v.ms, 60, 400) && int(v.cd, 0, 3)
    && typeof v.on === 'boolean' && typeof v.over === 'boolean' && typeof v.paused === 'boolean'
    && int(v.score, 0, 1e6) && int(v.bites, 0, 1e4) && int(v.stage, 0, STAGE_AT.length - 1) && int(v.hearts, 0, HEARTS)
    && int(v.together, 0, 1e4) && int(v.combo, 0, 1e4) && int(v.comboAt, -99, big) && int(v.pairAt, -99, big)
    && RESULTS.includes(v.result) && int(v.evn, 0, big);
  if (!ok) {
    return null;
  }
  return {
    v: 1, w, h, seed: v.seed, tick: v.tick, ms: v.ms, cd: v.cd, on: v.on, snakes, food, bushes,
    score: v.score, bites: v.bites, stage: v.stage, hearts: v.hearts, together: v.together, combo: v.combo,
    comboAt: v.comboAt, pairAt: v.pairAt, over: v.over, paused: v.paused, result: v.result, ev, evn: v.evn
  };
}
export const valid = v => clean(v) !== null;
