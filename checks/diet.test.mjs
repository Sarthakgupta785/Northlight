/* The diet: how it starts, with nothing built in, and what it does once somebody has added meals and a target. The meals here are made up (meals.mjs). */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../shared/diet.js';
import { stands, SAY } from '../shared/diet-words.js';
import { numbers } from '../shared/review.js';
import shape from '../shared/shape.js';
import { split, join, follow, merge, known } from '../shared/records.js';
import { count, countFile } from '../shared/counts.js';
import { sheets } from '../shared/excel.js';
import * as backup from '../shared/backup-text.js';
import { MEALS, TARGET, OWN } from './meals.mjs';

const DAY = '2027-01-13', S = F.SLOTS.map((s) => s.id), TOP = ['toast', 'burrito', 'shake', 'roast'], of = (slot) => MEALS.filter((m) => m.meal === slot);
const day = (...ids) => { const d = {}; ids.forEach((id, i) => id && F.choose(d, DAY, S[i], F.option(OWN, id))); return d; }, look = (d, own = OWN, today = DAY, on = DAY) => F.read(d, own, on, today);
const each = (f) => { for (const a of of('breakfast')) for (const b of of('lunch')) for (const c of of('evening')) for (const d of of('dinner')) f([a.id, b.id, c.id, d.id], [a, b, c, d]); };
const typed = (d, own, names, eaten = true, on = DAY) => names.forEach((name, i) => F.other(d, on, S[i], { name, kcal: 500, protein: 30, eaten }));

