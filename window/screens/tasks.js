/* Life areas, deadlines and carrying over, on the screens. The rules are in shared/tasks.js. A.task holds what the planner's own screens ask for;
   a task without an area or a deadline looks and works as before. data-new marks what only the Windows app has. */
import * as T from '/shared/tasks.js';
import { trained } from '/shared/day.js';
import { BEFORE, NEVER, leadOf } from '/shared/reminders.js';
const { app: A, store: S, dates: D } = window.WP, { h, icon, ui } = A, $ = (id) => document.getElementById(id);
const own = () => S.get().own, mine = () => T.areas(own()), areaOf = (id) => T.areaOf(own(), id), clock = () => A.profile().clock, many = (n, word) => `${A.num(n)} ${word}${n === 1 ? '' : 's'}`;
const words = (it) => { const d = T.deadline(it, A.today()); return d ? T.dueWords(d, A.today(), clock()) : ''; }, upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/* the area that is shown now: null for all of them. It never stays on overnight or after a restart */
let shownDay = null; const showing = () => { if (ui.area != null && shownDay !== A.today()) ui.area = null; return ui.area ?? null; };

/* ---- the marks in a row: how the deadline stands, and the area while all of them are shown. small: on a card in Week ---- */
function tags(o, small) {
  const it = o.item, d = !o.done && T.deadline(it, A.today()), area = showing() == null && areaOf(it.area), out = [];
  if (d) { const w = T.dueWords(d, A.today(), clock()), more = d.after && !d.late ? `. It is planned for after that` : ''; out.push(h('span.duetag' + (d.short ? '.warn' : ''), { key: 'due', 'data-new': '', title: upper(w) + more }, icon('flag'), h('span', { text: !small ? w : d.late ? 'overdue' : w.replace(/^due /, '') }))); }
  if (area) out.push(h('span.areatag', { key: 'area', 'data-new': '', text: area.name, dir: 'auto' }));
  if (it.moved >= T.OFTEN && !o.done) out.push(h('span.areatag', { key: 'moved', 'data-new': '', text: `moved ${it.moved} times` }));
  return out.length ? out : null;
}

/* ---- one area at a time: the button in Today and Week ---- */
function picker(where) {
  const now = showing(), name = now == null ? 'All areas' : now === '' ? 'No area' : areaOf(now)?.name ?? 'All areas';
  return h('button.areapick' + (now == null ? '' : '.on'), { type: 'button', key: 'areas', 'data-new': '', 'data-fk': 'areas-' + where, title: 'Show one area of your life', 'aria-label': `Showing ${name}. Change`, onclick(e) { e.stopPropagation(); choose(this); } }, h('span', { text: name, dir: 'auto' }), icon('M7 10l5 5 5-5'));
}
function choose(anchor) {
  A.panel(anchor, 'Areas', () => {
    const t = A.today(), open = S.get().items.filter((x) => !x.repeat && !x.done && !x.cal), left = (id) => open.filter((x) => T.inArea(x, id, own())).length, row = (id, name) => h('button.poprow' + (showing() === id ? '.sel' : ''), { type: 'button', key: 'a' + id, 'data-fk': 'area-' + (id ?? 'all'), onclick() { ui.area = id; shownDay = t; A.closePop(); A.render(); } }, h('span', { text: name, dir: 'auto' }), h('i', { text: id == null ? '' : A.num(left(id)) }));
    return [h('h3', { key: 't', text: 'Show' }), h('div.poplist.tall', { key: 'l' }, row(null, 'All areas'), mine().map((a) => row(a.id, a.name)), row('', 'No area')), h('div.pop-foot', { key: 'f' }, h('button.btn.small.ghost', { type: 'button', text: 'Change the list', 'data-fk': 'area-edit', onclick() { A.closePop(); A.go('settings'); setTimeout(() => { const x = document.querySelector('.settingsview [data-fk^="ar-"]'); x?.scrollIntoView({ block: 'center' }); x?.focus(); }, 60); } }))];
  });
}

