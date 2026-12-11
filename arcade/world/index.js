// dewcade world: a small neighbourhood arcade you can walk around in.
// mountWorld(host, {lang, onEnter, onAction}) -> {destroy, setLang, enter, returnFrom, pause, resume}
//
// One low-resolution canvas is scaled by a whole number of device pixels to
// cover the host. The room is drawn from authored sprites, lit by palette
// ramps (no blending), y-sorted, and animated in small steps. A layer of real
// links and buttons sits over the machines and the diegetic objects.
import { col, canvas, outline, text, measure, rng, reducedMotion, recolor } from '../../games/common/pixel.js';
import { sfx, startRoomTone, stopRoomTone, sfxEnabled, onSfxChange } from '../../games/common/sfx.js';
import { games } from '../registry.js';
import { buildLayout, brickTile, PAD } from './map.js';
import { lightMap, relight, shift, shiftName } from './light.js';
import { attract } from './attract.js';
import * as A from './art.js';

// *-*-*-*-*-*-*-*-*-*-*-* words *-*-*-*-*-*-*-*-*-*-*-*
const WORDS = {
  en: {
    play: n => `Play ${n}`, room: 'Arcade room',
    music: ['jukebox', 'pick the music.', 'Music'],
    records: ['records', 'your little victories.', 'Records'],
    invite: ['invite a friend', 'pick a machine together.', 'Invite a friend'],
    cat: ['mochi', 'shh, napping.', 'Pet the cat'], meow: 'meow!',
    love: { ask: 'send a sweetheart invite', kiss: 'give a kiss', heart: 'send a heart', askAria: n => `Ask ${n} to be your sweetheart`, kissAria: n => `Kiss ${n}, or send a heart from afar` }
  },
  tr: {
    play: n => `${n} oyna`, room: 'Oyun salonu',
    music: ['müzik kutusu', 'müziği seç.', 'Müzik'],
    records: ['rekorlar', 'küçük zaferlerin.', 'Rekorlar'],
    invite: ['arkadaşını çağır', 'birlikte bir makine seçin.', 'Arkadaşını çağır'],
    cat: ['mochi', 'şşş, uyuyor.', 'Kediyi sev'], meow: 'miyav!',
    love: { ask: 'sevgililik daveti gönder', kiss: 'öpücük ver', heart: 'kalp at', askAria: n => `${n} için sevgililik daveti`, kissAria: n => `${n} ile öpüş, uzaktaysan kalp at` }
  }
};

// entries that live in the room but are not in the four-game registry
const EXTRA = {
  booth: { en: ['photobooth', 'four snaps, one strip.', 'Enter the photobooth'], tr: ['fotoğraf kabini', 'dört kare, tek şerit.', 'Fotoğraf kabinine gir'], accent: 'ro3' },
  chess: { en: ['chess', 'a game at the tea table.', 'Play chess'], tr: ['satranç', 'çay masasında bir oyun.', 'Satranç oyna'], accent: 'cr1' },
  hamsi: { en: ['hamsilyon', 'dive for rare answers.', 'Play hamsilyon'], tr: ['hamsilyon', 'nadir cevaplar için dal.', 'hamsilyon oyna'], accent: 'te4' },
  sudoku: { en: ['sudoku', 'solve together or race.', 'Play sudoku'], tr: ['sudoku', 'birlikte çöz ya da yarış.', 'Sudoku oyna'], accent: 'cr1' },
  jukebox: { en: ['jukebox', 'make a tune, press it on a record.', 'Play the jukebox'], tr: ['müzik kutusu', 'bir ezgi yap, plağa bas.', 'Müzik kutusunu çal'], accent: 'go4' }
};
const ACCENT = { bitbybit: 'ro3', ucuca: 'go3', boop: 'te4', wiggle: 'lf4' };
const ENTRY_IDS = () => [...games.map(g => g.id).filter(id => !EXTRA[id]), ...Object.keys(EXTRA)];
// [name, hook, aria label] for any entry, in the current language
function entryInfo(id, lang) {
  if (EXTRA[id]) {
    return EXTRA[id][lang] || EXTRA[id].en;
  }
  const g = games.find(x => x.id === id);
  return [g.name, g[lang] || g.en, (WORDS[lang] || WORDS.en).play(g.name)];
}
// named places that exist in both rooms, used to share where a visitor is
const SPOTS = ['door', 'bitbybit', 'ucuca', 'boop', 'wiggle', 'booth', 'chess', 'hamsi', 'sudoku', 'jukebox', 'records', 'invite', 'cat', 'lounge'];
const DIRS = ['up', 'down', 'left', 'right'];
function cleanPos(p) {
  if (!p || typeof p !== 'object' || !SPOTS.includes(p.spot) || !DIRS.includes(p.dir)) {
    return null;
  }
  const n = v => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 64 ? Math.round(v) : null);
  const dx = n(p.dx), dy = n(p.dy);
  if (dx === null || dy === null) {
    return null;
  }
  return { spot: p.spot, dx, dy, dir: p.dir, moving: p.moving === true, sit: p.sit === true };
}
const cleanText = (t, max) => String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, ' ').trim().slice(0, max);

function timeOfDay() {
  const h = new Date().getHours();
  if (h >= 7 && h < 17) {
    return 'day';
  }
  return h >= 17 && h < 21 ? 'evening' : 'night';
}

const STYLE = `
.dw-host{overflow:hidden;background:#17131f;touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}
.dw-canvas{position:absolute;left:0;top:0;image-rendering:crisp-edges;image-rendering:pixelated;display:block}
.dw-layer{position:absolute;inset:0;pointer-events:none}
.dw-hit{position:absolute;pointer-events:auto;display:block;background:transparent;border:0;padding:0;margin:0;color:transparent;font-size:0;cursor:pointer;-webkit-appearance:none;appearance:none;outline:none;border-radius:0}
.dw-host:not(.dw-live) .dw-hit:focus-visible{outline:2px dashed #f8e08a;outline-offset:2px}
.dw-host.dw-busy .dw-hit{pointer-events:none}
.dw-hit.dw-egg{cursor:default}
.dw-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}
`;
function injectStyle() {
  if (document.getElementById('dw-style')) {
    return;
  }
  const s = document.createElement('style');
  s.id = 'dw-style'; s.textContent = STYLE;
  document.head.append(s);
}

// *-*-*-*-*-*-*-*-*-*-*-* outside *-*-*-*-*-*-*-*-*-*-*-*
// The street seen through the window and the door glass, in world coordinates.
function outside(M, tod) {
  const W = M.W, H = M.floorY, c = canvas(W, H), x = c.getContext('2d');
  const R = (a, b, w, h, k) => {
    x.fillStyle = col(k); x.fillRect(a, b, w, h);
  };
  const r = rng(29);
  const bands = tod === 'night' ? [['nt0', 0], ['nt1', 40], ['nt2', 52]]
    : tod === 'evening' ? [['pu1', 0], ['pu2', 38], ['ro2', 46], ['co3', 52], ['go3', 56]]
      : [['mt3', 0], ['mt4', 44]];
  for (const [k, y] of bands) {
    R(0, y, W, H - y, k);
  }
  if (tod === 'night') {
    for (let i = 0; i < W / 3; i++) {
      R(Math.floor(r() * W), Math.floor(r() * 50), 1, 1, r() < 0.3 ? 'cr0' : r() < 0.5 ? 'nt5' : 'nt4');
    }
    const p = M.panes[0];
    x.fillStyle = col('cr1');
    for (let yy = -3; yy <= 3; yy++) {
      const hw = Math.round(Math.sqrt(10.5 - yy * yy));
      x.fillRect(p.x + 9 - hw, p.y + 5 + yy, hw * 2, 1);
    }
    R(p.x + 7, p.y + 3, 2, 1, 'cr0'); R(p.x + 10, p.y + 6, 1, 1, 'cr2');
  }
  // buildings across the street with lit windows
  const bk = tod === 'night' ? ['ink1', 'nt1'] : tod === 'evening' ? ['pu0', 'pu1'] : ['mt2', 'mt1'];
  const lit = tod === 'day' ? ['te4', 'mt4'] : ['go3', 'go4'];
  for (let bx = 0; bx < W;) {
    const w = 10 + Math.floor(r() * 16), top = 44 + Math.floor(r() * 14), k = bk[Math.floor(r() * 2)];
    R(bx, top, w, H - top, k);
    R(bx, top, w, 1, tod === 'day' ? 'mt3' : 'nt2');
    for (let wy = top + 3; wy < H - 2; wy += 4) {
      for (let wx = bx + 2; wx < bx + w - 2; wx += 3) {
        if (r() < (tod === 'day' ? 0.25 : 0.4)) {
          R(wx, wy, 1, 2, lit[Math.floor(r() * 2)]);
        }
      }
    }
    if (r() < 0.25) {
      R(bx + 3, top - 4, 1, 4, bk[1]); R(bx + 2, top - 4, 3, 1, bk[1]);
    }
    bx += w + (r() < 0.3 ? 2 : 0);
  }
  // street lamp glow low in the frame
  for (const p of M.panes.slice(-1)) {
    R(p.x + 12, p.y + 4, 1, p.h, tod === 'day' ? 'mt1' : 'ink1');
    R(p.x + 10, p.y + 3, 5, 2, tod === 'day' ? 'mt1' : 'go4');
  }
  return c;
}

