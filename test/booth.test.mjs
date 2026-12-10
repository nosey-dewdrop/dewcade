// photobooth pure parts: strip layout, shoot timeline, pixel filter, room message validation.
// node --test test/booth.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
const C = await import(new URL('../games/booth/core.js', import.meta.url));
const { PAL, hex } = await import(new URL('../games/common/pixel.js', import.meta.url));

// *-*-*-*-*-*-*-*-*-*-*-* strip layout *-*-*-*-*-*-*-*-*-*-*-*
test('strip layout: four slots inside the paper, in order, never overlapping, footer below', () => {
  for (const together of [false, true]) {
    for (const tall of [false, true]) {
      const L = C.stripLayout(together, tall);
      const [cw, ch] = C.CELLS[(together ? 'pair' : 'solo') + (tall ? 'Tall' : '')];
      assert.equal(L.slots.length, C.SHOTS);
      assert.equal(L.cells, together ? 2 : 1);
      assert.equal(L.photoW, cw * L.cells + (L.cells - 1) * C.SEAM);
      assert.equal(L.photoH, ch);
      assert.equal(L.aspect, L.photoW / L.photoH);
      for (let i = 0; i < L.slots.length; i++) {
        const s = L.slots[i];
        assert.ok(s.x >= 2 + 2 && s.x + s.w <= L.W - 4, 'slot and its 2px mat stay inside the rim');
        assert.ok(s.y >= 4 && s.y + s.h + 2 <= L.footY, 'slot sits above the footer');
        assert.equal(s.cells.length, L.cells);
        assert.equal(s.cells.reduce((a, c) => a + c.w, 0) + (L.cells - 1) * C.SEAM, s.w);
        if (i) { assert.ok(s.y >= L.slots[i - 1].y + L.slots[i - 1].h + 4, 'mats of neighbouring photos do not touch'); }
      }
      assert.equal(L.footY, L.H - L.foot);
      assert.ok(L.side >= 9, 'side margin leaves room for 7px motifs inside the rim and mat');
    }
  }
  assert.deepEqual([C.stripLayout(false).W, C.stripLayout(false).H], [86, 250]);
  assert.deepEqual([C.stripLayout(true).W, C.stripLayout(true).H], [104, 250]);
});

test('crop: centred crop to the requested aspect', () => {
  assert.deepEqual(C.cropTo(1280, 720, 4 / 3), { sx: 160, sy: 0, sw: 960, sh: 720 });
  assert.deepEqual(C.cropTo(720, 1280, 4 / 3), { sx: 0, sy: 370, sw: 720, sh: 540 });
  assert.deepEqual(C.cropTo(640, 480, 3 / 4), { sx: 140, sy: 0, sw: 360, sh: 480 });
  assert.deepEqual(C.cropTo(0, 480, 1), { sx: 0, sy: 0, sw: 0, sh: 0 });
});

// *-*-*-*-*-*-*-*-*-*-*-* timeline *-*-*-*-*-*-*-*-*-*-*-*
test('timeline: 3-2-1, then four shutters 1.2 s apart', () => {
  assert.equal(C.phaseAt(-5).wait, true);
  assert.deepEqual([0, 799, 800, 1599, 1600, 2399].map(t => C.phaseAt(t).digit), [3, 3, 2, 2, 1, 1]);
  assert.equal(C.phaseAt(2400).digit, 0);
  assert.deepEqual(C.SHOT_AT, [2400, 3600, 4800, 6000]);
  assert.deepEqual([2399, 2400, 3599, 3600, 5999].map(t => C.phaseAt(t).due), [0, 1, 1, 2, 3]);
  assert.equal(C.phaseAt(C.TOTAL_MS).done, true);
  assert.equal(C.phaseAt(C.TOTAL_MS - 1).done, false);
  assert.ok(C.SNAP_LEAD > 0 && C.SNAP_LEAD <= C.MAX_AT);
});

// *-*-*-*-*-*-*-*-*-*-*-* pixel filter *-*-*-*-*-*-*-*-*-*-*-*
const img = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) { const [r, g, b] = f(x, y), i = (y * w + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; } } return d; };
const key = (d, i) => `${d[i]},${d[i + 1]},${d[i + 2]}`;
const palKeys = new Set(C.PALETTE.map(c => c.join(',')));

test('downsample: box average of each covered area', () => {
  const src = img(4, 2, x => x < 2 ? [0, 0, 0] : [200, 100, 40]);
  const out = C.downsample(src, 4, 2, 2, 1);
  assert.deepEqual([...out], [0, 0, 0, 255, 200, 100, 40, 255]);
  const chk = img(8, 8, (x, y) => (x + y) % 2 ? [255, 255, 255] : [0, 0, 0]);
  const half = C.downsample(chk, 8, 8, 4, 4);
  for (let i = 0; i < half.length; i += 4) { assert.ok(Math.abs(half[i] - 127.5) <= 1); }
  assert.equal(C.downsample(img(640, 480, () => [9, 9, 9]), 640, 480, 64, 48).length, 64 * 48 * 4);
});

