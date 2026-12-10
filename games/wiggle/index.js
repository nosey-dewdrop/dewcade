// wiggle: two caterpillar gardeners share one walled cottage garden. The host
// (or solo player with Fern, the bot gardener) simulates; a guest only sends a
// direction and draws validated snapshots, interpolated between garden ticks.
import { sfx } from '../common/sfx.js';
import { overlay, best, theme, h } from '../common/screens.js';
import { PAL, fitInteger, crisp, reducedMotion } from '../common/pixel.js';
import * as G from './sim.js';
import * as A from './art.js';

// *-*-*-*-*-*-*-*-*-*-*-* words *-*-*-*-*-*-*-*-*-*-*-*
const WORDS = {
  en: {
    score: 'score', hearts: 'hearts', garden: 'garden', pause: 'pause', heading: 'into the garden',
    tagline: 'two little worms, one cottage garden. eat together, bloom together.',
    note: 'bite close together for a bonus. new bushes sprout as the garden blooms.',
    you: 'you', friend: 'friend', bot: 'bot gardener', away: 'away', keys: 'arrows or wasd to wiggle, p to pause', resumeKeys: 'p or esc to come back',
    keysTouch: 'swipe on the garden or use the pad', watching: 'you are watching',
    stages: ['seeds', 'sprouts', 'buds', 'blossoms', 'meadow'], grows: 'the garden grows!',
    together: 'together!', bonk: 'bonk!', boop: 'boop!', go: 'go!',
    bloomed: 'full bloom!', rested: 'the garden rests', full: 'not a leaf left', points: 'points',
    reached: 'garden reached', bites: 'bites', togetherN: 'together', heartsLeft: n => `${n} ${n === 1 ? 'heart' : 'hearts'} left`, ending: ['full bloom!', 'the garden rests', 'not a leaf left'],
    again: 'plant again', paused: 'paused',
    pad: 'direction pad', dirs: ['up', 'left', 'down', 'right'], canvas: 'wiggle garden: two worms share fruit and grow the garden together',
    heartsLabel: n => `${n} of 3 hearts left`, lens: (a, b) => `pip ${a} long, fern ${b} long`
  },
  tr: {
    score: 'puan', hearts: 'can', garden: 'bahçe', pause: 'mola', heading: 'bahçeye',
    tagline: 'iki küçük tırtıl, bir bahçe. birlikte ye, birlikte çiçeklen.',
    note: 'arka arkaya yiyin, bonus kazanın. bahçe çiçeklendikçe yeni çalılar çıkar.',
    you: 'sen', friend: 'arkadaş', bot: 'bahçıvan bot', away: 'uzakta', keys: 'oklar ya da wasd ile kıvrıl, p ile mola', resumeKeys: 'dönmek için p ya da esc',
    keysTouch: 'bahçeyi kaydır ya da tuşları kullan', watching: 'izliyorsun',
    stages: ['tohum', 'filiz', 'gonca', 'çiçek', 'çayır'], grows: 'bahçe büyüyor!',
    together: 'birlikte!', bonk: 'tonk!', boop: 'bup!', go: 'başla!',
    bloomed: 'bahçe çiçek açtı!', rested: 'bahçe dinleniyor', full: 'yer kalmadı', points: 'puan',
    reached: 'bahçe evresi', bites: 'lokma', togetherN: 'birlikte', heartsLabel: n => `3 candan ${n} kaldı`, heartsLeft: n => `${n} can kaldı`, ending: ['çiçek açtı!', 'bahçe dinleniyor', 'yer kalmadı'],
    again: 'yeniden ek', paused: 'mola',
    pad: 'yön tuşları', dirs: ['yukarı', 'sol', 'aşağı', 'sağ'], canvas: 'wiggle bahçesi: iki tırtıl meyveleri paylaşıp bahçeyi birlikte büyütür',
    lens: (a, b) => `pip ${a}, fern ${b} boyunda`
  }
};
const IDLE_MS = 4000;
const KEYMAP = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
const unit = d => Array.isArray(d) && d.length === 2 && d.every(Number.isInteger) && Math.abs(d[0]) + Math.abs(d[1]) === 1;

function ensureCss(id, href, probe) {
  if (typeof document === 'undefined' || !document.head || !document.createElement) {
    return;
  }
  const found = document.getElementById?.(id) || (probe && document.querySelector?.(`link[href*="${probe}"]`));
  if (found) {
    return found;
  }
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = href;
  document.head.append(link);
  return link;
}

