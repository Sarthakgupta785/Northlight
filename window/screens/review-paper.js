/* The monthly report as one page of paper: dark words on white, in the planner's own letters. It is only there while the PDF is made, and never on the screen.
   Everything on it was worked out before: this only sets it out. */
import * as R from '/shared/review.js';
import { rupees } from '/shared/money.js';
const { app: A, dates: D } = window.WP, { h } = A;
const bar = (share, aim) => h('span.p-bar', null, h('i', { style: `width:${Math.min(100, Math.max(0, share * 100)).toFixed(1)}%` }), aim != null ? h('u', { style: `left:${aim}%` }) : null), part = (title, meta, ...kids) => h('section', null, h('h2', null, title, meta ? h('small', { text: meta }) : null), kids), few = (list, n, f) => [list.slice(0, n).map(f), list.length > n ? h('li.p-more', { text: `and ${list.length - n} more` }) : null];
export function paper({ state, ym, title, n, rows, areas, then, today, money }) {
  const goals = R.goalsAsked(state, ym), said = { keep: 'kept', change: 'to change', drop: 'dropped' }, spent = money ? money.rows.filter((r) => r.spent || r.budget != null) : [], names = new Map(); for (const x of n.tasks.done) names.set(x.item.title.trim(), (names.get(x.item.title.trim()) || 0) + x.n); const done = [...names].sort((a, b) => b[1] - a[1]);
  return h('div.paper', { 'data-new': '', 'aria-hidden': 'true' }, h('header', null, h('h1', { text: title }), h('p', { text: n.last < n.to ? `Up to ${D.label(n.last, null, { plain: true })}` : `Made on ${D.label(today, null, { plain: true })}` })),
    h('div.p-two', null, h('div', null,
      part('In numbers', `beside ${then}`, h('table', null, h('tbody', null, rows.map((x) => h('tr', null, h('th', { text: x.name }), h('td', { text: x.now }), h('td.p-was', { text: x.was })))))),
      areas.named ? part('Time by life area', areas.wanted ? 'the line is what I want' : '', h('ul', null, areas.rows.filter((x) => x.id && (x.minutes || x.want)).slice(0, 8).map((x) => h('li', null, h('b', { text: x.name, dir: 'auto' }), h('span', { text: x.minutes ? `${R.long(x.minutes)}, ${Math.round(x.share * 100)}%` : '\u2013' }), bar(x.share || 0, x.want))))) : null),
    h('div', null, n.habits.length ? part('Habits', '', h('ul', null, few(n.habits, 9, (x) => h('li', null, h('b', { text: x.habit.name, dir: 'auto' }), h('span', { text: `${x.kept} of ${x.due}` }), bar(x.kept / (x.due || 1)))))) : null,
      spent.length ? part('Spending', money.budgets ? `${rupees(money.spent)} of ${rupees(money.budgets)}` : rupees(money.spent), h('ul', null, few(spent, 9, (r) => h('li', null, h('b', { text: r.name, dir: 'auto' }), h('span', { text: rupees(r.spent) + (r.budget != null ? ` of ${rupees(r.budget)}` : '') }), r.budget != null ? bar(r.share) : null)))) : null)),
    goals.length ? part('Goals', '', h('ul.p-goals', null, few(goals, 8, (g) => h('li', null, h('b', { text: g.name, dir: 'auto' }), h('span', { text: [g.goal ? R.goalFar(state, g.goal, today) : '', said[g.did] || ''].filter(Boolean).join(', ') }))))) : null,
    done.length ? part('Finished', String(n.done), h('p.p-done', { dir: 'auto', text: done.slice(0, 24).map(([t, k]) => t.slice(0, 60) + (k > 1 ? ` (${k} times)` : '')).join(', ') + (done.length > 24 ? `, and ${done.length - 24} more` : '') })) : null);
}
