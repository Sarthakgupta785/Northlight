/* What PC and phone tell each other: the same act gives the same result on both, counts once, and nothing leaves the PC that should not. */
import test from 'node:test';
import assert from 'node:assert/strict';
import D from '../shared/dates.js';
import shape from '../shared/shape.js';
import W from '../shared/workout.js';
import { guess, forPhone } from '../shared/gym.js';
import * as F from '../shared/diet.js';
import { MEALS } from './meals.mjs';
import { tasksOn } from '../shared/day.js';
import { planFor, apply, isAct, shown, waiting, hourLater, duesOn, AHEAD } from '../shared/phone.js';
import * as R from '../shared/rhythm.js';
import { split, join, follow } from '../shared/records.js';
import { practicePlanner } from './practice.mjs';
import { dice } from './compare.mjs';

const T = '2027-01-13', NOW = new Date(2027, 0, 13, 10, 20), at = (h, m = 0, d = 13) => new Date(2027, 0, d, h, m);
const full = () => { const p = practicePlanner(T); p.items.find((x) => x.title === 'Send proposal').due = '2027-01-15'; p.savings = { '2027-01-01': { on: '2027-01-01' }, '2027-01-02': { on: '2027-01-05' } }; p.habits[1].amount = { n: 20, unit: 'pages' }; p.habits[0].week = 3; p.diet = { '2027-01-11': { meals: { dinner: { id: 'tofu', name: 'Fried tofu + salad', kcal: 480, protein: 26, eaten: true } }, more: [] }, ...Object.fromEntries([0, 1, 2, 3].map((k) => [D.addDays(T, k), { meals: {}, more: [{ key: 'm' + k, name: 'Samosa', kcal: 260, protein: 4, eaten: k === 0 }] }])) }; p.days = { '2027-01-12': { up: +at(8, 0, 12), down: +at(23, 30, 12), energy: 3 } }; return shape.normalize(p); };

