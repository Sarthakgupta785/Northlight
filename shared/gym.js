/* The workout on the phone: which part of it goes there, what comes back, and what the next set starts at. A set typed on the phone ends up exactly as one typed on the PC.
   No screens, no saving, no internet. */
import D from './dates.js';
import W from './workout.js';
import { trained } from './day.js';

/* the plans, the days ahead, and for every exercise the last time it was done before them. Nothing older leaves the PC */
export function forPhone(w, from) {
  const near = w.sessions.filter((s) => s.date >= from), ids = new Set([...w.plans, ...near].flatMap((x) => x.items.map((i) => i.ex))), last = new Map();
  for (const id of ids) { const s = W.history(w, id).find((x) => x.date < from); if (s) { if (!last.has(s)) last.set(s, new Set()); last.get(s).add(id); } }
  return { exercises: w.exercises.filter((x) => ids.has(x.id)), plans: w.plans, week: w.week, dates: Object.fromEntries(Object.entries(w.dates).filter(([d]) => d >= from)), rests: {}, timer: null,
    sessions: [...[...last].map(([s, has]) => ({ ...s, items: s.items.filter((i) => has.has(i.ex)), sets: s.sets.filter((x) => has.has(x.ex)) })), ...near] };
}
const AMOUNT = ['w', 'u', 'r', 'd', 'du', 'sec'], bare = (x) => Object.fromEntries(AMOUNT.filter((k) => x[k] != null).map((k) => [k, x[k]]));
const over = (s, x, day) => { x.done = true; trained(s.items, day, x.name); };
/* the acts of the phone. s: a whole planner, or the phone's part of it */
export const DO = {
  set(s, a) {
    const w = s.workout, { id, ex } = a.set, was = W.sessionOn(w, a.of)?.sets.find((y) => y.id === id); if (was) { if (JSON.stringify(bare(was)) !== JSON.stringify(bare(a.set))) { for (const k of AMOUNT) delete was[k]; Object.assign(was, bare(a.set)); } return; }
    const x = W.ensure(w, a.of, () => 'w' + a.id, a.at); W.log(w, x, ex, [bare(a.set)], () => id, a.at); if (x.plan && !W.left(x)) over(s, x, a.of);
  },
  unset(s, a) { const x = W.sessionOn(s.workout, a.of); if (!x?.sets.some((y) => y.id === a.set)) return false; x.sets = x.sets.filter((y) => y.id !== a.set); x.done = false; },
  train(s, a) { const x = W.sessionOn(s.workout, a.of); if (!x?.sets.length) return false; if (!a.yes) x.done = false; else if (!x.done) over(s, x, a.of); },
  /* another plan, or rest, on this day only. What was logged already stays */
  plan(s, a) {
    const w = s.workout, usual = w.week[D.dow(a.of)] || null; if (a.plan && a.plan !== 'rest' && !w.plans.some((p) => p.id === a.plan)) return false;
    if ((a.plan || null) === usual) delete w.dates[a.of]; else w.dates[a.of] = a.plan || null; w.sessions = w.sessions.filter((x) => x.date !== a.of || x.sets.length);
  },
};
const number = (x, max) => x == null || (Number.isFinite(x) && x >= 0 && x <= max), text = (x) => typeof x === 'string' && x.length > 0 && x.length <= 80;
export const isSet = (x) => !!x && text(x.id) && text(x.ex) && number(x.w, 2000) && number(x.r, 500) && number(x.d, 2000) && number(x.sec, 86400) && (x.u == null || x.u === 'kg' || x.u === 'lb') && (x.du == null || x.du === 'km' || x.du === 'mi') && (x.r > 0 || x.d > 0 || x.sec > 0);

/* what the next set starts at: the one before it, or the same one last time. As on the PC */
export function guess(e, done, last, u) {
  const from = done.at(-1) || last[Math.min(done.length, last.length - 1)]; if (e.kind === 'cardio') return from ? bare({ d: from.d, du: from.du, sec: from.sec }) : { d: null, du: u.dist, sec: null }; if (e.kind === 'hold') return { sec: from?.sec || 45 };
  return { ...(from?.w != null ? { w: from.w, u: from.u || u.unit } : e.kind === 'strength' ? { w: u.unit === 'kg' ? 20 : 45, u: u.unit } : {}), r: from?.r || 8 };
}
