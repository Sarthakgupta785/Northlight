/* The recorder must notice exactly what a full comparison of everything would notice, and Undo must bring everything back. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { split, join, separate, follow, merge, plain as real } from '../shared/records.js';
import shape from '../shared/shape.js';
import { dice } from './compare.mjs';
import { practicePlanner } from './practice.mjs';

const start = () => separate(shape.normalize(structuredClone(practicePlanner('2027-01-13'))));
/* a tiny data file: what the rows leave behind */
function file(rows) { const all = new Map(rows.map((r) => [r.kind + '\n' + r.id, r])); return { save(list) { for (const r of list) { const key = r.kind + '\n' + r.id; if (r.data === undefined) all.delete(key); else all.set(key, r); } }, load: () => join([...all.values()].sort((a, b) => a.pos - b.pos).map((r) => [r.kind, r.id, r.pos, JSON.parse(r.data)])).state }; }
const plain = (s) => { const { v, ...rest } = s; return JSON.parse(JSON.stringify(rest)); };
const same = (a, b, why) => { const sortDays = (s) => { const x = plain(s); for (const k of ['water', 'journal']) x[k] = Object.fromEntries(Object.entries(x[k]).sort()); return x; }; assert.deepEqual(sortDays(a), sortDays(b), why); };
/* Undo, as the menus do it */
function undo(state, places, notes) {
  const list = { items: (s) => s.items, goals: (s) => s.goals, habits: (s) => s.habits, sessions: (s) => s.focus.sessions, 'w.exercises': (s) => s.workout.exercises, 'w.plans': (s) => s.workout.plans, 'w.sessions': (s) => s.workout.sessions }, t = follow(state), s = t.state;
  for (const [kind, id, was] of notes.toSorted((x, y) => (x[2] ? x[2][1] : 0) - (y[2] ? y[2][1] : 0))) {
    if (kind === 'profile') s.profile = JSON.parse(was[0]); else if (kind === 'active') s.focus.active = JSON.parse(was[0]); else if (kind.startsWith('w.') && !id) s.workout[kind.slice(2)] = JSON.parse(was[0]);
    else if (kind === 'water' || kind === 'journal') { if (was) s[kind][id] = JSON.parse(was[0]); else delete s[kind][id]; }
    else { const l = list[kind](s), i = l.findIndex((x) => x.id === id); if (!was) l.splice(i, 1); else if (i >= 0) l[i] = JSON.parse(was[0]); else l.splice(Math.min(was[1], l.length), 0, JSON.parse(was[0])); }
  }
  return t.finish(places);
}
const LISTS = [(s) => s.items, (s) => s.goals, (s) => s.habits, (s) => s.focus.sessions, (s) => s.workout.plans, (s) => s.workout.sessions];
const DEEDS = {
  add: (s, d) => d.pick(LISTS)(s).push({ id: 'new' + d.upTo(1e9), title: 'x', log: {}, items: [], sets: [] }), addFirst: (s, d) => d.pick(LISTS)(s).unshift({ id: 'new' + d.upTo(1e9), title: 'y', log: {}, items: [], sets: [] }),
  addThenChange: (s, d) => { const x = { id: 'new' + d.upTo(1e9), title: 'z', log: {}, items: [], sets: [] }; s.items.push(x); s.items.at(-1).title = 'changed'; x.note = 'after'; },
  removeOne: (s, d) => { const l = d.pick(LISTS)(s); if (l.length) l.splice(d.upTo(l.length), 1); }, removeSome: (s) => { s.items = s.items.filter((x) => x.done); }, nothing: (s) => { s.items = s.items.filter(() => true); s.habits.forEach((x) => { x.name = String(x.name); }); },
  change: (s, d) => { const l = d.pick(LISTS)(s); if (l.length) { const x = d.pick(l); x.title = 'changed ' + d.upTo(99); x.deep = { a: [1, { b: 2 }] }; x.deep.a[1].b = 3; delete x.dur; } }, tickHabit: (s, d) => { const x = d.pick(s.habits), day = '2027-01-' + (10 + d.upTo(9)); if (x) { if (x.log?.[day]) delete x.log[day]; else (x.log ||= {})[day] = 1; } },
  replaceSame: (s, d) => { if (s.items.length) { const i = d.upTo(s.items.length); s.items[i] = { ...s.items[i], title: 'replaced' }; } }, reorder: (s, d) => { const l = d.pick([s.workout.plans, s.items]); if (l.length > 1) l.splice(d.upTo(l.length), 0, l.splice(d.upTo(l.length), 1)[0]); }, sort: (s) => { s.goals.sort((a, b) => (a.id < b.id ? 1 : -1)); },
  water: (s, d) => { const day = '2027-01-' + (10 + d.upTo(9)); (s.water[day] = s.water[day] || []).push({ id: 'w' + d.upTo(1e9), ml: 250 }); }, noWater: (s, d) => { delete s.water['2027-01-' + (10 + d.upTo(9))]; }, journal: (s, d) => { const day = '2027-01-' + (10 + d.upTo(9)), e = s.journal[day] || { text: '', mood: null }; e.text += 'words '; s.journal[day] = e; },
  settings: (s, d) => { s.profile.target = 1000 + d.upTo(2000); s.profile.sizes.ml[1] = d.upTo(900) + 1; }, allSettings: (s) => { s.profile = { ...s.profile, name: 'A' }; }, timer: (s, d) => { s.workout.timer = d.chance(0.5) ? null : { end: d.upTo(1e6), length: 120, ex: 'bench' }; }, week: (s, d) => { s.workout.week[d.upTo(7)] = 'rest'; delete s.workout.week[d.upTo(7)]; },
  focus: (s, d) => { s.focus.active = { start: 1, length: d.upTo(1e6) + 1 }; s.focus.active.paused = 5; }, sets: (s, d) => { const x = s.workout.sessions[0]; if (x?.sets) { x.sets = x.sets.filter((y, i) => i !== 1).map((y) => y); x.sets.push({ id: 's' + d.upTo(1e9), r: 5 }); } }, share: (s) => { const x = s.items[0]; if (x) s.items.push({ id: 'copy' + s.items.length + Math.random(), title: x.title, checks: x.checks }); },
};
test('the recorder notes what a full comparison finds, for thousands of random changes, and Undo brings it all back', () => {
  let count = 0; for (let seed = 1; seed <= 60; seed++) {
    const d = dice(seed), state = start(), first = split(state), places = first.places, disk = file(first.rows); same(disk.load(), state, 'the file at the start');
    for (let k = 0; k < 40; k++) {
      const before = plain(state), t = follow(state), names = Array.from({ length: 1 + d.upTo(3) }, () => d.pick(Object.keys(DEEDS))); for (const n of names) DEEDS[n](t.state, d); const { notes, rows } = t.finish(places); disk.save(rows); const why = `seed ${seed}, change ${k}: ${names}`;
      same(disk.load(), state, why); const full = new Map(split(before).rows.map((r) => [r.kind + '\n' + r.id, r.data])), now = new Map(split(state).rows.map((r) => [r.kind + '\n' + r.id, r.data])), found = [...new Set([...full.keys(), ...now.keys()])].filter((key) => full.get(key) !== now.get(key)).sort(); assert.deepEqual(notes.map(([kind, id]) => kind + '\n' + id).sort(), found, why); count++;
      if (d.chance(0.4)) { const back = undo(state, places, notes); disk.save(back.rows); if (!names.some((n) => ['reorder', 'sort'].includes(n))) same(state, before, 'undo of ' + why); same(disk.load(), state, 'the file after undo of ' + why); }
    }
  }
  assert.ok(count === 2400);
});
test('two windows that take turns always hold the same as the file', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const d = dice(seed + 500), disk = file(split(start()).rows), windows = [0, 1].map(() => { const state = start(); return { state, places: split(state).places }; });
    for (let k = 0; k < 40; k++) {
      const [me, other] = d.chance(0.5) ? windows : windows.toReversed(), t = follow(me.state), names = Array.from({ length: 1 + d.upTo(3) }, () => d.pick(Object.keys(DEEDS))); for (const n of names) DEEDS[n](t.state, d);
      const rows = structuredClone(t.finish(me.places).rows); disk.save(rows); merge(other.state, other.places, rows); const why = `seed ${seed}, change ${k}: ${names}`; same(other.state, me.state, why); same(disk.load(), other.state, 'the file, ' + why);
    }
  }
});
test('a change that fails halfway leaves everything as it was', () => {
  for (let seed = 1; seed <= 200; seed++) { const d = dice(seed), state = start(), before = plain(state), t = follow(state); for (let k = 0; k < 4; k++) DEEDS[d.pick(Object.keys(DEEDS))](t.state, d); t.takeBack(); assert.deepEqual(plain(state), before, 'seed ' + seed); }
});
test('looking for a thing works with the thing itself and with its watched stand-in', () => { const s = start(), t = follow(s); assert.equal(t.state.items.indexOf(s.items[3]), 3); assert.equal(t.state.items.indexOf(t.state.items[3]), 3); assert.ok(t.state.items.includes(s.items[1])); assert.equal(t.state.items[2], t.state.items[2]); assert.equal(real(t.state.items[2]), s.items[2]); });
test('something the planner has no place for is refused, not silently lost', () => { assert.throws(() => { follow(start()).state.meals = []; }, /no place to save "meals"/); });
test('two things with the same id both stay', () => { const s = shape.normalize({ items: [{ id: 'a', title: 'one' }, { id: 'a', title: 'two' }, { id: 'a-2', title: 'three' }, { id: 'a', title: 'four' }] }); separate(s); assert.equal(new Set(s.items.map((x) => x.id)).size, 4); same(file(split(s).rows).load(), s); });
test('many things put in the same spot keep their order', () => { const s = start(), { rows, places } = split(s), disk = file(rows); for (let k = 0; k < 300; k++) { const t = follow(s); t.state.items.splice(1, 0, { id: 'in' + k, title: String(k) }); disk.save(t.finish(places).rows); } same(disk.load(), s); });
