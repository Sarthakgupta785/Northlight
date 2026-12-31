/* What reminds, and when: the panel in Settings, the person's own reminders, and the line in the form of a habit. The rules are in shared/reminders.js. Everything can be taken back with Undo. */
import * as R from '/shared/reminders.js';
import { slots } from '/shared/diet.js';
import { names, adder } from './own-lists.js';
const { app: A, store: S, dates: D } = window.WP, { h } = A, own = () => S.get().own, clock = (m) => D.fmtTime(m, A.profile().clock), two = (m) => `${D.pad(Math.floor(m / 60))}:${D.pad(m % 60)}`, typed = (t) => { const m = /^(\d{2}):(\d{2})/.exec(t); return m ? +m[1] * 60 + +m[2] : null; }, upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const change = (f, said) => { const undo = A.change((s) => f(s.own)); if (undo && said) A.toast(said, undo); return undo; };
/* one part of what was set. What is as usual is not kept */
const put = (k, v, said) => change((o) => { const r = { ...S.plain(o.remind || {}), [k]: v }, good = R.cleanRemind(r); if (good) o.remind = good; else delete o.remind; }, said);
const timeBox = (value, label, fk, save) => h('input.field.timef', { type: 'time', value: two(value), 'aria-label': label, 'data-fk': fk, onchange() { const m = typed(this.value); if (m == null || save(m) === false) this.value = two(value); } });

/* ---- which kinds, on the PC and, once one is connected, on the phone ---- */
const section = { meal: 'diet', habit: 'habits', saving: 'savings', workout: 'workout', review: 'review' }, kinds = () => R.KINDS.filter((k) => !section[k.id] || A.on(section[k.id])), here = () => (A.phoneOn ? [['pc', 'PC'], ['phone', 'Phone']] : [['pc', 'PC']]);
function flip(where, k) { const was = R.wants(own(), where, k.id), list = own().remind?.[where] || []; put(where, was ? [...S.plain(list), k.id] : list.filter((x) => x !== k.id), `${k.name}: ${was ? 'no reminders' : 'reminders'} on your ${where === 'pc' ? 'PC' : 'phone'}`); }
const row = (k) => h('div.set-row', { key: k.id }, h('div.set-label', null, h('span', { text: k.name })), here().length === 1 ? h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(R.wants(own(), 'pc', k.id)), 'aria-label': k.name, 'data-fk': 're-pc-' + k.id, onclick: () => flip('pc', k) }, h('i'))
  : h('div.daypick', { role: 'group', 'aria-label': k.name }, here().map(([w, name]) => h('button', { type: 'button', key: w, text: name, 'aria-pressed': String(R.wants(own(), w, k.id)), 'data-fk': `re-${w}-${k.id}`, onclick: () => flip(w, k) }))));

/* ---- the person's own reminders ---- */
const mine = () => own().mine || [], plain = () => mine().map((x) => ({ ...S.plain(x), days: [...(x.days || [])] })), set = (list, said) => change((o) => { if (list.length) o.mine = list; else delete o.mine; }, said), swap = (x, more, said) => set(plain().map((y) => (y.id === x.id ? { ...y, ...more } : y)), said);
const daysText = (x) => (x.days?.length ? D.repeatText({ freq: 'week', days: x.days }) : 'Every day');
function pickDays(anchor, id) {
  A.panel(anchor, 'Days', () => { const x = mine().find((y) => y.id === id); if (!x) { setTimeout(() => A.closePop(true)); return null; } const on = x.days?.length ? x.days : [0, 1, 2, 3, 4, 5, 6], ws = A.profile().weekStart;
    return [h('h3', { key: 't', text: x.name, dir: 'auto' }), h('div.daypick', { key: 'd', role: 'group', 'aria-label': 'Days of the week' }, [0, 1, 2, 3, 4, 5, 6].map((k) => (k + ws) % 7).map((d) => h('button', { type: 'button', key: String(d), text: D.DAY_SHORT[d], 'aria-label': D.DAY_NAMES[d], 'aria-pressed': String(on.includes(d)), 'data-fk': 'rmd' + d, onclick() { const next = on.includes(d) ? on.filter((y) => y !== d) : [...on, d].sort(); if (!next.length) return; swap(x, { days: next.length === 7 ? [] : next }); A.popRedraw(); } })))]; });
}
function add(box) { const name = box.value.trim(); if (!name) return; if (mine().length >= 40) { A.toast('That is enough reminders.'); return; } const id = S.uid(); box.value = ''; set([...plain(), { id, name, at: 720, days: [] }], `${name} added, every day at ${clock(720)}`); document.querySelector(`[data-fk="rmt-${id}"]`)?.focus(); }
const own1 = () => [h('h3', { key: 'mh', text: 'My own reminders' }), names(mine(), { fk: 'rm-', label: 'Reminder', rename(x, box) { const n = box.value.trim(); if (n === x.name) return; if (!n) { box.value = x.name; return; } swap(x, { name: n }, `${x.name} is now called ${n}`); }, remove: (x) => set(plain().filter((y) => y.id !== x.id), `${x.name} removed`),
  more: (x) => [timeBox(x.at, `Time of ${x.name}`, 'rmt-' + x.id, (m) => { if (m !== x.at) swap(x, { at: m }, `${x.name} at ${clock(m)}`); }), h('button.btn.small', { type: 'button', text: daysText(x), title: 'Change the days', 'aria-label': `${x.name}: ${daysText(x)}. Change the days`, 'data-fk': 'rmp-' + x.id, onclick() { pickDays(this, x.id); } })] }), adder('rm-new', 'Add a reminder, like: take vitamins', add)];

