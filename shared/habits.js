/* What a habit can ask for beyond its days: so many times a week on any days, an amount a day, and days that pause it.
   On the habit: week: 1 to 6 times (its days are empty then). amount: { n, unit, was }, was: [last day, n] for each earlier amount, oldest first, so a changed amount never changes what was done before. part: day -> how much was done. A whole day stands in its log, as always.
   On a day of the planner: off: 'sick', 'travel' or 'rest'. A habit without any of these behaves exactly as it did. No screens, no saving, no internet. */
import D from './dates.js';

export const OFF = [['sick', 'Sick day'], ['travel', 'Travel day'], ['rest', 'Rest day']];
export const offOn = (days, day) => days?.[day]?.off || null, offName = (id) => OFF.find(([x]) => x === id)?.[1] || '';
const did = (h, day) => !!h.log?.[day], tidy = (n) => Math.round(n * 100) / 100, week = (day, ws) => D.startOfWeek(day, ws ?? 1);
export const say = (n) => tidy(n).toLocaleString('en-US', { maximumFractionDigits: 2 });

/* the amount that was asked for on that day */
export const askedOn = (h, day) => h.amount.was?.find(([last]) => day <= last)?.[1] ?? h.amount.n;
/* how much was done on a day. A tick without a number means all of it */
export const amountOn = (h, day) => (h.amount ? (did(h, day) ? Math.max(h.part?.[day] || 0, askedOn(h, day)) : h.part?.[day] || 0) : 0);
/* what a habit has done for a goal in a year: its days, or everything added up when the goal wants that (adds). null: the goal counts no habit */
export function forGoal(g, habits, year) { const h = g.habitId && habits.find((x) => x.id === g.habitId); if (!h) return null; const adds = !!g.adds && !!h.amount; return { h, adds, n: adds ? total(h, year) : Object.keys(h.log).filter((d) => h.log[d] && +d.slice(0, 4) === year).length }; }
/* everything that was done in a year */
export function total(h, year) { let n = 0; for (const d of new Set([...Object.keys(h.log || {}), ...Object.keys(h.part || {})])) if (+d.slice(0, 4) === year) n += amountOn(h, d); return tidy(n); }
/* on how many days of the week that starts here */
export function timesIn(h, start) { let n = 0; for (let i = 0, d = start; i < 7; i++, d = D.addDays(d, 1)) if (did(h, d)) n++; return n; }
/* does it stand on the list of that day? Times a week: until it was done often enough in that week */
export const asked = (h, day, ws) => (h.week ? did(h, day) || timesIn(h, week(day, ws)) < h.week : D.scheduled(h, day));
/* and is it really expected then? Not on a day that pauses it, and not before it began */
export const due = (h, day, days, ws) => asked(h, day, ws) && !offOn(days, day) && !(h.created && day < h.created);
/* a day that would end a streak when it is empty: never one with a part of the amount done, or one that pauses it */
const needed = (h, day, days) => D.scheduled(h, day) && !offOn(days, day) && !(h.amount && h.part?.[day] > 0);
const paused = (start, days) => { for (let i = 0, d = start; i < 7; i++, d = D.addDays(d, 1)) if (offOn(days, d)) return true; return false; };

/* days in a row. Times a week: weeks in a row. This week counts as soon as it was often enough, and ends nothing before it is over */
export function streak(h, today, days, ws) {
  let n = 0, i, d; if (h.week) {
    d = week(today, ws); const first = Object.keys(h.log || {}).sort()[0]; if (!first) return 0; const stop = week(first, ws); if (timesIn(h, d) >= h.week) n++;
    for (d = D.addDays(d, -7); d >= stop; d = D.addDays(d, -7)) if (timesIn(h, d) >= h.week) n++; else if (!paused(d, days)) break; return n;
  }
  d = today; if (!did(h, d)) d = D.addDays(d, -1);
  for (i = 0; i < 4000; i++, d = D.addDays(d, -1)) { if (h.created && d < h.created && !did(h, d)) break; if (did(h, d)) n++; else if (needed(h, d, days)) break; }
  return n;
}
export function best(h, today, days, ws) {
  const keys = Object.keys(h.log || {}).sort(); if (!keys.length) return 0; let top = 0, run = 0, i = 0, d;
  if (h.week) { for (d = week(keys[0], ws); d <= today && i < 600; d = D.addDays(d, 7), i++) if (timesIn(h, d) >= h.week) top = Math.max(top, ++run); else if (!paused(d, days)) run = 0; return top; }
  for (d = keys[0]; d <= today && i < 4000; d = D.addDays(d, 1), i++) if (did(h, d)) top = Math.max(top, ++run); else if (needed(h, d, days)) run = 0; return top;
}
/* one week in numbers: on how many days it was kept, and on how many it was due so far. Times a week: only what can no longer be caught up counts as missed */
export function weekOf(h, start, today, days) {
  const end = D.addDays(start, 6), last = end < today ? end : today; let kept = 0, asks = 0, open = 0;
  for (let i = 0, d = start; i < 7; i++, d = D.addDays(d, 1)) { const on = did(h, d), free = !!offOn(days, d) || d < h.created; if (d > last) { if (!free) open++; continue; } if (on) kept++; if (!h.week && (on || (needed(h, d, days) && !free))) asks++; }
  if (!h.week) return { kept, due: asks }; if (end < h.created) return { kept, due: kept };
  let could = 0; for (let i = 0, d = start; i < 7; i++, d = D.addDays(d, 1)) if (!(d < h.created) && (did(h, d) || !offOn(days, d))) could++;
  return { kept, due: Math.max(kept, Math.min(h.week, could) - open) };
}

