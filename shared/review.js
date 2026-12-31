/* Looking back: a week or a month in numbers, what was finished, missed and better than before, time by life area, patterns, and the text for an AI app.
   Everything is worked out from what is in the planner. Kept in state.reviews: under the first day of a week { a: three answers, most, seen }, under a month { goals: { id: { did, name } }, seen }.
   No screens, no saving, no internet. */
import D from './dates.js';
import W from './workout.js';
import * as F from './diet.js';
import * as H from './habits.js';
import * as M from './money.js';
import { tasksOn, isGym } from './day.js';
import { areas } from './tasks.js';
import { sleptBefore } from './rhythm.js';

const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), text = (x, max) => (typeof x === 'string' ? x.slice(0, max) : ''), sum = (l) => l.reduce((n, x) => n + x, 0), mean = (l) => (l.length ? sum(l) / l.length : null), num = (n, d = 1) => n.toLocaleString('en-US', { maximumFractionDigits: d });
export const READY = 1140, ASK = ['What went well?', 'What got in the way?', 'What will you do differently?'], MOST = 'What matters most next week?', MOOD = ['Rough', 'Low', 'Okay', 'Good', 'Great'];
export const long = (m) => (m < 60 ? `${Math.round(m)} min` : `${Math.floor(Math.round(m) / 60)} h${Math.round(m) % 60 ? ` ${Math.round(m) % 60} min` : ''}`);
const isOff = (state, id) => !!state.own?.off?.includes(id);

/* ---- which week and which month: from 7 PM on their last evening the current one is ready, until then the one before ---- */
export const lastDay = (ym) => { const { y, m } = D.parts(ym + '-01'); return D.ymd(y, m, D.daysInMonth(y, m)); };
export const weekOf = (day, ws = 1) => ({ from: D.startOfWeek(day, ws), to: D.addDays(D.startOfWeek(day, ws), 6) }), monthOf = (ym) => ({ from: ym + '-01', to: lastDay(ym) });
export function ready(today, min, ws = 1) { const w = weekOf(today, ws), ym = today.slice(0, 7), done = (to) => today === to && min >= READY; return { week: done(w.to) ? w.from : D.addDays(w.from, -7), month: done(lastDay(ym)) ? ym : M.prev(ym) }; }

/* ---- what was finished and what was not ---- */
export function tasks(state, from, to, today) {
  const over = to < today, inside = (d) => !!d && d >= from && d <= to, done = [], missed = [], late = [], again = new Map(), rows = [];
  for (const it of state.items) {
    if (it.due && inside(it.due) && !it.done && it.due < today) late.push(it);
    if (it.repeat) { if ((it.repeat.until && it.repeat.until < from && !Object.keys(it.doneOn || {}).some(inside)) || (it.date && it.date > to)) continue; let n = 0, of = 0; for (let d = from; d <= to; d = D.addDays(d, 1)) { const on = !!it.doneOn?.[d]; if (on) { n++; of++; rows.push({ item: it, day: d }); } else if (!it.cal && d < today && D.occursOn(it, d)) of++; } if (n || of) again.set(it.id, { item: it, n, of }); }
    else if (it.done) { if (inside(it.doneAt || it.date)) { done.push({ item: it, n: 1, of: 1, day: it.doneAt || it.date }); rows.push({ item: it, day: it.doneAt || it.date }); } }
    else if (!it.cal && inside(it.end || it.date) && ((it.end || it.date) < today || over)) missed.push({ item: it, n: 0, of: 1, day: it.date });
  }
  for (const x of again.values()) { if (x.n) done.push(x); if (x.of > x.n) missed.push(x); } return { done, missed, late, rows, finished: sum(done.map((x) => x.n)), open: sum(missed.map((x) => x.of - x.n)) };
}

