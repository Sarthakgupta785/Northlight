/* In Settings: the person's own meals, target and meal times. Without any of these the plan is as it came. Everything can be taken back with Undo. */
import * as F from '/shared/diet.js';
import { HELP } from '/shared/food-rules.js';
import { adder } from './own-lists.js';
const { app: A, store: S, dates: D } = window.WP, { h, icon } = A, own = () => S.get().own, change = (f, said) => { const undo = A.change((s) => f(s.own)); if (undo && said) A.toast(said, undo); return undo; };
const copy = (list) => list.map((x) => ({ ...S.plain(x) })), all = () => copy(F.meals(own())), fills = () => copy(F.fill(own())), number = (t) => { const m = /^\s*(\d+(?:[.,]\d+)?)/.exec(t.replace(/(\d),(?=\d{3}\b)/g, '$1')); return m ? +m[1].replace(',', '.') : null; };
const nums = (x) => A.meals.nums(x);

/* one meal, or one of the two things that fill a day. Each box is saved when it is left */
let editing = null;   /* { kind: 'meals' or 'fill', id } */
const isOpen = () => document.getElementById('sheet').open && document.getElementById('sheet')._kind === 'meal';
function open(kind, id) {
  editing = { kind, id }; const list = kind === 'meals' ? all() : fills(), x = list.find((y) => y.id === id); if (!x) { if (isOpen()) A.closeSheet(); return; }
  const put = (k, v) => { if (x[k] === v) return; change((o) => { o[kind] = list.map((y) => (y.id === id ? { ...y, [k]: v } : y)); }); }, box = (k, label, max, more) => h('input.field', { type: 'text', value: x[k] ?? '', 'aria-label': label, 'data-fk': 'me-' + k, maxlength: max, autocomplete: 'off', onkeydown(e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.blur(); } }, ...more });
  const amount = (k, label, max) => box(k, label, 8, { inputmode: 'decimal', onchange() { const n = this.value.trim() ? number(this.value) : null; if (this.value.trim() && (n == null || n > max)) { this.value = x[k] ?? ''; A.toast('That is not a number.'); return; } put(k, n); } }), row = (label, ...cells) => h('div.form-row', null, h('label', { text: label }), h('div.form-cell', null, ...cells));
  A.openSheet('A meal', (b) => b.append(h('div.daysheet.mealedit', null,
    h('div.head', null, h('h2', { text: kind === 'meals' ? A.meals.slot[x.meal].name : 'When a day is too low' }), h('button.icon-btn', { type: 'button', 'aria-label': 'Close', 'data-fk': 'me-x', onclick: A.closeSheet }, icon('x'))),
    row('Name', box('name', 'Name', 80, { dir: 'auto', onchange() { const n = this.value.trim(); if (n) put('name', n); else this.value = x.name; } })),
    kind === 'meals' ? row('What\u2019s in it', h('textarea.field', { rows: 3, value: x.what, 'aria-label': 'What\u2019s in it', 'data-fk': 'me-what', maxlength: 300, dir: 'auto', onchange() { put('what', this.value.trim()); } }), HELP ? h('p.help', { text: HELP }) : null) : null,
    row('Calories', amount('kcal', 'Calories', 9999)), row('Protein, g', amount('protein', 'Protein in grams', 999)),
    kind === 'meals' ? row('Top pick', h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(!!x.top), 'aria-label': 'Top pick', 'data-fk': 'me-top', onclick: () => put('top', !x.top) }, h('i'))) : null,
    h('p.help', { text: 'Days you have already ticked keep the numbers they had.' }),
    h('div.sheet-actions', null, kind === 'meals' || !F.FILL.length ? h('button.btn.ghost.danger', { type: 'button', text: 'Remove', 'data-fk': 'me-del', onclick: () => { A.closeSheet(); change((o) => { o[kind] = list.filter((y) => y.id !== id); }, `${x.name} removed`); } }) : null, h('span.grow'), h('button.btn.solid', { type: 'button', text: 'Done', 'data-fk': 'me-ok', onclick: A.closeSheet })))), 'meal');
}
S.on(() => { if (isOpen() && editing) open(editing.kind, editing.id); });
function add(slot, box) { const name = box.value.trim(); if (!name) return; const id = S.uid(); box.value = ''; change((o) => { o.meals = [...all(), { id, name, meal: slot, what: '', kcal: null, protein: null, top: false }]; }, `${name} added`); open('meals', id); }
/* something small for a day that is too low. A plan that is built in brings its own two */
function addFill(box) { const name = box.value.trim(); if (!name) return; const id = S.uid(); box.value = ''; change((o) => { o.fill = [...fills(), { id, name, kcal: null, protein: null }]; }, `${name} added`); open('fill', id); }

