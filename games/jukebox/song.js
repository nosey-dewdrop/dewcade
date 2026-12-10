// *-*-*-*-*-*-*-*-*-*-*-* jukebox song format *-*-*-*-*-*-*-*-*-*-*-*
// One compact JSON object per tune. api/tunes.js validates the same rules on the
// server (test/tunes.test.cjs checks that both sides agree on the same corpus).
//   { v:1, scale:'major'|'minor'|'penta', key:0..11, bpm:70..160, len:16|32,
//     tracks:[ {n:[[step,row,length],...], k:[wave,attack,release,cutoff,volume,fx]} x4 ] }
// tracks are lead, bass, pad, drums. A row is a degree of the song's scale (pad: the
// chord built on that degree; drums: kick, snare, hat), so every grid always sounds in key.

export const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], penta: [0, 2, 4, 7, 9] };
export const SCALE_IDS = ['major', 'minor', 'penta'];
export const TRACKS = ['lead', 'bass', 'pad', 'drums'];
export const ROWS = [11, 8, 8, 3];
export const KNOB_MAX = [3, 15, 15, 15, 15, 15];
export const BPM_MIN = 70, BPM_MAX = 160, MAX_NOTES = 256, MAX_BYTES = 8192;
export const TITLE_MAX = 24, NAME_MAX = 12;
// lead is a little higher than the middle of the piano, bass two octaves down, pad between.
const BASE = [60, 36, 48];

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const keysAre = (o, list) => { const k = Object.keys(o); return k.length === list.length && list.every(x => Object.hasOwn(o, x)); };

export function validSong(s) {
  try {
    if (!plain(s) || !keysAre(s, ['v', 'scale', 'key', 'bpm', 'len', 'tracks'])) return false;
    if (s.v !== 1 || !SCALE_IDS.includes(s.scale) || !int(s.key, 0, 11) || !int(s.bpm, BPM_MIN, BPM_MAX) || (s.len !== 16 && s.len !== 32)) return false;
    if (!Array.isArray(s.tracks) || s.tracks.length !== 4) return false;
    for (let t = 0; t < 4; t++) {
      const tr = s.tracks[t];
      if (!plain(tr) || !keysAre(tr, ['n', 'k'])) return false;
      if (!Array.isArray(tr.k) || tr.k.length !== 6 || tr.k.some((v, i) => !int(v, 0, KNOB_MAX[i]))) return false;
      if (!Array.isArray(tr.n) || tr.n.length > MAX_NOTES) return false;
      const seen = new Set();
      for (const n of tr.n) {
        if (!Array.isArray(n) || n.length !== 3) return false;
        const [st, row, l] = n;
        if (!int(st, 0, s.len - 1) || !int(row, 0, ROWS[t] - 1) || !int(l, 1, s.len - st) || (t === 3 && l !== 1)) return false;
        const id = st * 64 + row;
        if (seen.has(id)) return false;
        seen.add(id);
      }
    }
    return new TextEncoder().encode(JSON.stringify(s)).length <= MAX_BYTES;
  } catch { return false; }
}

// Titles and names: latin letters (turkish included), digits, spaces and a little punctuation.
const TEXT_OK = /^[\p{Script=Latin}\p{N} .,!?'&()#-]+$/u;
export const cleanText = (v, max) => typeof v === 'string' ? v.normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, max) : '';
export const textAllowed = (v, max) => typeof v === 'string' && v.length > 0 && [...v].length <= max && TEXT_OK.test(v) && v === cleanText(v, max);
// What a person may type while the field is open: drop anything the server would refuse.
export const filterTyping = v => String(v).normalize('NFC').replace(/[^\p{Script=Latin}\p{N} .,!?'&()#-]/gu, '');

export const knobDefaults = () => [[1, 0, 4, 10, 10, 5], [0, 0, 3, 9, 13, 1], [0, 8, 10, 6, 8, 8], [0, 8, 6, 11, 12, 2]];
export function blank({ scale = 'major', key = 0, bpm = 100, len = 16 } = {}) {
  return { v: 1, scale, key, bpm, len, tracks: knobDefaults().map(k => ({ n: [], k })) };
}
// The first tune a visitor meets: a soft four-chord loop, so the machine is never silent.
export function starter() {
  const s = blank({ bpm: 96 });
  s.tracks[0].n = [[0, 9, 2], [2, 10, 1], [3, 9, 1], [4, 7, 2], [7, 6, 1], [8, 7, 3], [11, 9, 1], [12, 8, 2], [14, 7, 1], [15, 6, 1]];
  s.tracks[1].n = [[0, 0, 2], [3, 0, 1], [6, 4, 2], [8, 5, 2], [11, 5, 1], [12, 3, 2], [14, 4, 2]];
  s.tracks[2].n = [[0, 0, 8], [8, 5, 4], [12, 3, 4]];
  s.tracks[3].n = [[0, 0, 1], [6, 0, 1], [8, 0, 1], [4, 1, 1], [12, 1, 1], [2, 2, 1], [6, 2, 1], [10, 2, 1], [14, 2, 1], [15, 2, 1]];
  return s;
}

// Centre the key around c so f# does not jump everything up a tritone.
const centred = key => ((key + 6) % 12) - 6;
export function midiOf(song, t, row) {
  const sc = SCALES[song.scale], n = sc.length;
  return BASE[t] + centred(song.key) + sc[row % n] + 12 * Math.floor(row / n);
}
// Pad rows are chords: the degree, the third above it and the fifth above it, all in the scale.
export const chordOf = (song, row) => [row, row + 2, row + 4].map(r => midiOf(song, 2, r));
export const isRoot = (song, row) => row % SCALES[song.scale].length === 0;

export const NOTE_EN = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
export const NOTE_TR = ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'si'];
export const noteName = (midi, lang) => (lang === 'tr' ? NOTE_TR : NOTE_EN)[((midi % 12) + 12) % 12];

export function sizeOf(song) { return new TextEncoder().encode(JSON.stringify(song)).length; }
// A song taken from storage or another person is copied into fresh arrays before editing.
export const copy = song => JSON.parse(JSON.stringify(song));
