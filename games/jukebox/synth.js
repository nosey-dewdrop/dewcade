// *-*-*-*-*-*-*-*-*-*-*-* jukebox synth *-*-*-*-*-*-*-*-*-*-*-*
// Four Web Audio voices (pulse lead, triangle bass, detuned saw pad, noise drums), one echo and
// one small room shared as a send, and a look-ahead scheduler. No sample is downloaded.
// Timing: every step's time is anchor + index * step length, never a running sum, so the loop
// cannot drift; a worker clock wakes the scheduler so a busy main thread cannot starve it.
// With the arcade sound off no AudioContext is made at all; the loop then runs on the page clock
// so the lights still move.
import { sfxEnabled, onSfxChange } from '../common/sfx.js';
import { midiOf, chordOf } from './song.js';

const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const expo = (v, lo, hi) => lo * Math.pow(hi / lo, v / 15);
const LOOKAHEAD = 0.12, WAKE_MS = 25, LEVEL = 0.8;
export const WAVES = [['square', 'pulse25', 'pulse12', 'triangle'], ['triangle', 'square', 'sawtooth', 'sine'], ['sawtooth', 'square', 'triangle', 'sine'], ['warm', 'chip', 'tight', 'dusty']];

export function createEngine({ song: getSong, context = null }) {
  let ctx = null, master, analyser, fxIn, delay, buses = [], sends = [], dusty, noise, pulses = {};
  let muted = context ? false : !sfxEnabled(), playing = false, dur = 0.15, anchorTime = 0, anchorStep = 0, nextStep = 0;
  let worker = null, interval = 0, perfLevel = 0;
  const queue = [], hits = [], skip = new Set();
  const stats = { scheduled: 0, late: 0, minLead: Infinity, times: null };
  const now = () => ctx ? ctx.currentTime : performance.now() / 1000;
  // what a person hears trails the audio clock by the output latency
  const heard = () => now() - (ctx && !muted ? (ctx.outputLatency || ctx.baseLatency || 0) : 0);
  const timeOf = n => anchorTime + (n - anchorStep) * dur;

  // *-*-*-*-*-*-*-*-*-*-*-* the graph, made on the first gesture *-*-*-*-*-*-*-*-*-*-*-*
  function build() {
    if (context) {
      ctx = context;
    } else {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC({ latencyHint: 'interactive' });
    }
    master = ctx.createGain(); master.gain.value = muted ? 0 : LEVEL;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
    master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
    // send bus: a dotted-eighth echo with a darkening feedback loop, and a short generated room
    fxIn = ctx.createGain();
    delay = ctx.createDelay(2); const fb = ctx.createGain(), dl = ctx.createBiquadFilter(), echoOut = ctx.createGain();
    fb.gain.value = 0.36; dl.type = 'lowpass'; dl.frequency.value = 2600; echoOut.gain.value = 0.55;
    fxIn.connect(delay); delay.connect(dl); dl.connect(fb); fb.connect(delay); dl.connect(echoOut); echoOut.connect(master);
    const room = ctx.createConvolver(), roomOut = ctx.createGain(), len = Math.floor(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    room.buffer = ir; roomOut.gain.value = 0.5; fxIn.connect(room); room.connect(roomOut); roomOut.connect(master);
    for (let t = 0; t < 4; t++) { const b = ctx.createGain(), s = ctx.createGain(); b.connect(master); b.connect(s); s.connect(fxIn); buses.push(b); sends.push(s); }
    dusty = ctx.createBiquadFilter(); dusty.type = 'lowpass'; dusty.frequency.value = 3200; dusty.connect(buses[3]);
    const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    noise = nb;
    for (const [name, duty] of [['pulse25', 0.25], ['pulse12', 0.125]]) {
      const real = new Float32Array(48), imag = new Float32Array(48);
      for (let n = 1; n < 48; n++) real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
      pulses[name] = ctx.createPeriodicWave(real, imag);
    }
    mix();
    return true;
  }
  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const before = now();
      if (!build()) return null;
      if (playing) rebase(before, now());
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  // Moving from the page clock to the audio clock while playing keeps the beat where it was.
  function rebase(oldNow, newNow) { anchorTime = timeOf(nextStep) - oldNow + newNow; anchorStep = nextStep; queue.length = 0; }
  const offSfx = context ? () => {} : onSfxChange(on => {
    muted = !on;
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : LEVEL, ctx.currentTime, 0.03);
    else if (!muted) ensure();
  });

  function mix() {
    if (!ctx) return;
    const s = getSong(), t0 = ctx.currentTime;
    s.tracks.forEach((tr, t) => {
      const v = tr.k[4] / 15;
      buses[t].gain.setTargetAtTime(v * v * [0.55, 0.8, 0.42, 0.9][t], t0, 0.02);
      sends[t].gain.setTargetAtTime((tr.k[5] / 15) * 0.7, t0, 0.02);
    });
    delay.delayTime.setTargetAtTime(Math.min(1.5, dur * 3), t0, 0.05);
  }

  // *-*-*-*-*-*-*-*-*-*-*-* voices *-*-*-*-*-*-*-*-*-*-*-*
  function wave(osc, t, w) {
    const name = WAVES[t][w];
    if (pulses[name]) osc.setPeriodicWave(pulses[name]); else osc.type = name;
  }
  function envelope(p, at, len, a, r, peak) {
    p.setValueAtTime(0, at);
    if (len == null) { p.linearRampToValueAtTime(peak, at + a); return; }
    const rise = Math.min(a, len);
    p.linearRampToValueAtTime(peak * (a > len ? len / a : 1), at + rise);
    p.setTargetAtTime(0, at + len, r / 4);
  }
  function release(p, at, r) {
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(at); else { p.cancelScheduledValues(at); p.setValueAtTime(p.value, at); }
    p.setTargetAtTime(0, at, r / 4);
  }
  const tidy = (first, nodes) => { first.onended = () => nodes.forEach(n => { try { n.disconnect(); } catch {} }); };
  // One melodic voice: oscillators -> lowpass that opens and settles (a soft pluck) -> envelope -> track bus.
  function tone(t, freqs, at, len, k, live) {
    const a = expo(k[1], 0.003, 0.8), r = expo(k[2], 0.02, 1.6), cut = expo(k[3], 160, 14000);
    const f = ctx.createBiquadFilter(), g = ctx.createGain(), oscs = [];
    f.type = 'lowpass'; f.Q.value = t === 0 ? 3 : t === 1 ? 2 : 0.8;
    f.frequency.setValueAtTime(Math.min(16000, cut * (t === 2 ? 1.3 : 2.4)), at); f.frequency.setTargetAtTime(cut, at, t === 2 ? 0.4 : 0.07);
    const peak = [0.32, 0.6, 0.1, 0][t];
    envelope(g.gain, at, len, a, r, peak);
    for (const fr of freqs) {
      const detunes = t === 2 ? [-9, 8] : [0];
      for (const d of detunes) { const o = ctx.createOscillator(); wave(o, t, k[0]); o.frequency.setValueAtTime(fr, at); o.detune.value = d; o.connect(f); o.start(at); oscs.push(o); }
    }
    f.connect(g); g.connect(buses[t]);
    const end = at2 => oscs.forEach(o => o.stop(at2 + r * 1.6 + 0.05));
    if (len != null) end(at + len);
    tidy(oscs[0], [...oscs, f, g]);
    return live ? { off(at2) { release(g.gain, at2, r); end(at2); } } : null;
  }
  function burst(at, length, gain, type, freq, out, q = 0.7) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = type; f.frequency.value = Math.min(16000, freq); f.Q.value = q;
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0008, at + length);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(at, Math.random() * 0.5); s.stop(at + length + 0.02); tidy(s, [s, f, g]);
  }
  function drum(row, at, k) {
    const kit = k[0], pitch = Math.pow(2, (k[1] - 8) / 10), dec = Math.pow(2, (k[2] - 6) / 5) * (kit === 2 ? 0.6 : kit === 3 ? 1.3 : 1), bright = Math.pow(2, (k[3] - 11) / 4);
    const out = kit === 3 ? dusty : buses[3];
    if (row === 0) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = kit === 1 ? 'square' : 'sine';
      o.frequency.setValueAtTime(165 * pitch, at); o.frequency.exponentialRampToValueAtTime(44 * pitch, at + (kit === 1 ? 0.06 : 0.11) * dec);
      g.gain.setValueAtTime(kit === 1 ? 0.35 : 0.95, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.34 * dec);
      o.connect(g); g.connect(out); o.start(at); o.stop(at + 0.36 * dec + 0.02); tidy(o, [o, g]);
      burst(at, 0.006, 0.3, 'highpass', 1800 * bright, out);
    } else if (row === 1) {
      burst(at, 0.17 * dec, 0.5, kit === 1 ? 'bandpass' : 'highpass', 1300 * bright, out, kit === 1 ? 2 : 0.7);
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = kit === 1 ? 'square' : 'triangle'; o.frequency.setValueAtTime(190 * pitch, at); o.frequency.exponentialRampToValueAtTime(140 * pitch, at + 0.08);
      g.gain.setValueAtTime(kit === 1 ? 0.12 : 0.32, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.09 * dec);
      o.connect(g); g.connect(out); o.start(at); o.stop(at + 0.1 * dec + 0.02); tidy(o, [o, g]);
    } else {
      burst(at, 0.05 * dec, 0.28, 'highpass', 7200 * bright, out);
    }
  }
  function play1(t, row, at, len, live) {
    const s = getSong(), k = s.tracks[t].k;
    hits.push({ t, row, at, end: at + (t === 3 ? 0.16 : len == null ? 600 : Math.max(len, 0.08)) });
    if (!ctx || muted) return live ? { off(at2) { const h = hits.findLast(x => x.t === t && x.row === row); if (h) h.end = at2; } } : null;
    if (t === 3) { drum(row, at, k); return live ? { off() {} } : null; }
    const freqs = t === 2 ? chordOf(s, row).map(hz) : [hz(midiOf(s, t, row))];
    const voice = tone(t, freqs, at, len, k, live);
    if (!live) return null;
    return { off(at2) { const h = hits.findLast(x => x.t === t && x.row === row); if (h) h.end = at2; voice.off(at2); } };
  }

  // *-*-*-*-*-*-*-*-*-*-*-* the loop *-*-*-*-*-*-*-*-*-*-*-*
  function scheduleStep(n, at) {
    const s = getSong(), step = ((n % s.len) + s.len) % s.len, lead = at - now();
    stats.scheduled++; if (lead < 0) stats.late++; stats.minLead = Math.min(stats.minLead, lead);
    if (stats.times) stats.times.push(at);
    queue.push({ n, step, at });
    s.tracks.forEach((tr, t) => {
      for (const [st, row, l] of tr.n) {
        if (st !== step) continue;
        const key = n + ':' + t + ':' + row;
        if (skip.has(key)) { skip.delete(key); continue; }
        play1(t, row, at, t === 3 ? null : l * dur * 0.94, false);
      }
    });
  }
  function wake() {
    if (!playing) return;
    const horizon = now() + LOOKAHEAD;
    while (timeOf(nextStep) < horizon) { scheduleStep(nextStep, timeOf(nextStep)); nextStep++; }
  }
  function startClock() {
    try {
      if (!worker) {
        const url = URL.createObjectURL(new Blob(['let i=0;onmessage=e=>{clearInterval(i);if(e.data>0)i=setInterval(()=>postMessage(0),e.data);};'], { type: 'text/javascript' }));
        worker = new Worker(url); URL.revokeObjectURL(url); worker.onmessage = wake;
      }
      worker.postMessage(WAKE_MS);
    } catch { worker = null; clearInterval(interval); interval = setInterval(wake, WAKE_MS); }
  }
  function stopClock() { worker?.postMessage(0); clearInterval(interval); interval = 0; }

  function start(from = 0) {
    ensure();
    dur = 60 / getSong().bpm / 4;
    mix();
    anchorTime = now() + 0.05; anchorStep = from; nextStep = from; queue.length = 0; skip.clear();
    playing = true; wake(); startClock();
  }
  function stop() { playing = false; stopClock(); queue.length = 0; skip.clear(); }

  return {
    ensure, start, stop, mix,
    get playing() { return playing; }, get ctx() { return ctx; }, get tap() { return analyser; }, get muted() { return muted || !ctx; }, stats,
    now, get dur() { return dur; },
    tempo(bpm) {
      const d = 60 / bpm / 4;
      if (playing) { anchorTime = timeOf(nextStep); anchorStep = nextStep; }
      dur = d; mix();
    },
    // Which step is sounding now, from what was actually scheduled.
    position() {
      const t = heard();
      while (queue.length > 1 && queue[1].at <= t) queue.shift();
      const q = queue[0];
      if (!playing || !q || q.at > t) return null;
      return { step: q.step, n: q.n, frac: Math.min(1, (t - q.at) / dur) };
    },
    // Notes sounding at this moment: for keys and pads that light up as they play.
    sounding() {
      const t = heard();
      for (let i = hits.length - 1; i >= 0; i--) if (hits[i].end < t - 0.3) hits.splice(i, 1);
      return hits.filter(h => h.at <= t && t < h.end);
    },
    scope() {
      if (!analyser || muted) return null;
      const buf = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(buf); return buf;
    },
    level() {
      if (analyser && !muted) {
        const buf = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(buf);
        let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        return Math.min(1, Math.sqrt(sum / buf.length) * 3.2);
      }
      // silent machine: let the meter follow the notes so the lights still move
      const on = this.sounding().length;
      perfLevel = Math.max(on ? Math.min(1, 0.25 + on * 0.12) : 0, perfLevel * 0.9);
      return perfLevel;
    },
    // A live key: plays now and can be released later.
    noteOn(t, row) { ensure(); return play1(t, row, now() + 0.005, null, true) || { off() {} }; },
    preview(t, row, steps = 1) { ensure(); play1(t, row, now() + 0.005, t === 3 ? null : Math.max(0.12, steps * dur * 0.94), false); },
    // Where a live note lands on the grid while recording.
    quantize(at) {
      const p = anchorStep + (at - (now() - heard()) - anchorTime) / dur, n = Math.round(p);
      return { n, scheduled: n < nextStep };
    },
    skipOnce(n, t, row) { if (n >= nextStep) skip.add(n + ':' + t + ':' + row); },
    // Offline only: every step of `loops` passes scheduled up front on the given context.
    render(loops) {
      if (!ctx && !build()) return false;
      dur = 60 / getSong().bpm / 4; mix();
      const total = getSong().len * loops;
      for (let n = 0; n < total; n++) scheduleStep(n, 0.05 + n * dur);
      return true;
    },
    destroy() {
      stop(); offSfx(); worker?.terminate(); worker = null;
      if (ctx) { const c = ctx; ctx = null; master.gain.setTargetAtTime(0, c.currentTime, 0.02); setTimeout(() => c.close().catch(() => {}), 120); }
    }
  };
}

// *-*-*-*-*-*-*-*-*-*-*-* a tune as a file *-*-*-*-*-*-*-*-*-*-*-*
// The same voices, echo and room rendered offline: about 24 seconds of loops plus the echo's tail.
export async function renderSong(song, rate = 44100) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OAC) throw new Error('offline audio is not available');
  const loopSec = song.len * 60 / song.bpm / 4, loops = Math.max(2, Math.min(8, Math.round(24 / loopSec)));
  const ctx = new OAC(2, Math.ceil((0.05 + loopSec * loops + 2.5) * rate), rate);
  const eng = createEngine({ song: () => song, context: ctx });
  if (!eng.render(loops)) throw new Error('could not build the voices');
  return ctx.startRendering();
}
// 16-bit PCM WAV, which every phone and computer plays
export function wavOf(buffer) {
  const ch = buffer.numberOfChannels, n = buffer.length, rate = buffer.sampleRate, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (o, t) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
  out.setUint16(22, ch, true); out.setUint32(24, rate, true); out.setUint32(28, rate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
  str(36, 'data'); out.setUint32(40, n * ch * 2, true);
  const data = Array.from({ length: ch }, (_, c) => buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, data[c][i])); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Blob([out], { type: 'audio/wav' });
}
