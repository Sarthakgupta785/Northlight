/* The savings challenge: 1 rupee on January 1, 2 on January 2, and so on, up to the number of the last day of the year.
   Only the days that were saved are kept: day -> { on: the day it was ticked }. Everything else is worked out here, once, for every part.
   No screens, no saving, no internet. */
import D from './dates.js';

export const FIRST = '2027-01-01';
export const amount = (day) => D.dayOfYear(day);
export const yearTotal = (year) => { const n = D.daysInYear(year); return (n * (n + 1)) / 2; };
export const rupees = (n) => '\u20b9' + n.toLocaleString('en-IN');
/* a day can be ticked once it has come, never ahead */
export const canSave = (day, today) => day >= FIRST && day <= today;

/* saved: the days that were ticked. owed: every day before today that was not, also from earlier years, the oldest first */
export function tally(saved, today) {
  const year = Math.max(+FIRST.slice(0, 4), +today.slice(0, 4)), started = today >= FIRST, owed = []; let sum = 0, late = 0, count = 0, behind = 0;
  for (let y = +FIRST.slice(0, 4); y <= year; y++) {
    let n = 0; for (let m = 1; m <= 12; m++) for (let d = 1, last = D.daysInMonth(y, m); d <= last; d++) {
      const day = D.ymd(y, m, d), x = saved[day]; n++; if (day > today) break;
      if (x) { if (y === year) { sum += n; count++; if (x.on > day) late++; } } else if (day < today) { owed.push({ day, amount: n }); behind += n; }
    }
  }
  const first = started ? today : FIRST, n = amount(first);
  return { year, started, day: n, days: D.daysInYear(year), amount: n, done: started && !!saved[today], saved: sum, count, late, should: started ? (n * (n + 1)) / 2 : 0, total: yearTotal(year), owed, behind };
}

/* what was really put aside from one day to another, whichever day it was for */
export function between(saved, from, to) { let n = 0; for (const day of Object.keys(saved)) if (saved[day].on >= from && saved[day].on <= to) n += amount(day); return n; }

/* ticks of a habit such as "Daily saving" for days that are not ticked here yet: [{ name, days }] */
const ABOUT = /\bsavings?\b|\bsave\b.*(money|rupee|\brs\b|\u20b9|\d)/i;
export const fromHabits = (habits, saved, today) => habits.filter((x) => ABOUT.test(x.name)).map((x) => ({ name: x.name, days: Object.keys(x.log).filter((d) => x.log[d] && canSave(d, today) && !saved[d]).sort() })).filter((x) => x.days.length);