test('diet: nothing is built in: no meals, no target, no rules', () => {
  assert.deepEqual([F.MEALS, F.TARGET, F.FILL, F.NOTE, F.EITHER], [[], null, [], '', []]); assert.deepEqual(F.SLOTS.map((s) => [s.at, s.aim]), [[480, ''], [810, ''], [1095, ''], [1245, '']]); assert.deepEqual(F.has('Fish and rice', 'with bread'), {});
  const v = look({}, {}); assert.deepEqual([v.state, v.goal, v.rules, F.advice(v, {})], ['empty', null, [], []]); assert.equal(stands(v), 'Nothing chosen yet'); for (const s of S) { assert.deepEqual(F.optionsOf({}, s), []); assert.equal(F.better(v, {}, s), null); }
  const d = {}; F.topPicks(d, {}, DAY); assert.deepEqual(d, {}); assert.deepEqual(F.forPhone({}), { meals: [], fill: [], target: null, note: '' });
});
test('diet: without a target the numbers add up, and nothing is called right or wrong', () => {
  const d = {}; typed(d, {}, ['Toast', 'Soup', 'Fruit']); let v = look(d, {}); assert.deepEqual([v.state, v.eaten, v.off], ['part', { kcal: 1500, protein: 90 }, { kcal: 0, protein: 0 }]); assert.equal(stands(v), 'Dinner still open'); F.other(d, DAY, 'dinner', { name: 'Stew', kcal: 9000, protein: 1 }); v = look(d, {});
  assert.deepEqual([v.state, v.total.kcal, F.advice(v, {})], ['all', 10500, []]); assert.equal(stands(v), 'All four meals chosen'); assert.equal(stands(look(d, {}, '2027-01-14')), 'All four meals ticked'); F.other(d, DAY, null, { name: 'Tea' }, 'k'); assert.equal(stands(look(d, {})), 'Not complete: no numbers for Tea');
  assert.equal(F.onTarget({ kcal: 0, protein: 0 }, null), false); assert.equal(F.would(look({}, { meals: MEALS }), 'lunch', MEALS[5]).on, false); assert.deepEqual(F.week(d, {}, '2027-01-11', '2027-01-20'), { days: 0, on: 0 }); assert.deepEqual(F.week(d, OWN, '2027-01-11', '2027-01-20'), { days: 1, on: 0 });
  const s = shape.normalize({ profile: { setup: true }, diet: d }); let o = numbers(s, DAY, DAY, '2027-01-20'); assert.deepEqual([o.mealDays, o.onTarget], [0, 0], 'the review does not count days against a target that is not there'); s.own.target = structuredClone(TARGET); o = numbers(s, DAY, DAY, '2027-01-20'); assert.deepEqual([o.mealDays, o.onTarget], [1, 0]);
});
test('diet: a target for calories alone, or for protein alone', () => {
  const kcal = { target: F.cleanTarget({ kcal: [1900, 2100] }) }, protein = { target: F.cleanTarget({ protein: [110, 140], kcal: [5, 1] }) }; assert.deepEqual([kcal, protein, F.cleanTarget({}), F.cleanTarget({ kcal: [0, 0] })], [{ target: { kcal: [1900, 2100] } }, { target: { protein: [110, 140] } }, null, null]);
  const d = {}; typed(d, {}, ['a', 'b', 'c', 'd']); assert.deepEqual([look(d, kcal).state, look(d, protein).state], ['on', 'on']); F.other(d, DAY, null, { name: 'Cake', kcal: 400, protein: 40 }, 'k'); assert.equal(stands(look(d, kcal)), '300 kcal over'); assert.equal(stands(look(d, protein)), '20 g protein over');
  const s = shape.normalize({ profile: { setup: true }, own: kcal }); assert.deepEqual(s.own.target, kcal.target); assert.deepEqual(shape.normalize(structuredClone(s)), s);
});
test('diet: all 625 combinations of the own meals have the right total, and stand right beside the target', () => {
  let all = 0, fine = 0; each((ids, m) => {
    const v = look(day(...ids)), kcal = m.reduce((n, x) => n + x.kcal, 0), protein = m.reduce((n, x) => n + x.protein, 0), on = kcal >= 1875 && kcal <= 2125 && protein >= 107 && protein <= 143, adv = F.advice(v, OWN), low = adv.find((a) => a.id === 'low');
    assert.deepEqual([v.total.kcal, v.total.protein, v.state, v.rules, v.eaten], [kcal, protein, on ? 'on' : 'off', [], { kcal: 0, protein: 0 }], ids + ''); assert.equal(!!low, kcal < 1875, ids + ''); if (low) { assert.equal(low.by, 1900 - kcal); assert.deepEqual(low.do.map((x) => x.add.id), ['bread', 'apple']); } all++; if (on) fine++;
  }); assert.deepEqual([all, fine], [625, 75]); const t = look(day(...TOP)); assert.deepEqual([t.total, t.state], [{ kcal: 1990, protein: 139 }, 'on']);
});
test('diet: whatever is offered really helps', () => {
  let offers = 0; each((ids) => { const d = day(...ids), v = look(d);
    for (const a of F.advice(v, OWN)) for (const x of a.do) { if (!x.put) continue; offers++; const e = structuredClone(d); F.choose(e, DAY, x.slot, x.put); assert.ok(x.put.meal === x.slot && x.put.id !== v.m[x.slot].id); assert.equal(look(e).state, 'on', ids + ' ' + x.put.id); }
    for (const s of S) for (const o of F.optionsOf(OWN, s)) { const w = F.would(v, s, o), e = structuredClone(d); F.choose(e, DAY, s, o); const z = look(e); assert.equal(w.on, z.state === 'on', `${ids} ${o.id}`); assert.deepEqual([w.total, w.breaks], [z.total, []]); } }); assert.ok(offers > 100, offers);
  assert.equal(SAY.low({ by: 40, do: [] }), '40 kcal under your target.'); const bare = { ...OWN, fill: [{ id: 'x', name: 'Something', kcal: null, protein: null }] }; assert.deepEqual(F.advice(look(day('toast', 'burrito', 'noodle-soup', 'roast'), bare), bare)[0].do, [], 'nothing is offered that has no numbers');
});
test('diet: what is eaten stays, and another choice keeps the tick', () => {
  const d = day('toast'); F.eat(d, OWN, DAY, 'breakfast', true); assert.equal(look(d).eaten.kcal, 430); F.choose(d, DAY, 'breakfast', F.option(OWN, 'muesli')); assert.equal(d[DAY].meals.breakfast.eaten, true); assert.equal(look(d).eaten.kcal, 370);
  const own = { ...structuredClone(OWN), target: { kcal: [2500, 2600], protein: [100, 120] }, times: { lunch: 780 } }, t = day(...TOP); assert.equal(look(t, own).state, 'off'); assert.deepEqual(F.slots(own).map((s) => s.at), [480, 780, 1095, 1245]); F.eat(t, OWN, DAY, 'breakfast', true); own.meals = own.meals.map((m) => (m.id === 'toast' || m.id === 'burrito' ? { ...m, name: m.name + ' new', kcal: 1000 } : m));
  const v = look(t, own); assert.deepEqual([v.m.breakfast.kcal, v.m.breakfast.name], [430, 'Egg toast + fruit'], 'what is eaten stays'); assert.deepEqual([v.m.lunch.kcal, v.m.lunch.name], [1000, 'Burrito bowl new'], 'what is planned follows'); own.meals = []; assert.equal(look(t, own).total.kcal, 1990, 'a meal that was removed keeps its numbers on the days that have it');
});
test('diet: food that is not on the list', () => {
  const d = day('toast', null, 'shake', 'roast'); F.other(d, DAY, 'lunch', { name: 'Canteen lunch', kcal: 660, protein: 40 }); let v = look(d); assert.deepEqual([v.total, v.state], [{ kcal: 2000, protein: 134 }, 'on']); assert.equal(v.m.lunch.eaten, true);
  F.other(d, DAY, null, { name: 'Snack' }, 'k1'); v = look(d); assert.equal(v.state, 'incomplete', 'never on target without the numbers'); assert.deepEqual(F.advice(v, OWN), []); F.dropMore(d, DAY, 'k1'); F.other(d, DAY, null, { name: 'Tea', kcal: 60 }, 'k2'); assert.equal(look(d).state, 'incomplete', 'only one of the two numbers is not enough'); F.dropMore(d, DAY, 'k2'); F.other(d, DAY, null, { name: 'Bread', kcal: 145, protein: 3, eaten: false }, 'k3'); assert.deepEqual([look(d).state, look(d).off.kcal], ['off', 45]);
  for (const s of S) F.leave(d, DAY, s); F.dropMore(d, DAY, 'k3'); assert.deepEqual(d, {}, 'an empty day leaves nothing behind');
});
test('diet: a day without a workout does not need the meal for after it', () => {
  const v = F.read(day('toast', 'burrito', 'shake', 'roast'), OWN, DAY, DAY, true), a = F.advice(v, OWN).find((x) => x.id === 'rested'); assert.equal(a.slot, 'evening'); assert.ok(!['shake', 'smoothie'].includes(a.do[0].put.id)); assert.equal(F.advice(look(day(...TOP)), OWN).some((x) => x.id === 'rested'), false);
});
test('diet: a day that is over', () => {
  const d = day(...TOP); for (const s of S.slice(0, 3)) F.eat(d, OWN, DAY, s, true); let v = look(d, OWN, '2027-01-14'); assert.deepEqual([v.past, v.state, v.open, v.total.kcal, F.advice(v, OWN)], [true, 'incomplete', ['dinner'], 1430, []], 'what was only planned does not count'); F.eat(d, OWN, DAY, 'dinner', true); v = look(d, OWN, '2027-01-14'); assert.equal(v.state, 'on'); assert.equal(look({}, OWN, '2027-01-14').state, 'empty');
  assert.deepEqual(F.week(d, OWN, '2027-01-11', '2027-01-14'), { days: 1, on: 1 }); assert.deepEqual(F.week(d, OWN, '2027-01-11', DAY), { days: 1, on: 1 }); F.eat(d, OWN, DAY, 'dinner', false); assert.deepEqual(F.week(d, OWN, '2027-01-11', DAY), { days: 0, on: 0 }, 'today counts once it is all eaten'); assert.deepEqual(F.week(d, OWN, '2027-01-11', '2027-01-20'), { days: 1, on: 0 });
});
test('diet: how it is kept, and what is repaired', () => {
  const s = shape.normalize({ profile: { setup: true }, diet: { [DAY]: { meals: { breakfast: { id: 'toast', name: ' Toast ', kcal: 320, protein: 12, eaten: 1, bread: 'any' }, lunch: { name: '' }, supper: { name: 'x' }, dinner: { name: 'Soup', kcal: -4, protein: 'a' } }, more: [{ key: 'a', name: 'Tea', kcal: 60.04, protein: 1 }, { key: 'a', name: 'Tea' }, null] }, '2027-01-14': { meals: {}, more: [] }, soon: { meals: { lunch: { name: 'x' } } } }, own: { meals: [{ id: 'q', name: 'Beans', meal: 'brunch', kcal: 1e9, protein: 9 }, { id: 'q', name: 'Twice' }], target: { kcal: [2100, 1900], protein: [0, 0] }, times: { lunch: 780, dinner: 'x' }, fill: [{ id: 'f', name: 'Banana', kcal: 100, protein: 1 }] } });
  assert.deepEqual(s.diet, { [DAY]: { meals: { breakfast: { name: 'Toast', kcal: 320, protein: 12, eaten: true, id: 'toast' }, dinner: { name: 'Soup', kcal: null, protein: null, eaten: false } }, more: [{ name: 'Tea', kcal: 60, protein: 1, eaten: false, key: 'a' }, { name: 'Tea', kcal: null, protein: null, eaten: false, key: 'a-' }] } }); assert.deepEqual(s.own, { meals: [{ id: 'q', name: 'Beans', meal: 'lunch', what: '', kcal: null, protein: 9, top: false }], fill: [{ id: 'f', name: 'Banana', kcal: 100, protein: 1 }], times: { lunch: 780 } });
  assert.deepEqual(shape.normalize(structuredClone(s)), s); assert.deepEqual(backup.read(backup.write(s)), s); assert.equal(known('diet'), true); assert.equal(count(split(s).rows.map((r) => [r.kind, 1])).diet, 1); assert.equal(countFile(s).diet, 1);
  const { rows, places } = split(s), other = join(rows.map((r) => [r.kind, r.id, r.pos, JSON.parse(r.data)])); assert.deepEqual(shape.normalize(other.state), s); const f = follow(s); F.choose(f.state.diet, '2027-01-15', 'lunch', F.option(OWN, 'lentils')); F.eat(f.state.diet, s.own, DAY, 'dinner', true); const got = f.finish(places); assert.deepEqual(got.rows.map((r) => [r.kind, r.id]).sort(), [['diet', DAY], ['diet', '2027-01-15']], 'only these two days are written'); merge(other.state, other.places, got.rows); assert.deepEqual(other.state.diet, s.diet);
  const [x] = sheets(s, ['diet'], { today: DAY }); assert.equal(x.name, 'Meals'); assert.deepEqual(x.rows[0], [DAY, 'Breakfast', 'Toast', 320, 12, 'Yes']); assert.deepEqual(x.rows.at(-1), ['2027-01-15', 'Lunch', 'Lentil soup + bread', 540, 26, 'No']); assert.equal(x.rows.filter((r) => r[1] === 'Extra').length, 2);
});
