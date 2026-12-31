/* Today: what comes next, the whole day in order, habits and savings. The order and the rules are those of the PC. */
import { allowCard } from './connect.js';
import { h, icon, tick, many, upper } from '../kit.js';
import * as M from '../plan.js';
import D from '../shared/dates.js';
import * as F from '../shared/diet.js';
import { nums, SHORT } from '../shared/diet-words.js';
import { line, nextMeal, tasksOn, leftBefore, workoutOf, rested } from '../shared/day.js';
import { asked, offOn, offName, ofAmount, timesIn } from '../shared/habits.js';
import { areaOf, deadline, dueWords } from '../shared/tasks.js';
import { tally, rupees } from '../shared/savings.js';
import { mealTimes } from '../shared/rhythm.js';
import { ui, go, cover, wake, openSheet, closeSheet, toast, render } from '../app.js';
import { openItem, openHabit } from './item.js';
import { chooseMeal, listed } from './meals.js';
import { journalLine } from './line.js';

/* everything a day has, as every screen needs it */
export function dayFacts(day = M.today()) {
  const s = M.get(), t = M.today(), diet = !M.off('diet'), tasks = tasksOn(s.items, day), workout = M.off('workout') ? null : workoutOf(s.workout, day), free = diet && day === t && !M.off('workout') && rested(s.workout, day, { tasks, eve: F.slots(s.own).find((x) => x.id === 'evening').at, now: M.minute() }), v = diet ? F.read(s.diet, s.own, day, t, free) : null, slots = v ? mealTimes(v.slots, day, s.days).filter((x) => !x.skip || x.x) : null;
  const l = line({ day, tasks, meals: slots, workout, dues: s.items.filter((x) => x.due === day && !x.done), now: day === t ? M.minute() : null }), there = new Set(l.beads.filter((b) => b.task).map((b) => b.task.item.id));
  return { s, day, v, slots, tasks, workout, l, loose: tasks.filter((o) => !there.has(o.item.id)), left: leftBefore(s.items, t), saving: M.off('savings') ? null : tally(s.savings, t), habits: M.off('habits') ? [] : s.habits.filter((x) => asked(x, day, s.profile.weekStart)) };
}
export const flipTask = (o) => M.act({ do: 'task', item: o.item.id, of: o.date || M.today(), yes: !o.done });
const flipSaving = (sv) => M.act({ do: 'save', days: [M.today()], yes: !sv.done });
export const savingTick = (sv, fk, big) => { const b = tick(sv.done, `${rupees(sv.amount)} saved today`, fk, () => flipSaving(sv), big); if (!sv.started) b.disabled = true; return b; };
export const when = (b) => (b.part ? { any: 'Any time', day: 'Today' }[b.part] || upper(b.part) : M.time(b.at));

function press(b) { if (b.meal) { const x = M.get().diet[M.today()]?.meals[b.meal]; if (x) M.act({ do: 'eat', of: M.today(), slot: b.meal, yes: !x.eaten }); else chooseMeal(b.meal, M.today(), true); } else if (b.task) flipTask(b.task); else if (b.item) M.act({ do: 'task', item: b.item.id, of: b.item.date || M.today(), yes: true }); }
function open(b) { if (b.meal) chooseMeal(b.meal, M.today()); else if (b.task) openItem(b.task.item.id, b.task.date); else if (b.item) openItem(b.item.id, b.item.date || M.today()); else if (b.kind === 'workout') go('workout'); }
const mark = (b) => (b.kind === 'deadline' || b.due ? icon('flag') : b.kind === 'meal' ? icon('diet') : b.kind === 'workout' ? icon('workout') : null);
/* a workout without a task is ticked where its sets are */
const dot = (b, big) => (b.kind === 'workout' && !b.task ? h('span.tick.still' + (big ? '.big' : ''), { 'aria-hidden': 'true', 'aria-checked': String(b.done) }, icon(b.done ? 'check' : 'workout')) : tick(b.done, b.name + (b.kind === 'meal' ? ' eaten' : ''), 'lt-' + b.key, () => press(b), big));
const row = (b) => h('li.item' + (b.done ? '.done' : ''), { key: b.key }, dot(b), h('button.item-title' + (b.open ? '.open' : ''), { type: 'button', 'data-fk': 'ln-' + b.key, onclick: () => open(b) }, h('span', { text: b.open ? `${b.name}?` : b.name, dir: 'auto' }), b.more ? h('small', { text: b.more }) : null), h('span.item-when' + (b.kind === 'deadline' || b.due ? '.warn' : ''), null, mark(b), h('span', { text: when(b) })));
export const looseRow = (o, extra) => h('li.item' + (o.done ? '.done' : ''), { key: 't-' + o.item.id }, tick(o.done, o.item.title, 'lt-t-' + o.item.id, () => flipTask(o)), h('button.item-title', { type: 'button', 'data-fk': 'ln-t-' + o.item.id, onclick: () => openItem(o.item.id, o.date) }, h('span', { text: o.item.title, dir: 'auto' }), extra ? h('small', { text: extra }) : null));

