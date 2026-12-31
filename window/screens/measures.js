/* The body in numbers: weight and measurements beside the diet results, how each exercise went over time, and what a finished or skipped workout means for the evening meal.
   The rules are in shared/body.js, progress.js and day.js. */
import * as B from '/shared/body.js';
import { progress } from '/shared/progress.js';
import { rested, isSkipped, workoutOf } from '/shared/day.js';
import { afterGym, target } from '/shared/diet.js';
const { app: A, store: S, dates: D, train: T } = window.WP, { h, icon, ui } = A, body = () => S.get().body, num = A.num, WEEKS = 12;
const many = (n, word) => `${num(n)} ${word}${n === 1 ? '' : 's'}`, shortDay = (d) => D.label(d, null, { plain: true }).replace(/^\w+, /, ''), show = (id, n) => `${num(B.shownIn(id, n, A.profile()))} ${B.unitOf(id, A.profile())}`, signed = (n) => (n > 0 ? '+' : n < 0 ? '\u2212' : '\u00b1') + num(Math.abs(n));

/* ---- a line over time. Its shape is stretched to the room there is; the points stay round. points: [{ x: 0 to 1, value, title, now }] ---- */
function lineChart({ points, up = true, label, cls = '' }) {
  const v = points.map((p) => p.value), lo = Math.min(...v), hi = Math.max(...v), room = (hi - lo) * 0.16 || Math.max(1, Math.abs(hi) * 0.04), a = lo - room, b = hi + room, y = (n) => (up ? (b - n) / (b - a) : (n - a) / (b - a)) * 100, d = points.map((p, i) => `${i ? 'L' : 'M'}${(p.x * 1000).toFixed(1)} ${(y(p.value) * 10).toFixed(1)}`).join(' ');
  const box = h('div.line' + cls, { role: 'img', 'aria-label': label }, h('div.line-path', { 'data-own': 1 }), points.map((p) => h('i' + (p.now ? '.now' : ''), { title: p.title, style: `left:${(p.x * 100).toFixed(2)}%;top:${y(p.value).toFixed(2)}%` })), points.map((p) => (p.say ? h('b' + (y(p.value) < 22 ? '.under' : ''), { text: p.say, 'aria-hidden': 'true', style: `left:${(p.x * 100).toFixed(2)}%;top:${y(p.value).toFixed(2)}%` }) : null)));
  box.firstChild.innerHTML = `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" vector-effect="non-scaling-stroke"/></svg>`; return box;
}
/* the graph of one exercise */
A.progressPart = (id) => {
  const p = A.profile(), g = progress(S.get().workout, id, { unit: p.weight, dist: p.dist }), l = g.points; if (l.length < 2) return l.length ? h('p.help', { key: 'gr', 'data-new': '', text: 'Its graph starts after the second workout with it.' }) : null;
  const first = D.diffDays(l[0].day, l.at(-1).day) || 1, best = l.reduce((a, x) => ((g.up ? x.value > a.value : x.value < a.value) ? x : a));
  return h('div.progress', { key: 'gr-' + id + l.length + l.at(-1).value, 'data-new': '' }, h('h3', null, g.what, h('span.dim', { text: ` ${many(l.length, 'workout')}` })), lineChart({ points: l.map((x) => ({ x: 0.02 + 0.96 * (D.diffDays(l[0].day, x.day) / first), value: x.value, title: `${shortDay(x.day)}: ${x.text}`, now: x === best })), up: g.up, label: `${g.what}: from ${l[0].text} on ${shortDay(l[0].day)} to ${l.at(-1).text} on ${shortDay(l.at(-1).day)}. Best: ${best.text}` }), h('div.line-ends', null, h('span', { text: `${shortDay(l[0].day)}: ${l[0].text}` }), h('span', { text: `${shortDay(l.at(-1).day)}: ${l.at(-1).text}` })));
};