/* ---- everything about some days in a row. today: the day it is, or was: what is still to come is never missed ---- */
export function numbers(state, from, to, today) {
  const last = to < today ? to : today, days = [], own = state.own || {}, ws = state.profile?.weekStart ?? 1, lived = state.days || {}, t = tasks(state, from, to, today); for (let d = from; d <= last; d = D.addDays(d, 1)) days.push(d);
  const o = { from, to, last, days: days.length, done: t.finished, missed: t.open, late: t.late.length, tasks: t };
  const habits = isOff(state, 'habits') ? [] : (state.habits || []).map((h) => { let kept = 0, due = 0; if (h.week) { const whole = D.diffDays(from, to) === 6; if (whole) ({ kept, due } = H.weekOf(h, from, today, lived)); else { const could = days.filter((d) => d >= h.created && !H.offOn(lived, d)).length; kept = days.filter((d) => h.log[d]).length; due = Math.max(kept, Math.round((h.week * could) / 7)); } } else for (const d of days) if (h.log[d]) { kept++; due++; } else if ((d < today || to < today) && H.due(h, d, lived, ws)) due++; return { habit: h, kept, due }; }).filter((x) => x.kept || x.due);
  o.habits = habits; o.kept = sum(habits.map((x) => x.kept)); o.due = sum(habits.map((x) => x.due));
  const ml = isOff(state, 'habits') ? [] : days.map((d) => sum((state.water?.[d] || []).map((x) => x.ml))).filter(Boolean); o.water = mean(ml); o.waterDays = ml.length;
  const focus = isOff(state, 'focus') ? [] : (state.focus?.sessions || []).filter((x) => x.date >= from && x.date <= last); o.focus = sum(focus.map((x) => x.minutes)); o.focusOn = focus;
  o.workouts = o.planned = 0; const w = state.workout; o.trained = []; if (w && !isOff(state, 'workout')) for (const d of days) { const x = W.sessionOn(w, d), p = W.planOn(w, d), did = !!x && x.sets.length > 0 && (x.done || d < today); if (did) { o.workouts++; o.trained.push(d); } if (did || (p && p !== 'rest' && (d < today || to < today))) o.planned++; }
  o.mealDays = o.onTarget = 0; const kcal = []; if (!isOff(state, 'diet')) for (const d of days) { if (!state.diet?.[d]) continue; const v = F.read(state.diet, own, d, today); if (v.state === 'empty' || (d === today && F.SLOTS.some((s) => !v.m[s.id]?.eaten))) continue; if (F.target(own)) o.mealDays++; if (v.state === 'on') o.onTarget++; if (!v.unknown.length && v.state !== 'incomplete') kcal.push(v.eaten.kcal); } o.kcal = mean(kcal);
  const pick = (f) => days.map(f).filter((x) => x != null), sleep = pick((d) => sleptBefore(lived, d)), mood = isOff(state, 'journal') ? [] : pick((d) => state.journal?.[d]?.mood ?? null), energy = pick((d) => lived[d]?.energy ?? null), kg = pick((d) => state.body?.[d]?.kg ?? null);
  o.sleep = mean(sleep); o.sleepDays = sleep.length; o.mood = mean(mood); o.moodDays = mood.length; o.energy = mean(energy); o.energyDays = energy.length; o.kg = mean(kg); o.kgDays = kg.length;
  o.saved = M.savedIn(state, from, last); const cash = isOff(state, 'money') ? [] : (state.money || []).filter((x) => x.date >= from && x.date <= last); o.cash = cash.length; o.spent = sum(cash.filter((x) => !x.in).map((x) => x.amount)); o.income = sum(cash.filter((x) => x.in).map((x) => x.amount));
  o.any = !!(o.done || o.missed || o.kept || o.focus || o.workouts || o.mealDays || o.moodDays || o.saved || o.cash || o.waterDays || o.sleepDays); return o;
}
/* the days before, as many of them as have passed now, as half a week against a whole one says nothing */
export function before(state, from, to, today, month) {
  const a = month ? monthOf(M.prev(from.slice(0, 7))) : { from: D.addDays(from, -7), to: D.addDays(from, -1) }; if (to < today || (to === today && !month)) return numbers(state, a.from, a.to, to < today ? D.addDays(a.to, 1) : a.to);
  if (!month) return numbers(state, a.from, a.to, D.addDays(today, -7)); const same = D.addDays(a.from, D.diffDays(from, today)), last = same > a.to || today === to ? a.to : same; return numbers(state, a.from, a.to, last);
}

