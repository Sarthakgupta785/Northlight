/* The diet plan: the meals to choose from, the day's total, and what to change when it is off target or a food rule is broken. Written once, for every part.
   The meals and the target that are built in are in meals.js, the food rules in food-rules.js. Each may be empty. A day keeps only what was chosen: day -> { meals: { breakfast: { id, name, kcal, protein, eaten } ... }, more: [ ... ] }.
   What was eaten keeps its numbers, so changing a meal later never changes a day that is over. No screens, no saving, no internet. */
import D from './dates.js';
import { AIM, TARGET, NOTE, MEALS, FILL } from './meals.js';
import { has, broken, weekly, EITHER } from './food-rules.js';

export { TARGET, NOTE, MEALS, FILL, has, EITHER };
export const SLOTS = [{ id: 'breakfast', name: 'Breakfast', at: 480 }, { id: 'lunch', name: 'Lunch', at: 810 }, { id: 'evening', name: 'Evening', at: 1095 }, { id: 'dinner', name: 'Dinner', at: 1245 }].map((s) => ({ ...s, aim: AIM[s.id] || '' }));
export const ROOM = { kcal: 25, protein: 3 };   /* this much beside the target still counts, as the values are estimates */

export const meals = (own) => own?.meals || MEALS, optionsOf = (own, slot) => meals(own).filter((m) => m.meal === slot), option = (own, id) => meals(own).find((m) => m.id === id) || null;
/* the whole plan as it counts now, for the phone: nothing of it stands on the phone's page */
export const note = (own) => own?.note ?? NOTE, forPhone = (own) => ({ meals: meals(own), fill: fill(own), target: target(own), note: note(own) });
export const target = (own) => own?.target || TARGET, fill = (own) => own?.fill || FILL, slots = (own) => SLOTS.map((s) => ({ ...s, at: own?.times?.[s.id] ?? s.at }));

/* meant for around the gym: on a day without a workout another one fits better */
export const afterGym = (x) => /\b(?:(?:after|before) (?:the )?(?:workout|gym|training)|(?:post|pre)[- ]?(?:workout|gym))\b/i.test(`${x.name}, ${x.what || ''}`);
const known = (x) => x.kcal != null && x.protein != null, sum = (all) => all.reduce((a, x) => ({ kcal: a.kcal + (x.kcal || 0), protein: a.protein + (x.protein || 0) }), { kcal: 0, protein: 0 }), tidy = (n) => Math.round(n * 10) / 10;
/* what is only planned follows the list of meals; what is eaten stays as it was */
function filled(x, own) { const o = x.id ? option(own, x.id) : null, y = o && !x.eaten ? { ...x, name: o.name, kcal: o.kcal, protein: o.protein } : { ...x }; y.what = o && o.name === y.name ? o.what : ''; y.has = has(y.name, y.what); y.listed = !!o; return y; }

/* how far beside the target: 0 when it is on it, else the distance to the nearest end of it. There may be no target, or one for calories or protein alone */
const beside = (n, goal, room) => (!goal ? 0 : n < goal[0] - room ? n - goal[0] : n > goal[1] + room ? n - goal[1] : 0);
export const off = (total, goal) => ({ kcal: tidy(beside(total.kcal, goal?.kcal, ROOM.kcal)), protein: tidy(beside(total.protein, goal?.protein, ROOM.protein)) });
export const onTarget = (total, goal = TARGET) => { const o = off(total, goal); return !!goal && !o.kcal && !o.protein; };

export const weekOf = (day) => D.addDays(day, -((D.dow(day) + 6) % 7));   /* Monday, whatever the week starts with elsewhere */
/* how often what a rule counts over a week is eaten, or still planned, on the other days of that week */
export function oftenIn(diet, own, day, today) { let n = 0; for (let i = 0, d = weekOf(day); i < 7; i++, d = D.addDays(d, 1)) { if (d === day || !diet[d]) continue; for (const x of [...Object.values(diet[d].meals), ...diet[d].more]) if ((x.eaten || d >= today) && weekly(filled(x, own).has)) n++; } return n; }

