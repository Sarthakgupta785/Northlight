/* The savings challenge: its card on Today and its own screen. The amounts and sums are in shared/savings.js.
   The planner only keeps track. The money is moved by the person. */
import * as M from '/shared/savings.js';
const { app: A, store: S, dates: D } = window.WP, { h, icon, ui } = A, { rupees } = M;
const kept = () => S.get().savings, now = () => M.tally(kept(), A.today()), many = (n, word) => `${A.num(n)} ${word}${n === 1 ? '' : 's'}`;
/* "January 11", with the year when it is not this one */
const dayName = (d) => { const p = D.parts(d); return `${D.MONTH_NAMES[p.m - 1]} ${p.d}${p.y === now().year ? '' : ', ' + p.y}`; }, longDay = (d) => `${D.DAY_NAMES[D.dow(d)]}, ${dayName(d)}`;

/* the only two ways a tick changes. said: what the message at the bottom says, with Undo */
function save(days, said, on = () => A.today()) { const good = days.filter((d) => M.canSave(d, A.today()) && !kept()[d]); if (!good.length) return; const undo = A.change((s) => { for (const d of good) s.savings[d] = { on: on(d) }; }); if (said) A.toast(said, undo); }
function takeBack(day, said) { const undo = A.change((s) => { delete s.savings[day]; }); if (said) A.toast(said, undo); }
const flip = (day) => (kept()[day] ? takeBack(day, `${dayName(day)} is not saved any more`) : save([day], `${rupees(M.amount(day))} for ${dayName(day)} saved`));

function starts(t) { const n = D.diffDays(t, M.FIRST); return n === 1 ? 'Starts tomorrow' : n < 7 ? 'Starts on ' + D.DAY_NAMES[D.dow(M.FIRST)] : `Starts in ${n} days`; }
const todayTick = (s, fk) => h('button.tick.big', { type: 'button', role: 'checkbox', 'aria-checked': String(s.done), disabled: !s.started, 'aria-label': `${rupees(s.amount)} saved today`, 'data-fk': fk, onclick: () => { const t = A.today(); if (kept()[t]) takeBack(t); else save([t]); } }, icon('check'));

/* ---- on Today: in the free place at the top right, so nothing else moves ---- */
function card() {
  const s = now(), go = () => A.go('savings');
  return h('section.panel.glass.lens.tsaving', { key: 'saving', 'aria-label': 'Savings', onclick: (e) => { if (!e.target.closest('button')) go(); } },
    h('div.head', null, h('h2', null, h('button.headlink', { type: 'button', text: 'Savings', 'data-fk': 'svgo', onclick: go })), h('span.meta', { text: s.started ? `Day ${s.day} of ${s.days}` : starts(A.today()) })),
    h('div.save-now', { key: 'now' }, todayTick(s, 'sv-today'), h('b.save-sum', { text: rupees(s.amount) }), h('span', { text: !s.started ? 'on the first day' : s.done ? 'saved today' : 'to save today' })),
    A.moneyWarning(),
    h('div.save-foot', { key: 'foot' }, h('span', { text: `${rupees(s.saved)} saved` }), s.owed.length ? h('button.link', { type: 'button', text: `${many(s.owed.length, 'day')} owed`, 'data-fk': 'sv-owed', onclick: go }) : null));
}
A.savingsCard = card; A.savingToday = () => { const s = now(), t = A.today(); return s.started ? { amount: s.amount, done: s.done, flip: () => (kept()[t] ? takeBack(t) : save([t])) } : null; };
A.rupees = rupees; A.savedIn = (start) => (A.seen('savings') ? M.between(kept(), start, D.addDays(start, 6)) : 0);