/* ---- the lines of the table: { id, name, now, was, better }. kind: private ones are left out while the lock is on. words(o): how the PC writes water and weight ---- */
export const UP = { done: 'more finished', missed: 'less left undone', habits: 'habits', workouts: 'workouts', meals: 'days on target', focus: 'focus', water: 'water', sleep: 'sleep', energy: 'energy', mood: 'mood', saved: 'savings' };
export function lines(a, b, { water = (n) => `${num(n, 0)} ml`, weight = (n) => `${num(n)} kg`, closed = false } = {}) {
  const out = [], share = (x, y) => (y ? x / y : 0), add = (id, name, has, say, value, step = 0, more = true) => { const x = has(a), y = has(b); if (!x && !y) return; const d = x && y ? value(a) - value(b) : 0; out.push({ id, name, now: x ? say(a) : '\u2013', was: y ? say(b) : '\u2013', better: !x || !y || Math.abs(d) <= step || more === null ? 0 : d > 0 === more ? 1 : -1 }); };
  add('done', 'Finished', (o) => o.done || o.missed, (o) => String(o.done), (o) => o.done); add('missed', 'Left undone', (o) => o.done || o.missed, (o) => String(o.missed), (o) => o.missed, 0, false);
  add('habits', 'Habits kept', (o) => o.due, (o) => `${o.kept} of ${o.due}`, (o) => share(o.kept, o.due), 0.02); add('workouts', 'Workouts', (o) => o.planned || o.workouts, (o) => `${o.workouts} of ${o.planned}`, (o) => o.workouts);
  add('meals', 'Days on target', (o) => o.mealDays, (o) => `${o.onTarget} of ${o.mealDays}`, (o) => o.onTarget); add('focus', 'Focus', (o) => o.focus, (o) => long(o.focus), (o) => o.focus, 9); add('water', 'Water a day', (o) => o.waterDays, (o) => water(o.water), (o) => o.water, 99);
  add('sleep', 'Sleep a night', (o) => o.sleepDays, (o) => long(o.sleep), (o) => o.sleep, 14); add('energy', 'Energy', (o) => o.energyDays, (o) => `${num(o.energy)} of 5`, (o) => o.energy, 0.29); add('kg', 'Weight', (o) => o.kgDays, (o) => weight(o.kg), (o) => o.kg, 0, null);
  if (!closed) { add('mood', 'Mood', (o) => o.moodDays, (o) => `${num(o.mood)} of 5`, (o) => o.mood, 0.29); add('saved', 'Saved', (o) => o.saved, (o) => M.rupees(o.saved), (o) => o.saved); add('spent', 'Spent', (o) => o.spent, (o) => M.rupees(o.spent), (o) => o.spent, 0, null); add('income', 'Came in', (o) => o.income, (o) => M.rupees(o.income), (o) => o.income, 0, null); } return out;
}

