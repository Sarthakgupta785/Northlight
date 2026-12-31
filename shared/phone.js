/* What the PC and the phone tell each other. The PC sends a plan: only the days ahead, never the whole planner. The phone sends back what was done on it, one small act at a time.
   apply() is the only way an act changes anything. The PC and the phone both use it, so a tick means the same on both, and one that arrives twice still counts once.
   No screens, no saving, no internet. */
import D from './dates.js';
import * as F from './diet.js';
import { deadline, pushed } from './tasks.js';
import { canSave } from './savings.js';
import { tick as tickHabit, put as putHabit } from './habits.js';
import { forPhone, isSet, DO as GYM } from './gym.js';
import * as M from './money.js';
import W from './workout.js';

export const AHEAD = 7;            /* days after today that the phone gets */
const OLD = 60, NOTE = 500, OLDEST = 30;   /* how many things left from before, how much of a note, and for how many days a missed deadline is told */

const only = (map, from) => Object.fromEntries(Object.entries(map || {}).filter(([day]) => day >= from));
const pick = (x, keys) => { const o = {}; for (const k of keys) if (x[k] !== undefined && x[k] !== null) o[k] = x[k]; return o; };
function slim(it, from) {
  const o = { id: it.id, title: it.title, date: it.date ?? null, time: it.time ?? null, dur: it.dur ?? null, done: !!it.done, ...pick(it, ['end', 'part', 'cal', 'area', 'due', 'dueAt', 'moved', 'doneAt', 'remind']) };
  if (it.note) o.note = it.note.length > NOTE ? it.note.slice(0, NOTE) + '\u2026' : it.note;
  if (it.repeat) { o.repeat = it.repeat; o.skip = (it.skip || []).filter((d) => d >= from); o.doneOn = only(it.doneOn, from); }
  if (it.checks) o.checks = it.checks.map((c) => (c.on ? { id: c.id, text: c.text, on: only(c.on, from) } : { id: c.id, text: c.text, done: !!c.done }));
  return o;
}
function comes(it, from, to) {
  if (it.repeat) { for (let d = from; d <= to; d = D.addDays(d, 1)) if (D.occursOn(it, d)) return true; return false; }
  return !!it.date && it.date <= to && (it.end || it.date) >= from;
}

/* state: the whole planner. got: the acts of the phone that are already in it. What is not in here never leaves the PC: old days, the journal's words, money and savings goals, goals, focus and body weight. Of the workouts only the last time of each exercise */
export function planFor(state, now, got = []) {
  const today = D.at(now).today, from = D.addDays(today, -1), to = D.addDays(today, AHEAD), week = F.weekOf(from), monday = D.startOfWeek(from, state.profile.weekStart ?? 1), own = state.own || {}, off = own.off || [];
  const old = state.items.filter((x) => x.date && !x.repeat && !x.done && !x.cal && (x.end || x.date) < from).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)), late = new Set(old.slice(0, OLD));
  const items = state.items.filter((x) => late.has(x) || comes(x, from, to) || (!x.done && x.due && x.due <= D.addDays(to, 3) && x.due >= D.addDays(today, -OLDEST))).map((x) => slim(x, from));
  const moods = {}; for (const d of [from, today]) if (state.journal[d]?.mood) moods[d] = { text: '', mood: state.journal[d].mood };
  return { v: 1, made: now.getTime(), day: today, to, got, older: old.length - late.size, state: {
    profile: pick(state.profile, ['name', 'clock', 'weekStart', 'setup', 'weight', 'dist']), items,
    habits: off.includes('habits') ? [] : state.habits.map((x) => ({ id: x.id, name: x.name, days: x.days, created: x.created, log: only(x.log, x.week ? monday : from), ...pick(x, ['remind', 'week', 'amount']), ...(x.part && Object.keys(only(x.part, from)).length ? { part: only(x.part, from) } : {}) })),
    diet: off.includes('diet') ? {} : only(state.diet, week), savings: off.includes('savings') ? {} : state.savings, days: only(state.days, D.addDays(from, -1)), journal: moods, workout: off.includes('workout') ? W.blank() : forPhone(state.workout, from),
    own: { ...pick(own, ['areas', 'times', 'off', 'remind', 'mine', 'look']), ...F.forPhone(own) },
  } };
}

