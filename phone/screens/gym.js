/* The gym: today's workout, one set after another, with last time beside it. Everything is kept on the phone first, so it works without signal. The rules are those of the PC. */
import { h, icon, tick, many } from '../kit.js';
import * as M from '../plan.js';
import D from '../shared/dates.js';
import W from '../shared/workout.js';
import { guess } from '../shared/gym.js';
import { openSheet, closeSheet, redrawSheet, toast, render } from '../app.js';
import { chooseMeal, listed } from './meals.js';

/* what is being typed. It stays while the phone sleeps between two sets */
let at = { day: null, ex: undefined, next: {}, more: {} };
const units = () => { const p = M.get().profile; return { unit: p.weight === 'lb' ? 'lb' : 'kg', dist: p.dist === 'mi' ? 'mi' : 'km' }; };
const said = (g) => W.setText(g, units()), newId = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), sizeOf = (e) => ({ cardio: ['d', 'sec'], hold: ['sec'], body: ['w', 'r'] })[e.kind] || ['w', 'r'];
const NAME = { w: 'Weight', r: 'Reps', d: 'Distance', sec: 'Time' }, tidy = (n) => Math.round(n * 100) / 100;
const shows = (g, k, run) => (k === 'w' ? (g.w == null ? '' : String(W.weightIn(g, units().unit))) : k === 'd' ? (g.d == null ? '' : String(W.distIn(g, units().dist))) : k === 'sec' ? (g.sec == null ? '' : g.sec < 100 && !run ? String(g.sec) : W.time(g.sec)) : g.r == null ? '' : String(g.r));
const under = (g, k, run) => (k === 'w' ? units().unit : k === 'd' ? units().dist : k === 'r' ? 'reps' : run || g.sec >= 100 ? 'min:sec' : 'seconds');
/* what was typed, as a number of its kind. null: empty. NaN: no number. A run of "25" is 25 minutes, a plank of "25" is 25 seconds */
function typedIn(k, text, run) { const t = text.trim().replace(',', '.'); if (!t) return null; if (k === 'sec') { const p = t.split(/[:.]/); if (!p.every((x) => /^\d+$/.test(x)) || p.length > 3) return NaN; if (run && p.length === 1) return +t * 60; return p.reduce((n, x) => n * 60 + +x, 0); } return /^\d+(\.\d+)?$/.test(t) ? tidy(+t) : NaN; }
function put(g, k, n) { if (k === 'w') { if (n) { g.w = n; g.u = units().unit; } else { delete g.w; delete g.u; } } else if (k === 'd') { g.d = n || null; g.du = units().dist; } else g[k] = k === 'r' && n != null ? Math.round(n) : n; }
const good = (g) => ['w', 'r', 'd', 'sec'].every((k) => g[k] == null || (Number.isFinite(g[k]) && g[k] <= { w: 2000, r: 500, d: 2000, sec: 86400 }[k])) && (g.r > 0 || g.d > 0 || g.sec > 0);

/* a number with a minus and a plus, large enough for a thumb. It can be typed too */
function dial(g, k, fk, again, run) {
  const step = { w: units().unit === 'kg' ? 2.5 : 5, r: 1, d: 0.1, sec: run ? 30 : 5 }[k], value = () => (k === 'w' ? W.weightIn(g, units().unit) : k === 'd' ? W.distIn(g, units().dist) : g[k]) || 0, move = (n) => { put(g, k, Math.max(k === 'r' ? 1 : 0, tidy(value() + n * step))); delete g.typed; delete g.wrong; again(); };
  return h('div.count', { key: k, role: 'group', 'aria-label': NAME[k] }, h('button.icon-btn', { type: 'button', 'aria-label': `Less ${NAME[k].toLowerCase()}`, 'data-fk': `${fk}-${k}-less`, onclick: () => move(-1) }, icon('M6 12h12')),
    h('label', null, h('input', { type: 'text', inputmode: k === 'sec' ? 'text' : 'decimal', value: g.typed?.[k] ?? shows(g, k, run), placeholder: k === 'w' ? '\u2013' : '0', 'aria-label': NAME[k], 'data-fk': `${fk}-${k}`, maxlength: 8, autocomplete: 'off', onfocus() { this.select(); }, oninput() { (g.typed ||= {})[k] = this.value; const n = typedIn(k, this.value, run); g.wrong = Number.isNaN(n) ? k : null; if (!g.wrong) put(g, k, n); }, onblur() { if (!g.wrong && g.typed) { delete g.typed[k]; again(); } } }), h('span', { text: k === 'w' && shows(g, k) === '' && !g.typed?.w ? 'no weight' : under(g, k, run) })),
    h('button.icon-btn', { type: 'button', 'aria-label': `More ${NAME[k].toLowerCase()}`, 'data-fk': `${fk}-${k}-more`, onclick: () => move(1) }, icon('plus')));
}
const clean = (g) => { const { typed, wrong, ...x } = g; return x; }, bad = (g) => g.wrong || !good(clean(g));

