/* Savings: today's amount, one tick, and the days that are owed. And a box for money that was spent or came in: it goes to the PC, and only what was typed here is shown here. */
import { h, icon, tick, many } from '../kit.js';
import * as M from '../plan.js';
import D from '../shared/dates.js';
import { tally, rupees, amount } from '../shared/savings.js';
import * as C from '../shared/money.js';
import { ui, toast, render } from '../app.js';
import { savingTick } from './today.js';

const FEW = 12;
/* ---- money: "240 lunch" ---- */
let words = '', wrong = false;
const label = (a) => a.what || (a.in ? 'Income' : 'Spent');
function add(e) {
  e.preventDefault(); const list = C.read(words, { today: M.today(), own: {} }); if (!list) { wrong = !!words.trim(); render(); return; } words = ''; wrong = false; const box = e.target.querySelector('input'); box.value = '';
  const undo = list.map((x) => M.act({ do: 'spend', of: x.date, amount: x.amount, what: x.what, ...(x.in ? { in: true } : {}) })); toast(list.length > 1 ? `${many(list.length, 'amount')} written down` : `${C.rupees(list[0].amount)}${list[0].what ? ` for ${list[0].what}` : ''}`, () => { let ok = true; for (const u of undo.reverse()) if (u?.() === false) ok = false; return ok; }); render();
}
function money() {
  const mine = M.typed().toReversed(), t = M.today();
  return h('section.panel.glass.cash', { key: 'cash' }, h('h2', { text: 'Money' }), h('form.cash-form', { onsubmit: add }, h('input.field', { type: 'text', value: words, placeholder: '240 lunch', 'aria-label': 'What you spent or got', 'data-fk': 'cash', maxlength: 600, autocomplete: 'off', enterkeyhint: 'done', dir: 'auto', oninput() { words = this.value; if (wrong) { wrong = false; render(); } } }), h('button.btn.solid', { type: 'submit', text: 'Add', 'data-fk': 'cash-add' })),
    h('p.help' + (wrong ? '.warn' : ''), { 'aria-live': 'polite', text: wrong ? 'Write the amount too, like: 240 lunch.' : 'What you spent, or what came in: got 5000 from dad. Your PC sorts it and keeps your budget.' }),
    mine.length ? h('ul.list', { key: 'l' }, mine.map((a) => h('li.item', { key: a.id }, h('span.item-title', { dir: 'auto' }, label(a), h('small', { text: `${a.of === t ? 'Today' : D.label(a.of, t, { long: true })}${M.isWaiting(a.id) ? ', not on your PC yet' : ''}` })), h('span.item-when', { text: (a.in ? '+' : '') + C.rupees(a.amount) }), h('button.icon-btn', { type: 'button', 'aria-label': `Take off ${label(a)}`, 'data-fk': 'cx-' + a.id, onclick: () => toast(`${label(a)} taken off`, M.untype(a)) }, icon('x'))))) : null);
}

export function savings() {
  if (M.off('savings')) return [h('header.top', { key: 'top' }, h('h1', { text: 'Money' })), money()];
  const t = M.today(), s = tally(M.get().savings, t), all = ui.open.owed || s.owed.length <= FEW + 3, list = all ? s.owed : s.owed.slice(-FEW), name = (d) => D.label(d, t, { long: true });
  return [h('header.top', { key: 'top' }, h('h1', { text: 'Savings' })),
    h('section.panel.glass.bigsave', { key: 'today' }, h('div.next-row', null, savingTick(s, 'sv-big', true), h('div', null, h('b.amount', { text: rupees(s.amount) }), h('p', { text: !s.started ? 'on January 1, the first day' : s.done ? 'saved today' : 'to save today' }))), h('div.meter', null, h('div.meter-bar', { style: `--all:0%;--had:${((s.saved / s.total) * 100).toFixed(2)}%`, role: 'img', 'aria-label': `${rupees(s.saved)} of ${rupees(s.total)} saved` }, h('i.had')), h('div.meter-top', null, h('span', { text: `${rupees(s.saved)} saved` }), h('span.meta', { text: `of ${rupees(s.total)}` }))), s.started ? h('p.help', { text: s.owed.length ? `${rupees(s.behind)} owed from ${many(s.owed.length, 'day')}` : 'Nothing is owed.' }) : null),
    M.off('money') ? null : money(),
    s.owed.length ? h('section.panel.glass', { key: 'owed' }, h('div.head', null, h('h2', { text: 'Still owed' }), h('span.meta', { text: rupees(s.behind) })), s.owed.length > list.length ? h('button.link.fold', { type: 'button', key: 'more', 'data-fk': 'owed-all', text: `${many(s.owed.length - list.length, 'earlier day')}`, onclick: () => { ui.open.owed = true; render(); } }) : null,
      h('ul.list', { key: 'l' }, list.map((x) => h('li.item', { key: x.day }, tick(false, `${rupees(x.amount)} for ${name(x.day)} saved`, 'ow-' + x.day, () => toast(`${rupees(x.amount)} for ${name(x.day)} saved`, M.act({ do: 'save', days: [x.day], yes: true }))), h('span.item-title', { text: name(x.day) }), h('span.item-when', { text: rupees(amount(x.day)) })))),
      s.owed.length > 1 ? h('button.btn.wide', { type: 'button', key: 'all', 'data-fk': 'ow-all', text: `I saved all ${s.owed.length}: ${rupees(s.behind)}`, onclick: () => toast(`${many(s.owed.length, 'day')} saved`, M.act({ do: 'save', days: s.owed.map((x) => x.day), yes: true })) }) : null) : null];
}