/* ---- weight and measurements ---- */
function edit(day, id, key, cls) {
  const n = body()[day]?.[id], p = A.profile(), part = B.PARTS.find((x) => x.id === id);
  return A.edit({ key: `${key}-${id}-${day}`, text: n == null ? 'Add' : show(id, n), value: n == null ? '' : String(B.shownIn(id, n, p)), label: `${part.name}, ${B.unitOf(id, p)}`, kind: 'num', cls: 'amt ' + (cls || ''), max: 10, title: n == null ? `Add your ${part.name.toLowerCase()}` : 'Change', save(v) {
    const to = v.trim() ? B.read(id, v, p) : null; if (v.trim() && to == null) return `Type it like ${id === 'kg' ? (p.weight === 'lb' ? '181.5' : '82.4') : p.dist === 'mi' ? '34' : '86'}.`; if (to === (n ?? null)) return;
    const undo = A.change((s) => B.put(s.body, day, id, to)); if (undo) A.toast(to == null ? `${part.name} taken off` : `${part.name}: ${show(id, to)}`, undo);
  } });
}
const weekWords = (w) => (w.average == null ? '' : `average ${show('kg', w.average)}`);
/* in the panel of a day of the diet */
A.weightRow = (day) => { if (day > A.today()) return null; const w = B.weeks(body(), 'kg', day, 1, 1)[0]; return h('div.weight-row', { key: 'weight' }, h('span', { text: 'Weight' }), edit(day, 'kg', 'wr'), h('span.dim', { text: w.days > 1 ? `Week: ${weekWords(w)}` : '' })); };

/* twelve weeks: the average weight of each, and right under it how many days were on target */
A.weeksPart = () => {
  const t = A.today(), list = B.weeks(body(), 'kg', t, WEEKS, 1), diet = list.map((w) => A.dietIn(w.start)), has = list.map((w, i) => ({ ...w, i })).filter((w) => w.average != null), now = list.at(-1), before = list.at(-2), pace = B.pace(list), change = now.average != null && before.average != null ? B.shownIn('kg', now.average, A.profile()) - B.shownIn('kg', before.average, A.profile()) : null, unit = B.unitOf('kg', A.profile());
  const x = (i) => (i + 0.5) / WEEKS, name = (w) => `Week of ${shortDay(w.start)}`, any = diet.some((d) => d.days);
  return h('div.diet-body.weeks', { key: 'weeks' }, h('section.panel.glass.lens.weightweeks', { 'aria-label': 'Weight beside your diet results' }, h('div.head', null, h('h2', { text: 'Your weight and your plan' }), h('span.meta', { text: 'Last 12 weeks' })),
      h('div.stats', { key: 's' }, h('div', null, h('b', { text: now.average == null ? '\u2013' : num(B.shownIn('kg', now.average, A.profile())) }), h('span', { text: `${unit}, average this week` })), h('div', null, h('b', { text: change == null ? '\u2013' : signed(Math.round(change * 10) / 10) }), h('span', { text: `${unit} against last week` })), h('div', null, h('b', { text: pace == null ? '\u2013' : signed(Math.round(B.shownIn('kg', Math.abs(pace), A.profile()) * Math.sign(pace) * 10) / 10) }), h('span', { text: pace == null ? `${unit} a week, once 3 weeks have a weight` : `${unit} a week over these weeks` }))),
      h('h3', { key: 'h1', text: 'Average weight of each week' }), has.length > 1 ? lineChart({ cls: '.big', points: has.map((w, k) => ({ x: x(w.i), value: w.average, say: k && k < has.length - 1 ? '' : num(B.shownIn('kg', w.average, A.profile())), title: `${name(w)}: ${show('kg', w.average)}, from ${many(w.days, 'day')}`, now: w.i === WEEKS - 1 })), label: 'Average weight of each week: ' + has.map((w) => `${shortDay(w.start)} ${show('kg', w.average)}`).join(', ') }) : h('p.empty.line-empty', { key: 'e', text: has.length ? 'The line starts with the second week that has a weight.' : 'Add your weight on the right. A few mornings a week are enough, as the average counts.' }),
      h('h3', { key: 'h2', text: 'Days on target' }), any ? h('div.target-weeks', { key: 'b' }, diet.map((d, i) => h('div' + (i === WEEKS - 1 ? '.now' : ''), { key: list[i].start, title: `${name(list[i])}: ${d.days ? `${d.on} of ${many(d.days, 'day')} on target` : 'no meals logged'}` }, h('span', { text: d.days ? String(d.on) : '' }), h('i', { style: `height:${((d.on / 7) * 100).toFixed(1)}%` })))) : h('p.empty.line-empty', { key: 'e2', text: target(S.get().own) ? 'The days you log your meals show here.' : 'With a target in Settings, Your meals, the days that reach it show here.' }),
      h('div.week-axis', { key: 'x', 'aria-hidden': 'true' }, list.map((w, i) => h('span', { key: w.start, text: (WEEKS - 1 - i) % 2 ? '' : i === WEEKS - 1 ? 'Now' : shortDay(w.start) })))),
    h('section.panel.glass.lens.measures', { 'aria-label': 'Measurements' }, h('div.head', null, h('h2', { text: 'Today' }), h('span.meta', { text: shortDay(t) })), h('ul.list', { key: 'l' }, B.PARTS.map((p) => { const l = B.last(body(), p.id, t), was = l.now?.day === t ? l.before : l.now, diff = l.now && l.first && l.first.day !== l.now.day ? B.shownIn(p.id, l.now.n, A.profile()) - B.shownIn(p.id, l.first.n, A.profile()) : null;
        return h('li.item', { key: p.id }, h('span.item-title', null, p.name, h('small', { text: was ? `${show(p.id, was.n)} on ${shortDay(was.day)}` : 'not measured yet' })), diff == null ? null : h('span.dim', { title: `Since ${shortDay(l.first.day)}`, text: signed(Math.round(diff * 10) / 10) }), edit(t, p.id, 'ms', 'item-when')); })), h('p.help', { key: 'n', text: 'Weigh yourself in the morning, before breakfast. One day jumps with water and salt, so look at the average of the week. The small number is the change since your first measurement.' })));
};

