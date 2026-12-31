import test from 'node:test';
import { originalRules } from './original.mjs';
import { same, sameShape, dice } from './compare.mjs';
import { anyDay, anyRepeat, anyItem, anyHabit, dayFrom, EDGE_DAYS } from './inputs.mjs';
import dates from '../shared/dates.js';

const old = originalRules().dates, d = dice(2027), days = [...EDGE_DAYS, ...d.many(400, () => anyDay(d))];

test('dates: offers exactly what the original offered', () => sameShape(old, dates, ['at']));
test('dates: single days', () => { for (const f of ['parts', 'dow', 'dayName', 'startOfMonth', 'dayOfYear']) same(old, dates, f, days.map((x) => [x])); same(old, dates, 'isDateStr', [...days, '2027-02-30', '2027-13-01', '27-1-1', '', null, undefined, 5, {}].map((x) => [x])); });
test('dates: moving and comparing days', () => {
  same(old, dates, 'addDays', d.many(800, () => [anyDay(d), d.upTo(2000) - 1000])); same(old, dates, 'diffDays', d.many(800, () => [anyDay(d), anyDay(d)]));
  same(old, dates, 'addMonths', d.many(800, () => [anyDay(d), d.upTo(60) - 30])); same(old, dates, 'startOfWeek', d.many(600, () => [anyDay(d), d.pick([0, 1, 6, undefined])]));
});
test('dates: calendar facts', () => {
  const months = []; for (let y = 2023; y < 2033; y++) for (let m = 1; m < 13; m++) months.push([y, m]);
  same(old, dates, 'daysInMonth', months); same(old, dates, 'daysInYear', months.map(([y]) => [y])); same(old, dates, 'nthDate', months.flatMap(([y, m]) => [1, 2, 3, 4, 5, -1].map((n) => [y, m, n, d.upTo(7)])));
  same(old, dates, 'isValid', d.many(500, () => [2020 + d.upTo(20), d.upTo(15), d.upTo(34)])); same(old, dates, 'ymd', months.map(([y, m]) => [y, m, 9])); same(old, dates, 'pad', d.many(120, (i) => [i]));
  same(old, dates, 'fromDate', d.many(200, () => [new Date(2026, d.upTo(30), d.upTo(31), d.upTo(24), d.upTo(60))])); same(old, dates, 'toLocal', d.many(200, () => [anyDay(d), d.pick([undefined, null, 0, 359, 360, 1439])]));
});
test('dates: words and times', () => {
  same(old, dates, 'fmtTime', [12, 24, undefined].flatMap((c) => d.many(1440, (i) => [i, c]))); same(old, dates, 'fmtDur', d.many(700, (i) => [i])); same(old, dates, 'ordinal', d.many(130, (i) => [i]));
  same(old, dates, 'label', d.many(800, () => [d.chance(0.05) ? null : anyDay(d), d.chance(0.7) ? anyDay(d) : undefined, d.pick([undefined, {}, { long: true }, { plain: true }])]));
  same(old, dates, 'joinWords', [[[]], [['a']], [['a', 'b']], [['a', 'b', 'c']], [['a', 'b', 'c', 'd']]]);
  same(old, dates, 'repeatText', [[null], ...d.many(900, () => [anyRepeat(d), anyDay(d)])]); same(old, dates, 'shiftRule', d.many(500, () => [anyRepeat(d), anyDay(d), anyDay(d)]));
});
test('dates: repeating and several-day items', () => {
  const items = d.many(700, (i) => anyItem(d, i)).filter((x) => x.date);
  same(old, dates, 'occursOn', items.flatMap((x) => [x.date, ...d.many(6, () => anyDay(d))].map((day) => [x, day]))); same(old, dates, 'nextOccurrence', items.slice(0, 300).map((x) => [x, anyDay(d), d.pick([undefined, 30, 400])]));
  same(old, dates, 'firstStart', d.many(400, () => [anyRepeat(d), anyDay(d)])); same(old, dates, 'spanDays', items.map((x) => [x])); same(old, dates, 'timeOn', items.map((x) => [x, d.pick([x.date, x.end, undefined])]));
  same(old, dates, 'lanes', d.many(200, () => [d.many(d.upTo(9), () => { const s = d.upTo(1300); return { start: s, end: s + d.upTo(140) }; })]));
});
test('dates: habits and streaks', () => {
  const habits = d.many(120, (i) => anyHabit(d, i)); same(old, dates, 'scheduled', habits.flatMap((h) => d.many(5, () => [h, anyDay(d)])));
  same(old, dates, 'streak', habits.flatMap((h) => d.many(3, () => [h, dayFrom(d.upTo(900))]))); same(old, dates, 'bestStreak', habits.map((h) => [h, dayFrom(900)]));
  const state = { items: d.many(200, (i) => anyItem(d, i)), habits: habits.slice(0, 5), water: { [dayFrom(20)]: [{ id: 'w', ml: 250 }] }, focus: { sessions: [{ id: 'f', date: dayFrom(21), minutes: 50, label: '', at: 1 }] }, goals: [], journal: {}, profile: { weekStart: 1, target: 2000, unit: 'ml' }, workout: { sessions: [] } };
  same(old, dates, 'weekNumbers', d.many(40, () => { const s = dayFrom(d.upTo(1000)); return [state, s, dates.addDays(s, d.upTo(9))]; }));
});