/* the evening meal, once the workout is over */
function after(day, name) {
  if (M.off('diet')) { toast(`${name} is finished`); return; }
  const had = M.get().diet[day]?.meals.evening; if (had?.eaten) toast(`${name} is finished`); else if (had) toast(`${name} is finished. Next: ${had.name}`); else if (!listed('evening')) toast(`${name} is finished`); else { chooseMeal('evening', day); toast(`${name} is finished. Choose what you eat now`); }
}
function logSet(day, e, g) {
  const s = M.get(), was = W.sessionOn(s.workout, day), x = clean(g); for (const k of Object.keys(x)) if (x[k] == null) delete x[k]; if (x.d == null) delete x.du;
  const back = M.act({ do: 'set', of: day, set: { id: newId(), ex: e.id, ...x } }), now = W.sessionOn(M.get().workout, day); delete at.next[e.id]; at.more[e.id] = false; at.ex = undefined;
  render(); if (now?.done && !was?.done) after(day, now.name); else toast(`${e.name}: ${said(x)}`, back);
}
function changeSet(day, e, set, n) {
  const g = { ...set }; delete g.id; delete g.ex; delete g.at;
  openSheet(`Set ${n}`, () => [h('div.head', { key: 't' }, h('h2', { text: e.name, dir: 'auto' }), h('span.meta', { text: `Set ${n}` })), h('div.counts', { key: 'd' }, sizeOf(e).map((k) => dial(g, k, 'sc', redrawSheet, e.kind === 'cardio'))), h('div.ways', { key: 'w' }, h('button.btn', { type: 'button', text: 'Take it out', 'data-fk': 'sc-off', onclick() { closeSheet(); toast('Set taken out', M.act({ do: 'unset', of: day, set: set.id })); } })),
    h('button.btn.solid.wide', { type: 'button', key: 's', text: 'Save', 'data-fk': 'sc-ok', onclick() { if (bad(g)) { toast('That is not a set'); return; } closeSheet(); const x = clean(g); for (const k of Object.keys(x)) if (x[k] == null) delete x[k]; toast(`${e.name}: ${said(x)}`, M.act({ do: 'set', of: day, set: { id: set.id, ex: e.id, ...x } })); } }), h('button.btn.ghost.wide', { type: 'button', key: 'x', text: 'Close', onclick: closeSheet })]);
}
/* another plan for today, or none */
function another(day) {
  openSheet('Today\u2019s workout', () => { const w = M.get().workout, now = W.planOn(w, day), id = now === 'rest' ? 'rest' : now?.id || null, choose = (to, name) => { closeSheet(); if (to !== id) { at.ex = undefined; toast(`Today: ${name}`, M.act({ do: 'plan', of: day, plan: to })); } };
    return [h('h2', { key: 't', text: 'Today\u2019s workout' }), h('div.picks', { key: 'l' }, w.plans.map((p) => h('button.pick' + (p.id === id ? '.sel' : ''), { type: 'button', key: p.id, 'aria-pressed': String(p.id === id), 'data-fk': 'gp-' + p.id, onclick: () => choose(p.id, p.name) }, h('b', { text: p.name, dir: 'auto' }), h('small', { text: p.items.map((i) => W.ex(w, i.ex).name).join(', '), dir: 'auto' }))), h('button.pick' + (id === 'rest' ? '.sel' : ''), { type: 'button', key: 'rest', 'aria-pressed': String(id === 'rest'), 'data-fk': 'gp-rest', onclick: () => choose('rest', 'rest') }, h('b', { text: 'Rest today' }))), h('button.btn.ghost.wide', { type: 'button', key: 'x', text: 'Close', onclick: closeSheet })]; });
}