/* ---- acts: { id, at, day, do, ... }. id: made once, on the phone. at: when. day: the day that was being lived. of: the day it is about.
   Each says how things are after it ("ticked", not "the other way round"), so doing it again changes nothing ---- */
const find = (list, id) => list.find((x) => x.id === id), marks = (x, day, yes) => { if (yes) x[day] = 1; else delete x[day]; };
const lived = (s, day) => ((s.days ||= {})[day] ||= {}), bare = (s, day) => { if (!Object.keys(s.days[day]).length) delete s.days[day]; };
/* one day of a repeating thing becomes a thing of its own. Its id comes from the act, so it can only happen once */
function apart(s, it, of, id, to) {
  if (find(s.items, id)) return null; const o = { id, title: it.title, date: to, time: it.time ?? null, dur: it.dur ?? null, done: !!it.doneOn?.[of] }; for (const k of ['part', 'note', 'cal', 'area', 'remind']) if (it[k] != null && it[k] !== '') o[k] = it[k];
  if (it.checks) o.checks = it.checks.map((c) => ({ id: c.id, text: c.text, done: c.on ? !!c.on[of] : !!c.done })); (it.skip ||= []).push(of); s.items.push(o); return find(s.items, id);
}
const DO = {
  task(s, a) { const it = find(s.items, a.item); if (!it) return false; if (it.repeat) marks((it.doneOn ||= {}), a.of, a.yes); else if (!!it.done !== !!a.yes) { it.done = !!a.yes; it.doneAt = a.yes ? a.day : null; } },
  step(s, a) { const c = find(find(s.items, a.item)?.checks || [], a.step); if (!c) return false; if (c.on) marks(c.on, a.of, a.yes); else c.done = !!a.yes; },
  /* to another day */
  move(s, a) {
    const it = find(s.items, a.item); if (!it) return false; if (it.repeat) { if (a.to !== a.of) apart(s, it, a.of, a.id, a.to); return; } if (it.date === a.to) return; if (!it.date) { it.date = a.to; return; }
    pushed(it, a.to, a.day); const by = D.diffDays(it.date, a.to); it.date = a.to; if (it.end) it.end = D.addDays(it.end, by);
  },
  /* to another hour, which may be past midnight */
  delay(s, a) { let it = find(s.items, a.item); if (!it) return false; if (it.repeat) { it = apart(s, it, a.of, a.id, a.to); if (!it) return; } else if (it.date !== a.to) { const by = it.date ? D.diffDays(it.date, a.to) : 0; it.date = a.to; if (it.end) it.end = D.addDays(it.end, by); } it.time = a.time; delete it.part; },
  drop(s, a) { const i = s.items.findIndex((x) => x.id === a.item), it = s.items[i]; if (!it) return false; if (it.repeat) { if (!(it.skip ||= []).includes(a.of)) it.skip.push(a.of); } else s.items.splice(i, 1); },
  habit(s, a) { const x = find(s.habits, a.habit); if (!x) return false; if (!!x.log[a.of] !== !!a.yes) tickHabit(x, a.of, a.yes); },
  much(s, a) { const x = find(s.habits, a.habit); if (!x?.amount) return false; putHabit(x, a.of, a.n); },
  ...GYM,
  /* meals: [{ slot, meal: { id, name, kcal, protein } }]. A meal that was changed on the PC in the meantime counts as it is there now. eaten: also ticked. free: only where nothing is chosen yet */
  meals(s, a) { for (const { slot, meal } of a.meals) { if (a.free && s.diet[a.of]?.meals[slot]) continue; const o = F.option(s.own, meal.id) || meal; if (s.diet[a.of]?.meals[slot]?.id !== o.id) F.choose(s.diet, a.of, slot, o); if (a.eaten) F.eat(s.diet, s.own, a.of, slot, true); } },
  eat(s, a) { if (!s.diet[a.of]?.meals[a.slot]) return false; if (!!s.diet[a.of].meals[a.slot].eaten !== !!a.yes) F.eat(s.diet, s.own, a.of, a.slot, !!a.yes); },
  leave(s, a) { F.leave(s.diet, a.of, a.slot); },
  bread(s, a) { F.bread(s.diet, a.of, a.slot, a.bread); },
  /* food that is not on the plan: in place of a meal, or as something extra */
  food(s, a) { if (!a.slot && s.diet[a.of]?.more.some((x) => x.key === a.id)) return; F.other(s.diet, a.of, a.slot || null, { ...a.food, eaten: a.eaten !== false }, a.id); },
  more(s, a) { const x = s.diet[a.of]?.more.find((y) => y.key === a.key); if (!x) return false; x.eaten = !!a.yes; },
  unmore(s, a) { F.dropMore(s.diet, a.of, a.key); },
  save(s, a) { for (const d of a.days) if (!a.yes) delete s.savings[d]; else if (canSave(d, a.day) && !s.savings[d]) s.savings[d] = { on: a.day }; },
  /* a line for the journal, under what is written there. The same line on the same day counts once */
  line(s, a) { const x = s.journal[a.of] || { text: '', mood: null }, t = a.text.trim(); if (!t) return false; if (`\n${x.text}\n`.includes(`\n${t}\n`)) return; x.text = x.text.trim() ? `${x.text.trimEnd()}\n${t}` : t; s.journal[a.of] = x; },
  mood(s, a) { const x = s.journal[a.of] || { text: '', mood: null }; x.mood = a.mood || null; if (x.mood || x.text.trim()) s.journal[a.of] = x; else delete s.journal[a.of]; },
  energy(s, a) { const x = lived(s, a.of); if (a.energy) x.energy = a.energy; else delete x.energy; bare(s, a.of); },
  /* money that was typed on the phone. Which category it is, is decided here, by the PC's own list */
  spend(s, a) { if ((s.money ||= []).some((x) => x.id === a.id)) return; s.money.push(M.entry(a.id, { date: a.of, amount: a.amount, what: a.what, in: !!a.in, cat: a.in ? null : M.sort(a.what, s.own) })); },
  unspend(s, a) { const i = (s.money || []).findIndex((x) => x.id === a.spend); if (i < 0) return false; s.money.splice(i, 1); },
  up(s, a) { const x = lived(s, a.of); if (a.yes) { x.up ||= a.at; delete x.down; } else delete x.up; bare(s, a.of); },
  down(s, a) { const x = lived(s, a.of); if (a.yes) x.down = a.at; else delete x.down; bare(s, a.of); },
  skip(s, a) { const x = lived(s, a.of); if (a.slots.length) x.skip = a.slots; else delete x.skip; bare(s, a.of); },
};
/* answers false when the thing it is about is gone, for example removed on the PC in the meantime. That is not a mistake: there is nothing left to do */
export function apply(state, act) { const f = Object.hasOwn(DO, act.do) && DO[act.do]; return f ? f(state, act) !== false : false; }
/* anything that arrives is looked at first, as it comes from outside this PC */
const text = (x, max) => typeof x === 'string' && x.length > 0 && x.length <= max, day = (x) => D.isDateStr(x), yes = (x) => typeof x === 'boolean', slot = (x) => F.SLOTS.some((s) => s.id === x), from1to5 = (x) => x === null || (Number.isInteger(x) && x >= 1 && x <= 5), number = (x, max) => x === null || (Number.isFinite(x) && x >= 0 && x <= max), food = (x) => !!x && text(x.name, 120) && number(x.kcal, 9999) && number(x.protein, 999);
const GOOD = {
  task: (a) => text(a.item, 80) && day(a.of) && yes(a.yes), step: (a) => text(a.item, 80) && text(a.step, 80) && day(a.of) && yes(a.yes), move: (a) => text(a.item, 80) && day(a.of) && day(a.to), delay: (a) => text(a.item, 80) && day(a.of) && day(a.to) && Number.isInteger(a.time) && a.time >= 0 && a.time < 1440, drop: (a) => text(a.item, 80) && day(a.of),
  habit: (a) => text(a.habit, 80) && day(a.of) && yes(a.yes), much: (a) => text(a.habit, 80) && day(a.of) && a.n !== null && number(a.n, 1e6), set: (a) => day(a.of) && isSet(a.set), unset: (a) => day(a.of) && text(a.set, 80), train: (a) => day(a.of) && yes(a.yes), plan: (a) => day(a.of) && (a.plan === null || text(a.plan, 80)), meals: (a) => day(a.of) && Array.isArray(a.meals) && a.meals.length > 0 && a.meals.length <= 4 && a.meals.every((m) => slot(m?.slot) && food(m.meal) && text(m.meal.id, 80)), eat: (a) => day(a.of) && slot(a.slot) && yes(a.yes), leave: (a) => day(a.of) && slot(a.slot), bread: (a) => day(a.of) && slot(a.slot) && F.EITHER.includes(a.bread),
  food: (a) => day(a.of) && (a.slot == null || slot(a.slot)) && food(a.food), more: (a) => day(a.of) && text(a.key, 80) && yes(a.yes), unmore: (a) => day(a.of) && text(a.key, 80), save: (a) => Array.isArray(a.days) && a.days.length > 0 && a.days.length <= 1000 && a.days.every(day) && yes(a.yes), mood: (a) => day(a.of) && from1to5(a.mood), energy: (a) => day(a.of) && from1to5(a.energy),
  spend: (a) => day(a.of) && M.valid(a.amount) && (a.what === '' || text(a.what, 120)) && (a.in === undefined || yes(a.in)), unspend: (a) => day(a.of) && text(a.spend, 80),
  line: (a) => day(a.of) && text(a.text, 2000),
  up: (a) => day(a.of) && yes(a.yes), down: (a) => day(a.of) && yes(a.yes), skip: (a) => day(a.of) && Array.isArray(a.slots) && a.slots.length <= 4 && a.slots.every(slot),
};
export const isAct = (a) => !!a && typeof a === 'object' && text(a.id, 60) && Number.isFinite(a.at) && a.at > 0 && day(a.day) && Object.hasOwn(GOOD, a.do) && GOOD[a.do](a);

