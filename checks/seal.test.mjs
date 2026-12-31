/* The lock between PC and phone, and the square code that joins them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { newSecret, codeOf, readCode, inSquare, keysOf, seal, unseal, labelOf, printOf, from64, to64 } from '../shared/seal.js';
import { draw, find, readSquare, repairFor, repair, wordsOf, SIZE } from '../shared/square.js';
import { dice } from './compare.mjs';

test('the code: typed as people type, and every slip is noticed', () => {
  for (let i = 0; i < 200; i++) {
    const s = newSecret(), code = codeOf(s); assert.match(code, /^([0-9A-HJKMNP-TV-Z]{4}-){6}[0-9A-HJKMNP-TV-Z]{4}$/); assert.deepEqual(readCode(code), s); assert.deepEqual(readCode(` ${code.toLowerCase().replaceAll('-', ' ')} `), s); assert.deepEqual(readCode(code.replaceAll('0', 'O').replaceAll('1', i % 2 ? 'l' : 'i')), s); assert.deepEqual(readCode(inSquare(s)), s);
    const c = code.replaceAll('-', ''), at = i % 28, other = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[(i * 7 + 3) % 32]; if (c[at] !== other) assert.equal(readCode(c.slice(0, at) + other + c.slice(at + 1)), null, 'one wrong letter'); if (at < 27 && c[at] !== c[at + 1]) assert.equal(readCode(c.slice(0, at) + c[at + 1] + c[at] + c.slice(at + 2)), null, 'two letters the wrong way round');
  }
  for (const x of ['', 'hello', 'U'.repeat(28), '0'.repeat(27), '0'.repeat(28), null, undefined, 'https://example.com/x']) assert.equal(readCode(x), null, String(x));
});

test('a locked note opens only with the same secret, as the same kind, and unchanged', async () => {
  const a = await keysOf(newSecret()), b = await keysOf(newSecret()), what = { items: [{ title: 'Dentist \u20b9 \u0928\u092e\u0938\u094d\u0924\u0947' }], n: 1 }, note = await seal(a, 'plan', what); assert.deepEqual(await unseal(a, 'plan', note), what);
  await assert.rejects(unseal(b, 'plan', note)); await assert.rejects(unseal(a, 'acts', note)); const bytes = from64(note); for (const i of [0, 11, 12, 100, bytes.length - 1]) { const x = bytes.slice(); x[i] ^= 1; await assert.rejects(unseal(a, 'plan', to64(x)), 'changed at ' + i); } await assert.rejects(unseal(a, 'plan', note.slice(0, -8)));
  assert.doesNotMatch(Buffer.from(bytes).toString('latin1'), /Dentist/); assert.notEqual(await seal(a, 'plan', what), note, 'never twice the same'); assert.equal((await seal(a, 'plan', 'x')).length, (await seal(a, 'plan', 'x'.repeat(400))).length, 'its length says nothing');
  const s = newSecret(), one = await keysOf(s), two = await keysOf(s); assert.deepEqual(await unseal(two, 'plan', await seal(one, 'plan', what)), what); assert.equal(one.pass, two.pass); assert.equal(await labelOf(one, 't:x@2027-01-01'), await labelOf(two, 't:x@2027-01-01')); assert.notEqual(await labelOf(one, 'a'), await labelOf(one, 'b')); assert.notEqual(await labelOf(a, 'a'), await labelOf(b, 'a'));
  assert.notEqual(await printOf(one.pass), one.pass); await assert.rejects(crypto.subtle.exportKey('raw', one.lock), 'the key cannot be taken out again');
});

test('the square code follows the standard: its own worked example', () => {
  /* "HELLO WORLD", version 1, medium repair, as every description of the standard shows it */
  const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]; assert.deepEqual(wordsOf('HELLO WORLD', 16), data); assert.deepEqual(repairFor(data, 10), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
});

