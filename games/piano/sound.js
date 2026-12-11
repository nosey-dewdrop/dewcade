// *-*-*-*-*-*-*-*-*-*-*-* piano sound *-*-*-*-*-*-*-*-*-*-*-*
// A small piano made of Web Audio parts, no samples: two slightly detuned voices on a
// wave whose harmonics fall away, a soft hammer knock, a lowpass that closes as the
// note rings, a longer ring for low notes, a sustain pedal per player and a small room.
// With the arcade sound off no AudioContext is made at all.
import { sfxEnabled, onSfxChange } from '../common/sfx.js';

const LEVEL = 0.75, MAX_VOICES = 40;

export function createPiano() {
  let ctx = null, master, dry, wet, wave, noise;
  let muted = !sfxEnabled();
  const voices = [], pedal = { me: false, friend: false };

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      return false;
    }
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain(); master.gain.value = muted ? 0 : LEVEL;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.003; comp.release.value = 0.25;
    master.connect(comp); comp.connect(ctx.destination);
    dry = ctx.createGain(); dry.gain.value = 1; dry.connect(master);
    // a short generated room
    const room = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
    }
    room.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.2; wet.connect(room); room.connect(master);
    // harmonics that fall away like a struck string
    const n = 24, real = new Float32Array(n), imag = new Float32Array(n);
    for (let k = 1; k < n; k++) {
      imag[k] = Math.pow(k, -1.7) * (k === 2 ? 1.25 : 1);
    }
    wave = ctx.createPeriodicWave(real, imag);
    const nb = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.1), ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) {
      nd[i] = Math.random() * 2 - 1;
    }
    noise = nb;
    return true;
  }
  function ensure() {
    if (muted) {
      return null;
    }
    if (!ctx && !build()) {
      return null;
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }
  const offSfx = onSfxChange(on => {
    muted = !on;
    if (ctx) {
      master.gain.setTargetAtTime(muted ? 0 : LEVEL, ctx.currentTime, 0.03);
    }
  });

  function release(v, at, tau = 0.07) {
    if (v.gone) {
      return;
    }
    v.gone = true;
    const p = v.gain.gain;
    if (p.cancelAndHoldAtTime) {
      p.cancelAndHoldAtTime(at);
    } else {
      p.cancelScheduledValues(at); p.setValueAtTime(p.value, at);
    }
    p.setTargetAtTime(0, at, tau);
    for (const o of v.oscs) {
      try {
        o.stop(at + tau * 8);
      } catch {}
    }
  }
  function noteOn(owner, midi, vel = 0.8) {
    if (!ensure()) {
      return;
    }
    const t = ctx.currentTime + 0.003, f = 440 * Math.pow(2, (midi - 69) / 12);
    for (const v of voices) {
      if (v.owner === owner && v.midi === midi && !v.gone) {
        release(v, t, 0.02);
      }
    }
    const ring = 1.2 + 3.6 * Math.max(0, Math.min(1, (96 - midi) / 48)), peak = 0.16 + 0.12 * vel;
    const g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 0.5;
    lp.frequency.setValueAtTime(Math.min(14000, f * (5 + vel * 7)), t);
    lp.frequency.setTargetAtTime(Math.min(14000, Math.max(f * 1.6, 420)), t + 0.02, 0.25 + ring * 0.12);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.004);
    g.gain.setTargetAtTime(peak * 0.5, t + 0.004, 0.09);
    g.gain.setTargetAtTime(0, t + 0.18, ring / 3);
    lp.connect(g); g.connect(dry); g.connect(wet);
    const oscs = [];
    for (const [detune, level] of [[-3, 0.55], [3.5, 0.55]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.setPeriodicWave(wave); o.frequency.value = f; o.detune.value = detune; og.gain.value = level;
      o.connect(og); og.connect(lp); o.start(t); o.stop(t + ring * 2.4 + 0.3); oscs.push(o);
    }
    // the hammer: a tiny knock of filtered noise
    const s = ctx.createBufferSource(), bf = ctx.createBiquadFilter(), sg = ctx.createGain();
    s.buffer = noise; bf.type = 'bandpass'; bf.frequency.value = Math.min(7000, f * 3); bf.Q.value = 1.2;
    sg.gain.setValueAtTime(0.05 + 0.06 * vel, t); sg.gain.exponentialRampToValueAtTime(0.0005, t + 0.03);
    s.connect(bf); bf.connect(sg); sg.connect(dry); s.start(t); s.stop(t + 0.04);
    const v = { owner, midi, gain: g, oscs, held: true, sustained: false, gone: false };
    oscs[0].onended = () => {
      const i = voices.indexOf(v);
      if (i >= 0) {
        voices.splice(i, 1);
      }
      try {
        g.disconnect(); lp.disconnect();
      } catch {}
    };
    voices.push(v);
    while (voices.filter(x => !x.gone).length > MAX_VOICES) {
      release(voices.find(x => !x.gone), t, 0.03);
    }
  }
  function noteOff(owner, midi) {
    if (!ctx) {
      return;
    }
    for (const v of voices) {
      if (v.owner === owner && v.midi === midi && v.held && !v.gone) {
        v.held = false;
        if (pedal[owner]) {
          v.sustained = true;
        } else {
          release(v, ctx.currentTime);
        }
      }
    }
  }
  function setPedal(owner, on) {
    pedal[owner] = !!on;
    if (!on && ctx) {
      for (const v of voices) {
        if (v.owner === owner && v.sustained && !v.held) {
          release(v, ctx.currentTime, 0.12);
        }
      }
    }
  }
  function allOff(owner) {
    if (!ctx) {
      return;
    }
    for (const v of voices) {
      if (!owner || v.owner === owner) {
        release(v, ctx.currentTime, 0.05);
      }
    }
  }
  return {
    ensure, noteOn, noteOff, setPedal, allOff,
    get muted() {
      return muted;
    },
    destroy() {
      offSfx();
      if (ctx) {
        const c = ctx; ctx = null;
        master.gain.setTargetAtTime(0, c.currentTime, 0.02);
        setTimeout(() => c.close().catch(() => {}), 150);
      }
    }
  };
}
