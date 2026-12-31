/* Practice inputs shared by the checks. Nothing here is real data. */
export const pad = (n) => String(n).padStart(2, '0');
export const dayFrom = (n) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
/* Days where date sums usually go wrong: year ends, month ends, leap days. */
export const EDGE_DAYS = ['2024-02-28', '2024-02-29', '2024-03-01', '2025-12-31', '2026-01-01', '2026-02-28', '2026-03-01', '2026-12-31', '2027-01-01', '2027-01-31', '2027-02-28', '2027-03-29', '2027-12-31', '2028-02-29', '2100-02-28'];
/* from 6:00 AM on. The hours before it are different on purpose: see small-hours.test.mjs */
export const NOW = [new Date(2026, 11, 30, 9, 0), new Date(2027, 1, 28, 23, 40), new Date(2028, 1, 29, 6, 0), new Date(2027, 6, 14, 14, 25)];

export const anyDay = (d) => (d.chance(0.25) ? d.pick(EDGE_DAYS) : dayFrom(d.upTo(1100)));
export function anyRepeat(d) {
  const freq = d.pick(['day', 'week', 'month', 'year']), r = { freq };
  if (d.chance(0.4)) r.every = 1 + d.upTo(5);
  if (freq === 'week') r.days = [0, 1, 2, 3, 4, 5, 6].filter(() => d.chance(0.4));
  if (freq === 'month') { if (d.chance(0.5)) { r.nth = d.pick([1, 2, 3, 4, -1]); r.wd = d.upTo(7); } else r.dom = d.pick([1, 5, 15, 28, 29, 30, 31, 'last']); }
  if (d.chance(0.25)) r.until = anyDay(d);
  return r;
}
export function anyItem(d, i) {
  const it = { id: 'i' + i, title: d.pick(['Gym', 'Call Mike', 'Lunch with Sam', 'Dentist', 'Send proposal', 'Pay rent', 'Read 20 pages', 'Team meeting', 'Buy milk', 'Water plants', 'Study physics', 'Call Mike about rent']), date: d.chance(0.12) ? null : anyDay(d), time: d.chance(0.6) ? d.upTo(1440) : null, dur: d.chance(0.35) ? d.pick([15, 30, 45, 60, 90, 150]) : null, done: d.chance(0.3) };
  if (it.time == null && d.chance(0.3)) it.part = d.pick(['morning', 'afternoon', 'evening']);
  if (it.date && d.chance(0.35)) { it.repeat = anyRepeat(d); it.skip = d.chance(0.4) ? [anyDay(d)] : []; it.doneOn = d.chance(0.5) ? { [anyDay(d)]: 1 } : {}; } else if (it.date && d.chance(0.15)) it.end = dayFrom(400 + d.upTo(700));
  if (d.chance(0.2)) it.note = 'Bring the file; ask about "terms", costs\nand dates \u2013 \u20b9500';
  if (d.chance(0.15)) it.checks = [{ id: 'c' + i, text: 'First step', done: d.chance(0.5) }];
  return it;
}
export function anyHabit(d, i) {
  const start = d.upTo(700), log = {}; for (let n = 0; n < 120; n++) if (d.chance(0.7)) log[dayFrom(start + n)] = 1;
  return { id: 'h' + i, name: d.pick(['Meditate', 'Read', 'Daily saving', 'Stretch', 'No sugar']), days: d.chance(0.5) ? [] : [0, 1, 2, 3, 4, 5, 6].filter(() => d.chance(0.6)), created: dayFrom(start + d.upTo(10)), log };
}
