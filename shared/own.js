/* What a planner holds beyond the original: the person's own lists and switches, and the extra parts of a task. Repairs them when they are loaded.
   Empty means: everything as it comes. No screens, no saving, no internet. */
import D from './dates.js';
import { SLOTS, cleanMeal, cleanFill, cleanTarget, cleanTimes } from './diet.js';
import { cleanRemind, cleanMine, cleanLead, cleanHabit } from './reminders.js';
import { OFF, clean as cleanAsks } from './habits.js';
import { cleanSpend } from './money.js';
import { cleanSplit } from './review.js';

const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), text = (x, max) => (typeof x === 'string' ? x.trim().slice(0, max) : ''), minute = (x) => (Number.isFinite(x) && x >= 0 && x < 1440 ? Math.round(x) : null);
/* a list whose things have a name and an id of their own */
function named(list, max, make = () => ({})) { const seen = new Set(), out = []; for (const x of list) { const id = String(x?.id || ''), name = text(x?.name, 80); if (!id || !name || seen.has(id) || out.length >= max) continue; seen.add(id); out.push({ id, name, ...make(x) }); } return out; }

/* the backgrounds besides the aurora, which is there without a choice. Their pictures and colours: window/looks */
export const LOOKS = [['dawn', 'Sunrise'], ['sea', 'Moonlit sea'], ['rain', 'Rainy city'], ['stars', 'Starry night']];

export function cleanOwn(d) {
  d = obj(d); const o = {};
  if (Array.isArray(d.areas)) o.areas = named(d.areas, 40);
  /* the diet plan: other meals, another target, other times. Without them the plan is as it came */
  if (Array.isArray(d.meals)) o.meals = named(d.meals, 200, cleanMeal);
  if (Array.isArray(d.fill)) o.fill = named(d.fill, 12, cleanFill);
  const target = cleanTarget(d.target), times = cleanTimes(d.times); if (target) o.target = target; if (times) o.times = times;
  /* money: the categories, the words that were put right, and the budgets */
  const spend = cleanSpend(d.spend); if (spend) o.spend = spend;
  /* how the time should be split over the life areas, in percent */
  const split = cleanSplit(d.split); if (split) o.split = split;
  /* sections that are switched off */
  if (Array.isArray(d.off)) { const list = [...new Set(d.off)].filter((x) => typeof x === 'string' && /^[a-z]{2,20}$/.test(x)).slice(0, 20); if (list.length) o.off = list; }
  /* reminders: what was set, and the person's own ones */
  const remind = cleanRemind(d.remind); if (remind) o.remind = remind; if (Array.isArray(d.mine)) { const l = named(d.mine, 40, cleanMine); if (l.length) o.mine = l; }
  if (LOOKS.some(([id]) => id === d.look)) o.look = d.look;
  if (D.isDateStr(d.seen)) o.seen = d.seen;   /* the day the planner was last open, for carrying over */
  return o;
}
/* Good morning and Good night of one day, the energy it had, the meals that were left out because it started late, and why it pauses the habits (off). up, down: the moment, in milliseconds */
export function cleanLived(d) {
  d = obj(d); const o = {}, moment = (x) => Number.isFinite(x) && x > 0; if (moment(d.up)) o.up = Math.round(d.up); if (moment(d.down)) o.down = Math.round(d.down); if (d.energy >= 1 && d.energy <= 5) o.energy = Math.round(d.energy);
  if (Array.isArray(d.skip)) { const l = SLOTS.map((s) => s.id).filter((x) => d.skip.includes(x)); if (l.length) o.skip = l; } if (OFF.some(([id]) => id === d.off)) o.off = d.off; return Object.keys(o).length ? o : null;
}
/* the extra parts of a task: x as it was kept, it as it is repaired */
export function cleanItem(x, it) {
  if (typeof x.area === 'string' && x.area) it.area = x.area.slice(0, 80);
  if (D.isDateStr(x.due) && !it.repeat) { it.due = x.due; if (minute(x.dueAt) != null) it.dueAt = minute(x.dueAt); }
  if (cleanLead(x.remind) != null) it.remind = x.remind;
  if (x.moved > 0) it.moved = Math.min(99, Math.round(x.moved));
}
/* when a habit reminds: { at } or { moment }, and what else it asks for (shared/habits.js). x: as it was kept, hb: as it is repaired */
export function cleanHabitMore(x, hb) { const r = cleanHabit(x.remind); if (r) hb.remind = r; return cleanAsks(x, hb); }
