/* On Today: the cards of the Windows app, in the free place at the top right, so nothing else moves. Which ones come forward follows the day:
   planning the meals in the morning, the next meal through the day, and before sleep what is still open and what tomorrow brings. */
import { partOf, nextMeal } from '/shared/day.js';
import { optionsOf } from '/shared/diet.js';
const { app: A, store: S, dates: D } = window.WP, { h, icon, ui } = A, at = (m) => D.fmtTime(m, A.profile().clock), many = (n, word) => `${A.num(n)} ${word}${n === 1 ? '' : 's'}`;
const head = (title, fk, go, meta) => h('div.head', null, h('h2', null, h('button.headlink', { type: 'button', text: title, 'data-fk': fk, onclick: go })), h('span.meta', null, meta));

/* the next meal, large, with what the day has so far */
function meal() {
  const t = A.today(), v = A.meals.read(), w = A.workoutOn(t), n = nextMeal(v.slots, A.nowMin(), !!w?.done), go = () => { ui.dietDay = null; A.go('diet'); }; if (!n) return A.mealsCard();
  const x = n.x, a = A.meals.advice(v)[0], tip = !x && A.meals.best(v, n.id), left = v.goal?.kcal ? v.goal.kcal[0] - v.eaten.kcal : null;
  return h('section.panel.glass.lens.tmeals.next', { key: 'meals', 'aria-label': 'Next meal', onclick: (e) => { if (!e.target.closest('button')) go(); } }, head(n.name, 'mlgo', go, at(n.at)),
    h('div.meal-next', { key: 'n-' + n.id }, h('button.tick.big', { type: 'button', role: 'checkbox', 'aria-checked': 'false', 'aria-label': x ? `${x.name} eaten` : `${n.name} eaten: choose what it was`, 'data-fk': 'mt-' + n.id, onclick() { if (x) A.meals.tick(t, n.id, x); else A.meals.choose(this, t, n.id, true); } }, icon('check')),
      h('button.meal-big', { type: 'button', 'data-fk': 'mc-' + n.id, title: x ? 'Choose another' : `Choose ${n.name.toLowerCase()}`, dir: 'auto', onclick() { A.meals.choose(this, t, n.id); } }, h('b', { text: x ? x.name : 'Not chosen yet' }), h('span', { text: x ? x.what || A.meals.nums(x) : optionsOf(S.get().own, n.id).length ? 'Press to see what fits' : 'Press to add it' }))),
    h('div.meal-foot', { key: 'f' }, x && a && a.id !== 'swap' ? A.meals.why(a, v) : tip ? h('button.link', { type: 'button', text: `Fits: ${tip.name}`, title: `${tip.name}, ${A.meals.nums(tip)}: it fits what you chose today`, 'data-fk': 'ml-tip', onclick: () => A.meals.pick(t, n.id, tip) }) : h('span', { text: x ? A.meals.nums(x) : '' }), h('span.eaten', { text: v.eaten.kcal ? `${v.unknown.length ? 'at least ' : ''}${A.num(v.eaten.kcal)} kcal eaten` : left == null ? '' : `${A.num(left)} kcal to eat` })));
}

