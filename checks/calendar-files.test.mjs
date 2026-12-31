import test from 'node:test';
import assert from 'node:assert/strict';
import { originalRules } from './original.mjs';
import { same, sameShape, dice } from './compare.mjs';
import { anyItem, anyDay, pad, NOW } from './inputs.mjs';
import calendar from '../shared/calendar-files.js';

const old = originalRules().ics, d = dice(5545), stamp = (day, min) => day.replace(/-/g, '') + (min == null ? '' : 'T' + pad(Math.floor(min / 60)) + pad(min % 60) + '00');

/* Files the way Google, Outlook and Apple write them: folded lines, time zones, changed and cancelled dates, alarms. */
function anyFile() {
  const nl = d.pick(['\r\n', '\n']), L = ['BEGIN:VCALENDAR', 'VERSION:2.0'];
  for (let i = d.upTo(5); i >= 0; i--) {
    const day = anyDay(d), t = d.chance(0.7) ? d.upTo(1440) : null, z = t != null && d.chance(0.4) ? 'Z' : '', head = t == null ? ';VALUE=DATE:' : d.chance(0.4) ? ';TZID=Asia/Kolkata:' : ':';
    L.push('BEGIN:VEVENT'); if (d.chance(0.9)) L.push('UID:' + d.pick(['a', 'b', 'c' + i]) + '@x');
    if (d.chance(0.95)) L.push('DTSTART' + head + stamp(day, t) + z);
    if (d.chance(0.5)) L.push('DTEND' + head + stamp(d.chance(0.8) ? day : anyDay(d), t == null ? null : Math.min(1439, t + d.upTo(200))) + z); else if (d.chance(0.5)) L.push('DURATION:' + d.pick(['PT45M', 'PT1H30M', 'P1D', 'P2DT3H', 'P1W', 'PT0S', 'bad']));
    if (d.chance(0.9)) L.push('SUMMARY:' + d.pick(['Team meeting', 'Lunch\\, then a walk', 'Long title that a calendar app folds\r\n  onto the next line', 'Caf\u00e9 \u2013 \u20b9500', 'Line\\nbreak', '']));
    if (d.chance(0.45)) L.push('RRULE:' + d.pick(['FREQ=DAILY', 'FREQ=WEEKLY;BYDAY=MO,WE,FR', 'FREQ=WEEKLY;INTERVAL=2;COUNT=5', 'FREQ=MONTHLY;BYMONTHDAY=31', 'FREQ=MONTHLY;BYDAY=-1FR', 'FREQ=YEARLY;UNTIL=20271231T000000Z', 'FREQ=DAILY;UNTIL=20270115', 'FREQ=HOURLY', 'FREQ=MONTHLY;BYDAY=2TU;COUNT=6']));
    if (d.chance(0.2)) L.push('EXDATE' + head + stamp(anyDay(d), t) + z); if (d.chance(0.15)) L.push('RECURRENCE-ID' + head + stamp(anyDay(d), t) + z); if (d.chance(0.1)) L.push('STATUS:CANCELLED');
    if (d.chance(0.3)) L.push('BEGIN:VALARM', 'SUMMARY:not the title', 'TRIGGER:-PT15M', 'END:VALARM'); L.push('END:VEVENT');
  }
  return [...L, 'END:VCALENDAR'].join(nl);
}

test('calendar files: offers exactly what the original offered', () => sameShape(old, calendar));
test('calendar files: reads the same events', () => {
  const files = d.many(900, anyFile); same(old, calendar, 'parseICS', ['', null, 'not a calendar', 'BEGIN:VEVENT\nDTSTART:99999999\nEND:VEVENT', ...files].map((f) => [f]));
  const got = files.flatMap((f) => calendar.parseICS(f)); assert.ok(got.length > 1500); for (const k of ['time', 'dur', 'end', 'repeat', 'skip']) assert.ok(got.some((x) => x[k]), k + ' was never read');
});
test('calendar files: writes the same file, and reads it back the same way', () => {
  const lists = d.many(120, () => [d.many(d.upTo(14), (i) => anyItem(d, i)), d.pick(NOW)]); same(old, calendar, 'buildICS', lists);
  same(old, calendar, 'parseICS', lists.map(([items, now]) => [calendar.buildICS(items, now)]));
});