/* ---- the three extra lines in the window of a task ---- */
function form(it, changed) {
  const areaI = h('select.field', { 'aria-label': 'Area', 'data-fk': 'e-area', onchange: changed }, h('option', { value: '', text: 'No area' }), mine().map((a) => h('option', { value: a.id, text: a.name, selected: it.area === a.id }))); if (!areaOf(it.area)) areaI.value = '';
  const dayI = h('input.field', { type: 'date', value: it.due || '', 'aria-label': 'Deadline', 'data-fk': 'e-due', oninput: look }), timeI = h('input.field', { type: 'time', value: it.dueAt == null ? '' : `${D.pad(Math.floor(it.dueAt / 60))}:${D.pad(it.dueAt % 60)}`, 'aria-label': 'Hour of the deadline', oninput: look }), none = h('button.btn.small', { type: 'button', text: 'No deadline', onclick() { dayI.value = timeI.value = ''; look(); } }), say = h('p.help.warn', { hidden: true });
  const day = () => (D.isDateStr(dayI.value) ? dayI.value : null), at = () => { const m = /^(\d{2}):(\d{2})/.exec(timeI.value); return day() && m ? +m[1] * 60 + +m[2] : null; }; let planned = () => null;
  function look() { none.hidden = timeI.hidden = !day(); const p = planned(); say.hidden = !(day() && p && p > day()); say.textContent = 'It is planned for after its deadline.'; changed(); }
  const dueRow = h('div.form-row', { 'data-new': '' }, h('label', { text: 'Deadline' }), h('div.form-cell', null, h('div.form-cell.inline', null, dayI, timeI, none), say)); none.hidden = timeI.hidden = !day();
  /* when it reminds. Only a thing with a time does, so the line is there as long as there is one */
  const usual = leadOf({ cal: it.cal }), leadI = h('select.field', { 'aria-label': 'Reminder', 'data-fk': 'e-remind', onchange: changed }, [...BEFORE, NEVER].map((n) => h('option', { value: String(n), text: n === NEVER ? 'No reminder' : n ? `${n < 60 ? `${n} minutes` : n === 60 ? '1 hour' : `${n / 60} hours`} before` : 'At its time', selected: n === leadOf(it) }))), leadRow = h('div.form-row', { 'data-new': '' }, h('label', { text: 'Reminder' }), h('div.form-cell', null, leadI));
  queueMicrotask(() => { const box = leadRow.parentElement, tm = box?.querySelector('input[aria-label="Time"]'); if (!tm) return; const see = () => { leadRow.hidden = !tm.value; }; box.addEventListener('input', see); box.addEventListener('click', () => setTimeout(see)); see(); });
  return {
    rows: [leadRow, h('div.form-row', { 'data-new': '' }, h('label', { text: 'Area' }), h('div.form-cell', null, areaI)), dueRow],
    /* a repeating thing has no deadline. when: tells the day it is planned for */
    once(on, when) { dueRow.hidden = !on; planned = when; const p = planned(); say.hidden = !(on && day() && p && p > day()); say.textContent = 'It is planned for after its deadline.'; },
    read(f) { f.area = areaI.value || null; f.due = dueRow.hidden ? null : day(); f.dueAt = dueRow.hidden ? null : at(); f.remind = +leadI.value === usual ? null : +leadI.value; },
    words: () => (areaI.value === (it.area || '') && (day() || '') === (it.due || '') && at() === (it.dueAt ?? null) && +leadI.value === leadOf(it) ? undefined : [areaI.value, dayI.value, timeI.value, leadI.value]),
    back(w) { if (!w) return; [areaI.value, dayI.value, timeI.value] = w; if (w[3]) leadI.value = w[3]; none.hidden = timeI.hidden = !day(); },
  };
}