/* one believable thing somebody could do on the phone, looking at s */
let n = 0; const act = (o) => ({ id: 'a' + ++n, at: NOW.getTime() + n * 1000, day: T, ...o });
function anything(d, s) {
  const of = D.addDays(T, d.upTo(3)), o = d.pick(tasksOn(s.items, of)), slot = d.pick(F.SLOTS).id, yes = d.chance(0.6), meal = (id) => { const { name, kcal, protein } = MEALS.find((x) => x.id === id); return { id, name, kcal, protein }; }, any = () => meal(d.pick(MEALS.filter((m) => m.meal === slot)).id);
  const k = d.pick(['task', 'task', 'step', 'step', 'step', 'move', 'delay', 'drop', 'habit', 'meals', 'meals', 'eat', 'eat', 'leave', 'food', 'more', 'unmore', 'save', 'mood', 'energy', 'up', 'down', 'skip', 'much', 'set', 'set', 'set', 'unset', 'train', 'plan', 'spend', 'unspend', 'line']); if (!o && ['task', 'step', 'move', 'delay', 'drop'].includes(k)) return null;
  const plan = W.planOn(s.workout, of), did = W.sessionOn(s.workout, of), exs = did?.items.length ? did.items : plan?.items || []; if (k === 'set' && !exs.length || /^(unset|train)$/.test(k) && !did?.sets.length) return null; if (k === 'much' && !s.habits.some((x) => x.amount)) return null;
  const extra = s.diet[of]?.more[0]; if (/more/.test(k) && !extra) return null; if (k === 'step' && !o.item.checks) return null;
  return act({ do: k, ...{ task: () => ({ item: o.item.id, of, yes }), step: () => ({ item: o.item.id, step: d.pick(o.item.checks).id, of, yes }), move: () => ({ item: o.item.id, of, to: D.addDays(of, 1 + d.upTo(2)) }), delay: () => { const l = hourLater(o.item, of, NOW); return { item: o.item.id, of, to: l.to, time: l.time }; }, drop: () => ({ item: o.item.id, of }), habit: () => ({ habit: d.pick(s.habits).id, of: T, yes }),
    meals: () => (d.chance(0.3) ? { of, free: true, meals: F.SLOTS.map((x) => ({ slot: x.id, meal: meal(MEALS.find((m) => m.meal === x.id && m.top).id) })) } : { of, eaten: yes, meals: [{ slot, meal: any() }] }), eat: () => ({ of, slot, yes }), leave: () => ({ of, slot }), bread: () => ({ of, slot, bread: 'white' }), food: () => ({ of, slot: yes ? slot : null, food: { name: 'Samosa', kcal: d.chance(0.5) ? 260 : null, protein: null } }), more: () => ({ of, key: extra.key, yes }), unmore: () => ({ of, key: extra.key }),
    save: () => ({ days: [D.addDays(T, -d.upTo(12)), D.addDays(T, 2)], yes }), mood: () => ({ of: T, mood: d.chance(0.2) ? null : 1 + d.upTo(5) }), energy: () => ({ of: T, energy: 1 + d.upTo(5) }), up: () => ({ of: T, yes }), down: () => ({ of: T, yes }), skip: () => ({ of: T, slots: yes ? ['breakfast'] : [] }),
    spend: () => ({ of: D.addDays(T, -d.upTo(2)), amount: 1 + d.upTo(500), what: d.pick(['Lunch', 'Auto', '']), ...(yes ? { in: true } : {}) }), unspend: () => ({ of, spend: s.money?.length ? d.pick(s.money).id : 'gone' }), line: () => ({ of: T, text: d.pick(['A good day', 'Tired\nbut happy', ' With Ann ', 'A good day']) }),
    much: () => ({ habit: s.habits.find((x) => x.amount).id, of: T, n: d.upTo(30) }), set: () => { const old = did && d.chance(0.2) ? d.pick(did.sets) : null; return { of, set: old ? { id: old.id, ex: old.ex, r: 1 + d.upTo(12) } : { id: 'g' + n, ex: d.pick(exs).ex, ...(d.chance(0.8) ? { w: d.upTo(40) * 2.5, u: 'kg' } : {}), r: 1 + d.upTo(12) } }; }, unset: () => ({ of, set: d.pick(did.sets).id }), train: () => ({ of, yes }), plan: () => ({ of, plan: d.pick([null, 'rest', ...s.workout.plans.map((x) => x.id)]) }) }[k]() });
}
/* what the phone can show from a plan's state, for the days it has */
const seen = (s) => JSON.parse(JSON.stringify({ days: Array.from({ length: AHEAD + 1 }, (_, i) => { const day = D.addDays(T, i); return tasksOn(s.items, day).map(({ item: x, done }) => [x.id, x.title, x.time, x.date, x.end, done, x.doneAt, x.part, x.moved, (x.checks || []).map((c) => (c.on ? !!c.on[day] : c.done))]); }), diet: s.diet, savings: s.savings, habits: s.habits.map((x) => [x.id, Object.keys(x.log).filter((d) => d >= D.addDays(T, -1)).sort()]), moods: s.journal[T]?.mood ?? null, lived: s.days, much: s.habits.map((x) => [x.id, x.week || null, x.amount || null, Object.entries(x.part || {}).filter(([d]) => d >= T).sort()]), gym: Array.from({ length: AHEAD + 1 }, (_, i) => { const day = D.addDays(T, i), p = W.planOn(s.workout, day), x = W.sessionOn(s.workout, day); return [p?.id || p, x && { ...x, at: 0 }, (x?.items || p?.items || []).map((i) => W.lastTime(s.workout, i.ex, x?.id, day).map((y) => W.setText(y, { unit: 'kg', dist: 'km' })))]; }) }));

test('whatever is done on the phone gives the same on the PC, for 3,000 acts', () => {
  const did = {}; for (let run = 0; run < 150; run++) {
    const d = dice(run + 1), pc = full(), plan = planFor(pc, NOW), acts = []; for (let i = 0; i < 20; i++) { const a = anything(d, shown(plan, acts)); if (!a) continue; assert.ok(isAct(a), JSON.stringify(a)); acts.push(a); did[a.do] = (did[a.do] || 0) + 1; }
    const phone = shown(plan, acts); for (const a of JSON.parse(JSON.stringify(acts))) apply(pc, a);
    assert.deepEqual(seen(phone), seen(planFor(pc, NOW).state), `run ${run}`);
    /* the next plan says which acts are in it, so nothing is done twice */
    const next = planFor(pc, NOW, acts.map((a) => a.id)); assert.equal(waiting(next, acts).length, 0); assert.deepEqual(seen(shown(next, acts)), seen(phone));
    /* the same acts arriving again change nothing, whether one by one or all of them */
    const once = JSON.stringify(pc); for (const a of acts.filter((x) => !['drop'].includes(x.do)).slice(-1)) apply(pc, a); assert.equal(JSON.stringify(pc), once);
  }
  for (const k of ['task', 'step', 'move', 'delay', 'drop', 'habit', 'meals', 'eat', 'leave', 'food', 'more', 'unmore', 'save', 'mood', 'energy', 'up', 'down', 'skip', 'much', 'set', 'unset', 'train', 'plan', 'spend', 'unspend', 'line']) assert.ok(did[k] > 5, `${k} was tried ${did[k] || 0} times`);
});

