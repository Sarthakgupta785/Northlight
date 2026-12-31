/* Life areas, deadlines and carrying over: the rules, the sentence, and how they are kept. */
import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../shared/commands.js';
import P from '../shared/sentence.js';
import shape from '../shared/shape.js';
import * as T from '../shared/tasks.js';
import { split, join, follow, merge } from '../shared/records.js';
import * as backup from '../shared/backup-text.js';
import { sheets } from '../shared/excel.js';
import { sentences, commands } from './sentences.mjs';
import { dice } from './compare.mjs';

const TODAY = '2027-01-13', now = new Date(2027, 0, 13, 10, 20), reads = (day = TODAY) => (t) => C.understand(t, { now, defaultDate: day, items: [], habits: [] }), say = (t, later = true) => T.readMore(t, reads(), T.AREAS, later), one = (t, later) => { const l = say(t, later); assert.equal(l.length, 1, t); const x = l[0]; return [x.title, x.date, x.time ?? null, x.area ?? null, x.due ?? null, x.dueAt ?? null]; };

test('tasks: a sentence can say the deadline and the life area', () => {
  assert.deepEqual(one('physics essay due friday #study'), ['Physics essay', null, null, 'study', '2027-01-15', null], 'a deadline and no day: no day yet');
  assert.deepEqual(one('send proposal tomorrow at 3pm due friday'), ['Send proposal', '2027-01-14', 900, null, '2027-01-15', null]);
  assert.deepEqual(one('essay is due on friday 5pm'), ['Essay', null, null, null, '2027-01-15', 1020]); assert.deepEqual(one('essay, due jan 20, #study'), ['Essay', null, null, 'study', '2027-01-20', null]);
  assert.deepEqual(one('assignment deadline 20 january'), ['Assignment', null, null, null, '2027-01-20', null]); assert.deepEqual(one('project due in 2 weeks'), ['Project', null, null, null, '2027-01-27', null]);
  assert.deepEqual(one('essay due today'), ['Essay', TODAY, null, null, TODAY, null], 'due today is for today'); assert.deepEqual(one('essay due friday', false), ['Essay', TODAY, null, null, '2027-01-15', null], 'in the box of a day it stays on that day');
  assert.deepEqual(one('#career update cv friday'), ['Update cv', '2027-01-15', null, 'career', null, null]); assert.deepEqual(one('run 5 km #fit'), ['Run 5 km', TODAY, null, 'fitness', null, null], 'the first letters are enough');
  const two = say('submit form, due friday, gym at 7pm #fitness'); assert.deepEqual(two.map((x) => [x.title, x.date, x.due ?? null, x.area ?? null]), [['Submit form', null, '2027-01-15', null], ['Gym', TODAY, null, 'fitness']], 'the deadline of one thing is not the day of the next');
  const pair = say('essay due friday, call sam due tomorrow at 4pm'); assert.deepEqual(pair.map((x) => [x.title, x.due, x.dueAt]), [['Essay', '2027-01-15', null], ['Call sam', '2027-01-14', 960]], 'each its own');
  const day = say('friday: essay #study, gym at 7 #fit'); assert.deepEqual(day.map((x) => [x.title, x.date]), [['Essay', '2027-01-15'], ['Gym', '2027-01-15']]);
});
test('tasks: words that only look like it stay in the name', () => {
  for (const t of ['due diligence call at 3', 'send Sam the due date tomorrow', 'read chapter #nothing', 'gym #2 at 7pm', 'is due', '#study', 'due friday', 'pay the dues', 'overdue books friday', 'call mum']) { const a = reads()(t), b = say(t); assert.deepEqual(b.map((x) => [x.title, x.date, x.time, x.due]), a.map((x) => [x.title, x.date, x.time, undefined]), t); }
  assert.equal(one('pay rent due every friday')[4], null, 'nothing that repeats has a deadline');
});
test('tasks: every other sentence is read exactly as before', () => {
  const r = dice(1312); let n = 0; for (const t of [...sentences(r, 3000), ...commands(r, 500)]) { if (/#|due|deadline/i.test(t)) continue; assert.deepEqual(JSON.parse(JSON.stringify(say(t))), JSON.parse(JSON.stringify(reads()(t))), t); const q = (x) => P.parse(x, { now, defaultDate: TODAY }); assert.deepEqual(JSON.parse(JSON.stringify(T.readMore(t, q, T.AREAS, false))), JSON.parse(JSON.stringify(q(t))), t); n++; } assert.ok(n > 3000, 'only ' + n);
});
test('tasks: how a deadline stands', () => {
  const at = (due, more = {}) => T.deadline({ title: 'x', date: TODAY, done: false, due, ...more }, TODAY), w = (due, more) => T.dueWords(at(due, more), TODAY, 12);
  assert.equal(at(undefined), null); assert.equal(at('2027-01-17').short, false, '4 days is still enough'); for (const d of ['2027-01-16', '2027-01-15', '2027-01-14', '2027-01-13']) assert.equal(at(d).short, true, d); assert.equal(at('2027-01-12').late, true);
  assert.equal(at('2027-02-10', { date: '2027-02-11' }).short, true, 'planned for after it'); assert.equal(at('2027-02-10', { date: '2027-02-09', end: '2027-02-11' }).after, true); assert.equal(at('2027-02-10', { date: null }).short, false); assert.equal(at('2027-01-12', { done: true }).short, false); assert.equal(at('2027-01-12', { done: true }).late, false); assert.equal(at('2027-01-15', { repeat: { freq: 'day' } }), null);
  assert.deepEqual(['2027-01-13', '2027-01-14', '2027-01-15', '2027-01-19', '2027-01-20', '2028-01-02', '2027-01-12', '2027-01-08', '2027-01-05'].map((d) => w(d)), ['due today', 'due tomorrow', 'due Friday', 'due Tuesday', 'due Jan 20', 'due Jan 2, 2028', 'was due yesterday', 'was due Friday', 'was due Jan 5']); assert.equal(w('2027-01-15', { dueAt: 1020 }), 'due Friday, 5:00 PM');
  const list = [{ id: 1, due: '2027-01-16' }, { id: 2, due: '2027-01-14', dueAt: 600 }, { id: 3, due: '2027-01-14' }, { id: 4, due: '2027-01-14', dueAt: 540 }, { id: 5, due: '2027-01-01', done: true }, { id: 6, due: '2027-03-01' }, { id: 7 }]; assert.deepEqual(T.running(list, TODAY).map((x) => x.id), [4, 2, 3, 1]);
});
test('tasks: how often something was put off', () => {
  const m = (x, to) => { const it = { date: TODAY, done: false, ...x }; T.pushed(it, to, TODAY); return it.moved || 0; };
  assert.equal(m({}, '2027-01-14'), 1); assert.equal(m({ date: '2027-01-10' }, TODAY), 1); assert.equal(m({ moved: 2 }, '2027-02-01'), 3); assert.equal(m({ date: '2027-01-20' }, '2027-01-25'), 0, 'planning ahead'); assert.equal(m({}, '2027-01-12'), 0, 'earlier'); assert.equal(m({ date: '2027-01-08' }, '2027-01-10'), 0); assert.equal(m({}, null), 0, 'to Later'); assert.equal(m({ done: true }, '2027-01-14'), 0); assert.equal(m({ cal: 1 }, '2027-01-14'), 0, 'a calendar event'); assert.equal(m({ repeat: { freq: 'day' } }, '2027-01-14'), 0); assert.equal(m({ date: null }, TODAY), 0); assert.equal(m({ moved: 99 }, '2027-01-14'), 99);
});
test('tasks: what is left on a new day', () => {
  const x = (id, date, more) => ({ id, date, title: id, time: null, done: false, ...more }), items = [x('today', TODAY), x('y', '2027-01-12', { moved: 2 }), x('y2', '2027-01-12', { time: 60 }), x('done', '2027-01-12', { done: true }), x('rep', '2027-01-12', { repeat: { freq: 'day' } }), x('cal', '2027-01-12', { cal: 1 }), x('trip', '2027-01-05', { end: '2027-01-12' }), x('long', '2027-01-05', { end: '2027-01-13' }), x('often', '2027-01-12', { moved: 3 }), x('old', '2027-01-03'), x('later', null)], ids = (r) => [r.again.map((i) => i.id), r.often.map((i) => i.id), r.older];
  assert.deepEqual(ids(T.leftOver(items, TODAY)), [['trip', 'y2', 'y'], ['often'], 1], 'the first time: only yesterday'); assert.deepEqual(ids(T.leftOver(items, TODAY, '2027-01-03')), [['old', 'trip', 'y2', 'y'], ['often'], 0], 'after ten days away'); assert.deepEqual(ids(T.leftOver(items, TODAY, TODAY)), [[], [], 0], 'once a day');
});
test('tasks: a big one in smaller parts', () => {
  let n = 0; const list = T.smaller({ id: 'a', title: 'Tax', area: 'personal', due: '2027-01-20', dueAt: 600, note: 'papers', moved: 3 }, ['  Find papers ', '', 'Fill it in', ' '], TODAY, () => 'n' + ++n);
  assert.deepEqual(list, [{ id: 'n1', title: 'Find papers', date: TODAY, time: null, dur: null, done: false, area: 'personal', due: '2027-01-20', dueAt: 600, note: 'papers' }, { id: 'n2', title: 'Fill it in', date: null, time: null, dur: null, done: false, area: 'personal', due: '2027-01-20', dueAt: 600 }]);
});
test('tasks: areas, and what is kept', () => {
  assert.deepEqual(T.areas({}).map((a) => a.name), ['Study', 'Career', 'Business', 'Fitness', 'Personal']); assert.deepEqual(T.areas({ areas: [] }), [], 'an empty list stays empty'); const own = { areas: [{ id: 'study', name: 'College' }] }; assert.equal(T.areaOf(own, 'study').name, 'College'); assert.equal(T.areaOf(own, 'career'), null);
  assert.equal(T.inArea({ area: 'career' }, '', own), true, 'an area that was removed counts as none'); assert.equal(T.inArea({ area: 'study' }, 'study', own), true); assert.equal(T.inArea({}, 'study', own), false); assert.equal(T.inArea({}, null, own), true);
  const s = shape.normalize({ profile: { setup: true }, items: [{ id: 'a', title: 'A', date: TODAY, area: 'study', due: '2027-01-20', dueAt: 600, moved: 2 }, { id: 'b', title: 'B', date: TODAY, area: 5, due: 'soon', dueAt: 9999, moved: -1 }, { id: 'c', title: 'C', date: TODAY, repeat: { freq: 'day' }, due: '2027-01-20' }, { id: 'd', title: 'D', date: TODAY, dueAt: 600 }], own: { areas: [{ id: 'x', name: ' Home ' }, { id: 'x', name: 'Again' }, { id: 'y', name: '' }, null], seen: '2027-01-12', odd: 1 } });
  const [a, b, c, d] = s.items; assert.deepEqual([a.area, a.due, a.dueAt, a.moved], ['study', '2027-01-20', 600, 2]); for (const i of [b, c, d]) assert.ok(!('due' in i) && !('dueAt' in i) && !('moved' in i) && !('area' in i), i.title); assert.deepEqual(s.own, { areas: [{ id: 'x', name: 'Home' }], seen: '2027-01-12' }); assert.deepEqual(shape.normalize({}).own, {});
  assert.deepEqual(shape.normalize(JSON.parse(JSON.stringify(s))), s); assert.deepEqual(backup.read(backup.write(s)), s, 'a backup holds it all');
  /* a change notes only this record, and another window can take it over */
  const { rows, places } = split(s), other = join(rows.map((r) => [r.kind, r.id, r.pos, JSON.parse(r.data)])); assert.deepEqual(shape.normalize(other.state), s); const f = follow(s); f.state.own.areas.push({ id: 'z', name: 'Garden' }); const got = f.finish(places); assert.deepEqual(got.rows.map((r) => r.kind), ['own']); assert.equal(got.notes.length, 1); merge(other.state, other.places, got.rows); assert.deepEqual(other.state.own, s.own);
  const [sheet] = sheets(s, ['tasks'], { today: TODAY }), i = (t) => sheet.columns.findIndex((c) => c.title === t); s.items[1].area = 'x'; const [again] = sheets(s, ['tasks'], { today: TODAY }); assert.ok(i('Deadline') > 0); assert.equal(i('Area'), -1, 'a removed area is not a name'); assert.equal(again.rows.find((r) => r[2] === 'B')[again.columns.findIndex((c) => c.title === 'Area')], 'Home'); assert.equal(sheet.rows.find((r) => r[2] === 'A')[i('Deadline')], '2027-01-20');
});
