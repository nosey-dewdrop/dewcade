// hamsi sea: the dive itself. A tall pixel sea from the boat at the surface to the floor at 2212 m;
// the camera follows the hamsi down as the score grows. The adapter says what happened (a rare
// answer, a pass, a wrong guess, a perfect run); the sea animates it. World y = 0 is the surface.
import * as A from './art.js';
import { text } from '../common/pixel.js';

export const FLOOR_M = 2212;
const BURST = [4, 8, 12, 18, 26];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = p => 1 - Math.pow(1 - p, 3);

export function createSea({ sound = () => {}, still = false } = {}) {
  let G = null, W = null, world = null, seed = 1;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const s = {
    t: 0, score: 0, frac: 0, shown: 0, camY: 0, best: 0, scared: false, pointer: null,
    fish: { x: 0, y: 0, dir: 1, frame: 0, ft: 0, mood: 'normal', moodT: 0, float: 0, floatT: 1, floatH: 0, shake: 0, turn: 3, tilt: 0, burst: 0, burstT: 0, blink: 0, nextBlink: 2.5, eat: null },
    diver: { state: 'boat', p: 0, x: 0, y: 0, sx: 0, sy: 0, mood: 'normal', moodT: 0, blink: 0, nextBlink: 3, breath: 1.2, dir: -1 },
    gull: { state: 'sit', t: 0, x: 0, y: 0, vx: 0, vy: 0, flip: false, blink: 0, sx: 0, sy: 0 },
    octo: { state: 'in', t: 2, blink: 0 }, chest: 0, chestOpen: false,
    schools: [], jellies: [], lanterns: [], kelp: [],
    bubbles: [], flakes: [], pops: [], sparks: [], drops: [], ripples: [], ink: null, bottleGlint: 0,
    // other divers in the room, each at their own depth; a spectator watches them without a hamsi
    mates: [], watching: false
  };

  // *-*-*-*-*-*-*-*-*-*-*-* geometry *-*-*-*-*-*-*-*-*-*-*-*
  const depthOf = frac => 12 + clamp(frac, 0, 1) * (W.floorPx - 34);
  const camFor = y => clamp(y - W.anchor, -W.skyH, W.bottom - G.NH);
  const boatX = () => W.ropeX + 6;
  const bob = () => still ? 0 : Math.round(Math.sin(s.t * 1.6));
  const gullPerch = () => { const [mx, my] = A.boatMast(boatX(), bob()); return [mx + 1, my]; };
  const bottleAt = () => [W.bottleX, (still ? 0 : Math.round(Math.sin(s.t * 1.3 + 1))) + 2];
  const chestX = () => W.chestX;
  const gate = () => [W.castleX + A.GATE.x, W.floorPx + 3 - A.CASTLE_H + A.GATE.y];
  // with a friend in the sea, your diver keeps the near half of the lane and the friend the far half
  const range = who => who === 'fish' ? W.fishRange : s.mates.length && !G.port ? [W.diverRange[0], Math.max(W.diverRange[0] + 6, W.mateRange[0] - 4)] : W.diverRange;

  function layout(next, { night = false } = {}) {
    const first = !G;
    G = next;
    const NH = G.NH, NW = G.NW;
    const floorPx = Math.max(520, Math.round(NH * 3.2)), skyH = Math.round(NH * 0.92);
    const wall = Math.max(6, Math.round(NW * 0.045)), card = G.card;
    // the depth line: beside the card on wide screens, under it on tall ones
    let anchor, fishRange, diverRange, ropeX;
    if (!G.port) {
      anchor = Math.round(NH * 0.36);
      ropeX = Math.round(card.x1 + (NW - wall - card.x1) * 0.62);
      fishRange = [wall + 14, Math.max(wall + 30, card.x0 - 14)];
      diverRange = [card.x1 + 10, Math.max(card.x1 + 16, ropeX - 10)];
    } else {
      // on a phone the hamsi swims in the band between the gauge and the card, like a boat-top view
      const band = card.y0 - (G.hud || 0), below = NH - card.y1;
      anchor = band >= 40 ? Math.round((G.hud || 0) + band * 0.6) : below >= 60 ? Math.round(card.y1 + below * 0.55) : NH - 26;
      ropeX = NW - wall - 8;
      fishRange = [wall + 14, Math.round(NW * 0.55)];
      diverRange = [Math.round(NW * 0.6), ropeX - 10];
    }
    // a friend's diver shares the right lane with yours on wide screens, the middle on tall ones
    const mateRange = G.port ? [Math.round(NW * 0.28), Math.round(NW * 0.55)] : [Math.round((diverRange[0] + diverRange[1]) / 2), diverRange[1]];
    W = { NW, skyH, mateRange, floorPx, bottom: floorPx + 70, mpp: FLOOR_M / floorPx, ropeX, wall, night, seed: 5, anchor, fishRange, diverRange, bottleX: Math.round(NW * (G.port ? 0.2 : 0.3)),
      // the sunken castle and the chest stand in the lanes beside the card, so the floor stays in view
      castleX: G.port ? Math.round(NW * 0.1) : Math.max(wall + 6, Math.round(card.x0 - A.CASTLE_W - 8)),
      chestX: G.port ? Math.round(NW * 0.6) : Math.min(ropeX - A.CHEST_W - 4, card.x1 + 8) };
    world = A.seaWorld(W);
    seed = 11;
    // life by depth, placed once per layout
    const m2y = m => Math.round(m / W.mpp);
    s.schools = [];
    for (let m = 40; m < 1000; m += 70 + rnd() * 60) {
      const kind = m < 300 ? (rnd() < 0.7 ? 'minnow' : 'barbun') : 'lufer';
      s.schools.push({ kind, y: m2y(m), dir: rnd() < 0.5 ? 1 : -1, speed: 6 + rnd() * 10, phase: rnd() * 400, n: kind === 'lufer' ? 3 + Math.floor(rnd() * 3) : 5 + Math.floor(rnd() * 5), ph: rnd() * 6 });
    }
    s.jellies = []; for (let i = 0; i < 6; i++) { s.jellies.push({ x: wall + 12 + rnd() * (NW - wall * 2 - 24), y: m2y(180 + rnd() * 1150), ph: rnd() * 6 }); }
    s.lanterns = []; for (let m = 950; m < 1750; m += 110 + rnd() * 90) { s.lanterns.push({ y: m2y(m), dir: rnd() < 0.5 ? 1 : -1, speed: 3 + rnd() * 5, phase: rnd() * 300, ph: rnd() * 6 }); }
    s.angler = { x: Math.round(NW * 0.78), y: m2y(1850) };
    s.kelp = []; for (let i = 0; i < Math.max(6, Math.round(NW / 22)); i++) { s.kelp.push({ x: Math.round(wall + 6 + rnd() * (NW - wall * 2 - 12)), h: 10 + Math.round(rnd() * 22), amp: 1 + rnd() * 2, speed: 0.6 + rnd() * 0.5, phase: rnd() * 6, c: rnd() < 0.3 ? ['pu2', 'pu3', 'pu1'] : ['lf1', 'lf2', 'lf0'] }); }
    const f = s.fish;
    if (first) { f.y = depthOf(s.frac); f.x = (range('fish')[0] + range('fish')[1]) / 2; s.camY = camFor(f.y); }
    else { const [a, b] = range('fish'); f.x = clamp(f.x, a, b); s.camY = camFor(depthOf(s.shown)); }
    placeDiver();
  }
  function placeDiver() {
    const d = s.diver;
    if (d.state === 'boat') { d.x = boatX() + 4; d.y = bob() - 1; }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* events *-*-*-*-*-*-*-*-*-*-*-*
  function reset() {
    s.score = 0; s.frac = 0; s.chest = 0; s.chestOpen = false; s.pops.length = 0; s.sparks.length = 0; s.flakes.length = 0; s.ink = null;
    s.fish.float = 0; s.fish.mood = 'normal'; s.octo.state = 'in'; s.octo.t = 2;
  }
  function restore(total) { s.score = total; s.frac = clamp(total / 700, 0, 1); s.shown = s.frac; if (G) { s.fish.y = depthOf(s.frac); s.camY = camFor(s.fish.y); } }
  function enter() { const d = s.diver; if (d.state !== 'boat') { return; } d.state = 'jump'; d.p = 0; d.sx = d.x; d.sy = d.y; }
  function mood(who, m, t) { who.mood = m; who.moodT = t; }
  function answer(res, total, labels) {
    s.score = total; s.frac = clamp(total / 700, 0, 1);
    const f = s.fish, d = s.diver;
    if (res.tier >= 0) {
      f.burst = BURST[res.tier]; f.burstT = 0; mood(f, 'happy', 2.6); mood(d, 'happy', 2.6);
      s.pops = [{ str: '+' + res.score, sub: labels.tier, c: 'cr0', subc: A.TIER_COLORS[res.tier], t: 0, dur: 2.4, big: res.tier >= 3 }];
    } else {
      f.float = f.floatT = 2.4; f.floatH = Math.min(G.NH * 0.22, Math.max(6, f.y - 8));
      mood(f, 'sad', 2.4); mood(d, 'sad', 2.2);
      s.pops = [{ str: res.reason === 'Süre doldu' ? labels.timeout : labels.pass, sub: null, c: 'mt4', t: 0, dur: 2, big: false }];
      for (let i = 0; i < 3; i++) { s.bubbles.push({ x: f.x + f.dir * 9, y: f.y - 2, r: 0, vy: 14 + i * 5, ph: i, delay: i * 0.25 }); }
    }
  }
  function reject() { const f = s.fish; f.shake = 0.4; mood(f, 'sad', 1); mood(s.diver, 'sad', 1.2); s.bubbles.push({ x: f.x + f.dir * 10, y: f.y - 1, r: 0, vy: 18, ph: 1, delay: 0 }); }
  function perfect() { s.chestOpen = true; mood(s.fish, 'happy', 99); mood(s.diver, 'happy', 99); }
  function setBest(n) { s.best = n || 0; }
  // list: [{ key, name, frac, suit, gone }]
  function setMates(list) {
    const next = [];
    for (const m of list) {
      const old = s.mates.find(x => x.key === m.key);
      next.push(old ? Object.assign(old, m) : { ...m, y: G ? depthOf(0) : 12, x: G ? (G.NW * 0.3) : 40, dir: 1, shown: 0, ph: next.length * 2.3, breath: 1 });
    }
    s.mates = next;
  }
  function setWatching(on) { s.watching = !!on; }
  function setScared(on) { s.scared = !!on; }
  function setPointer(x, y) { s.pointer = x == null ? null : { x, y: y + s.camY }; }
  const near = (x, y, px, py, r) => Math.abs(x - px) <= r && Math.abs(y - py) <= r;
  function scareGull(fromX) {
    const g = s.gull; if (g.state !== 'sit') { return false; }
    g.state = 'fly'; g.t = 0; g.vx = (fromX > g.x ? -1 : 1) * 70; g.vy = -55; g.flip = g.vx < 0; sound('gull'); return true;
  }
  function squirt() { const [gx, gy] = gate(); s.ink = { x: gx + 4, y: gy + 6, t: 0 }; s.octo.state = 'inked'; s.octo.t = 6; sound('ink'); }
  // x, y in screen art pixels
  function tap(x, y) {
    if (!G) { return null; }
    const wy = y + s.camY, g = s.gull, [bx, by] = bottleAt(), [gx, gy] = gate();
    if (g.state === 'sit' && near(x, wy, g.x, g.y - 6, 10)) { scareGull(x); return 'gull'; }
    if (x >= bx - 2 && x <= bx + A.BOTTLE_W + 2 && wy >= by - A.BOTTLE_H - 3 && wy <= by + 3) { s.bottleGlint = 0.5; return 'bottle'; }
    if (x >= W.castleX && x < W.castleX + A.CASTLE_W && wy >= gy - A.GATE.y && wy <= W.floorPx + 3) { squirt(); return 'octo'; }
    if (wy > 4 && wy < W.floorPx - 4 && x > W.wall + 4 && x < G.NW - W.wall - 4) {
      for (let i = 0; i < 3; i++) { s.flakes.push({ x: x + (i - 1) * 3, y: wy, vy: 7 + i * 2, ph: i * 2, rest: 0, c: ['co3', 'go3', 'lf4'][i] }); }
      s.flakes.splice(0, Math.max(0, s.flakes.length - 12)); sound('flake'); return 'feed';
    }
    return null;
  }

  // *-*-*-*-*-*-*-*-*-*-*-* update *-*-*-*-*-*-*-*-*-*-*-*
  function update(dt) {
    s.t += dt;
    if (!G) { return; }
    const t = s.t, f = s.fish, d = s.diver;
    // the hamsi leads the dive; the camera follows it down
    const depth = depthOf(s.frac);
    let ty = depth;
    if (f.float > 0) { f.float -= dt; const p = 1 - f.float / f.floatT, k = p < 0.3 ? ease(p / 0.3) : 1 - ease((p - 0.3) / 0.7); ty = depth - f.floatH * k; }
    if (f.eat && !s.flakes.includes(f.eat)) { f.eat = null; }
    if (!f.eat && f.float <= 0) { for (const fl of s.flakes) { if (Math.abs(fl.y - depth) < 22) { f.eat = fl; break; } } }
    if (f.eat) { ty = clamp(f.eat.y, depth - 22, depth + 22); }
    if (s.chestOpen) { ty = W.floorPx - 8; }
    const dy = ty - f.y, diving = dy > 3;
    f.y += dy * Math.min(1, dt * (diving ? 1.1 : 1.4));
    f.tilt += (clamp(dy * 0.05, -1.1, 1.5) - f.tilt) * Math.min(1, dt * 6);
    s.shown += (s.frac - s.shown) * Math.min(1, dt * 1.5);
    const live = s.mates.filter(m => !m.gone);
    const target = s.watching && live.length ? camFor(live.reduce((a, m) => a + m.y, 0) / live.length) : camFor(s.chestOpen ? W.floorPx - 8 : f.float > 0 ? depth : f.y);
    s.camY += (target - s.camY) * Math.min(1, dt * 2.6);
    const [lo, hi] = range('fish');
    let speed = diving ? 22 : f.mood === 'happy' ? 15 : 9;
    if (s.chestOpen && !f.eat) { const gx = chestX() + 8 + Math.sin(t * 0.8) * 10, ddx = gx - f.x; f.dir = ddx >= 0 ? 1 : -1; speed = Math.min(48, Math.abs(ddx) * 2 + 3); if (Math.abs(ddx) < 3) { speed = 0; f.dir = Math.cos(t * 0.8) > 0 ? 1 : -1; } }
    else if (f.eat) { const ddx = f.eat.x - f.x; f.dir = ddx >= 0 ? 1 : -1; speed = Math.min(30, Math.abs(ddx) * 3 + 4); if (Math.abs(ddx) < 4 && Math.abs(f.eat.y - f.y) < 4) { s.flakes.splice(s.flakes.indexOf(f.eat), 1); f.eat = null; mood(f, 'happy', 0.9); sound('gulp'); } }
    else if (s.pointer && near(s.pointer.x, s.pointer.y, f.x, f.y, 20)) { f.dir = f.x >= s.pointer.x ? 1 : -1; speed = 46; }
    else { f.turn -= dt; if (f.turn <= 0) { f.dir *= -1; f.turn = 3 + rnd() * 4; } }
    f.x += f.dir * speed * dt;
    const free = s.chestOpen || f.eat;
    if (!free) { if (f.x < lo) { f.x = lo; f.dir = 1; } else if (f.x > hi) { f.x = hi; f.dir = -1; } }
    else { f.x = clamp(f.x, W.wall + 12, G.NW - W.wall - 12); }
    f.ft += dt * (diving || speed > 20 ? 11 : 4.5); f.frame = Math.floor(f.ft) & 1;
    if (f.shake > 0) { f.shake -= dt; }
    if (f.moodT > 0 && f.moodT < 90) { f.moodT -= dt; if (f.moodT <= 0) { f.mood = 'normal'; } }
    f.nextBlink -= dt; if (f.nextBlink <= 0) { f.blink = 0.12; f.nextBlink = 2 + rnd() * 3.5; } f.blink = Math.max(0, f.blink - dt);
    if (diving && rnd() < dt * 14) { s.bubbles.push({ x: f.x - f.dir * 6, y: f.y, r: 0, vy: 20 + rnd() * 10, ph: rnd() * 6, delay: 0 }); }
    if (f.burst > 0) { f.burstT -= dt; while (f.burst > 0 && f.burstT <= 0) { f.burst--; f.burstT += still ? 0.12 : 0.05; s.bubbles.push({ x: f.x - f.dir * 4 + (rnd() - 0.5) * 8, y: f.y + (rnd() - 0.5) * 4, r: rnd() < 0.35 ? (rnd() < 0.3 ? 2 : 1) : 0, vy: 18 + rnd() * 20, ph: rnd() * 6, delay: 0 }); } }

    // the toy diver: from the boat into the water, then down beside you
    if (d.state === 'boat') { placeDiver(); }
    else if (d.state === 'jump') {
      d.p = Math.min(1, d.p + dt / 0.75);
      const ex = d.sx - 14, ey = 8;
      d.x = d.sx + (ex - d.sx) * d.p; d.y = d.sy + (ey - d.sy) * d.p - Math.sin(d.p * Math.PI) * 16;
      if (d.p >= 1) {
        d.state = 'swim'; sound('splash');
        s.ripples.push({ x: d.x, r: 2, t: 0 }, { x: d.x, r: 5, t: -0.12 });
        for (let i = 0; i < (still ? 4 : 9); i++) { s.drops.push({ x: d.x + (rnd() - 0.5) * 6, y: -2, vx: (rnd() - 0.5) * 40, vy: -30 - rnd() * 30, t: 0 }); }
      }
    } else {
      const [a, b] = range('diver'), home = s.chestOpen ? chestX() - 12 : clamp((a + b) / 2 + Math.sin(t * 0.4) * (b - a) * 0.3, a, b);
      const want = s.chestOpen ? W.floorPx + 3 : f.y + 10;
      d.x += (home - d.x) * Math.min(1, dt * 0.9); d.y += (want - d.y) * Math.min(1, dt * 1.1);
      d.dir = home < d.x ? -1 : 1;
      d.breath -= dt; if (d.breath <= 0) { d.breath = 1.3 + rnd(); s.bubbles.push({ x: d.x, y: d.y - A.DIVER_H - 1, r: rnd() < 0.3 ? 1 : 0, vy: 15, ph: rnd() * 6, delay: 0 }); }
    }
    if (d.moodT > 0 && d.moodT < 90) { d.moodT -= dt; if (d.moodT <= 0) { d.mood = 'normal'; } }
    d.nextBlink -= dt; if (d.nextBlink <= 0) { d.blink = 0.14; d.nextBlink = 2.5 + rnd() * 3; } d.blink = Math.max(0, d.blink - dt);

    // other divers sink to their own depth and wander their lane
    for (const m of s.mates) {
      m.shown += ((m.frac || 0) - m.shown) * Math.min(1, dt * 1.2);
      const want = depthOf(m.shown) + 10;
      m.y += (want - m.y) * Math.min(1, dt * 1.4);
      const [a, b] = s.watching ? [W.wall + 20, G.NW - W.wall - 30] : W.mateRange, home = (a + b) / 2 + Math.sin(t * 0.35 + m.ph) * (b - a) * 0.4;
      m.dir = home < m.x ? -1 : 1; m.x += (home - m.x) * Math.min(1, dt * 0.6);
      m.breath -= dt; if (m.breath <= 0 && !m.gone) { m.breath = 1.5 + rnd(); s.bubbles.push({ x: m.x, y: m.y - A.DIVER_H - 1, r: 0, vy: 15, ph: rnd() * 6, delay: 0 }); }
    }

    // the gull on the mast leaves when the pointer comes close and comes back later
    const g = s.gull;
    if (g.state === 'sit') { [g.x, g.y] = gullPerch(); if (s.pointer && near(s.pointer.x, s.pointer.y, g.x, g.y - 6, 22)) { scareGull(s.pointer.x); } g.blink = (t % 4.3) < 0.15 ? 1 : 0; }
    else if (g.state === 'fly') { g.t += dt; g.x += g.vx * dt; g.y += g.vy * dt; g.vy += 10 * dt; if (g.x < -20 || g.x > G.NW + 20 || g.y < -W.skyH) { g.state = 'away'; g.t = 7 + rnd() * 5; } }
    else if (g.state === 'away') { g.t -= dt; if (g.t <= 0) { g.state = 'back'; g.t = 0; const [px2] = gullPerch(); g.sx = px2 + (rnd() < 0.5 ? -90 : 90); g.sy = -W.skyH * 0.6; } }
    else if (g.state === 'back') { g.t = Math.min(1, g.t + dt / 1.8); const [px2, py2] = gullPerch(), p = ease(g.t); g.x = g.sx + (px2 - g.sx) * p; g.y = g.sy + (py2 - g.sy) * p - Math.sin(p * Math.PI) * 10; g.flip = px2 < g.sx; if (g.t >= 1) { g.state = 'sit'; g.flip = false; } }

    // the octopus peeks from the castle gate, hides from the pointer, inks when poked
    const o = s.octo, [gx, gy] = gate(), close = s.pointer && near(s.pointer.x, s.pointer.y, gx + 4, gy + 4, 18);
    o.t -= dt;
    if (o.state === 'peek' && (close || o.t <= 0)) { o.state = 'in'; o.t = close ? 3 : 3 + rnd() * 4; }
    else if (o.state === 'in' && o.t <= 0 && !close) { o.state = 'peek'; o.t = 2.5 + rnd() * 2; }
    else if (o.state === 'inked' && o.t <= 0) { o.state = 'in'; o.t = 2; }
    o.blink = (t % 3.1) < 0.14 ? 1 : 0;
    if (s.chestOpen) { s.chest = Math.min(1, s.chest + dt * 2.2); if (s.chest >= 1 && rnd() < dt * 22) { s.sparks.push({ x: chestX() + 2 + rnd() * 12, y: W.floorPx - 8, t: 0, vy: 9 + rnd() * 10 }); } }

    for (let i = s.bubbles.length - 1; i >= 0; i--) {
      const q = s.bubbles[i];
      if (q.delay > 0) { q.delay -= dt; continue; }
      q.y -= q.vy * dt; q.x += Math.sin(t * 4 + q.ph) * 6 * dt;
      if (q.y <= 1 || q.y < s.camY - 10) { s.bubbles.splice(i, 1); if (q.y <= 1) { s.ripples.push({ x: q.x, r: 1, t: 0, small: true }); if (rnd() < 0.3) { sound('pop'); } } }
    }
    if (s.bubbles.length > 160) { s.bubbles.splice(0, s.bubbles.length - 160); }
    for (let i = s.flakes.length - 1; i >= 0; i--) { const q = s.flakes[i]; if (q.y < W.floorPx - 1) { q.y = Math.min(W.floorPx - 1, q.y + q.vy * dt); q.x += Math.sin(t * 2 + q.ph) * 4 * dt; } else { q.rest += dt; if (q.rest > 5) { s.flakes.splice(i, 1); } } }
    for (let i = s.ripples.length - 1; i >= 0; i--) { const q = s.ripples[i]; q.t += dt; if (q.t > 0) { q.r += dt * (q.small ? 10 : 18); } if (q.t > (q.small ? 0.3 : 0.7)) { s.ripples.splice(i, 1); } }
    for (let i = s.drops.length - 1; i >= 0; i--) { const q = s.drops[i]; q.t += dt; q.vy += 160 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.y > 1 && q.vy > 0) { s.drops.splice(i, 1); } }
    for (let i = s.sparks.length - 1; i >= 0; i--) { const q = s.sparks[i]; q.t += dt; q.y -= q.vy * dt; if (q.t > 1.6) { s.sparks.splice(i, 1); } }
    for (let i = s.pops.length - 1; i >= 0; i--) { const q = s.pops[i]; q.t += dt; if (q.t > q.dur) { s.pops.splice(i, 1); } }
    if (s.ink) { s.ink.t += dt; if (s.ink.t > 1.8) { s.ink = null; } }
    s.bottleGlint = Math.max(0, s.bottleGlint - dt);
  }

  // *-*-*-*-*-*-*-*-*-*-*-* draw *-*-*-*-*-*-*-*-*-*-*-*
  function draw(ctx) {
    if (!G) { return; }
    const t = still ? 0 : s.t, cam = Math.round(s.camY), NW = G.NW, NH = G.NH, f = s.fish, d = s.diver;
    const sy = y => Math.round(y - cam), seen = (y, m = 20) => y - cam > -m && y - cam < NH + m;
    ctx.drawImage(world, 0, cam + W.skyH, NW, NH, 0, 0, NW, NH);
    // light from the surface while it is near
    if (cam < Math.round(240 / W.mpp)) {
      for (let i = 0; i < 4; i++) {
        const x0 = NW * (0.15 + i * 0.24) + Math.sin(t * 0.25 + i * 2.1) * NW * 0.05, w = 3 + (i * 3) % 4, L = Math.round(220 / W.mpp);
        for (let y = Math.max(2, cam); y < Math.min(L, cam + NH); y++) { const k = y / L; if (k > 0.35 && (y % 3)) { continue; } A.dspan(ctx, Math.round(x0 + y * 0.3), Math.round(x0 + y * 0.3 + w), sy(y), k < 0.35 ? 'te5' : 'te4', 1); }
      }
      for (let i = 0; i < 6; i++) { const x = ((t * 9 + i * NW / 6) % NW); if (seen(0)) { A.px(ctx, x, sy(0), i % 2 ? 'cr0' : 'te5', 3, 1); } }
    }
    // marine snow in the dark
    const deepM = (cam + NH / 2) * W.mpp;
    if (deepM > 500) { for (let i = 0; i < 36; i++) { const x = (i * 97.3) % NW, y = ((i * 53.7) + t * (3 + i % 4)) % NH; if ((i * 7) % 3) { A.px(ctx, x, y, deepM > 1400 ? 'nt3' : 'te3'); } } }
    // schools, jellyfish, lanternfish, the angler
    for (const sc of s.schools) {
      if (!seen(sc.y, 30)) { continue; }
      const span = NW + 80, base = ((t * sc.speed * sc.dir + sc.phase) % span + span) % span - 40;
      for (let k = 0; k < sc.n; k++) { const x = base - sc.dir * (k % 4) * 9 - sc.dir * Math.floor(k / 4) * 4, y = sc.y + ((k * 5) % 9) - 4 + Math.round(Math.sin(t * 2 + k + sc.ph)); A.critter(ctx, sc.kind, x, sy(y), { dir: sc.dir }); }
    }
    for (const j of s.jellies) { if (!seen(j.y, 20)) { continue; } A.critter(ctx, 'jelly', j.x + Math.sin(t * 0.3 + j.ph) * 6, sy(j.y + Math.sin(t * 0.6 + j.ph) * 5), { frame: Math.floor(t * 1.6 + j.ph) }); }
    for (const l of s.lanterns) {
      if (!seen(l.y, 20)) { continue; }
      const span = NW + 60, base = ((t * l.speed * l.dir + l.phase) % span + span) % span - 30;
      for (let k = 0; k < 3; k++) { const x = base - l.dir * k * 11, y = l.y + k * 3 - 3 + Math.round(Math.sin(t + k + l.ph)); A.critter(ctx, 'lantern', x, sy(y), { dir: l.dir }); if (((t * 2 + k + l.ph) | 0) % 3 === 0) { A.px(ctx, x + l.dir * 3, sy(y) - 3, 'go4'); } }
    }
    if (seen(s.angler.y, 20)) { A.critter(ctx, 'angler', s.angler.x, sy(s.angler.y), { dir: -1 }); if ((t * 1.5 | 0) % 2) { A.px(ctx, s.angler.x + 3, sy(s.angler.y) - 6, 'go4', 2, 2); } else { A.px(ctx, s.angler.x + 3, sy(s.angler.y) - 6, 'go3', 1, 1); } }
    // the floor: kelp, the castle pennant and its octopus, the chest
    if (seen(W.floorPx, 60)) {
      for (const k of s.kelp) { A.weed(ctx, { ...k, y: sy(W.floorPx + 2) }, t, 1); }
      A.pennant(ctx, W.castleX + 5, sy(W.floorPx + 3 - A.CASTLE_H), Math.floor(t * 3) & 1);
      if (s.octo.state === 'peek') { const [gx, gy] = gate(); ctx.save(); ctx.beginPath(); ctx.rect(gx, sy(gy), A.GATE.w, A.GATE.h - 1); ctx.clip(); A.octopus(ctx, gx, sy(gy) + 3 + Math.round(Math.sin(t * 3) * 0.6), { blink: !!s.octo.blink }); ctx.restore(); }
      A.chest(ctx, chestX(), sy(W.floorPx + 4), s.chest, s.t);
      A.starfish(ctx, W.castleX + A.CASTLE_W + 3, sy(W.floorPx + 1)); A.snail(ctx, Math.min(NW - W.wall - 12, W.chestX + A.CHEST_W + 4), sy(W.floorPx - 3));
      for (const q of s.sparks) { if ((q.t * 10 | 0) % 3 !== 2) { A.px(ctx, q.x, sy(q.y), q.t < 0.8 ? 'go4' : 'go3'); } }
    }
    if (s.ink) { const p = s.ink.t / 1.8, lv = Math.max(0, 4 - Math.floor(p * 4.4)), x = s.ink.x, y = sy(s.ink.y - 4 - p * 18); A.ditherDisc(ctx, x, y, Math.round(4 + p * 9), 'pu0', lv); A.ditherDisc(ctx, x - 5 + p * 2, y + 4, Math.round(3 + p * 6), 'ink1', lv); A.ditherDisc(ctx, x + 5, y - 3, Math.round(2 + p * 7), 'ink0', Math.max(0, lv - 1)); }
    for (const q of s.flakes) { if (seen(q.y)) { A.px(ctx, q.x, sy(q.y), q.c); } }
    // the boat, its gull, the bottle; the diver sits in the boat until the dive starts
    if (seen(0, 60)) {
      const by = sy(bob());
      if (d.state === 'boat' && !s.watching) { A.diver(ctx, d.x, by - 1, diverLook()); }
      A.boat(ctx, boatX(), by);
      const [bx, bwy] = bottleAt(); A.bottle(ctx, bx, sy(bwy), s.bottleGlint > 0 || (s.t % 6) < 0.2);
      for (const q of s.ripples) { if (q.t >= 0 && !q.small) { const r = Math.round(q.r); A.px(ctx, q.x - r, sy(0), 'cr0', 2, 1); A.px(ctx, q.x + r - 1, sy(0), 'cr0', 2, 1); } }
    }
    // friends in the room: their diver at their depth with a name tag, or an arrow at the edge
    for (const m of s.mates) {
      const y = sy(m.y), tagDepth = ' ' + Math.round(m.shown * FLOOR_M) + 'm';
      if (y < A.DIVER_H + 14) { A.nameTag(ctx, m.name, clamp(m.x, 30, NW - 30), (G.hud || 0) + 14, { arrow: -1, tail: tagDepth }); continue; }
      if (y > NH + 4) { A.nameTag(ctx, m.name, clamp(m.x, 30, NW - 30), NH - 3, { arrow: 1, tail: tagDepth }); continue; }
      A.diver(ctx, m.x, y, { suit: m.suit || 'teal', mood: m.gone ? 'sad' : 'normal', look: [m.dir, 0] });
      A.nameTag(ctx, m.name, m.x, y - A.DIVER_H - 3);
    }
    if (d.state === 'swim' && !s.watching) { A.diver(ctx, d.x, sy(d.y), diverLook()); }
    const shake = f.shake > 0 ? Math.round(Math.sin(s.t * 60)) : 0, tremble = s.scared && !still ? Math.round(Math.sin(s.t * 40) * 0.6) : 0;
    const fm = f.blink > 0 && f.mood === 'normal' ? 'blink' : s.scared && f.mood === 'normal' ? 'scared' : f.mood;
    if (!s.watching) { A.hamsi(ctx, f.x + shake + tremble, sy(f.y), { dir: f.dir, frame: f.frame, tilt: f.tilt, mood: fm }); }
    for (const q of s.bubbles) { if (q.delay <= 0 && seen(q.y)) { A.bubble(ctx, q.x, sy(q.y), q.r); } }
    if (d.state === 'jump') { A.diver(ctx, d.x, sy(d.y), { mood: 'happy', look: [0, 0] }); }
    for (const q of s.drops) { A.px(ctx, q.x, sy(q.y), 'te5'); }
    const g = s.gull;
    if (g.state === 'sit') { if (seen(g.y, 20)) { A.gull(ctx, g.x, sy(g.y), { blink: !!g.blink }); } }
    else if (g.state === 'fly' || g.state === 'back') { A.gull(ctx, g.x, sy(g.y), { fly: Math.floor(s.t * 9), flip: g.flip }); }
    // the device best, as a little gold flag on the rope
    if (s.best > 0) { const y = sy(depthOf(s.best / 700)); if (y > -4 && y < NH + 4) { A.px(ctx, W.ropeX + 1, y - 2, 'go3', 4, 1); A.px(ctx, W.ropeX + 1, y - 1, 'go4', 3, 1); A.px(ctx, W.ropeX + 1, y, 'go3', 1, 1); } }
    for (const q of s.pops) {
      const k = q.t / q.dur, rise = still ? 0 : Math.min(1, k * 4) * 6, blink = k > 0.85 && (Math.floor(q.t * 12) & 1);
      if (blink) { continue; }
      // above the hamsi, never under the card
      const sc = q.big ? 2 : 1, x = clamp(f.x, 24, NW - 24), hgt = 10 * sc + (q.sub ? 11 : 0);
      let y = Math.round(sy(f.y) - 10 - 10 * sc - rise);
      if (G.port && W.anchor < G.card.y0) { y = clamp(y, (G.hud || 0) + 2, G.card.y0 - hgt - 2); }
      text(ctx, q.str, x, y, q.c, { font: 'sign', scale: sc, align: 'center', shadow: 'ink0' });
      if (q.sub) { text(ctx, q.sub, x, y + 10 * sc + 1, q.subc, { font: 'sign', align: 'center', shadow: 'ink0' }); }
    }
  }
  function diverLook() {
    const d = s.diver, f = s.fish, ey = d.y - A.DIVER_H + 6;
    const target = s.pointer || { x: f.x, y: f.y }, dx = target.x - d.x, dy = target.y - ey;
    let m = d.mood;
    if (m === 'normal' && s.scared) { m = 'scared'; }
    if (m === 'normal' && d.blink > 0) { m = 'blink'; }
    return { mood: m, look: [Math.abs(dx) > 6 ? Math.sign(dx) : 0, Math.abs(dy) > 10 ? Math.sign(dy) : 0] };
  }

  return {
    layout, reset, restore, enter, answer, reject, perfect, setBest, setScared, setMates, setWatching, tap, update, draw,
    pointer: setPointer,
    // metres under the boat at the middle of the view, for the depth gauge
    metres() { return Math.round(s.shown * FLOOR_M); },
    points() { if (!G) { return null; } const [gx, gy] = gate(), [bx, by] = bottleAt(); return { gull: [s.gull.x, s.gull.y - 6 - s.camY], bottle: [bx + 10, by - 4 - s.camY], gate: [gx + 4, gy + 5 - s.camY], camY: s.camY, floor: W.floorPx }; },
    get ready() { return !!G; },
    state: s
  };
}