/* ---- time by life area: the length of what was done, the focus time on it when that was longer, and the workouts. want: the split the person asked for, in percent ---- */
export function areaTime(state, from, to, today, n = numbers(state, from, to, today)) {
  const list = areas(state.own), known = new Set(list.map((a) => a.id)), key = (day, title) => day + '\n' + String(title || '').trim().toLowerCase(), rows = new Map(), of = new Map(), minutes = new Map(), put = (area, m) => { const id = known.has(area) ? area : ''; minutes.set(id, (minutes.get(id) || 0) + m); };
  for (const it of state.items) if (known.has(it.area)) of.set(String(it.title).trim().toLowerCase(), it.area);
  const add = (day, title, area, m, how) => { const k = key(day, title), x = rows.get(k) || { area: '', plan: 0, focus: 0, gym: 0 }; if (known.has(area)) x.area = area; x[how] += m; rows.set(k, x); };
  for (const { item, day } of n.tasks.rows) if (item.dur) add(day, item.title, item.area, item.dur, 'plan');
  for (const it of state.items) if (it.cal && it.dur && !it.done && !it.repeat && it.date >= from && it.date <= n.last && it.date < today) add(it.date, it.title, it.area, it.dur, 'plan');
  for (const x of n.focusOn) add(x.date, x.label, of.get(String(x.label || '').trim().toLowerCase()), x.minutes, 'focus');
  for (const d of n.trained) { const x = W.sessionOn(state.workout, d), at = x.sets.map((s) => s.at).filter(Boolean), m = at.length > 1 ? Math.min(240, Math.round((Math.max(...at) - Math.min(...at)) / 6e4)) : 0, gym = tasksOn(state.items.filter((i) => i.repeat || i.date === d), d).find((o) => !o.item.cal && isGym(o.item.title, x.name)); if (m) add(d, gym ? gym.item.title : 'workout', gym?.item.area || 'fitness', m, 'gym'); }
  for (const x of rows.values()) put(x.area, Math.max(x.plan, x.focus, x.gym)); const total = sum([...minutes.values()]), split = state.own?.split || {}, wanted = list.some((a) => split[a.id] != null);
  const out = list.map((a) => ({ ...a, minutes: minutes.get(a.id) || 0, want: split[a.id] ?? null })); if (minutes.get('')) out.push({ id: '', name: 'Without an area', minutes: minutes.get(''), want: null }); const named = total - (minutes.get('') || 0);
  /* the wanted split is about the time that has an area */
  return { rows: out.map((x) => ({ ...x, share: x.id && named ? x.minutes / named : null })), total, named, wanted, asked: sum(list.map((a) => split[a.id] || 0)) };
}
export function cleanSplit(d) { const o = {}; for (const [k, v] of Object.entries(obj(d))) if (k && k.length <= 80 && Number.isFinite(v) && v >= 0 && v <= 100) o[k] = Math.round(v); return Object.keys(o).length ? o : null; }

/* ---- the facts of one day, beside its entry in the journal ---- */
export function facts(state, day, today) {
  const n = numbers(state, day, day, today), on = tasksOn(state.items, day).filter((o) => !o.item.cal), out = [], add = (id, words) => out.push({ id, words }), own = state.own || {}; if (on.length || n.done) add('today', `${n.done} of ${Math.max(n.done, on.length)} done`);
  if (n.workouts) { const x = W.sessionOn(state.workout, day); add('workout', `${x.name}, ${x.sets.length} ${x.sets.length === 1 ? 'set' : 'sets'}`); } if (!isOff(state, 'diet') && state.diet?.[day]) { const v = F.read(state.diet, own, day, today); if (v.eaten.kcal || v.eaten.protein) add('diet', `${v.unknown.length ? 'at least ' : ''}${num(v.eaten.kcal, 0)} kcal, ${num(v.eaten.protein, 0)} g protein`); }
  if (n.focus) add('focus', `${long(n.focus)} of focus`); const hs = isOff(state, 'habits') ? [] : (state.habits || []).filter((h) => h.log[day] || H.due(h, day, state.days || {}, state.profile?.weekStart ?? 1)); if (n.kept || (hs.length && day < today)) add('habits', `${n.kept} of ${hs.length} ${hs.length === 1 ? 'habit' : 'habits'}`); if (n.sleepDays) add('moon', `${long(n.sleep)} of sleep`); if (n.spent) add('money', `${M.rupees(n.spent)} spent`); return out;
}

