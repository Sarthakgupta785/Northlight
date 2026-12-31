/* The savings challenge: amounts, sums, what is owed, and how it is kept. */
import test from 'node:test';
import assert from 'node:assert/strict';
import D from '../shared/dates.js';
import shape from '../shared/shape.js';
import * as M from '../shared/savings.js';
import * as backup from '../shared/backup-text.js';
import { split, join, follow } from '../shared/records.js';
import { count, countFile } from '../shared/counts.js';
import { sheets } from '../shared/excel.js';

const all = (from, to, on) => { const o = {}; for (let d = from; d <= to; d = D.addDays(d, 1)) o[d] = { on: on || d }; return o; };

test('savings: every day of 2027, and each month as in the specification', () => {
  let n = 0, sum = 0; const months = {}; for (let d = '2027-01-01'; d <= '2027-12-31'; d = D.addDays(d, 1)) { assert.equal(M.amount(d), ++n); sum += n; months[+d.slice(5, 7)] = (months[+d.slice(5, 7)] || 0) + n; }
  assert.equal(n, 365); assert.equal(sum, 66795); assert.equal(M.yearTotal(2027), 66795);
  assert.deepEqual(Object.values(months), [496, 1274, 2325, 3165, 4216, 4995, 6107, 7068, 7755, 8959, 9585, 10850]);
  assert.equal(M.yearTotal(2028), 67161, 'a leap year has 366 days'); assert.equal(M.amount('2028-12-31'), 366); assert.equal(M.amount('2028-01-01'), 1, 'a new year starts again');
});
test('savings: a full year on time', () => {
  const s = M.tally(all('2027-01-01', '2027-12-31'), '2027-12-31'); assert.equal(s.saved, 66795); assert.equal(s.should, 66795); assert.equal(s.count, 365); assert.equal(s.late, 0); assert.deepEqual(s.owed, []); assert.equal(s.done, true);
});
test('savings: what is owed, and what was saved late', () => {
  const kept = { '2027-01-01': { on: '2027-01-01' }, '2027-01-03': { on: '2027-01-05' } }, s = M.tally(kept, '2027-01-05');
  assert.equal(s.amount, 5); assert.equal(s.done, false); assert.equal(s.saved, 4); assert.equal(s.should, 15); assert.equal(s.late, 1);
  assert.deepEqual(s.owed, [{ day: '2027-01-02', amount: 2 }, { day: '2027-01-04', amount: 4 }], 'today is not owed yet'); assert.equal(s.behind, 6); assert.equal(s.saved + s.behind + s.amount, s.should);
  assert.equal(M.between(kept, '2027-01-04', '2027-01-10'), 3, 'a week counts the money of that week'); assert.equal(M.between(kept, '2027-01-01', '2027-01-03'), 1);
});
test('savings: before it starts, and in later years', () => {
  const s = M.tally({}, '2026-12-30'); assert.equal(s.started, false); assert.equal(s.amount, 1); assert.equal(s.done, false); assert.equal(s.should, 0); assert.deepEqual(s.owed, []); assert.equal(s.year, 2027);
  const kept = all('2027-01-01', '2027-12-30'), n = M.tally(kept, '2028-01-02'); assert.equal(n.year, 2028); assert.equal(n.saved, 0); assert.equal(n.should, 3); assert.equal(n.total, 67161); assert.deepEqual(n.owed, [{ day: '2027-12-31', amount: 365 }, { day: '2028-01-01', amount: 1 }], 'what was missed stays owed');
  assert.ok(M.canSave('2027-01-01', '2027-01-01')); assert.ok(!M.canSave('2027-01-02', '2027-01-01')); assert.ok(!M.canSave('2026-12-31', '2027-01-01'));
});
test('savings: random years always add up', () => {
  let x = 7; const dice = () => (x = (x * 48271) % 2147483647) / 2147483647;
  for (let k = 0; k < 200; k++) { const today = D.addDays('2027-01-01', Math.floor(dice() * 800)), kept = {}; for (let d = '2027-01-01'; d <= today; d = D.addDays(d, 1)) if (dice() < 0.8) kept[d] = { on: d };
    const s = M.tally(kept, today); let owed = 0, sum = 0; for (let d = '2027-01-01'; d <= today; d = D.addDays(d, 1)) { if (!kept[d] && d < today) owed += D.dayOfYear(d); if (kept[d] && d.slice(0, 4) === today.slice(0, 4)) sum += D.dayOfYear(d); } assert.equal(s.behind, owed); assert.equal(s.saved, sum); assert.equal(s.done, !!kept[today]); }
});
test('savings: ticks of the habit from before', () => {
  const log = { '2026-12-30': 1, '2027-01-01': 1, '2027-01-02': 1, '2027-01-09': 1 }, h = (name) => ({ name, log });
  assert.deepEqual(M.fromHabits([h('Daily saving'), h('Meditate')], { '2027-01-01': { on: '2027-01-01' } }, '2027-01-05'), [{ name: 'Daily saving', days: ['2027-01-02'] }], 'only days of the challenge that came and are not here');
  for (const n of ['Savings', 'daily SAVING', 'Save money', 'save \u20b910', 'Save 5']) assert.equal(M.fromHabits([h(n)], {}, '2027-01-05').length, 1, n); for (const n of ['Save the date', 'Shaving', 'Read']) assert.equal(M.fromHabits([h(n)], {}, '2027-01-05').length, 0, n);
});
test('savings: kept as records, repaired, counted, in a backup and in Excel', () => {
  const s = shape.blank(); s.savings = { ...all('2027-01-01', '2027-01-03'), '2027-01-04': { on: '2027-01-06' } };
  const { rows, places } = split(s); assert.equal(rows.filter((r) => r.kind === 'savings').length, 4); assert.deepEqual(join(rows.map((r) => [r.kind, r.id, r.pos, JSON.parse(r.data)])).state.savings, s.savings);
  const f = follow(s); f.state.savings['2027-01-05'] = { on: '2027-01-06' }; delete f.state.savings['2027-01-01']; const { notes, rows: changed } = f.finish(places); assert.deepEqual(changed.map((r) => [r.kind, r.id, r.data]), [['savings', '2027-01-05', '{"on":"2027-01-06"}'], ['savings', '2027-01-01', undefined]]); assert.equal(notes.length, 2);
  assert.equal(count(split(s).rows.map((r) => [r.kind, 1])).savings, 4); assert.equal(countFile(s).savings, 4); assert.deepEqual(backup.read(backup.write(s)).savings, s.savings);
  const odd = shape.normalize({ savings: { '2027-01-01': 1, '2027-01-02': { on: 'x' }, '2027-01-03': { on: '2027-01-01' }, '2027-01-04': null, '2026-12-31': { on: '2026-12-31' }, nonsense: { on: '2027-01-01' } } }).savings;
  assert.deepEqual(odd, { '2027-01-01': { on: '2027-01-01' }, '2027-01-02': { on: '2027-01-02' }, '2027-01-03': { on: '2027-01-03' } }); assert.deepEqual(shape.normalize({}).savings, {}); assert.deepEqual(shape.blank().savings, {});
  const [page] = sheets(s, ['savings'], { today: '2027-01-06' }); assert.equal(page.name, 'Savings'); assert.equal(page.rows.length, 6, 'every day until today'); assert.deepEqual(page.rows[4], ['2027-01-05', 5, 'Yes', '2027-01-06']); assert.deepEqual(page.rows[0], ['2027-01-01', 1, 'No', '']);
});
