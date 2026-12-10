// hamsi: the daily Turkish trivia dive from hamsilyon, inside a glass fanus. Seven questions,
// any answer from the list, rarer answers send the little hamsi deeper. The server owns the run
// (a signed token) and the 25 second clock (api/hamsi/[action].js); this adapter draws and asks.
// Solo only for now: in a room everyone dives on their own.
import { crisp, reducedMotion } from '../common/pixel.js';
import { sfx } from '../common/sfx.js';
import { overlay, best, theme, h } from '../common/screens.js';
import * as A from './art.js';
import { createScene } from './scene.js';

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
    placeholder: 'cevabın', send: 'gönder', pass: 'pas', answerLabel: 'cevabın', keysLabel: 'türkçe harfler',
    empty: 'bir cevap yaz ya da pas geç.', wrong: 'bu cevap listede yok. başka bir cevap dene.', correction: c => `"${c}" mı demek istedin? öyleyse tekrar gönder.`,
    timeout: 'süre doldu', passed: 'pas', tiers: ['kıyı', 'açık deniz', 'derin su', 'dip dalgası', 'hamsilyon'],
    points: 'puan', modeDaily: 'günün dalışı', modePractice: 'alıştırma', dive: n => `#${n}`,
    resultDaily: 'günün dalışı', resultPractice: 'alıştırma dalışı', perfect: 'tam puan! sandık açıldı.',
    label: t => t ? `700 üzerinden. en derin cevabın ${t}.` : '700 üzerinden. hamsi bu sefer yüzeyde kaldı.',
    againDaily: 'alıştırma', againPractice: 'bir dalış daha', common: 'en çok söylenen', rare: 'en nadir',
    net: 'bağlantı koptu. tekrar dene.', lost: 'bu dalış artık açılamıyor. yenisini başlat.', retry: 'tekrar dene', home: 'başa dön', oops: 'olmadı',
    pips: (d, n) => `${n} sorudan ${d} tanesi bitti`, timerLabel: s => `${s} saniye`, log: 'bu dalıştaki cevapların',
    notes: ["karadeniz'in 150 metreden derini oksijensizdir, orada balık yaşamaz.", 'hamsi sürüyle yüzer. bu oyunda sürüden ayrılan kazanır.', 'en derin tüplü dalış 332 metre. sen yazarak daha derine iniyorsun.', 'dipteki sandık yalnız tam puanla açılır.', 'ahtapotu rahatsız etme, mürekkep atar.', 'martı simit sever. sende simit yok.'],
    aria: 'hamsi: fanusta günlük dalış'
  },
  en: {
    title: 'hamsi', tagline: 'seven questions a day. the answer everyone thinks of barely moves the little anchovy; a rare one sends it deep.',
    daily: "today's dive", dailyDesc: 'the same 7 questions for everyone, one dive a day.', dailyResume: n => `half done, question ${n} / 7. pick it up again.`, dailyDone: p => `you dove today: ${p} points. see the result.`,
    practice: 'practice', practiceDesc: 'seven fresh questions, as often as you like.',
    rules: '25 seconds a question. the clock runs on the server, so there is no pause mid-question. a pass floats the hamsi up.',
    room: 'solo for now: everyone in the room dives on their own.', turkish: 'a turkish-language dive: questions and answers are in turkish. ş ğ ı are optional, sisli finds şişli.',
    qn: n => `question ${n} / 7`, ready: "today's questions are waiting.", loading: 'getting ready to dive.',
    placeholder: 'cevabın (your answer)', send: 'send', pass: 'pass', answerLabel: 'your answer', keysLabel: 'turkish letters',
    empty: 'type an answer or pass.', wrong: 'not on the list. try another one.', correction: c => `did you mean "${c}"? send it again.`,
    timeout: 'time!', passed: 'pass', tiers: ['shore', 'open sea', 'deep water', 'undertow', 'hamsilyon'],
    points: 'points', modeDaily: "today's dive", modePractice: 'practice', dive: n => `#${n}`,
    resultDaily: "today's dive", resultPractice: 'practice dive', perfect: 'a perfect dive! the chest is open.',
    label: t => t ? `out of 700. your deepest answer: ${t}.` : 'out of 700. the hamsi stayed near the surface this time.',
    againDaily: 'practice', againPractice: 'dive again', common: 'most said', rare: 'rarest',
    net: 'the connection dropped. try again.', lost: 'this dive can no longer be opened. start a new one.', retry: 'try again', home: 'back', oops: 'oops',
    pips: (d, n) => `${d} of ${n} questions done`, timerLabel: s => `${s} seconds`, log: 'your answers this dive',
    notes: ['below 150 metres the black sea has no oxygen. no fish live there.', 'anchovies swim in schools. here, leaving the school wins.', 'the deepest scuba dive is 332 metres. you go deeper by typing.', 'the chest at the bottom opens only for a perfect dive.', "don't poke the octopus. it squirts ink.", 'the gull loves simit. you have no simit.'],
    aria: 'hamsi: a daily dive in a fishbowl'
  }
};

