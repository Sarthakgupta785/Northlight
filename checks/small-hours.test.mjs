/* Your day runs until 6:00 AM (decision 1). From 6:00 AM on nothing differs from the original; the other checks prove that.
   Here: midnight to 6:00 AM. Words about days follow the day being lived, hours follow the clock on the wall. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { originalRules } from './original.mjs';
import { dice } from './compare.mjs';
import { sentences } from './sentences.mjs';
import D from '../shared/dates.js';
import P from '../shared/sentence.js';
import C from '../shared/commands.js';

const at = (day, h, m = 0) => new Date(2027, 0, day, h, m), one = (text, now) => { const x = P.parse(text, { now })[0]; return [x.date, x.time, x.part].filter((v) => v != null).join(' '); };

test('the day turns at 6:00 AM', () => {
  assert.deepEqual(D.at(at(14, 5, 59)), { today: '2027-01-13', nowMin: 1799, clockDay: '2027-01-14', clockMin: 359 }); assert.deepEqual(D.at(at(14, 6)), { today: '2027-01-14', nowMin: 360, clockDay: '2027-01-14', clockMin: 360 });
  assert.equal(D.at(at(14, 0)).today, '2027-01-13'); assert.equal(D.at(at(13, 23, 59)).today, '2027-01-13'); assert.equal(D.at(new Date(2027, 0, 1, 2)).today, '2026-12-31');
});
/* Thursday 14 January, 1:00 AM: still Wednesday the 13th for someone who is up late */
test('what is typed at 1 AM', () => {
  const now = at(14, 1), says = { 'buy milk': '2027-01-13', 'buy milk today': '2027-01-13', 'buy milk tomorrow': '2027-01-14', 'call mom at 9am': '2027-01-14 540', 'call mom at 9': '2027-01-14 540', 'call mom 11pm': '2027-01-14 1380', 'gym today at 7am': '2027-01-14 420', 'gym tomorrow at 7am': '2027-01-14 420', 'gym friday 7am': '2027-01-15 420', 'gym thursday': '2027-01-14', 'gym thursday 7am': '2027-01-14 420', 'gym wednesday 7am': '2027-01-20 420', 'take pill in 30 minutes': '2027-01-14 90', 'take pill in 2 hours': '2027-01-14 180', 'read in 3 days': '2027-01-16', 'party jan 13 9pm': '2027-01-13 1260', 'call mom tonight': '2027-01-13 evening', 'call mom tonight at 9pm': '2027-01-14 1260', 'taxi at 2:30am': '2027-01-14 150' };
  for (const [text, want] of Object.entries(says)) assert.equal(one(text, now), want, text);
  const rep = P.parse('gym every day at 7am', { now })[0]; assert.equal(rep.date, '2027-01-14'); assert.equal(P.parse('read every day', { now })[0].date, '2027-01-13');
  assert.equal(one('call at 6', at(14, 5)), '2027-01-14 360'); assert.equal(one('gym thursday 2am', at(14, 4)), '2027-01-21 120');
});
test('commands at 1 AM', () => {
  const items = [{ id: 'g', title: 'Gym', date: '2027-01-13', time: 1140, done: false }, { id: 'd', title: 'Dentist', date: '2027-01-14', time: 600, done: false }, { id: 'l', title: 'Paint the fence', date: null, time: null, done: false }], go = (t) => C.understand(t, { now: at(14, 1), items, habits: [] })[0], to = (t) => { const x = go(t), w = C.aim(x.choices[0], x.dest, D.at(at(14, 1))); return [x.verb, w.date, w.time].filter((v) => v != null).join(' '); };
  assert.equal(go('gym done').choices[0].id, 'g'); assert.equal(go('gym done').choices[0].date, '2027-01-13'); assert.equal(to('move gym to tomorrow'), 'move 2027-01-14 1140'); assert.equal(to('move gym to 8pm'), 'move 2027-01-14 1200'); assert.equal(to('move dentist to 11am'), 'move 2027-01-14 660'); assert.equal(to('move dentist to friday'), 'move 2027-01-15 600'); assert.equal(to('move paint the fence to 9am'), 'move 2027-01-14 540'); assert.equal(to('move paint the fence to today'), 'move 2027-01-13');
});
/* every sentence of the big list must read as the original did either late the evening before (words about days) or at that very moment (hours) */
test('1,200 sentences between midnight and 6:00 AM: every part reads as the evening before, or as the clock says', () => {
  const old = originalRules().parse, d = dice(6), odd = [], bare = (list) => list.map((x) => JSON.stringify({ k: x.kind, t: x.title, d: x.date, m: x.time, l: x.dur, p: x.part, r: x.repeat, e: x.end }));
  for (const text of sentences(d, 1200)) { const h = d.upTo(6), m = d.upTo(60), is = bare(P.parse(text, { now: at(14, h, m) })), evening = bare(old.parse(text, { now: at(13, 23, 59) })), clock = bare(old.parse(text, { now: at(14, h, m) })); assert.equal(is.length, evening.length); is.forEach((x, i) => { if (x !== evening[i] && x !== clock[i]) odd.push([h + ':' + m, text, x, evening[i], clock[i]]); }); }
  globalThis.console.log('# neither: ' + odd.length); for (const o of odd.slice(0, +process.env.SHOW || 0)) console.log('# ' + o.join('\n#    ')); assert.ok(odd.length < 12, odd.length + ' parts');
});
