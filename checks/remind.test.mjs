/* The rules for reminders (shared/reminders.js), with days written out by hand from the specification. And: the PC, which knows everything, and the phone, which only knows its plan, expect the same. */
import { message } from '../shared/push.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as R from '../shared/reminders.js';
import { planFor } from '../shared/phone.js';
import D from '../shared/dates.js';
import shape from '../shared/shape.js';
import W from '../shared/workout.js';
import { dice } from './compare.mjs';
import { practicePlanner } from './practice.mjs';

const T = '2027-01-13', at = (h, m = 0, d = 13) => new Date(2027, 0, d, h, m).getTime(), hm = (ms) => D.fmtTime(new Date(ms).getHours() * 60 + new Date(ms).getMinutes(), 24);
let n = 0; const item = (title, time, more) => ({ id: 'i' + ++n, title, date: T, time, dur: null, done: false, ...more });
/* only what is asked about: all other kinds are off */
const only = (...kinds) => R.KINDS.map((k) => k.id).filter((k) => !kinds.includes(k)), state = (more = {}) => { const s = shape.blank(); s.days = {}; s.savings = {}; s.diet = {}; Object.assign(s, more); s.own = { ...more.own }; return s; };
const list = (s, kinds, o = {}) => { s.own.remind = { ...s.own.remind, phone: only(...kinds) }; return R.reminders(s, T, o.to || T, o); }, times = (l) => l.map((m) => hm(m.at)), told = (l) => l.map((m) => `${hm(m.at)} ${m.title}`);

