/* The diet plan: its own screen, its card on Today, and the small window where a meal is chosen. The sums are in shared/diet.js, the meals in shared/meals.js, the food rules in shared/food-rules.js. */
import * as F from '/shared/diet.js';
import { nums, stands, SAY, WHY, SHORT, number } from '/shared/diet-words.js';
const { app: A, store: S, dates: D } = window.WP, { h, icon, ui } = A, $ = (id) => document.getElementById(id);
const own = () => S.get().own, days = () => S.get().diet, SLOT = Object.fromEntries(F.SLOTS.map((s) => [s.id, s])), low = (id) => SLOT[id].name.toLowerCase();
const read = (day = A.today()) => F.read(days(), own(), day, A.today(), A.isRested(day)), and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`), upper = (s) => s.charAt(0).toUpperCase() + s.slice(1), at = (m) => D.fmtTime(m, A.profile().clock);

/* ---- what can be done. Every step can be taken back ---- */
const change = (f, said) => { const undo = A.change((s) => f(s.diet, S.plain(s.own))); if (said && undo) A.toast(said, undo); return undo; };
const pick = (day, slot, o, eaten) => change((d, w) => { F.choose(d, day, slot, o); if (eaten) F.eat(d, w, day, slot, true); }, `${o.name} for ${low(slot)}`);
const tick = (day, slot, x) => change((d, w) => F.eat(d, w, day, slot, !x.eaten));
const leave = (day, slot, x) => change((d) => F.leave(d, day, slot), `${x.name} taken off`);
function act(day, a) {
  if (a.put) return pick(day, a.slot, a.put); if (a.bread) return change((d) => F.bread(d, day, a.slot, a.bread), `With ${a.bread}`);
  return change((d) => F.other(d, day, null, { ...a.add, eaten: false }, S.uid()), `${a.add.name} added`);
}
const label = (a, x) => (x.bread ? upper(x.bread) : x.add ? x.add.name : a.id === 'swap' || a.do.length > 1 ? `${x.put.name} for ${low(x.slot)}` : `${x.put.name} instead`);
const ways = (day, a, fk) => a.do.map((x, i) => h('button.btn.small', { type: 'button', key: `${a.id}${a.slot || ''}${i}`, text: label(a, x), 'data-fk': `${fk}-${a.id}-${i}`, onclick: () => act(day, x) }));

/* ---- food that is not on the plan. slot: in place of that meal; without one it is something extra ---- */
let typed = null;   /* what is being typed, so nothing is lost when the planner is redrawn */
function foodForm(day, slot, eaten, close) {
  const f = typed ||= { name: '', kcal: '', protein: '' }, box = (k, name, more) => h('input.field', { type: 'text', value: f[k], 'aria-label': name, placeholder: name, 'data-fk': 'food-' + k, 'data-draft': true, autocomplete: 'off', oninput() { f[k] = this.value; delete f.wrong; }, ...more });
  const save = (e) => { e.preventDefault(); const kcal = number(f.kcal), protein = number(f.protein), name = f.name.trim(); f.wrong = !name ? 'name' : Number.isNaN(kcal) || kcal > 9999 ? 'kcal' : Number.isNaN(protein) || protein > 999 ? 'protein' : null; if (f.wrong) { A.popRedraw(); document.querySelector(`[data-fk="food-${f.wrong}"]`)?.focus(); return; }
    typed = null; close(); const known = kcal != null && protein != null; change((d) => F.other(d, day, slot, { name, kcal, protein, eaten }, S.uid()), `${name} ${slot ? 'for ' + low(slot) : 'added'}${known ? '' : '. Without its numbers the day is not complete'}`); };
  return h('form.food', { key: 'food', onsubmit: save }, box('name', 'What it is', { maxlength: 120, dir: 'auto', 'data-first': '', enterkeyhint: 'next' }), h('div.food-nums', null, box('kcal', 'Calories', { inputmode: 'decimal', maxlength: 12 }), box('protein', 'Protein, g', { inputmode: 'decimal', maxlength: 12 })),
    h('p.help' + (f.wrong ? '.warn' : ''), { 'aria-live': 'polite', text: f.wrong === 'name' ? 'Type what it is.' : f.wrong ? `That is not a number of ${f.wrong === 'kcal' ? 'calories' : 'grams'}.` : 'If you don\u2019t know the numbers, leave them empty.' }), h('div.pop-foot', null, h('button.btn.solid', { type: 'submit', text: 'Add', 'data-fk': 'food-ok' })));
}
const addFood = (anchor, day, slot, eaten) => { typed = null; A.panel(anchor, 'Other food', () => [h('h3', { key: 't', text: slot ? `Other food for ${low(slot)}` : 'Something extra' }), foodForm(day, slot, eaten, () => A.closePop(true))]); };

/* where no meals are listed yet */
const none = (slot, tag) => (F.optionsOf(own(), slot).length ? null : h(tag + '.no-meals', { key: 'none' }, h('p.help', { text: 'No meals here yet.' }), h('button.btn.small', { type: 'button', text: 'Add your meals', 'data-fk': 'no-' + slot, onclick() { A.closePop(); A.editMeals(slot); } })));

/* the small window with the options of one meal, on Today. eaten: it was opened with the tick, so what is chosen is eaten */
function choose(anchor, day, slot, eaten) {
  typed = null; let other = false;
  A.panel(anchor, SLOT[slot].name, () => {
    const v = read(day), x = v.m[slot], s = v.slots.find((y) => y.id === slot);
    return [h('h3', { key: 't' }, SLOT[slot].name, h('span.dim', { text: ' ' + at(s.at) })), other ? foodForm(day, slot, eaten || !!x?.eaten || day < A.today(), () => A.closePop(true)) : h('div.poplist.meals', { key: 'l' }, none(slot, 'div'), F.optionsOf(own(), slot).map((o) => { const w = F.would(v, slot, o), on = x?.id === o.id; return h('button.poprow' + (on ? '.sel' : ''), { type: 'button', key: o.id, 'aria-pressed': String(on), 'data-fk': 'meal-' + o.id, onclick() { A.closePop(true); if (!on) pick(day, slot, o, eaten); else if (eaten && !x.eaten) tick(day, slot, x); } }, h('span', { text: o.name, dir: 'auto' }), h('i', { text: nums(o) }), w.breaks.length ? h('small.warn', { text: WHY[w.breaks[0]](slot) }) : w.on ? h('small.good', { text: 'puts the day on target' }) : null); })),
      other ? null : h('div.pop-foot', { key: 'f' }, h('button.btn.small.ghost', { type: 'button', text: 'Other food', 'data-fk': 'meal-other', onclick() { other = true; A.popRedraw(); document.querySelector('[data-fk="food-name"]')?.focus(); } }), x ? h('button.btn.small.ghost', { type: 'button', text: 'Take it off', 'data-fk': 'meal-off', onclick() { A.closePop(true); leave(day, slot, x); } }) : null)];
  });
}
const mealTick = (day, slot, x, fk) => h('button.tick', { type: 'button', role: 'checkbox', 'aria-checked': String(!!x?.eaten), 'aria-label': x ? `${x.name} eaten` : `${SLOT[slot].name} eaten: choose what it was`, 'data-fk': fk, onclick(e) { e.stopPropagation(); if (x) tick(day, slot, x); else choose(this, day, slot, true); } }, icon('check'));

/* ---- on Today ---- */
const why = (a, v) => h('button.link.warn', { type: 'button', text: SHORT(a, v), title: SAY[a.id](a), 'data-fk': 'ml-why', onclick() { fix(this); } });
function card() {
  const v = read(), t = A.today(), go = () => { ui.dietDay = null; A.go('diet'); }, a = F.advice(v, own())[0], rule = v.rules.length > 0;
  return h('section.panel.glass.lens.tmeals', { key: 'meals', 'aria-label': 'Meals', onclick: (e) => { if (!e.target.closest('button')) go(); } },
    h('div.head', null, h('h2', null, h('button.headlink', { type: 'button', text: 'Meals', 'data-fk': 'mlgo', onclick: go })), h('span.meta' + (v.state === 'on' && !rule ? '.good' : ''), { text: v.state === 'empty' ? '' : `${A.num(v.total.kcal)} kcal \u00b7 ${A.num(v.total.protein)} g` })),
    h('ul.list', { key: 'l' }, v.slots.map(({ id, x, at: m }) => h('li.item' + (x?.eaten ? '.done' : ''), { key: id }, mealTick(t, id, x, 'mt-' + id), h('button.item-title' + (x ? '' : '.open'), { type: 'button', text: x ? x.name : SLOT[id].name, title: x ? `${SLOT[id].name}: ${x.name}, ${nums(x)}` : `Choose ${low(id)}`, dir: 'auto', 'data-fk': 'mc-' + id, onclick() { choose(this, t, id); } }), h('span.item-when', { text: at(m) })))),
    h('div.meal-foot', { key: 'f' }, a && a.id !== 'swap' ? [why(a, v)] : h('span' + (v.state === 'on' ? '.good' : ''), { text: stands(v), title: stands(v) }),
      v.state === 'empty' && F.meals(own()).some((o) => o.top) ? h('button.link', { type: 'button', text: 'My top picks', 'data-fk': 'ml-top', onclick: () => top(t) }) : null));
}
const top = (day) => change((d, w) => F.topPicks(d, w, day), 'Your top picks are in the plan');
/* what is wrong, and what to press, from the card */
const fix = (anchor) => A.panel(anchor, 'What to change', () => { const v = read(), l = F.advice(v, own()); if (!l.length) setTimeout(() => A.closePop(true)); return l.map((a) => h('div.advice', { key: a.id + (a.slot || '') }, h('p', { text: SAY[a.id](a) }), h('div.advice-ways', null, ways(v.day, a, 'fx')))); });
A.mealsCard = card; A.dietIn = (start) => (A.on('diet') ? F.week(days(), own(), start, A.today()) : { days: 0, on: 0 }); A.meals = { on: () => A.on('diet'), read, choose, tick, pick, stands, nums, why, best: (v, slot) => F.better(v, own(), slot), advice: (v) => F.advice(v, own()), say: (a) => SAY[a.id](a), ways, slot: SLOT };

/* ---- its own screen ---- */
const shown = () => ui.dietDay || A.today(), show = (d) => { ui.dietDay = d === A.today() ? null : d; A.closePop(); A.render(); };
function option(v, s, o) {
  const on = s.x?.id === o.id, w = !v.past && !on ? F.would(v, s.id, o) : { breaks: [] }, x = on ? s.x : o;
  return h('li.meal' + (on ? '.on' : '') + (on && x.eaten ? '.eaten' : ''), { key: o.id },
    on ? mealTick(v.day, s.id, s.x, 'de-' + s.id) : null,
    h('button.meal-main', { type: 'button', 'aria-pressed': String(on), 'data-fk': 'dm-' + o.id, title: on ? '' : `Choose ${o.name}`, onclick: () => { if (!on) pick(v.day, s.id, o, v.past); } }, h('b', { dir: 'auto' }, x.name, o.top ? h('i.star', { title: 'Top pick', 'aria-label': 'Top pick' }) : null), o.what ? h('span.mealin', { text: o.what, dir: 'auto' }) : null, h('span.nums', { text: nums(x) + (on && x.bread ? `, with ${x.bread}` : '') }),
      w.breaks.length ? h('span.warn', { text: WHY[w.breaks[0]](s.id) }) : w.on ? h('span.good', { text: 'puts the day on target' }) : null),
    on ? h('button.icon-btn.small', { type: 'button', 'aria-label': `Take ${x.name} off`, title: 'Take it off', 'data-fk': 'dx-' + s.id, onclick: () => leave(v.day, s.id, x) }, icon('x')) : null);
}
function column(v, s) {
  const x = s.x, typedFood = x && !F.optionsOf(own(), s.id).some((o) => o.id === x.id);
  return h('div.mealcol' + (x?.eaten ? '.eaten' : ''), { key: s.id, role: 'group', 'aria-label': s.name },
    h('div.mealhead', null, h('h2', { text: s.name }), h('span.meta', { text: at(s.at) }), h('span.dim', { text: SLOT[s.id].aim })),
    h('ul.mealopts', { 'data-sk': 'mo-' + s.id }, typedFood ? h('li.meal.on' + (x.eaten ? '.eaten' : ''), { key: 'typed' }, mealTick(v.day, s.id, x, 'de-' + s.id), h('div.meal-main', null, h('b', { text: x.name, dir: 'auto' }), h('span.nums' + (x.kcal == null || x.protein == null ? '.warn' : ''), { text: nums(x) })), h('button.icon-btn.small', { type: 'button', 'aria-label': `Take ${x.name} off`, title: 'Take it off', 'data-fk': 'dx-' + s.id, onclick: () => leave(v.day, s.id, x) }, icon('x'))) : null,
      none(s.id, 'li'), F.optionsOf(own(), s.id).map((o) => option(v, s, o)), h('li', { key: 'other' }, h('button.btn.small.ghost.meal-other', { type: 'button', text: 'Other food', 'data-fk': 'do-' + s.id, onclick() { addFood(this, v.day, s.id, v.past || !!x?.eaten || (v.day === A.today() && A.nowMin() >= s.at - 60)); } }))));
}
/* how much of the target is planned and eaten. The marked part is where the target is. Without a target only the numbers stand there */
function meter(name, unit, total, eaten, goal) {
  const had = h('span.dim', { text: eaten ? `${A.num(eaten)} eaten` : 'nothing eaten yet' }), head = (more) => h('div.meter-top', null, h('b', { text: A.num(total) }), h('span', { text: unit === 'g' ? 'g protein' : 'kcal' }), more); if (!goal) return h('div.meter', { key: name }, head(null), had); const [lo, hi] = goal;
  const max = Math.max(hi * 1.25, total * 1.02), pc = (n) => Math.min(100, (n / max) * 100).toFixed(2) + '%', fine = total >= lo - (unit === 'g' ? F.ROOM.protein : F.ROOM.kcal) && total <= hi + (unit === 'g' ? F.ROOM.protein : F.ROOM.kcal);
  return h('div.meter' + (fine ? '.fine' : ''), { key: name }, head(h('span.meta', { text: `${A.num(lo)}\u2013${A.num(hi)}` })), h('div.meter-bar', { role: 'img', 'aria-label': `${A.num(eaten)} ${unit} eaten, ${A.num(total)} with what is planned. The target is ${A.num(lo)} to ${A.num(hi)}`, style: `--lo:${pc(lo)};--hi:${pc(hi)};--all:${pc(total)};--had:${pc(eaten)}` }, h('i.goal'), h('i.all'), h('i.had')), had);
}
function side(v) {
  const list = F.advice(v, own()), first = F.weekOf(v.day), t = A.today();
  return h('section.panel.glass.lens.mealday', { 'aria-label': 'The day in numbers' },
    h('div.head', { key: 'h' }, h('h2', { text: 'Day total' })), h('p.stands' + (v.state === 'on' && !v.rules.length ? '.good' : v.state === 'incomplete' ? '.warn' : ''), { key: 's', text: stands(v), 'aria-live': 'polite' }),
    meter('kcal', 'kcal', v.total.kcal, v.eaten.kcal, v.goal?.kcal), meter('protein', 'g', v.total.protein, v.eaten.protein, v.goal?.protein),
    list.map((a) => h('div.advice' + (a.id === 'swap' ? '' : '.warn'), { key: 'ad-' + a.id + (a.slot || '') }, h('p', { text: SAY[a.id](a) }), h('div.advice-ways', null, ways(v.day, a, 'ad')))),
    h('div.extra', { key: 'more' }, v.more.length ? h('ul.list', null, v.more.map((x) => h('li.item' + (x.eaten ? '.done' : ''), { key: x.key }, h('button.tick', { type: 'button', role: 'checkbox', 'aria-checked': String(!!x.eaten), 'aria-label': `${x.name} eaten`, 'data-fk': 'dq-' + x.key, onclick: () => change((d) => { const y = d[v.day].more.find((z) => z.key === x.key); y.eaten = !y.eaten; }) }, icon('check')), h('span.item-title', { text: x.name, dir: 'auto' }), h('span.item-when' + (x.kcal == null || x.protein == null ? '.warn' : ''), { text: x.kcal == null && x.protein == null ? '?' : nums(x) }), h('button.icon-btn.small', { type: 'button', 'aria-label': `Remove ${x.name}`, title: 'Remove', 'data-fk': 'dr-' + x.key, onclick: () => change((d) => F.dropMore(d, v.day, x.key), `${x.name} removed`) }, icon('x'))))) : null,
      h('button.btn.small', { type: 'button', text: 'Add something extra', 'data-fk': 'dextra', onclick() { addFood(this, v.day, null, v.day <= t); } })),
    A.weightRow(v.day),
    h('div.mealweek', { key: 'week', role: 'group', 'aria-label': 'This week' }, [0, 1, 2, 3, 4, 5, 6].map((i) => { const d = D.addDays(first, i), y = read(d), good = y.state === 'on' && d <= t, words = `${D.DAY_NAMES[D.dow(d)]}: ${stands(y)}`; return h('button.' + (good ? 'on' : y.state === 'empty' ? 'none' : 'some') + (d === v.day ? '.sel' : ''), { type: 'button', key: d, title: words, 'aria-label': words, 'aria-current': d === v.day ? 'date' : null, 'data-fk': 'dw-' + i, onclick: () => show(d) }, h('span', { text: D.DAY_NAMES[D.dow(d)].slice(0, 2) }), h('i'), h('small', { text: y.state === 'empty' ? '' : A.num(y.total.kcal) })); })),
    F.NOTE ? h('p.help', { key: 'note', text: F.NOTE }) : null);
}
/* one day of meals, or the weeks beside your weight (measures.js) */
const views = () => h('div.seg.fadein', { key: 'views', role: 'group', 'aria-label': 'Show' }, [[false, 'Meals'], [true, 'Weight']].map(([on, name]) => h('button', { type: 'button', key: name, text: name, 'data-fk': 'dv-' + name.toLowerCase(), 'aria-pressed': String(!!ui.dietWeeks === on), onclick() { ui.dietWeeks = on; A.closePop(); A.render(); } })));
A.views.diet = {
  render(box) {
    if (ui.dietWeeks) { A.patch(box, h('div.pageview.dietview', null, h('div.bar', null, h('h1.title.fadein', null, 'Diet'), views(), h('span.grow')), A.weeksPart())); return; }
    const day = shown(), t = A.today(), v = read(day), p = D.parts(day), n = D.diffDays(t, day), name = `${n === 1 ? 'Tomorrow, ' : n === -1 ? 'Yesterday, ' : ''}${D.DAY_NAMES[D.dow(day)]}, ${D.MONTH_NAMES[p.m - 1]} ${p.d}`;
    A.patch(box, h('div.pageview.dietview', null, h('div.bar', null, h('h1.title.fadein', null, 'Diet'), views(),
      h('div.bar-nav.fadein', null, h('button.icon-btn', { type: 'button', 'aria-label': 'Day before', 'data-fk': 'dprev', onclick: () => show(D.addDays(day, -1)) }, icon('left')), h('button.icon-btn', { type: 'button', 'aria-label': 'Next day', 'data-fk': 'dnext', onclick: () => show(D.addDays(day, 1)) }, icon('right')), h('button.btn', { type: 'button', text: 'Today', disabled: !n, 'data-fk': 'dtoday', onclick: () => show(t) })), h('span.diet-day', { text: name }), h('span.grow'),
      v.slots.some((s) => !s.x && F.optionsOf(own(), s.id).some((o) => o.top)) && !v.past ? h('button.btn', { type: 'button', text: v.slots.every((s) => !s.x) ? 'Use my top picks' : 'Fill with top picks', 'data-fk': 'dtop', onclick: () => top(day) }) : null, h('button.btn.ghost', { type: 'button', text: 'Change the meals', 'data-fk': 'dedit', onclick: () => A.editMeals() })),
      h('div.diet-body', null, h('section.glass.lens.mealboard', { 'aria-label': 'Meals to choose from' }, v.slots.map((s) => column(v, s))), side(v))));
  },
  dayChange() { ui.dietDay = null; }, escape() { if (ui.dietWeeks) { ui.dietWeeks = false; A.render(); } },
};
