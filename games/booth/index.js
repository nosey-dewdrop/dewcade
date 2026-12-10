// photobooth: step in, four snaps, one strip to keep. Not a game: nothing is
// scored or reported. The camera opens only after "start" and closes on pause,
// on the printed strip and on destroy. Photos never leave this device: in a
// room each side builds its own strip from its own camera and the friend's
// room video (#face-0 / #face-1); only two tiny timing messages travel.
import { PAL, crisp, reducedMotion, text, measure, rect } from '../common/pixel.js';
import { sfx } from '../common/sfx.js';
import { overlay, theme, h } from '../common/screens.js';
import * as C from './core.js';
import * as A from './art.js';

const STR = {
  en: {
    title: 'photo booth', tagline: 'four snaps, one strip to keep.', privacy: 'photos stay on this device.',
    frames: { rose: 'rose blocks', gold: 'gold letters', teal: 'teal pond', green: 'green garden' },
    pixel: 'pixel', photo: 'photo', filter: 'filter', frame: 'frame',
    shoot: 'shoot', keys: 'space to shoot', opening: 'waking the camera', ready: 'get ready',
    prompts: ['smile', 'silly face', 'look away', 'together'], soloLast: 'wave',
    save: 'save strip', again: 'again', arcade: 'arcade', saved: 'saved', printing: 'printing',
    you: 'you', friend: 'friend',
    withName: n => `${n} is in the booth with you. both faces go in every frame.`,
    camOff: n => `${n}'s camera is off, so their name card goes in the frame.`,
    hintCam: 'turn on cam in the room so you show up in their strip too.',
    asking: n => `asking ${n} to shoot`, notReady: n => `${n} is not at the camera yet`,
    wants: n => `${n} wants a photo. press shoot.`, shotBy: n => `${n} printed a new strip. press again to join the next one.`,
    deniedT: 'the camera is asleep', denied: 'the booth needs your camera to take photos. allow the camera for this page in your browser, then try again.',
    noneT: 'no camera here', none: 'this device has no camera the booth can use. a phone or a laptop with a camera will work.',
    busyT: 'the camera is busy', insecure: 'the camera only works on a secure (https) page.', busy: 'the camera is busy in another app. close it there and try again.',
    tryAgain: 'try again', withoutMe: 'shoot without me', pausedNote: 'the camera is off while paused.',
    aria: 'photo booth camera', stripAria: 'your photo strip'
  },
  tr: {
    title: 'fotoğraf kabini', tagline: 'dört kare, saklanacak tek şerit.', privacy: 'fotoğraflar bu cihazda kalır.',
    frames: { rose: 'pembe bloklar', gold: 'altın harfler', teal: 'turkuaz gölet', green: 'yeşil bahçe' },
    pixel: 'piksel', photo: 'fotoğraf', filter: 'filtre', frame: 'çerçeve',
    shoot: 'çek', keys: 'çekmek için boşluk', opening: 'kamera uyanıyor', ready: 'hazır ol',
    prompts: ['gülümse', 'komik surat', 'başka yere bak', 'birlikte'], soloLast: 'el salla',
    save: 'şeridi kaydet', again: 'tekrar', arcade: 'salon', saved: 'kaydedildi', printing: 'basılıyor',
    you: 'sen', friend: 'arkadaş',
    withName: n => `${n} kabinde seninle. her karede ikinizin yüzü olur.`,
    camOff: n => `${n} kamerasını açmadı, karede onun ad kartı durur.`,
    hintCam: 'onun şeridinde de görünmek için odada kamerayı aç.',
    asking: n => `${n} çekime çağrılıyor`, notReady: n => `${n} henüz kamerada değil`,
    wants: n => `${n} fotoğraf istiyor. çek'e bas.`, shotBy: n => `${n} yeni şerit bastı. sıradakine katılmak için tekrar'a bas.`,
    deniedT: 'kamera uykuda', denied: 'kabin fotoğraf çekmek için kamerana ihtiyaç duyar. tarayıcıda bu sayfaya kamera izni ver, sonra tekrar dene.',
    noneT: 'burada kamera yok', none: 'bu cihazda kabinin kullanabileceği bir kamera yok. kameralı bir telefon ya da bilgisayar olur.',
    busyT: 'kamera meşgul', insecure: 'kamera yalnız güvenli (https) sayfada çalışır.', busy: 'kamera başka bir uygulamada açık. orada kapatıp tekrar dene.',
    tryAgain: 'tekrar dene', withoutMe: 'bensiz çek', pausedNote: 'molada kamera kapalı.',
    aria: 'fotoğraf kabini kamerası', stripAria: 'fotoğraf şeridin'
  }
};

