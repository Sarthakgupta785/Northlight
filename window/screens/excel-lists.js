/* In Settings, under "Your data": saves lists as one Excel file, with a sheet for each list (shared/excel.js). The journal is left out unless it is ticked. */
import { sheets, workbook } from '/shared/excel.js';

const A = window.WP.app, S = window.WP.store, h = A.h, ROWS = [['tasks', 'Tasks and events', 'tasks'], ['goals', 'Goals', 'goals'], ['habits', 'Habits and ticks', 'ticks'], ['water', 'Water', 'water'], ['workouts', 'Workouts', 'workouts'], ['focus', 'Focus time', 'focus'], ['savings', 'Savings', 'savings'], ['diet', 'Meals', 'diet'], ['body', 'Weight and measurements', 'body'], ['money', 'Money', 'money'], ['pots', 'Savings goals', 'pots'], ['reviews', 'Weekly reviews', 'reviews'], ['journal', 'Journal', 'journal']];
let picked = null, busy = false;
function choose(anchor) {
  if (A.shut('journal')) { A.unlocked(() => choose(document.querySelector(`[data-fk="${anchor.dataset.fk}"]`) || anchor)); return; }
  const { now } = window.planner.backupList(), many = (k, n) => now[n] || (k === 'habits' ? now.habits : 0); if (!ROWS.some(([k, , n]) => many(k, n))) { A.toast('There is nothing to save yet.'); return; }
  /* opened anew, the journal and what was written about the weeks are never ticked by themselves */ picked = new Set(ROWS.filter(([k, , n]) => k !== 'journal' && k !== 'reviews' && many(k, n)).map(([k]) => k));
  A.panel(anchor, 'Save lists for Excel', () => [h('h3', { key: 't', text: 'Save lists for Excel' }),
    h('div.poplist', { key: 'l' }, ROWS.map(([k, name, n]) => h('button.poprow.xl', { type: 'button', key: k, role: 'checkbox', 'aria-checked': String(picked.has(k)), disabled: !many(k, n), 'data-fk': 'xl-' + k, onclick: () => { if (!picked.delete(k)) picked.add(k); A.popRedraw(); } }, h('span.tick', { 'aria-checked': String(picked.has(k)), 'aria-hidden': 'true' }, A.icon('check')), h('span', { text: name }), h('i', { text: A.num(now[n]) })))),
    h('p.help', { key: 'h', text: 'One file, with a sheet for each list. It is not locked, so anyone who has it can read it.' }),
    h('div.pop-foot', { key: 'f' }, h('button.btn.solid', { type: 'button', text: busy ? 'Saving\u2026' : 'Save the file', disabled: busy || !picked.size, 'data-fk': 'xl-save', onclick: save }))]);
}
async function save() {
  if (busy || !picked.size) return; busy = true; A.popRedraw(); const p = A.profile(), n = picked.size;
  try { const file = await workbook(sheets(S.plain(S.get()), [...picked], { today: A.today(), weight: p.weight, dist: p.dist, unit: p.unit, water: A.waterShown }), { clock: p.clock }); A.closePop(true); A.download(`ambitious-planner-lists-${A.today()}.xlsx`, file, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); A.toast(`Excel file with ${n} ${n === 1 ? 'list' : 'lists'} saved`); }
  catch (e) { console.error(e); A.toast('The file could not be made.'); } finally { busy = false; A.popRedraw(); }
}
A.excelButton = () => h('button.btn', { type: 'button', text: 'Save lists for Excel', 'data-fk': 's-excel', 'data-new': '', onclick() { choose(this); } });