/* ---- the only ways a habit changes ---- */
export function tick(h, day, yes) { if (yes) h.log[day] = 1; else { delete h.log[day]; if (h.amount && h.part?.[day] >= askedOn(h, day)) drop(h, day); } }
const drop = (h, day) => { if (!h.part) return; delete h.part[day]; if (!Object.keys(h.part).length) delete h.part; };
/* how much was done that day, all together. Enough of it ticks the day */
export function put(h, day, n) { if (!h.amount) return; n = tidy(n); if (n > 0) (h.part ||= {})[day] = n; else drop(h, day); if (n >= askedOn(h, day)) h.log[day] = 1; else delete h.log[day]; }
/* another amount from today on. The days before keep the one they had */
export function ask(h, n, unit, today) {
  const old = h.amount, was = (old?.was || []).slice(-200), last = D.addDays(today, -1); if (old && old.n !== n && !(was.at(-1)?.[0] >= last) && [...Object.keys(h.log), ...Object.keys(h.part || {})].some((d) => d < today)) was.push([last, old.n]);
  h.amount = { n, unit, ...(was.length ? { was } : {}) }; for (const [d, p] of Object.entries(h.part || {})) if (p >= askedOn(h, d)) h.log[d] = 1;   /* a smaller amount can be reached already */
}
/* pauses days, or not any more. days: inside a change */
export function pause(days, from, to, why) { for (let d = from, i = 0; d <= to && i < 400; d = D.addDays(d, 1), i++) if (why) (days[d] ||= {}).off = why; else if (days[d]) { delete days[d].off; if (!Object.keys(days[d]).length) delete days[d]; } }
/* the paused days since then, those next to each other with the same reason together: [{ from, to, off }] */
export function pauses(days, since) { const out = []; for (const d of Object.keys(days || {}).filter((x) => x >= since && days[x].off).sort()) { const a = out.at(-1); if (a && a.off === days[d].off && D.addDays(a.to, 1) === d) a.to = d; else out.push({ from: d, to: d, off: days[d].off }); } return out; }

/* ---- in words, the same on the PC and on the phone ---- */
export const often = (n) => (n === 1 ? 'Once a week' : `${n} times a week`);
export const ofAmount = (h, day) => `${say(amountOn(h, day))} of ${say(askedOn(h, day))}${h.amount.unit ? ' ' + h.amount.unit : ''}`;
export const inRow = (h, n) => (h.week ? (n === 1 ? 'week in a row' : 'weeks in a row') : n === 1 ? 'day in a row' : 'days in a row');

/* ---- repairs, when a planner is loaded. x: as it was kept, h: as it is repaired ---- */
export const number = (t) => { const n = parseFloat(String(t ?? '').trim().replace(/(\d),(?=\d{3}\b)/g, '$1').replace(',', '.')); return n > 0 && n <= 1e6 ? tidy(n) : null; };
export function clean(x, h) {
  if (Number.isInteger(x.week) && x.week >= 1 && x.week <= 6) { h.week = x.week; h.days = []; }
  if (Number.isFinite(x.amount?.n) && x.amount.n > 0 && x.amount.n <= 1e6) {
    h.amount = { n: x.amount.n, unit: typeof x.amount.unit === 'string' ? x.amount.unit.trim().slice(0, 20) : '' }; let before = ''; const was = (Array.isArray(x.amount.was) ? x.amount.was : []).filter((w) => Array.isArray(w) && D.isDateStr(w[0]) && w[0] > before && w[1] > 0 && w[1] <= 1e6 && (before = w[0])).map(([d, n]) => [d, n]); if (was.length) h.amount.was = was.slice(-200);
    const part = Object.entries(x.part && typeof x.part === 'object' ? x.part : {}).filter(([d, n]) => D.isDateStr(d) && Number.isFinite(n) && n > 0 && n <= 1e6); if (part.length) h.part = Object.fromEntries(part);
  }
  return h;
}