/* ---- patterns: two kinds of days side by side. Seven days of each at least; and a difference only counts when it is larger than what chance alone would often bring ---- */
const NEED = 7, BACK = 120;
export function patterns(state, today, { closed = false } = {}) {
  const days = [], ws = state.profile?.weekStart ?? 1, lived = state.days || {}, on = (id) => !isOff(state, id); for (let d = D.addDays(today, -BACK); d < today; d = D.addDays(d, 1)) days.push(d);
  const trained = new Set(on('workout') && state.workout ? days.filter((d) => W.sessionOn(state.workout, d)?.sets.length) : []), focus = new Map(); if (on('focus')) for (const x of state.focus?.sessions || []) if (x.date >= days[0]) focus.set(x.date, (focus.get(x.date) || 0) + x.minutes);
  const mood = (d) => (closed || !on('journal') ? null : state.journal?.[d]?.mood ?? null), energy = (d) => lived[d]?.energy ?? null, slept = (d) => { const n = sleptBefore(lived, d); return n == null ? null : n >= 420; }, first = [...focus.keys()].sort()[0], began = [...trained].sort()[0];
  const kept = (d) => { const l = (on('habits') ? state.habits || [] : []).filter((h) => H.due(h, d, lived, ws) && !h.week); return l.length ? l.every((h) => h.log[d]) : null; }, gym = (d) => (began && d >= began ? trained.has(d) : null), work = (d) => (first && d >= first ? focus.get(d) || 0 : null), target = (d) => { if (!on('diet') || !state.diet?.[d] || !F.target(state.own)) return null; const v = F.read(state.diet, state.own || {}, d, today); return v.state === 'empty' ? null : v.state === 'on' ? 1 : 0; };
  const spent = new Map(); let paid = null; if (!closed && on('money')) for (const x of state.money || []) if (!x.in && x.date >= days[0]) { spent.set(x.date, (spent.get(x.date) || 0) + x.amount); if (!paid || x.date < paid) paid = x.date; } const cost = (d) => (paid && d >= paid ? spent.get(d) || 0 : null);
  const five = (n) => `${num(n)} of 5`, percent = (n) => `${Math.round(n * 100)}%`, out = [], look = (id, title, split, value, [yes, no], say, room, what, scale) => {
    const a = [], b = []; let sides = 0; for (const d of days) { const s = split(d); if (s == null) continue; sides++; const v = value(d); if (v != null) (s ? a : b).push(v); } if (!sides) return; const x = mean(a), y = mean(b), spread = (l, m) => (l.length > 1 ? sum(l.map((v) => (v - m) ** 2)) / (l.length - 1) / l.length : 0), little = a.length < NEED || b.length < NEED;
    const d = little ? 0 : x - y, state2 = little ? 'little' : Math.abs(d) >= room(x, y) && Math.abs(d) > 1.7 * Math.sqrt(spread(a, x) + spread(b, y)) ? 'apart' : 'same';
    out.push({ id, title, what, state: state2, sides: [{ name: yes, days: a.length, value: x, say: x == null ? '' : say(x) }, { name: no, days: b.length, value: y, say: y == null ? '' : say(y) }], scale: scale || Math.max(x || 0, y || 0) || 1, need: NEED });
  };
  const some = () => 0.4, tenth = (least) => (x, y) => Math.max(least, 0.15 * Math.max(x, y)); if (!closed && on('journal')) { look('mood-gym', 'Mood and workouts', gym, mood, ['With a workout', 'Without'], five, some, 'mood', 5); look('mood-sleep', 'Mood and sleep', slept, mood, ['After 7 hours or more', 'After less'], five, some, 'mood', 5); look('mood-habits', 'Mood and habits', kept, mood, ['All habits kept', 'Not all'], five, some, 'mood', 5); }
  look('energy-sleep', 'Energy and sleep', slept, energy, ['After 7 hours or more', 'After less'], five, some, 'energy', 5); look('focus-gym', 'Focus and workouts', gym, work, ['With a workout', 'Without'], long, tenth(10), 'focus time'); look('meals-gym', 'Meals and workouts', gym, target, ['With a workout', 'Without'], percent, () => 0.2, 'meals on target', 1);
  look('spent-weekend', 'Spending and weekends', (d) => (cost(d) == null ? null : [0, 6].includes(D.dow(d))), cost, ['Saturday and Sunday', 'Other days'], (n) => M.rupees(Math.round(n)), tenth(50), 'spending'); return out;
}
/* one sentence about it. It says what went together, never why */
export function patternSay(p) {
  const [a, b] = p.sides; if (p.state === 'little') { const x = a.days < p.need ? a : b; return `Not enough days yet: ${x.days} of ${p.need} for \u201c${x.name.toLowerCase()}\u201d.`; }
  if (p.state === 'same') return `About the same: ${a.say} and ${b.say}.`; const more = a.value > b.value; return `Your ${p.what} ${p.what === 'meals on target' ? 'were' : 'was'} ${more ? 'higher' : 'lower'} on days ${p.id === 'spent-weekend' ? 'of the weekend' : a.name[0].toLowerCase() + a.name.slice(1)}: ${a.say} against ${b.say}.`.replace('on days all habits kept', 'on days with all habits kept');
}

