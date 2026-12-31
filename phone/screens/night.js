/* Good night: what was finished, today's saving, what moves to tomorrow, and how the day felt. Then it is quiet until Good morning. */
import { h, icon, tick, many } from '../kit.js';
import * as M from '../plan.js';
import D from '../shared/dates.js';
import { OFTEN } from '../shared/tasks.js';
import { startOn } from '../shared/phone.js';
import { rupees } from '../shared/savings.js';
import { cover, wake, toast } from '../app.js';
import { dayFacts, savingTick, flipTask, when } from './today.js';
import { journalLine } from './line.js';

/* the same five faces and words as in the journal on the PC */
export const MOODS = [[1, 'Rough', 'M8.5 16.6c1-2.2 6-2.2 7 0'], [2, 'Low', 'M9 16.2c1-1.2 5-1.2 6 0'], [3, 'Okay', 'M9 15.6h6'], [4, 'Good', 'M9 14.6c1 1.6 5 1.6 6 0'], [5, 'Great', 'M8.4 14c1 3.2 6.2 3.2 7.2 0']];
const FACE = 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17z M9.2 9.6v.6 M14.8 9.6v.6 ', ENERGY = [[1, 'Empty'], [2, 'Low'], [3, 'Okay'], [4, 'Good'], [5, 'Full']], BAR = (n) => 'M4 8.5h14v8H4z M20.5 11v3 ' + Array.from({ length: Math.min(4, n - 1) }, (_, i) => `M${6.6 + i * 2.9} 11v3`).join(' ');
const part = (name, key, ...kids) => h('section.panel.glass', { key }, h('h2', { text: name }), kids), five = (list, on, pic, press, fk) => h('div.five', { key: fk, role: 'group' }, list.map(([n, name]) => h('button', { type: 'button', key: n, 'aria-pressed': String(on === n), 'data-fk': `${fk}-${n}`, onclick: () => press(on === n ? null : n) }, icon(pic(n)), h('span', { text: name }))));