const CSS = `
.hamsi{position:absolute;inset:0;overflow:hidden;background:#2c1b45;color:var(--cr0);-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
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
.hamsi-desk{position:absolute;display:flex;flex-direction:column;gap:calc(var(--u)*3);z-index:2;min-height:0}
.hamsi-tag{position:relative;flex:none;display:flex;flex-direction:column;background:var(--cr1);color:var(--wd0);padding:calc(var(--u)*4) calc(var(--u)*13) calc(var(--u)*4) calc(var(--u)*6);
  clip-path:polygon(0 var(--u),var(--u) var(--u),var(--u) 0,calc(100% - var(--u)*5) 0,calc(100% - var(--u)*5) var(--u),calc(100% - var(--u)*4) var(--u),calc(100% - var(--u)*4) calc(var(--u)*2),calc(100% - var(--u)*3) calc(var(--u)*2),calc(100% - var(--u)*3) calc(var(--u)*3),calc(100% - var(--u)*2) calc(var(--u)*3),calc(100% - var(--u)*2) calc(var(--u)*4),calc(100% - var(--u)) calc(var(--u)*4),calc(100% - var(--u)) calc(var(--u)*5),100% calc(var(--u)*5),100% calc(100% - var(--u)*5),calc(100% - var(--u)) calc(100% - var(--u)*5),calc(100% - var(--u)) calc(100% - var(--u)*4),calc(100% - var(--u)*2) calc(100% - var(--u)*4),calc(100% - var(--u)*2) calc(100% - var(--u)*3),calc(100% - var(--u)*3) calc(100% - var(--u)*3),calc(100% - var(--u)*3) calc(100% - var(--u)*2),calc(100% - var(--u)*4) calc(100% - var(--u)*2),calc(100% - var(--u)*4) calc(100% - var(--u)),calc(100% - var(--u)*5) calc(100% - var(--u)),calc(100% - var(--u)*5) 100%,var(--u) 100%,var(--u) calc(100% - var(--u)),0 calc(100% - var(--u)));
  box-shadow:inset 0 calc(var(--u)*-2) 0 var(--cr2),inset 0 var(--u) 0 var(--cr0)}
.hamsi-tag::before{content:'';position:absolute;right:calc(var(--u)*5);top:50%;width:calc(var(--u)*4);height:calc(var(--u)*4);margin-top:calc(var(--u)*-2);background:#2c1b45;box-shadow:0 0 0 var(--u) var(--go3),0 0 0 calc(var(--u)*2) var(--go1)}
.hamsi-tag::after{content:'';position:absolute;inset:auto calc(var(--u)*9) calc(var(--u)*3) calc(var(--u)*6);height:var(--u);background:repeating-linear-gradient(90deg,var(--cr2) 0 calc(var(--u)*2),transparent 0 calc(var(--u)*4))}
.hamsi.port .hamsi-tag{padding:calc(var(--u)*4) calc(var(--u)*5) calc(var(--u)*9)}
.hamsi.port .hamsi-tag::before{right:auto;left:50%;top:auto;bottom:calc(var(--u)*3);margin:0 0 0 calc(var(--u)*-2)}
.hamsi.port .hamsi-tag::after{display:none}
.hamsi-qn{font-size:18px;line-height:1;color:var(--wd2);margin-bottom:calc(var(--u)*2)}
.hamsi-q{margin:0;flex:1;min-height:0;overflow:hidden;line-height:1.05;font-size:30px;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text}
.hamsi-strip{display:flex;gap:calc(var(--u)*2);align-items:stretch;flex:none;margin:0}
.hamsi-input{flex:1;min-width:0;font:inherit;font-size:28px;line-height:1;color:var(--cr0);background:var(--ink0);border:0;border-radius:0;padding:calc(var(--u)*3) calc(var(--u)*4) calc(var(--u)*4);clip-path:var(--step);min-height:52px;caret-color:var(--go4);
  box-shadow:inset 0 0 0 var(--u) var(--ink2),inset 0 calc(var(--u)*2) 0 var(--u) var(--ink1);user-select:text;-webkit-user-select:text}
.hamsi-input:focus{outline:none;box-shadow:inset 0 0 0 calc(var(--u)*2) var(--go3),inset 0 calc(var(--u)*3) 0 calc(var(--u)*2) var(--ink1)}
.hamsi-input::placeholder{color:var(--cr2);opacity:.5}
.hamsi-input:disabled{opacity:.6}
.hamsi-strip .px-btn{font-size:22px;min-height:52px}
.hamsi-strip.nope{animation:hamsi-nope .36s steps(6)}
@keyframes hamsi-nope{20%{transform:translateX(-6px)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}}
.hamsi-keys{display:flex;gap:calc(var(--u)*1.5);flex:none}
.hamsi-keys[hidden]{display:none}
.hamsi-keys .px-btn{font-size:20px;min-height:36px;min-width:40px;padding:calc(var(--u)*1) calc(var(--u)*3) calc(var(--u)*2)}
.hamsi-say{margin:0;min-height:1.15em;font-size:21px;line-height:1.15;color:var(--cr1);text-shadow:0 2px 0 var(--ink0);flex:none}
.hamsi-say b{font-weight:400;color:var(--cr0)}
.hamsi-chip{display:inline-block;background:var(--tc,var(--mt3));color:var(--ink1);padding:0 calc(var(--u)*2) calc(var(--u)*.7);clip-path:var(--step);font-size:18px;line-height:1.2;text-shadow:none;white-space:nowrap}
.hamsi-log{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:calc(var(--u)*1.5);overflow:hidden;min-height:0;flex:1 1 auto}
.hamsi-log li{display:flex;align-items:center;gap:calc(var(--u)*2.5);font-size:19px;line-height:1.1;background:rgba(23,19,31,.62);padding:calc(var(--u)*.7) calc(var(--u)*3) calc(var(--u)*1.2);clip-path:var(--step);flex:none}
.hamsi-log.tight{gap:2px}.hamsi-log.tight li{font-size:16px;padding:1px calc(var(--u)*2) 2px}
.hamsi-log li i{width:calc(var(--u)*3);height:calc(var(--u)*3);background:var(--tc);flex:none}
.hamsi-log li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hamsi-log li b{font-weight:400;color:var(--tc);white-space:nowrap}
.hamsi-log li.miss span{color:var(--cr2)}
.hamsi.port .hamsi-log{display:none}
.hamsi.port .hamsi-say{min-height:2.3em}
.hamsi.port .hamsi-log li{font-size:17px;padding:calc(var(--u)*.5) calc(var(--u)*2) calc(var(--u)*1);max-width:calc(50% - var(--u))}
.hamsi-log em{font-style:normal}.hamsi.port .hamsi-log .tn{display:none}
.hamsi.port .hamsi-tag::before{display:none}
.hamsi-letter{position:absolute;z-index:4;max-width:min(320px,80%);background:var(--cr1);color:var(--wd0);padding:calc(var(--u)*4) calc(var(--u)*5);clip-path:var(--step2);font-size:21px;line-height:1.15;
  box-shadow:inset 0 calc(var(--u)*-2) 0 var(--cr2),inset calc(var(--u)*2) 0 0 var(--cr0);animation:px-fade .2s steps(3)}
.hamsi-letter[hidden]{display:none}
.hamsi-letter small{display:block;color:var(--wd2);font-size:16px;margin-top:calc(var(--u)*2)}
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
}
@media (prefers-reduced-motion:reduce){.hamsi-pips i.now,.hamsi-strip.nope,.hamsi-letter{animation:none}}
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
const dash = v => String(v ?? '').replace(/[\u2014\u2013]/g, '-');
function validGame(g) { return g && typeof g === 'object' && typeof g.token === 'string' && Array.isArray(g.results) && (g.mode === 'daily' || g.mode === 'practice') && typeof g.score === 'number'; }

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
  const scoreValue = h('b', {}, '0');
  const scorePlate = h('span', { class: 'px-plate hamsi-score', 'aria-live': 'polite' }, h('span', {}, T.points), scoreValue, h('small', {}, '/' + MAX));
  const hud = h('div', { class: 'hamsi-hud' }, modePlate, pips, h('span', { class: 'hamsi-sp' }), scorePlate);
  const qn = h('span', { class: 'hamsi-qn' }, T.qn(1));
  const q = h('p', { class: 'hamsi-q', id: 'hamsi-question', lang: 'tr' }, T.ready);
  const tag = h('div', { class: 'hamsi-tag', role: 'group', 'aria-labelledby': 'hamsi-question' }, qn, q);
  const input = h('input', { class: 'hamsi-input', id: 'hamsi-answer', type: 'text', lang: 'tr', inputmode: 'text', enterkeyhint: 'send', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '100', placeholder: T.placeholder, 'aria-label': T.answerLabel, 'aria-describedby': 'hamsi-question', disabled: true });
  const sendBtn = h('button', { class: 'px-btn primary', type: 'submit', id: 'hamsi-send', disabled: true }, T.send);
  const passBtn = h('button', { class: 'px-btn', type: 'button', id: 'hamsi-pass', disabled: true }, T.pass);
  const strip = h('form', { class: 'hamsi-strip', autocomplete: 'off', novalidate: true }, input, sendBtn, passBtn);
  const keys = h('div', { class: 'hamsi-keys', role: 'group', 'aria-label': T.keysLabel, hidden: !fine || lang === 'tr' },
    ...['ç', 'ğ', 'ı', 'ö', 'ş', 'ü'].map(ch => h('button', { class: 'px-btn small', type: 'button', tabindex: '-1', 'aria-label': ch, onpointerdown: e => e.preventDefault(), onclick: () => typeChar(ch) }, ch)));
  const say = h('p', { class: 'hamsi-say', 'aria-live': 'polite' });
  const log = h('ol', { class: 'hamsi-log', 'aria-label': T.log });
  const desk = h('div', { class: 'hamsi-desk' }, tag, strip, keys, say, log);
  const letter = h('div', { class: 'hamsi-letter', hidden: true, role: 'note' });
  const timerSr = h('span', { class: 'hamsi-sr', role: 'timer', 'aria-live': 'off' });
  const root = h('div', { class: 'hamsi' }, h('style', {}, CSS), cv, hud, desk, letter, timerSr);
  theme(root, th || ['#1a2550', '#2a3f7a', '#4767ad', '#7a9ddb', '#bcd5f5']);
  container.replaceChildren(root);
  const ctx = crisp(cv.getContext('2d'));
  const ov = overlay(root, { lang });

  // *-*-*-*-*-*-*-*-*-*-*-* sound *-*-*-*-*-*-*-*-*-*-*-*
  const lastSound = new Map();
  const sound = name => {
    const now = performance.now(); if (now - (lastSound.get(name) || 0) < 110) { return; } lastSound.set(name, now);
    ({ splash: () => sfx.open(), gull: () => { sfx.pop(9); setTimeout(() => !dead && sfx.pop(12), 90); }, ink: () => sfx.bump(-6), drop: () => sfx.place(-4), thud: () => sfx.bump(-9), grow: () => sfx.tick(7), flake: () => sfx.tick(3), gulp: () => sfx.eat(4), pop: () => sfx.pop(10) })[name]?.();
  };
  const scene = createScene({ sound, still });

  // *-*-*-*-*-*-*-*-*-*-*-* layout *-*-*-*-*-*-*-*-*-*-*-*
  // One canvas fills the cabinet screen at a whole number of device pixels per art pixel. The
  // tag, the strip and the log are real HTML laid over the wall; the bowl takes the rest.
  let L = null;
  function layout() {
    const r = root.getBoundingClientRect(), W = r.width, H = r.height;
    if (W < 60 || H < 60) { return; }
    const dpr = window.devicePixelRatio || 1, bw = Math.round(W * dpr), bh = Math.round(H * dpr), port = H > W * 1.05;
    const night = istanbulNight();
    root.classList.toggle('port', port); root.classList.toggle('tall', H >= 760);
    let k = 1;
    for (let i = 12; i >= 1; i--) { if (port ? Math.floor(bw / i) >= 160 : Math.floor(bh / i) >= 176) { k = i; break; } }
    const s = k / dpr, NW = Math.floor(bw / k), NH = Math.floor(bh / k);
    const ox = Math.floor((bw - NW * k) / 2) / dpr, oy = Math.floor((bh - NH * k) / 2) / dpr;
    cv.width = NW; cv.height = NH; crisp(ctx);
    Object.assign(cv.style, { width: NW * s + 'px', height: NH * s + 'px', left: ox + 'px', top: oy + 'px' });
    const pad = port ? 8 : 12;
    Object.assign(hud.style, { left: pad + 'px', right: pad + 'px', top: pad + 'px' });
    const hudBottom = pad + Math.max(44, hud.offsetHeight) + (port ? 6 : 10);
    const toA = v => v / s, ax = v => Math.round(toA(v - ox)), ay = v => Math.round(toA(v - oy));
    const G = { NW, NH, port, scale: s };
    if (!port) {
      const colW = Math.round(clamp(W * 0.31, 250, 440));
      Object.assign(desk.style, { left: pad + 'px', top: hudBottom + 'px', width: colW + 'px', right: 'auto', bottom: pad + 'px', height: 'auto' });
      tag.style.height = Math.round(clamp(Math.min(H * 0.27, clamp(W * 0.027, 22, 36) * 3.4 + 58), 112, 200)) + 'px';
      const hudA = ay(hudBottom) - 2, leftA = ax(pad + colW + 14);
      G.tableY = Math.round(NH * 0.8); G.tableFront = Math.round(NH * 0.9);
      const baseY = G.tableY + Math.round((G.tableFront - G.tableY) * 0.45), tubeW = 9, gap = Math.max(6, Math.round(toA(16)));
      const availW = NW - leftA - gap * 3 - tubeW - 4;
      const R = Math.floor(clamp(Math.min((baseY - hudA - 14) / 1.68, availW / 2), 34, 170));
      const extra = Math.max(0, availW - 2 * R);
      const cx = leftA + gap + R + Math.round(Math.min(extra * 0.22, 26)), cy = baseY - Math.round(R * 0.92);
      G.bowl = A.bowlGeom(cx, cy, R);
      const tx = cx + R + gap;
      G.tube = { x: tx, top: G.bowl.waterY, bottom: baseY + 1, w: tubeW, label: R >= 96 ? 2 : 1 };
      // the window sits behind the bowl's right shoulder, so the fanus stands in front of the night sea
      const x0 = Math.max(cx + Math.round(R * 0.25), tx - 70), x1 = NW - 6 - Math.max(5, Math.round(Math.min(NW - x0, 130) * 0.17));
      if (x1 - x0 >= 40) {
        const ww = Math.min(x1 - x0, 130), wh = Math.min(Math.round(ww * 0.8), G.tableY - hudA - 34);
        if (wh >= 30) { G.win = { x: x1 - ww, y: hudA + 10, w: ww, h: wh }; }
      }
      G.bottle = tx + tubeW + 8 + A.BOTTLE_W < NW - 4 ? { x: tx + tubeW + 8, y: G.tableY + Math.round((G.tableFront - G.tableY) * 0.75) } : { x: cx - Math.round(R * 0.55) - A.BOTTLE_W, y: G.tableFront - 1 };
      const tr = { right: pad + colW, top: hudBottom, h: parseFloat(tag.style.height) };
      G.anchor = { x: ax(tr.right - 4), y: ay(tr.top + tr.h / 2) };
    } else {
      Object.assign(desk.style, { left: pad + 'px', right: pad + 'px', top: hudBottom + 'px', width: 'auto', bottom: 'auto', height: 'auto' });
      tag.style.height = Math.round(clamp(clamp(W * 0.07, 20, 28) * 2.9 + 50, 96, 150)) + 'px';
      const deskBottom = hudBottom + desk.offsetHeight;
      const topA = ay(deskBottom) + 4;
      G.tableY = NH - Math.max(14, Math.round(NH * 0.1)); G.tableFront = NH - Math.max(6, Math.round(NH * 0.045));
      const baseY = G.tableY + Math.round((G.tableFront - G.tableY) * 0.5), tubeW = 9, gap = 5;
      const R = Math.floor(clamp(Math.min((baseY - topA - 14) / 1.68, (NW - tubeW - gap * 2 - 10) / 2), 30, 150));
      const cx = Math.round((NW - tubeW - gap * 2) / 2), cy = baseY - Math.round(R * 0.92);
      G.bowl = A.bowlGeom(cx, cy, R);
      G.tube = { x: Math.min(NW - tubeW - 3, cx + R + gap), top: G.bowl.waterY, bottom: baseY + 1, w: tubeW, label: 1 };
      G.bottle = { x: Math.max(2, cx - Math.round(R * 0.58) - A.BOTTLE_W), y: G.tableFront - 1 };
      G.anchor = null;
      const slack = G.bowl.lipY - 14 - topA;
      if (slack >= 34) {
        const ww = Math.min(NW - 40, 120), bottom = G.bowl.lipY + Math.round(R * 0.45), wh = Math.min(bottom - topA - 12, Math.round(ww * 1.05));
        G.win = { x: Math.round((NW - ww) / 2), y: bottom - wh, w: ww, h: wh };
      }
    }
    L = { s, ox, oy, G };
    fitQuestion();
    // the tag and desk can move without the canvas changing size, so the scene is always rebuilt
    scene.layout(G, { night });
    if (!letter.hidden) { placeLetter(); }
  }
  function fitQuestion() {
    const port = root.classList.contains('port'), r = root.getBoundingClientRect();
    let size = Math.round(port ? clamp(r.width * 0.07, 20, 28) : clamp(r.width * 0.027, 22, 36));
    q.style.fontSize = size + 'px';
    for (let i = 0; i < 12 && size > 15 && (q.scrollHeight > q.clientHeight + 1); i++) { size -= 2; q.style.fontSize = size + 'px'; }
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => layout()) : null;
  ro?.observe(root);
  window.addEventListener('resize', layout, opt);

  // *-*-*-*-*-*-*-*-*-*-*-* state *-*-*-*-*-*-*-*-*-*-*-*
  let game = null, phase = 'title', offset = 0, busy = false, expiredSent = false, retryAt = 0, dead = false, paused = false;
  let suggested = null, revealTimer = 0, resultTimer = 0, lastSec = -1, lastBest = null, noteIndex = Math.floor(Math.random() * T.notes.length);
  const reported = new Set();

  function loadDaily() { try { const v = JSON.parse(localStorage.getItem(DAILY_KEY) || 'null'); return v && v.day === today() && validGame(v.game) ? v : null; } catch { return null; } }
  function saveDaily(extra = {}) {
    if (game?.mode !== 'daily') { return; }
    try { const prev = loadDaily(); localStorage.setItem(DAILY_KEY, JSON.stringify({ day: game.day, game, reported: !!prev?.reported && prev.game.id === game.id, best: prev?.best || null, ...extra })); } catch {}
  }
  async function api(action, body) {
    const res = await fetch(API + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), cache: 'no-store', credentials: 'same-origin' });
    let data = null; try { data = await res.json(); } catch {}
    if (!res.ok || !data) { const e = new Error(data?.error || 'network'); e.status = res.status; throw e; }
    return data;
  }
  function setGame(v) {
    game = v; offset = typeof v.now === 'number' ? v.now - Date.now() : 0; expiredSent = false;
    saveDaily(); syncHud();
  }

  // *-*-*-*-*-*-*-*-*-*-*-* HUD, log, feedback *-*-*-*-*-*-*-*-*-*-*-*
  function syncHud() {
    const res = game?.results || [], mode = game?.mode || 'daily';
    modeName.textContent = mode === 'daily' ? T.modeDaily : T.modePractice;
    modeSub.textContent = mode === 'daily' && game?.day ? T.dive(diveNumber(game.day)) : '';
    scoreValue.textContent = String(game?.score || 0);
    pips.replaceChildren(...Array.from({ length: 7 }, (_, i) => {
      const r = res[i], el = h('i', { class: r ? (r.tier >= 0 ? 'done' : 'miss') : i === res.length && phase === 'ask' ? 'now' : '' });
      if (r && r.tier >= 0) { el.style.setProperty('--tc', A.TIER_HEX[r.tier]); }
      return el;
    }));
    pips.setAttribute('aria-label', T.pips(res.length, 7));
  }
  function renderLog() {
    const res = game?.results || [];
    log.replaceChildren(...res.map((r, i) => {
      const li = h('li', { class: r.tier >= 0 ? '' : 'miss' }, h('i', { 'aria-hidden': 'true' }), h('span', { lang: 'tr' }, `${i + 1}. ${r.answer ? dash(r.answer) : reasonText(r)}`), h('b', {}, r.tier >= 0 ? h('em', { class: 'tn' }, T.tiers[r.tier] + ' ') : null, r.tier >= 0 ? `+${r.score}` : '0'));
      li.style.setProperty('--tc', r.tier >= 0 ? A.TIER_HEX[r.tier] : '#737084');
      return li;
    }));
    log.classList.remove('tight');
    if (log.scrollHeight > log.clientHeight + 1) { log.classList.add('tight'); }
  }
  const reasonText = r => r.reason === 'Süre doldu' ? T.timeout : T.passed;
  function setSay(msg, nodes = null) { say.replaceChildren(...(nodes || (msg ? [msg] : []))); }
  function nope() { strip.classList.remove('nope'); void strip.offsetWidth; if (!still) { strip.classList.add('nope'); } }
  function setControls(on) { input.disabled = !on; sendBtn.disabled = !on; passBtn.disabled = !on; for (const b of keys.children) { b.disabled = !on; } }
  function focusInput() { if (!input.disabled && !ov.open) { input.focus({ preventScroll: true }); } }
  function typeChar(ch) {
    if (input.disabled) { return; }
    const a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a;
    input.setRangeText(ch, a, b, 'end'); input.focus({ preventScroll: true }); sfx.tick();
  }
  function setQuestion(text) { q.textContent = text; fitQuestion(); }

  // *-*-*-*-*-*-*-*-*-*-*-* the dive *-*-*-*-*-*-*-*-*-*-*-*
  async function start(mode) {
    if (busy || dead) { return; }
    ov.hide(); clearTimeout(revealTimer); clearTimeout(resultTimer); lastBest = null;
    if (mode === 'daily') {
      const saved = loadDaily();
      if (saved) {
        game = saved.game; offset = 0; expiredSent = false; syncHud(); renderLog();
        scene.reset(); scene.restore(game.score); scene.enter(); scene.setBest(best('hamsi', 'daily'));
        if (!game.question) { phase = 'over'; scene.setTimer(false, 25); if (game.score >= MAX) { scene.perfect(); } showResult(); return; }
        return next();
      }
    }
    phase = 'load'; setControls(false); setQuestion(T.loading); qn.textContent = T.qn(1); setSay('');
    busy = true;
    try { setGame(await api('start', { mode })); }
    catch (e) { busy = false; return fail(e, () => start(mode)); }
    busy = false;
    scene.reset(); scene.enter(); scene.setBest(best('hamsi', mode)); renderLog(); syncHud();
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
    phase = 'ask'; lastSec = -1;
    qn.textContent = T.qn(game.round + 1);
    setQuestion(display(game.question.text));
    input.value = ''; suggested = null; setControls(true); setSay('');
    syncHud(); focusInput(); tick();
  }
  function tick() {
    if (dead) { return; }
    if (phase !== 'ask' || !game?.endsAt) { scene.setTimer(false, 25); return; }
    const left = Math.max(0, (game.endsAt - (Date.now() + offset)) / 1000), sec = Math.ceil(left);
    scene.setTimer(true, left, 25);
    if (sec !== lastSec) { timerSr.textContent = T.timerLabel(sec); if (sec <= 5 && sec > 0 && lastSec !== -1) { sfx.tick(sec === 1 ? 7 : 0); } lastSec = sec; }
    if (left <= 0 && !expiredSent && !busy && Date.now() > retryAt) { expiredSent = true; submit(true); }
  }
  async function submit(skip) {
    if (phase !== 'ask' || busy || !game) { return; }
    let answer = input.value.trim();
    if (suggested && answer === suggested.shown) { answer = suggested.original; }
    if (!skip && !answer) { setSay(T.empty); nope(); sfx.bump(); focusInput(); return; }
    busy = true; sendBtn.disabled = true; passBtn.disabled = true;
    const prev = game.results.length;
    try {
      const r = await api('answer', { token: game.token, answer, skip: !!skip });
      setGame(r.game);
      if (game.results.length > prev) { reveal(game.results[prev]); }
      else if (r.correction) { suggested = { shown: dash(r.correction), original: r.correction }; input.value = suggested.shown; setSay(T.correction(suggested.shown)); scene.reject(); sfx.bump(3); input.focus({ preventScroll: true }); input.setSelectionRange(input.value.length, input.value.length); }
      else { setSay(T.wrong); scene.reject(); sfx.wrong(); nope(); input.focus({ preventScroll: true }); input.select(); }
    } catch (e) {
      if (e.status === 404 || e.status === 409) { return fail(e, () => start(game?.mode || 'practice')); }
      setSay(T.net); retryAt = Date.now() + 2000;
    } finally {
      busy = false; expiredSent = false;
      if (phase === 'ask') { sendBtn.disabled = false; passBtn.disabled = false; }
    }
  }
  function reveal(res) {
    phase = 'reveal'; setControls(false); scene.setTimer(false, 25);
    const tierName = res.tier >= 0 ? T.tiers[res.tier] : null;
    scene.answer(res, game.score, { tier: tierName, pass: T.passed, timeout: T.timeout });
    if (res.tier >= 0) {
      const chip = h('span', { class: 'hamsi-chip' }, `${tierName} +${res.score}`); chip.style.setProperty('--tc', A.TIER_HEX[res.tier]);
      setSay('', [h('b', { lang: 'tr' }, dash(res.answer)), ' ', chip]);
      if (res.tier >= 3) { sfx.great(res.tier === 4 ? 2 : 0); } else { sfx.good(res.tier * 2); }
    } else {
      setSay('', [h('b', {}, reasonText(res)), `. ${T.common}: `, h('span', { lang: 'tr' }, dash(res.common[0]))]);
      if (res.reason === 'Süre doldu') { sfx.lose(5); } else { sfx.back(); }
    }
    renderLog(); syncHud();
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => { if (!dead && phase === 'reveal') { next(); } }, res.tier >= 3 ? 2300 : 1800);
  }
  function finish() {
    phase = 'over'; setControls(false); scene.setTimer(false, 25); syncHud();
    const perfect = game.score >= MAX;
    if (perfect) { scene.perfect(); sfx.win(); }
    report();
    clearTimeout(resultTimer);
    resultTimer = setTimeout(() => { if (!dead && phase === 'over') { showResult(); } }, perfect ? 2400 : 1300);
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
    phase = 'error'; setControls(false); scene.setTimer(false, 25);
    const lost = e?.status === 404 || e?.status === 409;
    if (lost && game?.mode === 'daily') { try { localStorage.removeItem(DAILY_KEY); } catch {} }
    ov.message(T.oops, lost ? T.lost : T.net, [{ label: T.retry, primary: true, onClick: () => { ov.hide(); retry(); } }, { label: T.home, onClick: showTitle }], domCanvas(A.titleArt('sad'), 'hamsi-title-art'));
  }

  // *-*-*-*-*-*-*-*-*-*-*-* cards *-*-*-*-*-*-*-*-*-*-*-*
  function showTitle() {
    clearTimeout(revealTimer); clearTimeout(resultTimer);
    phase = 'title'; setControls(false); scene.setTimer(false, 25);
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
    phase = 'over';
    const results = game.results, perfect = game.score >= MAX, deepest = results.reduce((m, r) => Math.max(m, r.tier), -1);
    const art = domCanvas(A.profileArt(results, { perfect }), 'hamsi-profile');
    const b = lastBest || { prev: best('hamsi', game.mode), isBest: false };
    const again = () => start('practice');
    ov.result({
      art, title: game.mode === 'daily' ? T.resultDaily : T.resultPractice, score: game.score,
      label: perfect ? T.perfect : T.label(deepest >= 0 ? T.tiers[deepest] : null),
      best: b.isBest || !b.prev ? null : b.prev, isBest: !!b.isBest, lines: [],
      onAgain: again, againLabel: game.mode === 'daily' ? T.againDaily : T.againPractice, onQuit: onQuit ? () => onQuit() : null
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
    if (!L?.G?.bottle) { return; }
    const { s, ox, oy, G } = L, r = root.getBoundingClientRect();
    const bx = ox + G.bottle.x * s, by = oy + (G.bottle.y - A.BOTTLE_H) * s;
    letter.style.left = Math.round(clamp(bx - 120, 8, r.width - letter.offsetWidth - 8)) + 'px';
    letter.style.top = Math.round(clamp(by - letter.offsetHeight - 10, 8, r.height - letter.offsetHeight - 8)) + 'px';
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
  input.addEventListener('input', () => { if (say.textContent && phase === 'ask') { setSay(''); } }, opt);
  const artAt = e => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / (r.width / cv.width)), Math.floor((e.clientY - r.top) / (r.height / cv.height))]; };
  let pointerTimer = 0;
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { scene.pointer(...artAt(e)); } }, opt);
  cv.addEventListener('pointerleave', () => scene.pointer(null), opt);
  cv.addEventListener('pointerdown', e => {
    const [x, y] = artAt(e);
    scene.pointer(x, y);
    if (e.pointerType !== 'mouse') { clearTimeout(pointerTimer); pointerTimer = setTimeout(() => scene.pointer(null), 700); }
    const hit = scene.tap(x, y);
    if (hit === 'bottle') { showLetter(); }
  }, opt);
  // typing anywhere goes into the answer strip
  window.addEventListener('keydown', e => {
    if (dead || phase !== 'ask' || ov.open || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) { return; }
    if (e.target === input || e.target?.closest?.('input,textarea,select,[contenteditable="true"]')) { return; }
    if (!root.isConnected || root.offsetParent === null) { return; }
    if (e.key.length === 1) { input.focus({ preventScroll: true }); }
  }, opt);

  // *-*-*-*-*-*-*-*-*-*-*-* loop *-*-*-*-*-*-*-*-*-*-*-*
  let raf = 0, last = performance.now();
  function frame(t) {
    if (dead) { return; }
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
    if (paused || document.hidden || !scene.ready) { return; }
    tick();
    scene.update(dt);
    scene.draw(ctx);
  }
  // the server clock keeps running when frames stop (hidden tab, a menu over the stage)
  const clock = setInterval(tick, 250);
  if (typeof navigator !== 'undefined' && navigator.webdriver) { root.hamsiState = () => ({ phase, game, scene: scene.state }); root.hamsiPoints = () => scene.points(); }

  layout();
  if (initialState && validGame(initialState.game) && initialState.game.mode === 'practice' && initialState.game.question) {
    game = initialState.game; offset = 0; syncHud(); renderLog(); scene.restore(game.score); scene.enter(); scene.setBest(best('hamsi', 'practice'));
    next();
  } else { showTitle(); }
  raf = requestAnimationFrame(frame);

  return {
    destroy() { dead = true; cancelAnimationFrame(raf); clearInterval(clock); clearTimeout(revealTimer); clearTimeout(resultTimer); clearTimeout(letterTimer); clearTimeout(pointerTimer); abort.abort(); ro?.disconnect(); ov.hide(); container.replaceChildren(); },
    // No pause card: the 25 second clock is the server's and cannot stop. Pausing only rests the drawing.
    pause() { paused = true; },
    resume() { paused = false; last = performance.now(); tick(); },
    snapshot() { return game && game.mode === 'practice' && game.question && phase !== 'title' ? { game: structuredClone(game) } : null; }
  };
}