/* ---- its own screen ---- */
const row = (x) => h('li.item', { key: 'ow-' + x.day }, h('button.tick', { type: 'button', role: 'checkbox', 'aria-checked': 'false', 'aria-label': `${rupees(x.amount)} for ${dayName(x.day)} saved`, 'data-fk': 'ow-' + x.day, onclick: () => flip(x.day) }, icon('check')), h('span.item-title', { text: longDay(x.day) }), h('span.item-when', { text: rupees(x.amount) }));
function left(s, t) {
  const habits = M.fromHabits(S.get().habits, kept(), t), n = s.owed.length;
  return h('section.panel.glass.lens.tall', { 'aria-label': 'Today and what is owed' },
    h('div.habit.save-today', { key: 'today' }, h('div.habit-main', null, todayTick(s, 'svs-today'), h('div.habit-text', null, h('b.save-sum', { text: rupees(s.amount) }), h('span.dim', { text: !s.started ? starts(t) : `${s.done ? 'Saved' : 'To save'} today, ${longDay(t)}` })))),
    h('div.stats', { key: 'stats' }, h('div', null, h('b', { text: rupees(s.saved) }), h('span', { text: 'saved so far' })), h('div', null, h('b', { text: rupees(s.should) }), h('span', { text: 'the plan until today' })), h('div', null, h('b', { text: rupees(s.total) }), h('span', { text: 'by the end of ' + s.year }))),
    habits.map((x) => h('div.save-habit', { key: 'hb-' + x.name }, h('p', { text: `Your habit \u201c${x.name}\u201d has ${many(x.days.length, 'tick')} that ${x.days.length === 1 ? 'is' : 'are'} not here yet.` }), h('button.btn.small', { type: 'button', text: x.days.length === 1 ? 'Bring it in' : 'Bring them in', 'data-fk': 'sv-habit', onclick: () => save(x.days, `${many(x.days.length, 'tick')} brought in. The habit itself stays as it is.`, (d) => d) }))),
    n ? h('div.head.save-owed', { key: 'owed' }, h('h2', { text: 'Still owed' }), h('span.meta', { text: `${many(n, 'day')}, ${rupees(s.behind)}` })) : null,
    n ? h('ul.list.scroll', { key: 'list', 'data-sk': 'owed' }, s.owed.map(row)) : h('p.empty', { key: 'none', text: s.started ? 'Nothing is owed.' : 'From January 1 you tick each day when its amount is put aside. A missed day waits here until you save it.' }),
    n > 1 ? h('div.save-all', { key: 'all' }, h('button.btn', { type: 'button', text: `Mark all ${n} as saved`, 'data-fk': 'sv-all', onclick: () => save(s.owed.map((x) => x.day), `${rupees(s.behind)} for ${many(n, 'day')} saved`) })) : null);
}
/* the year in dots, as in Goals. One dot can be reached with Tab, and the arrow keys go from day to day */
let at = null;
function year(s, t) {
  const first = s.year + '-01-01', last = s.year + '-12-31', here = at && at.slice(0, 4) === String(s.year) ? at : t >= first ? t : first, rows = [];
  for (let m = 1; m <= 12; m++) {
    const dots = []; let sum = 0; for (let d = 1; d <= D.daysInMonth(s.year, m); d++) {
      const day = D.ymd(s.year, m, d), n = M.amount(day), x = kept()[day], state = day > t ? 'ahead' : x ? (x.on > day ? 'done.late' : 'done') : day === t ? 'open' : 'gone', words = `${D.MONTH_SHORT[m - 1]} ${d}: ${rupees(n)}, ${day > t ? 'still ahead' : !x ? (day === t ? 'to save today' : 'owed') : x.on > day ? 'saved late, on ' + dayName(x.on) : 'saved'}`; sum += n;
      dots.push(h('i.' + state + (day === t ? '.today' : ''), { role: 'checkbox', 'aria-checked': String(!!x), 'aria-disabled': day > t ? 'true' : null, 'aria-label': words, title: words, tabindex: day === here ? 0 : -1, 'data-d': day, 'data-fk': 'sd-' + day }));
    }
    rows.push(h('div.yrow', { key: 'm' + m }, h('span.ymon', { text: D.MONTH_SHORT[m - 1] }), h('div.ydots', null, dots), h('span.save-month', { text: rupees(sum), title: `${D.MONTH_NAMES[m - 1]}: ${rupees(sum)}` })));
  }
  const press = (day) => { at = day; if (day > A.today()) { A.toast(`${dayName(day)} is still ahead.`); A.render(); } else flip(day); };
  return h('section.panel.glass.lens.year.save-year', { 'aria-label': `Savings in ${s.year}` },
    h('div.head', null, h('h2', { text: String(s.year) }), h('span.meta', { text: s.started ? `${s.count} of ${s.day} days saved` : starts(t) })),
    h('div.ygrid', { role: 'group', 'aria-label': 'Every day of the year. The arrow keys move, the space bar ticks', onclick: (e) => { const x = e.target.closest('[data-d]'); if (x) press(x.dataset.d); },
      onkeydown: (e) => { const x = e.target.closest('[data-d]'); if (!x) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(x.dataset.d); return; } const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -31, ArrowDown: 31 }[e.key]; if (!by) return; e.preventDefault(); let to = D.addDays(x.dataset.d, by);
        if (Math.abs(by) === 31) { const p = D.parts(x.dataset.d), m = p.m + Math.sign(by); if (m < 1 || m > 12) return; to = D.ymd(p.y, m, Math.min(p.d, D.daysInMonth(p.y, m))); } if (to < first || to > last) return; at = to; A.render(); document.querySelector(`[data-fk="sd-${to}"]`)?.focus(); } }, rows),
    h('div.legend', null, h('span', null, h('i.done'), 'Saved'), h('span', null, h('i.done.late'), 'Saved late'), h('span', null, h('i.gone'), 'Owed'), h('span', null, h('i.ahead'), 'Ahead'), h('span', null, h('i.now'), 'Today')),
    s.late ? h('p.ysum', { text: `${many(s.late, 'day')} saved late.` }) : null);
}
A.views.savings = {
  render(box) { const s = now(), t = A.today(); A.patch(box, h('div.pageview.savingsview', null, h('div.bar', null, h('h1.title.fadein', { text: 'Savings' })), h('div.two', null, left(s, t), year(s, t)))); },
};