test('up to 9 wrong ones in a block are put right, and more are not taken for good', () => {
  const d = dice(5), data = Array.from({ length: 17 }, () => d.upTo(255)), all = [...data, ...repairFor(data, 18)];
  for (let n = 0; n <= 9; n++) for (let i = 0; i < 30; i++) { const w = [...all]; for (const at of [...w.keys()].sort(() => d.upTo(99) - 50).slice(0, n)) w[at] ^= 1 + d.upTo(254); assert.deepEqual(repair(w, 18), all, `${n} wrong`); }
  let fooled = 0; for (let i = 0; i < 200; i++) { const w = [...all]; for (const at of [...w.keys()].sort(() => d.upTo(99) - 50).slice(0, 14)) w[at] ^= 1 + d.upTo(254); if (repair(w, 18)) fooled++; } assert.ok(fooled <= 1, `${fooled} of 200`);
});

/* a camera picture of the square: turned, leaning, small or large, unsharp, noisy, half in the shade */
function photo(m, d, { w = 480, h = 480, unit = 7, turn = 0, lean = 0, noise = 0, blur = 0, shade = 0, dark = 20, light = 235 }) {
  const g = new Float32Array(w * h), cos = Math.cos(turn), sin = Math.sin(turn), mid = SIZE / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { const X = x + ox - w / 2, Y = y + oy - h / 2, z = 1 + (lean * Y) / h, a = (X * cos + Y * sin) / unit / z + mid, b = (-X * sin + Y * cos) / unit / z + mid, r = Math.floor(b), c = Math.floor(a); v += r >= 0 && c >= 0 && r < SIZE && c < SIZE ? (m[r][c] ? dark : light) : r >= -4 && c >= -4 && r < SIZE + 4 && c < SIZE + 4 ? light : 90 + 60 * Math.sin(x / 9) * Math.cos(y / 13); } g[y * w + x] = (v / 4) * (1 - shade * (x / w)); }
  for (let n = 0; n < blur; n++) { const s = g.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; g[i] = (s[i] * 4 + (s[i - 1] + s[i + 1] + s[i - w] + s[i + w]) * 2 + s[i - w - 1] + s[i - w + 1] + s[i + w - 1] + s[i + w + 1]) / 16; } }
  const data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const v = g[i] + (noise ? (d.upTo(200) / 100 - 1) * noise : 0); data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v; data[i * 4 + 3] = 255; } return { data, width: w, height: h };
}
test('the camera reads it: turned, leaning, far, near, unsharp, in the shade', () => {
  const d = dice(9); let n = 0, slow = 0; const see = (o) => { const text = inSquare(newSecret()), m = draw(text); assert.equal(readSquare(m), text); const p = photo(m, d, o), t = performance.now(), got = find(p); slow = Math.max(slow, performance.now() - t); assert.equal(got, text, JSON.stringify(o)); n++; };
  for (const unit of [3.5, 5, 7, 10]) for (const turn of [0, 0.1, -0.35, 0.785, 1.57, 2.6, 3.14]) see({ unit, turn, noise: 12, blur: 1 });
  for (const lean of [-0.5, -0.25, 0.25, 0.5]) for (const turn of [0, 0.3, -0.7]) see({ lean, turn, noise: 10, blur: 1, unit: 8 }); see({ shade: 0.7, noise: 8, blur: 1 }); see({ shade: 0.8, turn: 0.4, blur: 2, unit: 9 }); see({ dark: 90, light: 170, noise: 10, blur: 1 }); see({ blur: 3, unit: 8 });
  assert.equal(n, 44); assert.ok(slow < 700, `${Math.round(slow)} ms for one picture`);
});
test('a picture without one, or with half of one, gives nothing', () => {
  const d = dice(3), w = 320, h = 320; for (const kind of ['noise', 'stripes', 'grey', 'covered']) { let p; if (kind === 'covered') { p = photo(draw(inSquare(newSecret())), d, { w, h }); for (let y = 0; y < h; y++) for (let x = 0; x < w * 0.55; x++) for (let k = 0; k < 3; k++) p.data[(y * w + x) * 4 + k] = 200; } else { const data = new Uint8ClampedArray(w * h * 4).fill(255); for (let i = 0; i < w * h; i++) data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = kind === 'noise' ? d.upTo(255) : kind === 'grey' ? 128 : (i % w) % 14 < 7 ? 0 : 255; p = { data, width: w, height: h }; } assert.equal(find(p), null, kind); }
});
