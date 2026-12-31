import test from 'node:test';
import assert from 'node:assert/strict';
import { originalRules } from './original.mjs';
import { same, sameShape, dice, counter } from './compare.mjs';
import { dayFrom, anyDay } from './inputs.mjs';
import { slips } from './sentences.mjs';
import workout from '../shared/workout.js';

const old = originalRules().train, d = dice(808), LIB = old.LIB, START = 340, TODAY = dayFrom(START + 40);
const units = () => ({ unit: d.pick(['kg', 'lb']), dist: d.pick(['km', 'mi']) });
const own = { id: 'own1', name: 'Rope climb', kind: 'body', main: ['lats'], helpers: ['biceps'] };

function anySet(e, id) {
  const s = { id, ex: e.id, at: 1e12 + d.upTo(1e9) };
  if (e.kind === 'cardio') { if (d.chance(0.85)) { s.d = 1 + d.upTo(120) / 10; s.du = d.pick(['km', 'mi']); } s.sec = 300 + d.upTo(4000); } else if (e.kind === 'hold') s.sec = 20 + d.upTo(160); else { s.r = 1 + d.upTo(15); if (e.kind === 'strength' || d.chance(0.3)) { s.w = d.upTo(60) * 2.5 + 5; s.u = d.pick(['kg', 'lb']); } }
  return s;
}
function anyRoom() {
  const w = structuredClone(old.blank()); let n = 0; w.exercises.push(own);
  const some = () => d.many(1 + d.upTo(5), () => d.pick([...LIB, own]));
  for (const id of ['p1', 'p2', 'p3']) w.plans.push({ id, name: 'Plan ' + id, items: some().map((e) => ({ ex: e.id, sets: 1 + d.upTo(5) })) });
  for (let k = 0; k < 7; k++) if (d.chance(0.7)) w.week[k] = d.pick(['p1', 'p2', 'p3', 'rest']);
  for (let k = 0; k < 4; k++) w.dates[dayFrom(START + d.upTo(45))] = d.pick(['p1', 'rest', null]);
  for (let k = 0; k < 42; k++) if (d.chance(0.5)) { const l = some(); w.sessions.push({ id: 's' + k, date: dayFrom(START + k), plan: d.pick(['p1', null]), name: 'Workout', items: l.map((e) => ({ ex: e.id, sets: 1 + d.upTo(4) })), sets: d.chance(0.1) ? [] : l.flatMap((e) => d.many(1 + d.upTo(3), () => anySet(e, 'x' + ++n))), done: d.chance(0.7), at: 1e12 }); }
  return w;
}
const rooms = d.many(25, anyRoom), day = () => dayFrom(START + d.upTo(45)), exId = () => d.pick([...LIB, own, { id: 'gone' }]).id;
const NAMES = ['bench', 'bench press', 'squat', 'db curl', 'push ups', 'pull up', 'deadlift', 'plank', 'run', 'bike', 'ohp', 'lateral raise', 'rope climb', 'goblet thing', 'leg press'];
const AMOUNT = ['60kg x 8', '225 x 5', '3x10', '3 x 10 at 40 kg', '135 for 5', '100x5, 100x5, 90x8', '12', '12, 10, 8', '45 sec', '1:30', '5 km in 25:00', '5k 24:30', '3 mi', '30 min', 'bw x 10', '20 lb 3x12', '80kg x 5 x 3', '', '7,5 kg x 10', '4 sets of 12'];
const spoken = d.many(1400, () => { const one = () => d.pick(['', '', 'did ', 'i did ']) + (d.chance(0.12) ? d.pick(AMOUNT) + ' ' + d.pick(NAMES) : d.pick(NAMES) + ' ' + d.pick(AMOUNT)); const s = d.chance(0.3) ? one() + d.pick([', ', '; ', '\n', ' and ', ' then ']) + one() : one(); return d.chance(0.25) ? slips(d, s) : s; });

