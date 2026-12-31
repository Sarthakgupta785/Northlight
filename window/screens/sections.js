/* Which sections are in use. One that is switched off is out of sight everywhere, and keeps everything that is in it. Today, Week and Settings are always there. */
import { shut, unlocked } from '/lock.js';
const { app: A, store: S } = window.WP, { h } = A;
const LIST = [['goals', 'Goals'], ['habits', 'Habits and water'], ['workout', 'Workout'], ['focus', 'Focus'], ['journal', 'Journal'], ['savings', 'Savings'], ['diet', 'Diet'], ['money', 'Money'], ['review', 'Looking back']], CARD = { workout: ['.tworkout'], habits: ['.water', '.thabits'], focus: ['.tfocus'] };
const off = () => S.get().own.off || [];
A.on = (id) => !off().includes(id);
A.shut = shut; A.unlocked = unlocked; A.seen = (id) => A.on(id) && !shut(id);   /* shut: closed by the app lock */

function flip(id, name) {
  const on = !A.on(id); if (!on && id === 'focus' && S.get().focus.active) { A.toast('The focus timer is running. Stop it first.'); return; }
  const undo = A.change((s) => { const list = (s.own.off || []).filter((x) => x !== id); if (!on) list.push(id); if (list.length) s.own.off = list; else delete s.own.off; }); A.toast(on ? `${name} is back, with everything in it` : `${name} is switched off. Everything in it is kept.`, undo);
}
A.sectionsPanel = () => h('section.panel.glass.lens.sections', { key: 'sections', 'data-new': '', 'aria-label': 'Sections' }, h('h2', { text: 'Sections' }), h('p.help', { text: 'Switch off what you do not use. Nothing in it is lost.' }),
  h('div.sect-list', null, LIST.map(([id, name]) => h('div.set-row', { key: id }, h('div.set-label', null, h('span', { text: name })), h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(A.on(id)), 'aria-label': name, 'data-fk': 'sec-' + id, onclick: () => flip(id, name) }, h('i'))))));

/* the menu, and the cards on Today */
function menu() { for (const b of document.querySelectorAll('#rail button[data-view]')) b.hidden = !A.on(b.dataset.view); if (A.ui.view && !A.on(A.ui.view)) A.go('today'); }
S.on((why) => { if (why !== 'status') menu(); }); A.menu = menu;
A.trim = (root) => { const shelf = root.querySelector('.shelf'); let cut = false; for (const [id, list] of Object.entries(CARD)) for (const c of list) { const x = shelf.querySelector(c), no = !A.on(id); if (x.hidden !== no) x.hidden = no; cut ||= no; } if (shelf.classList.contains('cut') !== cut) { shelf.classList.toggle('cut', cut); window.WP.glass.refresh(); } };