const CSS = `
.booth{position:absolute;inset:0;overflow:hidden;color:var(--cr0);user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;background:var(--ink1)}
.booth canvas{display:block;image-rendering:pixelated}
.booth-bg,.booth-fx{position:absolute;left:0;top:0}
.booth-fx{pointer-events:none;z-index:2}
.booth-view{position:absolute;z-index:1;background:var(--ink0)}
.booth-view.smooth{image-rendering:auto}
.booth-src{position:absolute;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none}
.booth-plate{position:absolute;z-index:3;display:flex;flex-direction:column;justify-content:center;gap:calc(var(--u)*4);padding:calc(var(--u)*6) calc(var(--u)*6);overflow:auto;text-align:center}
.booth-plate[hidden],.booth-sec[hidden],.booth-tray[hidden]{display:none}
.booth-sec{display:flex;flex-direction:column;gap:calc(var(--u)*3);align-items:stretch}
.booth-shoot{font-size:30px;min-height:64px;gap:calc(var(--u)*3)}
.booth-shoot canvas{width:calc(var(--u)*10);height:calc(var(--u)*8)}
.booth-note{margin:0;font-size:18px;line-height:1.15;color:var(--cr1)}
.booth-note:empty{display:none}
.booth-label{display:block;font-size:17px;color:var(--g4);margin:0 0 calc(var(--u)*1)}
.booth-row{display:flex;flex-direction:column;align-items:center}
.booth-row .px-seg{flex-wrap:wrap;justify-content:center}
.booth-swatch{padding:calc(var(--u)*1)!important;min-height:44px!important;min-width:44px}
.booth-swatch canvas{width:33px;height:33px}
.booth-seg button{font-size:19px}
.booth .px-keys{margin:0;font-size:16px;opacity:.7}
.booth-opts{display:flex;flex-direction:column;gap:calc(var(--u)*4);align-items:center}
.booth.port .booth-plate{justify-content:flex-start;gap:calc(var(--u)*3);padding:calc(var(--u)*4) calc(var(--u)*4)}
.booth.port .booth-opts{flex-direction:row;flex-wrap:wrap;justify-content:center;gap:calc(var(--u)*3)}
.booth.port .booth-label{display:none}
.booth.port .booth-note{font-size:16px}
.booth-mini{flex:1 1 0;min-height:0;display:flex;justify-content:center;align-items:flex-start;padding-top:calc(var(--u)*2)}
.booth-mini[hidden]{display:none}
.booth-mini canvas{height:100%;max-height:420px;width:auto;max-width:100%;object-fit:contain;filter:drop-shadow(0 3px 0 rgba(23,19,31,.7))}
.booth-tray{position:absolute;z-index:1;overflow:hidden}
.booth-paper{position:absolute;inset:0;overflow:hidden}
.booth-paper canvas{position:absolute;left:0;top:0;filter:drop-shadow(0 4px 0 rgba(23,19,31,.6))}
.booth-paper.printing canvas{animation:booth-print 2.6s steps(26) both}
@keyframes booth-print{from{transform:translateY(-100%)}to{transform:none}}
.booth-toast{position:absolute;z-index:7;left:50%;top:calc(var(--u)*3);transform:translateX(-50%);max-width:min(92%,520px);background:var(--cr0);color:var(--ink1);padding:calc(var(--u)*2) calc(var(--u)*5) calc(var(--u)*3);clip-path:var(--step);font-size:19px;line-height:1.15;text-align:center;box-shadow:inset 0 calc(var(--u)*-2) 0 var(--cr2);animation:px-fade .18s steps(3)}
.booth-toast[hidden]{display:none}
.booth .px-overlay{overflow:auto}
.booth .px-overlay .px-panel{margin:auto}
.booth .px-art canvas.booth-cam{width:120px;height:96px}
.booth .px-modes{grid-template-columns:1fr 1fr}
.booth .px-mode{font-size:19px;gap:calc(var(--u)*2);padding:calc(var(--u)*2) calc(var(--u)*3) calc(var(--u)*3)}
.booth .px-mode canvas{width:33px;height:33px}
.booth .px-overlay .booth-row{margin:0 0 calc(var(--u)*3)}
@media (max-width:640px){.booth .px-art canvas.booth-cam{width:90px;height:72px}.booth-shoot{font-size:26px;min-height:56px}.booth .px-overlay h2{font-size:34px}}
@media (prefers-reduced-motion:reduce){.booth-paper.printing canvas{animation:none}.booth-toast{animation:none}}
`;

const PREFS = 'dewcade-booth-v1';
const EXPORT = 8;   // device pixels per art pixel in the saved PNG