function exercise(day, w, s, i, open) {
  const e = W.ex(w, i.ex), done = s ? W.doneSets(s, i.ex) : [], last = W.lastTime(w, i.ex, s?.id, day), full = done.length >= i.sets, more = at.more[i.ex], n = Math.max(i.sets, done.length);
  const head = h('button.ex-head', { type: 'button', 'aria-expanded': String(open), 'data-fk': 'gx-' + i.ex, onclick() { at.ex = open ? null : i.ex; render(); } }, h('b', { text: e.name, dir: 'auto' }), h('span' + (full ? '.good' : ''), { text: full ? `${many(done.length, 'set')} done` : `${done.length} of ${many(i.sets, 'set')}` }));
  if (!open) return h('section.panel.glass.ex' + (full ? '.full' : ''), { key: 'e-' + i.ex }, head);
  const row = (k) => {
    const x = done[k], was = last[Math.min(k, last.length - 1)]; if (x) return h('li.item.setrow', { key: x.id }, h('span.tick.still', { 'aria-checked': 'true', 'aria-hidden': 'true' }, icon('check')), h('button.item-title', { type: 'button', 'data-fk': 'gs-' + x.id, 'aria-label': `Set ${k + 1}, ${said(x)}. Change`, onclick: () => changeSet(day, e, x, k + 1) }, h('span', { text: said(x) })), h('span.item-when', { text: was && last[k] ? `last ${said(was)}` : '' }));
    if (k > done.length || (k === done.length && !(k < i.sets || more))) return h('li.item.setrow.later', { key: 's' + k }, h('span.setno', { text: String(k + 1) }), h('span.item-title', { text: was ? `Last time ${said(last[k] || was)}` : 'Not done yet' }));
    const g = (at.next[i.ex] ||= guess(e, done, last, units())), save = () => { document.activeElement?.blur?.(); if (bad(g)) { toast(g.wrong ? 'That is not a number' : 'Type how much it was'); return; } logSet(day, e, g); };
    return h('li.setnow', { key: 'now' }, h('div.head', null, h('b', { text: `Set ${k + 1}` }), h('span.meta', { text: last[k] ? `Last time ${said(last[k])}` : was ? `Last set ${said(was)}` : 'The first time' })), h('div.counts', null, sizeOf(e).map((x2) => dial(g, x2, 'gn', render, e.kind === 'cardio'))), h('button.btn.solid.wide', { type: 'button', 'data-fk': 'gn-ok', onclick: save }, h('span', { text: 'Set done' }), icon('check')));
  };
  return h('section.panel.glass.ex', { key: 'e-' + i.ex }, head, h('ul.list', { key: 'l' }, Array.from({ length: n + (more && full ? 1 : 0) }, (_, k) => row(k))), full && !more ? h('button.btn.wide', { type: 'button', key: 'm', text: 'One more set', 'data-fk': 'gn-more', onclick() { at.more[i.ex] = true; render(); } }) : null);
}

export function gym() {
  const s = M.get(), w = s.workout, day = M.today(); if (at.day !== day) at = { day, ex: undefined, next: {}, more: {} };
  const plan = W.planOn(w, day), x = W.sessionOn(w, day), items = x ? x.items : plan && plan !== 'rest' ? plan.items : [], name = x?.name || (plan === 'rest' ? 'Rest day' : plan?.name) || 'Workout', sets = x ? x.sets.length : 0, all = items.reduce((n, i) => n + Math.max(i.sets, x ? W.doneSets(x, i.ex).length : 0), 0);
  const top = (sub) => h('header.top.row', { key: 'h' }, h('div', null, h('p', { text: D.label(day, null, { plain: true, long: true }) }), h('h1', { tabindex: '-1', text: name, dir: 'auto' }), sub ? h('p', { text: sub }) : null), w.plans.length && !sets ? h('button.btn.small', { type: 'button', text: 'Change', 'data-fk': 'gym-plan', onclick: () => another(day) }) : null);
  if (!items.length) return [top(), h('section.panel.glass', { key: 'none' }, h('h2', { text: plan === 'rest' ? 'Nothing to do today' : 'No workout planned today' }), h('p.help', { text: w.plans.length ? 'Press Change if you train anyway.' : 'You make your workouts on your PC. They appear here.' }), plan !== 'rest' && w.plans.length ? h('button.btn.wide', { type: 'button', text: 'Choose a workout', 'data-fk': 'gym-choose', onclick: () => another(day) }) : null)];
  const lb = units().unit, left = items.filter((i) => !x || W.doneSets(x, i.ex).length < i.sets), now = at.ex === undefined ? (Object.keys(at.more).find((k) => at.more[k]) || (x?.done ? null : left[0]?.ex)) : at.ex, lifted = x ? W.volume(x.sets, lb) : 0;
  return [top(`${sets} of ${many(all, 'set')} done`),
    x?.done ? h('section.panel.glass', { key: 'over' }, h('div.head', null, h('h2', { text: 'Finished' }), lifted ? h('span.meta', { text: `${lifted.toLocaleString('en-US')} ${lb} lifted` }) : null), h('p.help.gap', { text: M.off('diet') ? 'It counts on your PC too.' : s.diet[day]?.meals.evening?.eaten ? 'And your evening meal is eaten.' : 'Your evening meal is next.' }), h('div.ways', null, M.off('diet') || s.diet[day]?.meals.evening?.eaten ? null : h('button.btn.solid', { type: 'button', 'data-fk': 'gym-meal', onclick: () => chooseMeal('evening', day) }, h('span', { text: s.diet[day]?.meals.evening?.name || 'Choose your meal' })), h('button.btn', { type: 'button', text: 'Not finished yet', 'data-fk': 'gym-open', onclick: () => { M.act({ do: 'train', of: day, yes: false }); } }))) : null,
    items.map((i) => exercise(day, w, x, i, now === i.ex)),
    sets && !x.done ? h('button.btn.wide', { type: 'button', key: 'end', text: 'Finish the workout', 'data-fk': 'gym-end', onclick() { M.act({ do: 'train', of: day, yes: true }); after(day, x.name); } }) : null];
}
