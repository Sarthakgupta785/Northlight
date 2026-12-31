/* The app lock: background/pin.js. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { pinLock } from '../background/pin.js';

function made(notes = {}) { let t = 1000, news = 0; const data = { note: (k, v) => { if (v === undefined) return notes[k] ?? null; notes[k] = JSON.parse(JSON.stringify(v)); } }, make = () => pinLock({ data, now: () => t, every: 0, changed: () => { news++; } }); return { notes, make, pin: make(), on: (min) => { t += min * 60e3; }, get news() { return news; } }; }
const first = { pin: '482915', minutes: 5, covers: 'all' };

test('pin: locks, opens with the PIN only, and keeps neither the PIN nor the code', async () => {
  const m = made(), p = m.pin; assert.deepEqual([p.state().set, p.state().locked, p.all()], [false, false, false]); p.lock(); assert.equal(p.state().locked, false, 'without a PIN nothing locks');
  for (const pin of ['', '12345', '12345a', '\u0661\u0662\u0663\u0664\u0665\u0666', '1'.repeat(33)]) assert.deepEqual(await p.set({ ...first, pin }), { problem: 'digits' }, pin); assert.deepEqual(await p.set({ ...first, minutes: 0 }), { problem: 'failed' }); assert.deepEqual(await p.set({ ...first, covers: 'none' }), { problem: 'failed' });
  const { code } = await p.set(first); assert.match(code, /^([A-HJKMNP-Z2-9]{4}-){3}[A-HJKMNP-Z2-9]{4}$/); assert.equal(p.state().locked, false); assert.equal(m.news, 1); const kept = JSON.stringify(m.notes); assert.ok(!kept.includes('482915') && !kept.includes(code) && !kept.includes(code.replaceAll('-', '')));
  p.lock(); assert.deepEqual([p.state().locked, p.all(), m.news], [true, true, 2]); assert.equal(await p.open('482916'), 'wrong'); assert.equal(p.state().locked, true); assert.equal(p.state().left, 4); assert.equal(await p.open('482915'), null); assert.deepEqual([p.state().locked, p.state().left, m.news], [false, 5, 3]);
  assert.equal(m.make().state().locked, true, 'it starts locked');
});
test('pin: locks after the minutes that were chosen', async () => {
  const m = made(), p = m.pin; await p.set(first); m.on(4.9); p.check(); assert.equal(p.state().locked, false); p.used(); m.on(4.9); p.check(); assert.equal(p.state().locked, false, 'it was used'); m.on(0.2); p.check(); assert.equal(p.state().locked, true); p.used(); assert.equal(p.state().locked, true); assert.equal(await p.open('482915'), null); m.on(4); p.check(); assert.equal(p.state().locked, false, 'counted from the opening');
  assert.deepEqual(await p.set({ old: '482915', minutes: 30, covers: 'part' }), { code: null }); m.on(29); p.check(); assert.equal(p.state().locked, false); m.on(1); p.check(); assert.deepEqual([p.state().locked, p.all(), p.state().covers], [true, false, 'part']);
});
test('pin: after five wrong tries each new one waits longer, up to 15 minutes, also after a restart', async () => {
  const m = made(); let p = m.pin; await p.set(first); p.lock(); for (let i = 0; i < 4; i++) { assert.equal(await p.open('000000'), 'wrong'); assert.equal(p.state().wait, 0); } const waits = [];
  for (let i = 0; i < 7; i++) { assert.equal(await p.open('000000'), 'wrong'); waits.push(p.state().wait); assert.equal(await p.open('482915'), 'wait', 'not even the right one'); if (i === 2) { p = m.make(); assert.equal(p.state().wait, 120, 'a restart does not shorten it'); } m.on(p.state().wait / 60); } assert.deepEqual(waits, [30, 60, 120, 300, 600, 900, 900]);
  assert.equal(await p.open('482915'), null); assert.deepEqual([p.state().wait, p.state().left], [0, 5]); p.lock(); const all = await Promise.all(Array.from({ length: 8 }, () => p.open('111111'))); assert.deepEqual(all.filter((x) => x === 'wrong').length, 5, 'many at once do not get more tries');
});
test('pin: the recovery code opens it once the PIN is forgotten, and then a new PIN can be set', async () => {
  const m = made(), p = m.pin, { code } = await p.set(first); p.lock(); for (let i = 0; i < 6; i++) await p.open('000000'); assert.equal(await p.recover('AAAA-AAAA-AAAA-AAAA'), 'wrong'); assert.equal(p.state().locked, true); assert.equal(await p.recover(' ' + code.toLowerCase().replaceAll('-', ' ')), null, 'however it is typed, and without waiting'); assert.deepEqual([p.state().locked, p.state().fresh, p.state().wait], [false, true, 0]);
  assert.deepEqual(await p.set({ minutes: 60, covers: 'part' }), { problem: 'wrong' }, 'nothing else without the PIN'); const again = await p.set({ ...first, pin: '777777' }); assert.ok(again.code && again.code !== code); assert.equal(p.state().fresh, false); p.lock(); assert.equal(await p.recover(code), 'wrong', 'the old code is gone'); assert.equal(await p.open('482915'), 'wrong'); assert.equal(await p.open('777777'), null);
});
test('pin: changing it and switching it off need the PIN', async () => {
  const m = made(), p = m.pin; await p.set(first); assert.deepEqual(await p.set({ ...first, pin: '999999' }), { problem: 'wrong' }); assert.deepEqual(await p.set({ ...first, pin: '999999', old: '111111' }), { problem: 'wrong' }); assert.equal(await p.off('111111'), 'wrong'); assert.equal(p.state().left, 2, 'these count too'); assert.equal(await p.off('482915'), null); assert.equal(p.state().set, false); p.lock(); assert.equal(p.state().locked, false); assert.equal(m.make().state().locked, false);
  await p.set(first); p.lock(); assert.deepEqual(await p.set({ ...first, old: '482915', pin: '555555' }), { problem: 'failed' }, 'not while it is locked');
});
