/* Money (shared/money.js): sentences, categories, budgets, savings goals and the comparison with last month. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../shared/money.js';
import shape from '../shared/shape.js';
import { practicePlanner } from './practice.mjs';

const T = '2027-01-13', say = (t, more) => M.read(t, { today: T, own: {}, ...more }), brief = (t, more) => (say(t, more) || []).map((x) => [x.amount, x.what, x.in ? 'in' : x.cat, x.date].join(' | ')), sure = (t) => brief(t, { strict: true });
const plan = (more) => ({ money: [], pots: [], savings: {}, own: {}, ...more }), out = (date, amount, cat = 'food') => ({ id: date + amount + cat, date, amount, what: 'x', cat }), into = (date, amount) => ({ id: 'i' + date + amount, date, amount, what: 'y', in: true });

test('what is typed on the Money screen', () => {
  for (const [text, ...want] of [
    ['240 lunch', '240 | Lunch | food | 2027-01-13'], ['lunch 240', '240 | Lunch | food | 2027-01-13'], ['spent 1,200 on shoes yesterday', '1200 | Shoes | shopping | 2027-01-12'], ['\u20b945.50 auto to college', '45.5 | Auto to college | transport | 2027-01-13'], ['paid 500 for wifi', '500 | Wifi | bills | 2027-01-13'],
    ['2 coffees 180', '180 | 2 coffees | food | 2027-01-13'], ['got 5k from dad', '5000 | Dad | in | 2027-01-13'], ['salary 32000', '32000 | Salary | in | 2027-01-13'], ['received 1.5 lakh scholarship on 3 jan', '150000 | Scholarship | in | 2027-01-03'], ['+500 refund', '500 | Refund | in | 2027-01-13'], ['uber rs 230 on monday', '230 | Uber | transport | 2027-01-11'], ['movie 350 on friday', '350 | Movie | fun | 2027-01-08'],
    ['240 lunch and 60 auto', '240 | Lunch | food | 2027-01-13', '60 | Auto | transport | 2027-01-13'], ['yesterday 240 lunch, 60 auto, 1,150 books', '240 | Lunch | food | 2027-01-12', '60 | Auto | transport | 2027-01-12', '1150 | Books | study | 2027-01-12'], ['bread and butter 90', '90 | Bread and butter | groceries | 2027-01-13'], ['500', '500 |  | other | 2027-01-13'], ['rent 8000 dec 31', '8000 | Rent | bills | 2026-12-31'], ['protein 2 kg 2400', '2400 | Protein 2 kg | health | 2027-01-13'], ['300/- petrol', '300 | Petrol | transport | 2027-01-13'], ['gym 6 months 5400', '5400 | Gym 6 months | health | 2027-01-13'],
  ]) assert.deepEqual(brief(text), want, text);
  for (const text of ['', 'lunch', 'spent 2 hours reading', 'run 5 km', '0 lunch', '999999999999 rent']) assert.equal(say(text), null, text);
});
test('in the box on Today only what is certainly money is taken as money', () => {
  for (const [text, want] of [['spent 240 on lunch', '240 | Lunch | food | 2027-01-13'], ['paid 500 rent', '500 | Rent | bills | 2027-01-13'], ['\u20b9240 lunch', '240 | Lunch | food | 2027-01-13'], ['rs 60 auto', '60 | Auto | transport | 2027-01-13'], ['bought shoes for 1200', '1200 | Shoes | shopping | 2027-01-13'], ['received 5000 from dad', '5000 | Dad | in | 2027-01-13'], ['got salary 32000', '32000 | Salary | in | 2027-01-13']]) assert.deepEqual(sure(text), [want], text);
  for (const text of ['240 lunch', 'lunch 240', 'pay 500 rent tomorrow', 'pay rent 500', 'pay \u20b9500 rent on friday', 'spent 2 hours on physics', 'got 3 books from the library', 'bought 3 apples', 'gym at 7', 'call dad about \u20b9500 tomorrow', 'save 500 this month', 'read 20 pages', 'exam on 3 jan', 'dentist 5pm', 'paid leave on friday', 'transfer 5000 to mom', 'got up at 7', 'paid rent', 'spent 60 on auto, call mom at 6pm', 'spent 60 on auto and call mom at 6pm']) assert.equal(M.read(text, { today: T, own: {}, strict: true }), null, text);
  assert.equal(sure('spent 240 on lunch and 60 on auto').length, 2);
});
test('a correction is remembered for the same words, and only for them', () => {
  const s = { own: {} }; assert.equal(M.sort('Uber to college', s.own), 'transport'); M.learn(s, 'Uber to college', 'study'); assert.equal(M.sort('uber  TO college!', s.own), 'study'); assert.equal(M.sort('Uber home', s.own), 'transport'); M.learn(s, 'zudio', 'shopping'); assert.equal(M.sort('Zudio shirt', s.own), 'shopping'); M.learn(s, 'Uber to college', 'transport'); assert.ok(!('uber to college' in s.own.spend.learned), 'back to what it was needs no note');
  M.learn(s, 'zudio', 'other'); assert.equal(s.own.spend, undefined); for (let i = 0; i < 400; i++) M.learn(s, 'shop ' + i + ' x', 'fun'); assert.equal(Object.keys(s.own.spend.learned).length, 300);
  /* own categories: by their name, and never one that is gone */
  const own = { spend: { cats: [{ id: 'k', name: 'Kart racing' }, { id: 'other', name: 'Other' }], learned: { chips: 'food' } } }; assert.equal(M.sort('kart racing with Sam', own), 'k'); assert.equal(M.sort('lunch', own), 'other'); assert.equal(M.sort('chips', own), 'other');
});
test('a month: income, spending, savings and what is left', () => {
  const s = plan({ money: [into('2027-01-02', 20000), out('2027-01-03', 2400), out('2027-01-12', 100.25), out('2027-01-12', 60, 'transport'), out('2027-01-05', 99, 'gone'), out('2026-12-05', 1000), out('2026-12-31', 900)], savings: { '2027-01-01': { on: '2027-01-01' }, '2027-01-02': { on: '2027-01-05' } }, own: { spend: { budget: { '2027-01': { food: 3000, transport: 50 } } } } }), m = M.month(s, '2027-01', T), r = (id) => m.rows.find((x) => x.id === id);
  assert.deepEqual([m.income, m.spent, m.saved, m.left], [20000, 2659.25, 3, 17337.75]); assert.deepEqual([r('food').spent, r('food').state, r('transport').state, r('bills').state, r('other').spent], [2500.25, 'near', 'over', null, 99], 'a category that is gone counts as Other'); assert.equal(m.days, 19);
  assert.equal(M.warnText(r('food')), 'Food is at 83% of its budget, \u20b9499.75 left'); assert.equal(M.warnText(r('transport')), 'Transport is \u20b910 over its budget of \u20b950'); assert.deepEqual(M.warnings(s, T).map((x) => x.id), ['transport', 'food']);
  /* the challenge sets January aside: 1 + 2 + ... + 31 */
  assert.equal(M.challengeIn('2027-01'), 496); assert.equal(M.challengeIn('2027-02'), 1274); assert.equal(M.challengeIn('2026-12'), 0); assert.deepEqual(m.aside, [{ id: 'challenge', name: '365-day challenge', plan: 496, done: 3 }]); assert.equal(m.free, 20000 - 3050 - 496); s.own.off = ['savings']; assert.deepEqual([M.month(s, '2027-01', T).aside, M.month(s, '2027-01', T).saved], [[], 0]);
});
test('last month is compared up to the same day, and as a whole once the month is over', () => {
  const s = plan({ money: [out('2026-12-05', 1000), out('2026-12-31', 900), out('2027-02-10', 5), out('2027-01-31', 7)] }); let b = M.before(s, '2027-01', T); assert.deepEqual([b.until, b.spent, b.whole], ['2026-12-13', 1000, false]); b = M.before(s, '2027-01', '2027-01-31'); assert.deepEqual([b.until, b.spent, b.whole], ['2026-12-31', 1900, true]);
  b = M.before(s, '2027-02', '2027-02-28'); assert.deepEqual([b.until, b.whole, b.spent], ['2027-01-31', true, 7], 'the last day of February against all of January'); b = M.before(s, '2027-01', '2027-03-04'); assert.equal(b.whole, true); assert.equal(M.before(s, '2027-03', '2027-03-30').until, '2027-02-28');
});
test('a budget stays until it is changed, and an old month keeps the one it had', () => {
  const s = plan(); M.setBudget(s, '2027-01', 'food', 3000); M.setBudget(s, '2027-01', 'fun', 500); assert.deepEqual(M.budgetOf(s.own, '2027-04'), { food: 3000, fun: 500 }); assert.deepEqual(M.budgetOf(s.own, '2026-12'), {}); M.setBudget(s, '2027-03', 'food', 3500); assert.equal(M.budgetOf(s.own, '2027-02').food, 3000); assert.equal(M.budgetOf(s.own, '2027-03').food, 3500);
  M.setBudget(s, '2027-02', 'fun', null); assert.deepEqual([M.budgetOf(s.own, '2027-01').fun, M.budgetOf(s.own, '2027-02').fun, M.budgetOf(s.own, '2027-03').fun], [500, undefined, undefined]);
});
test('80% warns once, and going over warns once more', () => {
  const s = plan({ own: { spend: { budget: { '2027-01': { food: 1000 } } } } }), add = (n) => { const was = M.month(s, '2027-01', T); s.money.push(out(T, n)); return M.crossed(was, M.month(s, '2027-01', T)).map((r) => r.state); }; assert.deepEqual([add(799), add(1), add(100), add(100), add(1), add(50)], [[], ['near'], [], [], ['over'], []]);
});
test('savings goals: what a month has to bring', () => {
  const p = { id: 'l', name: 'Laptop', target: 60000, by: '2027-06', each: null, created: '2027-01-05', puts: [] }; assert.equal(M.asks(p, '2027-01'), 10000); p.puts.push({ id: '1', date: '2027-01-10', n: 5000 }); assert.equal(M.asks(p, '2027-01'), 10000, 'what was put aside this month does not lower what this month asks for'); assert.equal(M.asks(p, '2027-02'), 11000); assert.equal(M.inPot(p), 5000); assert.equal(M.asks(p, '2026-12'), 0); assert.equal(M.asks(p, '2027-09'), 55000, 'its month is over: all of the rest');
  const q = { ...p, by: null, each: 2500, target: 6000, puts: [{ id: '1', date: '2027-01-10', n: 5000 }, { id: '2', date: '2027-02-01', n: -500 }] }; assert.equal(M.asks(q, '2027-02'), 1000); assert.equal(M.reached({ ...q, puts: [], target: 6000 }, '2027-01'), '2027-03'); assert.equal(M.reached({ ...q, each: null }, '2027-01'), null); assert.deepEqual(M.aside(plan({ pots: [p] }), '2027-01').map((x) => [x.name, x.plan, x.done]), [['365-day challenge', 496, 0], ['Laptop', 10000, 5000]]);
});
test('what is kept is repaired, and amounts are read as they are typed', () => {
  const s = shape.normalize({ profile: { name: 'x' }, money: [out(T, 5), { ...out(T, 5) }, { id: 'a', date: 'x', amount: 5 }, { id: 'b', date: T, amount: -5 }, { id: 'c', date: T, amount: '7', what: 3 }, null, into(T, 9)], pots: [{ id: 'p', name: ' Trip ', target: 100, by: '2027-13', puts: [{ id: 1, date: T, n: 5 }, { id: 1, date: T, n: 6 }, { date: T, n: 7 }] }, { id: 'q', name: '', target: 5 }], own: { spend: { cats: [{ id: 'food', name: 'Food' }], learned: { a: 'food', b: 7 }, budget: { '2027-01': { food: 100, x: 'y' }, soon: {} } } } });
  assert.deepEqual(s.money.map((x) => [x.amount, x.what, x.cat ?? null, !!x.in]), [[5, 'x', 'food', false], [7, '', 'other', false], [9, 'y', null, true]]); assert.deepEqual([s.pots.length, s.pots[0].name, s.pots[0].by, s.pots[0].puts], [1, 'Trip', null, [{ id: '1', date: T, n: 5 }]]); assert.deepEqual(s.own.spend, { cats: [{ id: 'food', name: 'Food' }, { id: 'other', name: 'Other' }], learned: { a: 'food' }, budget: { '2027-01': { food: 100 } } });
  assert.deepEqual(shape.normalize(JSON.parse(JSON.stringify(s))), s); assert.deepEqual(['5,000', '\u20b95k', '1.2 lakh', '0', 'five', '', '-5'].map(M.amountOf), [5000, 5000, 120000, 0, null, null, null]); assert.deepEqual([1234567, 0.5, -20, 45.505].map(M.rupees), ['\u20b912,34,567', '\u20b90.50', '\u2212\u20b920', '\u20b945.51']); assert.equal(shape.normalize(practicePlanner(T)).own.spend, undefined);
});