/* what the phone shows: the plan it last got, with everything done on it since. Acts that the PC already has are in the plan itself */
export function shown(plan, acts) { const s = structuredClone(plan.state), got = new Set(plan.got); for (const a of acts) if (!got.has(a.id)) apply(s, a); return s; }
export const waiting = (plan, acts) => { const got = new Set(plan?.got); return acts.filter((a) => !got.has(a.id)); };
/* where a thing starts after it was moved from this day of it to that one: a trip of four days, moved on its second day, moves as a whole */
export const startOn = (it, of, to) => (it.repeat || !it.date ? to : D.addDays(it.date, D.diffDays(of, to)));
/* when an hour later is: from its own time, or from now when that has passed, to the next five minutes. On a day ahead without a time it counts from 9 AM */
export function hourLater(it, day, now) { const c = D.at(now), min = D.diffDays(day, c.clockDay) * 1440 + c.clockMin, t = Math.ceil((Math.max(it.time ?? (min < 0 ? 540 : min), min) + 60) / 5) * 5; return { to: D.addDays(day, Math.floor(t / 1440)), time: t % 1440 }; }
/* deadlines that need a look on this day: today, tomorrow and in three days, and those that passed in the last month */
export const duesOn = (items, today) => items.filter((x) => { const d = !x.done && deadline(x, today); return d && d.left >= -OLDEST && (d.left <= 1 || d.left === 3); }).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