const put = (x, k, v) => { if (v == null || v === '') delete x[k]; else x[k] = v; };
A.task = {
  /* a finished workout ticks the gym task of that day, in the same step, so Undo takes both back */
  trained: (s, day) => trained(s.items, day, window.WP.train.sessionOn(s.workout, day)?.name || ''),
  tags, picker, form, areaOf,
  shown: (it) => { const show = showing(); return show == null || T.inArea(S.plain(it), show, S.plain(own())); },
  pushed: (it, to) => T.pushed(it, to, A.today()),
  /* something new. While one area is shown, what is added belongs to it */
  add(it, r) { put(it, 'area', r.area || (showing() || null)); if (r.due && !it.repeat) { it.due = r.due; put(it, 'dueAt', r.dueAt); } },
  /* f: what the window of a task gives back. Changes in a row leave these parts alone */
  save(x, f) { if ('area' in f) put(x, 'area', f.area); if ('remind' in f) put(x, 'remind', f.remind); if ('due' in f) { put(x, 'due', f.due); put(x, 'dueAt', f.due ? f.dueAt : null); } if (x.repeat) { delete x.due; delete x.dueAt; delete x.moved; } },
  /* a sentence with "#study" or "due friday" in it */
  read: (text, o, day, read) => T.readMore(text, read, mine(), !!o.commands && day === A.today()),
  said(x) { const a = areaOf(x.area), d = x.due && words({ due: x.due, dueAt: x.dueAt, date: x.date }); return [d ? h('span.duetag', { 'data-new': '' }, icon('flag'), h('span', { text: d })) : null, a ? h('span.areatag', { 'data-new': '', text: a.name, dir: 'auto' }) : null]; },
  told: (x) => (x.due ? ', ' + words({ due: x.due, dueAt: x.dueAt, date: x.date }) : ''),
  /* the deadlines of a day in Week, on the day they are due */
  dues(day, small) {
    const list = S.get().items.filter((x) => x.due === day && !x.done && A.task.shown(x)); if (!list.length) return null;
    return h('ul.dues', { key: 'dues', 'data-new': '' }, list.slice(0, small ? 1 : 4).map((x) => h('li', { key: 'due-' + x.id }, h('button.duetag', { type: 'button', 'data-fk': `due-${x.id}-${day}`, title: `${x.title}, deadline${x.dueAt == null ? '' : ' ' + D.fmtTime(x.dueAt, clock())}`, onclick: (e) => { e.stopPropagation(); A.editItem(x.id, x.date); } }, icon('flag'), h('span', { text: x.title, dir: 'auto' })))), list.length > (small ? 1 : 4) ? h('li.dim', { key: 'more', text: `${list.length - (small ? 1 : 4)} more` }) : null);
  },
};

