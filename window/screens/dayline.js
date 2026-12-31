/* On Today: the day in one line, over the picture, from the first thing to the last. Every tick here is the tick of the task or the meal itself. The order is made in shared/day.js. */
import { line, workoutOf } from '/shared/day.js';
import * as T from '/shared/tasks.js';
const { app: A, store: S, dates: D } = window.WP, { h, icon, ui } = A, upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const KIND = { meal: 'diet', workout: 'workout', deadline: 'flag', event: 'week' }, PART = { any: 'Any time', day: 'Today' };

/* the workout of a day: what is planned, or what was done. at: when its last set was done */
A.workoutOn = (day) => (A.on('workout') ? workoutOf(S.get().workout, day) : null);

let box = null, moved = null;   /* moved: where it was put by itself; once a person scrolls, it stays there until the next day */
function bead(b, day, before) {
  const t = b.task, when = b.part ? PART[b.part] || upper(b.part) : D.fmtTime(b.at % 1440, A.profile().clock), k = b.key, open = function () { if (b.meal) A.meals.choose(this, day, b.meal); else if (t) A.editItem(t.item.id, t.date); else if (b.item) A.editItem(b.item.id, b.item.date); else A.go('workout'); };
  const flip = function () { if (b.meal) { const v = A.meals.read(day).m[b.meal]; if (v) A.meals.tick(day, b.meal, v); else A.meals.choose(this, day, b.meal, true); } else if (t) A.act.toggle(t.item.id, t.date); else if (b.item) A.act.toggle(b.item.id, b.item.date); else A.go('workout'); };
  const live = !b.done && before && b.dur && b.at + b.dur > A.nowMin();
  return h('li.bead' + (b.done ? '.done' : '') + (before ? '.past' : '') + (b.open ? '.open' : '') + (live ? '.live' : ''), { key: k },
    h('span.bead-when' + (b.kind === 'deadline' || b.due ? '.warn' : ''), null, KIND[b.kind] ? icon(b.due ? 'flag' : KIND[b.kind]) : b.due ? icon('flag') : null, h('span', { text: when })),
    b.kind === 'workout' && !t ? h('button.tick.go', { type: 'button', 'aria-label': `Open the workout ${b.name}`, 'data-fk': 'lt-' + k, 'aria-checked': String(b.done), onclick: flip }, icon(b.done ? 'check' : 'right')) : h('button.tick', { type: 'button', role: 'checkbox', 'aria-checked': String(b.done), 'aria-label': b.name, 'data-fk': 'lt-' + k, onclick: flip }, icon('check')),
    h('button.bead-name', { type: 'button', 'data-fk': 'ln-' + k, title: b.more ? `${b.name}, ${b.more}` : b.name, dir: 'auto', onclick: open }, h('span', { text: b.open ? `${b.name}?` : b.name }), b.more ? h('small', { text: b.more }) : null));
}
const now = () => h('li.beadnow', { key: 'now', 'aria-label': 'Now' }, h('span', { text: 'Now' }), h('i'), h('span', { text: D.fmtTime(A.nowMin() % 1440, A.profile().clock) }));
/* deadlines of the next days that are not on the line of today */
function soon() {
  const t = A.today(), list = T.running(S.get().items, t).filter((x) => x.due !== t && A.task.shown(x)); if (!list.length || ui.day) return null; const x = list[0], d = T.deadline(x, t);
  return h('button.soon', { type: 'button', 'data-fk': 'soon', title: list.map((y) => `${y.title}: ${T.dueWords(T.deadline(y, t), t, A.profile().clock)}`).join('\n'), onclick: function () { if (list.length === 1) { A.editItem(x.id, x.date); return; } A.panel(this, 'Deadlines', () => [h('h3', { key: 't', text: 'Running short' }), h('div.poplist', { key: 'l' }, list.map((y) => h('button.poprow', { type: 'button', key: y.id, 'data-fk': 'so-' + y.id, onclick: () => { A.closePop(); A.editItem(y.id, y.date); } }, h('span', { text: y.title, dir: 'auto' }), h('i', { text: T.dueWords(T.deadline(y, t), t, A.profile().clock) }))))]); } },
    icon('flag'), h('b', { text: x.title, dir: 'auto' }), h('span', { text: T.dueWords(d, t, A.profile().clock) + (list.length > 1 ? `, and ${list.length - 1} more` : '') }));
}
A.drawDayline = (root) => {
  const day = ui.day || A.today(), today = day === A.today(), dues = S.get().items.filter((x) => x.due === day && !x.done && A.task.shown(x));
  const l = line({ day, tasks: A.occurrences(day), meals: A.meals.on() ? A.meals.read(day).slots : null, workout: A.workoutOn(day), dues, now: today ? A.nowMin() : null });
  if (!box || box.parentNode !== root) { box = h('section.dayline', { 'data-new': '', 'aria-label': 'The day in one line' }); root.insertBefore(box, root.querySelector('.shelf')); moved = null; }
  box.hidden = !l.beads.length; const kids = l.beads.map((b, i) => bead(b, day, l.now != null && i < l.now)); if (l.now != null) kids.splice(l.now, 0, now());
  A.patch(box, h('div.dayline-top', { key: 'top' }, today ? soon() : h('span.dim', { text: D.label(day, A.today(), { long: true }) }), h('span.grow'), h('div.dayline-ways', { hidden: true }, h('button.icon-btn.small', { type: 'button', 'aria-label': 'Earlier', 'data-fk': 'dl-back', onclick: () => slide(-1) }, icon('left')), h('button.icon-btn.small', { type: 'button', 'aria-label': 'Later in the day', 'data-fk': 'dl-on', onclick: () => slide(1) }, icon('right')))),
    h('ol.beads', { key: 'beads', onscroll: ends, onwheel(e) { if (!e.deltaX && this.scrollWidth > this.clientWidth) { this.scrollLeft += e.deltaY; e.preventDefault(); } } }, kids));
  if (!box.hidden) place(day);
};
const beads = () => box?.querySelector('.beads'), slide = (by) => beads().scrollBy({ left: by * beads().clientWidth * 0.7, behavior: 'smooth' });
/* what is next stands near the left, with one thing before it, until the person moves the line */
function place(day) {
  const el = beads(), at = el.querySelector('.beadnow'); if (!moved || moved.day !== day || Math.abs(el.scrollLeft - moved.x) < 3) { const before = at?.previousElementSibling; /* clear of the soft edge */ el.scrollLeft = before ? before.offsetLeft - el.offsetLeft - 3.2 * parseFloat(getComputedStyle(document.documentElement).fontSize) : 0; moved = { day, x: el.scrollLeft }; } ends();
}
function ends() { const el = beads(); if (!el) return; const more = el.scrollWidth - el.clientWidth > 2, a = more && el.scrollLeft > 2, z = more && el.scrollLeft < el.scrollWidth - el.clientWidth - 2; el.classList.toggle('more-a', a); el.classList.toggle('more-z', z); const w = box.querySelector('.dayline-ways'); w.hidden = !more; w.children[0].disabled = !a; w.children[1].disabled = !z; }
addEventListener('resize', () => { if (box?.isConnected && !box.hidden) { moved = null; place(ui.day || A.today()); } });
