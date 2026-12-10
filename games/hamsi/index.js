// hamsi: the daily Turkish trivia dive from hamsilyon. The room's fanus is the way in; inside, the
// screen is the sea and the camera sinks with the score. Seven questions, any answer from the list,
// rarer answers dive deeper. The server owns the run (a signed token) and the 25 second clock
// (api/hamsi/[action].js); this adapter draws, asks, suggests and corrects.
// Solo only for now: in a room everyone dives on their own.
import { crisp, reducedMotion } from '../common/pixel.js';
import { sfx } from '../common/sfx.js';
import { overlay, best, theme, h } from '../common/screens.js';
import * as A from './art.js';
import { createSea, FLOOR_M } from './sea.js';

const API = '/api/hamsi/';
const DAILY_KEY = 'dewcade-hamsi-daily-v1';
const MAX = 700;
const FIRST_DAY = Date.UTC(2026, 10, 21);

const STR = {
  tr: {
    title: 'hamsi', tagline: 'her gün 7 soru. herkesin aklına gelen cevap hamsiyi az indirir, az bilinen cevap derine.',
    daily: 'günün dalışı', dailyDesc: 'herkese aynı 7 soru, günde bir dalış.', dailyResume: n => `yarım kaldı, soru ${n} / 7. kaldığın yerden.`, dailyDone: p => `bugün daldın: ${p} puan. sonucu gör.`,
    practice: 'alıştırma', practiceDesc: 'yeni 7 soru, istediğin kadar.',
    rules: 'soru başına 25 saniye. saat sunucuda işler, soru sürerken mola yok. pas geçersen hamsi yüzeye çıkar.',
    room: 'dalış şimdilik tek kişilik: odadaki herkes kendi dalışını yapar.', turkish: '',
    qn: n => `soru ${n} / 7`, ready: 'günün soruları seni bekliyor.', loading: 'dalışa hazırlanıyor.',
    placeholder: 'cevabın', send: 'gönder', pass: 'pas', answerLabel: 'cevabın', keysLabel: 'türkçe harfler', suggestLabel: 'öneriler',
    empty: 'bir cevap yaz ya da pas geç.', wrong: 'bu cevap listede yok. başka bir cevap dene.', fix: c => `"${c}" mı demek istedin?`,
    timeout: 'süre doldu', passed: 'pas', tiers: ['kıyı', 'açık deniz', 'derin su', 'dip dalgası', 'hamsilyon'],
    points: 'puan', depth: 'derinlik', modeDaily: 'günün dalışı', modePractice: 'alıştırma', dive: n => `#${n}`,
    resultDaily: 'günün dalışı', resultPractice: 'alıştırma dalışı', perfect: 'tam puan! dipteki sandık açıldı.',
    label: t => t ? `700 üzerinden. en derin cevabın ${t}.` : '700 üzerinden. hamsi bu sefer yüzeyde kaldı.',
    againDaily: 'alıştırma', againPractice: 'bir dalış daha', common: 'en çok söylenen', rare: 'en nadir',
    net: 'bağlantı koptu. tekrar dene.', lost: 'bu dalış artık açılamıyor. yenisini başlat.', retry: 'tekrar dene', home: 'başa dön', oops: 'olmadı',
    pips: (d, n) => `${n} sorudan ${d} tanesi bitti`, timerLabel: s => `${s} saniye`, log: 'bu dalıştaki cevapların',
    notes: ["karadeniz'in 150 metreden derini oksijensizdir, orada balık yaşamaz.", 'hamsi sürüyle yüzer. bu oyunda sürüden ayrılan kazanır.', 'en derin tüplü dalış 332 metre. sen yazarak daha derine iniyorsun.', 'dipteki sandık yalnız tam puanla açılır.', 'ahtapotu rahatsız etme, mürekkep atar.', 'martı simit sever. sende simit yok.'],
    aria: 'hamsi: günlük dalış'
  },
  en: {
    title: 'hamsi', tagline: 'seven questions a day. the answer everyone thinks of barely moves the little anchovy; a rare one sends it deep.',
    daily: "today's dive", dailyDesc: 'the same 7 questions for everyone, one dive a day.', dailyResume: n => `half done, question ${n} / 7. pick it up again.`, dailyDone: p => `you dove today: ${p} points. see the result.`,
    practice: 'practice', practiceDesc: 'seven fresh questions, as often as you like.',
    rules: '25 seconds a question. the clock runs on the server, so there is no pause mid-question. a pass floats the hamsi up.',
    room: 'solo for now: everyone in the room dives on their own.', turkish: 'a turkish-language dive: questions and answers are in turkish. ş ğ ı are optional, sisli finds şişli.',
    qn: n => `question ${n} / 7`, ready: "today's questions are waiting.", loading: 'getting ready to dive.',
    placeholder: 'cevabın (your answer)', send: 'send', pass: 'pass', answerLabel: 'your answer', keysLabel: 'turkish letters', suggestLabel: 'suggestions',
    empty: 'type an answer or pass.', wrong: 'not on the list. try another one.', fix: c => `did you mean "${c}"?`,
    timeout: 'time!', passed: 'pass', tiers: ['shore', 'open sea', 'deep water', 'undertow', 'hamsilyon'],
    points: 'points', depth: 'depth', modeDaily: "today's dive", modePractice: 'practice', dive: n => `#${n}`,
    resultDaily: "today's dive", resultPractice: 'practice dive', perfect: 'a perfect dive! the chest on the floor is open.',
    label: t => t ? `out of 700. your deepest answer: ${t}.` : 'out of 700. the hamsi stayed near the surface this time.',
    againDaily: 'practice', againPractice: 'dive again', common: 'most said', rare: 'rarest',
    net: 'the connection dropped. try again.', lost: 'this dive can no longer be opened. start a new one.', retry: 'try again', home: 'back', oops: 'oops',
    pips: (d, n) => `${d} of ${n} questions done`, timerLabel: s => `${s} seconds`, log: 'your answers this dive',
    notes: ['below 150 metres the black sea has no oxygen. no fish live there.', 'anchovies swim in schools. here, leaving the school wins.', 'the deepest scuba dive is 332 metres. you go deeper by typing.', 'the chest on the floor opens only for a perfect dive.', "don't poke the octopus. it squirts ink.", 'the gull loves simit. you have no simit.'],
    aria: 'hamsi: a daily dive'
  }
};