/* everything a screen shows about one day. rested: the workout of that day does not happen (shared/day.js) */
export function read(diet, own, day, today, rested = false) {
  const rec = diet[day] || { meals: {}, more: [] }, past = day < today, goal = target(own), m = {}; for (const s of SLOTS) m[s.id] = rec.meals[s.id] ? filled(rec.meals[s.id], own) : null;
  const more = rec.more.map((x) => filled(x, own)), all = [...Object.values(m).filter(Boolean), ...more], counts = all.filter((x) => x.eaten || !past), total = sum(counts), eaten = sum(all.filter((x) => x.eaten)); for (const t of [total, eaten]) { t.kcal = tidy(t.kcal); t.protein = tidy(t.protein); }
  const unknown = counts.filter((x) => !known(x)), open = SLOTS.map((s) => s.id).filter((s) => !m[s] || (past && !m[s].eaten)), o = off(total, goal), none = !counts.length;
  /* on a day that is over a meal that was never ticked is missing, so the day is not complete either */
  const state = none ? 'empty' : unknown.length || (past && open.length) ? 'incomplete' : open.length ? 'part' : !goal ? 'all' : !o.kcal && !o.protein ? 'on' : 'off';   /* all: nothing is missing, and there is no target to compare with */
  const often = oftenIn(diet, own, day, today), rules = past ? [] : broken(m, more, often);
  return { day, past, rested: rested && !past, m, more, total, eaten, goal, unknown, open, off: o, state, often, rules, slots: slots(own).map((s) => ({ ...s, x: m[s.id] })) };
}

/* the same day with another choice in one place */
const swapped = (v, slot, o) => { const m = { ...v.m, [slot]: { id: o.id, name: o.name, what: o.what, kcal: o.kcal, protein: o.protein, has: has(o.name, o.what), eaten: false } }, all = [...Object.values(m).filter(Boolean), ...v.more], total = sum(all), whole = SLOTS.every((s) => m[s.id]) && all.every(known); return { rules: broken(m, v.more, v.often), total, on: whole && onTarget(total, v.goal), whole }; };
/* what choosing this would mean: the rules it breaks that are not broken without it, and whether the day is then on target */
export function would(v, slot, o) { const s = swapped(v, slot, o), before = new Set(broken({ ...v.m, [slot]: null }, v.more, v.often).map((r) => r.rule + r.slots)); return { breaks: s.rules.filter((r) => !before.has(r.rule + r.slots)).map((r) => r.rule), on: s.on && !s.rules.length, total: s.total }; }
/* the best other choice for a place: one that breaks no rule, then the nearest to the target, then a top pick */
export function better(v, own, slot) {
  const now = v.m[slot]?.id, far = (t) => { const o = off(t, v.goal); return Math.abs(o.kcal) + Math.abs(o.protein) * 8; }, rows = optionsOf(own, slot).filter((o) => o.id !== now && !(v.rested && slot === 'evening' && afterGym(o))).map((o) => ({ o, ...swapped(v, slot, o) })).filter((x) => !x.rules.some((r) => r.slots.includes(slot)));
  return rows.sort((a, b) => a.rules.length - b.rules.length || (a.whole && b.whole ? far(a.total) - far(b.total) : 0) || b.o.top - a.o.top || b.o.protein - a.o.protein)[0]?.o || null;
}

/* what to say about a day, the most important first, each with what can be pressed: { put: option, slot } | { bread: one of EITHER, slot } | { add: food } */
export function advice(v, own) {
  if (v.past) return []; const out = [], swap = (slot) => { const o = !v.m[slot]?.eaten && better(v, own, slot); return o ? [{ slot, put: o }] : []; };
  for (const s of SLOTS) { const x = v.m[s.id]; if (x?.has.choose && !x.bread && !x.eaten) out.push({ id: 'bread', slot: s.id, name: x.name, do: EITHER.map((bread) => ({ slot: s.id, bread })) }); }
  if (v.rested && v.m.evening && !v.m.evening.eaten && afterGym(v.m.evening) && swap('evening').length) out.push({ id: 'rested', slot: 'evening', do: swap('evening') });
  for (const r of v.rules) { const free = r.slots.filter((s) => !v.m[s].eaten); if (!free.length) { continue; } out.push({ id: r.rule, slots: r.slots, do: (r.rule === 'light' ? free : free.slice(0, 1)).flatMap(swap) }); }
  const whole = !v.open.length && !v.unknown.length; if (!whole) return out;
  if (v.off.kcal < 0) out.push({ id: 'low', by: -v.off.kcal, do: fill(own).filter(known).map((f) => ({ add: f })) });
  /* one other meal that would put the day on target */
  if (v.state === 'off' && !v.rules.length) { const ways = SLOTS.filter((s) => !v.m[s.id].eaten).flatMap((s) => optionsOf(own, s.id).filter((o) => o.id !== v.m[s.id].id).map((o) => ({ slot: s.id, put: o, ...swapped(v, s.id, o) }))).filter((x) => x.on && !x.rules.length).sort((a, b) => b.put.top - a.put.top); const seen = new Set(), two = ways.filter((x) => !seen.has(x.slot) && seen.add(x.slot)).slice(0, 2); if (two.length) out.push({ id: 'swap', do: two.map(({ slot, put }) => ({ slot, put })) }); }
  return out;
}

