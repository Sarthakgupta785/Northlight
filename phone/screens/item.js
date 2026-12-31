/* One task: what it is, and what can be done with it from here: tick it, an hour later, tomorrow. */
import { h, icon, tick } from '../kit.js';
import * as M from '../plan.js';
import D from '../shared/dates.js';
import { hourLater, startOn } from '../shared/phone.js';
import { areaOf, deadline, dueWords } from '../shared/tasks.js';
import { amountOn, ofAmount, number, say } from '../shared/habits.js';
import { isGym, workoutOf } from '../shared/day.js';
import { ui, go, openSheet, closeSheet, redrawSheet, toast } from '../app.js';

export function openItem(id, of) {
  openSheet('Task', () => {
    const s = M.get(), it = s.items.find((x) => x.id === id), t = M.today(); if (!it || !D.isDateStr(of)) return null; const done = it.repeat ? !!it.doneOn?.[of] : it.done, tm = D.timeOn(it, of), area = areaOf(s.own, it.area), due = deadline(it, t), late = hourLater(it, of, M.now()), next = D.addDays(t, 1), gym = !done && of === t && !it.cal && !M.off('workout') && workoutOf(s.workout, of), put = (a, said) => { closeSheet(); toast(said, M.act(a)); };
    const at = [D.label(of, t, { long: true }), tm != null ? M.time(tm) : it.part || '', it.dur && tm != null ? D.fmtDur(it.dur) : ''].filter(Boolean).join(', '), said = D.label(late.to, t).toLowerCase(), hour = M.time(late.time);
    return [h('div.item-head', { key: 't' }, tick(done, it.title, 'it-done', () => M.act({ do: 'task', item: id, of, yes: !done }), true), h('h2' + (done ? '.was' : ''), { text: it.title, dir: 'auto' })),
      h('ul.facts', { key: 'f' }, h('li', null, icon('week'), h('span', { text: at })), it.repeat ? h('li', null, icon('repeat'), h('span', { text: D.repeatText(it.repeat, it.date) })) : null, area ? h('li', null, icon('today'), h('span', { text: area.name, dir: 'auto' })) : null, due ? h('li' + (due.short || due.late ? '.warn' : ''), null, icon('flag'), h('span', { text: dueWords(due, t, M.clock()).replace(/^./, (c) => c.toUpperCase()) })) : null, it.note ? h('li', null, icon('note'), h('span.words', { text: it.note, dir: 'auto' })) : null),
      it.checks ? h('ul.list.steps', { key: 's' }, it.checks.map((c) => { const yes = c.on ? !!c.on[of] : c.done; return h('li.item' + (yes ? '.done' : ''), { key: c.id }, tick(yes, c.text, 'st-' + c.id, () => M.act({ do: 'step', item: id, step: c.id, of, yes: !yes })), h('span.item-title', { text: c.text, dir: 'auto' })); })) : null,
      gym && isGym(it.title, gym.name) ? h('button.btn.wide', { type: 'button', key: 'g', 'data-fk': 'it-gym', onclick() { closeSheet(); if (ui.tab !== 'workout') go('workout'); } }, h('span', { text: gym.name }), icon('right')) : null,
      h('div.ways', { key: 'w' }, done ? null : [tm != null && of >= D.addDays(t, -1) ? h('button.btn', { type: 'button', 'data-fk': 'it-hour', onclick: () => put({ do: 'delay', item: id, of, to: startOn(it, of, late.to), time: late.time }, `Moved to ${late.to === t ? '' : said + ', '}${hour}`) }, h('span', { text: 'An hour later' }), h('small', { text: late.to === t ? hour : `${said}, ${hour}` })) : null,
        of < t ? h('button.btn', { type: 'button', 'data-fk': 'it-today', onclick: () => put({ do: 'move', item: id, of, to: startOn(it, of, t) }, 'Moved to today') }, h('span', { text: 'To today' })) : null,
        of !== next ? h('button.btn', { type: 'button', 'data-fk': 'it-next', onclick: () => put({ do: 'move', item: id, of, to: startOn(it, of, next) }, 'Moved to tomorrow') }, h('span', { text: 'To tomorrow' }), h('small', { text: D.DAY_NAMES[D.dow(next)] })) : null]), h('button.btn.solid.wide', { type: 'button', key: 'd', text: done ? 'Close' : 'Done', 'data-fk': 'it-ok', onclick() { if (!done) M.act({ do: 'task', item: id, of, yes: true }); closeSheet(); } }), done ? null : h('button.btn.ghost.wide', { type: 'button', key: 'x', text: 'Close', 'data-fk': 'it-x', onclick: closeSheet })];
  });
}
/* a habit, as its reminder opens it. One with an amount asks how much it was */
export function openHabit(id, of) {
  let typed = null, wrong = false;
  openSheet('Habit', () => {
    const x = M.get().habits.find((y) => y.id === id); if (!x || !D.isDateStr(of)) return null; const done = !!x.log[of], flip = (yes) => M.act({ do: 'habit', habit: id, of, yes });
    return [h('div.item-head', { key: 't' }, tick(done, x.name, 'ha-done', () => flip(!done), true), h('h2' + (done ? '.was' : ''), { text: x.name, dir: 'auto' })), h('ul.facts', { key: 'f' }, h('li', null, icon('habits'), h('span', { text: `Habit, ${D.label(of, M.today()).toLowerCase()}${x.amount ? `, ${ofAmount(x, of)}` : ''}` }))),
      x.amount ? h('form.much', { key: 'm', onsubmit(e) { e.preventDefault(); const t = (typed ?? '').trim(), n = /^0+$/.test(t) ? 0 : number(t); if (n == null) { wrong = true; redrawSheet(); return; } closeSheet(); toast(`${x.name}: ${say(n)} of ${say(x.amount.n)}${x.amount.unit ? ' ' + x.amount.unit : ''}`, M.act({ do: 'much', habit: id, of, n })); } }, h('input.field', { type: 'text', inputmode: 'decimal', key: 'i', value: typed ?? (amountOn(x, of) ? say(amountOn(x, of)) : ''), placeholder: '0', 'aria-label': 'How much', 'data-fk': 'ha-much', maxlength: 9, autocomplete: 'off', oninput() { typed = this.value; if (wrong) { wrong = false; redrawSheet(); } } }), h('span', { key: 'u', text: x.amount.unit || `of ${say(x.amount.n)}` }), h('button.btn', { key: 'b', type: 'submit', text: 'Save', 'data-fk': 'ha-save' })) : null, wrong ? h('p.help.warn', { key: 'w', text: 'That is not a number.' }) : null, h('button.btn.solid.wide', { type: 'button', key: 'd', text: done ? 'Close' : x.amount ? 'All of it' : 'Done', 'data-fk': 'ha-ok', onclick() { if (!done) flip(true); closeSheet(); } }), done ? null : h('button.btn.ghost.wide', { type: 'button', key: 'x', text: 'Close', onclick: closeSheet })];
  });
}