export function mount(container, { lang = 'en', onResult = () => {}, session = null, initialState = null, onQuit = null, theme: th = null } = {}) {
  void onResult; void initialState; void th;   // not a game: no results, no snapshot, its own colours
  const T = STR[lang === 'tr' ? 'tr' : 'en'];
  const abort = new AbortController(), opt = { signal: abort.signal };
  const info = () => session?.info?.() || { role: null, me: 0, connected: false, names: [] };
  const together = () => { const i = info(); return !!i.connected && (i.role === 'host' || i.role === 'guest'); };
  const mySeat = () => info().role === 'guest' ? 1 : 0;
  const nameOf = seat => C.cleanName(info().names?.[seat]) || (seat === mySeat() ? T.you : T.friend);
  const partnerName = () => nameOf(1 - mySeat());
  const still = reducedMotion();
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const typing = e => e.target?.closest?.('input,textarea,select,[contenteditable="true"]');

  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(PREFS) || '{}') || {}; } catch {}
  let frame = C.frameOf(prefs.frame).id, pixel = prefs.pixel !== false;
  const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify({ frame, pixel })); } catch {} };

  // *-*-*-*-*-*-*-*-*-*-*-* DOM *-*-*-*-*-*-*-*-*-*-*-*
  const domCanvas = (src, cls = '') => {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; if (cls) { c.className = cls; }
    const x = c.getContext('2d'); if (x) { crisp(x).drawImage(src, 0, 0); }
    return c;
  };
  const bg = h('canvas', { class: 'booth-bg', 'aria-hidden': 'true' });
  const view = h('canvas', { class: 'booth-view', role: 'img', 'aria-label': T.aria });
  const fx = h('canvas', { class: 'booth-fx', 'aria-hidden': 'true' });
  const meVideo = h('video', { class: 'booth-src', muted: true, playsinline: true, 'aria-hidden': 'true' });
  const themVideo = h('video', { class: 'booth-src', muted: true, playsinline: true, 'aria-hidden': 'true' });
  meVideo.muted = true; themVideo.muted = true;
  const stripCv = h('canvas', { class: 'booth-strip', role: 'img', 'aria-label': T.stripAria });
  const paper = h('div', { class: 'booth-paper' }, stripCv);
  const tray = h('div', { class: 'booth-tray', hidden: true }, paper);
  const toastEl = h('div', { class: 'booth-toast', role: 'status', hidden: true });

  const camIcon = domCanvas(A.cameraArt());
  const shootBtn = h('button', { class: 'px-btn primary booth-shoot', type: 'button', id: 'booth-shoot' }, camIcon, h('span', {}, T.shoot));
  const note = h('p', { class: 'booth-note' });
  const frameName = h('span', { class: 'booth-label' });
  const frameSeg = h('div', { class: 'px-seg', role: 'radiogroup', 'aria-label': T.frame });
  const pixelSeg = h('div', { class: 'px-seg booth-seg', role: 'radiogroup', 'aria-label': T.filter });
  const frameRow = h('div', { class: 'booth-row' }, frameName, frameSeg);
  const pixelRow = h('div', { class: 'booth-row' }, pixelSeg);
  const keysEl = h('p', { class: 'px-keys' }, coarse ? '' : T.keys);
  const saveBtn = h('button', { class: 'px-btn primary', type: 'button', id: 'booth-save' }, T.save);
  const againBtn = h('button', { class: 'px-btn', type: 'button', id: 'booth-again' }, T.again);
  const quitBtn = h('button', { class: 'px-btn ghost', type: 'button', id: 'booth-quit' }, T.arcade);
  const liveSec = h('div', { class: 'booth-sec' }, shootBtn, note);
  const doneSec = h('div', { class: 'booth-sec', hidden: true }, saveBtn, againBtn, quitBtn);
  const miniCv = h('canvas', { 'aria-hidden': 'true' });
  const mini = h('div', { class: 'booth-mini', hidden: true }, miniCv);
  const opts = h('div', { class: 'booth-opts' }, frameRow, pixelRow);
  const plate = h('div', { class: 'booth-plate px-panel dark', hidden: true }, liveSec, doneSec, opts, keysEl, mini);
  const stage = h('div', { class: 'booth-stage' }, bg, view, fx, tray, plate, toastEl, meVideo, themVideo);
  const root = h('div', { class: 'booth' }, h('style', {}, CSS), stage);
  stage.style.cssText = 'position:absolute;inset:0';
  container.replaceChildren(root);
  const ov = overlay(stage, { lang });
  const bctx = bg.getContext('2d'), vctx = view.getContext('2d'), fctx = fx.getContext('2d');
  const scratch = document.createElement('canvas'), sctx = scratch.getContext('2d', { willReadFrequently: true });

  function paint() {
    const f = C.frameOf(frame);
    theme(root, f.ramp.map(k => PAL[k]));
    frameName.textContent = T.frames[frame];
    frameSeg.replaceChildren(...C.FRAMES.map(fr => h('button', { type: 'button', class: 'booth-swatch', role: 'radio', 'aria-checked': String(fr.id === frame), 'aria-label': T.frames[fr.id], title: T.frames[fr.id], onclick: () => pickFrame(fr.id) }, domCanvas(A.frameIcon(fr.id)))));
    pixelSeg.replaceChildren(...[[true, T.pixel], [false, T.photo]].map(([v, label]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === pixel), onclick: () => pickPixel(v) }, label)));
    baked = null;
  }
  function pickFrame(id) {
    if (busy()) { return; }
    frame = C.frameOf(id).id; savePrefs(); sfx.tick(); paint(); restyle();
    frameSeg.querySelector('[aria-checked="true"]')?.focus?.({ preventScroll: true });
  }
  function pickPixel(v) {
    if (busy()) { return; }
    pixel = !!v; savePrefs(); sfx.tick(); paint(); restyle();
    pixelSeg.querySelector('[aria-checked="true"]')?.focus?.({ preventScroll: true });
  }
  const busy = () => mode === 'count' || mode === 'print';
  const cards = new Map();
  const card = (w, hh, name) => {
    const key = `${w}x${hh}|${frame}|${name}`;
    if (!cards.has(key)) { if (cards.size > 24) { cards.clear(); } cards.set(key, A.nameCard(w, hh, name, frame)); }
    return cards.get(key);
  };

  // *-*-*-*-*-*-*-*-*-*-*-* state *-*-*-*-*-*-*-*-*-*-*-*
  // title -> opening -> live -> count -> print -> done; paused and error on the side.
  let mode = 'title', before = 'live', round = null, myStream = null, camGen = 0, partnerTrack = null;
  let dead = false, raf = 0, flash = 0, lastDigit = 0, toastTimer = 0, askTimer = 0, printTimer = 0, tickTimer = 0;
  let snapId = 1 + Math.floor(Math.random() * 1e6), lastSnap = 0, lastAsk = -1e9, strip = null, urls = [];
  let L = null, baked = null, bakedKey = '', bulbs = [], lastTog = null, lastLayoutKey = '';

  // *-*-*-*-*-*-*-*-*-*-*-* layout *-*-*-*-*-*-*-*-*-*-*-*
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function layout() {
    const r = stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!r.width || !r.height) { return; }
    const k = Math.max(1, Math.round(clamp(Math.min(r.width, r.height) / 150, 2, 5) * dpr)), u = k / dpr;
    const NW = Math.ceil(r.width / u), NH = Math.ceil(r.height / u), band = 5, gap = 3, result = mode === 'print' || mode === 'done';
    const tog = result && round ? round.together : together();
    // Two ways to stand in the booth: plate beside the camera (wide screens,
    // 4:3 photos) or plate under it (tall screens, upright photos). Near-square
    // boxes try both and keep the bigger camera window.
    function arrange(land) {
      const lay = C.stripLayout(tog, !land);
      let curtain = land ? clamp(Math.round(NW * .05), 8, 18) : clamp(Math.round(NW * .035), 4, 7);
      const valance = land ? clamp(Math.round(NH * .065), 8, 12) : clamp(Math.round(NH * .045), 8, 11);
      // The content is one group in the middle; on wide screens the curtains
      // close in to meet it instead of leaving bare wall.
      const closeIn = gx => { curtain = Math.max(curtain, Math.min(Math.round(NW * .3), gx - gap)); };
      let win, plateR;
      if (land) {
        const pw = Math.ceil(clamp(r.width * .27, 210, 300) / u);
        const availH = NH - valance - gap * 2 - band * 2 - 1, maxW = NW - (curtain + gap) * 2 - pw - gap * 2 - band * 2;
        let ww = Math.min(maxW, Math.round(availH * lay.aspect)), wh = Math.round(ww / lay.aspect);
        if (wh > availH) { wh = availH; ww = Math.round(wh * lay.aspect); }
        const gx = Math.max(curtain + gap, Math.floor((NW - (ww + band * 2 + gap * 2 + pw)) / 2));
        win = { x: gx + band, y: valance + gap + band + Math.floor((availH - wh) / 2), w: ww, h: wh };
        plateR = { x: gx + ww + band * 2 + gap * 2, y: valance + gap, w: pw, h: NH - valance - gap * 2 - 2 };
        closeIn(gx);
      } else {
        // the plate takes only what its controls need, the window the rest
        root.classList.add('port');
        const ph = Math.ceil(plateNeed((NW - (curtain + gap) * 2) * u) / u) + 1;
        const aw = NW - (curtain + gap + band) * 2, ah = NH - valance - gap * 3 - ph - band * 2;
        let ww = aw, wh = Math.round(ww / lay.aspect);
        if (wh > ah) { wh = ah; ww = Math.round(wh * lay.aspect); }
        const off = Math.max(0, Math.floor((NH - valance - gap * 3 - 1 - (wh + band * 2 + ph)) / 2));
        win = { x: Math.floor((NW - ww) / 2), y: valance + gap + band - 1 + off, w: ww, h: wh };
        const py = win.y + win.h + band + gap;
        plateR = { x: curtain + gap, y: py, w: NW - (curtain + gap) * 2, h: Math.min(ph, NH - py - gap - 1) };
        closeIn(win.x - band);
      }
      return { land, tall: !land, curtain, valance, win, plateR, lay };
    }
    let pick;
    if (result) {
      const land = r.width >= r.height * 1.05;
      pick = { land, tall: round ? round.tall : !land, curtain: land ? clamp(Math.round(NW * .05), 8, 18) : clamp(Math.round(NW * .035), 4, 7), valance: land ? clamp(Math.round(NH * .065), 8, 12) : clamp(Math.round(NH * .045), 8, 11) };
      pick.lay = C.stripLayout(tog, pick.tall);
    } else {
      const ratio = r.width / r.height, wide = arrange(true), area = a => a.win.w * a.win.h;
      pick = wide;
      if (ratio < 1.9) { const upright = arrange(false); if (ratio < .9 || area(upright) > area(wide) * 1.08) { pick = upright; } }
    }
    root.classList.toggle('port', !pick.land && !result);
    const { land, tall, valance, lay } = pick;
    let { curtain } = pick;
    const closeIn = gx => { curtain = Math.max(curtain, Math.min(Math.round(NW * .3), gx - gap)); };
    let win = pick.win || { x: 0, y: 0, w: 0, h: 0 }, plateR = pick.plateR, trayR = null, slot = null;
    if (!result) {
      // chosen above
    } else {
      // the strip hangs from a printer slot under the valance; actions sit beside it
      const pw = Math.ceil((land ? clamp(r.width * .27, 210, 300) : clamp(r.width * .4, 150, 220)) / u);
      const slotY = valance + 1, top = slotY + 5, availH = (NH - top - gap - 1) * u;
      const maxW = (NW - (curtain + gap) * 2 - pw - gap * 2 - 4) * u;
      let sh = availH, sw = sh * lay.W / lay.H;
      if (sw > maxW) { sw = maxW; sh = sw * lay.H / lay.W; }
      // whole device pixels per strip pixel when that is close to the room we have
      const s = Math.max(1, Math.floor(sh * dpr / lay.H));
      if (s * lay.H / dpr >= sh * .86) { sh = s * lay.H / dpr; sw = s * lay.W / dpr; }
      const swA = Math.ceil(sw / u), gx = Math.max(curtain + gap, Math.floor((NW - (swA + 4 + gap * 2 + pw)) / 2));
      slot = { x: gx + 2, y: slotY, w: swA };
      trayR = { x: (gx + 2) * u + (swA * u - sw) / 2, y: top * u, w: sw, h: sh, scale: s };
      plateR = { x: gx + swA + 4 + gap * 2, y: valance + gap, w: pw, h: NH - valance - gap * 2 - 2 };
      closeIn(gx);
    }
    L = { NW, NH, k, u, dpr, land, curtain, valance, band, win, plate: plateR, tray: trayR, slot, tog, tall, result };
    bg.width = fx.width = NW; bg.height = fx.height = NH;
    for (const c of [bg, fx]) { c.style.width = NW * u + 'px'; c.style.height = NH * u + 'px'; }
    crisp(bctx); crisp(fctx);
    Object.assign(plate.style, { left: plateR.x * u + 'px', top: plateR.y * u + 'px', width: plateR.w * u + 'px', height: plateR.h * u + 'px' });
    if (win.w) {
      Object.assign(view.style, { left: win.x * u + 'px', top: win.y * u + 'px', width: win.w * u + 'px', height: win.h * u + 'px' });
    }
    if (trayR) {
      Object.assign(tray.style, { left: trayR.x + 'px', top: trayR.y + 'px', width: trayR.w + 'px', height: trayR.h + 'px' });
    }
    sizeView();
    bulbs = win.w ? A.bulbRing(L) : [];
    baked = null; lastTog = tog;
  }
  // Height the plate's controls need at a given width (portrait only).
  function plateNeed(width) {
    const was = plate.hidden;
    Object.assign(plate.style, { width: width + 'px', height: 'auto', visibility: 'hidden' });
    plate.hidden = false;
    const need = plate.offsetHeight;
    plate.hidden = was; plate.style.visibility = '';
    return clamp(need || 200, 120, 320);
  }
  // smooth: device-resolution canvas; pixel: one canvas pixel per photo pixel
  function sizeView() {
    if (!L || !L.win.w) { return; }
    const lay = C.stripLayout(L.tog, L.tall);
    if (pixel) { view.width = lay.photoW; view.height = lay.photoH; view.classList.remove('smooth'); }
    else {
      const w = Math.min(1600, Math.round(L.win.w * L.u * L.dpr));
      view.width = w; view.height = Math.round(w / lay.aspect); view.classList.add('smooth');
    }
  }
  function bake(phase) {
    const key = `${frame}|${phase}|${L.NW}x${L.NH}|${L.curtain}|${L.win.x},${L.win.y},${L.win.w},${L.win.h}|${L.slot ? L.slot.x + ',' + L.slot.w : '-'}`;
    if (key === bakedKey && baked) { return baked; }
    bakedKey = key;
    baked = A.booth(L, frame, phase);
    if (L.slot) { A.slot(baked.getContext('2d'), L.slot); }
    return baked;
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { layout(); if (strip && L?.result) { showStrip(false); } }) : null;
  ro?.observe(stage);
  window.addEventListener('resize', layout, opt);

  // *-*-*-*-*-*-*-*-*-*-*-* camera *-*-*-*-*-*-*-*-*-*-*-*
  async function openCamera() {
    const gen = ++camGen;
    const md = navigator.mediaDevices;
    if (!md?.getUserMedia) { const e = new Error('no camera api'); e.name = window.isSecureContext === false ? 'InsecureError' : 'NotFoundError'; throw e; }
    const stream = await md.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
    if (dead || gen !== camGen) { stream.getTracks().forEach(t => t.stop()); return false; }
    myStream = stream;
    meVideo.srcObject = stream;
    await meVideo.play().catch(() => {});
    return true;
  }
  function stopCamera() {
    camGen++;
    myStream?.getTracks().forEach(t => t.stop());
    myStream = null;
    meVideo.srcObject = null;
  }
  const ready = v => v.readyState >= 2 && v.videoWidth > 0;
  const mine = () => (myStream && myStream.getVideoTracks().some(t => t.readyState === 'live') && ready(meVideo) ? meVideo : null);
  // The friend's face comes from the room's own video element. We wrap its track
  // in our own <video> and never stop it: it belongs to the room.
  function theirs() {
    const el = document.getElementById('face-' + (1 - mySeat()));
    const track = (together() && el?.srcObject?.getVideoTracks?.()[0]) || null;
    if (track !== partnerTrack) {
      partnerTrack = track;
      themVideo.srcObject = track ? new MediaStream([track]) : null;
      if (track) { themVideo.play().catch(() => {}); }
    }
    return track && track.readyState === 'live' && ready(themVideo) ? themVideo : null;
  }
  // Cells left to right: alone just you; together seat 0 then seat 1.
  function sources(tog) {
    if (!tog) { return [{ video: mine(), name: T.you }]; }
    return [0, 1].map(seat => ({ video: seat === mySeat() ? mine() : theirs(), name: nameOf(seat) }));
  }

  async function start() {
    ov.hide(); mode = 'opening'; plate.hidden = true; layout();
    try {
      if (await openCamera() === false) { return; }
      if (mode !== 'opening') { stopCamera(); return; }
      goLive();
    } catch (e) {
      if (dead) { return; }
      cameraError(e);
    }
  }
  function goLive() {
    mode = 'live'; plate.hidden = false; tray.hidden = true; paper.classList.remove('printing');
    layout(); sync();
    requestAnimationFrame(() => shootBtn.focus({ preventScroll: true }));
  }
  function cameraError(e) {
    stopCamera(); mode = 'error'; plate.hidden = true;
    const n = e?.name || '';
    let title = T.noneT, body = T.none;
    if (n === 'InsecureError') { body = T.insecure; }
    else if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') { title = T.deniedT; body = T.denied; }
    else if (n === 'NotReadableError' || n === 'AbortError' || n === 'TrackStartError') { title = T.busyT; body = T.busy; }
    const actions = [{ label: T.tryAgain, primary: true, onClick: () => start() }];
    if (together()) { actions.push({ label: T.withoutMe, onClick: () => { ov.hide(); goLive(); } }); }
    actions.push({ label: T.arcade, onClick: quit });
    ov.message(title, body + ' ' + T.privacy, actions, domCanvas(A.cameraArt(), 'booth-cam'));
  }
  const quit = () => { if (onQuit) { onQuit(); } else { document.getElementById?.('back-world')?.click?.(); } };

  // *-*-*-*-*-*-*-*-*-*-*-* shooting *-*-*-*-*-*-*-*-*-*-*-*
  function shootPressed() {
    if (mode !== 'live') { return; }
    if (together() && info().role === 'guest') {
      session.send({ kind: 'booth-ask' });
      toast(T.asking(partnerName()), 4000);
      clearTimeout(askTimer);
      askTimer = setTimeout(() => { if (!dead && mode === 'live') { toast(T.notReady(partnerName())); } }, 4200);
      return;
    }
    if (together()) {
      snapId = snapId >= 1e9 ? 1 : snapId + 1;
      session.send({ kind: 'booth-snap', at: C.SNAP_LEAD, id: snapId });
      beginRound(performance.now() + C.SNAP_LEAD);
    } else {
      beginRound(performance.now());
    }
  }
  function beginRound(t0) {
    const tog = together(), names = tog ? [nameOf(0), nameOf(1)] : null;
    round = { t0, together: tog, tall: !!L?.tall, shots: [], names, date: C.dateStamp(new Date(), lang) };
    mode = 'count'; lastDigit = 0; clearTimeout(askTimer); hideToast();
    if (tog !== L?.tog) { layout(); round.tall = !!L?.tall; }
    sync();
  }
  function capture() {
    const lay = C.stripLayout(round.together, round.tall), cells = sources(round.together);
    const shot = cells.map(({ video, name }) => {
      if (!video) { return { card: card(lay.cellW, lay.cellH, name), name }; }
      const c = document.createElement('canvas'); c.width = lay.cellW * EXPORT; c.height = lay.cellH * EXPORT;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      drawCell(x, video, 0, 0, c.width, c.height);
      return { img: c, name };
    });
    round.shots.push(shot);
  }
  // Mirror like a mirror: what you saw on the booth screen is what prints.
  function drawCell(x, video, dx, dy, dw, dh) {
    const { sx, sy, sw, sh } = C.cropTo(video.videoWidth, video.videoHeight, dw / dh);
    if (!sw || !sh) { return; }
    x.save(); x.translate(dx + dw, dy); x.scale(-1, 1); x.drawImage(video, sx, sy, sw, sh, 0, 0, dw, dh); x.restore();
  }
  function pixelOf(source, w, h) {
    const f = 4;
    if (scratch.width !== w * f || scratch.height !== h * f) { scratch.width = w * f; scratch.height = h * f; }
    sctx.imageSmoothingEnabled = true; sctx.imageSmoothingQuality = 'high';
    if (source.videoWidth !== undefined) { drawCell(sctx, source, 0, 0, w * f, h * f); }
    else { sctx.drawImage(source, 0, 0, w * f, h * f); }
    const data = sctx.getImageData(0, 0, w * f, h * f).data;
    return new ImageData(C.pixelate(data, w * f, h * f, w, h), w, h);
  }
  function finishRound() {
    mode = 'print'; stopCamera(); plate.hidden = false; sync();
    layout(); showStrip(!still);
  }
  // Render the strip at `scale` device pixels per art pixel. Empty slots stay dark.
  function renderStrip(scale, r = round) {
    const lay = C.stripLayout(r.together, r.tall);
    const top = r.names ? fitNames(r.names, lay.W - 6) : '';
    const art = A.stripArt(lay, frame, { top, date: r.date });
    const c = document.createElement('canvas'); c.width = lay.W * scale; c.height = lay.H * scale;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false; x.drawImage(art, 0, 0, c.width, c.height);
    lay.slots.forEach((s, i) => s.cells.forEach((cell, j) => {
      const shot = r.shots[i]?.[j];
      if (!shot) { return; }
      const dx = cell.x * scale, dy = cell.y * scale, dw = cell.w * scale, dh = cell.h * scale;
      if (shot.card || pixel) {
        let small = shot.card;
        if (!small) {
          if (!shot.px) { const id = pixelOf(shot.img, cell.w, cell.h), p = document.createElement('canvas'); p.width = cell.w; p.height = cell.h; p.getContext('2d').putImageData(id, 0, 0); shot.px = p; }
          small = shot.px;
        }
        x.imageSmoothingEnabled = false; x.drawImage(small, dx, dy, dw, dh);
      } else {
        x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(shot.img, dx, dy, dw, dh);
      }
    }));
    return c;
  }
  function fitNames([a, b], max) {
    let n = 12, s = `${a} + ${b}`;
    while (n > 2 && measure(s, { font: 'tiny' }) > max) { n--; s = `${a.slice(0, n)} + ${b.slice(0, n)}`; }
    return s;
  }
  let miniKey = '';
  function renderMini(force = false) {
    const show = !!L && L.land && !L.result && L.plate.h * L.u >= 430 && mode !== 'title' && mode !== 'error' && mode !== 'paused';
    mini.hidden = !show;
    if (!show) { return; }
    const r = mode === 'count' && round ? round : { together: L.tog, tall: L.tall, shots: [], names: L.tog ? [nameOf(0), nameOf(1)] : null, date: C.dateStamp(new Date(), lang) };
    const key = `${frame}|${pixel}|${r.together}|${r.tall}|${r.shots.length}|${r.names}`;
    if (!force && key === miniKey) { return; }
    miniKey = key;
    const c = renderStrip(2, r);
    miniCv.width = c.width; miniCv.height = c.height;
    miniCv.getContext('2d').drawImage(c, 0, 0);
  }
  function showStrip(animate) {
    if (!round || !L?.tray) { return; }
    strip = renderStrip(L.tray.scale);
    stripCv.width = strip.width; stripCv.height = strip.height;
    stripCv.getContext('2d').drawImage(strip, 0, 0);
    stripCv.style.width = L.tray.w + 'px'; stripCv.style.height = L.tray.h + 'px';
    tray.hidden = false;
    if (!animate) { paper.classList.remove('printing'); donePrinting(); return; }
    paper.classList.remove('printing'); void paper.offsetWidth; paper.classList.add('printing');
    sfx.coin();
    clearInterval(tickTimer); tickTimer = setInterval(() => { if (!dead) { sfx.tick(-12); } }, 140);
    clearTimeout(printTimer); printTimer = setTimeout(donePrinting, 2650);
  }
  function donePrinting() {
    clearInterval(tickTimer); clearTimeout(printTimer);
    if (dead || mode !== 'print') { return; }
    mode = 'done'; sfx.chime(); sync();
    requestAnimationFrame(() => saveBtn.focus({ preventScroll: true }));
  }
  // Re-render the finished strip after a frame or filter change.
  function restyle() {
    sizeView();
    if (mode === 'done' && round) { showStrip(false); }
  }
  function saveStrip() {
    if (!round) { return; }
    const big = renderStrip(EXPORT), name = C.fileName(new Date());
    big.toBlob(blob => {
      if (!blob || dead) { return; }
      const url = URL.createObjectURL(blob); urls.push(url);
      const a = h('a', { href: url, download: name, hidden: true });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => { URL.revokeObjectURL(url); urls = urls.filter(u => u !== url); }, 60000);
      sfx.good(); toast(T.saved, 1800);
    }, 'image/png');
  }

  // *-*-*-*-*-*-*-*-*-*-*-* room *-*-*-*-*-*-*-*-*-*-*-*
  const off = session?.onData?.(({ payload, player }) => {
    const m = C.readMessage(payload, player, info().role);
    if (!m || dead || !together()) { return; }
    if (m.kind === 'snap') {
      if (m.id === lastSnap) { return; }
      lastSnap = m.id;
      if (mode === 'live') { beginRound(performance.now() + m.at); }
      else if (mode === 'done' || mode === 'print') { toast(T.shotBy(partnerName()), 4000); }
    } else {
      const now = performance.now();
      if (now - lastAsk < 2000) { return; }
      lastAsk = now;
      if (mode === 'live') { shootPressed(); }
      else if (mode !== 'count') { toast(T.wants(partnerName()), 4000); }
    }
  });

  // *-*-*-*-*-*-*-*-*-*-*-* plate, toast *-*-*-*-*-*-*-*-*-*-*-*
  let noteKey = '';
  function sync() {
    const result = mode === 'print' || mode === 'done';
    liveSec.hidden = result; doneSec.hidden = !result;
    shootBtn.disabled = mode !== 'live';
    saveBtn.disabled = againBtn.disabled = mode !== 'done';
    keysEl.hidden = result || coarse;
    for (const b of [...frameSeg.children, ...pixelSeg.children]) { b.disabled = busy(); }
    syncNote();
  }
  function syncNote() {
    let s = T.privacy;
    if (together() && mode !== 'done' && mode !== 'print') {
      s = theirs() ? T.withName(partnerName()) : T.camOff(partnerName());
      const myCam = document.getElementById('face-' + mySeat());
      if (!myCam?.srcObject) { s += ' ' + T.hintCam; }
    }
    if (s !== noteKey) { noteKey = s; note.textContent = s; }
  }
  function toast(s, ms = 3200) {
    toastEl.textContent = s; toastEl.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, ms);
  }
  function hideToast() { clearTimeout(toastTimer); toastEl.hidden = true; }

  shootBtn.addEventListener('click', () => { sfx.click(); shootPressed(); }, opt);
  saveBtn.addEventListener('click', () => saveStrip(), opt);
  againBtn.addEventListener('click', () => { sfx.click(); strip = null; round = null; tray.hidden = true; start(); }, opt);
  quitBtn.addEventListener('click', () => { sfx.back(); quit(); }, opt);
  window.addEventListener('keydown', e => {
    if (e.code !== 'Space' || typing(e) || e.target?.closest?.('button') || mode !== 'live') { return; }
    e.preventDefault(); sfx.click(); shootPressed();
  }, opt);

  // *-*-*-*-*-*-*-*-*-*-*-* drawing *-*-*-*-*-*-*-*-*-*-*-*
  function drawPreview() {
    const tog = L.tog, lay = C.stripLayout(tog, L.tall), cells = sources(tog), W = view.width, H = view.height;
    const cw = W * lay.cellW / lay.photoW, seam = W * C.SEAM / lay.photoW;
    vctx.fillStyle = PAL.ink0; vctx.fillRect(0, 0, W, H);
    cells.forEach((cell, j) => {
      const dx = Math.round(j * (cw + seam)), dw = Math.round(cw);
      if (!cell.video) {
        vctx.imageSmoothingEnabled = false;
        vctx.drawImage(card(lay.cellW, lay.cellH, cell.name), dx, 0, dw, H);
        return;
      }
      if (pixel) { vctx.putImageData(pixelOf(cell.video, lay.cellW, lay.cellH), dx, 0); }
      else { vctx.imageSmoothingEnabled = true; drawCell(vctx, cell.video, dx, 0, dw, H); }
    });
  }
  function drawBulbs(t) {
    const n = bulbs.length;
    let on;
    if (flash > 0) { on = () => true; }
    else if (mode === 'count' && round) {
      const el = t - round.t0, ph = C.phaseAt(el);
      if (ph.wait) { on = i => (i + Math.floor(t / 90)) % 2 === 0; }
      else if (ph.digit) { const k = (el % C.COUNT_MS) / C.COUNT_MS; on = i => k < .45 || i % 2 === 0; }
      else { const step = Math.floor(t / 70); on = i => (i + step) % 4 === 0; }
    } else if (mode === 'live') { const step = still ? 0 : Math.floor(t / 220); on = i => (i + step) % 3 === 0; }
    else { on = i => i % 3 === 0; }
    for (let i = 0; i < n; i++) { A.bulb(bctx, bulbs[i][0], bulbs[i][1], on(i)); }
  }
  function plateText(str, cx, y, scale, c = 'cr0') {
    const w = measure(str, { font: 'sign', scale }), pad = 2 * scale;
    rect(fctx, cx - w / 2 - pad - 1, y - pad - 1, w + pad * 2 + 2, 7 * scale + pad * 2 + 2, 'ink0');
    rect(fctx, cx - w / 2 - pad, y - pad, w + pad * 2, 7 * scale + pad * 2, 'ink1');
    text(fctx, str, cx, y, c, { font: 'sign', scale, align: 'center' });
  }
  function drawFx(t) {
    fctx.clearRect(0, 0, L.NW, L.NH);
    const { win } = L, cx = win.x + win.w / 2;
    if (!win.w) { return; }
    const fitScale = (s, room) => { let k = 3; while (k > 1 && measure(s, { font: 'sign', scale: k }) > room) { k--; } return k; };
    if (mode === 'opening') { const s = fitScale(T.opening, win.w - 12); plateText(T.opening, cx, win.y + win.h / 2 - 4 * s, s, 'go4'); }
    if (mode === 'count' && round) {
      const el = t - round.t0, ph = C.phaseAt(el), taken = round.shots.length;
      if (ph.wait) { const s = fitScale(T.ready, win.w - 12); plateText(T.ready, cx, win.y + win.h / 2 - 4 * s, s, 'go4'); }
      else {
        const prompts = [...T.prompts.slice(0, 3), round.together ? T.prompts[3] : T.soloLast];
        if (taken < C.SHOTS) {
          const p = prompts[taken], s = Math.min(Math.max(1, Math.round(30 / (7 * L.u))), fitScale(p, win.w - 16));
          plateText(p, cx, win.y + 4 + 2 * s, s, 'go4');
          if (taken > 0) {   // time to the next shutter, as a shrinking fuse under the prompt
            const k = clamp(1 - (el - C.SHOT_AT[taken - 1]) / C.STEP_MS, 0, 1), fw = Math.round((win.w * .4) * k);
            rect(fctx, cx - fw / 2, win.y + 4 + 2 * s + 7 * s + 3 * s, fw, Math.max(1, s), 'go4');
          }
        }
        if (ph.digit) {
          // the disc sits between the prompt plate and the four pips
          const ts = Math.min(Math.max(1, Math.round(30 / (7 * L.u))), fitScale(prompts[Math.min(taken, 3)], win.w - 16));
          const top = win.y + 6 + 11 * ts, bottom = win.y + win.h - Math.max(2, Math.round(win.h / 40)) * 5 - 2;
          const k = (el % C.COUNT_MS) / C.COUNT_MS, r = Math.max(8, Math.min(Math.round(Math.min(win.w, win.h) * .3), Math.floor((bottom - top) / 2) - 1)), cy = Math.round((top + bottom) / 2);
          A.leader(fctx, Math.round(cx), cy, r, still ? 0 : k);
          const s = Math.max(2, Math.floor(r * 1.1 / 7)), bump = !still && k < .12 ? 1 : 0;
          A.bigText(fctx, String(ph.digit), Math.round(cx), cy - Math.floor(7 * (s + bump) / 2), ph.digit === 1 ? 'go4' : 'cr0', s + bump);
        }
      }
      // four little frames at the bottom: filled as each photo is taken
      const ps = Math.max(2, Math.round(win.h / 40)), gw = ps * 3, total = C.SHOTS * gw + (C.SHOTS - 1) * ps, x0 = Math.round(cx - total / 2), y0 = win.y + win.h - gw - ps * 2;
      for (let i = 0; i < C.SHOTS; i++) {
        rect(fctx, x0 + i * (gw + ps) - 1, y0 - 1, gw + 2, gw + 2, 'ink0');
        rect(fctx, x0 + i * (gw + ps), y0, gw, gw, i < taken ? 'go4' : 'ink2');
      }
    }
    if (flash > 0) {
      fctx.globalAlpha = still ? Math.min(.35, flash) : Math.ceil(flash * 4) / 4;
      rect(fctx, win.x - L.band, win.y - L.band, win.w + L.band * 2, win.h + L.band * 2, 'cr0');
      fctx.globalAlpha = 1;
    }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* loop *-*-*-*-*-*-*-*-*-*-*-*
  let lastT = 0, noteAt = 0;
  function tick(t) {
    if (dead) { return; }
    raf = requestAnimationFrame(tick);
    const dt = Math.min(.1, Math.max(0, (t - lastT) / 1000) || 0); lastT = t;
    if (!L) { layout(); if (!L) { return; } }
    const liveish = mode === 'live' || mode === 'opening' || mode === 'count' || mode === 'title' || mode === 'error';
    if (!L.result && mode === 'live' && together() !== lastTog) { layout(); }
    if (mode === 'count' && round) {
      const el = t - round.t0, ph = C.phaseAt(el);
      if (ph.digit && ph.digit !== lastDigit) { lastDigit = ph.digit; sfx.click(ph.digit === 1 ? 7 : ph.digit === 2 ? 3 : 0); }
      while (round.shots.length < ph.due) {
        capture(); flash = 1; sfx.hit(12);
        if (round.shots.length < C.SHOTS) { setTimeout(() => !dead && sfx.tick(), 250); }
      }
      if (ph.done && el > C.TOTAL_MS + 450) { finishRound(); }
    }
    flash = Math.max(0, flash - dt * (still ? 2 : 3.4));
    bctx.drawImage(bake(still ? 0 : Math.floor(t / 420) % 4), 0, 0);
    if (L.win.w) { drawBulbs(t); }
    view.hidden = !liveish || !L.win.w;
    if (liveish && L.win.w && mode !== 'title' && mode !== 'error') { drawPreview(); }
    else if (liveish && L.win.w) { vctx.fillStyle = PAL.ink0; vctx.fillRect(0, 0, view.width, view.height); }
    drawFx(t);
    if (t - noteAt > 500) { noteAt = t; syncNote(); }
    renderMini();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* start card *-*-*-*-*-*-*-*-*-*-*-*
  function showTitle() {
    mode = 'title'; plate.hidden = true; tray.hidden = true;
    const modes = C.FRAMES.map(f => ({ id: f.id, label: T.frames[f.id], icon: domCanvas(A.frameIcon(f.id)) }));
    const lines = [T.privacy];
    if (together()) { lines.unshift(T.withName(partnerName())); }
    ov.title({ title: T.title, tagline: T.tagline, art: domCanvas(A.cameraArt(), 'booth-cam'), modes, selected: frame, note: lines.join(' '), onStart: id => { frame = C.frameOf(id).id; savePrefs(); paint(); start(); } });
    const list = ov.el.querySelector('.px-modes');
    // the curtain follows the frame you are pointing at
    list?.addEventListener('click', () => queueMicrotask(() => {
      const i = [...list.querySelectorAll('[role="radio"]')].findIndex(b => b.getAttribute('aria-checked') === 'true');
      if (i >= 0 && C.FRAMES[i].id !== frame) { frame = C.FRAMES[i].id; savePrefs(); paint(); }
    }));
    const seg = h('div', { class: 'px-seg booth-seg', role: 'radiogroup', 'aria-label': T.filter });
    const render = () => seg.replaceChildren(...[[true, T.pixel], [false, T.photo]].map(([v, label]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === pixel), onclick: () => { pixel = v; savePrefs(); sfx.tick(); render(); paint(); sizeView(); } }, label)));
    render();
    list?.after(h('div', { class: 'booth-row' }, seg));
  }

  paint();
  layout();
  showTitle();
  sync();
  raf = requestAnimationFrame(tick);
  // Automated browsers (playtests) can read the state; people never see this.
  if (typeof navigator !== 'undefined' && navigator.webdriver) {
    root.boothState = () => ({ mode, frame, pixel, shots: round?.shots.length || 0, together: !!round?.together, camera: !!myStream, live: myStream ? myStream.getVideoTracks().map(t => t.readyState) : [], layout: L && { NW: L.NW, NH: L.NH, u: L.u, win: L.win, land: L.land } });
  }

  return {
    destroy() {
      dead = true; cancelAnimationFrame(raf); abort.abort(); off?.(); ro?.disconnect();
      clearTimeout(toastTimer); clearTimeout(askTimer); clearTimeout(printTimer); clearInterval(tickTimer);
      stopCamera();
      themVideo.srcObject = null; partnerTrack = null;   // the room's own stream keeps running
      urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
      ov.hide(); container.replaceChildren();
    },
    pause() {
      if (dead || mode === 'paused' || mode === 'title' || mode === 'error') { return; }
      before = mode === 'count' || mode === 'opening' || mode === 'live' ? 'live' : 'done';
      if (mode === 'count') { round = null; }
      if (mode === 'print') { clearInterval(tickTimer); clearTimeout(printTimer); mode = 'done'; paper.classList.remove('printing'); }
      stopCamera(); flash = 0;
      mode = 'paused'; plate.hidden = true; sync();
      ov.pause({ note: T.pausedNote, onResume: () => resumeNow(), onQuit: quit, art: domCanvas(A.cameraArt(), 'booth-cam') });
    },
    resume() { resumeNow(); },
    snapshot() { return null; }
  };
  function resumeNow() {
    if (dead || mode !== 'paused') { return; }
    ov.hide();
    if (before === 'live') { start(); }
    else { mode = 'done'; plate.hidden = false; layout(); showStrip(false); sync(); }
  }
}