/* the target: two numbers for each. The second is never below the first. Without a target that is built in, the boxes may stay empty */
function goal(k, i, max) {
  const show = (t) => (t?.[k] ? A.num(t[k][i]) : ''); return h('input.field.num', { type: 'text', inputmode: 'numeric', value: show(F.target(own())), 'aria-label': `${k === 'kcal' ? 'Calories' : 'Protein in grams'}, ${i ? 'at most' : 'at least'}`, 'data-fk': `mg-${k}${i}`, maxlength: 7, autocomplete: 'off', onkeydown(e) { if (e.key === 'Enter') { e.preventDefault(); this.blur(); } },
    onchange() {
      const n = number(this.value), now = structuredClone(S.plain(F.target(own()) || {})); if (!F.TARGET && !this.value.trim()) { if (now[k]) { delete now[k]; change((o) => { if (Object.keys(now).length) o.target = now; else delete o.target; }, 'Target removed'); } return; }
      if (n == null || n > max || (!n && (i || !now[k]))) { this.value = show(now); A.toast('That is not a number.'); return; } if (n === now[k]?.[i]) { this.value = A.num(n); return; } now[k] ||= [n, n]; now[k][i] = n; if (now[k][0] > now[k][1]) now[k][1 - i] = n; change((o) => { o.target = now; }, 'Target changed'); } });
}
const row = (kind, x) => h('li', { key: x.id }, h('button.mealrow', { type: 'button', 'data-fk': 'mr-' + x.id, title: 'Change it', onclick: () => open(kind, x.id) }, h('span', { dir: 'auto' }, x.name, x.top ? h('i.star', { title: 'Top pick' }) : null), h('span.dim', { text: nums(x) })));
A.ownMeals = () => { const o = own(), changed = o.meals || o.target || o.times || o.fill; return h('section.panel.glass.lens.own-lists.own-meals', { key: 'ownmeals', 'data-new': '', 'aria-label': 'Your meals' }, h('h2', { text: 'Your meals' }),
  h('div.setrow', { key: 'tk' }, h('span', { text: 'Calories a day' }), h('div.form-cell.inline', null, goal('kcal', 0, 9999), h('span.dim', { text: 'to' }), goal('kcal', 1, 9999))), h('div.setrow', { key: 'tp' }, h('span', { text: 'Protein a day, g' }), h('div.form-cell.inline', null, goal('protein', 0, 999), h('span.dim', { text: 'to' }), goal('protein', 1, 999))),
  F.slots(o).map((s) => h('div.own-slot', { key: s.id }, h('div.head', null, h('h3', { text: s.name }), h('input.field.timef', { type: 'time', value: `${D.pad(Math.floor(s.at / 60))}:${D.pad(s.at % 60)}`, 'aria-label': `Usual time of ${s.name.toLowerCase()}`, 'data-fk': 'mw-' + s.id, onchange() { const m = /^(\d{2}):(\d{2})/.exec(this.value); if (!m) { this.value = `${D.pad(Math.floor(s.at / 60))}:${D.pad(s.at % 60)}`; return; } change((w) => { w.times = { ...S.plain(w.times || {}), [s.id]: +m[1] * 60 + +m[2] }; }, `${s.name} is at ${D.fmtTime(+m[1] * 60 + +m[2], A.profile().clock)}`); } })), h('ul.mealrows', null, F.optionsOf(o, s.id).map((x) => row('meals', x))), adder('ma-' + s.id, `Add a ${s.id === 'evening' ? 'meal for the evening' : s.id}`, (box) => add(s.id, box)))),
  h('div.own-slot', { key: 'fill' }, h('div.head', null, h('h3', { text: 'When a day is too low' })), h('ul.mealrows', null, F.fill(o).map((x) => row('fill', x))), F.FILL.length ? null : adder('ma-fill', 'Add something small, like a fruit', addFill), h('p.help', { text: F.FILL.length ? 'These numbers are usual ones. Correct them if yours differ.' : 'With a target, the planner offers these on a day that is under it.' })),
  changed && F.MEALS.length ? h('div.own-reset', { key: 'reset' }, h('button.btn.small.ghost', { type: 'button', text: 'Put back the meals of the plan', 'data-fk': 'm-reset', onclick: () => change((w) => { delete w.meals; delete w.target; delete w.times; delete w.fill; }, 'The meals, times and target of the plan are back') })) : null); };
/* slot: the box for a new meal there, when nothing is listed yet */
A.editMeals = (slot) => { A.go('settings'); setTimeout(() => { const x = document.querySelector('.own-meals'); x?.scrollIntoView({ block: 'start' }); x?.querySelector(slot ? `[data-fk="ma-${slot}"]` : '.mealrow')?.focus({ preventScroll: true }); }, 60); };