test('tasks at their time, calendar events 15 minutes before, and what was chosen for a single one', () => {
  const s = state({ items: [item('Call', 600), item('No time', null), item('Dentist', 870, { cal: 1 }), item('Train', 900, { remind: 30 }), item('Party', 1200, { cal: 1, remind: 0 }), item('Hush', 700, { remind: -1 }), item('Was done', 800, { done: true })] });
  assert.deepEqual(told(list(s, ['task', 'event'])), ['10:00 Call', '14:15 Dentist', '14:30 Train', '20:00 Party']); assert.deepEqual(told(list(s, ['event'])), ['14:15 Dentist', '20:00 Party']); assert.equal(list(s, ['event'])[0].body, '2:30 PM'); assert.match(list(s, ['task'])[0].open, /^task=i\d+@2027-01-13$/);
});
test('a delayed task reminds once more, at the new time', () => { const s = state({ items: [item('Call', 600)] }), a = list(s, ['task']), done = new Set(a[0].parts.map((x) => x.key)); assert.deepEqual(list(s, ['task'], { told: done }), Object.assign([], { screen: {} })); s.items[0].time = 660; assert.deepEqual(told(list(s, ['task'], { told: done })), ['11:00 Call']); });
test('quiet hours: from Good night to Good morning, nine hours at most, and never ending before the day turns at 6 AM', () => {
  const end = (days) => { const x = R.night(state({ days }), T); return [hm(x.start), hm(x.end), x.said]; }, y = '2027-01-12';
  assert.deepEqual(end({}), ['00:00', '09:00', false]); assert.deepEqual(end({ [y]: { down: at(23, 0, 12) } }), ['23:00', '08:00', false]); assert.deepEqual(end({ [y]: { down: at(1, 30) } }), ['00:00', '10:30', false], 'midnight stays quiet although Good night came later');
  assert.deepEqual(end({ [y]: { down: at(23, 0, 12) }, [T]: { up: at(6, 40) } }), ['23:00', '06:40', true]); assert.deepEqual(end({ [T]: { up: at(7, 10) } }), ['00:00', '07:10', true]); assert.deepEqual(end({ [T]: { up: at(10, 0) } }), ['00:00', '09:00', false], 'too late: the summary came already'); assert.deepEqual(end({ [y]: { down: at(20, 0, 12) } }), ['20:00', '06:00', false]);
  const own = R.night(state({ own: { remind: { from: 1380, to: 450 } } }), T); assert.deepEqual([hm(own.start), hm(own.end)], ['23:00', '07:30']); assert.equal(R.isQuiet(state(), at(3)), true); assert.equal(R.isQuiet(state(), at(9)), false); assert.equal(R.isQuiet(state({ days: { [T]: { up: at(7), down: at(22) } } }), at(22, 30)), true);
});
test('meals: each once, at its time, and later after a late Good morning', () => {
  assert.deepEqual(told(list(state(), ['meal'])), ['09:00 Breakfast', '13:30 Lunch', '18:15 Evening meal', '20:45 Dinner'], 'breakfast waits for the end of the quiet hours'); const s = state({ days: { [T]: { up: at(8, 30) } } }); assert.deepEqual(told(list(s, ['meal'])), ['09:00 Breakfast', '14:30 Lunch', '19:15 Evening meal', '21:45 Dinner']);
  s.diet = { [T]: { meals: { lunch: { name: 'Rice bowl', kcal: 602, protein: 56, eaten: true }, dinner: { name: 'Dal', kcal: 400, protein: 20 } }, more: [] } }; s.days[T].skip = ['evening']; const l = list(s, ['meal']); assert.deepEqual(told(l), ['09:00 Breakfast', '21:45 Dinner: Dal'], 'an eaten or skipped meal is quiet'); assert.equal(l[1].body, '400 kcal \u00b7 20 g'); assert.equal(l[1].open, 'meal=dinner');
});
test('savings: every three hours from Good morning or the end of the quiet hours, until the tick, Good night or the next quiet hours', () => {
  assert.deepEqual(times(list(state(), ['saving'])), ['12:00', '15:00', '18:00', '21:00']); assert.deepEqual(times(list(state({ days: { [T]: { up: at(7, 20) } } }), ['saving'])), ['10:20', '13:20', '16:20', '19:20', '22:20']); assert.deepEqual(times(list(state({ days: { [T]: { up: at(7, 20), down: at(18) } } }), ['saving'])), ['10:20', '13:20', '16:20']);
  assert.deepEqual(times(list(state({ days: { [T]: { up: at(10, 20) } } }), ['saving'])), ['13:20', '16:20', '19:20', '22:20'], 'a late Good morning asks about it too, so it counts from there');
  assert.deepEqual(times(list(state({ savings: { [T]: { on: T } } }), ['saving'])), []); assert.deepEqual(times(list(state({ own: { remind: { every: 360 } } }), ['saving'])), ['15:00', '21:00']); assert.deepEqual(times(list(state({ own: { off: ['savings'] } }), ['saving'])), []); assert.deepEqual(R.reminders(state({ own: { remind: { pc: only('saving') } } }), '2026-12-31', '2026-12-31', { where: 'pc' }).length, 0, 'the challenge begins on 1 January');
  const l = list(state(), ['saving']); assert.equal(l[0].title, '\u20b913 to save today'); assert.match(l[0].body, /around 3:00 PM, until you tick it/); assert.equal(l.at(-1).body, 'The last reminder for today'); assert.equal(l[0].open, 'savings');
});
test('habits: at a time or at a moment, on their days, and not when they are ticked', () => {
  const h = (id, remind, more) => ({ id, name: id, days: [], created: '2027-01-01', log: {}, remind, ...more }), s = state({ habits: [h('at', { at: 1000 }), h('lunch', { moment: 'lunch' }), h('up', { moment: 'up' }), h('night', { moment: 'night' }), h('none', undefined), h('sunday', { at: 900 }, { days: [0] }), h('ticked', { at: 910 }, { log: { [T]: 1 } }), h('later', { at: 920 }, { created: '2027-01-14' })] });
  assert.deepEqual(told(list(s, ['habit'])), ['09:00 up', '14:15 lunch', '16:40 at', '22:00 night']); s.days = { [T]: { up: at(7) } }; assert.equal(told(list(s, ['habit']))[0], '07:15 up'); s.own.remind = { from: 1260 }; assert.equal(told(list(s, ['habit'])).at(-1), '20:00 night', 'an hour before the quiet hours'); assert.equal(list(s, ['habit'])[0].open, 'habit=up@2027-01-13');
});
test('my own reminders: on their days', () => { const s = state({ own: { mine: [{ id: 'a', name: 'Vitamins', at: 600, days: [] }, { id: 'b', name: 'Plants', at: 1080, days: [0] }, { id: 'c', name: 'Bins', at: 1090, days: [3] }] } }); assert.deepEqual(told(list(s, ['mine'])), ['10:00 Vitamins', '18:10 Bins']); });
test('the morning summary: what is first, deadlines, what was left, the saving with what is owed, and what waited', () => {
  const due = (title, d) => item(title, null, { date: null, later: 1, due: d }), s = state({ savings: { '2027-01-01': { on: '2027-01-01' } }, items: [item('Run', 420), item('Call', 600), item('Old', 500, { date: '2027-01-11' }), due('Exam', '2027-01-16'), due('Form', '2027-01-14'), due('Not yet', '2027-01-15')] }), [m] = list(s, ['task', 'morning']);
  assert.equal(hm(m.at), '09:00'); assert.equal(m.title, 'Good morning'); assert.equal(m.open, 'morning'); const lines = m.body.split('\n'); assert.equal(lines[0], '7:00 AM  Run'); assert.equal(lines[1], 'First: Call, 10:00 AM'); assert.match(m.body, /Form: due tomorrow/); assert.match(m.body, /Exam: due/); assert.ok(!/Not yet/.test(m.body)); assert.match(m.body, /1 left from earlier/); assert.match(lines.at(-1), /^\u20b913 to save today, \u20b977 owed$/);
  s.days = { [T]: { up: at(8) } }; const l = list(s, ['task', 'morning']); assert.deepEqual(told(l), ['10:00 Call'], 'Good morning was said: no message'); assert.deepEqual(l.screen[T].map((x) => x.title), ['Run'], 'and what waited stands on that screen');
});
test('the summary names the workout, but not when it was done already', () => { const s = state({ items: [item('Gym', 420)] }); s.workout = { ...W.blank(), plans: [{ id: 'p', name: 'Push day', items: [{ ex: 'bench', sets: 1 }] }], dates: { [T]: 'p' } }; const said = () => list(s, ['morning', 'workout'])[0]?.body ?? ''; assert.match(said(), /Workout: Push day/); s.items[0].done = true; assert.ok(!/Push day/.test(said())); s.items = []; s.workout.sessions = [{ id: 'x', date: T, plan: 'p', name: 'Push day', items: [{ ex: 'bench', sets: 1 }], sets: [{ id: 'y', ex: 'bench', w: 60, u: 'kg', r: 5, at: 1 }], done: true, at: 1 }]; assert.ok(!/Push day/.test(said())); });
test('in the evening only what has a time of its own waits for the morning', () => { const s = state({ items: [item('Late film', 1380)], days: { [T]: { up: at(8), down: at(20) } } }), l = list(s, ['task', 'meal', 'morning', 'saving'], { to: '2027-01-14' }), next = l.find((m) => m.title === 'Good morning'); assert.equal(hm(next.at), '06:00'); assert.match(next.body, /11:00 PM {2}Late film/); assert.ok(!/Dinner/.test(next.body)); assert.ok(!l.some((m) => m.at > at(20) && m.at < next.at)); });
test('what falls within ten minutes comes as one, and nothing is moved to where it would be missed', () => {
  const s = state({ items: [item('Pay', 802)] }); const l = list(s, ['task', 'meal']).filter((m) => m.at > at(12)); assert.equal(told(l)[0], '13:22 Pay and 1 more'); assert.match(l[0].body, /Lunch: not chosen yet/); assert.equal(told(l).filter((x) => /Lunch/.test(x)).length, 0);
  assert.ok(told(list(s, ['task', 'meal'], { now: at(13, 25) })).includes('13:30 Lunch')); s.items[0].time = 790; assert.ok(told(list(s, ['task', 'meal'])).includes('13:30 Lunch'), 'twenty minutes is not close');
});
test('the last day of the plan says that the PC is needed', () => { const l = list(state(), ['task'], { to: '2027-01-15', ends: true }); assert.equal(l.length, 1); assert.equal(l[0].title, 'Your phone needs your PC'); assert.equal(l[0].at, at(12, 0, 15)); });
test('what is kept about reminders is repaired', () => {
  assert.equal(R.cleanRemind(null), null); assert.equal(R.cleanRemind({ every: 7, from: 600, to: 5, pc: ['x'], phone: 'all' }), null); assert.deepEqual(R.cleanRemind({ every: 120, from: 1380, to: 480, pc: ['meal', 'nonsense', 'meal'] }), { every: 120, from: 1380, to: 480, pc: ['meal'] });
  assert.deepEqual(R.cleanMine({ at: 5000, days: [9, 1, 1, 0] }), { at: 720, days: [0, 1] }); assert.deepEqual(R.cleanMine({ at: 30, days: [0, 1, 2, 3, 4, 5, 6] }), { at: 30, days: [] }); assert.equal(R.cleanHabit({ moment: 'noon' }), null); assert.deepEqual(R.cleanHabit({ moment: 'lunch', at: 5 }), { moment: 'lunch' }); assert.deepEqual(R.cleanHabit({ at: 0 }), { at: 0 }); assert.equal(R.cleanLead(7), null); assert.equal(R.cleanLead(-1), -1);
  const p = practicePlanner(T); p.items[1].remind = 30; p.items[2].remind = 'soon'; p.habits[0].remind = { at: 60 }; p.habits[1].remind = { at: 'x' }; p.own = { mine: [{ id: 'a', name: 'Vitamins', at: 600, days: [] }, { name: '' }], remind: { every: 60 } }; const s = shape.normalize(p); assert.equal(s.items[1].remind, 30); assert.ok(!('remind' in s.items[2])); assert.deepEqual(s.habits[0].remind, { at: 60 }); assert.ok(!('remind' in s.habits[1])); assert.equal(s.own.mine.length, 1); assert.deepEqual(s.own.remind, { every: 60 }); assert.deepEqual(shape.normalize(structuredClone(s)), s, 'and stays as it is');
});