/* ---- the workout and the evening meal ---- */
A.isRested = (day) => day === A.today() && A.on('workout') && rested(S.get().workout, day, { tasks: A.occurrences(day), eve: A.on('diet') ? eveAt() : null, now: A.nowMin() });
const eveAt = () => S.get().own.times?.evening ?? 1095;
/* what a toast offers next: [words, what it does], or nothing */
A.afterWorkout = (d) => { if (d !== A.today() || !A.on('diet')) return null; const x = A.meals.read(d).m.evening; if (x?.eaten) return null; return [x ? `Next: ${x.name}` : 'Choose your evening meal', () => { ui.dietDay = null; ui.dietWeeks = false; A.go('diet'); }]; };
A.skipWorkout = (d) => {
  const w = S.get().workout, x = workoutOf(w, d); if (d !== A.today()) return null;
  if (isSkipped(w, d) && !T.sessionOn(w, d)?.sets.length) return h('button.btn', { type: 'button', key: 'unskip', 'data-new': '', 'data-fk': 'w-unskip', text: 'Bring it back', onclick: () => A.toast('It is on again', A.change((s) => { delete s.workout.dates[d]; })) });
  if (!x || x.begun || !w.week[D.dow(d)] && !(d in w.dates)) return null;
  return h('button.btn', { type: 'button', key: 'skip', 'data-new': '', 'data-fk': 'w-skip', text: 'Skip today', title: 'Only today. Your week stays as it is', onclick() {
    const undo = A.change((s) => { const y = s.workout; if (y.week[D.dow(d)] && y.week[D.dow(d)] !== 'rest') y.dates[d] = 'rest'; else delete y.dates[d]; y.sessions = y.sessions.filter((q) => q.date !== d || q.sets.length); }); if (!undo) return;
    const v = A.on('diet') ? A.meals.read(d) : null, eve = v?.m.evening, o = eve && !eve.eaten && afterGym(eve) && A.meals.best(v, 'evening'); A.toast(`Skipped: ${x.name}`, undo, o ? [`${o.name} this evening instead`, () => A.meals.pick(d, 'evening', o)] : null);
  } });
};
