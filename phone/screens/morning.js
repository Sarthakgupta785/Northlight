/* Good morning: starts the day, then shows it once, from the first task to today's saving. */
import { h, icon, many } from '../kit.js';
import * as M from '../plan.js';
import D from '../shared/dates.js';
import { sleptBefore, asksMeals, mealTimes } from '../shared/rhythm.js';
import { duesOn } from '../shared/phone.js';
import { deadline, dueWords } from '../shared/tasks.js';
import { rupees } from '../shared/savings.js';
import * as F from '../shared/diet.js';
import { ui, cover, toast } from '../app.js';
import { dayFacts, savingTick, when } from './today.js';
import { options, take, topPicks, listed } from './meals.js';

const part = (name, key, ...kids) => h('section.panel.glass', { key }, h('h2', { text: name }), kids);
export function morning() {
  const w = M.where(); if (w.next) return [];
  const f = dayFacts(w.day), s = f.s, first = f.l.beads.find((b) => b.task && !b.done) || null, any = f.loose.find((o) => !o.done), slept = sleptBefore(s.days, w.day), dues = duesOn(s.items, w.day), x = f.v?.m.breakfast, late = f.v && asksMeals(w.day, new Date(s.days[w.day]?.up || 0)), times = f.v ? mealTimes(f.v.slots, w.day, s.days) : [], skip = s.days[w.day]?.skip || [], moved = times.find((m) => m.id !== 'breakfast' && m.moved), sv = f.saving, gym = f.l.beads.some((b) => b.kind === 'workout' && !b.done), quiet = M.held().filter((r) => !['meal', 'saving'].includes(r.kind) && r.item !== first?.task.item.id);
  const flip = (id) => M.act({ do: 'skip', of: w.day, slots: F.SLOTS.map((m) => m.id).filter((m) => (m === id ? !skip.includes(m) : skip.includes(m))) });
  return [h('header.top', { key: 'h' }, h('p', { text: D.label(w.day, null, { plain: true, long: true }) }), h('h1', { tabindex: '-1', text: `Good morning${s.profile.name ? ', ' + s.profile.name : ''}`, dir: 'auto' }), slept ? h('p.dim', { text: `You slept about ${D.fmtDur(Math.round(slept / 10) * 10)}` }) : null),
    part('First', 'first', first ? h('p.fact', null, h('b', { text: first.name, dir: 'auto' }), h('span', { text: when(first) })) : any ? h('p.fact', null, h('b', { text: any.item.title, dir: 'auto' }), h('span', { text: 'any time' })) : h('p.help', { text: 'No tasks today.' }), f.tasks.length > 1 ? h('p.help', { text: `${many(f.tasks.length, 'thing')} in all${gym ? `, and ${f.workout.name} at the gym` : ''}.` }) : gym ? h('p.help', { text: `Workout: ${f.workout.name}.` }) : null),
    quiet.length ? part('While it was quiet', 'quiet', quiet.slice(0, 6).map((r) => h('p.fact', { key: r.key }, h('b', { text: r.title, dir: 'auto' }), h('span', { text: r.kind === 'habit' ? '' : r.body })))) : null,
    dues.length || f.left.length ? part('Deadlines and what was left', 'dues', dues.map((it) => h('p.fact', { key: it.id }, h('b', { text: it.title, dir: 'auto' }), h('span.warn', { text: dueWords(deadline(it, w.day), w.day, M.clock()).replace(/^due /, '') }))), f.left.length ? h('p.help', { key: 'left', text: `${many(f.left.length + M.post().older, 'task')} left from earlier. You find ${f.left.length === 1 ? 'it' : 'them'} on Today.` }) : null) : null,
    late ? part('Which meals do you still want today?', 'late', h('div.chips', { key: 'c' }, times.map((m) => h('button.btn', { type: 'button', key: m.id, text: m.name, 'aria-pressed': String(!skip.includes(m.id)), 'data-fk': 'sk-' + m.id, onclick: () => flip(m.id) })))) : null,
    f.v && !skip.includes('breakfast') && (x || listed('breakfast')) ? part('Breakfast', 'food', x ? h('p.fact', { key: 'x' }, h('b', { text: x.name, dir: 'auto' }), h('span', { text: M.time(times[0].at) })) : h('div.picks', { key: 'p' }, options(f.v, 'breakfast', (o) => take(w.day, 'breakfast', o))), moved ? h('p.help', { key: 'm', text: `You started late, so the meals moved: breakfast ${M.time(times[0].at)}, ${times.slice(1).filter((m) => !m.skip).map((m) => `${m.name.toLowerCase()} ${M.time(m.at)}`).join(', ')}.` }) : null, f.v.open.length > 1 && F.meals(s.own).some((o) => o.top) ? h('button.btn.wide', { type: 'button', key: 'top', text: x ? 'My top picks for the rest' : 'My top picks for all four', 'data-fk': 'top', onclick: () => toast('Your top picks are in the plan', topPicks(w.day)) }) : null) : null,
    sv?.started ? h('section.panel.glass.saverow', { key: 'save' }, savingTick(sv, 'mo-save', true), h('span.item-title', null, h('b', { text: rupees(sv.amount) }), h('span', { text: sv.done ? 'saved today' : 'to save today' })), sv.owed.length ? h('span.item-when', { text: `${rupees(sv.behind)} owed` }) : null) : null,
    h('button.add.wide', { type: 'button', key: 'go', 'data-fk': 'mo-go', onclick: () => { ui.tab = 'today'; cover(null); } }, h('span', { text: 'Start the day' }), icon('right')), h('button.btn.ghost.wide', { type: 'button', key: 'no', text: 'Not yet', 'data-fk': 'mo-no', onclick: () => { ui.cover = null; M.act({ do: 'up', of: w.day, yes: false }); } })];
}
