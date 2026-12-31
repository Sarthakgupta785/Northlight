/* How one exercise went over time: one point for each workout, always the best set of it. The same rules as everywhere else decide what best is (shared/workout.js).
   No screens, no saving, no internet. */
import T from './workout.js';

const km = (s) => (s.d == null ? 0 : s.du === 'mi' ? s.d * 1.609344 : s.d);
const FEW = 24;   /* the newest points that are shown */
/* { what, points: [{ day, value, text }], up }. up: false when less is better, as with the time for a distance */
export function progress(w, id, u) {
  const e = T.ex(w, id), rows = T.history(w, id).slice().reverse().map((s) => ({ day: s.date, sets: T.doneSets(s, id) })), one = (what, f, up = true) => ({ what, up, points: rows.map((r) => ({ day: r.day, ...f(r.sets) })).filter((p) => p.value != null).slice(-FEW) });
  if (e.kind === 'hold') return one('Longest hold', (l) => { const s = T.top(l); return { value: s?.sec, text: s && T.setText(s, u) }; });
  if (e.kind === 'body') return one('Most reps in a set', (l) => { const s = l.reduce((a, b) => (!a || b.r > a.r ? b : a), null); return { value: s?.r, text: s && T.setText(s, u) }; });
  if (e.kind !== 'cardio') return one(`Heaviest set, ${u.unit}`, (l) => { const s = T.top(l); return { value: s && (T.weightIn(s, u.unit) ?? null), text: s && T.setText(s, u) }; });
  /* the distance that was done most often with a time. If it was only done once, how far it went */
  const near = (s) => Math.round(km(s) * 10), n = {}; for (const r of rows) for (const k of new Set(r.sets.filter((s) => s.d != null && s.sec).map(near))) n[k] = (n[k] || 0) + 1; const [k, many] = Object.entries(n).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] || [];
  if (many > 1) { let d = ''; const o = one('', (l) => { const s = l.filter((x) => x.d != null && x.sec && near(x) === +k).sort((a, b) => a.sec - b.sec)[0]; if (s) d = T.num(T.distIn(s, u.dist)); return { value: s?.sec, text: s && T.time(s.sec) }; }, false); return { ...o, what: `Time for ${d} ${u.dist}` }; }
  return one(`Distance, ${u.dist}`, (l) => { const s = l.reduce((a, b) => (b.d != null && (!a || km(b) > km(a)) ? b : a), null); return { value: s && T.distIn(s, u.dist), text: s && T.setText(s, u) }; });
}