const CSS = `
.hamsi{position:absolute;inset:0;overflow:hidden;background:#0f1430;color:var(--cr0);-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.hamsi-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.hamsi-cv{position:absolute;display:block;image-rendering:pixelated;touch-action:manipulation}
.hamsi-hud{position:absolute;display:flex;align-items:center;gap:8px;z-index:2;pointer-events:none}
.hamsi-hud .px-plate{white-space:nowrap}
.hamsi-hud .px-plate small{color:var(--g4)}
.hamsi-sp{flex:1}
.hamsi-pips{display:inline-flex;gap:calc(var(--u)*1.5);align-items:center;align-self:stretch}
.hamsi-pips i{display:block;width:calc(var(--u)*4);height:calc(var(--u)*4);background:var(--ink2);box-shadow:inset 0 calc(var(--u)*-1) 0 var(--ink0)}
.hamsi-pips i.done{background:var(--tc);box-shadow:inset 0 calc(var(--u)*-1) 0 rgba(23,19,31,.45)}
.hamsi-pips i.miss{background:var(--ink1);box-shadow:inset 0 0 0 var(--u) var(--ink2)}
.hamsi-pips i.now{background:var(--cr1);animation:hamsi-blink 1s steps(2) infinite}
@keyframes hamsi-blink{50%{background:var(--ink2)}}
.hamsi-depth b{font-size:30px}
.hamsi-card{position:absolute;z-index:3;isolation:isolate;display:flex;flex-direction:column;gap:calc(var(--u)*3);padding:calc(var(--u)*4) calc(var(--u)*6) calc(var(--u)*4);text-align:center}
.hamsi-card::before{content:'';position:absolute;inset:0;z-index:-1;background:rgba(15,20,48,.6);clip-path:var(--step2);box-shadow:inset 0 0 0 var(--u) rgba(188,213,245,.2),inset 0 calc(var(--u)*-2) 0 var(--u) rgba(15,20,48,.45)}
.hamsi-card.away{visibility:hidden}
.hamsi-top{display:flex;align-items:center;justify-content:center;gap:calc(var(--u)*3);font-size:18px;line-height:1;color:var(--nt5)}
.hamsi-timer{display:block;image-rendering:pixelated}
.hamsi-sec{min-width:2ch;font-size:24px;color:var(--cr0);text-align:left}
.hamsi-sec.low{color:var(--co3)}
.hamsi-q{margin:0;font-size:38px;line-height:1.08;color:var(--cr0);text-shadow:0 3px 0 var(--ink0);overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}
.hamsi-field{position:relative;align-self:center;width:100%;max-width:620px}
.hamsi-strip{display:flex;gap:calc(var(--u)*2);align-items:stretch;margin:0}
.hamsi-in{position:relative;flex:1;min-width:0;display:flex}
.hamsi-input{flex:1;min-width:0;font:inherit;font-size:28px;line-height:1;color:var(--cr0);background:var(--ink0);border:0;border-radius:0;padding:calc(var(--u)*3) calc(var(--u)*4) calc(var(--u)*4);clip-path:var(--step);min-height:52px;caret-color:var(--go4);
  box-shadow:inset 0 0 0 var(--u) var(--ink2),inset 0 calc(var(--u)*2) 0 var(--u) var(--ink1);user-select:text;-webkit-user-select:text}
.hamsi-input:focus{outline:none;box-shadow:inset 0 0 0 calc(var(--u)*2) var(--go3),inset 0 calc(var(--u)*3) 0 calc(var(--u)*2) var(--ink1)}
.hamsi-input::placeholder{color:var(--cr2);opacity:.5}
.hamsi-input:disabled{opacity:.6}
.hamsi-strip .px-btn{font-size:22px;min-height:52px}
.hamsi-strip.nope{animation:hamsi-nope .36s steps(6)}
@keyframes hamsi-nope{20%{transform:translateX(-6px)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}}
.hamsi-suggest{position:absolute;left:0;right:0;top:calc(100% + var(--u));z-index:6;margin:0;padding:var(--u);list-style:none;text-align:left;background:var(--ink0);clip-path:var(--step);box-shadow:inset 0 0 0 var(--u) var(--ink2)}
.hamsi-suggest[hidden]{display:none}
.hamsi-suggest li{padding:calc(var(--u)*1.5) calc(var(--u)*3) calc(var(--u)*2);font-size:22px;line-height:1.1;color:var(--cr1);cursor:pointer;clip-path:var(--step);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hamsi-suggest li[aria-selected="true"],.hamsi-suggest li:hover{background:var(--g3);color:var(--ink1)}
.hamsi.port .hamsi-suggest{display:flex;flex-wrap:wrap;gap:var(--u);max-height:calc(var(--u)*46);overflow:hidden}
.hamsi.port .hamsi-suggest[hidden]{display:none}
.hamsi.port .hamsi-suggest li{font-size:20px;background:var(--ink1);max-width:100%}
.hamsi-keys{display:flex;gap:calc(var(--u)*1.5);justify-content:center}
.hamsi-keys[hidden]{display:none}
.hamsi-keys .px-btn{font-size:20px;min-height:34px;min-width:38px;padding:calc(var(--u)*1) calc(var(--u)*3) calc(var(--u)*2)}
.hamsi-say{margin:0;min-height:2.3em;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:calc(var(--u)*2);font-size:22px;line-height:1.15;color:var(--cr1);text-shadow:0 2px 0 var(--ink0)}
.hamsi-say b{font-weight:400;color:var(--cr0);font-size:28px}
.hamsi-say .metres{color:var(--te4);font-size:28px}
.hamsi-chip{display:inline-block;background:var(--tc,var(--mt3));color:var(--ink1);padding:0 calc(var(--u)*2) calc(var(--u)*.7);clip-path:var(--step);font-size:19px;line-height:1.2;text-shadow:none;white-space:nowrap}
.hamsi-fix{appearance:none;font:inherit;font-size:22px;line-height:1.1;cursor:pointer;border:0;color:var(--ink1);background:var(--go3);padding:calc(var(--u)*2) calc(var(--u)*4) calc(var(--u)*3);clip-path:var(--step);min-height:44px;
  box-shadow:inset 0 calc(var(--u)*-2) 0 var(--go1),inset 0 var(--u) 0 var(--go4);animation:px-pop .25s steps(3)}
.hamsi-fix:hover,.hamsi-fix:focus-visible{background:var(--go4);outline:none}
.hamsi-strip.nope{animation:hamsi-nope .36s steps(6)}
.hamsi-letter{position:absolute;z-index:4;max-width:min(320px,80%);background:var(--cr1);color:var(--wd0);padding:calc(var(--u)*4) calc(var(--u)*5);clip-path:var(--step2);font-size:21px;line-height:1.15;
  box-shadow:inset 0 calc(var(--u)*-2) 0 var(--cr2),inset calc(var(--u)*2) 0 0 var(--cr0);animation:px-fade .2s steps(3)}
.hamsi-letter[hidden]{display:none}
.hamsi .px-overlay{overflow:auto}
.hamsi .px-overlay>.px-panel{margin:auto}
.hamsi .px-panel.hamsi-wide{max-width:min(96%,720px)}
.hamsi .px-art canvas.hamsi-title-art{width:144px;height:116px}
.hamsi.tall .px-art canvas.hamsi-title-art{width:216px;height:174px}
.hamsi .px-panel.hamsi-wide.two{display:grid;grid-template-columns:minmax(250px,330px) minmax(0,1fr);column-gap:calc(var(--u)*7);max-width:min(96%,1040px);align-items:center}
.hamsi-wide.two .hamsi-answers{margin:0}
.hamsi-wide .hamsi-answers{margin-top:calc(var(--u)*4)}
.hamsi .px-art canvas.hamsi-profile{width:240px;height:108px;max-width:100%;object-fit:contain}
.hamsi.tall .px-art canvas.hamsi-profile{width:300px;height:135px}
.hamsi-answers{list-style:none;margin:calc(var(--u)*2) 0 0;padding:0;text-align:left;display:grid;gap:calc(var(--u)*2);max-height:min(44vh,380px);overflow:auto}
.hamsi-answers li{display:grid;grid-template-columns:auto 1fr auto;column-gap:calc(var(--u)*3);align-items:baseline;background:rgba(255,246,226,.06);padding:calc(var(--u)*2) calc(var(--u)*3) calc(var(--u)*2.5);clip-path:var(--step)}
.hamsi-answers .n{color:var(--g3);font-size:18px}
.hamsi-answers .q{font-size:17px;color:var(--cr2);display:block}
.hamsi-answers .a{font-size:22px;font-weight:400;color:var(--cr0);display:block;overflow-wrap:anywhere}
.hamsi-answers .a.miss{color:var(--mt3)}
.hamsi-answers .more{grid-column:2 / 4;font-size:16px;color:var(--cr2);opacity:.85;margin-top:var(--u)}
.hamsi-answers .more em{font-style:normal;color:var(--g4)}
@media (max-width:640px){
  .hamsi-input{font-size:24px}
  .hamsi-strip .px-btn{font-size:20px;padding-left:calc(var(--u)*4);padding-right:calc(var(--u)*4)}
  .hamsi-mode{display:none}
  .hamsi-answers .a{font-size:20px}
  .hamsi-say b,.hamsi-say .metres{font-size:24px}
}
@media (prefers-reduced-motion:reduce){.hamsi-pips i.now,.hamsi-strip.nope,.hamsi-letter,.hamsi-fix{animation:none}}
`;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
function istanbulNight() { const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hour12: false }).format(new Date())); return hour < 7 || hour >= 18; }
function diveNumber(day) { return Math.round((Date.parse(day + 'T00:00:00Z') - FIRST_DAY) / 86400000) + 1; }
// "Bir ülke söyle." reads as "bir ülke söyle." in a lowercase UI; proper names keep their capitals.
function display(q) { q = dash(q); const w = q.split(' ')[0]; return ['Bir', 'En', 'Periyodik', 'Hem', 'Herhangi'].includes(w) ? q[0].toLocaleLowerCase('tr-TR') + q.slice(1) : q; }
// card art is painted offscreen; overlays need a real canvas element
function domCanvas(src, cls) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.className = cls; c.setAttribute('aria-hidden', 'true'); const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0); return c; }
// Damla's rule: no long dashes in visible text. Bank names keep theirs; only the display changes.
const dash = v => String(v ?? '').replace(/[—–]/g, '-');
function validGame(g) { return g && typeof g === 'object' && typeof g.token === 'string' && Array.isArray(g.results) && (g.mode === 'daily' || g.mode === 'practice') && typeof g.score === 'number'; }
const metresFor = points => Math.round(points / MAX * FLOOR_M);