/* ---- the monthly goal check-in: what stands, and what was said ---- */
/* how far a goal is, in the same words as on the Goals screen */
export function goalFar(state, g, today) {
  const year = Math.max(2027, +today.slice(0, 4)), did = H.forGoal(g, state.habits, year), n = did?.n;
  if (g.target) return `${num(n ?? g.target.have, 2)} of ${num(g.target.n, 2)}${g.target.unit ? ' ' + g.target.unit : ''}`; if (did) return did.adds ? `${num(n, 2)} ${did.h.amount.unit || 'in all'} in ${year}` : `${n} ${n === 1 ? 'time' : 'times'} in ${year}`; return g.steps.length ? `${g.steps.filter((s) => s.done).length} of ${g.steps.length} ${g.steps.length === 1 ? 'step' : 'steps'}` : '';
}
export const goalsAsked = (state, ym) => { const said = state.reviews?.[ym]?.goals || {}, open = state.goals.filter((g) => !g.done); return [...open.map((g) => ({ id: g.id, name: g.title, goal: g, did: said[g.id]?.did || null })), ...Object.entries(said).filter(([id, x]) => x.did === 'drop' && !open.some((g) => g.id === id)).map(([id, x]) => ({ id, name: x.name, goal: null, did: 'drop' }))]; };
export function cleanReviews(d) {
  const out = {}; for (const [k, v] of Object.entries(obj(d))) { const o = {}, x = obj(v); if (D.isDateStr(k)) { if (Array.isArray(x.a)) { const a = [0, 1, 2].map((i) => text(x.a[i], 5000)); if (a.some((s) => s.trim())) o.a = a; } if (text(x.most, 1000).trim()) o.most = text(x.most, 1000); } else if (/^\d{4}-(0[1-9]|1[0-2])$/.test(k)) { const g = {}; for (const [id, y] of Object.entries(obj(x.goals))) if (['keep', 'change', 'drop'].includes(y?.did)) g[id] = { did: y.did, name: text(y.name, 300) }; if (Object.keys(g).length) o.goals = g; } else continue; if (x.seen) o.seen = 1; if (Object.keys(o).length) out[k] = o; } return out;
}

