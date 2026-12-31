/* The habits of the Windows app: times a week, amounts, and days that pause a streak. A plain habit must behave exactly as in the original. */
import test from 'node:test';
import assert from 'node:assert/strict';
import D from '../shared/dates.js';
import * as H from '../shared/habits.js';
import { cleanLived } from '../shared/own.js';
import shape from '../shared/shape.js';

const T = '2027-03-10' /* a Wednesday */, back = (n) => D.addDays(T, -n), habit = (more) => ({ id: 'h', name: 'Read', days: [], created: '2027-01-01', log: {}, ...more }), log = (...days) => Object.fromEntries(days.map((d) => [d, 1]));
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

test('a plain habit has the same streaks as before, on 2,000 random ones', () => {
  for (let k = 0; k < 2000; k++) { const days = rnd() < 0.5 ? [] : [0, 1, 2, 3, 4, 5, 6].filter(() => rnd() < 0.6), h = habit({ days, created: back(Math.floor(rnd() * 90)), log: log(...Array.from({ length: 100 }, (_, i) => back(i)).filter(() => rnd() < 0.8)) });
    assert.equal(H.streak(h, T, {}, 1), D.streak(h, T)); assert.equal(H.best(h, T, {}, 1), D.bestStreak(h, T)); assert.equal(H.asked(h, T, 1), D.scheduled(h, T));
    const s = { items: [], habits: [h], water: {}, focus: { sessions: [] } }, start = D.addDays(D.startOfWeek(T, 1), -7 * Math.floor(rnd() * 5)), a = D.weekNumbers(s, start, T), b = H.weekOf(h, start, T, {}); assert.deepEqual([b.kept, b.due], [a.kept, a.due]); }
});
test('a sick day, a journey or a rest day pauses a streak instead of ending it', () => {
  const h = habit({ log: log(back(1), back(2), back(5), back(6)) }); assert.equal(H.streak(h, T, {}), 2); const days = {}; H.pause(days, back(4), back(3), 'sick'); assert.equal(H.streak(h, T, days), 4); assert.equal(H.best(h, T, days), 4);
  /* only the days that are paused: one more empty day still ends it */
  H.pause(days, back(3), back(3), null); assert.equal(H.streak(h, T, days), 2); assert.deepEqual(Object.keys(days), [back(4)]);
  /* nothing is expected on such a day, but what was done on it still counts */
  assert.equal(H.due(h, back(4), days, 1), false); h.log[back(4)] = 1; h.log[back(3)] = 1; assert.equal(H.streak(h, T, days), 6);
});
test('three times a week, on any days', () => {
  const mon = D.startOfWeek(T, 1), h = habit({ week: 3, created: '2027-01-01', log: log(D.addDays(mon, -14), D.addDays(mon, -12), D.addDays(mon, -8), D.addDays(mon, -7), D.addDays(mon, -6), D.addDays(mon, -1), mon) });
  assert.equal(H.streak(h, T, {}, 1), 2); assert.equal(H.asked(h, T, 1), true); assert.equal(H.timesIn(h, mon), 1); h.log[D.addDays(mon, 1)] = 1; assert.equal(H.asked(h, T, 1), true); h.log[T] = 1; assert.equal(H.streak(h, T, {}, 1), 3); assert.equal(H.best(h, T, {}, 1), 3);
  /* done often enough: it leaves the list of the other days, and stays on those where it was done */
  assert.equal(H.asked(h, D.addDays(T, 1), 1), false); assert.equal(H.asked(h, T, 1), true); assert.equal(H.asked(h, D.addDays(T, 5), 1), true);
  /* a week that was too short because of a sick day is left out, not lost */
  delete h.log[D.addDays(mon, -6)]; assert.equal(H.streak(h, T, {}, 1), 1); const days = {}; H.pause(days, D.addDays(mon, -4), D.addDays(mon, -4), 'travel'); assert.equal(H.streak(h, T, days, 1), 2);
});
test('times a week in the numbers of the week: only what cannot be caught up counts as missed', () => {
  const mon = D.startOfWeek(T, 1), h = habit({ week: 3, log: log(mon) }); assert.deepEqual(H.weekOf(h, mon, T, {}), { kept: 1, due: 1 }); assert.deepEqual(H.weekOf(h, mon, D.addDays(mon, 5), {}), { kept: 1, due: 2 }); assert.deepEqual(H.weekOf(h, mon, D.addDays(mon, 9), {}), { kept: 1, due: 3 });
  const days = {}; H.pause(days, D.addDays(mon, 1), D.addDays(mon, 5), 'sick'); assert.deepEqual(H.weekOf(h, mon, D.addDays(mon, 9), days), { kept: 1, due: 2 });
  assert.deepEqual(H.weekOf(habit({ week: 3, created: D.addDays(mon, 20) }), mon, T, {}), { kept: 0, due: 0 });
});
test('an amount: a part counts as progress, enough of it ticks the day', () => {
  const h = habit({ amount: { n: 20, unit: 'pages' }, log: log(back(2), back(3)) }); H.put(h, back(1), 12); assert.equal(h.log[back(1)], undefined); assert.equal(H.ofAmount(h, back(1)), '12 of 20 pages');
  /* it keeps the streak going, and does not add a day to it */ assert.equal(H.streak(h, T, {}), 2); H.put(h, back(1), 25); assert.equal(H.streak(h, T, {}), 3); assert.equal(H.ofAmount(h, back(1)), '25 of 20 pages');
  H.tick(h, back(1), false); assert.equal(H.amountOn(h, back(1)), 0); assert.equal('part' in h, false); H.put(h, T, 5); H.tick(h, T, true); assert.equal(H.amountOn(h, T), 20); H.tick(h, T, false); assert.equal(H.amountOn(h, T), 5); H.put(h, T, 0); assert.equal('part' in h, false);
  assert.equal(H.weekOf(habit({ amount: { n: 20, unit: '' }, part: { [back(1)]: 3 }, created: back(1) }), D.startOfWeek(T, 1), back(1), {}).due, 0);
});
test('another amount from today on leaves the days before as they were', () => {
  const h = habit({ amount: { n: 20, unit: 'pages' }, log: log(back(5)), part: { [back(4)]: 12 } }); H.ask(h, 10, 'pages', T); assert.deepEqual(h.amount, { n: 10, unit: 'pages', was: [[back(1), 20]] }); assert.deepEqual([H.amountOn(h, back(5)), h.log[back(4)], H.ofAmount(h, back(4))], [20, undefined, '12 of 20 pages']);
  /* twice on one day: only the last one counts. What was done today can be enough now */
  H.put(h, T, 10); assert.equal(h.log[T], 1); H.ask(h, 30, 'pages', T); assert.deepEqual([h.amount.was, H.askedOn(h, T), H.askedOn(h, back(9))], [[[back(1), 20]], 30, 20]); H.put(h, back(1), 20); assert.equal(h.log[back(1)], 1);
  /* before anything was done there is nothing to keep */ const f = habit({}); H.ask(f, 5, 'km', T); H.ask(f, 8, 'km', T); assert.deepEqual(f.amount, { n: 8, unit: 'km' });
  const fix = (was) => shape.normalize({ habits: [{ id: 'a', name: 'x', created: '2027-01-01', log: {}, amount: { n: 9, unit: 'km', was } }] }).habits[0].amount; assert.deepEqual(fix([[back(9), 5], [back(20), 4], ['soon', 3], [back(2), -1], 7, [back(1), 6]]), { n: 9, unit: 'km', was: [[back(9), 5], [back(1), 6]] }); assert.deepEqual(fix('x'), { n: 9, unit: 'km' });
});
test('a goal counts the days of a habit, or adds up what it did', () => {
  const read = habit({ id: 'r', amount: { n: 20, unit: 'pages' }, log: log('2026-12-31', back(3), back(2)), part: { [back(2)]: 34.5, [back(1)]: 12 } }), plain = habit({ id: 'p', log: log(back(1)) }), of = (g) => H.forGoal(g, [read, plain], 2027);
  assert.equal(H.total(read, 2027), 66.5); assert.equal(H.total(read, 2026), 20); assert.deepEqual([of({ habitId: 'r' }).n, of({ habitId: 'r', adds: true }).n, of({ habitId: 'p', adds: true }).n, of({ habitId: 'gone' }), of({})], [2, 66.5, 1, null, null]); assert.equal(H.total(habit({ amount: { n: 0.1, unit: 'l' }, part: { [back(1)]: 0.1, [back(2)]: 0.2 } }), 2027), 0.3);
  const goal = (x) => shape.normalize({ habits: [read], goals: [{ id: 'g', title: 'Read', steps: [], ...x }] }).goals[0]; assert.equal(goal({ habitId: 'r', adds: 1 }).adds, true); assert.equal('adds' in goal({ habitId: 'r' }), false); assert.equal('adds' in goal({ adds: true }), false);
});
test('what is loaded is repaired', () => {
  const fix = (x) => shape.normalize({ habits: [{ id: 'a', name: 'x', created: '2027-01-01', log: {}, ...x }] }).habits[0]; assert.deepEqual(fix({ week: 3, days: [1, 2] }), { id: 'a', name: 'x', days: [], created: '2027-01-01', log: {}, week: 3 });
  assert.equal(fix({ week: 9 }).week, undefined); assert.equal(fix({ amount: { n: -1 } }).amount, undefined); assert.deepEqual(fix({ amount: { n: 20, unit: 'pages' }, part: { '2027-01-02': 12, x: 3, '2027-01-03': 'a' } }).part, { '2027-01-02': 12 }); assert.equal(fix({ part: { '2027-01-02': 12 } }).part, undefined);
  assert.deepEqual(cleanLived({ off: 'sick' }), { off: 'sick' }); assert.equal(cleanLived({ off: 'lazy' }), null); assert.deepEqual([H.number('1,200'), H.number('2,5'), H.number('x'), H.number('0')], [1200, 2.5, null, null]);
});
test('paused days are told together', () => { const days = { [back(9)]: { up: 5 } }; H.pause(days, back(9), back(7), 'travel'); H.pause(days, back(6), back(6), 'sick'); assert.deepEqual(H.pauses(days, back(30)), [{ from: back(9), to: back(7), off: 'travel' }, { from: back(6), to: back(6), off: 'sick' }]); H.pause(days, back(9), back(6), null); assert.deepEqual(days, { [back(9)]: { up: 5 } }); });
