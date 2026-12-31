/* Money in the planner's own sentence box: "spent 240 on lunch". Shows what it will be, takes a correction, and says a word when a budget is nearly used up.
   Also used by quick capture. The rules are in shared/money.js. */
import * as M from '/shared/money.js';
const { app: A, store: S, dates: D } = window.WP, { h, icon } = A, own = () => S.get().own, closed = () => window.planner.pin().locked, NONE = '\u0000';

A.readMoney = (text, o, over) => {
  if (!(o.commands || o.id === 'cap') || over.money?.plain || own().off?.includes('money')) return null; const list = M.read(text, { today: A.today(), own: own(), strict: true }); if (!list) return null;
  for (const m of list) { const c = over['cash ' + m.what]; if (c && !m.in) { m.cat = c.cat; m.picked = true; } } return { kind: 'money', text, list, _k: 'money' };
};
/* the button that says the category, and changes it. pick(id) */
A.catChip = (cat, fk, pick, more = {}) => h('button.chip.cat', { type: 'button', 'data-fk': fk, 'aria-label': `Category, ${M.catName(own(), cat)}. Change`, ...more, onclick() { A.panel(this, 'Category', () => [h('h3', { key: 't', text: 'Category' }), h('div.poplist.tall', { key: 'l' }, M.cats(own()).map((c) => h('button.poprow' + (c.id === cat ? '.sel' : ''), { type: 'button', key: c.id, 'data-first': c.id === cat ? '' : null, 'aria-pressed': String(c.id === cat), 'data-fk': 'cat-' + c.id, onclick: () => { A.closePop(true); if (c.id !== cat) pick(c.id); } }, h('span', { text: c.name, dir: 'auto' }))))]); } }, h('span', { text: M.catName(own(), cat), dir: 'auto' }));
A.moneyRow = (x, over, hold, o) => h('li', { key: 'r' + x._k, 'data-new': '' }, icon('money'), x.list.map((m, i) => [i ? h('span.dim', { text: 'and' }) : null, h('b', { text: (m.in ? '+' : '') + M.rupees(m.amount) }), m.what ? h('span', { text: m.what, dir: 'auto' }) : null, m.in ? h('span.dim', { text: 'came in' }) : A.catChip(m.cat, `mcat-${i}`, (cat) => { over['cash ' + m.what] = { cat, text: NONE }; o.redraw(); o.focus?.(); }, { onmousedown: hold }), m.date !== A.today() ? h('span.dim', { text: D.label(m.date, A.today()) }) : null]),
  h('button.flip', { type: 'button', text: 'Put it in the plan', 'data-fk': 'flipcash', onmousedown: hold, onclick: () => { over.money = { plain: true, text: NONE }; o.redraw(); } }));

/* writes them down. What a budget was before is looked at too, so the warning comes once, at the moment it matters */
A.recordMoney = (s, r) => {
  const plain = S.plain(s), t = A.today(), ym = M.monthOf(t), mine = r.list.some((m) => !m.in && M.monthOf(m.date) === ym), was = mine ? M.month(plain, ym, t) : null;
  for (const m of r.list) { s.money.push(M.entry(S.uid(), m)); if (m.picked) M.learn(s, m.what, m.cat); } r._warn = mine ? M.crossed(was, M.month(S.plain(s), ym, t)).map(M.warnText).join('. ') : '';
};
A.moneySum = (r) => M.rupees(r.list.reduce((n, m) => n + m.amount, 0));
/* behind the PIN the message says no amount, as it stays on the screen */
A.toldMoney = (r) => { const [m] = r.list, one = r.list.length === 1; if (closed()) return 'Written down in Money'; return (one ? (m.in ? `${M.rupees(m.amount)} came in${m.what ? `: ${A.cut(m.what)}` : ''}` : `${M.rupees(m.amount)}${m.what ? ` for ${A.cut(m.what)}` : ''}, in ${M.catName(own(), m.cat)}`) : `${A.moneySum(r)} in ${r.list.length} entries`) + (r._warn ? `. ${r._warn}` : ''); };
