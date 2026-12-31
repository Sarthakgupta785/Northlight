/* Which reminders there are, when each one comes, and what it says. The PC and the phone both use this, so they never disagree.
   It works ahead, from what is known now: "if nothing more is ticked, this is what comes". Whenever something changes, it is simply worked out again.
   No screens, no saving, no internet. */
import D from './dates.js';
import * as F from './diet.js';
import { nums } from './diet-words.js';
import { workoutOf, tasksOn, leftBefore, isGym } from './day.js';
import { mealTimes } from './rhythm.js';
import { deadline, dueWords } from './tasks.js';
import { duesOn } from './phone.js';
import { FIRST, amount, tally, rupees } from './savings.js';
import { due as habitDue, ofAmount } from './habits.js';

/* ---- what can be set (Settings, Reminders). own.remind: { every, from, to, pc, phone }. pc and phone: the kinds that stay away from there ---- */
export const KINDS = [['morning', 'Morning summary'], ['task', 'Tasks with a time'], ['event', 'Calendar events'], ['workout', 'Workouts'], ['meal', 'Meals'], ['habit', 'Habits'], ['saving', 'Savings'], ['review', 'Weekly review'], ['mine', 'My own reminders']].map(([id, name]) => ({ id, name }));
export const EVERY = [60, 120, 180, 240, 360], USUAL = { every: 180, from: 0, to: 540 };
export const quietOf = (own) => ({ ...USUAL, ...own?.remind });
export const wants = (own, where, kind) => !(own?.remind?.[where] || []).includes(kind);
/* how long before its time a thing reminds. -1: not at all. Without a choice: calendar events a quarter of an hour before, everything else at its time */
export const BEFORE = [0, 5, 10, 15, 30, 60, 120], NEVER = -1;
export const leadOf = (it) => it.remind ?? (it.cal ? 15 : 0);
/* a habit reminds at a time of its own, or at a moment of the day */
export const MOMENTS = [['up', 'after Good morning'], ['breakfast', 'after breakfast'], ['lunch', 'after lunch'], ['evening', 'after the evening meal'], ['dinner', 'after dinner'], ['night', 'before Good night']];

