// Shared game screens: title (mode choice), pause and results, plus a HUD row.
// Every game uses these so pause and game-over feel like one studio, while the
// game theme (--g0..--g4) keeps each game's own colours.
import { sfx } from './sfx.js';

const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
};
export { h };

// Apply a game palette to a container: theme = [g0, g1, g2, g3, g4] hex strings.
export function theme(el, t) { ['--g0', '--g1', '--g2', '--g3', '--g4'].forEach((k, i) => el.style.setProperty(k, t[i])); }

// screen = overlay(host) where host is the position:relative game screen box.
export function overlay(host, { lang = 'en', dark = true } = {}) {
  const tr = lang === 'tr', T = (en, trs) => tr ? trs : en;
  const layer = h('div', { class: 'px-overlay', hidden: true });
  host.append(layer);
  let onKey = null;
  const show = (panel, focusSel) => {
    layer.replaceChildren(panel); layer.hidden = false;
    requestAnimationFrame(() => (panel.querySelector(focusSel || '.primary') || panel.querySelector('button'))?.focus({ preventScroll: true }));
  };
  const btn = (label, fn, cls = '') => h('button', { class: 'px-btn ' + cls, type: 'button', onclick: () => { sfx.click(); fn?.(); }, onpointerenter: () => sfx.hover() }, label);
  const api = {
    el: layer,
    get open() { return !layer.hidden; },
    hide() { layer.hidden = true; layer.replaceChildren(); onKey = null; },
    // title({title, tagline, modes:[{id,label,desc}], selected, onStart(modeId), keys:'text', disabled:'why'})
    title({ title, tagline, modes = [], selected, onStart, keys, note, waiting, art }) {
      let pick = selected || modes[0]?.id;
      const list = h('div', { class: 'px-modes', role: 'radiogroup', 'aria-label': T('Mode', 'Mod') });
      const render = () => list.replaceChildren(...modes.map(m => {
        const b = h('button', { class: 'px-btn px-mode' + (m.id === pick ? ' primary' : ''), type: 'button', role: 'radio', 'aria-checked': String(m.id === pick), onclick: () => { pick = m.id; sfx.tick(); render(); list.querySelector('[aria-checked="true"]')?.focus(); }, onpointerenter: () => sfx.hover() },
          h('span', { 'aria-hidden': 'true' }, m.icon || '▸'), h('span', {}, m.label, m.desc ? h('small', {}, m.desc) : null));
        return b;
      }));
      render();
      const panel = h('div', { class: 'px-panel' + (dark ? ' dark' : '') },
        art ? h('div', { class: 'px-art' }, art) : null,
        title ? h('h2', {}, title) : null, tagline ? h('p', {}, tagline) : null,
        modes.length > 1 ? list : null,
        note ? h('p', { class: 'px-keys' }, note) : null,
        h('div', { class: 'px-actions' }, waiting ? h('p', {}, waiting) : btn(T('start', 'başla'), () => { sfx.start(); onStart?.(pick); }, 'primary')),
        keys ? h('p', { class: 'px-keys' }, keys) : null);
      show(panel);
    },
    pause({ onResume, onRestart, onQuit, note, art }) {
      show(h('div', { class: 'px-panel' + (dark ? ' dark' : '') }, art ? h('div', { class: 'px-art' }, art) : null, h('h2', {}, T('paused', 'mola')), note ? h('p', {}, note) : null,
        h('div', { class: 'px-actions' }, btn(T('resume', 'devam'), onResume, 'primary'), onRestart ? btn(T('restart', 'baştan'), onRestart) : null, onQuit ? btn(T('arcade', 'salon'), onQuit, 'ghost') : null)));
    },
    // result({title, score, label, best, isBest, lines:[], onAgain, onQuit, mood:'win'|'lose'|'done'})
    result({ title, score, label, best, isBest, lines = [], onAgain, onQuit, againLabel, art }) {
      const big = h('div', { class: 'px-score-big', 'aria-live': 'polite' }, '0');
      const panel = h('div', { class: 'px-panel' + (dark ? ' dark' : '') }, art ? h('div', { class: 'px-art' }, art) : null, h('h2', {}, title), big,
        label ? h('p', {}, label) : null,
        isBest ? h('p', {}, h('span', { class: 'px-badge' }, T('new best!', 'yeni rekor!'))) : (best != null ? h('p', { class: 'px-keys' }, T('best ', 'rekor ') + best) : null),
        ...lines.map(l => h('p', { class: 'px-keys' }, l)),
        h('div', { class: 'px-actions' }, onAgain ? btn(againLabel || T('play again', 'tekrar'), onAgain, 'primary') : null, onQuit ? btn(T('arcade', 'salon'), onQuit, 'ghost') : null));
      show(panel);
      // Count the score up so the ending has a beat instead of a static number.
      const target = Number(score) || 0, start = performance.now(), dur = Math.min(900, 120 + target * 25);
      if (typeof score !== 'number') { big.textContent = String(score); return; }
      const step = t => { if (!big.isConnected) return; const k = Math.min(1, (t - start) / dur), v = Math.round(target * k); if (big.textContent !== String(v)) { big.textContent = String(v); if (v) sfx.tick(); } if (k < 1) requestAnimationFrame(step); else if (isBest) sfx.win(); };
      requestAnimationFrame(step);
    },
    message(title, body, actions = [], art) {
      show(h('div', { class: 'px-panel' + (dark ? ' dark' : '') }, art ? h('div', { class: 'px-art' }, art) : null, h('h2', {}, title), body ? h('p', {}, body) : null, h('div', { class: 'px-actions' }, ...actions.map(a => btn(a.label, a.onClick, a.primary ? 'primary' : '')))));
    }
  };
  return api;
}

// Device-local best score per game/mode; never transmitted.
export function best(game, mode, score) {
  const key = 'dewcade-best-v1'; let all = {};
  try { all = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch {}
  const k = game + '/' + mode, prev = Number(all[k]) || 0;
  if (score == null) return prev;
  const isBest = score > prev && score > 0;
  if (isBest) { all[k] = score; try { localStorage.setItem(key, JSON.stringify(all)); } catch {} }
  return { prev, isBest };
}