/* ---- the first opening of a new day: what was left from the days before ---- */
let since = null, parting = null;   /* since: the day it was last open. parting: the task being broken up, and the words for it */
const isOpen = () => $('sheet').open && $('sheet')._kind === 'carry', left = () => T.leftOver(S.get().items, A.today(), since);
function move(ids, said) { const t = A.today(), undo = A.change((s) => { for (const id of ids) { const it = A.findItem(id, s); if (!it?.date) continue; T.pushed(it, t, t); const by = D.diffDays(it.date, t); it.date = t; if (it.end) it.end = D.addDays(it.end, by); } }); A.toast(said, undo); }
const from = (o) => { const n = D.diffDays(o.date, A.today()); return n === 1 ? 'yesterday' : n < 7 ? D.DAY_NAMES[D.dow(o.date)] : D.label(o.date, null, { plain: true }).replace(/^\w+, /, ''); };
function ask() {
  const { again, often, older } = left(), all = [...again, ...often]; if (!all.length) { if (isOpen()) A.closeSheet(); return; }
  const was = isOpen(), day = from(all[0]), one = all.every((x) => from(x) === day), row = (x, extra) => A.itemRow({ item: x, date: x.date, done: false }, { back: ask, meta: h('span', { text: from(x) }), extra });
  A.openSheet('Left from before', (box) => box.append(h('div.daysheet.carry', null,
    h('div.head', null, h('h2', { text: `${many(all.length, 'thing')} left from ${one ? day : 'the last days'}` }), h('button.icon-btn', { type: 'button', 'aria-label': 'Close', 'data-fk': 'carry-x', onclick: A.closeSheet }, icon('x'))),
    again.length ? h('ul.list.late', { key: 'again' }, again.map((x) => row(x, h('button.btn.small', { type: 'button', text: 'To today', 'aria-label': 'Move to today: ' + x.title, 'data-fk': 'ca-' + x.id, onclick: () => move([x.id], 'Moved to today') })))) : null,
    often.length ? h('div.often', { key: 'often' }, h('p', { text: often.length === 1 ? 'This one was moved three times already. What now?' : 'These were moved three times already. What now?' }), h('ul.list', null, often.map((x) => [row(x), parting?.id === x.id ? parts(x) : h('li.often-ways', { key: 'w-' + x.id },
      h('button.btn.small', { type: 'button', text: 'Do it today', 'data-fk': 'co-' + x.id, onclick: () => move([x.id], 'It is in today\u2019s plan') }),
      h('button.btn.small', { type: 'button', text: 'Break it up', 'data-fk': 'cb-' + x.id, onclick: () => { parting = { id: x.id, text: (x.checks || []).filter((c) => !c.done).map((c) => c.text).join('\n') }; ask(); $('sheet').querySelector('.parts textarea')?.focus(); } }),
      h('button.btn.small.ghost', { type: 'button', text: 'Drop it', 'data-fk': 'cd-' + x.id, onclick: () => A.toast('Dropped', A.act.remove(x.id, x.date, 'all')) }))]))) : null,
    older ? h('p.help', { key: 'older', text: `${many(older, 'older one')} ${older === 1 ? 'is' : 'are'} still on Today, under \u201cleft from earlier\u201d.` }) : null,
    h('div.sheet-actions', { key: 'foot' }, h('span.grow'), h('button.btn' + (again.length ? '.ghost' : ''), { type: 'button', text: 'Not now', 'data-fk': 'carry-no', onclick: A.closeSheet }), again.length ? h('button.btn.solid', { type: 'button', text: again.length === 1 ? 'Move it to today' : `Move ${often.length ? 'the other ' : 'all '}${again.length} to today`, 'data-fk': 'carry-all', onclick: () => move(again.map((x) => x.id), `Moved ${again.length} to today`) }) : null))), 'carry');
  /* a key that was meant for something else moves nothing */
  if (!was) $('sheet').querySelector('[data-fk="carry-no"]')?.focus();
}
function parts(x) {
  const make = () => { const list = T.smaller(S.plain(x), parting.text.split('\n'), A.today(), S.uid); if (!list.length) return; parting = null; const undo = A.change((s) => { const i = s.items.findIndex((y) => y.id === x.id); s.items.splice(i, 1, ...list); }); A.toast(list.length === 1 ? 'It is in today\u2019s plan' : `${many(list.length, 'smaller task')}. The first is in today\u2019s plan, the ${list.length === 2 ? 'other is' : 'others are'} in Later`, undo); };
  return h('li.parts', { key: 'w-' + x.id }, h('textarea.field', { rows: 3, value: parting.text, 'aria-label': 'Smaller parts, one on each line', placeholder: 'Smaller parts, one on each line', 'data-fk': 'parts', 'data-draft': true, dir: 'auto', maxlength: 4000, oninput() { parting.text = this.value; } }), h('p.help', { text: 'The first one goes to today, the others to Later.' }), h('div.often-ways', null, h('button.btn.small.solid', { type: 'button', text: 'Make these tasks', 'data-fk': 'parts-ok', onclick: make }), h('button.btn.small.ghost', { type: 'button', text: 'Cancel', 'data-fk': 'parts-no', onclick: () => { parting = null; ask(); } })));
}
/* once a day, when the planner is in front of the person and nothing else is being done */
function look() {
  const t = A.today(), seen = own().seen; if (seen >= t || document.hidden || $('app')?.hidden !== false || !S.get().profile.setup || $('sheet').open || A.popOpen() || A.editing() || document.activeElement?.value) return;
  since = seen; const { again, often } = left(); S.change((s) => { s.own.seen = t; }, { silent: true }); if (again.length || often.length) ask();
}
if ($('app')) {
  S.on(() => { if (isOpen()) ask(); });
  setInterval(look, 5000); document.addEventListener('visibilitychange', look); new MutationObserver(() => setTimeout(look, 400)).observe($('app'), { attributes: true, attributeFilter: ['hidden'] });
}