/* before sleep: what one more minute can still settle */
function night() {
  const t = A.today(), s = S.get(), rows = [], v = A.meals.on() && A.meals.read(), habits = A.on('habits') ? s.habits.filter((x) => (A.habit.due(x, t) && !x.week) || x.log[t]) : [], left = habits.filter((x) => !x.log[t]), words = s.journal[t], row = (key, done, text, meta, press) => rows.push(h('li.item' + (done ? '.done' : ''), { key }, press.tick ? h('button.tick', { type: 'button', role: 'checkbox', 'aria-checked': String(done), 'aria-label': text, 'data-fk': 'ng-' + key, onclick: press.tick }, icon('check')) : h('span.tick', { 'aria-checked': String(done), 'aria-hidden': 'true' }, icon('check')), h('button.item-title', { type: 'button', text, dir: 'auto', 'data-fk': 'ngo-' + key, onclick: press.go }), h('span.item-when', { text: meta })));
  const save = A.seen('savings') && A.savingToday(); if (save) row('save', save.done, `${A.rupees(save.amount)} for today`, save.done ? 'saved' : '', { tick: save.flip, go: () => A.go('savings') });
  if (v) { const open = v.slots.filter((x) => !x.x?.eaten).length; row('meals', !open, open ? `${many(open, 'meal')} to tick` : A.meals.stands(v), v.eaten.kcal ? `${A.num(v.eaten.kcal)} kcal` : '', { go: () => { ui.dietDay = null; A.go('diet'); } }); }
  if (habits.length) row('habits', !left.length, left.length === 1 ? left[0].name : left.length ? `${many(left.length, 'habit')} left` : 'Habits', `${habits.length - left.length} of ${habits.length}`, { tick: left.length === 1 ? () => A.act.toggleHabit(left[0].id, t) : null, go: () => A.go('habits') });
  if (A.seen('journal')) row('journal', !!(words && (words.text || words.mood)), words && (words.text || words.mood) ? 'Journal' : 'A line about today', words && (words.text || words.mood) ? 'written' : '', { go: () => A.go('journal') });
  const rv = A.reviewWaits?.(); if (rv) row('review', false, 'Weekly review', 'ready', { go: rv.go });
  return rows.length ? h('section.panel.glass.lens.tmeals.tnight', { key: 'night', 'aria-label': 'Before you sleep' }, h('div.head', null, h('h2', { text: 'Before you sleep' })), h('ul.list', { key: 'l' }, rows)) : null;
}
function tomorrow() {
  const d = D.addDays(A.today(), 1), list = A.occurrences(d), timed = list.filter((o) => A.timeOn(o.item, d) != null), first = [...timed, ...list.filter((o) => !timed.includes(o))].slice(0, 3), w = A.workoutOn(d), go = () => { ui.day = d; A.render(); };
  return h('section.panel.glass.lens.tsaving.ttomorrow', { key: 'tomorrow', 'aria-label': 'Tomorrow', onclick: (e) => { if (!e.target.closest('button')) go(); } }, head('Tomorrow', 'tmgo', go, list.length ? many(list.length, 'thing') : ''),
    first.length ? h('ul.list', { key: 'l' }, first.map((o) => h('li.item', { key: o.item.id }, h('button.item-title', { type: 'button', text: o.item.title, title: o.item.title, dir: 'auto', 'data-fk': 'tm-' + o.item.id, onclick: () => A.editItem(o.item.id, d) }), h('span.item-when', { text: A.timeOn(o.item, d) == null ? '' : at(A.timeOn(o.item, d)) })))) : h('p.dim', { key: 'none', text: 'Nothing planned yet.' }),
    h('div.save-foot', { key: 'f' }, h('span', { text: w ? w.name : '' }), A.meals.on() ? h('button.link', { type: 'button', text: 'Plan the meals', 'data-fk': 'tm-meals', onclick: () => { ui.dietDay = d; A.go('diet'); } }) : null));
}
/* without the savings card a budget that is nearly used up still gets its word */
function budget() { const w = A.moneyWarning(), go = () => A.go('money'); return w && h('section.panel.glass.lens.tsaving', { key: 'budget', 'aria-label': 'Budget', onclick: (e) => { if (!e.target.closest('button')) go(); } }, head('Budget', 'bugo', go), w); }
const cards = () => { const part = partOf(A.nowMin()); return part === 'night' ? [night(), tomorrow()] : [A.meals.on() ? (part === 'morning' ? A.mealsCard() : meal()) : null, !A.on('savings') ? budget() : A.shut('savings') ? A.closedCard() : A.savingsCard()]; };
A.drawExtras = (root) => {
  let box = root.querySelector(':scope > .extras'); if (!box) { box = h('div.extras', { 'data-new': '' }); root.insertBefore(box, root.querySelector('.shelf')); }
  const list = cards().filter(Boolean), kinds = list.map((x) => x._k).join(); A.patch(box, list); box.hidden = !list.length; box.dataset.n = list.length; if (box.seen !== kinds) { box.seen = kinds; WP.glass.refresh(); }
  A.drawDayline(root); A.trim(root);
};
