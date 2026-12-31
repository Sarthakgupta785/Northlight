/* Quick capture: the planner's own sentence box in a small window over any program. It reads, saves and undoes with the same parts
   as the Today screen. During focus time a sentence without a day or a time goes to Later. */
import { pictures, follow } from './looks.js';
import './rules.js';
import './shell/saved.js';
import './look/scene.js';
import './shell/menus.js';
import './shell/editing.js';
import './screens/tasks.js';
import './screens/money-words.js';
import './screens/workout.js';

const WP = window.WP, A = WP.app, S = WP.store, h = A.h, door = window.planner, WAIT = 3;
/* as large as the planner itself would be on this screen */
let rem = 16; function scale() { rem = Math.max(11.5, Math.min(screen.availWidth / 96, screen.availHeight / 53, 20)); document.documentElement.style.fontSize = rem + 'px'; }

let said = null, left = 0, clock = 0;   /* said: the line about what was just saved. left: seconds until the window closes by itself */
/* while the planner is locked it takes new things and shows nothing: no names, no plan, no reading of what is typed (background/pin.js) */
let locked = door.pin(); const hidden = () => locked.locked && locked.covers === 'all';
const focusing = () => { if (hidden()) return null; const f = A.focus.state(); return f && f.left > 0 ? f : null; };
const rd = A.reader({ id: 'cap', date: A.today, commands: true, names: true, redraw: draw, focus: () => say.focus() });
const say = h('input', { id: 'say', type: 'text', 'aria-label': 'Type anything', placeholder: 'Type anything', autocomplete: 'off', enterkeyhint: 'done', dir: 'auto', maxlength: 1500, oninput: () => { stay(); said = null; A.closePop(); draw(); } });
const note = h('div.note', { id: 'note', 'aria-live': 'polite' }), foot = h('p.capture-foot'), card = document.getElementById('capture');
card.append(h('div.capture-in', null, h('form.ask.glass.lens', { id: 'ask', 'data-blur': 3, onsubmit: add }, say, h('button.add', { type: 'submit', text: 'Add' })), note, foot));

const quiet = () => { rd.o.commands = rd.o.names = !hidden(); };
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function draw() {
  const f = focusing(); quiet(); rd.text = say.value; rd.o.later = !!f; const list = hidden() ? null : rd.list(); if (list) A.patch(note, list); else if (said) A.patch(note, said()); else A.patch(note);
  foot.textContent = said && f ? `Focus goes on, ${many(Math.ceil(f.left / 60e3), 'minute')} left` : left ? `Closes by itself in ${many(left, 'second')}` : 'Enter saves it. Esc closes.';
}
function tell(words, undo) { const key = 'said' + Date.now(); said = () => h('p.said', { key }, words, undo ? h('button.link', { type: 'button', text: 'Undo', 'data-undo': true, onclick: undo }) : null); }
function stay() { clearInterval(clock); clock = left = 0; }
function leaveSoon() { stay(); left = WAIT; clock = setInterval(() => { left--; if (left > 0) draw(); else close(); }, 1000); }
/* it is only hidden, so it is made clean first, and that has to be drawn: Windows shows the last picture again at the next opening */
async function close() { empty(); await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), new Promise((r) => setTimeout(r, 80))]); door.captureClose(); }
function empty() { stay(); said = null; say.value = ''; rd.clear(); draw(); }
function opened() { scale(); empty(); WP.glass.refresh(); size(); say.focus(); }

function add(e) {
  e.preventDefault(); const text = say.value; if (!text.trim()) { close(); return; }
  quiet(); rd.text = text; const later = rd.o.later = !!focusing(), got = rd.take(); if (got?.ask) { note.querySelector('.ask-which .chip')?.focus(); return; }
  if (!got) { say.value = ''; tell('That needs a few more words, like: dentist tomorrow at 5'); draw(); say.value = text; return; }
  const undo = A.act.run(got.list);
  /* it stays in the box until it really is on the disk */
  if (S.status.problem) { undo?.(); say.value = ''; tell(S.status.problem === 'full' ? 'The disk is full, so this is not saved. Free some space and press Enter again.' : 'The data file cannot be written, so this is not saved. Press Enter to try again.'); draw(); say.value = text; return; }
  const [one] = got.list, waits = later && got.list.length === 1 && one.kind === 'item' && !one.asHabit && !one.date;
  say.value = ''; rd.clear(); tell(hidden() ? 'Saved. You see it once the planner is unlocked.' : waits ? `${A.cut(one.title)} is in Later.` : A.told(got.list) + '.', undo && (() => { stay(); undo(); said = null; say.value = text; draw(); say.focus(); })); leaveSoon(); draw(); say.focus();
}

/* the window is as large as what is in it: the box, and the calendar or the hours when one is open */
function size() { const r = card.getBoundingClientRect(), pop = document.querySelector('.pop'); door.captureSize(Math.max(51 * rem, 780), Math.ceil(Math.max(r.bottom + 2.4 * rem, pop ? r.bottom + pop.offsetHeight + 20 : 0))); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); if (!A.closePop(true)) close(); } else if (left) left = WAIT; });
/* reaching for Undo gives more time. A mouse that only happens to rest there does not */
document.addEventListener('pointermove', (e) => { if (left && (e.movementX || e.movementY)) { left = WAIT; draw(); } });
/* going back to the other program closes it, unless something is typed that is not saved yet */
window.addEventListener('blur', () => { if (!say.value.trim()) close(); });
S.on(() => draw()); door.onNews((what, x, now) => { if (what === 'capture') opened(); else if (what === 'lock') { locked = now; said = null; A.closePop(); if (say.value.trim()) draw(); else close(); } });

await Promise.allSettled([pictures(), document.fonts.load('1rem "Albert Sans"')]);
follow(); opened();
new ResizeObserver(() => { WP.glass.refresh(); size(); }).observe(card); new MutationObserver(size).observe(document.body, { childList: true });