test('an act that arrives twice counts once', () => {
  const d = dice(5); for (let i = 0; i < 600; i++) { const s = full(), a = anything(d, planFor(s, NOW).state); if (!a) continue; apply(s, a); const once = JSON.stringify(s); apply(s, a); assert.equal(JSON.stringify(s), once, JSON.stringify(a)); }
});

test('the PC can save an act like any other change, and only what it touched', () => {
  const d = dice(9); let rowsSeen = 0; for (let i = 0; i < 400; i++) {
    const s = full(), { rows, places } = split(s), a = anything(d, planFor(s, NOW).state); if (!a) continue; const t = follow(s); apply(t.state, a); const out = t.finish(places), file = new Map(rows.map((r) => [r.kind + '\n' + r.id, r]));
    for (const r of out.rows) if (r.data === undefined) file.delete(r.kind + '\n' + r.id); else file.set(r.kind + '\n' + r.id, r); assert.ok(out.rows.length <= 14, `${a.do}: ${out.rows.length} records`); rowsSeen += out.rows.length;
    const back = join([...file.values()].sort((x, y) => (x.kind < y.kind ? -1 : x.kind > y.kind ? 1 : x.pos - y.pos)).map((r) => [r.kind, r.id, r.pos, JSON.parse(r.data)])).state, plain = (x) => JSON.parse(JSON.stringify({ ...x, v: 0 }, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((y) => [y, v[y]])) : v)));
    assert.deepEqual(plain(back), plain(s), a.do); assert.deepEqual(plain(shape.normalize(s)), plain(s), `${a.do} leaves something that would be repaired`);
  } assert.ok(rowsSeen > 200);
});

test('the meals and the target travel in the plan, as they are on the PC', () => {
  const s = full(), whole = (own) => planFor({ ...s, own }, NOW).state.own; assert.deepEqual([whole({}).meals, whole({}).target, whole({}).fill, whole({}).note], [F.MEALS, F.TARGET, F.FILL, F.NOTE]);
  const own = { meals: [{ id: 'm', meal: 'lunch', name: 'My own', what: '', kcal: 1, protein: 1, top: true }], target: { kcal: [1, 2], protein: [3, 4] }, fill: [] }; assert.deepEqual([whole(own).meals, whole(own).target, whole(own).fill], [own.meals, own.target, []]);
});

test('only the days ahead leave the PC', () => {
  const s = full(); s.money = [{ id: 'mm', date: T, amount: 5, what: 'SECRET shop', cat: 'food' }]; s.pots = [{ id: 'pp', name: 'SECRET goal', target: 5, by: null, each: null, created: T, puts: [] }]; s.own.spend = { cats: [{ id: 'cc', name: 'SECRET category' }], learned: { secret: 'cc' }, budget: { '2027-01': { cc: 5 } } }; s.journal[T] = { text: 'SECRET words', mood: 4 }; s.journal['2027-01-12'] = { text: 'SECRET yesterday', mood: 2 }; s.items.push({ id: 'old', title: 'SECRET old thing', date: '2026-11-01', time: null, dur: null, done: true }, { id: 'far', title: 'SECRET far away', date: '2027-03-01', time: null, dur: null, done: false }, { id: 'later', title: 'SECRET for later', date: null, time: null, dur: null, done: false }); s.goals[0].why = 'SECRET why'; s.diet['2026-12-01'] = { meals: { lunch: { name: 'SECRET lunch', kcal: 1, protein: 1, eaten: true } }, more: [] }; s.focus.sessions.push({ id: 'f', date: T, minutes: 50, label: 'SECRET focus', at: 1 });
  const text = JSON.stringify(planFor(s, NOW)); assert.ok(!text.includes('SECRET')); assert.ok(!/"(goals|focus|water|body)"/.test(text)); assert.equal(planFor(s, NOW).state.journal[T].mood, 4);
  s.items = Array.from({ length: 4000 }, (_, i) => ({ id: 'x' + i, title: 'Left from before', date: D.addDays(T, -10 - (i % 900)), time: null, dur: null, done: false })); const p = planFor(s, NOW); assert.equal(p.state.items.length, 60); assert.equal(p.older, 3940); assert.ok(p.state.items.every((x) => x.date >= '2026-12-20'));
  s.own.off = ['diet', 'savings', 'habits', 'workout']; const q = planFor(s, NOW).state; assert.deepEqual([q.diet, q.savings, q.habits, q.workout.plans, q.workout.sessions], [{}, {}, [], [], []]);
});

