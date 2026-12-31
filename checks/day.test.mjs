/* The day in one line, the next meal, and the workout that ticks the gym task. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { line, partOf, nextMeal, trained, isGym } from '../shared/day.js';

const DAY = '2027-01-13', t = (id, time, more = {}, done = false) => ({ item: { id, title: id, date: DAY, time, ...more }, date: DAY, done }), meals = (eaten = '', none = '') => [['breakfast', 480], ['lunch', 810], ['evening', 1095], ['dinner', 1245]].map(([id, at]) => ({ id, name: id, at, x: none.includes(id[0]) ? null : { name: 'food ' + id, eaten: eaten.includes(id[0]) } })), run = (o) => line({ day: DAY, tasks: [], meals: null, workout: null, dues: [], now: null, ...o }), keys = (l) => l.beads.map((b) => b.key);

test('day: tasks, meals, the workout and deadlines stand in the order of their times', () => {
  const l = run({ tasks: [t('call', 600), t('gym', 1020), t('post', null), t('mail', null, { part: 'afternoon' }), t('trip', null, { end: '2027-01-15' }), t('meet', 810, { cal: 1 })], meals: meals('b'), workout: { name: 'Push day', done: false, at: null }, dues: [{ id: 'form', title: 'Form', date: '2027-01-14' }, { id: 'bill', title: 'Bill', dueAt: 720 }, { id: 'call', title: 'call' }], now: 700 });
  assert.deepEqual(keys(l), ['m-breakfast', 't-call', 'd-bill', 't-meet', 'm-lunch', 't-mail', 't-gym', 'm-evening', 'm-dinner', 'd-form']); assert.equal(l.now, 2, 'now stands after what has begun'); assert.equal(l.anytime, 2, 'things without a time are not on the line');
  const by = Object.fromEntries(l.beads.map((b) => [b.key, b])); assert.deepEqual([by['t-gym'].kind, by['t-gym'].more], ['workout', 'Push day']); assert.equal(by['t-meet'].kind, 'event'); assert.equal(by['m-breakfast'].done, true); assert.equal(by['m-breakfast'].more, 'breakfast'); assert.equal(by['t-mail'].part, 'afternoon'); assert.equal(by['d-form'].part, 'day');
});
test('day: the workout stands on the line once', () => {
  const w = { name: 'Leg day', done: false, at: null }; assert.deepEqual(keys(run({ workout: w, meals: meals() })), ['m-breakfast', 'm-lunch', 'w', 'm-evening', 'm-dinner'], 'before the meal that comes after it'); assert.deepEqual(keys(run({ workout: { ...w, done: true, at: 500 }, meals: meals() })), ['m-breakfast', 'w', 'm-lunch', 'm-evening', 'm-dinner'], 'where it was done'); assert.deepEqual(keys(run({ workout: w, tasks: [t('leg day', 400), t('Training plan', 500)] })), ['t-leg day', 't-Training plan']); assert.equal(run({ workout: w, tasks: [t('leg day', 400)] }).beads[0].more, '');
  assert.deepEqual(run({}).beads, []); assert.equal(run({ tasks: [t('a', 600)], now: 1500 }).now, 1, '1 AM is after everything'); assert.equal(run({ tasks: [t('a', 600)], now: 400 }).now, 0); assert.equal(run({ tasks: [t('a', 600)] }).now, null, 'another day has no now');
});
test('day: which part it is', () => { assert.deepEqual([360, 719, 720, 1019, 1020, 1319, 1320, 1500, 1799].map(partOf), ['morning', 'morning', 'day', 'day', 'evening', 'evening', 'night', 'night', 'night']); });
test('day: the meal that comes forward', () => {
  const n = (eaten, now, tr) => nextMeal(meals(eaten), now, tr)?.id ?? null; assert.equal(n('', 700), 'lunch', 'breakfast is long gone'); assert.equal(n('', 560), 'breakfast'); assert.equal(n('b', 560), 'lunch'); assert.equal(n('b', 899), 'lunch'); assert.equal(n('b', 901), 'evening'); assert.equal(n('b', 901, true), 'evening'); assert.equal(n('b', 800, true), 'evening', 'straight after the workout'); assert.equal(n('b', 500, true), 'lunch', 'a workout in the morning is followed by lunch'); assert.equal(n('ble', 1200), 'dinner'); assert.equal(n('ble', 1500), 'dinner', 'still to tick at 1 AM'); assert.equal(n('bled', 1300), null); assert.equal(n('bld', 1250, true), 'evening');
});
test('day: a finished workout ticks the gym task', () => {
  const items = () => [{ id: 'g', title: 'Go to the gym', date: DAY, done: false }, { id: 'r', title: 'Workout', date: '2027-01-01', repeat: { freq: 'day' }, skip: [], doneOn: {} }, { id: 'x', title: 'Gym', date: '2027-01-12', done: false }, { id: 'c', title: 'Gym class', date: DAY, cal: 1, done: false }]; let l = items(); assert.equal(trained(l, DAY, 'Push day').id, 'g'); assert.deepEqual([l[0].done, l[0].doneAt, l[1].doneOn, l[2].done, l[3].done], [true, DAY, {}, false, false]); l = items().slice(1); trained(l, DAY, ''); assert.deepEqual(l[0].doneOn, { [DAY]: 1 }); assert.equal(trained(l, DAY, ''), null, 'once is enough'); assert.equal(trained(items().slice(2), DAY, ''), null);
  for (const x of ['Gym', 'gym at 7', 'Work out', 'Evening workout', 'Exercise', 'push day']) assert.equal(isGym(x, 'Push day'), true, x); for (const x of ['Gymnastics show', 'Buy exercises book', 'Pushy day', 'Dinner']) assert.equal(isGym(x, 'Push day'), false, x);
});