/* repairs, when a planner is loaded */
const whole = (x, a, b) => (Number.isFinite(x) && x >= a && x <= b ? Math.round(x) : null);
export const cleanLead = (x) => (BEFORE.includes(x) || x === NEVER ? x : null);
export const cleanHabit = (x) => (MOMENTS.some(([id]) => id === x?.moment) ? { moment: x.moment } : whole(x?.at, 0, 1439) != null ? { at: whole(x.at, 0, 1439) } : null);
export const cleanMine = (x) => ({ at: whole(x?.at, 0, 1439) ?? 720, days: Array.isArray(x?.days) ? [...new Set(x.days)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort().filter((d, i, l) => l.length < 7) : [] });
/* quiet hours begin between 8 PM and 3 AM, and end between 4 AM and noon */
export function cleanRemind(x) {
  const o = {}; if (!x || typeof x !== 'object') return null; if (EVERY.includes(x.every) && x.every !== USUAL.every) o.every = x.every; const from = whole(x.from, 1200, 1439) ?? whole(x.from, 1, 180), to = whole(x.to, 240, 720); if (from != null) o.from = from; if (to != null && to !== USUAL.to) o.to = to;
  for (const w of ['pc', 'phone']) { const l = Array.isArray(x[w]) ? KINDS.map((k) => k.id).filter((k) => x[w].includes(k)) : []; if (l.length) o[w] = l; } return Object.keys(o).length ? o : null;
}

/* ---- times ---- */
const MIN = 6e4, NIGHT = 9 * 60 * MIN, TURN = 360;
export const moment = (day, min) => { const p = D.parts(day); return new Date(p.y, p.m - 1, p.d, 0, min).getTime(); };
/* the quiet hours that end on the morning of this day. From Good night to Good morning, nine hours at most but never ending before 6 AM. Without Good night, the usual ones.
   said: Good morning ended them, so what was held back is on that screen and needs no message */
export function night(state, day) {
  const q = quietOf(state.own), a = state.days?.[D.addDays(day, -1)], up = state.days?.[day]?.up, usual = q.from >= 720 ? moment(D.addDays(day, -1), q.from) : moment(day, q.from), down = a?.down && (!a.up || a.down >= a.up) ? a.down : null;
  const start = down ? Math.min(down, usual) : usual, end = down ? Math.max(down + NIGHT, moment(day, TURN)) : moment(day, q.to), said = !!up && up <= end; return { start, end: said ? Math.max(up, start) : end, said };
}
export const isQuiet = (state, ms) => { const c = D.fromDate(new Date(ms)); return [c, D.addDays(c, 1)].some((d) => { const n = night(state, d); return ms >= n.start && ms < n.end; }); };

/* ---- the reminders of one day, before quiet hours and joining. LATE: a task still reminds in the fifth minute after its time, and no longer. One that is ticked stays in the list, silent, so that what joined it does not come a second time.
   key: what it is about. at: when. until: how long it still makes sense when it comes late. soft: it may move a few minutes to join another ---- */
const LATE = 6 * MIN, HOUR = 60 * MIN, MEAL = (s) => (s.id === 'evening' ? 'Evening meal' : s.name);
function raw(state, day, where, hide) {
  const own = state.own || {}, off = own.off || [], t = (m) => D.fmtTime(((m % 1440) + 1440) % 1440, state.profile.clock || 12), out = [], q = quietOf(own), rec = state.days?.[day], dawn = night(state, day), has = (k) => wants(own, where, k);
  const add = (x) => { if (has(x.kind)) out.push({ until: x.at + HOUR, open: '', body: '', line: x.title, ...x }); };
  const workout = off.includes('workout') ? null : state.workout ? workoutOf(state.workout, day) : null; let gym = false;
  for (const o of tasksOn(state.items, day)) {
    const it = o.item, tm = D.timeOn(it, day), lead = leadOf(it); if (tm == null || lead === NEVER) continue; const mine = !gym && !!workout && !it.cal && isGym(it.title, workout.name); if (mine) gym = true; const more = mine && workout.name.toLowerCase() !== it.title.trim().toLowerCase() ? ' \u00b7 ' + workout.name : '';
    add({ key: `t:${it.id}@${day}@${tm - lead}`, kind: mine ? 'workout' : it.cal ? 'event' : 'task', at: moment(day, tm - lead), until: moment(day, tm) + LATE, title: it.title, body: t(tm) + more, line: `${t(tm)}  ${it.title}`, open: `task=${it.id}@${day}`, done: o.done || (mine && workout.done), item: it.id });
  }
  for (const x of own.mine || []) if (!x.days?.length || x.days.includes(D.dow(day))) add({ key: `o:${x.id}@${day}`, kind: 'mine', at: moment(day, x.at), title: x.name, body: t(x.at), line: `${t(x.at)}  ${x.name}` });
  const v = F.read(state.diet || {}, own, day, day), slots = mealTimes(v.slots, day, state.days || {});
  if (!off.includes('diet')) for (const s of slots) if (!s.skip || s.x) add({ key: `m:${s.id}@${day}`, kind: 'meal', soft: true, at: moment(day, s.at), title: s.x ? `${MEAL(s)}: ${s.x.name}` : MEAL(s), body: s.x ? nums(s.x) : 'Not chosen yet', line: `${MEAL(s)}: ${s.x ? s.x.name : 'not chosen yet'}`, open: `meal=${s.id}`, done: !!s.x?.eaten });
  if (!off.includes('habits')) for (const x of state.habits || []) {
    if (!x.remind || !habitDue(x, day, state.days, state.profile?.weekStart)) continue; const m = x.remind.moment, slot = slots.find((s) => s.id === m), at = m === 'up' ? (rec?.up ? rec.up + 15 * MIN : dawn.end) : m === 'night' ? Math.min(moment(day, 1320), night({ own, days: {} }, D.addDays(day, 1)).start - HOUR) : moment(day, slot ? slot.at + 45 : x.remind.at);
    add({ key: `h:${x.id}@${day}`, kind: 'habit', soft: !!m, at: Math.floor(at / MIN) * MIN, title: x.name, body: x.part?.[day] ? ofAmount(x, day) + ' so far' : m ? MOMENTS.find(([id]) => id === m)[1].replace(/^./, (c) => c.toUpperCase()) : t(x.remind.at), line: x.name, open: `habit=${x.id}@${day}`, done: !!x.log?.[day] });
  }
  /* the weekly review, once, at 7 PM on the last evening of the week */
  if (!off.includes('review') && D.dow(day) === ((state.profile?.weekStart ?? 1) + 6) % 7) add({ key: `r:${day}`, kind: 'review', soft: true, at: moment(day, 1140), until: moment(day, 1440), title: 'Your weekly review is ready', body: 'What you finished, missed and improved, on your PC', line: 'Your weekly review is ready on your PC' });
  /* savings: again and again, from Good morning on, until it is ticked, Good night is said or the quiet hours begin */
  if (!off.includes('savings') && day >= FIRST && !state.savings?.[day]) {
    const from = Math.floor((rec?.up || dawn.end) / MIN) * MIN, stop = night(state, D.addDays(day, 1)).start, n = hide ? 'Today\u2019s saving' : `${rupees(amount(day))} to save today`;
    for (let at = from + q.every * MIN; at < stop; at += q.every * MIN) { const next = new Date(at + q.every * MIN); add({ key: `s:${day}@${at}`, kind: 'saving', soft: true, at, title: n, body: next.getTime() < stop ? `Comes again around ${t(next.getHours() * 60 + next.getMinutes())}, until you tick it` : 'The last reminder for today', line: n, open: 'savings' }); }
  }
  return out;
}

/* ---- the summary, when nobody said Good morning before the quiet hours were over. absorbed: what is told in it already ---- */
function summary(state, day, end, absorbed, older, hide) {
  const own = state.own || {}, off = own.off || [], t = (m) => D.fmtTime(((m % 1440) + 1440) % 1440, state.profile.clock || 12), told = new Set(absorbed.map((x) => x.item)), lines = [], today = tasksOn(state.items, day).filter((o) => !o.done), min = Math.round((end - moment(day, 0)) / MIN);
  const first = today.find((o) => !told.has(o.item.id) && D.timeOn(o.item, day) != null && D.timeOn(o.item, day) >= min) || (today.every((o) => D.timeOn(o.item, day) == null) ? today[0] : null); if (first) { const tm = D.timeOn(first.item, day); lines.push(`First: ${first.item.title}${tm == null ? '' : ', ' + t(tm)}`); }
  const dues = duesOn(state.items, day); for (const it of dues.slice(0, 2)) lines.push(`${it.title}: ${dueWords(deadline(it, day), day, state.profile.clock || 12)}`); if (dues.length > 2) lines.push(`and ${dues.length - 2} more deadline${dues.length === 3 ? '' : 's'}`);
  const left = leftBefore(state.items, day).filter((x) => !told.has(x.id)).length + older; if (left) lines.push(`${left} left from earlier`);
  const w = off.includes('workout') ? null : state.workout ? workoutOf(state.workout, day) : null; if (w && !w.done && !tasksOn(state.items, day).some((o) => o.done && isGym(o.item.title, w.name))) lines.push(`Workout: ${w.name}`);
  if (!hide && !off.includes('savings') && day >= FIRST) { const s = tally(state.savings || {}, day); if (!s.done || s.owed.length) lines.push(s.done ? `${rupees(s.behind)} owed` : `${rupees(s.amount)} to save today${s.behind ? `, ${rupees(s.behind)} owed` : ''}`); }
  return lines;
}

/* what one message says. parts: everything that comes at the same moment */
const few = (l, n) => (l.length > n ? [...l.slice(0, n - 1), `and ${l.length - n + 1} more`] : l);
export function say(parts) {
  const sum = parts.find((x) => x.kind === 'morning'), rest = parts.filter((x) => x !== sum); if (sum) return { title: 'Good morning', body: [...few(rest.map((x) => x.line), 5), ...sum.lines].join('\n'), open: 'morning' };
  if (rest.length === 1) return { title: rest[0].title, body: rest[0].held ? rest[0].body + ', from the quiet hours' : rest[0].body, open: rest[0].open };
  return { title: `${rest[0].title} and ${rest.length - 1} more`, body: few(rest.map((x) => x.line), 6).join('\n'), open: '' };
}

/* ---- everything that comes, from the first day to the last: [{ at, title, body, open, parts }], in order.
   where: 'pc' or 'phone'. told: the keys that already came, so nothing comes twice. older: things left from before that the phone only knows the number of. ends: the plan stops after the last day. hide: no amounts of money. now: nothing that is still to come is moved to before it, where nobody would see it ---- */
const NEAR = 10 * MIN, STAYS = new Set(['task', 'event', 'workout', 'mine']);
export function reminders(state, first, last, { where = 'phone', told = null, older = 0, ends = false, hide = false, now = 0 } = {}) {
  const all = [], screen = {}, dawns = new Map(), dawn = (d) => { if (!dawns.has(d)) dawns.set(d, night(state, d)); return dawns.get(d); };
  /* quiet hours. In the morning everything of the new day waits for their end. In the evening only what has a time of its own goes on to the next morning: nobody needs yesterday's dinner */
  for (let d = D.addDays(first, -1); d <= last; d = D.addDays(d, 1)) for (const x of raw(state, d, where, hide)) {
    const c = D.fromDate(new Date(x.at)), n = [c, D.addDays(c, 1)].map((y) => [y, dawn(y)]).find(([, z]) => x.at >= z.start && x.at < z.end); if (!n) { all.push(x); continue; }
    const [morning, z] = n; if (morning > d && !STAYS.has(x.kind)) continue; if (x.done) continue; if (z.said) (screen[morning] ||= []).push(x); else all.push({ ...x, was: x.at, at: z.end, until: z.end + HOUR, held: true, soft: false });
  }
  if (wants(state.own, where, 'morning')) for (let d = first; d <= last; d = D.addDays(d, 1)) if (!dawn(d).said) all.push({ key: `g:${d}`, kind: 'morning', day: d, at: dawn(d).end, until: dawn(d).end + HOUR });
  if (ends) all.push({ key: `p:${last}`, kind: 'plan', at: moment(last, 720), until: moment(last, 1380), title: 'Your phone needs your PC', body: 'The plan on it ends tonight. Switch your PC on, so it can send the next days.', line: 'The plan on this phone ends tonight', open: '' });
  /* what falls close together comes together. Only what has no exact time moves */
  const fixed = [...new Set(all.filter((x) => !x.soft).map((x) => x.at))].sort((a, b) => a - b); let lead = null; const gone = (at, x) => at <= now && x.at > now;
  for (const x of all.filter((y) => y.soft).sort((a, b) => a.at - b.at || (a.key < b.key ? -1 : 1))) { const near = fixed.reduce((m, at) => (Math.abs(at - x.at) <= NEAR && !gone(at, x) && (m == null || Math.abs(at - x.at) < Math.abs(m - x.at)) ? at : m), null); if (near != null) x.at = near; else if (lead != null && x.at - lead <= NEAR && !gone(lead, x)) x.at = lead; else lead = x.at; }
  const groups = new Map(); for (const x of all) { if (x.done || told?.has(x.key) || (x.kind !== 'morning' && x.at < moment(first, 0))) continue; if (!groups.has(x.at)) groups.set(x.at, []); groups.get(x.at).push(x); }
  const rank = (x) => KINDS.findIndex((k) => k.id === x.kind), out = [];
  for (const [at, parts] of [...groups].sort((a, b) => a[0] - b[0])) {
    parts.sort((a, b) => (a.was ?? a.at) - (b.was ?? b.at) || rank(a) - rank(b) || (a.key < b.key ? -1 : 1)); const sum = parts.find((x) => x.kind === 'morning'); if (sum) { sum.lines = summary(state, sum.day, sum.at, parts.filter((x) => x !== sum), older, hide); if (!sum.lines.length && parts.length === 1) continue; } out.push({ at, ...say(parts), parts });
  }
  return Object.assign(out, { screen });
}
/* what is handed over to be sent later: when, a name for it, and the message itself. Nothing else is needed to deliver it */
export const envelopes = (list) => list.map((m) => ({ at: m.at, id: m.parts.map((x) => x.key).join(' '), note: { title: m.title, body: m.body, open: m.open } }));