test('something that is not an act is turned away', () => {
  const ok = { id: 'q1', at: 1, day: T, do: 'task', item: 'p1', of: T, yes: true }; assert.ok(isAct(ok));
  for (const bad of [null, 'task', {}, { ...ok, do: 'erase' }, { ...ok, do: 'constructor' }, { ...ok, do: '__proto__' }, { ...ok, id: '' }, { ...ok, id: 'x'.repeat(61) }, { ...ok, of: '2027-02-31' }, { ...ok, yes: 1 }, { ...ok, item: { id: 1 } }, { ...ok, at: 'now' }, { ...ok, do: 'save', days: [] }, { ...ok, do: 'save', days: ['x'] }, { ...ok, do: 'delay', to: T, time: 1440 }, { ...ok, do: 'mood', mood: 9 }, { ...ok, do: 'meals', meals: [{ slot: 'brunch', meal: { id: 'x', name: 'x', kcal: 1, protein: 1 } }] }, { ...ok, do: 'food', food: { name: 'x'.repeat(200), kcal: 1, protein: 1 } }, { ...ok, do: 'food', food: { name: 'x', kcal: -1, protein: 1 } }]) assert.equal(isAct(bad), false, JSON.stringify(bad));
  const s = full(), was = JSON.stringify(s); for (const a of [{ ...ok, item: 'gone' }, { ...ok, do: 'habit', habit: 'gone' }, { ...ok, do: 'eat', slot: 'lunch' }, { ...ok, do: 'erase' }]) assert.equal(apply(s, a), false); assert.equal(JSON.stringify(s), was);
});