export function night() {
  const w = M.where(), t = w.day, f = dayFacts(t), s = f.s, next = D.addDays(t, 1), done = [...f.tasks.filter((o) => o.done).map((o) => o.item.title), ...f.habits.filter((x) => x.log[t]).map((x) => x.name)], fell = s.journal[t]?.mood ?? null, energy = s.days[t]?.energy ?? null, sv = f.saving, meals = f.v ? f.v.slots.filter((m) => m.x?.eaten).length : 0;
  /* what can move: not what repeats, as it comes again by itself, and not appointments, which keep their time */
  const open = f.tasks.filter((o) => !o.done && !o.item.repeat && !o.item.cal && (o.item.end || o.item.date) <= t), often = open.filter((o) => (o.item.moved || 0) >= OFTEN), again = open.filter((o) => !often.includes(o));
  const move = (o) => M.act({ do: 'move', item: o.item.id, of: o.date, to: startOn(o.item, o.date, next) }), all = () => { const undo = again.map(move); toast(`Moved ${again.length} to tomorrow`, () => { for (const u of undo.reverse()) u?.(); }); };
  const row = (o, ways) => h('li.item', { key: o.item.id }, tick(false, o.item.title, 'nt-' + o.item.id, () => flipTask(o)), h('span.item-title', { text: o.item.title, dir: 'auto' }), ways), soon = dayFacts(next).l.beads.find((b) => b.task) || null;
  return [h('header.top.row', { key: 'h' }, h('h1', { tabindex: '-1', text: 'Good night' }), h('button.icon-btn', { type: 'button', 'aria-label': 'Close', 'data-fk': 'ni-x', onclick: () => cover(null) }, icon('x'))),
    part(done.length ? `You finished ${many(done.length, 'thing')}` : 'Today', 'done', done.length ? h('p.help', { key: 'd', text: done.slice(0, 6).join(', ') + (done.length > 6 ? ` and ${done.length - 6} more` : ''), dir: 'auto' }) : h('p.help', { key: 'd', text: 'Nothing was ticked today. Tomorrow is a new day.' }), f.v && meals ? h('p.help', { key: 'm', text: `${many(meals, 'meal')} eaten, ${f.v.unknown.length ? 'at least ' : ''}${f.v.eaten.kcal.toLocaleString('en-US')} kcal and ${f.v.eaten.protein} g protein.` }) : null, f.workout?.done ? h('p.help', { key: 'w', text: `Workout: ${f.workout.name}.` }) : null),
    sv?.started && !sv.done ? h('section.panel.glass.saverow', { key: 'save' }, savingTick(sv, 'ni-save', true), h('span.item-title', null, h('b', { text: rupees(sv.amount) }), h('span', { text: 'to save today' })), sv.owed.length ? h('span.item-when', { text: `${rupees(sv.behind)} owed` }) : null) : sv?.started ? h('p.post.good', { key: 'save', text: `${rupees(sv.amount)} saved today` }) : null,
    open.length ? part('Not done today', 'open', again.length ? h('ul.list.late', { key: 'a' }, again.map((o) => row(o, h('button.btn.small', { type: 'button', text: 'Tomorrow', 'data-fk': 'nm-' + o.item.id, 'aria-label': 'Move to tomorrow: ' + o.item.title, onclick: () => toast('Moved to tomorrow', move(o)) })))) : null, again.length > 1 ? h('button.btn.wide', { type: 'button', key: 'all', text: `Move all ${again.length} to tomorrow`, 'data-fk': 'nm-all', onclick: all }) : null,
      often.length ? h('div.often', { key: 'o' }, h('p', { text: often.length === 1 ? 'Moved three times already. Do you still want it?' : 'Moved three times already. Do you still want them?' }), h('ul.list', null, often.map((o) => [row(o), h('li.often-ways', { key: 'w-' + o.item.id }, h('button.btn.small', { type: 'button', text: 'Tomorrow', 'data-fk': 'nm-' + o.item.id, onclick: () => toast('Moved to tomorrow', move(o)) }), h('button.btn.small.ghost', { type: 'button', text: 'Drop it', 'data-fk': 'nd-' + o.item.id, onclick: () => toast('Dropped', M.act({ do: 'drop', item: o.item.id, of: o.date })) }))]))) : null, h('p.help', { key: 'h', text: 'What you leave here waits on Today, under \u201cleft from earlier\u201d.' })) : null,
    part('How was the day?', 'mood', five(MOODS, fell, (n) => FACE + MOODS[n - 1][2], (n) => M.act({ do: 'mood', of: t, mood: n }), 'mood')), part('And your energy?', 'energy', five(ENERGY, energy, BAR, (n) => M.act({ do: 'energy', of: t, energy: n }), 'en')), journalLine(t),
    soon ? h('p.post', { key: 'soon', text: `Tomorrow starts with ${soon.name}, ${when(soon).toLowerCase().replace(/(am|pm)$/, (x) => x.toUpperCase())}` }) : null,
    h('button.add.wide', { type: 'button', key: 'go', 'data-fk': 'ni-go', onclick: () => { M.act({ do: 'down', of: t, yes: true }); cover('asleep'); } }, icon('moon'), h('span', { text: 'Good night' }))];
}
/* after Good night: nothing to do but sleep */
export function asleep() {
  const w = M.where(), next = D.addDays(w.day, 1), soon = dayFacts(next).l.beads.find((b) => b.task) || null;
  return [h('div.sleep', { key: 's' }, icon('moon'), h('h1', { tabindex: '-1', text: 'Sleep well' }), h('p', { text: soon ? `Tomorrow starts with ${soon.name}, ${when(soon)}.` : 'Tomorrow is still open.', dir: 'auto' }), w.next ? h('button.add', { type: 'button', 'data-fk': 'as-up', onclick: wake }, icon('today'), h('span', { text: 'Good morning' })) : null, h('button.btn.ghost', { type: 'button', text: 'I\u2019m still up', 'data-fk': 'as-still', onclick: () => { M.act({ do: 'down', of: w.day, yes: false }); cover(null); } }))];
}
