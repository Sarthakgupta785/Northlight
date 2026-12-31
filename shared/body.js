/* Body weight and measurements: one record a day, its weekly average, and how it moved. Kept in kg and cm, shown in the person's own units.
   One day's weight jumps with water and salt, so the average of a week is what counts. No screens, no saving, no internet. */
import D from './dates.js';

const LB = 2.2046226, INCH = 2.54;
/* id, name, the most it can be. weight first; the rest are measured less often */
export const PARTS = [['kg', 'Weight', 500], ['waist', 'Waist', 400], ['chest', 'Chest', 400], ['arm', 'Arm', 200], ['thigh', 'Thigh', 300], ['hips', 'Hips', 400]].map(([id, name, max]) => ({ id, name, max }));
const round = (n, k = 10) => Math.round(n * k) / k;
export const unitOf = (id, p) => (id === 'kg' ? p.weight || 'kg' : p.dist === 'mi' ? 'in' : 'cm');
export const shownIn = (id, n, p) => (n == null ? null : round(id === 'kg' ? (unitOf(id, p) === 'lb' ? n * LB : n) : unitOf(id, p) === 'in' ? n / INCH : n));
/* what was typed: "82.4", "82,4 kg", "181 lb", "34 in". null: not an amount of this */
export function read(id, text, p) {
  const m = /^(\d+(?:[.,]\d+)?)\s*(kgs?|kilos?|lbs?|pounds?|cm|in|inch|inches|")?$/i.exec(String(text).trim()); if (!m) return null; const u = (m[2] || unitOf(id, p)).toLowerCase(), weight = /^(k|l|p)/.test(u); if (weight !== (id === 'kg')) return null;
  const v = +m[1].replace(',', '.') * (/^(l|p)/.test(u) ? 1 / LB : /^(i|")/.test(u) ? INCH : 1), max = PARTS.find((x) => x.id === id).max; return v >= (id === 'kg' ? 20 : 5) && v <= max ? round(v, 1000) : null;
}
export function put(body, day, id, n) { if (n == null) { if (!body[day]) return; delete body[day][id]; if (!Object.keys(body[day]).length) delete body[day]; } else (body[day] ||= {})[id] = n; }
export function clean(x) { const o = {}; for (const p of PARTS) if (Number.isFinite(x?.[p.id]) && x[p.id] > 0 && x[p.id] <= p.max) o[p.id] = x[p.id]; return Object.keys(o).length ? o : null; }

/* the weeks up to the one of today, the oldest first: { start, average, days, low, high }. average: null when nothing was measured */
export function weeks(body, id, today, many, ws = 1) {
  const now = D.startOfWeek(today, ws), out = []; for (let k = many - 1; k >= 0; k--) { const start = D.addDays(now, -7 * k), l = []; for (let i = 0; i < 7; i++) { const n = body[D.addDays(start, i)]?.[id]; if (n != null) l.push(n); } out.push({ start, days: l.length, average: l.length ? l.reduce((a, b) => a + b, 0) / l.length : null }); } return out;
}
/* the newest measurement and the one before it */
export function last(body, id, until) { const l = Object.keys(body).filter((d) => d <= until && body[d][id] != null).sort(); const at = (i) => (l.at(i) ? { day: l.at(i), n: body[l.at(i)][id] } : null); return { now: at(-1), before: at(-2), first: l.length ? { day: l[0], n: body[l[0]][id] } : null, many: l.length }; }
/* how much a week changes on average, over the weeks that have a value. Needs three of them, or it says nothing */
export function pace(list) {
  const l = list.map((w, x) => [x, w.average]).filter(([, y]) => y != null); if (l.length < 3) return null; const n = l.length, mx = l.reduce((a, [x]) => a + x, 0) / n, my = l.reduce((a, [, y]) => a + y, 0) / n; return l.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0) / l.reduce((a, [x]) => a + (x - mx) ** 2, 0);
}