test('an hour later: from its time, from now when that has passed, and past midnight', () => {
  assert.deepEqual(hourLater({ time: 960 }, T, at(10, 20)), { to: T, time: 1020 }); assert.deepEqual(hourLater({ time: 540 }, T, at(10, 22)), { to: T, time: 685 }); assert.deepEqual(hourLater({ time: 1410 }, T, at(23, 30)), { to: '2027-01-14', time: 30 }); assert.deepEqual(hourLater({ time: 1410 }, T, at(0, 40, 14)), { to: '2027-01-14', time: 100 }); assert.deepEqual(hourLater({ time: null }, '2027-01-15', NOW), { to: '2027-01-15', time: 600 }); assert.deepEqual(hourLater({ time: 600 }, '2027-01-10', NOW), { to: T, time: 680 });
});
test('deadlines are named three days before, the day before, on the day and once they have passed', () => {
  const of = (due) => duesOn([{ id: 1, title: 'x', due, done: false }], T).length; assert.deepEqual(['2027-01-10', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16', '2027-01-17'].map(of), [1, 1, 1, 0, 1, 0]);
});

test('Good morning and Good night: which day it is', () => {
  const is = (days, now) => { const x = R.stateOf(days, now); return [x.day.slice(-2), x.is, x.next?.slice(-2) ?? null]; };
  assert.deepEqual(is({}, at(7)), ['13', 'morning', '13']); assert.deepEqual(is({}, at(16)), ['13', 'morning', '13']); assert.deepEqual(is({ [T]: { up: +at(7) } }, at(16)), ['13', 'up', null]); assert.deepEqual(is({ [T]: { up: +at(7) } }, at(21)), ['13', 'evening', null]);
  const night = { [T]: { up: +at(7), down: +at(22, 40) } }; assert.deepEqual(is(night, at(23)), ['13', 'asleep', null]);
  assert.deepEqual(is(night, at(3, 0, 14)), ['13', 'asleep', '14'], 'a Good morning at 3 AM begins the new day'); assert.deepEqual(is(night, at(6, 0, 14)), ['14', 'morning', '14']);
  assert.deepEqual(is({ ...night, '2027-01-14': { up: +at(4, 30, 14) } }, at(4, 31, 14)), ['14', 'up', null]); assert.deepEqual(is({ [T]: { up: +at(7) } }, at(2, 0, 14)), ['13', 'evening', null], 'still up at 2 AM'); assert.deepEqual(is({ '2027-01-12': {} }, at(2)), ['12', 'evening', null]);
  assert.deepEqual(is({ [T]: { down: +at(22), up: +at(22, 5) } }, at(22, 6)), ['13', 'evening', null], 'up again after Good night');
});
test('meals move with a late start: breakfast half an hour after it, the others three hours at most', () => {
  const t = (h, m) => R.mealTimes(F.SLOTS, T, h == null ? {} : { [T]: { up: +at(h, m) } }).map((x) => x.at); assert.deepEqual(t(null), [480, 810, 1095, 1245]); assert.deepEqual(t(6, 30), [480, 810, 1095, 1245]); assert.deepEqual(t(7, 30), [480, 810, 1095, 1245]); assert.deepEqual(t(8, 30), [540, 870, 1155, 1305]); assert.deepEqual(t(10, 30), [660, 990, 1275, 1425]); assert.deepEqual(t(12, 30), [780, 990, 1275, 1425]);
  assert.equal(R.asksMeals(T, at(13, 59)), false); assert.equal(R.asksMeals(T, at(14, 0)), true); assert.deepEqual(R.mealTimes(F.SLOTS, T, { [T]: { up: +at(15), skip: ['breakfast'] } }).map((x) => x.skip), [true, false, false, false]);
});
test('sleep is counted from Good night to Good morning, and left out when it makes no sense', () => {
  const s = (down, up) => R.sleptBefore({ '2027-01-12': down ? { down } : {}, [T]: up ? { up } : {} }, T); assert.equal(s(+at(23, 30, 12), +at(7)), 450); assert.equal(s(+at(1, 15), +at(9)), 465); assert.equal(s(null, +at(7)), null); assert.equal(s(+at(23, 0, 12), +at(20)), null); assert.equal(s(+at(6, 30), +at(7)), null);
});

test('the workout: only the last time of an exercise leaves the PC, and the next set starts where the last one stopped', () => {
  const s = full(), w = s.workout, sq = 'squat', sess = (date, sets, items = [{ ex: sq, sets: 3 }]) => ({ id: 's' + date, date, plan: null, name: 'Legs', items, sets: sets.map(([ex, kg, r], i) => ({ id: `${date}-${i}`, ex, w: kg, u: 'kg', r, at: i })), done: true, at: 1 });
  Object.assign(w, W.blank(), { plans: [{ id: 'legs', name: 'Leg day', items: [{ ex: sq, sets: 3 }, { ex: 'plank', sets: 1 }] }], dates: { [T]: 'legs', '2026-12-01': 'legs' }, sessions: [sess('2026-12-01', [[sq, 111, 1]]), sess('2027-01-05', [[sq, 60, 8], [sq, 65, 6], ['curl', 12, 9]], [{ ex: sq, sets: 2 }, { ex: 'curl', sets: 1 }])] });
  const p = planFor(s, NOW).state.workout, text = JSON.stringify(p); assert.ok(!text.includes('111') && !text.includes('curl') && !text.includes('2026-12-01')); assert.deepEqual(W.lastTime(p, sq, null, T).map((x) => x.w), [60, 65]); assert.equal(p.timer, null);
  assert.deepEqual(forPhone(shape.normalize(JSON.parse(JSON.stringify(s))).workout, D.addDays(T, -1)).sessions.length, 1);
  const e = W.ex(w, sq), last = W.lastTime(p, sq, null, T), u = { unit: 'kg', dist: 'km' }; assert.deepEqual(guess(e, [], last, u), { w: 60, u: 'kg', r: 8 }); assert.deepEqual(guess(e, [{ w: 62.5, u: 'kg', r: 7 }], last, u), { w: 62.5, u: 'kg', r: 7 }); assert.deepEqual(guess(e, [], [], u), { w: 20, u: 'kg', r: 8 }); assert.deepEqual(guess({ kind: 'hold' }, [], [], u), { sec: 45 }); assert.deepEqual(guess({ kind: 'cardio' }, [], [], u), { d: null, du: 'km', sec: null }); assert.deepEqual(guess({ kind: 'body' }, [], [], u), { r: 8 });
  /* every planned set is done: the workout is over and the gym task is ticked, once */
  s.items.push({ id: 'gym', title: 'Gym', date: T, time: 1080, dur: 60, done: false }); const put = (id, ex, more) => apply(s, act({ do: 'set', of: T, set: { id, ex, ...more } })), now = () => W.sessionOn(w, T), gym = () => s.items.find((x) => x.id === 'gym');
  put('1', sq, { w: 60, u: 'kg', r: 8 }); put('2', sq, { w: 60, u: 'kg', r: 8 }); put('3', sq, { r: 8 }); assert.equal(now().name, 'Leg day'); assert.equal(now().done, false); assert.equal(gym().done, false); put('4', 'plank', { sec: 50 }); assert.equal(now().done, true); assert.equal(gym().done, true); assert.equal(gym().doneAt, T);
  put('1', sq, { w: 70, u: 'kg', r: 5 }); assert.deepEqual(now().sets.map((x) => x.w ?? null), [70, 60, null, null]); assert.equal(now().done, true, 'a repaired set does not open it again'); apply(s, act({ do: 'unset', of: T, set: '4' })); assert.equal(now().done, false); assert.equal(gym().done, true);
  /* another plan on that day only */
  apply(s, act({ do: 'plan', of: '2027-01-14', plan: 'legs' })); assert.equal(w.dates['2027-01-14'], 'legs'); apply(s, act({ do: 'plan', of: '2027-01-14', plan: null })); assert.ok(!('2027-01-14' in w.dates)); assert.equal(apply(s, act({ do: 'plan', of: T, plan: 'gone' })), false);
  for (const bad of [{}, { id: 'x', ex: sq }, { id: 'x', ex: sq, r: 0 }, { id: 'x', ex: sq, w: 60, u: 'st', r: 5 }, { id: 'x', ex: sq, w: 1e9, u: 'kg', r: 5 }, { id: '', ex: sq, r: 5 }]) assert.ok(!isAct(act({ do: 'set', of: T, set: bad })), JSON.stringify(bad));
});

test('an amount on the phone: a part of it is kept, all of it is a tick', () => {
  const s = full(), h = s.habits[0]; h.amount = { n: 20, unit: 'pages' }; h.log = {}; delete h.part; const put = (n) => apply(s, act({ do: 'much', habit: h.id, of: T, n })); put(12); assert.deepEqual([h.part[T], h.log[T]], [12, undefined]); put(20); assert.equal(h.log[T], 1); put(0); assert.deepEqual([h.part, h.log[T]], [undefined, undefined]);
  h.week = 3; h.log = { '2027-01-11': 1, '2027-01-08': 1 }; const x = planFor(s, NOW).state.habits[0]; assert.deepEqual([x.week, x.amount, x.log], [3, { n: 20, unit: 'pages' }, { '2027-01-11': 1 }]); assert.ok(!isAct(act({ do: 'much', habit: h.id, of: T, n: -1 }))); assert.ok(!isAct(act({ do: 'much', habit: h.id, of: T, n: null })));
});

test('a line for the journal goes under what is there, once, and no words of the journal ever go to the phone', () => {
  const s = full(); s.journal[T] = { text: 'SECRET words\n\n', mood: 4 }; const line = act({ do: 'line', of: T, text: ' Good evening ' }); assert.ok(isAct(line)); apply(s, line); apply(s, line); assert.deepEqual(s.journal[T], { text: 'SECRET words\nGood evening', mood: 4 }); apply(s, act({ do: 'line', of: T, text: 'Good' })); assert.equal(s.journal[T].text, 'SECRET words\nGood evening\nGood', 'a part of another line is a line of its own');
  const plan = planFor(s, NOW); assert.doesNotMatch(JSON.stringify(plan), /SECRET|Good evening/); assert.equal(shown(plan, [act({ do: 'line', of: T, text: 'Later' })]).journal[T].text, 'Later'); for (const bad of [{ text: '' }, { text: 5 }, { text: 'x'.repeat(2001) }, { text: 'x', of: 'soon' }]) assert.ok(!isAct(act({ do: 'line', of: T, ...bad }))); assert.equal(apply(s, act({ do: 'line', of: T, text: '  ' })), false);
});
