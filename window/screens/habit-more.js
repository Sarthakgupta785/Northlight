/* What habits can do beyond the original: times a week, an amount a day, and days that pause a streak. The rules are in shared/habits.js; habits.js and today.js ask here. */
import * as H from '/shared/habits.js';
const { app: A, store: S, dates: D } = window.WP, { h, icon, ui } = A, ws = () => A.profile().weekStart, days = () => S.get().days, off = (d) => H.offOn(days(), d);
const change = (f, said) => { const undo = A.change(f); if (undo && said) A.toast(said, undo); return undo; };

const habit = A.habit = {
  streak: (hb, t) => H.streak(hb, t, days(), ws()), best: (hb, t) => H.best(hb, t, days(), ws()), asked: (hb, d) => H.asked(hb, d, ws()), due: (hb, d) => H.due(hb, d, days(), ws()), tick: H.tick, often: (hb) => H.often(hb.week),
  inRow: (hb, n) => ' ' + H.inRow(hb, n), needs: (hb, d) => !hb.week && D.scheduled(hb, d) && !off(d),
  /* a square of the last 16 weeks: why it is empty, and how much of the amount was done */
  why: (hb, d) => (hb.part?.[d] ? ': ' + H.ofAmount(hb, d) : off(d) ? `: ${H.offName(off(d)).toLowerCase()}, the streak is paused` : hb.week ? '' : ': rest day'), fill: (hb, d) => (!hb.log[d] && hb.part?.[d] ? `--part:${Math.max(12, Math.min(100, (hb.part[d] / (hb.amount ? H.askedOn(hb, d) : 1)) * 100)).toFixed(0)}%` : null),
  /* beside the days: what today is for this habit */
  today(hb, needed) { const t = A.today(); return off(t) ? ` \u00b7 ${H.offName(off(t)).toLowerCase()} today` : hb.week ? ` \u00b7 ${H.timesIn(hb, D.startOfWeek(t, ws()))} of ${hb.week} this week` : needed ? null : ' \u00b7 rest day today'; },
  inWeek(o, start) { o.kept = o.due = 0; for (const x of S.get().habits) { const w = H.weekOf(x, start, A.today(), days()); o.kept += w.kept; o.due += w.due; } },
  /* on Today: how many are done, or why nothing is expected */
  meta: (done, list) => (off(A.today()) ? H.offName(off(A.today())) : list.length ? `${done} of ${list.length}` : ''),
  mark(hb, n) {
    const t = A.today(); if (hb.amount) return h('span.item-when', { 'data-new': '' }, amount(hb, t, 'ta', true)); const text = hb.week ? `${H.timesIn(hb, D.startOfWeek(t, ws()))} of ${hb.week}` : n ? String(n) : '';
    return h('time.item-when', { title: hb.week ? `${text} times this week` : n ? n + (n === 1 ? ' day' : ' days') + ' in a row' : null, text });
  },
  amount: (hb) => (hb.amount ? h('span.habit-amount', { 'data-new': '' }, amount(hb, A.today(), 'ha'), ' \u00b7 ') : null),
};
/* 12 of 20 pages: press the number to type how much it was, or +5 to add it */
function amount(hb, day, key, short) {
  const n = H.amountOn(hb, day), text = short ? `${H.say(n)} of ${H.say(hb.amount.n)}` : H.ofAmount(hb, day);
  return A.edit({ key: `${key}-${hb.id}`, text, value: n ? H.say(n) : '', label: `${hb.name}, how much today`, kind: 'num', cls: 'amt', max: 12, title: `How much today? A plus sign adds, like +5${hb.amount.unit ? ' ' + hb.amount.unit : ''}`, save(v) {
    v = v.trim(); const more = /^\+/.test(v), x = v === '' || /^0+$/.test(v) ? 0 : H.number(v.replace(/^\+\s*/, '')); if (x == null) return 'Type a number.'; const to = more ? n + x : x; if (to === n) return;
    change((s) => { const y = A.byId(s.habits, hb.id); if (y) H.put(y, day, to); }, `${hb.name}: ${H.say(to)} of ${H.say(hb.amount.n)}${hb.amount.unit ? ' ' + hb.amount.unit : ''}`);
  } });
}

/* ---- in the form of a habit ---- */
habit.words = (hb) => ({ id: hb.id, name: hb.name, days: hb.days.length ? hb.days.slice() : [0, 1, 2, 3, 4, 5, 6], ...(hb.remind ? { remind: S.plain(hb.remind) } : {}), ...(hb.week ? { week: hb.week } : {}), ...(hb.amount ? { much: H.say(hb.amount.n), unit: hb.amount.unit } : {}) });
const oftenPick = (e, note, fk) => h('select.field', { 'aria-label': 'How often', 'data-fk': fk, onchange() { if (this.value) e.week = +this.value; else delete e.week; note(); A.render(); } }, h('option', { value: '', text: 'On these days', selected: !e.week }), [1, 2, 3, 4, 5, 6].map((n) => h('option', { value: String(n), text: `${H.often(n)}, any day${n === 1 ? '' : 's'}`, selected: e.week === n })));
habit.rows = (e, note) => [h('div.habit-remind', { key: 'often', 'data-new': '' }, oftenPick(e, note, 'he-often')),
  h('div.habit-remind.habit-much', { key: 'much', 'data-new': '' }, h('span.dim', { text: 'Amount a day' }), h('input.field.much', { type: 'text', inputmode: 'decimal', value: e.much || '', placeholder: '20', 'aria-label': 'Amount a day', 'data-fk': 'he-much', maxlength: 9, autocomplete: 'off', oninput() { e.much = this.value; note(); this.removeAttribute('aria-invalid'); } }), h('input.field.unit', { type: 'text', value: e.unit || '', placeholder: 'pages', 'aria-label': 'Of what', 'data-fk': 'he-unit', maxlength: 20, dir: 'auto', autocomplete: 'off', oninput() { e.unit = this.value; note(); } }), h('span.dim', { text: 'Leave it empty for a plain tick' }))];