A.remindPanel = () => {
  const q = R.quietOf(own()), on = A.profile().reminders || A.phoneOn;
  return h('section.panel.glass.lens.own-lists.reminding', { key: 'reminding', 'data-new': '', 'aria-label': 'What reminds you' }, h('h2', { text: 'What reminds you' }), on ? null : h('p.help.warn', { key: 'off', text: 'Reminders are switched off. Switch them on under Reminders first.' }),
    h('div.sect-list', { key: 'k' }, kinds().map(row)),
    A.on('savings') ? h('div.set-row', { key: 'ev' }, h('div.set-label', null, h('span', { text: 'Savings come again' }), h('small', { text: 'Until you tick the day' })), h('select.field', { 'aria-label': 'Savings come again', 'data-fk': 're-every', onchange() { put('every', +this.value, `Savings come again every ${this.selectedOptions[0].textContent.replace(/^Every /, '')}`); } }, R.EVERY.map((n) => h('option', { value: String(n), text: n === 60 ? 'Every hour' : `Every ${n / 60} hours`, selected: n === q.every })))) : null,
    h('div.set-row', { key: 'qh' }, h('div.set-label', null, h('span', { text: 'Quiet hours' }), h('small', { text: A.phoneOn ? 'When you did not say Good night' : 'What waited comes afterwards' })), h('div.form-cell.inline', null, timeBox(q.from, 'Quiet from', 're-from', (m) => { if (m < 1200 && m > 180) { A.toast('Quiet hours can begin between 8 PM and 3 AM.'); return false; } put('from', m, `Quiet from ${clock(m)}`); }), h('span.dim', { text: 'to' }), timeBox(q.to, 'Quiet until', 're-to', (m) => { if (m < 240 || m > 720) { A.toast('Quiet hours can end between 4 AM and noon.'); return false; } put('to', m, `Quiet until ${clock(m)}`); }))),
    own1());
};

/* ---- a habit: at a time, or at a moment of the day ---- */
const moments = () => R.MOMENTS.filter(([id]) => A.on('diet') || !slots(own()).some((s) => s.id === id));
A.habitReminds = (e, note) => h('div.habit-remind', { key: 'remind', 'data-new': '' }, h('select.field', { 'aria-label': 'Reminder', 'data-fk': 'he-remind', onchange() { if (this.value) e.remind = this.value === 'at' ? { at: 1200 } : { moment: this.value }; else delete e.remind; note(); A.render(); } }, h('option', { value: '', text: 'No reminder', selected: !e.remind }), h('option', { value: 'at', text: 'Remind me at', selected: e.remind?.at != null }), moments().map(([id, name]) => h('option', { value: id, text: `Remind me ${name}`, selected: e.remind?.moment === id }))),
  e.remind?.at != null ? timeBox(e.remind.at, 'Time of the reminder', 'he-at', (m) => { e.remind = { at: m }; note(); }) : null);
A.habitSaid = (hb) => (hb.remind ? h('span', { 'data-new': '', text: ` \u00b7 reminder ${hb.remind.moment ? R.MOMENTS.find(([id]) => id === hb.remind.moment)[1] : 'at ' + clock(hb.remind.at)}` }) : null);