export function mount(container, { lang = 'en', onResult = () => {}, session = null, initialState = null, onQuit = null, theme: th = null } = {}) {
  const T = STR[lang === 'tr' ? 'tr' : 'en'];
  const abort = new AbortController(), opt = { signal: abort.signal };
  const still = reducedMotion();
  const fine = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  const inRoom = () => { try { const i = session?.info?.(); return !!(i && (i.connected || i.code)); } catch { return false; } };

  // *-*-*-*-*-*-*-*-*-*-*-* DOM *-*-*-*-*-*-*-*-*-*-*-*
  const cv = h('canvas', { class: 'hamsi-cv', width: 320, height: 200, 'aria-label': T.aria, role: 'img' });
  const modeName = h('span', {}, T.modeDaily), modeSub = h('small', {}, '');
  const modePlate = h('span', { class: 'px-plate hamsi-mode' }, modeName, modeSub);
  const pips = h('span', { class: 'px-plate hamsi-pips', role: 'img' });
  const depthValue = h('b', {}, '0'), scoreValue = h('small', {}, '0');
  const depthPlate = h('span', { class: 'px-plate hamsi-depth', 'aria-label': T.depth }, depthValue, h('span', {}, 'm'), scoreValue);
  const hud = h('div', { class: 'hamsi-hud' }, modePlate, pips, h('span', { class: 'hamsi-sp' }), depthPlate);
  const qn = h('span', { class: 'hamsi-qn' }, T.qn(1));
  const timerCv = h('canvas', { class: 'hamsi-timer', width: 126, height: 6, 'aria-hidden': 'true' });
  const sec = h('span', { class: 'hamsi-sec', 'aria-hidden': 'true' }, '');
  const q = h('p', { class: 'hamsi-q', id: 'hamsi-question', lang: 'tr' }, T.ready);
  const input = h('input', { class: 'hamsi-input', id: 'hamsi-answer', type: 'text', lang: 'tr', inputmode: 'text', enterkeyhint: 'send', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '100', placeholder: T.placeholder,
    'aria-label': T.answerLabel, 'aria-describedby': 'hamsi-question', role: 'combobox', 'aria-autocomplete': 'list', 'aria-controls': 'hamsi-suggest', 'aria-expanded': 'false', disabled: true });
  const sugBox = h('ul', { class: 'hamsi-suggest', id: 'hamsi-suggest', role: 'listbox', 'aria-label': T.suggestLabel, hidden: true });
  const sendBtn = h('button', { class: 'px-btn primary', type: 'submit', id: 'hamsi-send', disabled: true }, T.send);
  const passBtn = h('button', { class: 'px-btn', type: 'button', id: 'hamsi-pass', disabled: true }, T.pass);
  const strip = h('form', { class: 'hamsi-strip', autocomplete: 'off', novalidate: true }, h('div', { class: 'hamsi-in' }, input, sugBox), sendBtn, passBtn);
  const keys = h('div', { class: 'hamsi-keys', role: 'group', 'aria-label': T.keysLabel, hidden: !fine || lang === 'tr' },
    ...['ç', 'ğ', 'ı', 'ö', 'ş', 'ü'].map(ch => h('button', { class: 'px-btn small', type: 'button', tabindex: '-1', 'aria-label': ch, onpointerdown: e => e.preventDefault(), onclick: () => typeChar(ch) }, ch)));
  const say = h('div', { class: 'hamsi-say', 'aria-live': 'polite' });
  const card = h('div', { class: 'hamsi-card away', role: 'group', 'aria-labelledby': 'hamsi-question' }, h('div', { class: 'hamsi-top' }, qn, timerCv, sec), q, h('div', { class: 'hamsi-field' }, strip), keys, say);
  const letter = h('div', { class: 'hamsi-letter', hidden: true, role: 'note' });
  const timerSr = h('span', { class: 'hamsi-sr', role: 'timer', 'aria-live': 'off' });
  const root = h('div', { class: 'hamsi' }, h('style', {}, CSS), cv, hud, card, letter, timerSr);
  theme(root, th || ['#1a2550', '#2a3f7a', '#4767ad', '#7a9ddb', '#bcd5f5']);
  container.replaceChildren(root);
  const ctx = crisp(cv.getContext('2d')), tctx = crisp(timerCv.getContext('2d'));
  const ov = overlay(root, { lang });

  // *-*-*-*-*-*-*-*-*-*-*-* sound *-*-*-*-*-*-*-*-*-*-*-*
  const lastSound = new Map();
  const sound = name => {
    const now = performance.now(); if (now - (lastSound.get(name) || 0) < 110) { return; } lastSound.set(name, now);
    ({ splash: () => sfx.open(), gull: () => { sfx.pop(9); setTimeout(() => !dead && sfx.pop(12), 90); }, ink: () => sfx.bump(-6), flake: () => sfx.tick(3), gulp: () => sfx.eat(4), pop: () => sfx.pop(10) })[name]?.();
  };
  const scene = createSea({ sound, still });

  // *-*-*-*-*-*-*-*-*-*-*-* layout *-*-*-*-*-*-*-*-*-*-*-*
  // One canvas fills the cabinet screen at a whole number of device pixels per art pixel. The card
  // with the question and the answer strip is real HTML, centred over the sea.
  let L = null;
  function layout() {
    const r = root.getBoundingClientRect(), W = r.width, H = r.height;
    if (W < 60 || H < 60) { return; }
    const dpr = window.devicePixelRatio || 1, bw = Math.round(W * dpr), bh = Math.round(H * dpr), port = H > W * 1.05;
    root.classList.toggle('port', port); root.classList.toggle('tall', H >= 760);
    let k = 1;
    for (let i = 12; i >= 1; i--) { if (port ? Math.floor(bw / i) >= 160 : Math.floor(bh / i) >= 176) { k = i; break; } }
    const s = k / dpr, NW = Math.floor(bw / k), NH = Math.floor(bh / k);
    const ox = Math.floor((bw - NW * k) / 2) / dpr, oy = Math.floor((bh - NH * k) / 2) / dpr;
    cv.width = NW; cv.height = NH; crisp(ctx);
    Object.assign(cv.style, { width: NW * s + 'px', height: NH * s + 'px', left: ox + 'px', top: oy + 'px' });
    const pad = port ? 8 : 12;
    Object.assign(hud.style, { left: pad + 'px', right: pad + 'px', top: pad + 'px' });
    const hudBottom = pad + Math.max(44, hud.offsetHeight) + 8;
    const cw = Math.round(port ? W - pad * 2 : clamp(W * 0.54, Math.min(W - pad * 2, 440), 720));
    Object.assign(card.style, { width: cw + 'px', left: Math.round((W - cw) / 2) + 'px' });
    q.style.fontSize = Math.round(port ? clamp(W * 0.074, 22, 30) : clamp(W * 0.031, 26, 46)) + 'px';
    const ts = Math.max(1, Math.floor(Math.min(cw * 0.5, 380) * dpr / timerCv.width)) / dpr;
    Object.assign(timerCv.style, { width: timerCv.width * ts + 'px', height: timerCv.height * ts + 'px' });
    L = { s, ox, oy, W, H, hudBottom, port };
    const top = placeCard();
    // the sea keeps the card's lane free: fish beside it on wide screens, under it on tall ones
    const toA = v => v / s;
    const cardH = Math.max(card.offsetHeight, 200);
    const G = { NW, NH, port, hud: Math.round(toA(L.hudBottom - oy)), card: { x0: Math.round(toA((W - cw) / 2 - ox)), x1: Math.round(toA((W + cw) / 2 - ox)), y0: Math.round(toA(top - oy)), y1: Math.round(toA(top + cardH - oy)) } };
    scene.layout(G, { night: istanbulNight() });
    if (!letter.hidden) { placeLetter(); }
  }
  // centred in what is visible: with a phone keyboard open the visual viewport is shorter
  function visibleHeight() {
    const vv = window.visualViewport, r = root.getBoundingClientRect();
    if (!vv) { return r.height; }
    return clamp(vv.height + vv.offsetTop - r.top, 140, r.height);
  }
  function placeCard() {
    if (!L) { return 0; }
    fitQuestion();
    const avail = L.port ? visibleHeight() : L.H, ch = card.offsetHeight;
    const top = Math.round(L.hudBottom + Math.max(4, (avail - L.hudBottom - ch) * (L.port ? 0.42 : 0.47)));
    card.style.top = top + 'px';
    return top;
  }
  function fitQuestion() {
    if (!L) { return; }
    let size = parseFloat(q.style.fontSize) || 30;
    const lines = () => q.scrollHeight / (size * 1.08);
    for (let i = 0; i < 10 && size > 16 && lines() > (L.port ? 4.2 : 3.2); i++) { size -= 2; q.style.fontSize = size + 'px'; }
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => layout()) : null;
  ro?.observe(root);
  window.addEventListener('resize', layout, opt);
  window.visualViewport?.addEventListener('resize', () => placeCard(), opt);
  window.visualViewport?.addEventListener('scroll', () => placeCard(), opt);

  // *-*-*-*-*-*-*-*-*-*-*-* state *-*-*-*-*-*-*-*-*-*-*-*
  let game = null, phase = 'title', offset = 0, busy = false, expiredSent = false, retryAt = 0, dead = false, paused = false;
  let suggested = null, revealTimer = 0, resultTimer = 0, lastSec = -1, lastBest = null, noteIndex = Math.floor(Math.random() * T.notes.length), timerLeft = 25;
  const reported = new Set();

  function loadDaily() { try { const v = JSON.parse(localStorage.getItem(DAILY_KEY) || 'null'); return v && v.day === today() && validGame(v.game) ? v : null; } catch { return null; } }
  function saveDaily(extra = {}) {
    if (game?.mode !== 'daily') { return; }
    try { const prev = loadDaily(); localStorage.setItem(DAILY_KEY, JSON.stringify({ day: game.day, game, reported: !!prev?.reported && prev.game.id === game.id, best: prev?.best || null, ...extra })); } catch {}
  }
  async function api(action, body, signal) {
    const res = await fetch(API + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), cache: 'no-store', credentials: 'same-origin', signal });
    let data = null; try { data = await res.json(); } catch {}
    if (!res.ok || !data) { const e = new Error(data?.error || 'network'); e.status = res.status; throw e; }
    return data;
  }
  function setGame(v) {
    game = v; offset = typeof v.now === 'number' ? v.now - Date.now() : 0; expiredSent = false;
    saveDaily(); syncHud();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* HUD and feedback *-*-*-*-*-*-*-*-*-*-*-*
  function syncHud() {
    const res = game?.results || [], mode = game?.mode || 'daily';
    modeName.textContent = mode === 'daily' ? T.modeDaily : T.modePractice;
    modeSub.textContent = mode === 'daily' && game?.day ? T.dive(diveNumber(game.day)) : '';
    scoreValue.textContent = ` ${game?.score || 0} ${T.points}`;
    pips.replaceChildren(...Array.from({ length: 7 }, (_, i) => {
      const r = res[i], el = h('i', { class: r ? (r.tier >= 0 ? 'done' : 'miss') : i === res.length && phase === 'ask' ? 'now' : '' });
      if (r && r.tier >= 0) { el.style.setProperty('--tc', A.TIER_HEX[r.tier]); }
      return el;
    }));
    pips.setAttribute('aria-label', T.pips(res.length, 7));
  }
  const reasonText = r => r.reason === 'Süre doldu' ? T.timeout : T.passed;
  function setSay(msg, nodes = null) { say.replaceChildren(...(nodes || (msg ? [msg] : []))); }
  function nope() { strip.classList.remove('nope'); void strip.offsetWidth; if (!still) { strip.classList.add('nope'); } }
  function setControls(on) { input.disabled = !on; sendBtn.disabled = !on; passBtn.disabled = !on; for (const b of keys.children) { b.disabled = !on; } if (!on) { closeSuggest(); } }
  function focusInput() { if (!input.disabled && !ov.open) { input.focus({ preventScroll: true }); } }
  function typeChar(ch) {
    if (input.disabled) { return; }
    const a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a;
    input.setRangeText(ch, a, b, 'end'); input.focus({ preventScroll: true }); sfx.tick(); querySuggest();
  }
  function setQuestion(text) { q.textContent = text; placeCard(); }
  function showCard(on) { card.classList.toggle('away', !on); }
  // the bubble timer: one bubble per second, the last five turn warm
  function drawTimer(left, on) {
    const x = tctx, n = on ? Math.ceil(left) : 25, low = on && left <= 5;
    x.clearRect(0, 0, timerCv.width, timerCv.height);
    const ring = low ? 'co3' : 'te5', fill = low ? 'co2' : 'te2';
    for (let i = 0; i < 25; i++) {
      const bx = 1 + i * 5;
      if (i < n) { A.px(x, bx + 1, 0, ring, 2, 1); A.px(x, bx + 1, 5, ring, 2, 1); A.px(x, bx, 1, ring, 1, 4); A.px(x, bx + 3, 1, ring, 1, 4); A.px(x, bx + 1, 1, fill, 2, 4); A.px(x, bx + 1, 1, low ? 'go4' : 'cr0'); }
      else { A.px(x, bx + 1, 3, 'nt2', 2, 1); }
    }
    sec.textContent = on ? String(Math.max(0, Math.ceil(left))) : '';
    sec.classList.toggle('low', low);
  }

  // *-*-*-*-*-*-*-*-*-*-*-* suggestions *-*-*-*-*-*-*-*-*-*-*-*
  // a spoiler-safe pool on the server: the list never says whether a name counts, or how rare it is
  let sugTimer = 0, sugSeq = 0, sugAbort = null, sugList = [], active = -1;
  function closeSuggest() { clearTimeout(sugTimer); sugAbort?.abort(); sugList = []; active = -1; sugBox.hidden = true; sugBox.replaceChildren(); input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
  function querySuggest() {
    clearTimeout(sugTimer);
    const typed = input.value.trim();
    if (phase !== 'ask' || !game?.token || typed.replace(/\s+/g, '').length < 2 || typed.length > 40 || (suggested && typed === suggested.shown)) { closeSuggest(); return; }
    sugTimer = setTimeout(async () => {
      const seq = ++sugSeq; sugAbort?.abort(); sugAbort = new AbortController();
      try {
        const r = await api('suggest', { token: game.token, q: typed }, sugAbort.signal);
        if (seq !== sugSeq || phase !== 'ask' || input.value.trim() !== typed) { return; }
        renderSuggest((r.suggestions || []).filter(name => typeof name === 'string').slice(0, 6));
      } catch {}
    }, 120);
  }
  function renderSuggest(list) {
    sugList = list; active = -1;
    if (!list.length || document.activeElement !== input) { closeSuggest(); return; }
    sugBox.replaceChildren(...list.map((name, i) => h('li', { role: 'option', id: 'hamsi-opt-' + i, 'aria-selected': 'false', lang: 'tr', onpointerdown: e => e.preventDefault(), onclick: () => pick(i) }, dash(name))));
    sugBox.hidden = false; input.setAttribute('aria-expanded', 'true');
  }
  function highlight(i) {
    active = i;
    [...sugBox.children].forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    if (i >= 0) { input.setAttribute('aria-activedescendant', 'hamsi-opt-' + i); sugBox.children[i]?.scrollIntoView?.({ block: 'nearest' }); } else { input.removeAttribute('aria-activedescendant'); }
  }
  function pick(i) {
    const name = sugList[i]; if (!name) { return; }
    suggested = { shown: dash(name), original: name }; input.value = suggested.shown; closeSuggest(); sfx.tick(); submit(false);
  }
  input.addEventListener('keydown', e => {
    if (sugBox.hidden || !sugList.length) { return; }
    const n = sugList.length;
    if (e.key === 'ArrowDown' || (L?.port && e.key === 'ArrowRight' && active >= 0)) { e.preventDefault(); highlight((active + 1) % n); }
    else if (e.key === 'ArrowUp' || (L?.port && e.key === 'ArrowLeft' && active >= 0)) { e.preventDefault(); highlight(active <= 0 ? n - 1 : active - 1); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(active); }
    else if (e.key === 'Escape') { e.preventDefault(); closeSuggest(); }
    else if (e.key === 'Tab') { closeSuggest(); }
  }, opt);
  input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== input) { closeSuggest(); } }, 150), opt);

  // *-*-*-*-*-*-*-*-*-*-*-* the dive *-*-*-*-*-*-*-*-*-*-*-*
  async function start(mode) {
    if (busy || dead) { return; }
    ov.hide(); clearTimeout(revealTimer); clearTimeout(resultTimer); lastBest = null;
    if (mode === 'daily') {
      const saved = loadDaily();
      if (saved) {
        game = saved.game; offset = 0; expiredSent = false; syncHud();
        scene.reset(); scene.restore(game.score); scene.enter(); scene.setBest(best('hamsi', 'daily'));
        if (!game.question) { phase = 'over'; showCard(false); if (game.score >= MAX) { scene.perfect(); } showResult(); return; }
        return next();
      }
    }
    phase = 'load'; setControls(false); showCard(true); setQuestion(T.loading); qn.textContent = T.qn(1); setSay('');
    busy = true;
    try { setGame(await api('start', { mode })); }
    catch (e) { busy = false; return fail(e, () => start(mode)); }
    busy = false;
    scene.reset(); scene.enter(); scene.setBest(best('hamsi', mode)); syncHud();
    next();
  }
  async function next() {
    if (dead || !game) { return; }
    if (!game.question) { return finish(); }
    if (!game.endsAt) {
      phase = 'load'; busy = true;
      try { setGame((await api('begin', { token: game.token })).game); }
      catch (e) { busy = false; return fail(e, next); }
      busy = false;
      if (!game.question) { return finish(); }
    }
    ask();
  }
  function ask() {
    phase = 'ask'; lastSec = -1; showCard(true);
    qn.textContent = T.qn(game.round + 1);
    input.value = ''; suggested = null; setControls(true); setSay('');
    setQuestion(display(game.question.text));
    syncHud(); focusInput(); tick();
  }
  function tick() {
    if (dead) { return; }
    if (phase !== 'ask' || !game?.endsAt) { if (timerLeft !== -1) { timerLeft = -1; drawTimer(25, false); scene.setScared(false); } return; }
    const left = Math.max(0, (game.endsAt - (Date.now() + offset)) / 1000), s = Math.ceil(left);
    if (Math.abs(left - timerLeft) > 0.05) { timerLeft = left; drawTimer(left, true); }
    scene.setScared(left <= 5 && left > 0);
    if (s !== lastSec) { timerSr.textContent = T.timerLabel(s); if (s <= 5 && s > 0 && lastSec !== -1) { sfx.tick(s === 1 ? 7 : 0); } lastSec = s; }
    if (left <= 0 && !expiredSent && !busy && Date.now() > retryAt) { expiredSent = true; submit(true); }
  }
  async function submit(skip) {
    if (phase !== 'ask' || busy || !game) { return; }
    let answer = input.value.trim();
    if (suggested && answer === suggested.shown) { answer = suggested.original; }
    if (!skip && !answer) { setSay(T.empty); nope(); sfx.bump(); focusInput(); return; }
    busy = true; sendBtn.disabled = true; passBtn.disabled = true; closeSuggest();
    const prev = game.results.length;
    try {
      const r = await api('answer', { token: game.token, answer, skip: !!skip });
      setGame(r.game);
      if (game.results.length > prev) { reveal(game.results[prev]); }
      else if (r.correction) {
        // one tap (or enter) accepts the near miss
        suggested = { shown: dash(r.correction), original: r.correction }; input.value = suggested.shown;
        setSay('', [h('button', { class: 'hamsi-fix', type: 'button', lang: 'tr', onclick: () => { input.value = suggested.shown; submit(false); } }, T.fix(suggested.shown))]);
        scene.reject(); sfx.bump(3); input.focus({ preventScroll: true }); input.setSelectionRange(input.value.length, input.value.length);
      } else { setSay(T.wrong); scene.reject(); sfx.wrong(); nope(); input.focus({ preventScroll: true }); input.select(); }
    } catch (e) {
      if (e.status === 404 || e.status === 409) { return fail(e, () => start(game?.mode || 'practice')); }
      setSay(T.net); retryAt = Date.now() + 2000;
    } finally {
      busy = false; expiredSent = false;
      if (phase === 'ask') { sendBtn.disabled = false; passBtn.disabled = false; }
    }
  }
  function reveal(res) {
    phase = 'reveal'; setControls(false);
    const tierName = res.tier >= 0 ? T.tiers[res.tier] : null;
    scene.answer(res, game.score, { tier: tierName, pass: T.passed, timeout: T.timeout });
    if (res.tier >= 0) {
      const chip = h('span', { class: 'hamsi-chip' }, `${tierName} +${res.score}`); chip.style.setProperty('--tc', A.TIER_HEX[res.tier]);
      setSay('', [h('b', { lang: 'tr' }, dash(res.answer)), chip, h('span', { class: 'metres' }, `+${metresFor(res.score)} m`)]);
      if (res.tier >= 3) { sfx.great(res.tier === 4 ? 2 : 0); } else { sfx.good(res.tier * 2); }
    } else {
      setSay('', [h('b', {}, reasonText(res)), h('span', {}, `${T.common}: `, h('span', { lang: 'tr' }, dash(res.common[0])))]);
      if (res.reason === 'Süre doldu') { sfx.lose(5); } else { sfx.back(); }
    }
    syncHud();
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => { if (!dead && phase === 'reveal') { next(); } }, res.tier >= 3 ? 2400 : 1900);
  }
  function finish() {
    phase = 'over'; setControls(false); syncHud(); showCard(false);
    const perfect = game.score >= MAX;
    if (perfect) { scene.perfect(); sfx.win(); }
    report();
    clearTimeout(resultTimer);
    resultTimer = setTimeout(() => { if (!dead && phase === 'over') { showCard(false); showResult(); } }, perfect ? 3200 : 1600);
  }
  function report() {
    if (!game || reported.has(game.id)) { return; }
    reported.add(game.id);
    if (game.mode === 'daily') {
      const saved = loadDaily();
      if (saved?.reported) { lastBest = saved.best || null; return; }
      lastBest = best('hamsi', 'daily', game.score);
      saveDaily({ reported: true, best: lastBest });
    } else { lastBest = best('hamsi', 'practice', game.score); }
    const found = game.results.filter(r => r.tier >= 0).length;
    try { onResult({ game: 'hamsi', mode: game.mode, difficulty: 'tr', score: game.score, result: [game.score, found], players: ['you'] }); } catch (e) { console.error(e); }
  }
  function fail(e, retry) {
    if (dead) { return; }
    phase = 'error'; setControls(false); showCard(false);
    const lost = e?.status === 404 || e?.status === 409;
    if (lost && game?.mode === 'daily') { try { localStorage.removeItem(DAILY_KEY); } catch {} }
    ov.message(T.oops, lost ? T.lost : T.net, [{ label: T.retry, primary: true, onClick: () => { ov.hide(); retry(); } }, { label: T.home, onClick: showTitle }], domCanvas(A.titleArt('sad'), 'hamsi-title-art'));
  }

  // *-*-*-*-*-*-*-*-*-*-*-* cards *-*-*-*-*-*-*-*-*-*-*-*
  function showTitle() {
    clearTimeout(revealTimer); clearTimeout(resultTimer);
    phase = 'title'; setControls(false); showCard(false);
    qn.textContent = T.qn(1); setQuestion(T.ready); setSay('');
    const saved = loadDaily();
    const dailyDesc = saved ? (saved.game.question ? T.dailyResume(saved.game.results.length + 1) : T.dailyDone(saved.game.score)) : T.dailyDesc;
    const art = domCanvas(A.titleArt('happy'), 'hamsi-title-art');
    const note = [lang === 'tr' ? '' : T.turkish, inRoom() ? T.room : ''].filter(Boolean).join(' ');
    ov.title({
      title: T.title, tagline: T.tagline, art, note: note || null, keys: T.rules,
      modes: [{ id: 'daily', label: T.daily, desc: dailyDesc, icon: '★' }, { id: 'practice', label: T.practice, desc: T.practiceDesc, icon: '~' }],
      selected: saved && !saved.game.question ? 'practice' : 'daily', onStart: mode => start(mode)
    });
  }
  function showResult() {
    if (dead || !game) { return; }
    phase = 'over'; showCard(false);
    const results = game.results, perfect = game.score >= MAX, deepest = results.reduce((m, r) => Math.max(m, r.tier), -1);
    const art = domCanvas(A.profileArt(results, { perfect }), 'hamsi-profile');
    const b = lastBest || { prev: best('hamsi', game.mode), isBest: false };
    ov.result({
      art, title: game.mode === 'daily' ? T.resultDaily : T.resultPractice, score: game.score,
      label: perfect ? T.perfect : T.label(deepest >= 0 ? T.tiers[deepest] : null),
      best: b.isBest || !b.prev ? null : b.prev, isBest: !!b.isBest, lines: [],
      onAgain: () => start('practice'), againLabel: game.mode === 'daily' ? T.againDaily : T.againPractice, onQuit: onQuit ? () => onQuit() : null
    });
    const panel = ov.el.querySelector('.px-panel'); panel?.classList.add('hamsi-wide');
    const list = h('ol', { class: 'hamsi-answers', 'aria-label': T.log }, ...results.map((r, i) => {
      const chip = h('span', { class: 'hamsi-chip' }, r.tier >= 0 ? `${T.tiers[r.tier]} +${r.score}` : '0');
      chip.style.setProperty('--tc', r.tier >= 0 ? A.TIER_HEX[r.tier] : '#a3a0b2');
      const more = h('small', { class: 'more', lang: 'tr' }, h('em', {}, T.common + ': '), r.common.slice(0, 3).map(dash).join(', '), '. ', h('em', {}, T.rare + ': '), r.rare.slice(-2).reverse().map(dash).join(', '));
      return h('li', {}, h('span', { class: 'n' }, String(i + 1)), h('span', {}, h('span', { class: 'q', lang: 'tr' }, display(r.question)), h('b', { class: 'a' + (r.tier >= 0 ? '' : ' miss'), lang: 'tr' }, r.answer ? dash(r.answer) : reasonText(r))), chip, more);
    }));
    if (!panel) { return; }
    if (!root.classList.contains('port') && root.clientWidth >= 760) {
      panel.replaceChildren(h('div', { class: 'hamsi-sum' }, ...Array.from(panel.childNodes)), list);
      panel.classList.add('two');
      list.style.maxHeight = Math.max(220, root.clientHeight - 96) + 'px';
    } else { panel.querySelector('.px-actions')?.after(list); }
  }

  // *-*-*-*-*-*-*-*-*-*-*-* the bottle letter *-*-*-*-*-*-*-*-*-*-*-*
  let letterTimer = 0;
  function placeLetter() {
    const p = scene.points(); if (!L || !p) { return; }
    const r = root.getBoundingClientRect(), bx = L.ox + p.bottle[0] * L.s, by = L.oy + p.bottle[1] * L.s;
    // up into the sky above the bottle when there is room, so the question stays readable
    const up = by - letter.offsetHeight - 14, top = up >= L.hudBottom - 6 ? up : by + 24;
    letter.style.left = Math.round(clamp(bx - 40, 8, r.width - letter.offsetWidth - 8)) + 'px';
    letter.style.top = Math.round(clamp(top, 8, r.height - letter.offsetHeight - 8)) + 'px';
  }
  function showLetter() {
    noteIndex = (noteIndex + 1) % T.notes.length;
    letter.replaceChildren(h('span', { lang: lang === 'tr' ? 'tr' : 'en' }, T.notes[noteIndex]));
    letter.hidden = false; placeLetter(); sfx.open();
    clearTimeout(letterTimer); letterTimer = setTimeout(() => { letter.hidden = true; }, 7000);
  }
  letter.addEventListener('pointerdown', () => { letter.hidden = true; }, opt);

  // *-*-*-*-*-*-*-*-*-*-*-* input *-*-*-*-*-*-*-*-*-*-*-*
  strip.addEventListener('submit', e => { e.preventDefault(); submit(false); }, opt);
  passBtn.addEventListener('click', () => { sfx.click(); submit(true); }, opt);
  input.addEventListener('input', () => { if (phase === 'ask' && say.textContent && !(suggested && input.value.trim() === suggested.shown)) { setSay(''); } querySuggest(); }, opt);
  const artAt = e => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / (r.width / cv.width)), Math.floor((e.clientY - r.top) / (r.height / cv.height))]; };
  let pointerTimer = 0;
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { scene.pointer(...artAt(e)); } }, opt);
  cv.addEventListener('pointerleave', () => scene.pointer(null), opt);
  cv.addEventListener('pointerdown', e => {
    const [x, y] = artAt(e);
    scene.pointer(x, y);
    if (e.pointerType !== 'mouse') { clearTimeout(pointerTimer); pointerTimer = setTimeout(() => scene.pointer(null), 700); }
    if (scene.tap(x, y) === 'bottle') { showLetter(); }
  }, opt);
  // typing anywhere goes into the answer strip
  window.addEventListener('keydown', e => {
    if (dead || phase !== 'ask' || ov.open || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) { return; }
    if (e.target === input || e.target?.closest?.('input,textarea,select,[contenteditable="true"],button')) { return; }
    if (!root.isConnected || root.offsetParent === null) { return; }
    if (e.key.length === 1) { input.focus({ preventScroll: true }); }
  }, opt);

  // *-*-*-*-*-*-*-*-*-*-*-* loop *-*-*-*-*-*-*-*-*-*-*-*
  let raf = 0, last = performance.now(), shownMetres = -1;
  function frame(t) {
    if (dead) { return; }
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
    if (paused || document.hidden || !scene.ready) { return; }
    tick();
    scene.update(dt);
    scene.draw(ctx);
    const m = scene.metres();
    if (m !== shownMetres) { shownMetres = m; depthValue.textContent = String(m); }
  }
  // the server clock keeps running when frames stop (hidden tab, a menu over the stage)
  const clock = setInterval(tick, 250);
  if (typeof navigator !== 'undefined' && navigator.webdriver) { root.hamsiState = () => ({ phase, game, scene: scene.state }); root.hamsiPoints = () => scene.points(); }

  layout(); drawTimer(25, false);
  if (initialState && validGame(initialState.game) && initialState.game.mode === 'practice' && initialState.game.question) {
    game = initialState.game; offset = 0; syncHud(); scene.restore(game.score); scene.enter(); scene.setBest(best('hamsi', 'practice'));
    next();
  } else { showTitle(); }
  raf = requestAnimationFrame(frame);

  return {
    destroy() { dead = true; cancelAnimationFrame(raf); clearInterval(clock); clearTimeout(revealTimer); clearTimeout(resultTimer); clearTimeout(letterTimer); clearTimeout(pointerTimer); closeSuggest(); abort.abort(); ro?.disconnect(); ov.hide(); container.replaceChildren(); },
    // No pause card: the 25 second clock is the server's and cannot stop. Pausing only rests the drawing.
    pause() { paused = true; },
    resume() { paused = false; last = performance.now(); tick(); },
    snapshot() { return game && game.mode === 'practice' && game.question && phase !== 'title' ? { game: structuredClone(game) } : null; }
  };
}