test('quantize: every pixel is a shared palette colour, stable frame to frame', () => {
  const grad = img(64, 48, (x, y) => [x * 4, y * 5, 255 - x * 3]);
  const a = C.quantize(grad, 64, 48), b = C.quantize(grad, 64, 48);
  assert.deepEqual(a, b);
  for (let i = 0; i < a.length; i += 4) { assert.ok(palKeys.has(key(a, i)), `pixel ${i / 4} ${key(a, i)} not in palette`); assert.equal(a[i + 3], 255); }
  // without dither a palette colour maps to itself
  for (const name of ['ink0', 'cr0', 'ro3', 'te3', 'lf4', 'go3']) {
    const c = hex(PAL[name]), one = C.quantize(img(1, 1, () => c), 1, 1, { amp: 0 });
    assert.equal(key(one, 0), c.join(','), name);
  }
  assert.ok(!palKeys.has('255,255,255'), 'pure white is left out so photos keep the warm light');
  assert.equal(C.BAYER4.slice().sort((x, y) => x - y).join(), [...Array(16).keys()].join());
});

test('pixelate: webcam frame to a 64x48 palette picture; flat input stays finite', () => {
  const cam = img(256, 192, (x, y) => [120 + (x % 30), 90 + (y % 20), 80]);
  const out = C.pixelate(cam, 256, 192, 64, 48);
  assert.equal(out.length, 64 * 48 * 4);
  for (let i = 0; i < out.length; i += 4) { assert.ok(palKeys.has(key(out, i))); }
  const flat = C.enhance(img(8, 8, () => [128, 128, 128]));
  assert.ok([...flat].every(Number.isFinite));
  const dim = C.enhance(img(16, 16, (x) => [40 + x, 40 + x, 40 + x]));
  assert.ok(Math.max(...dim.filter((_, i) => i % 4 === 0)) > 200, 'levels stretch a dim webcam frame');
});

// *-*-*-*-*-*-*-*-*-*-*-* room messages *-*-*-*-*-*-*-*-*-*-*-*
test('room messages: only a well formed snap from the host and ask from the guest pass', () => {
  assert.deepEqual(C.readMessage({ kind: 'booth-snap', at: 700, id: 5 }, 0, 'guest'), { kind: 'snap', at: 700, id: 5 });
  assert.deepEqual(C.readMessage({ kind: 'booth-snap', at: 0, id: 1e9 }, 0, 'guest'), { kind: 'snap', at: 0, id: 1e9 });
  assert.deepEqual(C.readMessage({ kind: 'booth-ask' }, 1, 'host'), { kind: 'ask' });
  const bad = [
    [{ kind: 'booth-snap', at: 700, id: 5 }, 1, 'guest'],          // snap not from the host
    [{ kind: 'booth-snap', at: 700, id: 5 }, 0, 'host'],           // host never obeys a snap
    [{ kind: 'booth-snap', at: 700, id: 5 }, 0, 'watch'],          // watchers shoot alone
    [{ kind: 'booth-snap', at: 3001, id: 5 }, 0, 'guest'],
    [{ kind: 'booth-snap', at: -1, id: 5 }, 0, 'guest'],
    [{ kind: 'booth-snap', at: 1.5, id: 5 }, 0, 'guest'],
    [{ kind: 'booth-snap', at: '700', id: 5 }, 0, 'guest'],
    [{ kind: 'booth-snap', at: NaN, id: 5 }, 0, 'guest'],
    [{ kind: 'booth-snap', at: 700, id: 0 }, 0, 'guest'],
    [{ kind: 'booth-snap', at: 700, id: 2.5 }, 0, 'guest'],
    [{ kind: 'booth-snap', at: 700, id: 1e9 + 1 }, 0, 'guest'],
    [{ kind: 'booth-snap', at: 700 }, 0, 'guest'],
    [{ kind: 'booth-snap', at: 700, id: 5, img: 'data:' }, 0, 'guest'],
    [JSON.parse('{"kind":"booth-snap","at":700,"id":5,"__proto__":{"x":1}}'), 0, 'guest'],
    [{ kind: 'booth-ask' }, 0, 'host'],                            // ask not from the guest
    [{ kind: 'booth-ask' }, 1, 'guest'],
    [{ kind: 'booth-ask', at: 1 }, 1, 'host'],
    [{ kind: 'booth-photo', data: 'x' }, 1, 'host'],
    [['booth-ask'], 1, 'host'], [null, 1, 'host'], ['booth-ask', 1, 'host'], [42, 0, 'guest']
  ];
  for (const [p, from, role] of bad) { assert.equal(C.readMessage(p, from, role), null, JSON.stringify(p) + ` from ${from} as ${role}`); }
});

// *-*-*-*-*-*-*-*-*-*-*-* words *-*-*-*-*-*-*-*-*-*-*-*
test('date stamp, names and file name', () => {
  const d = new Date(2026, 11, 10, 9, 5);
  assert.equal(C.dateStamp(d, 'en'), 'dec 10 2026');
  assert.equal(C.dateStamp(d, 'tr'), '10 aralık 2026');
  assert.equal(C.dateStamp(new Date(2026, 7, 1), 'tr'), '1 ağustos 2026');
  assert.equal(C.fileName(d), 'dewcade-strip-2026-12-10-0905.png');
  assert.equal(C.cleanName('  da\u0000ml\u001ba  '), 'damla');
  assert.equal(C.cleanName('abcdefghijklmnop'), 'abcdefghijkl');
  assert.equal(C.cleanName(undefined), '');
  assert.equal(C.frameOf('nope').id, 'rose');
  assert.deepEqual(C.FRAMES.map(f => f.id), ['rose', 'gold', 'teal', 'green']);
});