/* a number that is none is pointed out instead of being thrown away */
habit.fine = (e) => { if (!e.much?.trim() || H.number(e.much)) return true; const i = document.querySelector('[data-fk="he-much"]'); i?.setAttribute('aria-invalid', 'true'); i?.focus(); A.toast('The amount is not a number.'); return false; };
habit.save = (x, e) => {
  if (e.week) { x.week = e.week; x.days = []; } else delete x.week; const n = e.much?.trim() ? H.number(e.much) : null; if (!n) { delete x.amount; delete x.part; return; }
  H.ask(x, n, (e.unit || '').trim().slice(0, 20), A.today());
};
/* a goal that counts a habit: its days, or all it did added up, like the pages. In the list a habit with an amount stands twice */
habit.total = H.total; habit.adds = (g) => !!g.adds && !!A.byId(S.get().habits, g.habitId)?.amount; habit.added = (g, n, year) => `${H.say(n)} ${A.byId(S.get().habits, g.habitId).amount.unit || 'in all'} in ${year}`;
habit.options = (hb, g) => { const on = g.habitId === hb.id, one = (value, text, selected) => h('option', { value, text, selected }); return hb.amount ? [one(hb.id, `${hb.name}, its days`, on && !g.adds), one(hb.id + '\n+', `${hb.name}, ${hb.amount.unit || 'amounts'} added up`, on && !!g.adds)] : one(hb.id, hb.name, on); };
habit.link = (goal, v, s) => { const [id, adds] = v.split('\n'); goal.habitId = id || null; if (adds) goal.adds = true; else delete goal.adds; const unit = adds && A.byId(s.habits, id)?.amount?.unit; if (unit && goal.target && !goal.target.unit) goal.target.unit = unit; };
/* a new one: how often, beside its days */
let fresh = {}; habit.fresh = () => fresh; habit.often1 = () => h('span.habit-often', { 'data-new': '' }, oftenPick(fresh, () => {}, 'hn-often')); habit.make = (x) => { if (fresh.week) { x.week = fresh.week; x.days = []; } fresh = {}; return x; };

/* ---- days that pause the streaks ---- */
let from = null, to = null;
const span = (p) => { const t = A.today(), one = (d) => D.label(d, t); return p.from === p.to ? one(p.from) : `${one(p.from)} to ${one(p.to).toLowerCase().startsWith('to') ? one(p.to).toLowerCase() : one(p.to)}`; };
function restDays(anchor) {
  from = to = A.today();
  A.panel(anchor, 'Days that pause your streaks', () => {
    const t = A.today(), list = H.pauses(days(), D.addDays(t, -60)).reverse(), box = (v, label, fk, set) => h('input.field', { type: 'date', value: v, min: '2020-01-01', max: '2099-12-31', 'aria-label': label, 'data-fk': fk, onchange() { if (D.isDateStr(this.value)) set(this.value); A.popRedraw(); } });
    const set = (why, name) => { const n = D.diffDays(from, to) + 1; if (n > 366) { A.toast('That is more than a year.'); return; } change((s) => H.pause(s.days, from, to, why), `${name}: ${span({ from, to }).replace(/^(Today|Tomorrow|Yesterday)/, (x) => x.toLowerCase())}`); A.popRedraw(); };
    return [h('h3', { key: 't', text: 'Days that pause your streaks' }), h('p.help', { key: 'h', text: 'Nothing is expected on them, so a streak goes on afterwards. What you tick anyway still counts.' }),
      h('div.rest-from', { key: 'd' }, box(from, 'First day', 'rd-from', (v) => { from = v; if (to < v) to = v; }), h('span.dim', { text: 'to' }), box(to, 'Last day', 'rd-to', (v) => { to = v; if (from > v) from = v; })),
      h('div.pop-chips', { key: 'b', role: 'group', 'aria-label': 'Why' }, H.OFF.map(([id, name]) => h('button.btn.small', { type: 'button', key: id, text: name, 'data-fk': 'rd-' + id, 'aria-pressed': String(from === to && off(from) === id), onclick: () => set(id, name) }))),
      list.length ? h('div.poplist', { key: 'l' }, list.map((p) => h('div.poprow.rest-row', { key: p.from }, h('span', { text: span(p) }), h('i', { text: H.offName(p.off) }), h('button.icon-btn.small', { type: 'button', 'aria-label': `Take off: ${H.offName(p.off)}, ${span(p)}`, title: 'Take it off', 'data-fk': 'rx-' + p.from, onclick() { change((s) => H.pause(s.days, p.from, p.to, null), 'Taken off'); A.popRedraw(); } }, icon('x'))))) : null];
  });
}
habit.restButton = () => { const now = off(A.today()); return h('span.rest-days', { 'data-new': '' }, h('button.btn', { type: 'button', text: now ? `${H.offName(now)} today` : 'Rest days', title: 'Sick, travel and rest days pause your streaks', 'aria-pressed': now ? 'true' : null, 'data-fk': 'rest-days', onclick() { restDays(this); } })); };
