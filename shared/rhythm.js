/* How Good morning and Good night shape a day: which day is being lived, whether it has begun, and when its meals are.
   days: day -> { up, down, energy, skip }, up and down in milliseconds. No screens, no saving, no internet. */
import D from './dates.js';
import { SLOTS } from './diet.js';

const LATEST = 180;          /* meals move along with a late start, three hours at most. Breakfast itself is always half an hour after it */
const AFTER = 30, ASK = 840;   /* from 2 PM on it asks which meals are still wanted */
export const EVENING = 1200;   /* from 8 PM on Good night is offered */
const TURN = 360;

/* a day runs until 6:00 AM, or until the next Good morning if that comes first */
export function dayOf(days, now) { const c = D.at(now); return days[c.clockDay]?.up ? c.clockDay : c.today; }
/* minutes since midnight of that day: 1 AM of the night after it is 1500 */
export const minuteOf = (day, ms) => { const d = new Date(ms); return D.diffDays(day, D.fromDate(d)) * 1440 + d.getHours() * 60 + d.getMinutes(); };

/* what the person can say now.
   morning: the day has not begun. up: it has. evening: the same, and Good night is near. asleep: Good night was said */
export function stateOf(days, now) {
  const c = D.at(now), day = dayOf(days, now), rec = days[day] || {}, min = minuteOf(day, now.getTime());
  if (rec.down && (!rec.up || rec.down >= rec.up)) return { day, min, is: 'asleep', next: c.clockDay > day ? c.clockDay : null };   /* next: the day a Good morning now would begin */
  if (!rec.up && c.clockMin >= TURN) return { day, min, is: 'morning', next: day };
  return { day, min, is: min >= EVENING ? 'evening' : 'up', next: null };
}
/* when the meals of a day are. slots: with their usual times. A day that began late moves them, and one that is over keeps what it had */
export function mealTimes(slots, day, days) {
  const rec = days[day], up = rec?.up ? minuteOf(day, rec.up) : null, skip = rec?.skip || [], first = slots.find((s) => s.id === SLOTS[0].id), late = up == null || !first ? 0 : Math.max(0, up + AFTER - first.at), by = Math.min(late, LATEST);
  return slots.map((s) => ({ ...s, at: s.at + (s === first ? late : by), usual: s.at, moved: s === first ? late : by, skip: skip.includes(s.id) }));
}
export const asksMeals = (day, now) => minuteOf(day, now.getTime()) >= ASK;

/* hours of sleep before a day, from Good night to Good morning, in minutes. Nothing when one of them is missing or it makes no sense */
export function sleptBefore(days, day) {
  const up = days[day]?.up, down = days[D.addDays(day, -1)]?.down; if (!up || !down) return null; const n = Math.round((up - down) / 6e4); return n >= 60 && n <= 960 ? n : null;
}