/* ---- "Copy for AI": plain words to paste into an AI app. The journal and money only come along when they were ticked ---- */
const list = (l, f, most = 40) => (l.length ? [...l.slice(0, most).map((x) => `- ${f(x)}`), ...(l.length > most ? [`- and ${l.length - most} more`] : [])] : ['- nothing']), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function forAI(state, what, { from, to, today, id, journal = false, money = false, water, weight }) {
  const out = [], put = (...l) => out.push(...l), own = state.own || {}, short = (d) => D.label(d, null, { plain: true });
  if (what === 'goal') {
    const g = state.goals.find((x) => x.id === id); if (!g) return ''; const h = g.habitId && state.habits.find((x) => x.id === g.habitId); put('This is one of my goals. Tell me what stands out, what the next two or three steps could be, and ask me what you need to know.', '', `Goal: ${g.title}`); if (g.why) put(`Why: ${g.why}`); if (g.month) put(`By: ${D.MONTH_NAMES[g.month - 1]}`);
    if (g.target) put(`So far: ${goalFar(state, g, today)}`); if (h) { let n = 0; for (let i = 0; i < 28; i++) if (h.log[D.addDays(today, -i)]) n++; put(`Habit that counts for it: ${h.name}, ${many(n, 'day')} of the last 28`); } if (g.steps.length) put('', 'Steps:', ...g.steps.map((s) => `- [${s.done ? 'x' : ' '}] ${s.text}`)); return out.join('\n');
  }
  const month = what === 'month', n = numbers(state, from, to, today), b = before(state, from, to, today, month), t = n.tasks, name = month ? `${D.MONTH_NAMES[+from.slice(5, 7) - 1]} ${from.slice(0, 4)}` : `the week from ${short(from)} to ${short(to)}`, area = (it) => areas(own).find((a) => a.id === it.area)?.name;
  put(`This is ${name} from my planner. Tell me what stands out, what went well, and suggest up to three changes for the next ${month ? 'month' : 'week'}.${n.last < to ? ` It is not over yet: it stops at ${short(n.last)}.` : ''}`, '', `In numbers (before that: the ${month ? 'month' : 'week'} before)`);
  const private2 = new Set([...(journal ? [] : ['mood']), ...(money ? [] : ['saved', 'spent', 'income'])]); put(...list(lines(n, b, { water, weight }).filter((x) => !private2.has(x.id)), (x) => `${x.name}: ${x.now} (before that: ${x.was})`));
  const of = (x) => `${x.item.title}${area(x.item) ? ` [${area(x.item)}]` : ''}`; put('', 'Finished', ...list(t.done, (x) => of(x) + (x.item.repeat ? `, ${x.n} of ${x.of}` : ''))); put('', 'Not done', ...list(t.missed, (x) => of(x) + (x.item.repeat ? `, ${x.of - x.n} of ${x.of} times` : ''))); if (n.habits.length) put('', 'Habits', ...list(n.habits, (x) => `${x.habit.name}: ${x.kept} of ${x.due}`));
  const a = areaTime(state, from, to, today, n); if (a.named) put('', 'Time by life area', ...a.rows.filter((x) => x.minutes || x.want).map((x) => `- ${x.name}: ${long(x.minutes)}${x.share != null ? `, ${Math.round(x.share * 100)}%` : ''}${x.want != null ? ` (I want ${x.want}%)` : ''}`)); const open = state.goals.filter((g) => !g.done); if (open.length) put('', 'My goals', ...list(open, (g) => g.title, 20));
  if (journal) { const r = state.reviews?.[from]; if (r?.a) put('', 'What I wrote about the week', ...ASK.map((q, i) => (r.a[i]?.trim() ? `- ${q} ${r.a[i].trim()}` : null)).filter(Boolean)); const l = Object.keys(state.journal).filter((d) => d >= from && d <= to && (state.journal[d].text.trim() || state.journal[d].mood)).sort(); if (l.length) put('', 'My journal', ...l.map((d) => `- ${short(d)}${state.journal[d].mood ? ` (${MOOD[state.journal[d].mood - 1]})` : ''}: ${state.journal[d].text.trim().replace(/\s*\n\s*/g, ' / ')}`)); }
  if (money) { const m = new Map(); for (const x of state.money || []) if (!x.in && x.date >= from && x.date <= n.last) m.set(M.catName(own, x.cat), (m.get(M.catName(own, x.cat)) || 0) + x.amount); if (m.size) put('', 'Spending', ...[...m].sort((x, y) => y[1] - x[1]).map(([c, k]) => `- ${c}: ${M.rupees(k)}`)); } return out.join('\n');
}