test('workout: offers exactly what the original offered, with the same exercises', () => sameShape(old, workout));
test('workout: understands the same sets', () => {
  const ask = () => { const w = d.pick(rooms); return { w, open: d.chance(0.3) ? exId() : null, ...units(), names: d.chance(0.1) ? { 'goblet thing': d.pick(['squat', 'new']) } : {} }; };
  const a = same(old, workout, 'read', spoken.map((s) => [s, ask()])), b = same(old, workout, 'logged', spoken.map((s) => [s, ask()])); assert.deepEqual([...a.errors, ...b.errors].map((e) => e.args[0] + ' ' + e.message), []);
  assert.ok(spoken.filter((s) => workout.logged(s, { w: rooms[0], unit: 'kg', dist: 'km' })).length > 200);
  same(old, workout, 'seconds', ['1:30', '90', '1:02:03', '45 sec', '2 min', '1h 5m', '', 'x', ...spoken.slice(0, 200)].map((s) => [s]));
});
test('workout: finds the same exercise', () => { const q = [...NAMES, ...NAMES.map((n) => slips(d, n)), 'xyz', '', ...LIB.map((e) => e.name)]; for (const f of ['find', 'near']) same(old, workout, f, q.map((n) => [rooms[0], n])); same(old, workout, 'norm', [...q, null].map((n) => [n])); same(old, workout, 'ex', [...LIB.map((e) => e.id), 'own1', 'gone'].map((id) => [rooms[0], id])); same(old, workout, 'all', rooms.map((w) => [w])); });
test('workout: shows the same numbers', () => {
  const sets = rooms.flatMap((w) => w.sessions.flatMap((s) => s.sets)).slice(0, 1500); same(old, workout, 'num', d.many(300, () => [d.next() * 5000])); same(old, workout, 'time', d.many(300, () => [d.upTo(9000)]));
  same(old, workout, 'weightIn', sets.map((s) => [s, d.pick(['kg', 'lb'])])); same(old, workout, 'distIn', sets.map((s) => [s, d.pick(['km', 'mi'])])); same(old, workout, 'setText', sets.map((s) => [s, units(), d.chance(0.5)]));
  same(old, workout, 'volume', rooms.flatMap((w) => w.sessions.map((s) => [s.sets, d.pick(['kg', 'lb'])]))); same(old, workout, 'top', rooms.flatMap((w) => w.sessions.map((s) => [s.sets])));
});
test('workout: same plans, history and records', () => {
  for (const f of ['planOn', 'sessionOn']) same(old, workout, f, rooms.flatMap((w) => d.many(20, () => [w, day()]))); same(old, workout, 'week', rooms.flatMap((w) => d.many(6, () => [w, day(), TODAY])));
  same(old, workout, 'bests', rooms.map((w) => [w])); same(old, workout, 'bestOf', rooms.flatMap((w) => d.many(12, () => [w, exId()]))); same(old, workout, 'isBest', rooms.slice(0, 10).flatMap((w) => w.sessions.slice(0, 8).flatMap((s) => s.sets.slice(0, 3).map((x) => [w, x.id]))));
  same(old, workout, 'history', rooms.flatMap((w) => d.many(8, () => [w, exId(), d.pick([null, 's3'])]))); same(old, workout, 'lastTime', rooms.flatMap((w) => d.many(8, () => [w, exId(), d.pick([null, 's3']), d.pick([undefined, day()])])));
  const sessions = rooms.flatMap((w) => w.sessions); same(old, workout, 'left', sessions.map((s) => [s])); same(old, workout, 'isDone', [[null, TODAY], ...sessions.map((s) => [s, day()])]); same(old, workout, 'setsIn', sessions.map((s) => [s.items])); same(old, workout, 'doneSets', sessions.map((s) => [s, exId()]));
});
test('workout: the lit body shows the same muscles', () => {
  const lit = rooms.flatMap((w) => [1, 7, 30].map((r) => [w, day(), r])); same(old, workout, 'body', lit); same(old, workout, 'caption', lit.map((a) => [...a, units()])); same(old, workout, 'planned', rooms.flatMap((w) => w.plans.map((p) => [w, p.items])));
  same(old, workout, 'worked', rooms.flatMap((w) => d.many(8, () => [w, day(), units()]))); same(old, workout, 'side', [[{}], [{ chest: 1 }], [{ lats: 1, triceps: 2 }], [{ chest: 0.5, lats: 0.5 }]]);
});
test('workout: starting and logging changes the data in the same way', () => {
  same(old, workout, 'ensure', rooms.flatMap((w) => d.many(8, () => [w, day(), counter, 1e12, d.pick([undefined, 'Evening'])])));
  same(old, workout, 'log', rooms.filter((w) => w.sessions.length).flatMap((w) => d.many(8, () => { const e = d.pick(LIB); return [w, d.pick(w.sessions), e.id, d.many(1 + d.upTo(3), () => { const { id, ex, at, ...rest } = anySet(e, 'z'); return rest; }), counter, 1e12]; })));
});
test('workout: cleans up damaged data the same way', () => {
  const spoil = (w) => { const x = structuredClone(w); for (let i = 0; i < 8; i++) { const s = d.pick(x.sessions) || {}; d.pick([() => { s.date = 'bad'; }, () => { s.sets = 'none'; }, () => { x.week[9] = 'p1'; }, () => { x.plans.push(null, { id: 'p1' }); }, () => { x.dates['2027-02-30'] = 'rest'; }, () => { x.exercises.push({ id: 'q', name: ' ', main: ['nose'] }); }, () => { delete s.id; }, () => { x.timer = { end: 5, length: 99999, ex: 3 }; }, () => { x.rests.bench = -4; }, () => { if (Array.isArray(s.sets) && s.sets[0]) s.sets[0].w = Infinity; }])(); } return x; };
  same(old, workout, 'clean', [[null, counter], [undefined, counter], ['x', counter], [{}, counter], ...rooms.flatMap((w) => [[w, counter], ...d.many(6, () => [spoil(w), counter])])]);
});
