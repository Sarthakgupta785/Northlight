/* The app lock in the window. The background part decides when it is locked and looks at the PIN (background/pin.js).
   Locked for everything: only this screen is there. For the journal and money: their screens are closed until somebody opens them. */
const door = window.planner, root = document.documentElement, CLOSED = ['journal', 'savings', 'money'], app = () => window.WP?.app;
let state = door.pin(), box = null, way = 'pin', wrong = '', busy = false, clock = 0, asked = null;   /* asked: what to do once the closed parts are open; somebody pressed something that needs them */
const waiting = [], all = () => state.locked && state.covers === 'all', showing = () => all() || (state.locked && !!asked);

export const opened = () => (all() ? new Promise((r) => { waiting.push(r); draw(); }) : Promise.resolve());
/* is this section closed at the moment? */
export const shut = (id) => state.locked && (state.covers === 'all' || CLOSED.includes(id));
/* does it now, or once the PIN was typed */
export function unlocked(work) { if (!state.locked) { work(); return; } asked = work; draw(); }

const el = (tag, cls, props = {}, ...kids) => { const x = Object.assign(document.createElement(tag), props); if (cls) x.className = cls; x.append(...kids); return x; };
const PICTURE = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5 M5.5 10.5h13v9.5h-13z M12 14v2.5"/></svg>';
function make() {
  const field = el('input', 'field big', { type: 'password', autocomplete: 'off', maxLength: 60, oninput() { if (wrong) { wrong = ''; draw(); } } }), title = el('h1', '', { id: 'lock-title' }), note = el('p', 'help warn', { role: 'alert' }), ok = el('button', 'btn solid', { type: 'submit', textContent: 'Open' });
  const other = el('button', 'link', { type: 'button', onclick() { way = way === 'pin' ? 'code' : 'pin'; wrong = ''; field.value = ''; draw(); field.focus(); } }), no = el('button', 'link', { type: 'button', textContent: 'Cancel', onclick: cancel });
  const badge = el('span', 'lock-badge'); badge.innerHTML = PICTURE;
  const card = el('form', 'lock-box glass lens', { onsubmit: send }, badge, title, el('div', 'lock-line', {}, field, ok), note, el('div', 'lock-foot', {}, other, no)), d = el('dialog', 'lock', { id: 'lock' }, card);
  d.setAttribute('aria-labelledby', 'lock-title'); d.setAttribute('closedby', 'none'); d.addEventListener('cancel', (e) => { e.preventDefault(); cancel(); }); d.addEventListener('close', () => { if (showing()) setTimeout(draw); }); document.body.append(d); box = { d, field, title, note, ok, other, no };
}
const words = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
function draw() {
  const on = showing(); root.classList.toggle('locked', all()); if (!on) { asked = null; clearInterval(clock); clock = 0; if (box?.d.open) box.d.close(); return; }
  if (!app()) scale(); if (!box) make(); const { d, field, title, note, ok, other, no } = box, pin = way === 'pin', held = pin && state.wait > 0;
  title.textContent = all() ? 'Locked' : 'Journal and money are locked'; field.placeholder = pin ? 'PIN' : 'Recovery code'; field.setAttribute('aria-label', field.placeholder); field.inputMode = pin ? 'numeric' : 'text'; field.type = pin ? 'password' : 'text'; field.disabled = held; ok.disabled = busy || held; ok.textContent = busy ? 'Looking\u2026' : 'Open';
  note.textContent = held ? `Too many wrong tries. The next one is in ${words(state.wait)}.` : wrong === 'code' ? 'That is not the recovery code.' : wrong === 'pin' ? `That is not the PIN. ${state.left > 1 ? `${state.left} more tries, then there is a wait.` : 'One more try, then there is a wait.'}` : wrong ? 'That did not work. Try again.' : ''; note.hidden = !note.textContent;
  other.textContent = pin ? 'Forgot the PIN?' : 'Use the PIN'; no.hidden = all();
  if (held && !clock) clock = setInterval(() => { state = door.pin(); draw(); if (!state.wait) box.field.focus(); }, 1000); else if (!held) { clearInterval(clock); clock = 0; }
  if (!d.open) { way = 'pin'; field.value = ''; d.showModal(); field.focus(); }
}
function cancel() { if (all()) return; asked = null; wrong = ''; draw(); }
async function send(e) {
  e.preventDefault(); const text = box.field.value, pin = way === 'pin'; if (busy || !text.trim() || (pin && state.wait)) return; busy = true; wrong = ''; draw();
  const no = await (pin ? door.pinOpen(text) : door.pinCode(text)); busy = false; box.field.value = ''; if (no) wrong = no === 'wrong' ? (pin ? 'pin' : 'code') : no === 'wait' ? '' : 'other'; take(door.pin()); if (no) { draw(); box.field.focus(); }
}
/* something changed: locked, opened, or set differently */
function take(next) {
  const was = state, whole = all(); state = next; if (was.locked === next.locked && was.covers === next.covers && was.set === next.set) { draw(); return; }
  const A = app(), work = asked; if (next.locked && !was.locked) { asked = null; wrong = ''; way = 'pin'; A?.commitEdit(); A?.closePop(); if (!all()) { document.activeElement?.blur?.(); /* what was just written down may be money */ document.querySelector('.said')?.remove(); document.getElementById('toast')?.classList.remove('on'); } } draw();
  if (!next.locked) { for (const r of waiting.splice(0)) r(); }
  if (A?.redraw && !all()) { if (whole) A.newDay(); A.redraw(); if (!next.locked && was.locked) { work?.(); if (next.fresh) A.newPin(); } }
  requestAnimationFrame(() => requestAnimationFrame(() => door.pinShown()));
}
door.onNews((what, x, now) => { if (what === 'lock') take(now || door.pin()); });
/* as large as the planner itself, before that is there */
function scale() { root.style.fontSize = (innerWidth <= 760 ? 15 : Math.max(11.5, Math.min(innerWidth / 96, innerHeight / 53, 20))) + 'px'; } addEventListener('resize', () => { if (!app()) scale(); });

/* using the planner puts the lock off. A mouse that only happens to rest here does not */
let told = 0; const used = (e) => { if (!state.set || state.locked || (e.type === 'pointermove' && !e.movementX && !e.movementY)) return; const t = Date.now(); if (t - told > 3000 || t < told) { told = t; door.pinUsed(); } };
for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'input']) addEventListener(e, used, { capture: true, passive: true });
/* no key reaches the planner while the lock is in front of it */
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'l' && state.set) { e.preventDefault(); e.stopImmediatePropagation(); door.pinLock(); return; }
  if (!showing()) return; if (e.key === 'Escape') { e.preventDefault(); cancel(); } e.stopImmediatePropagation(); if (!box.d.contains(e.target)) box.field.focus();
}, true);
for (const e of ['paste', 'drop', 'dragover', 'copy', 'cut']) addEventListener(e, (x) => { if (showing() && !box.d.contains(x.target)) { x.preventDefault(); x.stopImmediatePropagation(); } }, true);