// *-*-*-*-*-*-*-*-*-*-*-* mount *-*-*-*-*-*-*-*-*-*-*-*
export function mountWorld(host, { lang = 'en', onEnter = () => {}, onAction = () => {}, onMove = null, onPeer = null, look = 'girl', time, safeTop, hud } = {}) {
  injectStyle();
  const abort = new AbortController(), on = { signal: abort.signal };
  const tod = ['day', 'evening', 'night'].includes(time) ? time : timeOfDay();
  const rain = tod !== 'night';
  const still = reducedMotion();
  host.classList.add('dw-host');
  const cv = document.createElement('canvas');
  cv.className = 'dw-canvas'; cv.setAttribute('aria-hidden', 'true');
  const layer = document.createElement('div');
  layer.className = 'dw-layer'; layer.setAttribute('role', 'group');
  host.append(cv, layer);
  const ctx = cv.getContext('2d');
  const wcv = canvas(16, 16);
  let wctx = wcv.getContext('2d');
  const brick = ctx.createPattern(brickTile(), 'repeat');
  const playerArt = A.playerFrames(), catArt = A.catFrames(), heartArt = A.heart(), bigHeartArt = A.bigHeart(), neonArt = A.neon();
  // two looks; friends wear shifted colours (two variants, picked per friend)
  // so a friend never matches the local visitor or each other by default
  const ART = { boy: playerArt, girl: A.girlFrames() };
  const TINTS = {
    boy: [
      { go4: 'te5', go3: 'te3', go2: 'te2', go1: 'te1', te4: 'lf4', te3: 'lf3', te2: 'lf2', te1: 'lf1', co3: 'go3', co2: 'go2', co1: 'go1' },
      { go4: 'ro4', go3: 'ro3', go2: 'ro2', go1: 'ro1', te4: 'pu3', te3: 'pu2', te2: 'pu1', te1: 'pu0', co3: 'lf3', co2: 'lf2', co1: 'lf1' }
    ],
    girl: [
      { ro1: 'te1', ro2: 'te2', ro3: 'te3', cr1: 'lf5', cr2: 'lf4', wd2: 'wd3', wd3: 'wd4', wd1: 'wd2' },
      { ro1: 'pu1', ro2: 'pu2', ro3: 'pu3', cr1: 'go4', cr2: 'go3', wd2: 'wd1', wd3: 'wd2', wd1: 'wd0' }
    ]
  };
  const tinted = {};
  function peerLook(kind, variant) {
    const key = kind + variant;
    if (!tinted[key]) {
      const map = TINTS[kind][variant], art = {};
      for (const [k, v] of Object.entries(ART[kind])) {
        art[k] = Array.isArray(v) ? v.map(f => recolor(f, map)) : recolor(v, map);
      }
      tinted[key] = art;
    }
    return tinted[key];
  }
  const lookOf = v => (v === 'girl' ? 'girl' : 'boy');
  // an avatar string ('girl.long.black.3.teal'), or a bare 'girl'/'boy' for its default
  const avOf = v => (A.parseAvatar(v) ? v : A.DEFAULT_AVATAR[lookOf(v)]);
  const avatarArt = new Map();
  function artOf(v) {
    const key = v.split('.').slice(0, 5).join('.');
    if (!avatarArt.has(key)) {
      avatarArt.set(key, A.avatarFrames(v));
    }
    return avatarArt.get(key);
  }
  const itemOf = v => (v && A.parseAvatar(v) ? A.parseAvatar(v).item : 'none');
  let myAv = look === undefined ? A.DEFAULT_AVATAR.girl : avOf(look);
  const hashId = id => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const openArt = [A.openSign(false), A.openSign(true)];

  // *-*-*-*-*-*-*-*-*-*-*-* build a room *-*-*-*-*-*-*-*-*-*-*-*
  const cache = {};
  function build(kind) {
    if (cache[kind]) {
      return cache[kind];
    }
    const M = buildLayout(kind, tod);
    const bctx = M.bg.getContext('2d');
    // the street behind the panes, droplets on the glass, the string-light wire
    const out = outside(M, tod);
    for (const p of M.panes) {
      bctx.drawImage(out, p.x, p.y, p.w, p.h, p.x, p.y, p.w, p.h);
      if (rain) {
        const r = rng(p.x * 7 + p.y);
        for (let i = 0; i < p.w * p.h / 30; i++) {
          bctx.fillStyle = col(tod === 'day' ? 'mt5' : 'nt4');
          bctx.fillRect(p.x + Math.floor(r() * p.w), p.y + Math.floor(r() * p.h), 1, 1);
        }
      }
    }
    M.bulbs = [];
    for (const [x0, x1] of M.stringLights) {
      for (let xx = x0; xx <= x1; xx++) {
        const yy = Math.round(M.capY + 7 + 4 * Math.sin(Math.PI * (xx - x0) / (x1 - x0)));
        bctx.fillStyle = col('ink1'); bctx.fillRect(xx, yy, 1, 1);
        if ((xx - x0) % 7 === 3 && xx < x1 - 2) {
          M.bulbs.push({ x: xx, y: yy + 1, k: ['go4', 'ro3', 'te4', 'lf4', 'go4'][M.bulbs.length % 5], ph: (M.bulbs.length * 37) % 11 });
        }
      }
    }
    // string lights strung between the rafters in the ceiling band
    const cctx = M.ceil.getContext('2d');
    M.roofBulbs = [];
    for (let i = 0; i + 1 < M.rafters.length; i++) {
      const x0 = M.rafters[i] + 6, x1 = M.rafters[i + 1];
      for (let xx = x0; xx < x1; xx++) {
        const yy = Math.round(M.capY - 17 + 3 * Math.sin(Math.PI * (xx - x0) / (x1 - x0)));
        cctx.fillStyle = col('ink2'); cctx.fillRect(xx, yy + PAD, 1, 1);
        if ((xx - x0) % 8 === 4) {
          M.roofBulbs.push({ x: xx, y: yy + 1, k: ['go4', 'co3', 'go4', 'ro3'][M.roofBulbs.length % 4], ph: (M.roofBulbs.length * 23) % 13 });
        }
      }
    }
    const LM = lightMap(M.W, M.H, M.lightSpec);
    M.LM = LM;
    M.lit = relight(M.bg, (x, y) => LM.at(x, y));
    M.dark = relight(M.bg, (x, y) => LM.at(x, y) - 1);
    // props lit once at their feet; machines and glowing things keep full colour
    for (const p of M.props) {
      const lv = p.kind === 'machine' || p.glow ? 0 : Math.max(-1, Math.min(0, LM.at(p.x + p.w / 2, p.base - 2)));
      p.lit = p.frames.map(f => shift(f, lv));
      if (p.kind === 'machine') {
        p.screen = p.def.screen;
        if (!p.def.booth && !p.def.chess && !p.def.fish && !p.def.jukebox && !p.def.sudoku) {
          p.loop = attract(p.id, p.screen.w, p.screen.h);
          for (let i = 0; i < (p.id === 'bitbybit' ? 230 : 60); i++) {
            p.loop.step();
          }
        }
      }
    }
    const sp = M.scores.prop && M.props.find(p => p.id === M.scores.prop);
    M.scores.lv = sp ? Math.max(-1, Math.min(0, LM.at(sp.x + sp.w / 2, sp.base - 2))) : LM.at(M.scores.x + 18, M.scores.y + 12);
    M.catLv = Math.max(-1, Math.min(0, LM.at(M.cat.x + 10, M.cat.base - 2)));
    M.catLit = {};
    for (const [k, f] of Object.entries(catArt)) {
      M.catLit[k] = shift(f, M.catLv);
    }
    // interactive things
    const I = [];
    for (const id of ENTRY_IDS()) {
      const m = M.machines[id];
      if (m) {
        I.push({ id, kind: 'machine', game: id, ref: m, x: m.x, y: m.y, w: m.w, h: m.h, base: m.base, spr: m.frames[0], use: m.use });
      }
    }
    for (const p of M.props) {
      if (p.kind === 'action') {
        I.push({ id: p.action, kind: 'action', action: p.action, ref: p, x: p.x, y: p.y, w: p.w, h: p.h, base: p.base, spr: p.frames[0], use: p.use });
      }
    }
    for (const a of M.actions) {
      I.push({ id: a.action, kind: 'action', action: a.action, wall: true, x: a.x, y: a.y, w: a.spr.width, h: a.spr.height, base: M.floorY - 1, spr: a.spr, use: a.use });
    }
    I.push({ id: 'cat', kind: 'cat', x: M.cat.x, y: M.cat.y, w: catArt.sleepA.width, h: catArt.sleepA.height, base: M.cat.base, spr: catArt.sleepA, use: { x: M.cat.x + 11, y: M.cat.base + 12, face: 'up' } });
    for (const o of I) {
      o.ring = outline(o.spr, 'cr0');
      const d = o.spr.getContext('2d').getImageData(0, 0, o.w, o.h).data;
      o.mask = new Uint8Array(o.w * o.h);
      for (let i = 0; i < o.w * o.h; i++) {
        o.mask[i] = d[i * 4 + 3] ? 1 : 0;
      }
    }
    const order = [...ENTRY_IDS(), 'music', 'records', 'invite', 'cat'];
    I.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    M.I = I;
    // walking: a 4 px grid over the floor, blocked by footprints
    const feet = M.props.map(p => p.foot).filter(Boolean);
    M.free = (x, y) => {
      if (x - 5 < M.left + 7 || x + 5 > M.right - 1 || y - 3 < M.floorY + 6 || y + 1 > M.frontY - 1) {
        return false;
      }
      return !feet.some(f => x + 5 > f.x && x - 5 < f.x + f.w && y + 1 > f.y && y - 3 < f.y + f.h);
    };
    M.gw = Math.ceil(M.W / 4); M.gh = Math.ceil(M.H / 4);
    M.walk = new Uint8Array(M.gw * M.gh);
    for (let j = 0; j < M.gh; j++) {
      for (let i = 0; i < M.gw; i++) {
        M.walk[j * M.gw + i] = M.free(i * 4 + 2, j * 4 + 2) ? 1 : 0;
      }
    }
    // approach spots: free floor next to each thing, clear of every other
    // prop, and beside (never on) the cat
    const rects = M.props.map(p => ({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h }));
    const ov = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    for (const o of I) {
      const homes = o.kind === 'cat' ? [{ x: o.x - 10, y: o.base }, { x: o.x + o.w + 10, y: o.base }] : [o.use];
      let pick = null, cost = Infinity;
      for (const home of homes) {
        for (let dy = -6; dy <= 18; dy += 2) {
          for (let dx = -24; dx <= 24; dx += 2) {
            const x = home.x + dx, y = home.y + dy;
            if (!M.free(x, y)) {
              continue;
            }
            const pr = { x: x - 8, y: y - 24, w: 16, h: 25 };
            let c = Math.hypot(dx, dy) * 0.6;
            for (const r of rects) {
              if (!(o.ref && r.id === o.ref.id)) {
                c += ov(pr, r) * 3;
              }
            }
            if (o.kind === 'cat') {
              c += ov(pr, { x: o.x, y: o.y, w: o.w, h: o.h }) * 8;
            }
            if (c < cost) {
              cost = c; pick = { x, y };
            }
          }
        }
      }
      if (pick) {
        let face = o.use.face;
        if (o.kind === 'cat') {
          const fx0 = o.x + o.w / 2 - pick.x, fy0 = o.base - 6 - pick.y;
          face = Math.abs(fx0) > Math.abs(fy0) ? (fx0 < 0 ? 'left' : 'right') : (fy0 < 0 ? 'up' : 'down');
        }
        o.use = { x: pick.x, y: pick.y, face };
        if (o.kind === 'machine') {
          o.ref.use = o.use;
        }
      }
    }
    // shared spots for presence; a second seat at the chess table
    M.spots = { door: { x: M.start.x, y: M.start.y } };
    for (const o of I) {
      M.spots[o.kind === 'action' ? (o.id === 'music' ? 'jukebox' : o.id) : o.id] = o.use;
    }
    const sofa = M.props.find(p => p.id === 'sofa'), cr = M.props.find(p => p.id === 'cushionR');
    M.spots.lounge = sofa ? { x: sofa.x + sofa.w / 2, y: sofa.y - 2 } : M.spots.door;
    M.seat2 = cr ? { x: cr.x + 8, y: cr.base - 2, face: 'left' } : null;
    // dust motes inside the lit areas
    const r = rng(17);
    M.motes = [];
    const zones = [...M.lightsAt.lamps, ...M.lightsAt.ambient.slice(0, 1)];
    for (let i = 0; i < 18; i++) {
      const z = zones[i % zones.length];
      M.motes.push({ z, x: z.x + (r() - 0.5) * z.rx, y: z.y - 10 - r() * 40, ph: Math.floor(r() * 8), k: i % 3 ? 'cr1' : 'go4' });
    }
    // rain drops per pane
    M.drops = rain ? M.panes.map(p => Array.from({ length: Math.max(2, Math.round(p.w * p.h / 45)) }, () => ({ x: Math.floor(r() * p.w), y: Math.floor(r() * p.h), len: 2 + Math.floor(r() * 2) }))) : [];
    M.stars = tod === 'night' ? M.panes.slice(0, -1).map(p => ({ x: p.x + 2 + Math.floor(r() * (p.w - 4)), y: p.y + 1 + Math.floor(r() * 6), ph: Math.floor(r() * 9) })) : [];
    cache[kind] = M;
    return M;
  }

  // *-*-*-*-*-*-*-*-*-*-*-* state *-*-*-*-*-*-*-*-*-*-*-*
  let M = null, view = { w: 1, h: 1, S: 1, dpr: 1, k: 1, ox: 0, oy: 0 }, cam = { x: 0, y: 0, z: 1, cx: 0, cy: 0, free: false };
  let hover = null, focus = null, target = null, busy = false, paused = false, gone = false, gestured = false;
  let raf = 0, last = 0, clock = 0, fx = null, hold = null, best = [];
  const pendantArt = A.pendant(), basketArt = [A.basket(0), A.basket(1)];
  // the two best scores on this device, for the chalkboard
  function readScores() {
    try {
      const rows = JSON.parse(localStorage.getItem('dewcade-results-v1') || '[]');
      best = Array.isArray(rows) ? rows.filter(r => r && games.some(g => g.id === r.game) && Number.isFinite(r.score) && r.score > 0)
        .sort((a, b) => b.score - a.score).slice(0, 2) : [];
    } catch {
      best = [];
    }
  }
  readScores();
  const held = new Set();
  const P = { x: 0, y: 0, dir: 'down', step: 0, moving: false, path: null, done: null, blinkAt: 2, still: 0 };
  const cat = { state: 'sleepA', until: 0, next: 6, after: null, hearts: [] };
  const neonState = { next: 5, until: 0, k: 0 };

  function place(kind) {
    M = build(kind);
    wcv.width = M.W; wcv.height = M.H + PAD;
    wctx = wcv.getContext('2d');
    wctx.imageSmoothingEnabled = false;
    wctx.setTransform(1, 0, 0, 1, 0, PAD);
    P.x = M.start.x; P.y = M.start.y; P.dir = M.start.dir; P.path = null;
    if (P.done) {
      P.done(false); P.done = null;
    }
    hover = focus = target = null;
    buildLayer();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* size and camera *-*-*-*-*-*-*-*-*-*-*-*
  function resize() {
    const r = host.getBoundingClientRect();
    const cw = Math.max(1, r.width), ch = Math.max(1, r.height), dpr = window.devicePixelRatio || 1;
    const kind = cw / ch < 0.8 ? 'tall' : 'wide';
    if (!M || M.kind !== kind) {
      place(kind);
    }
    const dw = Math.round(cw * dpr), dh = Math.round(ch * dpr);
    // largest whole scale that still shows the core; if that leaves bleed
    // outside the map, step one closer when most of the core stays in view
    // the shell's HUD covers the top band; the room's core must fit below it
    const hudH = typeof safeTop === 'function' ? safeTop() : typeof safeTop === 'number' ? safeTop : (Math.min(cw, ch) < 500 ? 60 : 64);
    const dhs = Math.max(dh * 0.5, dh - hudH * dpr);
    let S = Math.max(1, Math.floor(Math.min(dw / M.core.w, dhs / M.core.h)));
    if (Math.ceil(dw / S) > M.W && Math.ceil(dw / (S + 1)) >= M.core.w * 0.9 && Math.ceil(dhs / (S + 1)) >= M.core.h * 0.75) {
      S += 1;
    }
    const vw = Math.ceil(dw / S), vh = Math.ceil(dh / S);
    view = { w: vw, h: vh, S, dpr, k: S / dpr, ox: -Math.floor((vw * S - dw) / 2) / dpr, oy: -Math.floor((vh * S - dh) / 2) / dpr };
    view.safe = Math.ceil(hudH / view.k);
    // the HUD's wooden signs hang in the top corners: nothing hangs there
    const phone = Math.min(cw, ch) < 500;
    const zone = hud || (phone ? { left: 120, right: 180 } : { left: 0, right: 580 });
    view.calmL = Math.ceil((zone.left || 0) / view.k);
    view.calmR = Math.ceil(Math.min(cw * 0.6, zone.right || 0) / view.k);
    cv.width = vw; cv.height = vh;
    cv.style.width = (vw * S / dpr) + 'px'; cv.style.height = (vh * S / dpr) + 'px';
    cv.style.left = view.ox + 'px'; cv.style.top = view.oy + 'px';
    ctx.imageSmoothingEnabled = false;
    anchor();
    positionLayer();
    draw();
  }
  function anchor() {
    let x, y;
    if (view.w >= M.W) {
      x = -Math.floor((view.w - M.W) / 2);
    } else {
      x = Math.max(0, Math.min(M.W - view.w, Math.round(M.focusX - view.w / 2)));
    }
    // the band under the HUD shows ceiling; the wall's top trim sits just below it
    y = Math.min(M.capY - view.safe - 3, M.H - view.h);
    // the camera may travel from here down to the map's bottom edge
    cam.x0 = view.w >= M.W ? x : 0; cam.x1 = view.w >= M.W ? x : M.W - view.w;
    cam.y0 = y; cam.y1 = Math.max(y, M.H - view.h);
    cam.fx = x; cam.fy = y; cam.x = x; cam.y = y;
    follow(1, true);
  }
  // keep the visitor on screen: pan smoothly when they near an edge, clamped
  // to the map, staying clear of the HUD band on top and the caption below
  function follow(dt, snap) {
    if (!M || fx || hold || cam.x0 === undefined) {
      return;
    }
    const side = 28, top = view.safe + 30, bottom = Math.ceil(56 / view.k) + 4;
    let tx = cam.fx, ty = cam.fy;
    if (P.x - 10 < tx + side) {
      tx = P.x - 10 - side;
    }
    if (P.x + 10 > tx + view.w - side) {
      tx = P.x + 10 - view.w + side;
    }
    if (P.y - 26 < ty + top) {
      ty = P.y - 26 - top;
    }
    if (P.y + 4 > ty + view.h - bottom) {
      ty = P.y + 4 - view.h + bottom;
    }
    tx = Math.max(cam.x0, Math.min(cam.x1, tx)); ty = Math.max(cam.y0, Math.min(cam.y1, ty));
    const k = snap || still ? 1 : Math.min(1, dt * 5);
    cam.fx += (tx - cam.fx) * k; cam.fy += (ty - cam.fy) * k;
    if (Math.abs(tx - cam.fx) < 0.3) {
      cam.fx = tx;
    }
    if (Math.abs(ty - cam.fy) < 0.3) {
      cam.fy = ty;
    }
    const nx = Math.round(cam.fx), ny = Math.round(cam.fy);
    if (nx !== cam.x || ny !== cam.y) {
      cam.x = nx; cam.y = ny;
      positionLayer();
    }
  }
  const toWorld = (clientX, clientY) => {
    const r = host.getBoundingClientRect();
    return { x: (clientX - r.left - view.ox) / view.k + cam.x, y: (clientY - r.top - view.oy) / view.k + cam.y };
  };

  // *-*-*-*-*-*-*-*-*-*-*-* accessible layer *-*-*-*-*-*-*-*-*-*-*-*
  let els = [];
  function buildLayer() {
    layer.replaceChildren();
    els = [];
    for (const o of M.I) {
      let el;
      if (o.kind === 'machine') {
        el = document.createElement('a');
        el.href = `/play/${o.game}/`;
      } else {
        el = document.createElement('button');
        el.type = 'button';
      }
      el.className = 'dw-hit';
      el.dataset.world = o.id;
      const desc = document.createElement('span');
      desc.className = 'dw-sr'; desc.id = 'dw-d-' + o.id;
      el.setAttribute('aria-describedby', desc.id);
      el.addEventListener('focus', () => {
        focus = o;
        if (!busy && !P.path) {
          face(o);
        }
      }, on);
      el.addEventListener('blur', () => {
        if (focus === o) {
          focus = null;
        }
      }, on);
      el.addEventListener('click', e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button > 0) {
          return;
        }
        if (busy || egg.open) {
          e.preventDefault();
          if (egg.open) {
            closeEgg();
          }
          return;
        }
        try {
          activate(o);
          e.preventDefault();
          e.stopPropagation();
        } catch (err) {
          console.error(err);
        }
      }, on);
      layer.append(el, desc);
      els.push({ o, el, desc });
    }
    // the photo strip: a focusable button with no visible chrome
    const eggBtn = document.createElement('button');
    eggBtn.type = 'button'; eggBtn.className = 'dw-hit dw-egg';
    eggBtn.addEventListener('focus', () => {
      egg.focused = true; kick();
    }, on);
    eggBtn.addEventListener('blur', () => {
      egg.focused = false;
    }, on);
    eggBtn.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      if (egg.open) {
        closeEgg();
      } else {
        gesture(); openEgg();
      }
    }, on);
    layer.append(eggBtn);
    egg.btn = eggBtn;
    for (const pr of peers.values()) {
      if (pr.el) {
        pr.elKey = null; layer.append(pr.el);
      }
    }
    words();
  }
  function words() {
    const T = WORDS[lang] || WORDS.en;
    layer.setAttribute('aria-label', T.room);
    if (egg.btn) {
      egg.btn.setAttribute('aria-label', lang === 'tr' ? 'bir fotoğraf şeridi' : 'a photo strip');
    }
    for (const pr of peers.values()) {
      peerWords(pr);
    }
    for (const { o, el, desc } of els) {
      if (o.kind === 'machine') {
        const [, hook, aria] = entryInfo(o.game, lang);
        el.setAttribute('aria-label', aria);
        desc.textContent = hook;
      } else {
        const w = T[o.id];
        el.setAttribute('aria-label', w[2]);
        desc.textContent = w[0];
      }
    }
  }
  function positionLayer() {
    for (const { o, el } of els) {
      let x = view.ox + (o.x - cam.x) * view.k, y = view.oy + (o.y - cam.y) * view.k, w = o.w * view.k, h = o.h * view.k;
      if (w < 44) {
        x -= (44 - w) / 2; w = 44;
      }
      if (h < 44) {
        y -= (44 - h) / 2; h = 44;
      }
      el.style.left = x.toFixed(1) + 'px'; el.style.top = y.toFixed(1) + 'px';
      el.style.width = w.toFixed(1) + 'px'; el.style.height = h.toFixed(1) + 'px';
    }
    // the egg button covers only the print's visible top half
    const r = eggRect();
    if (egg.btn && r) {
      egg.btn.style.left = (view.ox + (r.x - cam.x) * view.k).toFixed(1) + 'px';
      egg.btn.style.top = (view.oy + (r.y - cam.y) * view.k).toFixed(1) + 'px';
      egg.btn.style.width = (M.egg.occ === 'vending' ? 32 : 12) * view.k + 'px';
      egg.btn.style.height = (M.egg.occ === 'vending' ? 12 : 24) * view.k + 'px';
    }
  }
  function label(o) {
    const T = WORDS[lang] || WORDS.en;
    if (o.kind === 'machine') {
      const [name, hook] = entryInfo(o.game, lang);
      return [name, hook];
    }
    if (o.kind === 'peer') {
      return [o.name, !o.couple ? T.love.ask : o.far ? T.love.heart : T.love.kiss];
    }
    if (o.kind === 'cat' && (cat.state === 'sit' || cat.state === 'stretch')) {
      return [T.cat[0], T.meow];
    }
    return [T[o.id][0], T[o.id][1]];
  }

  // *-*-*-*-*-*-*-*-*-*-*-* walking *-*-*-*-*-*-*-*-*-*-*-*
  function nearestCell(x, y) {
    const gi = Math.max(0, Math.min(M.gw - 1, Math.floor(x / 4))), gj = Math.max(0, Math.min(M.gh - 1, Math.floor(y / 4)));
    if (M.walk[gj * M.gw + gi]) {
      return [gi, gj];
    }
    for (let rad = 1; rad < 40; rad++) {
      let best = null, bd = 1e9;
      for (let j = gj - rad; j <= gj + rad; j++) {
        for (let i = gi - rad; i <= gi + rad; i++) {
          if (i < 0 || j < 0 || i >= M.gw || j >= M.gh || !M.walk[j * M.gw + i]) {
            continue;
          }
          const d = (i - gi) ** 2 + (j - gj) ** 2;
          if (d < bd) {
            bd = d; best = [i, j];
          }
        }
      }
      if (best) {
        return best;
      }
    }
    return null;
  }
  function findPath(tx, ty) {
    const s = nearestCell(P.x, P.y), t = nearestCell(tx, ty);
    if (!s || !t) {
      return null;
    }
    const N = M.gw * M.gh, prev = new Int32Array(N).fill(-1), q = new Int32Array(N);
    const si = s[1] * M.gw + s[0], ti = t[1] * M.gw + t[0];
    let h = 0, e = 0;
    q[e++] = si; prev[si] = si;
    const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (h < e) {
      const c = q[h++];
      if (c === ti) {
        break;
      }
      const ci = c % M.gw, cj = (c / M.gw) | 0;
      for (const [dx, dy] of D) {
        const ni = ci + dx, nj = cj + dy;
        if (ni < 0 || nj < 0 || ni >= M.gw || nj >= M.gh) {
          continue;
        }
        const n = nj * M.gw + ni;
        if (prev[n] !== -1 || !M.walk[n]) {
          continue;
        }
        if (dx && dy && (!M.walk[cj * M.gw + ni] || !M.walk[nj * M.gw + ci])) {
          continue;
        }
        prev[n] = c; q[e++] = n;
      }
    }
    if (prev[ti] === -1) {
      return null;
    }
    const cells = [];
    for (let c = ti; c !== si; c = prev[c]) {
      cells.push(c);
    }
    cells.reverse();
    const pts = cells.map(c => ({ x: (c % M.gw) * 4 + 2, y: ((c / M.gw) | 0) * 4 + 2 }));
    if (pts.length) {
      pts[pts.length - 1] = M.free(tx, ty) ? { x: tx, y: ty } : pts[pts.length - 1];
    }
    // string-pull: skip points that are in straight view
    const clear = (a, b) => {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2);
      for (let i = 1; i < n; i++) {
        if (!M.free(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) {
          return false;
        }
      }
      return true;
    };
    const out = [];
    let from = { x: P.x, y: P.y }, i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !clear(from, pts[j])) {
        j--;
      }
      out.push(pts[j]); from = pts[j]; i = j + 1;
    }
    return out;
  }
  function standUp() {
    if (P.sit) {
      P.x = P.sit.from.x; P.y = P.sit.from.y; P.sit = null;
    }
  }
  function sitAt(seat, from) {
    P.sit = { ...seat, from: { x: from.x, y: from.y } };
    P.x = seat.x; P.y = seat.y; P.dir = seat.face;
  }
  function walkTo(x, y, face) {
    if (P.done) {
      P.done(false); P.done = null;
    }
    standUp();
    const path = findPath(x, y);
    return new Promise(res => {
      if (!path) {
        res(false); return;
      }
      const len = path.reduce((a, p, i) => a + Math.hypot(p.x - (i ? path[i - 1].x : P.x), p.y - (i ? path[i - 1].y : P.y)), 0);
      P.speed = Math.max(90, len / 1.6);
      P.path = path; P.face = face; P.done = res;
    });
  }
  function face(o) {
    const dx = o.x + o.w / 2 - P.x, dy = o.base - 6 - P.y;
    P.dir = Math.abs(dx) > Math.abs(dy) * 1.5 ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  }
  function stepPlayer(dt) {
    let vx = 0, vy = 0;
    if (held.size && !busy) {
      if (P.done) {
        P.done(false); P.done = null; P.path = null; target = null;
      }
      standUp();
      vx = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      vy = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
      const n = Math.hypot(vx, vy) || 1, sp = 70 * dt;
      vx = vx / n * sp; vy = vy / n * sp;
      if (vx || vy) {
        P.dir = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : (vy < 0 ? 'up' : 'down');
      }
      if (M.free(P.x + vx, P.y)) {
        P.x += vx;
      }
      if (M.free(P.x, P.y + vy)) {
        P.y += vy;
      }
    } else if (P.path) {
      let budget = P.speed * dt;
      while (budget > 0 && P.path.length) {
        const t = P.path[0], dx = t.x - P.x, dy = t.y - P.y, d = Math.hypot(dx, dy);
        if (d < 0.01) {
          P.path.shift(); continue;
        }
        P.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
        const m = Math.min(budget, d);
        P.x += dx / d * m; P.y += dy / d * m; budget -= m; vx = dx; vy = dy;
        if (m >= d) {
          P.path.shift();
        }
      }
      if (!P.path.length) {
        P.path = null;
        if (P.face) {
          P.dir = P.face;
        }
        const done = P.done; P.done = null;
        if (done) {
          done(true);
        }
      }
    }
    const moving = !!(vx || vy);
    if (moving) {
      const before = Math.floor(P.step);
      P.step = (P.step + dt * 8) % 4;
      if (Math.floor(P.step) !== before && Math.floor(P.step) % 2 === 1) {
        sfx.step();
      }
    } else {
      P.step = 0;
    }
    P.moving = moving;
  }

  // *-*-*-*-*-*-*-*-*-*-*-* actions *-*-*-*-*-*-*-*-*-*-*-*
  async function activate(o) {
    if (busy) {
      return;
    }
    gesture();
    if (o.kind === 'machine') {
      target = o;
      sfx.click();
      const arrived = await walkTo(o.use.x, o.use.y, o.use.face);
      if (!arrived || busy || target !== o) {
        return;
      }
      if (o.ref.sit) {
        sitAt(o.ref.sit, P);
      }
      sfx.coin();
      await wait(still ? 0 : 220);
      await enter(o.game);
      target = null;
      onEnter(o.game);
      return;
    }
    if (o.kind === 'cat') {
      pet();
      walkTo(o.use.x, o.use.y, o.use.face);
      return;
    }
    sfx.click();
    onAction(o.action);
    target = o;
    walkTo(o.use.x, o.use.y, o.use.face).then(() => {
      if (target === o) {
        target = null;
      }
    });
  }
  function pet() {
    sfx.meow();
    if (still) {
      cat.state = 'sit'; cat.until = clock + 3; cat.after = null;
    } else {
      cat.state = 'stretch'; cat.until = clock + 0.7; cat.after = 'sit';
    }
    cat.next = clock + 10;
    cat.hearts.push({ x: M.cat.x + 6, y: M.cat.y - 2, t: 0 });
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // *-*-*-*-*-*-*-*-*-*-*-* transitions *-*-*-*-*-*-*-*-*-*-*-*
  function screenOf(id) {
    const m = M.machines[id];
    return { x: m.x + m.screen.x + m.screen.w / 2, y: m.y + m.screen.y + m.screen.h / 2, w: m.screen.w, h: m.screen.h, bg: m.def.bg };
  }
  function zooms(s, cover) {
    if (cover) {
      const zc = Math.ceil(Math.max(view.w / s.w, view.h / s.h));
      return [1, 2, 3, 4, 6, 8, 12, 16].filter(z => z < zc).concat([zc]).slice(-9);
    }
    const zf = Math.max(4, Math.min(16, Math.floor(Math.min(view.w / s.w, view.h / s.h))));
    const seq = [1, 2, 3, 4, 6, 8, 12, 16].filter(z => z <= zf).slice(0, 7);
    return seq;
  }
  let pending = null;
  function run(frames, ms) {
    pending = new Promise(res => {
      fx = { frames, ms, t0: performance.now(), res };
      kick();
    });
    return pending;
  }
  function enter(id) {
    if (fx && pending) {
      return pending;
    }
    if (!M || !M.machines[id]) {
      return Promise.resolve();
    }
    busy = true; host.classList.add('dw-busy');
    stopRoomTone();
    const m = M.machines[id], cover = !!m.def.fish;
    if (m.sit) {
      if (!P.sit) {
        sitAt(m.sit, m.use);
      }
    } else {
      standUp();
      if (Math.hypot(P.x - m.use.x, P.y - m.use.y) > 6) {
        P.x = m.use.x; P.y = m.use.y; P.path = null;
      }
      P.dir = 'up';
    }
    if (still) {
      const s0 = screenOf(id), zl = zooms(s0, cover).pop();
      hold = cover ? { z: zl, cx: s0.x, cy: s0.y } : { z: zl, cx: s0.x, cy: s0.y, crt: 2, bg: s0.bg, scr: { x: s0.x - s0.w / 2, y: s0.y - s0.h / 2, w: s0.w, h: s0.h } };
      busy = false; host.classList.remove('dw-busy');
      paused = true; stop(); draw();
      return Promise.resolve();
    }
    const s = screenOf(id), seq = zooms(s, cover);
    const c0 = { x: cam.x + view.w / 2, y: cam.y + view.h / 2 };
    // zoom about the screen: it stays put on screen, then settles to centre
    const frames = seq.map((z, i) => {
      const t = seq.length > 1 ? i / (seq.length - 1) : 1;
      return { z, cx: s.x + (c0.x - s.x) * (1 - t) / z, cy: s.y + (c0.y - s.y) * (1 - t) / z };
    });
    const zl = seq[seq.length - 1], scr = { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h };
    if (cover) {
      frames.push({ z: zl, cx: s.x, cy: s.y, keep: true });
    } else {
      frames.push({ z: zl, cx: s.x, cy: s.y, crt: 0, bg: s.bg, scr }, { z: zl, cx: s.x, cy: s.y, crt: 1, bg: s.bg, scr }, { z: zl, cx: s.x, cy: s.y, crt: 2, bg: s.bg, scr });
    }
    sfx.start();
    hold = null;
    return run(frames, cover ? 62 : 70).then(() => {
      // keep the lit screen on the canvas until the shell resumes or returns
      hold = frames[frames.length - 1];
      busy = false; host.classList.remove('dw-busy');
      paused = true; stop(); draw();
    });
  }
  function returnFrom(id) {
    if (fx && pending) {
      return pending;
    }
    hold = null;
    readScores();
    paused = false;
    if (!M || !M.machines[id]) {
      resume(); return Promise.resolve();
    }
    const m = M.machines[id];
    P.sit = null; P.path = null; target = null;
    if (m.sit) {
      sitAt(m.sit, m.use);
    } else {
      P.x = m.use.x; P.y = m.use.y; P.dir = 'up';
    }
    anchor();
    moved(true);
    if (still) {
      fx = null; start(); toneIfAllowed();
      return Promise.resolve();
    }
    busy = true; host.classList.add('dw-busy');
    const s = screenOf(id), seq = zooms(s, !!m.def.fish).reverse();
    const c1 = { x: cam.x + view.w / 2, y: cam.y + view.h / 2 };
    const frames = seq.map((z, i) => {
      const t = seq.length > 1 ? i / (seq.length - 1) : 1;
      return { z, cx: s.x + (c1.x - s.x) * t / z, cy: s.y + (c1.y - s.y) * t / z };
    });
    frames.push({ z: 1, cx: c1.x, cy: c1.y });
    start();
    return run(frames, 80).then(() => {
      busy = false; host.classList.remove('dw-busy');
      toneIfAllowed();
    });
  }

  // *-*-*-*-*-*-*-*-*-*-*-* living props *-*-*-*-*-*-*-*-*-*-*-*
  // photobooth: curtain sway, blinking bulbs, a flash and a strip sliding out
  const booth = { frame: 0, seq: null, seqT: 0, nextSway: 4, nextFlash: 8, flashUntil: 0, stripT: -10 };
  // chess: a few pieces in a quiet middle game; one nudges now and then
  const chess = { next: 3, pieces: [[1, 6, 1], [3, 6, 1], [4, 7, 1], [6, 5, 1], [2, 7, 1], [1, 1, 0], [4, 0, 0], [5, 2, 0], [3, 1, 0], [6, 1, 0]], moved: -1 };
  // hamsi: wanders the bowl, turns, darts when hovered; bubbles rise
  const fish = { x: 9, y: 11, tx: 14, ty: 12, dir: 1, speed: 5, next: 2, dartReady: 0, bubbles: [], spawn: 0 };
  function lifeStep(dt) {
    if (still || !M) {
      return;
    }
    if (clock > booth.nextSway && !booth.seq) {
      booth.seq = [1, 2, 1, 0]; booth.seqT = clock; booth.nextSway = clock + 5 + Math.random() * 7;
    }
    if (booth.seq) {
      const i = Math.floor((clock - booth.seqT) / 0.22);
      if (i >= booth.seq.length) {
        booth.seq = null; booth.frame = 0;
      } else {
        booth.frame = booth.seq[i];
      }
    }
    if (clock > booth.nextFlash) {
      booth.flashUntil = clock + 0.16; booth.stripT = clock + 0.35; booth.nextFlash = clock + 11 + Math.random() * 8;
    }
    if (clock > chess.next) {
      chess.next = clock + 4 + Math.random() * 4;
      const k = Math.floor(Math.random() * chess.pieces.length), pc = chess.pieces[k];
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([a, b]) => [pc[0] + a, pc[1] + b])
        .filter(([i, j]) => i >= 0 && j >= 0 && i < 8 && j < 8 && !chess.pieces.some(q => q[0] === i && q[1] === j));
      if (opts.length) {
        const [i, j] = opts[Math.floor(Math.random() * opts.length)];
        pc[0] = i; pc[1] = j; chess.moved = k;
      }
    }
    const fm = M.machines.hamsi;
    if (fm) {
      const b = fm.def.fish, hov = (hover || focus || target) && (hover || focus || target).game === 'hamsi';
      if (hov && clock > fish.dartReady) {
        fish.tx = fish.x < (b.x0 + b.x1) / 2 ? b.x1 : b.x0; fish.ty = b.y0 + Math.random() * (b.y1 - b.y0);
        fish.speed = 30; fish.dartReady = clock + 1.6;
      } else if (clock > fish.next || Math.hypot(fish.tx - fish.x, fish.ty - fish.y) < 0.5) {
        fish.tx = b.x0 + Math.random() * (b.x1 - b.x0); fish.ty = b.y0 + Math.random() * (b.y1 - b.y0);
        fish.speed = 3 + Math.random() * 4; fish.next = clock + 2 + Math.random() * 3;
      }
      const dx = fish.tx - fish.x, dy = fish.ty - fish.y, d = Math.hypot(dx, dy);
      if (d > 0.01) {
        const m = Math.min(d, fish.speed * dt);
        fish.x += dx / d * m; fish.y += dy / d * m;
        if (Math.abs(dx) > 0.6) {
          fish.dir = dx > 0 ? 1 : -1;
        }
      }
      if (fish.speed > 10 && d < 1) {
        fish.speed = 5;
      }
      fish.spawn -= dt;
      if (fish.spawn <= 0) {
        fish.spawn = 0.5 + Math.random() * 0.8;
        const fromFish = Math.random() < 0.5;
        fish.bubbles.push({ x: fromFish ? Math.round(fish.x + fish.dir * 3) : 5 + Math.floor(Math.random() * 13), y: fromFish ? fish.y - 1 : 17 });
      }
      for (const bb of fish.bubbles) {
        bb.y -= dt * 7;
      }
      fish.bubbles = fish.bubbles.filter(bb => bb.y > b.surf + 0.5);
    }
  }
  function drawBooth(W, p, bob) {
    const d = p.def, x = p.x, y = p.y + bob;
    if (!still && clock < booth.flashUntil) {
      R(W, x + 5, y + 19, 25, 38, 'cr0'); R(W, x + 8, y + 22, 19, 32, 'wh');
    }
    W.drawImage(d.curtains[still ? 0 : booth.frame], x, y);
    d.bulbs.forEach(([bx, by], i) => {
      R(W, x + bx, y + by, 1, 1, still || (i + Math.floor(clock * 3)) % 3 ? 'go4' : 'go1');
    });
    const st = d.strip, grow = still ? 1 : clock < booth.stripT ? 0 : Math.min(1, (clock - booth.stripT) / 1.2);
    const L = Math.round(3 + (st.max - 3) * grow);
    R(W, x + st.x, y + st.y, st.w, L, 'cr0'); R(W, x + st.x + st.w - 1, y + st.y, 1, L, 'cr2');
    ['pu1', 'te2', 'ro2', 'lf2'].forEach((k, f) => {
      const fy = st.y + 1 + f * 4;
      if (fy + 3 <= st.y + L) {
        R(W, x + st.x + 1, y + fy, 3, 3, k); R(W, x + st.x + 2, y + fy + 1, 1, 1, 'wd5');
      }
    });
  }
  function drawChess(W, p) {
    const bx = p.x + p.def.chess.x, by = p.y + p.def.chess.y;
    chess.pieces.forEach(([i, j, white], k) => {
      R(W, bx + i, by + j, 1, 1, white ? 'cr0' : 'ink1');
      R(W, bx + i, by + j - 1, 1, 1, white ? 'wh' : k === chess.moved ? 'ro1' : 'ink2');
    });
  }
  const FISH = ['.nnnn.', 'tmmmeh', '.wwww.'];
  const FISHK = { n: 'nt3', m: 'mt4', w: 'cr0', t: 'nt4', e: 'ink0', h: 'mt5' };
  function drawFish(W, p, bob) {
    const fx0 = Math.round(p.x + fish.x) - 3, fy0 = Math.round(p.y + bob + fish.y) - 1;
    FISH.forEach((row, j) => {
      for (let i = 0; i < 6; i++) {
        const k = FISHK[row[fish.dir > 0 ? i : 5 - i]];
        if (k) {
          R(W, fx0 + i, fy0 + j, 1, 1, k);
        }
      }
    });
    for (const bb of fish.bubbles) {
      R(W, p.x + bb.x, Math.round(p.y + bob + bb.y), 1, 1, bb.y < p.def.fish.surf + 3 ? 'wh' : 'te5');
    }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* a photo strip *-*-*-*-*-*-*-*-*-*-*-*
  // A tiny print pinned beside the photobooth, half tucked behind the snack
  // machine (phone: behind wiggle). No tag, no outline: only a glint on the
  // tape now and then. Open it to see the large print on a polaroid card.
  // The prints are drawn pixel for pixel, never relit or painted over.
  const egg = { small: null, big: null, open: false, t: 0, glint: 14 };
  function loadEgg() {
    if (egg.small) {
      return;
    }
    const load = (name, key) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        egg[key] = img; kick();
      };
      img.src = new URL('../../assets/world/' + name, import.meta.url).href;
    };
    egg.small = 'loading';
    load('strip-32.png', 'small');
    load('strip-96.png', 'big');
  }
  const eggReady = () => egg.small && egg.small !== 'loading' && egg.small.width;
  function eggRect() {
    return M && M.egg ? { x: M.egg.x, y: M.egg.y, w: 32, h: 24 } : null;
  }
  // is this world point on the visible part of the print (not behind its occluder)?
  function onEgg(x, y) {
    const r = eggRect();
    if (!r || !eggReady() || x < r.x || y < r.y || x >= r.x + r.w || y >= r.y + r.h) {
      return false;
    }
    const occ = M.props.find(p => p.id === M.egg.occ);
    if (occ) {
      if (!occ.mask) {
        const d = occ.frames[0].getContext('2d').getImageData(0, 0, occ.w, occ.h).data;
        occ.mask = new Uint8Array(occ.w * occ.h);
        for (let i = 0; i < occ.w * occ.h; i++) {
          occ.mask[i] = d[i * 4 + 3] ? 1 : 0;
        }
      }
      const i = Math.floor(x - occ.x), j = Math.floor(y - occ.y);
      if (i >= 0 && j >= 0 && i < occ.w && j < occ.h && occ.mask[j * occ.w + i]) {
        return false;
      }
    }
    return true;
  }
  function drawEgg(W) {
    const r = eggRect();
    if (!r || !eggReady()) {
      return;
    }
    W.drawImage(egg.small, r.x, r.y);
    // tape sits just above the print, and a little heart doodle on the wall
    R(W, r.x + 2, r.y - 2, 4, 2, 'cr2'); R(W, r.x + 3, r.y - 2, 2, 1, 'cr1');
    R(W, r.x + 26, r.y - 2, 4, 2, 'cr2'); R(W, r.x + 27, r.y - 2, 2, 1, 'cr1');
    const hx = r.x + 12, hy = r.y - 5;
    R(W, hx, hy, 1, 1, 'ro3'); R(W, hx + 2, hy, 1, 1, 'ro3'); R(W, hx, hy + 1, 3, 1, 'ro3'); R(W, hx + 1, hy + 2, 1, 1, 'ro2');
    const glinting = (!still && clock > egg.glint && clock < egg.glint + 0.3) || egg.focused;
    if (glinting) {
      R(W, r.x + 3 + (egg.focused ? 0 : Math.floor((clock - egg.glint) * 10)), r.y - 2, 1, 1, 'wh');
    }
    if (clock > egg.glint + 0.3) {
      egg.glint = clock + 18 + Math.random() * 6;
    }
  }
  function openEgg() {
    if (!eggReady() || egg.open) {
      return;
    }
    egg.open = true; egg.t = clock;
    sfx.chime();
    kick();
  }
  function closeEgg() {
    egg.open = false; kick();
  }
  // the card is drawn in screen space over the room, centred under the HUD band
  function drawCard() {
    if (!egg.open || !egg.big || !egg.big.width) {
      return;
    }
    const s = Math.max(1, Math.floor(Math.min((view.w - 20) / 104, (view.h - view.safe - 24) / 96)));
    const pw = 96 * s, ph = 72 * s, cw = pw + 8 * s, ch = ph + 22 * s;
    const x = Math.floor((view.w - cw) / 2), y = Math.floor(view.safe + (view.h - view.safe - ch) / 2);
    R(ctx, x + 2 * s, y + 2 * s, cw, ch, 'ink0');
    R(ctx, x - 1, y - 1, cw + 2, ch + 2, 'ink1');
    R(ctx, x, y, cw, ch, 'cr0'); R(ctx, x, y + ch - 2 * s, cw, 2 * s, 'cr1');
    ctx.drawImage(egg.big, x + 4 * s, y + 4 * s, pw, ph);
    const t = clock - egg.t, hy = Math.round(y + ph + 10 * s - Math.min(t, 1.6) * 8 * s);
    if (still || t < 1.6) {
      ctx.drawImage(heartArt, x + cw - 14 * s, hy, 5 * s, 5 * s);
    } else {
      ctx.drawImage(heartArt, x + cw - 14 * s, y + ph + 6 * s, 5 * s, 5 * s);
    }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* shared presence *-*-*-*-*-*-*-*-*-*-*-*
  // Other visitors in the same room. Positions travel as {spot, dx, dy, dir,
  // moving, sit} relative to named spots so desktop and phone maps agree.
  const peers = new Map(), bubbles = new Map();
  let moveSent = 0, wasMoving = false, wasSit = false;
  function encodePos() {
    let best = 'door', bd = Infinity;
    for (const k of SPOTS) {
      const sp = M.spots[k];
      if (sp) {
        const d = Math.hypot(P.x - sp.x, P.y - sp.y);
        if (d < bd) {
          bd = d; best = k;
        }
      }
    }
    const sp = M.spots[best], c = v => Math.max(-64, Math.min(64, Math.round(v)));
    return { spot: best, dx: c(P.x - sp.x), dy: c(P.y - sp.y), dir: P.dir, moving: !!P.moving, sit: !!P.sit };
  }
  function moved(force) {
    if (!onMove || !M) {
      return;
    }
    const now = performance.now(), sitting = !!P.sit;
    if (force || (P.moving && now - moveSent >= 125) || (!P.moving && (wasMoving || wasSit !== sitting))) {
      moveSent = now;
      try {
        onMove(encodePos());
      } catch (e) {
        console.error(e);
      }
    }
    wasMoving = !!P.moving; wasSit = sitting;
  }
  function resolvePos(pos) {
    const seatOf = pos.sit && M.machines[pos.spot] && (M.machines[pos.spot].seat2 || (pos.spot === 'chess' && M.seat2));
    if (seatOf) {
      return { x: seatOf.x, y: seatOf.y, dir: seatOf.face, sit: true, base: seatOf.base };
    }
    const sp = M.spots[pos.spot] || M.spots.door;
    let x = sp.x + pos.dx, y = sp.y + pos.dy;
    if (!M.free(x, y)) {
      const c = nearestCell(x, y);
      if (c) {
        x = c[0] * 4 + 2; y = c[1] * 4 + 2;
      }
    }
    return { x, y, dir: pos.dir, sit: false };
  }
  function setPeers(list) {
    const seen = new Set();
    for (const raw of Array.isArray(list) ? list.slice(0, 8) : []) {
      if (!raw || (typeof raw.id !== 'string' && typeof raw.id !== 'number')) {
        continue;
      }
      const id = cleanText(raw.id, 40), pos = cleanPos(raw.pos);
      if (!id || id === 'me' || !pos || !M) {
        continue;
      }
      seen.add(id);
      const at = resolvePos(pos);
      let pr = peers.get(id);
      if (!pr) {
        pr = { x: at.x, y: at.y, step: 0 };
        peers.set(id, pr);
        peerButton(id, pr);
      }
      // a friend standing still during a kiss keeps the place beside us
      const keep = pr.kissAt && kissing && kissing.id === id && !pos.moving && !at.sit ? pr.kissAt : null;
      if (!keep) {
        pr.kissAt = null;
      }
      Object.assign(pr, { name: cleanText(raw.name, 16) || '?', tx: keep ? keep.x : at.x, ty: keep ? keep.y : at.y, dir: at.dir, sit: at.sit, seatBase: at.base, wantMove: pos.moving, look: lookOf(raw.look), av: A.parseAvatar(raw.av) ? raw.av : null, variant: hashId(id) % 2, couple: raw.couple === true });
      peerWords(pr);
    }
    for (const id of [...peers.keys()]) {
      if (!seen.has(id)) {
        peers.get(id).el?.remove();
        peers.delete(id); bubbles.delete(id);
        if (kissing && kissing.id === id) {
          kissing = null;
        }
        if (peerHover === id) {
          peerHover = null;
        }
      }
    }
    kick();
  }
  // a real button over each friend, for keyboards and screen readers
  function peerButton(id, pr) {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'dw-hit dw-peer';
    el.addEventListener('focus', () => {
      peerFocus = id; kick();
    }, on);
    el.addEventListener('blur', () => {
      if (peerFocus === id) {
        peerFocus = null;
      }
    }, on);
    el.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      askPeer(id);
    }, on);
    pr.el = el;
    layer.append(el);
  }
  function peerWords(pr) {
    if (!pr.el) {
      return;
    }
    const T = (WORDS[lang] || WORDS.en).love;
    pr.el.setAttribute('aria-label', pr.couple ? T.kissAria(pr.name) : T.askAria(pr.name));
  }
  function positionPeers() {
    for (const pr of peers.values()) {
      if (!pr.el) {
        continue;
      }
      const w = Math.max(44, 14 * view.k), h = Math.max(44, 24 * view.k);
      const x = view.ox + (pr.x - cam.x) * view.k - w / 2, y = view.oy + (pr.y - 12 - cam.y) * view.k - h / 2;
      const key = `${x.toFixed(0)},${y.toFixed(0)},${w.toFixed(0)}`;
      if (pr.elKey !== key) {
        pr.elKey = key;
        Object.assign(pr.el.style, { left: x.toFixed(1) + 'px', top: y.toFixed(1) + 'px', width: w.toFixed(1) + 'px', height: h.toFixed(1) + 'px' });
      }
    }
  }
  function peersStep(dt) {
    for (const pr of peers.values()) {
      const dx = pr.tx - pr.x, dy = pr.ty - pr.y, d = Math.hypot(dx, dy);
      if (d > 140) {
        pr.x = pr.tx; pr.y = pr.ty;
      } else if (d > 0.3) {
        const m = Math.min(d, Math.max(70, d * 3) * dt);
        pr.x += dx / d * m; pr.y += dy / d * m;
        if (!pr.sit) {
          pr.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
        }
      }
      pr.moving = d > 0.3 || pr.wantMove;
      pr.step = pr.moving && !pr.sit ? (pr.step + dt * 8) % 4 : 0;
    }
    for (const [id, b] of bubbles) {
      if (clock > b.until) {
        bubbles.delete(id);
      }
    }
  }
  function say(id, msg) {
    const key = id === 'me' ? 'me' : cleanText(id, 40), t = cleanText(msg, 90);
    if (!t || (key !== 'me' && !peers.has(key))) {
      return;
    }
    bubbles.set(key, { text: t, until: clock + 4 });
    kick();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* sweethearts *-*-*-*-*-*-*-*-*-*-*-*
  // A click on a friend goes to the shell (onPeer). The shell sends the
  // invite; once both said yes it walks this visitor beside the friend
  // (approach) and both rooms play the same kiss.
  const KISS_GAP = 18, KISS_RANGE = 40;
  let kissing = null, peerHover = null, peerFocus = null;
  const loveHearts = [];
  function peerAt(x, y, slack = 0) {
    let best = null;
    for (const [id, pr] of peers) {
      if (Math.abs(x - pr.x) <= 6 + slack && y >= pr.y - 24 - slack && y <= pr.y + 2 + slack && (!best || pr.y > best.y)) {
        best = { id, y: pr.y };
      }
    }
    return best ? best.id : null;
  }
  function askPeer(id) {
    const pr = peers.get(id);
    if (!onPeer || busy || !pr) {
      return;
    }
    gesture();
    try {
      onPeer(id, !!pr.couple);
    } catch (e) {
      console.error(e);
    }
  }
  function approach(id) {
    const pr = peers.get(id);
    if (!pr || !M || busy) {
      return Promise.resolve(false);
    }
    const bx = Math.round(pr.tx), by = Math.round(pr.ty), near = P.x <= bx ? -1 : 1;
    let at = null;
    for (const side of [near, -near]) {
      for (const dy of [0, 1, -1, 2, -2, 3, -3]) {
        if (!at && M.free(bx + side * KISS_GAP, by + dy)) {
          at = { x: bx + side * KISS_GAP, y: by + dy, dir: side < 0 ? 'right' : 'left' };
        }
      }
    }
    target = null;
    if (!at) {
      // no room beside a seated friend: get as close as the floor allows
      const go = walkTo(bx, by + 6);
      kick();
      return go;
    }
    if (!P.sit && Math.hypot(P.x - at.x, P.y - at.y) < 1) {
      P.dir = at.dir; kick();
      return Promise.resolve(true);
    }
    const go = walkTo(at.x, at.y, at.dir);
    kick();
    return go;
  }
  // close enough to walk over for a kiss; farther away a heart is thrown instead
  function canKiss(id) {
    const pr = peers.get(id);
    return !!pr && Math.hypot(pr.tx - P.x, pr.ty - P.y) <= KISS_RANGE;
  }
  // a heart flies in an arc from one visitor's head to the other's, following
  // them if they move, and bursts into little hearts over the one it reaches
  const flights = [], pops = [];
  const posOf = id => (id === 'me' ? P : peers.get(id) || null);
  function throwHeart(from, to) {
    const a = posOf(from), b = posOf(to);
    if (!a || !b || flights.length > 16) {
      return false;
    }
    if (from === 'me' && !P.path && !held.size && !P.sit) {
      P.dir = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? (b.x < a.x ? 'left' : 'right') : (b.y < a.y ? 'up' : 'down');
    }
    flights.push({ from, to, t: 0, dur: still ? 0 : 0.35 + Math.hypot(b.x - a.x, b.y - a.y) / 260 });
    sfx.pop();
    kick();
    return true;
  }
  function flightsStep(dt) {
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i], b = posOf(f.to);
      f.t += dt;
      if (!b || !posOf(f.from)) {
        flights.splice(i, 1);
      } else if (f.t >= f.dur) {
        flights.splice(i, 1);
        pops.push({ to: f.to, t: 0 });
        for (let n = 0; n < (still ? 1 : 3); n++) {
          loveHearts.push({ x: Math.round(b.x) - 2 + (n - 1) * 4, y: Math.round(b.y) - 30, t: -n * 0.14, ph: n * 2.1 });
        }
        sfx.chime();
      }
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      if ((pops[i].t += dt) > 0.7 || !posOf(pops[i].to)) {
        pops.splice(i, 1);
      }
    }
  }
  function drawFlights(W) {
    for (const f of flights) {
      const a = posOf(f.from), b = posOf(f.to), u = Math.min(1, f.t / (f.dur || 1));
      const d = Math.hypot(b.x - a.x, b.y - a.y), h = Math.min(28, 8 + d * 0.25);
      const x = a.x + (b.x - a.x) * u, y = a.y - 28 + (b.y - a.y) * u - Math.sin(Math.PI * u) * h;
      W.drawImage(heartArt, Math.round(x) - 2, Math.round(y) - 2);
    }
    for (const p of pops) {
      const b = posOf(p.to);
      W.drawImage(bigHeartArt, Math.round(b.x) - 5, Math.round(b.y) - 38 - (still ? 0 : Math.floor(p.t * 6)));
    }
  }
  // two visitors standing on one spot: whoever sees it steps aside, the host to
  // one side (side -1) and the friend to the other (+1), so even if both move
  // they end up apart
  function stepAside(id, side = 1) {
    const pr = peers.get(id);
    if (!pr || !M || busy || P.path || P.sit || held.size || Math.hypot(P.x - pr.tx, P.y - pr.ty) > 12) {
      return false;
    }
    const g = KISS_GAP + 4;
    for (const [dx, dy] of [[side * g, 0], [-side * g, 0], [0, 12], [side * g, 8], [-side * g, 8]]) {
      const x = Math.round(pr.tx + dx), y = Math.round(pr.ty + dy);
      if (M.free(x, y)) {
        walkTo(x, y, dx > 0 ? 'left' : dx < 0 ? 'right' : 'up');
        kick();
        return true;
      }
    }
    return false;
  }
  // both rooms: the two turn to each other, lean in, a heart pops between them
  function kiss(id) {
    const pr = peers.get(id);
    if (!pr || !M) {
      return false;
    }
    // where the friend's spot reads differently on this map, they step beside us
    const dx = pr.tx - P.x, dy = pr.ty - P.y;
    const lined = Math.abs(Math.abs(dx) - KISS_GAP) <= 2 && Math.abs(dy) <= 3;
    if (!lined && !pr.sit && !P.sit && !P.path && !held.size) {
      const side = dx >= 0 ? 1 : -1;
      for (const s of [side, -side]) {
        const x = Math.round(P.x + s * KISS_GAP), y = Math.round(P.y);
        if (M.free(x, y)) {
          pr.tx = x; pr.ty = y; pr.kissAt = { x, y };
          break;
        }
      }
    }
    if (!P.path && !held.size && !P.sit) {
      P.dir = pr.tx >= P.x ? 'right' : 'left';
    }
    kissing = { id, t: 0, smack: false, puff: 0 };
    kick();
    return true;
  }
  // a little burst of hearts over both of them, when the invite is accepted
  function celebrate(id) {
    const pr = peers.get(id);
    for (const v of [P, pr]) {
      if (!v) {
        continue;
      }
      for (let i = 0; i < (still ? 1 : 5); i++) {
        loveHearts.push({ x: Math.round(v.x) - 2 + ((i * 5) % 9) - 4, y: Math.round(v.y) - 28, t: -i * 0.16, ph: i * 1.7 });
      }
    }
    sfx.great();
    kick();
  }
  // *-*-*-*-*-*-*-*-*-*-*-* puppies *-*-*-*-*-*-*-*-*-*-*-*
  // A visitor holding 'puppy' has one trotting beside them: it walks to the
  // side behind its person, faces them when it stops, wags, and answers a pat.
  const pupArt = A.puppyFrames(), dogs = new Map();
  function dogsStep(dt) {
    if (!M) {
      return;
    }
    const owners = [];
    if (itemOf(myAv) === 'puppy') {
      owners.push(['me', P]);
    }
    for (const [id, pr] of peers) {
      if (itemOf(pr.av) === 'puppy') {
        owners.push([id, pr]);
      }
    }
    const keep = new Set(owners.map(o => o[0]));
    for (const k of [...dogs.keys()]) {
      if (!keep.has(k)) {
        dogs.delete(k);
      }
    }
    for (const [k, o] of owners) {
      let d = dogs.get(k);
      const side = o.dir === 'left' ? 1 : o.dir === 'right' ? -1 : (d && d.x > o.x ? 1 : -1);
      let tx = Math.round(o.x + side * 12), ty = Math.round(o.y + 1);
      if (!M.free(tx, ty)) {
        tx = Math.round(o.x - side * 12);
        if (!M.free(tx, ty)) {
          tx = Math.round(o.x); ty = Math.round(o.y + 6);
        }
      }
      if (!d) {
        d = { x: tx, y: ty, dir: side > 0 ? 'left' : 'right', step: 0, moving: false, idle: 0, hearts: [] };
        dogs.set(k, d);
      }
      const dx = tx - d.x, dy = ty - d.y, dist = Math.hypot(dx, dy);
      if (dist > 100) {
        d.x = tx; d.y = ty;
      } else if (dist > 1.5) {
        const m = Math.min(dist, Math.max(50, dist * 4) * dt);
        d.x += dx / dist * m; d.y += dy / dist * m;
        if (Math.abs(dx) > 0.5) {
          d.dir = dx < 0 ? 'left' : 'right';
        }
        d.moving = true; d.idle = 0;
      } else {
        d.moving = false; d.idle += dt;
        d.dir = o.x < d.x ? 'left' : 'right';
      }
      d.step = d.moving ? (d.step + dt * 10) % 4 : 0;
      d.hearts = d.hearts.filter(h => (h.t += dt) < 1.2);
    }
  }
  function drawDog(W, d) {
    const fr = pupArt[d.dir];
    const img = d.moving && !still ? fr[2 + (Math.floor(d.step) % 2)] : fr[!still && (d.idle < 2.5 || d.hearts.length) && Math.floor(clock * 6) % 2 ? 1 : 0];
    shadowAt(W, d.x, d.y, 5, 1);
    W.drawImage(img, Math.round(d.x) - 7, Math.round(d.y) - 10);
    for (const h of d.hearts) {
      W.drawImage(heartArt, Math.round(d.x + (d.dir === 'left' ? -5 : 3) + Math.sin(h.t * 6)), Math.round(d.y - 14 - h.t * 10));
    }
  }
  function dogAt(x, y) {
    for (const d of dogs.values()) {
      if (Math.abs(x - d.x) <= 8 && y >= d.y - 11 && y <= d.y + 1) {
        return d;
      }
    }
    return null;
  }
  function patDog(d) {
    sfx.woof();
    d.hearts.push({ t: 0 });
    d.idle = 0;
    kick();
  }
  const kissMid = pr => ({ x: Math.round((P.x + pr.x) / 2), y: Math.round(Math.min(P.y, pr.y)) - 30 });
  function loveStep(dt) {
    for (const h of loveHearts) {
      h.t += dt;
    }
    for (let i = loveHearts.length - 1; i >= 0; i--) {
      if (loveHearts[i].t > (still ? 2 : 1.4)) {
        loveHearts.splice(i, 1);
      }
    }
    flightsStep(dt);
    if (!kissing) {
      return;
    }
    const pr = peers.get(kissing.id);
    kissing.t += dt;
    if (!pr || kissing.t > 2.4 || held.size || (P.path && kissing.t > 0.1)) {
      kissing = null;
      return;
    }
    if (!kissing.smack && kissing.t >= 0.35) {
      kissing.smack = true; sfx.kiss();
    }
    if (!still && kissing.t >= 0.5 && kissing.t < 1.7 && (kissing.puff += dt) >= 0.28) {
      kissing.puff = 0;
      const m = kissMid(pr);
      loveHearts.push({ x: m.x - 2 + Math.round((Math.random() - 0.5) * 8), y: m.y - 2, t: 0, ph: Math.random() * 6 });
    }
  }
  function drawLove(W) {
    drawFlights(W);
    for (const h of loveHearts) {
      if (h.t < 0 || (h.t > 1.1 && !still && Math.floor(h.t * 16) % 2)) {
        continue;
      }
      const x = still ? h.x : Math.round(h.x + Math.sin(h.t * 6 + h.ph) * 1.5), y = still ? h.y : Math.round(h.y - h.t * 12);
      W.drawImage(heartArt, x, y);
    }
    const pr = kissing && peers.get(kissing.id);
    if (pr && kissing.t >= 0.35 && kissing.t < 1.9) {
      const m = kissMid(pr);
      if (kissing.t < 0.45 && !still) {
        W.drawImage(heartArt, m.x - 2, m.y);
      } else {
        W.drawImage(bigHeartArt, m.x - 5, m.y - 4 - (still ? 0 : Math.floor((kissing.t - 0.45) * 3) % 2));
      }
    }
  }
  // a visitor sprite: own art set, lit by the floor under their feet
  const litCache = new Map();
  function drawVisitor(W, art, v, moving, step, av) {
    const a = av ? A.parseAvatar(av) : null, item = a && !v.sit ? a.item : 'none', t = still ? 0 : clock;
    if (item !== 'none') {
      A.drawHeld(W, v.x, v.y, a.body, v.dir, item, 'back', t);
    }
    drawSprite(W, art, v, moving, step);
    if (item !== 'none') {
      A.drawHeld(W, v.x, v.y, a.body, v.dir, item, 'front', t);
    }
  }
  function drawSprite(W, art, v, moving, step) {
    const lv = Math.max(-1, Math.min(0, M.LM.at(v.x, v.y - 2)));
    shadowAt(W, v.x + 1, v.y, 5, 1);
    let img = v.sit ? (v.dir === 'left' ? art.sitLeft : art.sitRight) : art[v.dir][moving ? Math.floor(step) : 0];
    if (!v.sit && !moving && !still && clock % 4 < 0.15 && art.blinkDown) {
      img = v.dir === 'down' ? art.blinkDown : v.dir === 'left' ? art.blinkLeft : v.dir === 'right' ? art.blinkRight : img;
    }
    let lit = litCache.get(img);
    if (!lit) {
      lit = [shift(img, -1), img];
      litCache.set(img, lit);
    }
    W.drawImage(lit[lv < 0 ? 0 : 1], Math.round(v.x) - 8, Math.round(v.y) - 23 + (v.sit ? 1 : 0));
  }
  // name tag over a peer, and speech bubbles over anyone who just spoke
  function drawPeerTag(W, pr) {
    const nm = pr.name.toUpperCase(), hw = pr.couple ? 7 : 0, w = measure(nm) + 6 + hw;
    const lift = itemOf(pr.av) === 'balloon' ? 13 : 0;
    const x = Math.max(cam.x + 2, Math.min(cam.x + view.w - w - 2, Math.round(pr.x - w / 2))), y = Math.max(cam.y + view.safe + 2, Math.round(pr.y) - 33 - lift);
    R(W, x, y, w, 9, 'ink0'); R(W, x + 1, y + 1, w - 2, 7, pr.couple ? 'ro1' : 'lf1'); R(W, x + 1, y + 1, w - 2, 1, pr.couple ? 'ro2' : 'lf2');
    if (pr.couple) {
      W.drawImage(heartArt, x + 3, y + 2);
    }
    text(W, nm, x + 3 + hw, y + 2, 'cr0');
  }
  function wrap(str, maxW) {
    const lines = [];
    let cur = '';
    for (const word of str.split(/\s+/)) {
      const tryLine = cur ? cur + ' ' + word : word;
      if (measure(tryLine, { font: 'sign' }) <= maxW) {
        cur = tryLine;
      } else {
        if (cur) {
          lines.push(cur);
        }
        cur = word;
        while (measure(cur, { font: 'sign' }) > maxW && cur.length > 1) {
          let cut = cur.length - 1;
          while (cut > 1 && measure(cur.slice(0, cut), { font: 'sign' }) > maxW) {
            cut--;
          }
          lines.push(cur.slice(0, cut)); cur = cur.slice(cut);
        }
      }
    }
    if (cur) {
      lines.push(cur);
    }
    if (lines.length > 3) {
      lines.length = 3; lines[2] = lines[2].slice(0, Math.max(1, lines[2].length - 2)) + '..';
    }
    return lines;
  }
  function drawBubble(W, vx, vy, str, placed) {
    const lines = wrap(str, 86), w = Math.max(...lines.map(l => measure(l, { font: 'sign' }))) + 8, h = lines.length * 10 + 5;
    let x = Math.round(vx - w / 2), y = Math.round(vy) - 30 - h;
    x = Math.max(cam.x + 2, Math.min(cam.x + view.w - w - 2, x));
    // stack above any bubble already drawn this frame
    for (let n = 0; n < 4; n++) {
      const hit = placed.find(r => x < r.x + r.w && x + w > r.x && y < r.y + r.h + 3 && y + h + 3 > r.y);
      if (!hit) {
        break;
      }
      y = hit.y - h - 4;
    }
    y = Math.max(cam.y + view.safe + 2, y);
    placed.push({ x, y, w, h });
    R(W, x + 1, y, w - 2, h, 'ink1'); R(W, x, y + 1, w, h - 2, 'ink1');
    R(W, x + 1, y + 1, w - 2, h - 2, 'cr0'); R(W, x + 1, y + h - 2, w - 2, 1, 'cr2');
    const tx = Math.max(x + 3, Math.min(x + w - 5, Math.round(vx)));
    R(W, tx, y + h, 3, 1, 'ink1'); R(W, tx + 1, y + h - 1, 1, 1, 'cr0'); R(W, tx + 1, y + h + 1, 1, 1, 'ink1');
    lines.forEach((l, i) => text(W, l, x + 4, y + 2 + i * 10, 'ink1', { font: 'sign' }));
  }

  // *-*-*-*-*-*-*-*-*-*-*-* drawing *-*-*-*-*-*-*-*-*-*-*-*
  const R = (c, x, y, w, h, k) => {
    c.fillStyle = col(k); c.fillRect(x, y, w, h);
  };
  function frameOf(p, t) {
    if (p.fps <= 0 || p.lit.length < 2 || still) {
      return p.lit[0];
    }
    if (p.def && p.def.jukebox && (hover || focus || target) && (hover || focus || target).ref === p) {
      return p.lit[Math.floor(t * p.fps * 3) % p.lit.length];
    }
    if (p.seq) {
      return p.lit[p.seq[Math.floor(t * p.fps) % p.seq.length]];
    }
    return p.lit[Math.floor(t * p.fps + (p.phase || 0)) % p.lit.length];
  }
  function shadowAt(c, x, y, rx, ry) {
    for (let j = -ry; j <= ry; j++) {
      const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry + 0.25))));
      if (hw > 0) {
        const sx = Math.round(x - hw), sy = Math.round(y + j);
        c.drawImage(M.dark, sx, sy, hw * 2, 1, sx, sy, hw * 2, 1);
      }
    }
  }
  // name tag: above the object if it fits under the HUD band, otherwise
  // below, right or left; never over the visitor or the machine's screen
  function drawTag(c, o, bob) {
    const [name, hook] = label(o);
    const nw = measure(name, { font: 'sign' }), hw = measure(hook, { font: 'sign' });
    const w = Math.max(nw, hw) + 10, h = 24;
    const L = cam.x + 2, Rt = cam.x + view.w - 2, T = cam.y + view.safe + 2, B = cam.y + view.h - 2;
    const cx = Math.round(o.x + o.w / 2), oy = o.y + bob, ob = o.kind === 'machine' ? o.base : o.y + o.h;
    const avoid = [{ x: Math.round(P.x) - 9, y: Math.round(P.y) - 24, w: 18, h: 26 }];
    if (o.kind === 'machine') {
      const s = o.ref.screen;
      avoid.push({ x: o.x + s.x - 1, y: oy + s.y - 1, w: s.w + 2, h: s.h + 2 });
    }
    const clampX = x => Math.max(L, Math.min(Rt - w, x)), clampY = y => Math.max(T, Math.min(B - h, y));
    const cands = [
      { x: clampX(cx - w / 2), y: oy - h - 5, dir: 'down' },
      { x: clampX(cx - w / 2), y: ob + 6, dir: 'up' },
      { x: o.x + o.w + 6, y: clampY(oy + 2), dir: 'left' },
      { x: o.x - w - 6, y: clampY(oy + 2), dir: 'right' }
    ];
    const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    let best = null, bestCost = Infinity;
    for (const k of cands) {
      const r = { x: Math.round(k.x), y: Math.round(k.y), w, h };
      const outside = r.x < L || r.x + w > Rt || r.y < T || r.y + h > B;
      const cost = (outside ? 1e6 : 0) + avoid.reduce((a, v) => a + overlap(r, v), 0) * 10 + overlap(r, { x: o.x, y: oy, w: o.w, h: o.h });
      if (cost < bestCost) {
        bestCost = cost; best = { ...r, dir: k.dir };
      }
      if (cost === 0) {
        break;
      }
    }
    const { x, y, dir } = best;
    R(c, x + 1, y, w - 2, h, 'ink0'); R(c, x, y + 1, w, h - 2, 'ink0');
    R(c, x + 1, y + 1, w - 2, h - 2, 'ink1'); R(c, x + 1, y + 1, w - 2, 1, 'ink2');
    if (dir === 'down' || dir === 'up') {
      const px = Math.max(x + 4, Math.min(x + w - 5, cx)), ey = dir === 'down' ? y + h : y - 1, sy = dir === 'down' ? 1 : -1;
      R(c, px - 2, ey, 5, 1, 'ink0'); R(c, px - 1, ey + sy, 3, 1, 'ink0'); R(c, px, ey + 2 * sy, 1, 1, 'ink0');
      R(c, px - 1, ey - sy, 3, 1, 'ink1'); R(c, px - 1, ey, 3, 1, 'ink1'); R(c, px, ey + sy, 1, 1, 'ink1');
    } else {
      const py = y + 6, ex = dir === 'left' ? x - 1 : x + w, sx = dir === 'left' ? -1 : 1;
      R(c, ex, py - 2, 1, 5, 'ink0'); R(c, ex + sx, py - 1, 1, 3, 'ink0'); R(c, ex + 2 * sx, py, 1, 1, 'ink0');
      R(c, ex, py - 1, 1, 3, 'ink1'); R(c, ex + sx, py, 1, 1, 'ink1');
    }
    const accent = o.kind === 'machine' ? (ACCENT[o.game] || (EXTRA[o.game] && EXTRA[o.game].accent) || 'go3') : o.kind === 'peer' ? 'ro3' : 'go3';
    R(c, x + 3, y + 4, 2, 2, accent);
    text(c, name, x + 7, y + 2, 'cr0', { font: 'sign' });
    text(c, hook, x + 5, y + 13, 'cr2', { font: 'sign' });
  }
  // chalk the two best local scores onto the board (or dashes if none yet)
  function drawScores(W) {
    const { x, y, lv } = M.scores, k = n => shiftName(n, lv);
    const accent = { bitbybit: 'ro3', ucuca: 'go3', boop: 'te4', wiggle: 'lf4' };
    for (let i = 0; i < 2; i++) {
      const ry = y + 9 + i * 6, r = best[i];
      text(W, String(i + 1), x + 5, ry, k(i ? 'cr2' : 'go4'));
      if (!r) {
        for (let d = 0; d < 4; d++) {
          R(W, x + 11 + d * 5, ry + 2, 3, 1, k('cr2'));
        }
        continue;
      }
      const sc = String(Math.min(99999, Math.floor(r.score)));
      R(W, x + 9, ry + 1, 2, 3, k(accent[r.game]));
      if (sc.length < 5) {
        text(W, r.game[0], x + 12, ry, k('cr1'));
      }
      text(W, sc, x + 32, ry, k(i ? 'cr2' : 'cr0'), { align: 'right' });
    }
  }
  function draw() {
    if (!M) {
      return;
    }
    const t = still ? 0 : clock;
    const W = wctx;
    W.drawImage(M.lit, 0, 0);
    W.drawImage(M.ceil, 0, -PAD);
    for (const b of M.roofBulbs) {
      const on = still || (Math.floor(t * 1.2) + b.ph) % 13 !== 0;
      R(W, b.x, b.y, 1, 1, on ? b.k : 'ink2');
    }
    if (!M.scores.prop) {
      drawScores(W);
    }
    drawEgg(W);
    // rain and stars in the panes
    const rc = tod === 'day' ? 'mt2' : tod === 'evening' ? 'pu3' : 'nt4', rh = tod === 'day' ? 'mt5' : 'pu4';
    M.drops.forEach((ds, i) => {
      const p = M.panes[i];
      for (const d of ds) {
        const y0 = (d.y + Math.floor(t * 14)) % (p.h + d.len) - d.len;
        for (let k = 0; k < d.len; k++) {
          const yy = y0 + k;
          if (yy >= 0 && yy < p.h) {
            R(W, p.x + d.x, p.y + yy, 1, 1, k === d.len - 1 ? rh : rc);
          }
        }
      }
    });
    for (const s of M.stars) {
      if ((Math.floor(t * 2) + s.ph) % 9 === 0) {
        R(W, s.x, s.y, 1, 1, 'cr0'); R(W, s.x - 1, s.y, 1, 1, 'nt4'); R(W, s.x + 1, s.y, 1, 1, 'nt4');
      }
    }
    // open sign, neon, string lights, clock hands
    W.drawImage(openArt[neonState.until > clock && Math.floor(clock * 12) % 2 ? 0 : 1], M.openSign.x, M.openSign.y);
    let neonImg = neonArt.on;
    if (!still && clock < neonState.until && Math.floor(clock * 14) % 2) {
      neonImg = neonArt.flick[neonState.k];
    }
    W.drawImage(neonImg, M.neon.x, M.neon.y);
    for (const b of M.bulbs) {
      const on = still || (Math.floor(t * 1.5) + b.ph) % 11 !== 0;
      R(W, b.x, b.y, 1, 2, on ? b.k : 'ink2');
      if (on) {
        R(W, b.x, b.y, 1, 1, b.k === 'go4' ? 'cr0' : b.k);
      }
    }
    const now = new Date(), mins = now.getHours() % 12 * 60 + now.getMinutes();
    const hand = (ang, len, k) => {
      for (let i = 1; i <= len; i++) {
        R(W, Math.round(M.clock.cx + Math.sin(ang) * i), Math.round(M.clock.cy - Math.cos(ang) * i), 1, 1, k);
      }
    };
    hand(mins / 720 * Math.PI * 2, 2, 'wd0'); hand(now.getMinutes() / 60 * Math.PI * 2, 4, 'wd1');
    R(W, M.clock.cx, M.clock.cy, 1, 1, 'ro2');
    // y-sorted sprites
    const hl = target || focus || hover;
    const list = [];
    for (const p of M.props) {
      list.push({ base: p.base, p });
    }
    list.push({ base: M.cat.base, cat: true }, { base: P.sit && P.sit.base ? P.sit.base : P.y + (P.sit ? 3 : 0), player: true });
    for (const pr of peers.values()) {
      list.push({ base: pr.sit && pr.seatBase ? pr.seatBase : pr.y + (pr.sit ? 3 : 0), peer: pr });
    }
    for (const d of dogs.values()) {
      list.push({ base: d.y, dog: d });
    }
    list.sort((a, b) => a.base - b.base);
    const kp = kissing && peers.get(kissing.id);
    let lean = 0;
    if (kp && kissing.t >= 0.3 && kissing.t < 1.8 && !P.sit && !kp.sit && !kp.moving) {
      const dx = kp.x - P.x;
      if (Math.abs(Math.abs(dx) - KISS_GAP) <= 3 && Math.abs(kp.y - P.y) <= 3) {
        lean = dx > 0 ? 1 : -1;
      }
    }
    for (const it of list) {
      if (it.p) {
        const p = it.p, bob = p.kind === 'machine' && hl && hl.ref === p && !still && !fx && !hold && Math.floor(clock * 4) % 2 ? -1 : 0;
        W.drawImage(frameOf(p, t), p.x, p.y + bob);
        if (p.id === M.scores.prop) {
          drawScores(W);
        }
        if (p.def && p.def.jukebox && hl && hl.ref === p && !still) {
          // a stronger pulse: bright beads run up both bubble tubes
          const k = Math.floor(clock * 10) % 8;
          for (let n = 0; n < 3; n++) {
            const yy = p.y + bob + 38 - ((k + n * 3) % 8) * 4;
            R(W, p.x + 3, yy, 1, 1, 'cr0'); R(W, p.x + 24, yy, 1, 1, 'cr0');
          }
          R(W, p.x + 13, p.y + bob + 1, 2, 1, k % 2 ? 'cr0' : 'go4');
        }
        if (p.def && p.def.booth) {
          drawBooth(W, p, bob);
        } else if (p.def && p.def.chess) {
          drawChess(W, p);
        } else if (p.def && p.def.sudoku) {
          const tap = !still && clock % 5 > 4.3 && Math.floor(clock * 8) % 2 ? 1 : 0;
          const px = p.x + p.def.sudoku.x, py = p.y + p.def.sudoku.y - tap;
          R(W, px, py + 3, 1, 1, 'ro3'); R(W, px + 1, py + 2, 1, 1, 'go3'); R(W, px + 2, py + 1, 1, 1, 'go3'); R(W, px + 3, py, 1, 1, 'go4');
          R(W, px + 4, py - 1, 1, 1, 'wd5'); R(W, px + 5, py - 2, 1, 1, 'ink1');
        } else if (p.def && p.def.fish) {
          drawFish(W, p, bob);
        }
        if (p.loop) {
          const s = p.screen;
          p.loop.draw(W, p.x + s.x, p.y + s.y + bob, Math.floor(t * 8));
          R(W, p.x + s.x, p.y + s.y + bob, 1, 1, 'te5');
          R(W, p.x + s.x + 1, p.y + s.y + bob, 1, 1, 'te4'); R(W, p.x + s.x, p.y + s.y + bob + 1, 1, 1, 'te4');
          if (p.def.corners) {
            R(W, p.x + s.x, p.y + s.y + bob, 1, 1, p.def.corners); R(W, p.x + s.x + s.w - 1, p.y + s.y + bob, 1, 1, p.def.corners);
          }
        }
      } else if (it.cat) {
        W.drawImage(M.catLit[cat.state] || M.catLit.sleepA, M.cat.x, M.cat.y);
      } else if (it.peer) {
        const pr = it.peer, toUs = pr === kp && !pr.moving && !pr.sit;
        drawVisitor(W, pr.av ? artOf(pr.av) : peerLook(pr.look, pr.variant), toUs ? { ...pr, x: pr.x - lean, dir: pr.x < P.x ? 'right' : 'left' } : pr, pr.moving && !pr.sit, pr.step, pr.av);
      } else if (it.dog) {
        drawDog(W, it.dog);
      } else {
        drawVisitor(W, artOf(myAv), { x: P.x + lean, y: P.y, dir: P.dir, sit: !!P.sit }, P.moving, P.step, myAv);
      }
    }
    // lamps and plant baskets hanging from the beam, kept clear of the HUD signs
    const calmL = cam.x + view.calmL, calmR = cam.x + view.w - view.calmR;
    for (const h of M.hangers) {
      const hw = h.k === 'lamp' ? 5 : 8;
      if (h.x - hw <= calmL || h.x + hw >= calmR) {
        continue;
      }
      if (h.k === 'lamp') {
        R(W, h.x, M.capY, 1, 5, 'ink2');
        W.drawImage(pendantArt, h.x - 4, M.capY + 5);
      } else {
        W.drawImage(basketArt[!still && (Math.floor(t / 1.4) + h.x) % 2 ? 1 : 0], h.x - 7, M.capY);
      }
    }
    // steam, dust, hearts
    if (!still) {
      for (const s of [M.steam, M.steam2, M.steam3].filter(Boolean)) {
        for (let w = 0; w < 3; w++) {
          const ph = (Math.floor(clock * 6) + w * 3) % 9;
          const yy = s.y - ph, xx = s.x + Math.round(Math.sin((ph + w) * 0.9)) + (w - 1);
          if (ph < 7) {
            R(W, xx, yy, 1, 1, ph < 3 ? 'cr0' : ph < 5 ? 'cr2' : 'mt3');
          }
        }
      }
      for (const m of M.motes) {
        const st = Math.floor(clock * 6);
        const x = Math.round(m.x + Math.sin((st + m.ph) * 0.35) * 3), y = Math.round(m.y - ((st + m.ph * 7) % 40) * 0.5);
        if ((st + m.ph) % 8 < 6) {
          R(W, x, y, 1, 1, m.k);
        }
      }
      for (const h of cat.hearts) {
        W.drawImage(heartArt, Math.round(h.x + Math.sin(h.t * 6) * 1.5), Math.round(h.y - h.t * 10));
      }
    }
    drawLove(W);
    // who is who, and who is talking
    if (!hold) {
      const placed = [];
      const mine = bubbles.get('me');
      if (mine) {
        drawBubble(W, P.x, P.y, mine.text, placed);
      }
      for (const [id, pr] of peers) {
        const b = bubbles.get(id);
        if (b) {
          drawBubble(W, pr.x, pr.y, b.text, placed);
        } else if (!(kp === pr && kissing.t < 2) && !(onPeer && (peerHover === id || peerFocus === id) && !hl)) {
          drawPeerTag(W, pr);
        }
      }
    }
    // a friend under the pointer or keyboard focus: what a click will do
    // (hidden while a heart is on its way or popping, so the tag never covers it)
    const ph = onPeer && !hl && !fx && !hold && !flights.length && !pops.length && peers.get(peerFocus || peerHover);
    if (ph && !(kp === ph && kissing.t < 2)) {
      drawTag(W, { kind: 'peer', name: ph.name, couple: ph.couple, far: !canKiss(peerFocus || peerHover), x: Math.round(ph.x) - 7, y: Math.round(ph.y) - 24, w: 14, h: 25 }, 0);
    }
    positionPeers();
    // highlight ring and name tag
    if (hl && !fx && !hold) {
      const bob = hl.kind === 'machine' && !still && Math.floor(clock * 4) % 2 ? -1 : 0;
      W.drawImage(hl.ring, hl.x - 1, hl.y - 1 + bob);
      drawTag(W, hl, bob);
    }
    // camera
    let z = 1, sx = cam.x, sy = cam.y, crt = -1, crtBg = 'ink0', scr = null;
    if (fx || hold) {
      const f = fx ? fx.frames[Math.min(fx.frames.length - 1, Math.floor((performance.now() - fx.t0) / fx.ms))] : hold;
      scr = f.scr || null;
      z = f.z;
      const sw = Math.ceil(view.w / z), sh = Math.ceil(view.h / z);
      sx = Math.round(f.cx - sw / 2); sy = Math.round(f.cy - sh / 2);
      if (z === 1) {
        sx = cam.x; sy = cam.y;
      }
      if (f.crt !== undefined) {
        crt = f.crt; crtBg = f.bg;
      }
    }
    ctx.save();
    ctx.fillStyle = brick;
    ctx.translate(-sx * z, -sy * z);
    ctx.fillRect(sx * z, sy * z, view.w, view.h);
    ctx.restore();
    if (z === 1) {
      ctx.drawImage(wcv, -sx, -sy - PAD);
    } else {
      const sw = Math.ceil(view.w / z), sh = Math.ceil(view.h / z);
      ctx.drawImage(wcv, sx, sy + PAD, sw, sh, 0, 0, sw * z, sh * z);
    }
    if (!fx && !hold) {
      drawCard();
    }
    if (crt >= 0 && scr) {
      // the machine's own screen switches on; the bezel stays in view
      const X = (scr.x - sx) * z, Y = (scr.y - sy) * z, Wd = scr.w * z, Ht = scr.h * z, mid = Y + Math.floor(scr.h / 2) * z;
      if (crt === 0) {
        R(ctx, X, Y, Wd, Ht, crtBg); R(ctx, X, mid, Wd, z, 'cr0');
      } else if (crt === 1) {
        R(ctx, X, Y, Wd, Ht, crtBg); R(ctx, X, mid - Math.floor(scr.h / 4) * z, Wd, Math.floor(scr.h / 2) * z, 'cr1'); R(ctx, X, mid, Wd, z, 'wh');
      } else {
        R(ctx, X, Y, Wd, Ht, 'cr0'); R(ctx, X + z, Y + z, Wd - 2 * z, Ht - 2 * z, 'wh');
      }
    }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* loop *-*-*-*-*-*-*-*-*-*-*-*
  const STEP = { bitbybit: 1 / 6, ucuca: 1 / 5, boop: 1 / 14, wiggle: 1 / 7 };
  const acc = { bitbybit: 0, ucuca: 0, boop: 0, wiggle: 0 };
  function update(dt) {
    clock += dt;
    stepPlayer(dt);
    follow(dt);
    lifeStep(dt);
    peersStep(dt);
    loveStep(dt);
    dogsStep(dt);
    moved(false);
    if (still && (cat.state === 'sit') && clock > cat.until) {
      cat.state = 'sleepA';
    }
    if (!still) {
      for (const id of Object.keys(acc)) {
        acc[id] += dt;
        while (acc[id] >= STEP[id]) {
          acc[id] -= STEP[id];
          M.machines[id].loop.step();
        }
      }
      // cat life: breathe, flick the tail, stretch now and then
      if (cat.state === 'sit' || cat.state === 'stretch' || cat.state === 'flick') {
        if (clock > cat.until) {
          if (cat.after) {
            cat.state = cat.after; cat.until = clock + 2.6; cat.after = null;
          } else {
            cat.state = 'sleepA';
          }
        }
      } else {
        // slow breathing; now and then a tail flick, rarely a stretch
        cat.state = Math.floor(clock / 1.6) % 2 ? 'sleepB' : 'sleepA';
        if (clock > cat.next) {
          const r = Math.random();
          cat.state = r < 0.15 ? 'stretch' : 'flick';
          cat.until = clock + (cat.state === 'stretch' ? 1.1 : 0.4);
          cat.next = clock + 6 + Math.random() * 9;
        }
      }
      cat.hearts = cat.hearts.filter(h => (h.t += dt) < 1.3);
      if (clock > neonState.next) {
        neonState.until = clock + 0.5;
        neonState.k = Math.floor(Math.random() * 3) === 2 && Math.random() < 0.5 ? 2 : Math.floor(Math.random() * 2);
        neonState.next = clock + 6 + Math.random() * 10;
      }
    }
  }
  function tick(now) {
    raf = 0;
    if (gone || paused || document.hidden) {
      return;
    }
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    const lazy = still && !P.path && !held.size && !fx;
    if (now - last >= (lazy ? 400 : 32) || !last) {
      last = now;
      update(dt);
      if (fx && performance.now() - fx.t0 >= fx.frames.length * fx.ms) {
        const r = fx.res, endFrame = fx.frames[fx.frames.length - 1];
        fx = null;
        if (endFrame.crt !== undefined || endFrame.keep) {
          hold = endFrame;
        }
        draw();
        r();
      } else {
        draw();
      }
      host.classList.add('dw-live');
    }
    kick();
  }
  function kick() {
    if (!raf && !gone && !paused && !document.hidden) {
      raf = requestAnimationFrame(tick);
    }
  }
  function start() {
    last = 0; kick();
  }
  function stop() {
    if (raf) {
      cancelAnimationFrame(raf); raf = 0;
    }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* input *-*-*-*-*-*-*-*-*-*-*-*
  function pick(x, y) {
    let best = null;
    for (const o of M.I) {
      const i = Math.floor(x - o.x), j = Math.floor(y - o.y);
      if (i < 0 || j < 0 || i >= o.w || j >= o.h || !o.mask[j * o.w + i]) {
        continue;
      }
      if (!best || o.base > best.base) {
        best = o;
      }
    }
    return best;
  }
  function gesture() {
    if (!gestured) {
      gestured = true; toneIfAllowed();
    }
  }
  function toneIfAllowed() {
    if (gestured && !paused && !gone && sfxEnabled()) {
      startRoomTone({ rain });
    }
  }
  host.addEventListener('pointermove', e => {
    if (!M || busy || e.pointerType === 'touch') {
      return;
    }
    const hitEl = e.target.closest && e.target.closest('.dw-hit');
    const w = toWorld(e.clientX, e.clientY);
    const onBtn = hitEl && hitEl.classList.contains('dw-peer') ? [...peers].find(([, pr]) => pr.el === hitEl) : null;
    const pid = !onPeer ? null : onBtn ? onBtn[0] : hitEl ? null : peerAt(w.x, w.y);
    const o = pid ? null : hitEl ? M.I.find(x => x.id === hitEl.dataset.world) || null : pick(w.x, w.y);
    const onDog = !hitEl && !!dogAt(w.x, w.y);
    if (o !== hover || pid !== peerHover) {
      if (o || (pid && pid !== peerHover)) {
        sfx.hover();
      }
      hover = o; peerHover = pid;
    }
    cv.style.cursor = o || pid || onDog ? 'pointer' : 'default';
  }, on);
  host.addEventListener('pointerleave', () => {
    hover = null; peerHover = null;
  }, on);
  cv.addEventListener('click', e => {
    if (!M || busy) {
      return;
    }
    gesture();
    if (egg.open) {
      closeEgg(); return;
    }
    const w = toWorld(e.clientX, e.clientY);
    const dog = dogAt(w.x, w.y);
    if (dog) {
      patDog(dog); return;
    }
    const pid = onPeer ? peerAt(w.x, w.y, e.pointerType === 'touch' ? 3 : 0) : null;
    if (pid) {
      askPeer(pid); return;
    }
    const o = pick(w.x, w.y);
    if (o) {
      activate(o); return;
    }
    if (onEgg(w.x, w.y)) {
      openEgg(); return;
    }
    target = null;
    walkTo(w.x, w.y);
  }, on);
  window.addEventListener('pointerdown', gesture, { ...on, once: true });
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
  const ours = t => !t || t === document.body || t === document.documentElement || host.contains(t);
  window.addEventListener('keydown', e => {
    if (!M || paused || gone || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) {
      return;
    }
    const t = e.target;
    if (!ours(t) || (t.closest && t.closest('input,textarea,select,[contenteditable="true"],dialog'))) {
      return;
    }
    gesture();
    if (egg.open) {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); closeEgg();
      }
      return;
    }
    if (busy) {
      return;
    }
    if (KEYS[e.key]) {
      e.preventDefault();
      held.add(KEYS[e.key]);
      kick();
      return;
    }
    const isAct = e.key === 'Enter' || e.key === ' ' || e.key === 'e' || e.key === 'E';
    if (!isAct) {
      return;
    }
    if (t && t.classList && (t.classList.contains('dw-egg') || t.classList.contains('dw-peer'))) {
      return;
    }
    const mine = t && t.classList && t.classList.contains('dw-hit') ? els.find(x => x.el === t) : null;
    if (mine && e.key !== 'e' && e.key !== 'E') {
      if (e.key === ' ' && mine.o.kind === 'machine') {
        e.preventDefault(); activate(mine.o);
      }
      return;
    }
    // nearest thing in front of the player
    const fx0 = P.x + (P.dir === 'left' ? -10 : P.dir === 'right' ? 10 : 0), fy0 = P.y + (P.dir === 'up' ? -10 : P.dir === 'down' ? 8 : -4);
    let best = null, bd = 30;
    for (const o of M.I) {
      const ux = Math.max(o.x, Math.min(o.x + o.w, fx0)), uy = Math.max(o.y, Math.min(o.base, fy0));
      const d = Math.hypot(ux - fx0, uy - fy0);
      if (d < bd) {
        bd = d; best = o;
      }
    }
    let friend = null;
    if (onPeer) {
      for (const [id, pr] of peers) {
        const d = Math.hypot(pr.x - fx0, pr.y - 6 - fy0);
        if (d < Math.min(bd, 24)) {
          bd = d; friend = id;
        }
      }
    }
    if (friend) {
      e.preventDefault(); askPeer(friend);
    } else if (best) {
      e.preventDefault(); activate(best);
    }
  }, on);
  window.addEventListener('keyup', e => {
    if (KEYS[e.key]) {
      held.delete(KEYS[e.key]);
    }
  }, on);
  window.addEventListener('blur', () => held.clear(), on);
  window.addEventListener('storage', e => {
    if (e.key === 'dewcade-results-v1') {
      readScores();
    }
  }, on);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  }, on);
  const offSfx = onSfxChange(enabled => {
    if (enabled) {
      toneIfAllowed();
    }
  });
  let ro = null;
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => resize());
    ro.observe(host);
  }
  window.addEventListener('resize', resize, on);

  resize();
  start();
  moved(true);
  // the prints cost nothing at first paint: fetch them once the room is idle
  setTimeout(() => {
    if (!gone) {
      (window.requestIdleCallback || (f => f()))(loadEgg);
    }
  }, 1500);

  // *-*-*-*-*-*-*-*-*-*-*-* api *-*-*-*-*-*-*-*-*-*-*-*
  function resume() {
    if (gone) {
      return;
    }
    hold = null;
    readScores();
    paused = false; start(); toneIfAllowed();
  }
  return {
    destroy() {
      gone = true; stop(); abort.abort(); offSfx(); ro?.disconnect(); stopRoomTone();
      if (P.done) {
        P.done(false);
      }
      cv.remove(); layer.remove();
      host.classList.remove('dw-host', 'dw-live', 'dw-busy');
    },
    setLang(l) {
      lang = l === 'tr' ? 'tr' : 'en'; words();
    },
    enter(id) {
      paused = false; start();
      return enter(id);
    },
    returnFrom,
    pause() {
      paused = true; stop(); stopRoomTone(); held.clear();
    },
    resume,
    // shared presence: other visitors in the room and speech bubbles
    setPeers,
    say,
    // sweethearts: walk beside a friend, play the kiss, burst hearts for a yes
    approach,
    kiss,
    celebrate,
    canKiss,
    throwHeart,
    stepAside,
    // the local visitor's look: an avatar string, or 'girl' / 'boy' for a default
    setLook(l) {
      myAv = avOf(l); kick();
    },
    // where the local visitor stands now, in the shared spot encoding (null before the map exists)
    here() { return M ? encodePos() : null; },
    // for tests and the dev page
    _debug: () => ({ kind: M.kind, view, cam, player: { x: P.x, y: P.y, dir: P.dir }, tod, peers: [...peers].map(([id, pr]) => ({ id, x: pr.x, y: pr.y, tx: pr.tx, ty: pr.ty, moving: pr.moving, couple: !!pr.couple })), kissing: kissing && { ...kissing }, flights: flights.length, pops: pops.length })
  };
}