/* the one thing that comes next, large */
function next(f) {
  const min = M.minute(), meal = f.slots && nextMeal(f.slots, min, !!f.workout?.done), ahead = f.l.beads.filter((b) => !b.done && b.kind !== 'deadline' && !(b.kind === 'workout' && !b.task && b.part) && (b.kind !== 'meal' || b.meal === meal?.id)), b = ahead.find((x) => x.at >= min - (x.kind === 'meal' ? 90 : 45)) || null, all = f.l.beads.length + f.loose.length; if (!b && !all) return h('section.panel.glass.next', { key: 'next' }, h('h2', { text: 'Nothing planned today' }), h('p.help', { text: 'What you add on your PC appears here.' }));
  if (!b) { const n = f.loose.filter((o) => !o.done).length + ahead.length; return h('section.panel.glass.next', { key: 'next' }, h('h2', { text: n ? 'Nothing with a time is left' : 'All done for today' }), n ? h('p.help', { text: `${many(n, 'thing')} still open below.` }) : null); }
  const away = b.at - min, x = b.meal && f.v.m[b.meal], it = b.task?.item, more = x ? x.what || nums(x) : b.kind === 'workout' && f.workout ? [it?.dur ? D.fmtDur(it.dur) : '', f.workout.name === b.name ? 'Press to log your sets' : f.workout.name].filter(Boolean).join(' \u00b7 ') : it ? [it.dur ? D.fmtDur(it.dur) : '', areaOf(f.s.own, it.area)?.name, it.note?.split('\n')[0]].filter(Boolean).join(' \u00b7 ') : '';
  return h('section.panel.glass.next', { key: 'next', 'aria-label': 'Next' }, h('div.head', null, h('h2', { text: b.meal ? (b.more || b.name) : 'Next' }), h('span.meta', { text: b.part ? when(b) : away > 90 ? when(b) : away > 0 ? `in ${away} min` : away > -5 ? 'now' : when(b) })),
    h('div.next-row', { key: 'n-' + b.key }, dot(b, true), h('button.next-name', { type: 'button', 'data-fk': 'nx', onclick: () => open(b) }, h('b', { text: b.open ? 'Not chosen yet' : b.name, dir: 'auto' }), b.open ? h('span', { text: listed(b.meal) ? 'Press to see what fits' : 'Press to add it' }) : more ? h('span', { text: more, dir: 'auto' }) : null)));
}
/* the whole day. What was done and over when the screen was opened is folded away, so what is left is near the thumb. What is ticked now stays where it is, or the rows would jump away under the thumb */
function whole(f) {
  const b = f.l.beads, cut = f.l.now ?? 0, was = (ui.open.over ||= new Set(b.slice(0, cut).filter((x) => x.done).map((x) => x.key))), over = b.slice(0, cut).filter((x) => x.done && was.has(x.key)), fold = over.length > 2 && !ui.open.done, rows = b.map((x) => (fold && over.includes(x) ? null : row(x))); if (f.l.now != null && b.length) rows.splice(cut, 0, h('li.nowline', { key: 'now' }, h('span', { text: 'Now' }), h('i'), h('span', { text: M.time(M.minute()) })));
  const n = f.tasks.length, done = f.tasks.filter((o) => o.done).length; if (!b.length && !n && !f.left.length) return null;
  return h('section.panel.glass', { key: 'day', 'aria-label': 'The whole day' }, h('div.head', null, h('h2', { text: 'Today' }), h('span.meta', { text: n ? `${done} of ${n} done` : '' })),
    over.length > 2 ? h('button.link.fold', { type: 'button', key: 'fold', 'data-fk': 'fold', 'aria-expanded': String(!fold), text: fold ? `${over.length} done before now` : 'Fold what is done', onclick: () => { ui.open.done = !ui.open.done; render(); } }) : null,
    h('ul.list', { key: 'l' }, rows), f.loose.length ? [h('h3.sub', { key: 'any', text: 'Any time today' }), h('ul.list', { key: 'a' }, f.loose.map((o) => looseRow(o)))] : null,
    f.left.length ? h('button.btn.wide', { type: 'button', key: 'left', 'data-fk': 'left', onclick: before }, h('span', { text: `${f.left.length + M.post().older} left from earlier` }), icon('right')) : null);
}
/* what was left on the days before */
const from = (day) => { const n = D.diffDays(day, M.today()); return n === 1 ? 'yesterday' : n < 7 ? D.DAY_NAMES[D.dow(day)] : D.label(day, null, { plain: true }).replace(/^\w+, /, ''); };
export const toDay = (it, to, said) => toast(said, M.act({ do: 'move', item: it.id, of: it.date, to }));
function before() {
  openSheet('Left from earlier', () => { const list = leftBefore(M.get().items, M.today()), t = M.today(), older = M.post().older; if (!list.length) return null;
    return [h('h2', { key: 't', text: 'Left from earlier' }), h('ul.list.late', { key: 'l' }, list.map((x) => { const o = { item: x, date: x.date, done: false }; const li = looseRow(o, from(x.end || x.date)); li.append(h('button.btn.small', { type: 'button', text: 'To today', 'data-fk': 'ca-' + x.id, 'aria-label': 'Move to today: ' + x.title, onclick: () => toDay(x, t, 'Moved to today') })); return li; })), older ? h('p.help', { key: 'o', text: `${many(older, 'older one')} ${older === 1 ? 'is' : 'are'} on your PC.` }) : null, h('button.btn.wide', { type: 'button', key: 'x', text: 'Close', onclick: closeSheet })]; });
}
/* deadlines of the next days that run short */
function soon(f) {
  const list = f.s.items.filter((x) => x.due !== f.day && !x.done && deadline(x, f.day)?.short).sort((a, b) => (a.due < b.due ? -1 : 1)); if (!list.length) return null;
  return h('section.panel.glass', { key: 'soon' }, h('div.head', null, h('h2', { text: 'Deadlines' })), h('ul.list', null, list.map((x) => h('li.item', { key: x.id }, icon('flag'), h('button.item-title', { type: 'button', 'data-fk': 'so-' + x.id, onclick: () => openItem(x.id, x.date || f.day) }, h('span', { text: x.title, dir: 'auto' })), h('span.item-when.warn', { text: dueWords(deadline(x, f.day), f.day, M.clock()).replace(/^due /, '') })))));
}
const said = (x, f) => (x.amount ? ofAmount(x, f.day) : x.week ? `${timesIn(x, D.startOfWeek(f.day, f.s.profile.weekStart))} of ${x.week} this week` : '');
const habits = (f) => { const off = offOn(f.s.days, f.day); return f.habits.length ? h('section.panel.glass', { key: 'habits' }, h('div.head', null, h('h2', { text: 'Habits' }), h('span.meta', { text: off ? offName(off) : `${f.habits.filter((x) => x.log[f.day]).length} of ${f.habits.length}` })), h('ul.list', null, f.habits.map((x) => h('li.item' + (x.log[f.day] ? '.done' : ''), { key: x.id }, tick(x.log[f.day], x.name, 'hb-' + x.id, () => M.act({ do: 'habit', habit: x.id, of: f.day, yes: !x.log[f.day] })), x.amount ? h('button.item-title', { type: 'button', 'data-fk': 'ho-' + x.id, onclick: () => openHabit(x.id, f.day) }, h('span', { text: x.name, dir: 'auto' })) : h('span.item-title', { text: x.name, dir: 'auto' }), said(x, f) ? h('span.item-when', { text: said(x, f) }) : null)))) : null; };
function saving(f) {
  const s = f.saving; if (!s) return null;
  return h('section.panel.glass.saverow', { key: 'saving' }, savingTick(s, 'sv', true), h('button.item-title', { type: 'button', 'data-fk': 'svgo', onclick: () => go('savings') }, h('b', { text: rupees(s.amount) }), h('span', { text: !s.started ? 'Starts on January 1' : s.done ? 'saved today' : 'to save today' })), s.owed.length ? h('span.item-when', { text: `${many(s.owed.length, 'day')} owed` }) : null);
}
/* how old the plan is, said only when it matters */
export function post() {
  const p = M.post(), n = p.waiting, ago = Math.round((Date.now() - p.made) / 6e4), day = D.fromDate(new Date(p.made)), at = `${D.label(day, D.fromDate(M.now())).toLowerCase()}, ${M.time(new Date(p.made).getHours() * 60 + new Date(p.made).getMinutes())}`;
  if (p.trouble === 'keep') return h('p.post.warn', { key: 'post', text: 'This phone could not keep your last tick. Close the planner and open it again.' });
  if (p.over || p.near) return h('p.post.warn', { key: 'post', text: p.over ? 'The plan on this phone has ended. Switch your PC on, so it can send the next days.' : `The plan on this phone goes to ${D.label(p.to, M.today()).toLowerCase()}. It needs your PC again soon.` });
  if (n && p.trouble) return h('p.post', { key: 'post', text: `${many(n, 'tick')} kept on this phone. ${n === 1 ? 'It goes' : 'They go'} to your PC when there is a connection.` });
  return h('p.post', { key: 'post', text: ago < 2 ? 'Up to date' : `Plan from your PC, ${at}` });
}
function hello(w) {
  if (w.is === 'morning') return h('section.panel.glass.hello', { key: 'hello' }, h('button.add', { type: 'button', 'data-fk': 'morning', onclick: wake }, icon('today'), h('span', { text: 'Good morning' })), h('p.help', { text: 'Starts your day, and your meals follow it.' }));
  if (w.is === 'evening') return h('section.panel.glass.hello.eve', { key: 'hello' }, h('button.btn', { type: 'button', 'data-fk': 'night', onclick: () => cover('night') }, icon('moon'), h('span', { text: 'Good night' })), h('p.help', { text: 'What is done, what moves on, and how the day felt.' }));
  return null;
}
export function today() {
  const w = M.where(), f = dayFacts(w.day), n = M.now().getHours(), name = f.s.profile.name, a = f.v && F.advice(f.v, f.s.own)[0];
  return [h('header.top', { key: 'top' }, h('p', { text: D.label(w.day, null, { plain: true, long: true }) }), h('h1', { text: `Good ${n >= 6 && n < 12 ? 'morning' : n >= 12 && n < 18 ? 'afternoon' : 'evening'}${name ? ', ' + name : ''}`, dir: 'auto' })), hello(w), next(f), whole(f),
    a && a.id !== 'swap' ? h('button.panel.glass.advice-row', { type: 'button', key: 'advice', 'data-fk': 'advice', onclick: () => go('diet') }, icon('diet'), h('span', { text: SHORT(a, f.v) }), icon('right')) : null, soon(f), habits(f), saving(f), journalLine(f.day), allowCard(), post()];
}
