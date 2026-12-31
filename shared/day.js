/* The day in one line, and what matters now: which part of the day it is, and tasks, meals, the workout and deadlines in the order of their times.
   It only reads; each thing keeps its own tick where it always was. No screens, no saving, no internet. */
import D from './dates.js';
import W from './workout.js';

/* minutes since the day began to be lived: 1 AM is 1500. Until Good morning and Good night exist, the clock decides */
export const partOf = (m) => (m < 720 ? 'morning' : m < 1020 ? 'day' : m < 1320 ? 'evening' : 'night');
/* things planned for a part of the day stand where Today lists them: after 9 AM, 2 PM and 7 PM */
const LOOSE = { morning: 540, afternoon: 840, evening: 1140 };
const GYM = /\b(gym|work ?-?out|exercise|training)\b/i;
export const isGym = (title, plan) => GYM.test(title) || (!!plan && title.trim().toLowerCase() === plan.toLowerCase());

/* tasks: what Today lists, { item, date, done }. meals: [{ id, name, at, x }] or null. workout: { name, done, at } or null, at: when the last set was done.
   dues: tasks with their deadline on this day. now: the minute, or null on another day */
export function line({ day, tasks, meals, workout, dues, now }) {
  const beads = [], add = (b) => beads.push({ done: false, at: null, ...b }); let anytime = 0, gym = null;
  for (const o of tasks) {
    const it = o.item, tm = D.timeOn(it, day), loose = tm == null && !it.end ? LOOSE[it.part] : null; if (tm == null && loose == null) { anytime++; continue; }
    const mine = workout && !gym && isGym(it.title, workout.name); if (mine) gym = o;
    add({ key: `t-${it.id}`, kind: mine ? 'workout' : it.cal ? 'event' : 'task', at: tm ?? loose, part: tm == null ? it.part : null, dur: tm == null ? null : it.dur, name: it.title, more: mine && workout.name.toLowerCase() !== it.title.trim().toLowerCase() ? workout.name : '', done: !!o.done, task: o, due: it.due === day && !o.done });
  }
  for (const m of meals || []) add({ key: `m-${m.id}`, kind: 'meal', at: m.at, name: m.x ? m.x.name : m.name, more: m.x ? m.name : '', done: !!m.x?.eaten, meal: m.id, open: !m.x });
  /* a workout without a task of its own: at the hour it was done, else before the evening meal, as that one comes after it */
  if (workout && !gym) { const eve = (meals || []).find((m) => m.id === 'evening'); add({ key: 'w', kind: 'workout', at: workout.at ?? (eve ? eve.at - 1 : 1080), part: workout.at == null ? 'any' : null, name: workout.name, done: workout.done }); }
  const there = new Set(beads.filter((b) => b.task).map((b) => b.task.item.id));
  for (const it of dues) if (!there.has(it.id)) add({ key: `d-${it.id}`, kind: 'deadline', at: it.dueAt ?? 1440, part: it.dueAt == null ? 'day' : null, name: it.title, item: it });
  const rank = { deadline: 1 }; beads.sort((a, b) => a.at - b.at || (rank[a.kind] || 0) - (rank[b.kind] || 0));
  const i = now == null ? -1 : beads.findIndex((b) => b.at > now); return { beads, now: now == null ? null : i < 0 ? beads.length : i, anytime };
}

/* the workout of a day: what is planned, or what was done. at: when its last set was done. w: everything about workouts */
export function workoutOf(w, day) {
  const x = W.sessionOn(w, day), plan = W.planOn(w, day), did = !!x && x.sets.length > 0, name = did ? x.name : plan && plan !== 'rest' ? plan.name : ''; if (!name) return null;
  const last = did ? D.at(new Date(Math.max(...x.sets.map((s) => s.at || 0)))) : null; return { name, done: !!(did && x.done), begun: did, at: last && last.today === day && x.done ? last.nowMin : null };
}
/* a planned workout that does not happen: it was skipped, or its hour is over, the evening meal is up, and nothing was logged or ticked. eve: when that meal is; now: the minute. The after-gym meal is then not the one that fits */
export function isSkipped(w, day) { if (w.dates?.[day] !== 'rest') return false; const p = W.planOn({ ...w, dates: {} }, day); return !!p && p !== 'rest'; }
export function rested(w, day, { tasks = [], eve = null, now = null } = {}) {
  if (isSkipped(w, day)) return !W.sessionOn(w, day)?.sets.length; const x = workoutOf(w, day); if (!x || x.begun || eve == null || now == null) return false;
  const gym = tasks.find((o) => !o.item.cal && isGym(o.item.title, x.name)), at = gym ? D.timeOn(gym.item, day) : null; return !gym?.done && now >= Math.max(eve, at == null ? 0 : at + 90);
}
/* what Today lists for a day, in the same order: { item, date, done } */
const PLACE = { morning: 539.5, afternoon: 839.5, evening: 1139.5 };
export const placeOf = (it, day) => D.timeOn(it, day) ?? (it.end && day && day !== it.date ? -1 : PLACE[it.part] ?? 5000);
export function tasksOn(items, day) {
  return items.map((item, i) => ({ item, i })).filter((o) => D.occursOn(o.item, day)).sort((a, b) => placeOf(a.item, day) - placeOf(b.item, day) || a.i - b.i).map(({ item }) => ({ item, date: day, done: item.repeat ? !!item.doneOn?.[day] : !!item.done }));
}
/* what was left on the days before, the oldest first */
export const leftBefore = (items, today) => items.filter((x) => x.date && !x.repeat && !x.done && !x.cal && (x.end || x.date) < today).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : placeOf(a) - placeOf(b)));

/* the meal to bring forward: the first one that is not eaten. Late ones wait an hour and a half, then the next one is up. After the workout it is the evening one */
export function nextMeal(meals, now, trained) {
  const left = meals.filter((m) => !m.x?.eaten), eve = left.find((m) => m.id === 'evening'); if (!left.length) return null; if (trained && eve && now >= 720 && !meals.some((m) => m.at > eve.at && m.x?.eaten)) return eve;
  return left.find((m) => m.at >= now - 90) || left.at(-1);
}

/* ticks the gym task of a day when its workout is finished. Opening the workout again leaves it, as the person may have ticked it. items: inside a change */
export function trained(items, day, plan) {
  const it = items.find((x) => (x.repeat ? D.occursOn(x, day) : x.date === day) && !x.cal && isGym(x.title, plan) && !(x.repeat ? x.doneOn?.[day] : x.done)); if (!it) return null;
  if (it.repeat) (it.doneOn ||= {})[day] = 1; else { it.done = true; it.doneAt = day; } return it;
}