// *-*-*-*-*-*-*-*-*-*-*-* mount *-*-*-*-*-*-*-*-*-*-*-*
export function mount(container, { lang = 'en', onResult = () => {}, session = null, initialState = null, onQuit = null } = {}) {
  const L = WORDS[lang === 'tr' ? 'tr' : 'en'];
  const abort = new AbortController(), opt = { signal: abort.signal };
  const info = () => session?.info() || { role: null, me: 0, connected: false };
  const guest = () => info().role === 'guest' || info().role === 'watch';
  const watching = () => info().role === 'watch';
  const solo = () => !info().connected;
  const seat = () => (info().role === 'guest' ? 1 : info().role === 'watch' ? -1 : 0);
  const typing = e => e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
  const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const quit = () => (onQuit ? onQuit() : document.getElementById?.('back-world')?.click());
  const sheets = [ensureCss('dewcade-ui-css', '/arcade/ui.css', 'ui.css'), ensureCss('wiggle-css', new URL('./style.css', import.meta.url).href)];

  // *-*-*-*-*-*-*-*-*-*-*-* dom *-*-*-*-*-*-*-*-*-*-*-*
  const art = A.art();
  const scoreB = h('b', {}, '0');
  const heartIcons = [0, 1, 2].map(() => [A.icon(art.heart, 2), A.icon(art.heartEmpty, 2)]);
  const heartsPlate = h('div', { class: 'px-plate wg-hearts', role: 'img', 'aria-label': L.heartsLabel(3) }, ...heartIcons.map(([a, b]) => h('span', {}, a, b)));
  const stageName = h('span', { class: 'wg-stage-name' }, L.stages[0]);
  const pips = [0, 1, 2, 3, 4].map(() => h('i', {}));
  const barFill = h('i', {});
  const lenB = [h('b', {}, '3'), h('b', {}, '3')];
  const lensPlate = h('div', { class: 'px-plate wg-lens', 'aria-label': L.lens(3, 3) }, h('span', { class: 'wg-dot', style: `background:${PAL.ro3}` }), lenB[0], h('span', { class: 'wg-dot', style: `background:${PAL.te3}` }), lenB[1]);
  const pauseBtn = h('button', { class: 'px-btn small wg-pause', id: 'wiggle-pause', type: 'button', 'aria-label': L.pause, title: L.pause }, A.icon(art.pause, 3));
  const hud = h('div', { class: 'wg-hud' },
    h('div', { class: 'px-plate wg-score' }, h('small', {}, L.score), scoreB), heartsPlate,
    h('div', { class: 'px-plate wg-stage' }, h('small', {}, L.garden), h('span', { class: 'wg-pips', 'aria-hidden': 'true' }, ...pips), stageName, h('span', { class: 'wg-bar', 'aria-hidden': 'true' }, barFill)),
    lensPlate, pauseBtn);
  const cv = h('canvas', { tabindex: '0', role: 'img', 'aria-label': L.canvas });
  const board = h('div', { class: 'wg-board' }, cv);
  const padDirs = [[0, -1], [-1, 0], [0, 1], [1, 0]];
  const pad = h('div', { class: 'wg-pad', role: 'group', 'aria-label': L.pad }, ...padDirs.map((d, n) => {
    const b = h('button', { class: 'px-btn wg-pad-' + ['up', 'left', 'down', 'right'][n], type: 'button', 'data-d': d.join(), 'aria-label': L.dirs[n] }, A.icon(art.arrow, 3));
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      dir(d);
    }, opt);
    b.addEventListener('click', e => {
      if (!e.detail) {
        dir(d);
      }
    }, opt);
    return b;
  }));
  const root = h('div', { class: 'wg-root' }, hud, board, pad);
  theme(root, [PAL.lf0, PAL.lf2, PAL.lf3, PAL.lf4, PAL.lf5]);
  container.replaceChildren(root);
  const screen = overlay(board, { lang });
  const ctx = crisp(cv.getContext('2d'));

  // *-*-*-*-*-*-*-*-*-*-*-* state *-*-*-*-*-*-*-*-*-*-*-*
  let s = null, view = null, bg = null, flowers = [], amb = A.ambient(1), layoutKey = '';
  // One timeline for logic and effects: the RAF timestamp (same clock as performance.now in browsers).
  let clock = typeof performance !== 'undefined' ? performance.now() : 0;
  let prev = null, acc = 0, cdClock = 0, last = clock, raf = 0, dead = false, sendAt = -1e9, snapAt = 0;
  let queue = [[], []], lastEv = 0, reported = false, shown = null, lastInput = [0, 0];
  const reduced = reducedMotion();
  const fx = { parts: [], texts: [], shake: 0, banner: null, bloomAt: [0, 0, 0, 0, 0, 0], goAt: -1e9, endAt: 0, resultAt: 0, flash: 0 };
  const seen = new Map();

  function boxSize() {
    const dpr = window.devicePixelRatio || 1;
    return [Math.max(160, board.clientWidth || 0) * dpr, Math.max(160, board.clientHeight || 0) * dpr, dpr];
  }
  // Fill the box the shell gives us; if it has no height, fill the viewport below it.
  function sizeRoot() {
    root.style.display = 'none';
    const given = container.clientHeight || 0;
    root.style.display = '';
    if (given >= 240) {
      root.style.height = '100%';
      return;
    }
    const top = (container.getBoundingClientRect?.().top || 0) + (window.scrollY || 0);
    const room = (window.innerHeight || 720) - Math.max(0, top) - 10;
    root.style.height = Math.max(340, room) + 'px';
  }
  function relayout(force = false) {
    if (!s) {
      return;
    }
    sizeRoot();
    const [bw, bh, dpr] = boxSize();
    const key = [bw, bh, s.w, s.h, s.seed].join();
    if (!force && key === layoutKey) {
      return;
    }
    layoutKey = key;
    view = A.layout(bw, bh, s.w, s.h);
    cv.width = view.cw;
    cv.height = view.ch;
    fitInteger(cv, bw / dpr, bh / dpr);
    crisp(ctx);
    bg = A.background(view, s.seed);
    flowers = A.blooms(view, s.seed);
    amb = A.ambient(s.seed);
  }
  // Before a round starts the grid follows the box (styles loading, rotation);
  // once the garden is planted the grid stays and only the scale changes.
  function refit() {
    if (dead || !s) {
      return;
    }
    if (!guest() && !s.on) {
      const g = pickGrid();
      if (g.w !== s.w || g.h !== s.h) {
        s = G.newGame(g.w, g.h);
        prev = null;
        relayout(true);
        broadcast();
        return;
      }
    }
    relayout();
    if (guest() && !s.on) {
      hello();
    }
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(refit) : null;
  ro?.observe(container);
  ro?.observe(board);
  window.addEventListener('resize', refit, opt);
  for (const sheet of sheets) {
    sheet?.addEventListener?.('load', refit, opt);
  }

  // The host picks the grid. With a guest whose screen is turned the other way
  // (phone portrait vs desktop landscape) a squarer garden suits both.
  let guestBox = null;
  function pickGrid() {
    const [bw, bh] = boxSize();
    if (info().connected && guestBox && (bw >= bh) !== (guestBox[0] >= guestBox[1])) {
      const side = Math.min(bw, bh);
      return G.chooseGrid(side, side);
    }
    return G.chooseGrid(bw, bh);
  }
  function fresh() {
    const g = pickGrid();
    return G.newGame(g.w, g.h);
  }
  function resetFx() {
    fx.parts = [];
    fx.texts = [];
    fx.banner = null;
    fx.bloomAt = [0, 0, 0, 0, 0, 0];
    fx.endAt = 0;
    fx.resultAt = 0;
    seen.clear();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* network *-*-*-*-*-*-*-*-*-*-*-*
  function broadcast() {
    if (!guest() && session) {
      session.send({ kind: 'state', state: s });
      sendAt = clock;
    }
  }
  const off = session?.onData(({ payload, player } = {}) => {
    if (!payload || typeof payload !== 'object') {
      return;
    }
    if (!guest()) {
      if (payload.kind === 'ready') {
        const b = payload.box;
        if (player === 1 && Array.isArray(b) && b.length === 2 && b.every(n => Number.isFinite(n) && n > 0 && n <= 20000)) {
          guestBox = [b[0], b[1]];
          refit();
        }
        broadcast();
      }
      if (player === 1 && payload.kind === 'direction' && unit(payload.d) && info().connected) {
        lastInput[1] = clock;
        push(1, [payload.d[0], payload.d[1]]);
      }
      // The guest's start and pause are requests; the host checks them and carries them out.
      if (player === 1 && info().connected && (payload.kind === 'start-ask' || payload.kind === 'pause-ask')) {
        const plant = payload.kind === 'start-ask' && s && (!s.on || s.over || s.paused);
        const hold = payload.kind === 'pause-ask' && typeof payload.paused === 'boolean' && s?.on && !s.over;
        const now = typeof performance !== 'undefined' ? performance.now() : clock;
        if ((!plant && !hold) || now - (askAt[payload.kind] ?? -1e9) < 150) {
          return;
        }
        askAt[payload.kind] = now;
        if (plant) {
          start();
        } else {
          setPaused(payload.paused);
        }
      }
      return;
    }
    if (payload.kind === 'state') {
      const v = G.clean(payload.state);
      if (v) {
        receive(v);
      }
    }
  });
  let helloKey = '';
  const askAt = {};
  const ask = payload => {
    if (info().role === 'guest') {
      session?.send(payload);
    }
  };
  function hello() {
    if (!session) {
      return;
    }
    if (watching()) {
      if (!helloKey) {
        helloKey = 'watch';
        session.send({ kind: 'ready' });
      }
      return;
    }
    const [bw, bh] = boxSize();
    const key = Math.round(bw) + 'x' + Math.round(bh);
    if (key !== helloKey) {
      helloKey = key;
      session.send({ kind: 'ready', box: [Math.round(bw), Math.round(bh)] });
    }
  }
  function receive(v) {
    const same = s && v.seed === s.seed && v.w === s.w && v.h === s.h;
    const was = s ? { over: s.over, on: s.on, cd: s.cd, tick: s.tick, paused: s.paused } : { over: false, on: false, cd: 0, tick: -1, paused: false };
    if (same && v.tick !== s.tick) {
      prev = s.snakes.map(a => a.body.map(p => [p[0], p[1]]));
      snapAt = clock;
    } else if (!same) {
      prev = null;
      resetFx();
      lastEv = v.tick > 0 ? v.evn : 0;
      for (let n = 1; n <= v.stage; n++) {
        fx.bloomAt[n] = 0;
      }
    }
    s = v;
    if (!same) {
      relayout(true);
    }
    consume();
    if (s.on && s.cd !== was.cd) {
      countSound(s.cd);
    }
    if (!s.on) {
      if (shown !== 'title') {
        showTitle();
      }
    } else if (s.over) {
      if (!was.over || shown === 'title') {
        ended();
      }
    } else if (s.paused) {
      if (shown !== 'pause') {
        showPause();
      }
    } else if (shown) {
      screen.hide();
      shown = null;
    }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* input *-*-*-*-*-*-*-*-*-*-*-*
  function push(i, d) {
    if (!s || !s.on || s.over) {
      return;
    }
    const q = queue[i], a = s.snakes[i];
    const lastD = q.length ? q[q.length - 1] : a.d;
    if (d[0] === lastD[0] && d[1] === lastD[1]) {
      return;
    }
    if (q.length ? d[0] === -lastD[0] && d[1] === -lastD[1] : !G.canTurn(a, d)) {
      return;
    }
    if (q.length < 3) {
      q.push(d);
    }
  }
  function dir(d) {
    if (watching() || !s || !s.on || s.over || s.paused) {
      return;
    }
    if (guest()) {
      session?.send({ kind: 'direction', d });
      return;
    }
    lastInput[0] = clock;
    push(0, d);
  }
  window.addEventListener('keydown', e => {
    if (typing(e) || watching()) {
      return;
    }
    const k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (KEYMAP[k]) {
      if (s?.on && !s.over && !shown) {
        e.preventDefault();
        dir(KEYMAP[k]);
      }
      return;
    }
    if ((k === 'p' || k === 'Escape') && s?.on && !s.over) {
      e.preventDefault();
      setPaused(!s.paused);
    }
  }, opt);
  let swipe = null;
  cv.addEventListener('pointerdown', e => {
    swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
    cv.setPointerCapture?.(e.pointerId);
    cv.focus?.({ preventScroll: true });
  }, opt);
  cv.addEventListener('pointermove', e => {
    if (!swipe || e.pointerId !== swipe.id) {
      return;
    }
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) {
      return;
    }
    dir(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
    swipe.x = e.clientX;
    swipe.y = e.clientY;
  }, opt);
  for (const type of ['pointerup', 'pointercancel']) {
    cv.addEventListener(type, () => {
      swipe = null;
    }, opt);
  }
  pauseBtn.addEventListener('click', () => {
    if (!watching() && s?.on && !s.over) {
      sfx.click();
      setPaused(!s.paused);
    }
  }, opt);

  // *-*-*-*-*-*-*-*-*-*-*-* flow *-*-*-*-*-*-*-*-*-*-*-*
  function start() {
    if (watching()) {
      return;
    }
    if (guest()) {
      ask({ kind: 'start-ask' });
      return;
    }
    s = fresh();
    s.on = true;
    s.cd = 3;
    acc = 0;
    cdClock = 0;
    queue = [[], []];
    lastInput = [clock, clock];
    prev = null;
    reported = false;
    lastEv = 0;
    resetFx();
    relayout(true);
    screen.hide();
    shown = null;
    countSound(3);
    broadcast();
    cv.focus?.({ preventScroll: true });
  }
  function setPaused(p) {
    if (watching() || !s?.on || s.over || s.paused === p) {
      return;
    }
    if (guest()) {
      ask({ kind: 'pause-ask', paused: p });
      return;
    }
    s.paused = p;
    broadcast();
    if (p) {
      showPause();
    } else {
      screen.hide();
      shown = null;
      last = clock;
      cv.focus?.({ preventScroll: true });
    }
  }
  function showPause() {
    shown = 'pause';
    if (watching()) {
      screen.message(L.paused, '', [], cast('sleep', 2, false));
      return;
    }
    screen.pause({ onResume: () => setPaused(false), onRestart: start, onQuit: quit, note: coarse() ? null : L.resumeKeys, art: cast('sleep', 2, false) });
  }
  function markStart() {
    const b = screen.el.querySelector('.primary');
    if (b) {
      b.id = 'wiggle-start';
    }
  }
  // Pip and Fern react on every card: happy on the title, asleep on pause,
  // cheering on a bloom, seeing stars when the garden rests.
  function cast(mood = 'happy', scale = 3, names = true) {
    const me = seat(), list = info().names || [];
    const who = i => (i === me ? L.you : solo() ? L.bot : String(list[i] || L.friend).toLocaleLowerCase(lang));
    return [0, 1].map(i => {
      const portrait = A.icon({ width: 48, height: 34 }, scale, x => A.paintPortrait(x, i, mood));
      portrait.className = 'wg-portrait' + (scale < 3 ? ' small' : '');
      return h('figure', { class: 'wg-cast' }, portrait, names ? h('figcaption', {}, h('b', {}, A.WORM[i].name), ' ', who(i)) : null);
    });
  }
  function showTitle() {
    shown = 'title';
    screen.title({ title: L.heading, tagline: L.tagline, note: L.note, keys: coarse() ? L.keysTouch : L.keys, onStart: start, art: cast('happy', 3) });
    markStart();
    // Either player plants the garden; a watcher sees the same key, resting.
    const key = screen.el.querySelector('#wiggle-start');
    if (key && watching()) {
      key.disabled = true;
      key.textContent = L.watching;
    }
  }
  function ended() {
    if (!guest() && !reported) {
      reported = true;
      onResult({ game: 'wiggle', mode: 'garden', difficulty: 'normal', score: s.score, result: s.result || 'finished', players: info().connected ? info().names : ['you', 'fern'] });
    }
    fx.endAt = clock;
    fx.resultAt = fx.endAt + 1500;
    if (shown === 'title' || shown === 'pause') {
      screen.hide();
      shown = null;
    }
  }
  function showResult() {
    const record = best('wiggle', 'garden', s.score);
    const title = s.result === 'bloomed' ? L.bloomed : s.result === 'garden-full' ? L.full : L.rested;
    shown = 'result';
    screen.result({
      title, score: s.score, label: L.points, best: record.prev, isBest: record.isBest,
      lines: [`${L.reached} ${s.stage + 1}/5 ${L.stages[s.stage]}`, `${s.bites} ${L.bites}, ${s.together} ${L.togetherN}, ${L.heartsLeft(s.hearts)}`],
      onAgain: watching() ? null : start, onQuit: quit, againLabel: L.again,
      art: cast(s.result === 'bloomed' ? 'cheer' : s.result === 'rested' ? 'dizzy' : 'idle', 2, false)
    });
    markStart();
  }
  function countSound(cd) {
    if (cd > 0) {
      sfx.pop(-7 + (3 - cd) * 2);
    } else {
      fx.goAt = clock;
      sfx.start();
    }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* host loop *-*-*-*-*-*-*-*-*-*-*-*
  function tick() {
    prev = s.snakes.map(a => a.body.map(p => [p[0], p[1]]));
    // Solo: Fern is the bot gardener. Together: a player idle for a few seconds
    // gets a gentle autopilot so one absent partner cannot spend the shared hearts.
    const want = [0, 1].map(i => {
      if (i === 1 && solo()) {
        s.snakes[1].au = false;
        return G.botWant(s, 1);
      }
      const asked = queue[i].shift() || null;
      const idle = !solo() && clock - lastInput[i] > IDLE_MS;
      s.snakes[i].au = idle;
      return idle ? G.safeWant(s, i) : asked;
    });
    G.step(s, Math.random, want);
    broadcast();
    consume();
    if (s.over) {
      ended();
    }
  }
  function hostLoop(t, dt) {
    if (s.on && !s.over && !s.paused) {
      if (s.cd > 0) {
        cdClock += dt;
        if (cdClock >= 620) {
          cdClock = 0;
          s.cd--;
          countSound(s.cd);
          broadcast();
        }
      } else {
        acc += dt;
        let n = 0;
        while (acc >= s.ms && n < 2 && !s.over) {
          acc -= s.ms;
          n++;
          tick();
        }
        if (acc > s.ms) {
          acc = 0;
        }
      }
    }
    if ((!s.on || s.paused || s.over || s.cd > 0) && t - sendAt > 1000) {
      broadcast();
    }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* effects *-*-*-*-*-*-*-*-*-*-*-*
  function consume() {
    for (const e of s.ev) {
      if (e.n > lastEv) {
        lastEv = e.n;
        effect(e);
      }
    }
  }
  function burst(x, y, colors, n, { speed = 1, up = 1.2, life = 520, size = 1 } = {}) {
    for (let k = 0; k < n && fx.parts.length < 260; k++) {
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.6;
      const sp = (0.35 + Math.random() * 0.75) * speed;
      fx.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - up, g: 0.06, life, born: clock, c: colors[k % colors.length], size });
    }
  }
  function float(str, x, y, c, dur = 900, font = 'tiny') {
    const v = view, w = font === 'sign' ? A.measureSign(str) / 2 + 6 : str.length * 2 + 4;
    x = Math.max(v.ox + w, Math.min(v.ox + v.w * 12 - w, x));
    y = Math.max(v.oy + (font === 'sign' ? 16 : 10), Math.min(v.oy + v.h * 12 - 6, y));
    fx.texts.push({ str, x, y, c, born: clock, dur, font });
  }
  function effect(e) {
    const t = clock, v = view;
    if (!v) {
      return;
    }
    const x = e.x !== undefined ? A.cellX(v, e.x) : A.cellX(v, s.w / 2), y = e.y !== undefined ? A.cellY(v, e.y) : A.cellY(v, s.h / 2);
    if (e.k === 'eat') {
      burst(x, y, A.FOOD_COLORS[e.f], 10, { speed: 1.1 });
      float('+' + e.p + (e.c >= 3 ? ' x' + e.c : ''), x, y - 12, e.f === 'gold' || e.c >= 3 ? 'go4' : 'cr0');
      if (e.f === 'gold') {
        sfx.great(3);
      } else {
        sfx.eat(Math.min(12, (e.c - 1) * 2) + (e.s ? 2 : 0));
      }
    } else if (e.k === 'together') {
      const o = s.snakes[1 - e.s]?.body[0];
      const ox = o ? A.cellX(v, o[0]) : x, oy = o ? A.cellY(v, o[1]) : y;
      for (const [hx, hy] of [[x, y], [ox, oy]]) {
        for (let k = 0; k < 3; k++) {
          fx.parts.push({ x: hx + (k - 1) * 5, y: hy - 6, vx: (k - 1) * 0.15, vy: -0.55 - k * 0.1, g: 0, life: 900, born: t, spr: A.art().mini });
        }
      }
      float(L.together + ' +3', (x + ox) / 2, Math.min(y, oy) - 32, 'ro4', 1100, 'sign');
      sfx.good(5);
    } else if (e.k === 'bonk' || e.k === 'boop') {
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + 0.6;
        fx.parts.push({ x, y, vx: Math.cos(a) * 0.9, vy: Math.sin(a) * 0.9 - 0.6, g: 0.05, life: 650, born: t, spr: A.art().star });
      }
      float(e.k === 'boop' ? L.boop : L.bonk, x, y - 32, 'cr0', 800, 'sign');
      fx.shake = t + 240;
      fx.flash = t + 600;
      sfx.bump(-4);
    } else if (e.k === 'stage') {
      fx.bloomAt[e.p] = t;
      fx.banner = { born: t, stage: e.p };
      sfx.great(-2);
    } else if (e.k === 'respawn') {
      burst(x, y, ['wd2', 'wd3', 'wd4'], 9, { speed: 0.8 });
      sfx.pop(-5);
    } else if (e.k === 'wake') {
      burst(x, y - 6, ['cr0', 'go4'], 4, { speed: 0.5, life: 300 });
    } else if (e.k === 'fade') {
      burst(x, y, ['go3', 'go4', 'cr0'], 6, { speed: 0.6 });
    } else if (e.k === 'end') {
      if (s.result === 'bloomed') {
        fx.bloomAt[5] = t;
        for (let k = 0; k < 110; k++) {
          fx.parts.push({ x: Math.random() * v.cw, y: -4 - Math.random() * v.ch * 0.9, vx: (Math.random() - 0.5) * 0.3, vy: 0.3 + Math.random() * 0.4, g: 0, life: 6000, born: t, c: ['ro2', 'ro4', 'go3', 'cr0', 'pu3', 'nt4', 'co3'][k % 7], sway: Math.random() * 6, size: 2 });
        }
        s.snakes.forEach(a => a.body[0] && burst(A.cellX(v, a.body[0][0]), A.cellY(v, a.body[0][1]), ['go4', 'cr0', 'ro4'], 12, { speed: 1.3 }));
        sfx.win();
      } else {
        sfx.lose(-5);
      }
    }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* render *-*-*-*-*-*-*-*-*-*-*-*
  function alphaNow(t) {
    if (!s.on || s.paused || s.over || s.cd > 0) {
      return 1;
    }
    if (guest()) {
      return Math.max(0, Math.min(1, (t - snapAt) / s.ms));
    }
    return Math.max(0, Math.min(1, acc / s.ms));
  }
  function mood(a) {
    if (s.over) {
      return s.result === 'bloomed' ? 'cheer' : 'sleep';
    }
    if (a.dz > 0) {
      return 'dizzy';
    }
    if (a.ate >= 0 && s.tick - a.ate <= 1) {
      return 'munch';
    }
    if (a.ate >= 0 && s.tick - a.ate <= 5) {
      return 'happy';
    }
    return 'idle';
  }
  function draw(t) {
    const v = view;
    if (!v || !bg) {
      return;
    }
    const alpha = alphaNow(t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const shake = !reduced && fx.shake > t ? (Math.floor(t / 45) % 2 ? 1 : -1) : 0;
    ctx.drawImage(bg, shake, 0);
    ctx.save();
    ctx.translate(shake, 0);
    // Flowers bloom stage by stage, rippling out from the centre.
    const shownStage = s.over && s.result === 'bloomed' ? 5 : s.stage;
    for (const b of flowers) {
      if (b.stage > shownStage) {
        continue;
      }
      const at = fx.bloomAt[b.stage];
      if (!at) {
        A.drawFlower(ctx, v, b, 2);
        continue;
      }
      const dist = Math.hypot(b.x - v.w * 6, b.y - v.h * 6) / (v.w * 6);
      const age = t - at - dist * 700 - b.delay * 200;
      if (age >= 0) {
        A.drawFlower(ctx, v, b, age < 140 ? 0 : age < 280 ? 1 : 2);
        if (age < 60 && !reduced) {
          A.sparkle(ctx, v.ox + b.x, v.oy + b.y - 3, 1, 'cr0');
        }
      }
    }
    A.drawCritters(ctx, v, t, !s.on || s.over);
    for (const b of s.bushes) {
      A.drawBush(ctx, v, b, s);
    }
    for (const f of s.food) {
      const key = f.x + ',' + f.y + ',' + f.t + f.k;
      if (!seen.has(key)) {
        seen.set(key, t);
        if (seen.size > 40) {
          seen.delete(seen.keys().next().value);
        }
      }
      A.drawFood(ctx, v, f, t, s.on ? t - seen.get(key) : 999, s.tick);
    }
    // Worms: the local player's worm draws last so it is never hidden.
    const order = seat() === 1 ? [0, 1] : [1, 0];
    for (const i of order) {
      const a = s.snakes[i];
      const pts = A.wormPoints(v, a, prev?.[i], alpha);
      const m = mood(a);
      let look = null;
      if (!s.on) {
        const k = Math.floor(t / 1400 + i * 2) % 4;
        look = [a.d, [0, 1], a.d, [0, -1]][k];
      }
      const swell = a.ate >= 0 ? s.tick - a.ate - 1 + alpha : -9;
      A.drawWorm(ctx, v, a, i, pts, t, { mood: m, swell, look, moving: s.on && !s.over && !s.paused && a.dz === 0 && s.cd === 0 });
      if (m === 'dizzy') {
        const [hx, hy] = pts[0];
        for (let k = 0; k < 3; k++) {
          const ang = t / 160 + k * 2.09;
          ctx.drawImage(A.art().star, Math.round(hx + Math.cos(ang) * 8) - 2, Math.round(hy - 11 + Math.sin(ang) * 3) - 2);
        }
      }
      const partner = s.snakes[1 - i];
      if (s.on && !s.over && a.dz === 0 && partner.ate >= 0 && partner.ate > s.pairAt && s.tick - partner.ate < G.TOGETHER && Math.floor(t / 150) % 2) {
        ctx.drawImage(A.art().mini, pts[0][0] + 6, pts[0][1] - 15);
      }
      if (m === 'sleep' && Math.floor(t / 600 + i) % 2) {
        A.label(ctx, 'z', pts[0][0] + 7, pts[0][1] - 20, 'cr0');
      }
      if (s.on && !s.over && (s.cd > 0 || s.tick < 18)) {
        const names = info().names || [];
        const tag = i === seat() ? L.you : solo() ? 'fern' : names[i] || L.friend;
        A.label(ctx, String(tag).slice(0, 10).toLocaleLowerCase(lang), pts[0][0], pts[0][1] - 27, i === seat() ? 'go4' : 'cr0');
      } else if (s.on && !s.over && a.au && !solo()) {
        A.label(ctx, L.away, pts[0][0], pts[0][1] - 27, 'mt4');
      }
    }
    drawParticles(t);
    A.drawAmbient(ctx, v, amb, t, !s.on || s.over || reduced);
    if (s.over && s.result !== 'bloomed' && fx.endAt) {
      const k = Math.min(2, Math.floor((t - fx.endAt) / 450));
      if (k > 0) {
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = k > 1 ? PAL.nt4 : PAL.nt5;
        ctx.fillRect(0, 0, view.cw, view.ch);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    drawSigns(t);
    ctx.restore();
    if (fx.resultAt && t >= fx.resultAt) {
      fx.resultAt = 0;
      showResult();
    }
  }
  function drawParticles(t) {
    const keep = [];
    for (const p of fx.parts) {
      const age = t - p.born;
      if (age > p.life || age < 0) {
        if (age < 0) {
          keep.push(p);
        }
        continue;
      }
      const k = age / 16.7;
      const x = p.x + p.vx * k + (p.sway ? Math.sin(age / 400 + p.sway) * 4 : 0), y = p.y + p.vy * k + p.g * k * k / 2;
      if (p.y + p.vy * k > view.ch + 4) {
        continue;
      }
      keep.push(p);
      if (age > p.life * 0.75 && Math.floor(age / 60) % 2) {
        continue;
      }
      if (p.spr) {
        ctx.drawImage(p.spr, Math.round(x - p.spr.width / 2), Math.round(y - p.spr.height / 2));
      } else {
        A.px(ctx, x, y, p.c, p.size || 1, p.size || 1);
      }
    }
    fx.parts = keep;
    fx.texts = fx.texts.filter(o => t - o.born < o.dur);
    for (const o of fx.texts) {
      const k = (t - o.born) / o.dur;
      const y = o.y - Math.round(Math.min(1, k * 2.5) * 6);
      if (k > 0.8 && Math.floor(t / 70) % 2) {
        continue;
      }
      if (o.font === 'sign') {
        A.sign(ctx, o.x, y, [[o.str, o.c]], { pad: 3 });
      } else {
        A.label(ctx, o.str, o.x, y, o.c);
      }
    }
  }
  function drawSigns(t) {
    const v = view, cx = v.ox + v.w * 6;
    if (fx.banner) {
      const age = t - fx.banner.born;
      if (age > 2200) {
        fx.banner = null;
      } else {
        const inK = Math.min(1, age / 260), outK = Math.max(0, (age - 1900) / 300);
        const y = Math.round(v.oy - 30 + (inK - outK) * 58);
        A.sign(ctx, cx, y, [[L.grows, 'go4'], [`${fx.banner.stage + 1}/5 ${L.stages[fx.banner.stage]}`, 'cr0']], { pad: 5 });
      }
    }
    if (s.over && fx.endAt && shown !== 'result') {
      const k = Math.min(1, (t - fx.endAt) / 300);
      const label = L.ending[Math.max(0, G.RESULTS.indexOf(s.result) - 1)];
      A.sign(ctx, cx, Math.round(v.oy - 20 + k * (v.h * 6 + 20)), [[label, s.result === 'bloomed' ? 'go4' : 'cr0', 2]], { pad: 6 });
    } else if (s.on && !s.over && s.cd > 0) {
      A.sign(ctx, cx, v.oy + v.h * 6, [[String(s.cd), 'go4', 3]], { pad: 6 });
    } else if (s.on && t - fx.goAt < 650) {
      A.sign(ctx, cx, v.oy + v.h * 6, [[L.go, 'go4', 2]], { pad: 6 });
    }
  }
  let hudKey = '';
  function updateHud() {
    const lens = s.snakes.map(a => a.body.length + a.g);
    const span = (G.STAGE_AT[s.stage + 1] ?? G.BLOOM_AT) - G.STAGE_AT[s.stage];
    const into = Math.min(span, s.bites - G.STAGE_AT[s.stage]);
    const key = [s.score, s.hearts, s.stage, into, lens.join('/'), guest(), s.on, s.over, s.paused].join('|');
    if (key === hudKey) {
      return;
    }
    hudKey = key;
    scoreB.textContent = String(s.score);
    heartIcons.forEach(([full, empty], n) => {
      full.hidden = n >= s.hearts;
      empty.hidden = n < s.hearts;
    });
    heartsPlate.setAttribute('aria-label', L.heartsLabel(s.hearts));
    stageName.textContent = L.stages[s.stage];
    pips.forEach((p, n) => p.classList?.toggle('on', n <= s.stage));
    barFill.style.width = Math.round(100 * into / span) + '%';
    lenB[0].textContent = String(lens[0]);
    lenB[1].textContent = String(lens[1]);
    lensPlate.setAttribute('aria-label', L.lens(lens[0], lens[1]));
    pauseBtn.disabled = watching() || !s.on || s.over;
  }

  // *-*-*-*-*-*-*-*-*-*-*-* loop *-*-*-*-*-*-*-*-*-*-*-*
  function frame(t) {
    if (dead) {
      return;
    }
    raf = requestAnimationFrame(frame);
    const dt = Math.min(100, Math.max(0, t - last));
    last = t;
    clock = t;
    if (document.hidden || !s) {
      return;
    }
    if (!guest()) {
      hostLoop(t, dt);
    }
    heartsPlate.classList?.toggle('wg-flash', fx.flash > t);
    draw(t);
    updateHud();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* boot *-*-*-*-*-*-*-*-*-*-*-*
  const restored = !guest() && initialState ? G.clean(initialState) : null;
  if (restored && restored.on && !restored.over) {
    s = restored;
    s.paused = true;
    lastEv = s.evn;
    relayout(true);
    showPause();
  } else if (guest()) {
    s = G.newGame(24, 16, () => 0.5);
    relayout(true);
    showTitle();
    hello();
  } else {
    s = fresh();
    relayout(true);
    showTitle();
  }
  updateHud();
  raf = requestAnimationFrame(frame);

  return {
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      abort.abort();
      off?.();
      ro?.disconnect();
      container.replaceChildren();
    },
    pause() {
      if (!guest() && s?.on && !s.over && !s.paused) {
        setPaused(true);
      }
    },
    resume() {
      last = clock;
    },
    snapshot() {
      return s ? structuredClone(s) : null;
    }
  };
}