test('the PC and the phone expect the same, on 200 random days', () => {
  let count = 0, many = 0; const kinds = new Set(); for (let seed = 1; seed <= 200; seed++) {
    const d = dice(seed * 31), p = practicePlanner(T), minute = d.upTo(1440), now = new Date(2027, 0, 13, 0, minute); p.days = {}; p.savings = {}; if (d.chance(0.5)) Object.assign(p.items[0], { done: false, time: 600 + d.upTo(600), repeat: { freq: 'day' } }); for (let k = 1; k < 13; k++) if (d.chance(0.6)) p.savings[`2027-01-${D.pad(k)}`] = { on: `2027-01-${D.pad(k)}` };
    if (d.chance(0.6)) p.days['2027-01-12'] = { up: at(8, 0, 12), down: at(21, d.upTo(300), 12) }; if (d.chance(0.6) && minute > 380) p.days[T] = { up: at(6, 10 + d.upTo(Math.min(minute, 700) - 375)) };
    for (const x of p.items) { if (d.chance(0.2)) x.cal = 1; if (d.chance(0.2)) x.remind = d.pick([...R.BEFORE, -1]); if (d.chance(0.15)) x.due = D.addDays(T, d.upTo(12) - 4); } for (const h of p.habits) if (d.chance(0.7)) h.remind = d.chance(0.5) ? { at: d.upTo(1440) } : { moment: d.pick(R.MOMENTS)[0] };
    p.own = { mine: [{ id: 'v', name: 'Vitamins', at: d.upTo(1440), days: d.chance(0.5) ? [] : [1, 3] }], off: ['diet', 'habits', 'savings', 'workout'].filter(() => d.chance(0.1)), remind: { every: d.pick(R.EVERY), phone: R.KINDS.map((k) => k.id).filter(() => d.chance(0.1)) } };
    if (d.chance(0.3)) for (let k = 0; k < 75; k++) p.items.push({ id: 'old' + k, title: 'Old ' + k, date: D.addDays(T, -20 - k), time: null, dur: null, done: false });
    const s = shape.normalize(p), plan = JSON.parse(JSON.stringify(planFor(s, now))), o = { ends: true, now: now.getTime() }, day = D.fromDate(now), a = R.reminders(s, day, plan.to, o), b = R.reminders(plan.state, day, plan.to, { ...o, older: plan.older }), flat = (l) => R.envelopes(l);
    assert.deepEqual(flat(b), flat(a), `seed ${seed}`); if (plan.older) many++; assert.deepEqual(Object.keys(b.screen).filter((x) => x >= day), Object.keys(a.screen).filter((x) => x >= day)); count += a.length; for (const m of a) for (const x of m.parts) kinds.add(x.kind);
    const keys = a.flatMap((m) => m.parts.map((x) => x.key)); assert.equal(new Set(keys).size, keys.length, 'each thing once'); assert.ok(a.every((m, i) => !i || m.at > a[i - 1].at), 'in order'); assert.ok(a.every((m) => !R.isQuiet(s, m.at)), 'nothing in the quiet hours');
  }
  assert.ok(count > 8000 && many > 30 && kinds.size === 10, `${count} ${[...kinds]}`);
});