/* ---- the only ways a day changes. diet: the days, inside a change ---- */
const at = (diet, day) => (diet[day] ||= { meals: {}, more: [] }), clear = (diet, day) => { const x = diet[day]; if (x && !Object.keys(x.meals).length && !x.more.length) delete diet[day]; };
const entry = (o) => ({ id: o.id, name: o.name, kcal: o.kcal, protein: o.protein });
/* another choice keeps the tick: what was eaten was this, not that */
export function choose(diet, day, slot, o) { const d = at(diet, day), was = d.meals[slot]; d.meals[slot] = { ...entry(o), eaten: !!was?.eaten }; }
export function leave(diet, day, slot) { if (diet[day]) { delete diet[day].meals[slot]; clear(diet, day); } }
export function eat(diet, own, day, slot, on) { const x = diet[day]?.meals[slot]; if (!x) return; if (on) Object.assign(x, (({ name, kcal, protein }) => ({ name, kcal, protein }))(filled(x, own))); x.eaten = on; }
export const bread = (diet, day, slot, b) => { const x = diet[day]?.meals[slot]; if (x) x.bread = b; };
/* food that is not on the plan. Without its numbers it is kept too, and the day shows as incomplete */
export function other(diet, day, slot, food, id) { const x = { name: food.name, kcal: food.kcal ?? null, protein: food.protein ?? null, eaten: food.eaten ?? true }, d = at(diet, day); if (slot) d.meals[slot] = x; else d.more.push({ ...x, key: id }); }
export function dropMore(diet, day, key) { if (diet[day]) { diet[day].more = diet[day].more.filter((x) => x.key !== key); clear(diet, day); } }
export function topPicks(diet, own, day) { for (const s of SLOTS) if (!diet[day]?.meals[s.id]) { const o = optionsOf(own, s.id).find((x) => x.top); if (o) choose(diet, day, s.id, o); } }

/* the days of a week that were on target, of those with anything eaten. Today counts once all four meals are eaten */
export function week(diet, own, start, today) { let days = 0, on = 0; if (target(own)) for (let i = 0, d = start; i < 7; i++, d = D.addDays(d, 1)) { if (!diet[d] || d > today) continue; const v = read(diet, own, d, today); if (v.state === 'empty' || (d === today && SLOTS.some((s) => !v.m[s.id]?.eaten))) continue; days++; if (v.state === 'on') on++; } return { days, on }; }

/* ---- repairs a day, and the person's own meals, when they are loaded ---- */
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), amount = (n, max) => (Number.isFinite(n) && n >= 0 && n <= max ? tidy(n) : null), name = (s) => (typeof s === 'string' ? s.trim().slice(0, 120) : '');
const food = (x) => ({ kcal: amount(x.kcal, 9999), protein: amount(x.protein, 999) });
export function cleanDay(d) {
  d = obj(d); const out = { meals: {}, more: [] }, one = (x) => { x = obj(x); if (!name(x.name)) return null; const y = { name: name(x.name), ...food(x), eaten: !!x.eaten }; if (typeof x.id === 'string' && x.id) y.id = x.id.slice(0, 80); if (EITHER.includes(x.bread)) y.bread = x.bread; return y; };
  for (const s of SLOTS) { const y = one(obj(d.meals)[s.id]); if (y) out.meals[s.id] = y; }
  const keys = new Set(); for (const x of Array.isArray(d.more) ? d.more.slice(0, 60) : []) { const y = one(x); if (!y) continue; let k = String(x.key || 'm' + keys.size); while (keys.has(k)) k += '-'; keys.add(k); out.more.push({ ...y, key: k }); }
  return Object.keys(out.meals).length || out.more.length ? out : null;
}
const range = (r, max) => (Array.isArray(r) && amount(r[0], max) != null && amount(r[1], max) != null && r[0] <= r[1] && r[1] > 0 ? [amount(r[0], max), amount(r[1], max)] : null);
export const cleanMeal = (x) => ({ meal: SLOTS.some((s) => s.id === x.meal) ? x.meal : 'lunch', what: typeof x.what === 'string' ? x.what.trim().slice(0, 300) : '', ...food(x), top: !!x.top }), cleanFill = (x) => food(x);
export function cleanTarget(t) { t = obj(t); const kcal = range(t.kcal, 9999), protein = range(t.protein, 999); return kcal && protein ? { kcal, protein } : TARGET || (!kcal && !protein) ? null : kcal ? { kcal } : { protein }; }
export function cleanTimes(t) { t = obj(t); const out = {}; for (const s of SLOTS) if (Number.isInteger(t[s.id]) && t[s.id] >= 0 && t[s.id] < 1440) out[s.id] = t[s.id]; return Object.keys(out).length ? out : null; }
