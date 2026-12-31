/* In Settings: the person's own lists. Life areas here, the meals in diet-lists.js. Everything can be taken back with Undo. */
import * as T from '/shared/tasks.js';
const { app: A, store: S } = window.WP, { h, icon } = A, many = (n, word) => `${A.num(n)} ${word}${n === 1 ? '' : 's'}`;
const mine = () => T.areas(S.get().own), set = (list, said) => { const undo = A.change((s) => { s.own.areas = list; }); if (undo && said) A.toast(said, undo); return undo; }, plain = () => mine().map((a) => ({ id: a.id, name: a.name }));
const taken = (name, but) => mine().some((a) => a.id !== but && a.name.toLowerCase() === name.toLowerCase());

function rename(a, box) {
  const name = box.value.trim(); if (name === a.name) return; if (!name || taken(name, a.id)) { box.value = a.name; if (name) A.toast(`There is already an area called ${name}.`); return; }
  set(plain().map((x) => (x.id === a.id ? { ...x, name } : x)), `${a.name} is now called ${name}`);
}
function remove(a) { const n = S.get().items.filter((x) => x.area === a.id).length; set(plain().filter((x) => x.id !== a.id), `${a.name} removed${n ? `. ${many(n, 'task')} ${n === 1 ? 'stays, without an area' : 'stay, without an area'}` : ''}`); }
function add(box) { const name = box.value.trim(); if (!name) return; if (taken(name)) { A.toast(`There is already an area called ${name}.`); return; } if (mine().length >= 40) { A.toast('That is enough areas.'); return; } box.value = ''; set([...plain(), { id: S.uid(), name }], `${name} added`); document.querySelector('.settingsview [data-fk="area-new"]')?.focus(); }

/* a list of names that can be changed right where they stand. Used for every list here */
export function names(list, { fk, label, rename, remove, more, fixed }) {
  return h('ul.own-names', null, list.map((a) => h('li', { key: fk + a.id }, h('input.field', { type: 'text', value: a.name, 'aria-label': `${label}: ${a.name}`, 'data-fk': fk + a.id, maxlength: 80, dir: 'auto', autocomplete: 'off', onchange() { rename(a, this); }, onkeydown(e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.blur(); } } }), more?.(a), fixed?.(a) ? null : h('button.icon-btn.small', { type: 'button', 'aria-label': `Remove ${a.name}`, title: 'Remove', 'data-fk': `${fk}x-${a.id}`, onclick: () => remove(a) }, icon('x')))));
}
export const adder = (fk, label, add) => h('form.own-add', { key: fk, onsubmit(e) { e.preventDefault(); add(this.querySelector('input')); } }, h('input.field', { type: 'text', placeholder: label, 'aria-label': label, 'data-fk': fk, maxlength: 80, dir: 'auto', autocomplete: 'off', enterkeyhint: 'done' }), h('button.btn', { type: 'submit', text: 'Add' }));

const parts = [() => [h('h3', { key: 'ha', text: 'Life areas' }), names(mine(), { fk: 'ar-', label: 'Area', rename, remove }), adder('area-new', 'Add an area', add)]];
A.addOwnList = (part) => parts.push(part);
A.ownLists = () => [h('div.set-side', { key: 'side', 'data-new': '' }, A.lookPanel(), A.phonePanel(), A.remindPanel(), h('section.panel.glass.lens.own-lists', { key: 'own', 'data-new': '', 'aria-label': 'Your lists' }, h('h2', { text: 'Your lists' }), parts.map((f) => f())), A.sectionsPanel(), A.lockPanel()), A.on('diet') ? A.ownMeals?.() : null];