/* the phone's small program that receives reminders, in a pretend browser: nothing is shown on this PC */
function worker() {
  const on = {}, out = { shown: [], opened: [], told: [], link: null, focused: 0, posted: [], closed: 0 }, windows = [], self = { addEventListener: (k, f) => { on[k] = f; }, registration: { scope: 'https://x.test/p/', showNotification: async (t, o) => { out.shown.push({ title: t, ...o }); } }, clients: { matchAll: async () => windows, openWindow: async (u) => { out.opened.push(u); }, claim() {} }, skipWaiting() {} };
  vm.runInNewContext(fs.readFileSync(new URL('../phone/sw.js', import.meta.url), 'utf8'), { self, caches: {}, URL, Response, indexedDB: { open: () => { const r = {}, g = {}; setTimeout(() => { r.result = { close() {}, transaction: () => ({ objectStore: () => ({ get: () => { setTimeout(() => { g.result = out.link; g.onsuccess(); }); return g; } }) }) }; r.onsuccess(); }); return r; } }, fetch: async (u, o) => { out.told.push([u, o.headers.Authorization, o.body]); throw new Error('no internet here'); }, location: { origin: 'https://x.test' }, console, encodeURI });
  const send = async (k, e) => { let w; on[k]({ ...e, waitUntil: (p) => { w = p; } }); await w; }; return { out, windows, push: (x) => send('push', { data: x === undefined ? null : { json: () => JSON.parse(x) } }), press: (data) => send('notificationclick', { notification: { data, close: () => { out.closed++; } } }) };
}
test('the phone shows each message that comes, also a broken one, and pressing it opens what it is about', async () => {
  const w = worker(); await w.push(message({ title: 'Lunch', body: '602 kcal', open: 'meal=lunch' }, 'x', 'https://x.test/p/')); assert.deepEqual(w.out.told, [], 'no phone that is not joined tells anything'); w.out.link = { pass: 'mine' }; await w.push('not json'); await w.push(undefined); await w.push(JSON.stringify({ notification: { title: 5 } })); assert.deepEqual(w.out.told, Array(3).fill(['api/phone', 'Bearer mine', '{"came":true}']), 'the helper hears that it came, and nothing about what it says'); assert.deepEqual(w.out.shown.map((x) => [x.title, x.data.open]), [['Lunch', 'meal=lunch'], ['A reminder', ''], ['A reminder', ''], ['A reminder', '']]); assert.ok(w.out.shown.slice(1).every((x) => x.body));
  await w.press({ open: 'task=a b@2027-01-13' }); assert.deepEqual(w.out.opened, ['./#task=a%20b@2027-01-13']); w.windows.push({ url: 'https://x.test/p/', postMessage: (m) => w.out.posted.push({ ...m }), focus: () => { w.out.focused++; } }); await w.press({ open: 'savings' }); assert.deepEqual([w.out.posted, w.out.focused, w.out.opened.length, w.out.closed], [[{ open: 'savings' }], 1, 1, 2]);
});
