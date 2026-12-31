/* The phone planner: which screen is shown, the small window from below, the message with Undo, and the links that a reminder opens. */
import './look/sky.js';
import { dress } from './look.js';
import { $, h, patch, icon } from './kit.js';
import * as M from './plan.js';
import { today } from './screens/today.js';
import { meals, chooseMeal } from './screens/meals.js';
import { savings } from './screens/savings.js';
import { gym } from './screens/gym.js';
import { morning } from './screens/morning.js';
import { night, asleep } from './screens/night.js';
import { openItem, openHabit } from './screens/item.js';
import { connect, stop } from './screens/connect.js';

const SCREEN = { today, diet: meals, workout: gym, savings }, COVER = { morning, night, asleep };
export const ui = { tab: 'today', cover: null, open: {} };
const tabs = () => [['today', 'Today'], ['diet', 'Meals'], ['workout', 'Workout'], ['savings', M.off('savings') ? 'Money' : 'Savings']].filter(([id]) => !M.off(id) || (id === 'savings' && !M.off('money')));

export function render() {
  const n = M.now().getHours(); document.body.dataset.part = n < 12 ? 'morning' : n < 18 ? 'afternoon' : 'evening'; if (M.isReady()) dress(M.get()?.own.look);
  if (!M.has()) { $('tabs').hidden = true; $('cover').hidden = true; ui.cover = null; $('view').inert = false; document.body.classList.remove('covered'); closeSheet(); patch($('view'), M.joined() ? nothing() : M.isReady() ? connect() : []); return; }
  const list = tabs(); if (!list.some(([id]) => id === ui.tab)) ui.tab = 'today'; document.body.dataset.view = ui.tab; if (!ui.cover && M.where().is === 'asleep') ui.cover = 'asleep'; if (ui.cover === 'asleep' && M.where().is !== 'asleep') ui.cover = null;
  patch($('view'), SCREEN[ui.tab]()); $('tabs').hidden = list.length < 2; patch($('tabs'), list.map(([id, name]) => h('button', { type: 'button', key: id, 'data-fk': 'tab-' + id, 'aria-current': ui.tab === id ? 'page' : null, onclick: () => go(id) }, icon(id), h('span', { text: name }))));
  const was = $('cover').hidden; $('cover').hidden = !ui.cover; $('view').inert = $('tabs').inert = !!ui.cover; document.body.classList.toggle('covered', !!ui.cover); if (ui.cover) { patch($('cover'), COVER[ui.cover]()); if (was) { $('cover').scrollTop = 0; $('cover').querySelector('h1')?.focus({ preventScroll: true }); } } else patch($('cover'), []);
  if ($('sheet').open) drawSheet();
}
const nothing = () => h('section.panel.glass.first', { key: 'first' }, h('h1', { text: 'No plan here yet' }), h('p.help', { text: 'It appears as soon as your PC has sent it. The planner on your PC has to be open, and this phone needs a connection.' }), M.post().trouble === 'post' ? h('p.help.warn', { text: 'There is no connection right now.' }) : null, h('button.btn.solid', { type: 'button', text: 'Try again', onclick: () => M.sync() }));
export function go(id) { if (ui.tab === id) { $('view').scrollTo({ top: 0, behavior: 'smooth' }); return; } ui.tab = id; ui.open = {}; closeSheet(); render(); $('view').scrollTop = 0; }
export function cover(name) { ui.cover = name; render(); }
/* Good morning: the day starts the moment it is pressed */
export function wake() { const next = M.where().next; ui.cover = 'morning'; if (next) M.act({ do: 'up', of: next, yes: true }); else render(); }

/* ---- the small window from below ---- */
let drawn = null;
function drawSheet() { const kids = drawn?.(); if (!kids) { closeSheet(); return; } let box = $('sheet').firstElementChild; if (!box) $('sheet').append(box = h('div.sheet-box')); patch(box, [h('div.grip', { key: 'grip', 'aria-hidden': 'true' }), kids]); }
export function openSheet(name, draw) { drawn = draw; $('sheet').setAttribute('aria-label', name); $('sheet').replaceChildren(); drawSheet(); if (!drawn) return; if (!$('sheet').open) $('sheet').showModal(); $('sheet').firstElementChild.scrollTop = 0; }
export const closeSheet = () => { drawn = null; if ($('sheet').open) $('sheet').close(); }, redrawSheet = () => { if ($('sheet').open) drawSheet(); };
$('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) closeSheet(); }); $('sheet').addEventListener('close', () => { drawn = null; });
/* pulled down by its top edge, it goes away */
let pull = null; $('sheet').addEventListener('touchstart', (e) => { const box = $('sheet').firstElementChild; pull = box && box.scrollTop <= 0 ? { y: e.touches[0].clientY, by: 0, box } : null; }, { passive: true });
$('sheet').addEventListener('touchmove', (e) => { if (!pull) return; pull.by = Math.max(0, e.touches[0].clientY - pull.y); if (pull.box.scrollTop > 0) pull.by = 0; pull.box.style.transform = pull.by ? `translateY(${pull.by}px)` : ''; }, { passive: true });
$('sheet').addEventListener('touchend', () => { if (!pull) return; const { by, box } = pull; pull = null; box.style.transform = ''; if (by > 90) closeSheet(); });

/* ---- a short message, with Undo while the tick has not been sent ---- */
let hiding = 0; const el = $('toast');   /* held on to, as a new small window empties the old one, with the message in it */
export function toast(text, undo) { clearTimeout(hiding); el.replaceChildren(h('span', { text }), undo ? h('button.link', { type: 'button', text: 'Undo', 'data-fk': 'undo', onclick: () => { el.classList.remove('on'); if (undo() === false) toast('Too late to take back: it is on its way to your PC'); } }) : ''); /* a window on top would hide it */ ($('sheet').open ? $('sheet') : document.body).append(el); el.classList.add('on'); hiding = setTimeout(() => el.classList.remove('on'), 6000); }

/* ---- what a reminder opens: #task=id@day, #habit=id@day, #meal=lunch, #savings, #morning, #night ---- */
const said = () => { try { return decodeURIComponent(location.hash); } catch { return ''; } };
function follow() {
  const [, what, more = ''] = /^#(task|habit|meal|savings|morning|night)(?:=(.*))?$/.exec(said()) || []; if (!what || !M.has()) return; history.replaceState(null, '', location.pathname + location.search); const w = M.where();
  if (what === 'morning') { if (w.next) wake(); } else if (what === 'night') { if (w.is !== 'asleep') cover('night'); } else if (what === 'savings') go('savings'); else if (what === 'meal') { go(M.off('diet') ? 'today' : 'diet'); if (!M.off('diet')) chooseMeal(more, M.today()); } else { const i = more.lastIndexOf('@'); ui.cover = null; go('today'); render(); (what === 'habit' ? openHabit : openItem)(more.slice(0, i), more.slice(i + 1)); }
}
addEventListener('hashchange', follow);

M.on(render); render(); M.start().then(() => { follow(); document.body.dataset.ready = '1'; });
/* the clock moves on, also after the phone was asleep */
let minute = ''; const move = (e) => { if (e && !document.hidden) ui.open = {}; const m = new Date().toString().slice(0, 21); if (m !== minute && !document.hidden) { minute = m; render(); } }; setInterval(move, 5000); document.addEventListener('visibilitychange', move); addEventListener('pagehide', stop);
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (typeof e.data?.open !== 'string') return; location.hash = e.data.open; follow(); });
if ('serviceWorker' in navigator && location.protocol !== 'planner:') navigator.serviceWorker.register('sw.js').catch((e) => console.error(e.message));
