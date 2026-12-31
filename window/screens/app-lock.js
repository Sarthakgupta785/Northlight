/* The app lock: its place in Settings, and what stands where the journal and the savings are while they are locked. The lock itself: window/lock.js and background/pin.js. */
const { app: A, store: S } = window.WP, { h } = A, door = window.planner;
const AFTER = [1, 2, 5, 10, 15, 30, 60], COVERS = [['all', 'Everything'], ['part', 'Journal and money']], minutes = (n) => (n === 60 ? '1 hour' : `${n} minute${n === 1 ? '' : 's'}`);
let form = null, code = '';   /* code: the recovery code, right after a PIN was set. It is nowhere else */
const focusOn = (fk) => document.querySelector(`.settingsview [data-fk="${fk}"]`)?.focus(), oops = (words, fk) => { form.wrong = words; A.render(); focusOn(fk); };
const row = (key, label, help, ...control) => h('div.set-row', { key, 'data-type': 'input' }, h('div.set-label', null, h('span', { text: label }), help ? h('small', { text: help }) : null), control);
const secret = (key, label, help) => row(key, label, help, h('input.field', { type: 'password', inputmode: 'numeric', value: form[key], 'aria-label': label, 'data-fk': 'pin-' + key, 'data-draft': true, maxlength: 32, autocomplete: 'off', oninput() { form[key] = this.value; if (form.wrong) { form.wrong = ''; A.render(); } } }));
function start(p) { code = ''; form = { old: '', pin: '', again: '', minutes: p.minutes, covers: p.covers, busy: false, wrong: '' }; A.render(); focusOn(p.set && !p.fresh ? 'pin-old' : 'pin-pin'); }
const leave = () => { form = null; A.render(); };
const waits = (no) => (no === 'wait' ? 'Too many wrong tries. Wait a little and try again.' : no === 'wrong' ? 'That is not the PIN you have now.' : 'That did not work. Try again.');
async function save() {
  const f = form, p = door.pin(), first = !p.set || p.fresh; if (f.busy) return; if (!first && !f.old) { oops('Type the PIN you have now.', 'pin-old'); return; }
  if ((first || f.pin) && !/^\d{6,32}$/.test(f.pin)) { oops('Use at least 6 digits, and only digits.', 'pin-pin'); return; } if (f.pin !== f.again) { oops('The two PINs are not the same.', 'pin-again'); return; }
  f.busy = true; f.wrong = ''; A.render(); const got = await door.pinSet({ old: f.old, pin: f.pin, minutes: f.minutes, covers: f.covers }); f.busy = false; if (form !== f) return; if (got.problem) { f.old = ''; oops(waits(got.problem), first ? 'pin-pin' : 'pin-old'); return; }
  form = null; code = got.code || ''; A.render(); if (code) focusOn('pin-done'); else A.toast('The app lock is changed');
}
async function stop() { const f = form; if (f.busy) return; if (!f.old) { oops('Type the PIN you have now.', 'pin-old'); return; } f.busy = true; A.render(); const no = await door.pinOff(f.old); f.busy = false; if (no) { f.old = ''; oops(waits(no), 'pin-old'); return; } leave(); A.toast('The app lock is off'); }
const setting = (p) => { const first = !p.set || p.fresh; return h('form.lock-form', { key: 'form', 'aria-label': 'App lock', onsubmit: (e) => { e.preventDefault(); save(); } },
  first ? null : secret('old', 'PIN now'), secret('pin', first ? 'PIN' : 'New PIN', first ? 'At least 6 digits' : 'Empty keeps the one you have'), secret('again', 'Once more'),
  row('minutes', 'Locks after', 'Without use. Also when Windows locks', h('select.field', { 'aria-label': 'Locks after', 'data-fk': 'pin-minutes', onchange() { form.minutes = +this.value; } }, AFTER.map((n) => h('option', { value: n, text: minutes(n), selected: n === form.minutes })))),
  row('covers', 'Locks', null, h('div.seg', { role: 'group', 'aria-label': 'What it locks' }, COVERS.map(([k, name]) => h('button', { type: 'button', text: name, 'aria-pressed': String(form.covers === k), 'data-fk': 'pin-c-' + k, onclick: () => { form.covers = k; A.render(); } })))),
  form.wrong ? h('p.help.warn', { key: 'wrong', role: 'alert', text: form.wrong }) : h('p.help', { key: 'help', text: 'It keeps out somebody at this PC. It does not lock the data file or its backups.' }),
  h('div.row-actions', { key: 'do' }, h('button.btn.solid', { type: 'submit', text: form.busy ? 'One moment\u2026' : p.set && !p.fresh ? 'Save' : 'Set the PIN', disabled: form.busy, 'data-fk': 'pin-save' }), h('button.btn', { type: 'button', text: 'Cancel', 'data-fk': 'pin-no', onclick: leave }), first ? null : h('button.btn.ghost', { type: 'button', text: 'Switch it off', disabled: form.busy, 'data-fk': 'pin-off', onclick: stop }))); };
A.lockPanel = () => {
  const p = door.pin(); return h('section.panel.glass.lens.app-lock', { key: 'lock', 'data-new': '', 'aria-label': 'App lock' }, h('h2', { text: 'App lock' }),
    code ? h('div.lock-code', { key: 'code' }, h('p', { text: 'Your recovery code' }), h('p.code', { text: code, 'aria-label': 'Recovery code' }), h('p.help', { text: 'It opens the planner if you forget the PIN. Write it down now and keep it away from this PC. It is not shown again.' }), h('div.row-actions', null, h('button.btn.solid', { type: 'button', text: 'I wrote it down', 'data-fk': 'pin-done', onclick: () => { code = ''; A.render(); focusOn('pin-change'); } })))
      : form ? setting(p) : row('state', 'PIN', p.set ? `Locks ${p.covers === 'all' ? 'everything' : 'the journal, savings and money'} after ${minutes(p.minutes)}, and when Windows locks` : 'Off. Anybody at this PC can open the planner',
        h('div.inline', null, p.set ? h('button.btn', { type: 'button', text: 'Lock now', title: 'Lock now (Ctrl + L)', 'data-fk': 'pin-lock', onclick: () => door.pinLock() }) : null, h('button.btn', { type: 'button', text: p.set ? 'Change' : 'Set a PIN', 'data-fk': 'pin-change', onclick: () => start(p) }))));
};
/* opened with the recovery code: now the person needs a new PIN. A window that was left open is finished first */
A.newPin = () => {
  const s = A.$('sheet'); if (s.open) { s.addEventListener('close', A.newPin, { once: true }); return; } if (!door.pin().fresh) return;
  A.go('settings'); start(door.pin()); document.querySelector('.app-lock')?.scrollIntoView({ block: 'center' }); A.toast('Opened with the recovery code. Choose a new PIN.'); };

const NAMES = { journal: 'Journal', savings: 'Savings', money: 'Money' }, open = () => A.unlocked(() => {});
for (const id of Object.keys(NAMES)) {
  const v = A.views[id], render = v.render; for (const k of ['minute', 'resize', 'escape']) { const was = v[k]; if (was) v[k] = (...x) => { if (!A.shut(id)) was.apply(v, x); }; }
  v.render = (box) => { if (!A.shut(id)) { render.call(v, box); return; } A.patch(box, h('div.pageview.closedview', { key: 'closed' }, h('div.bar', null, h('h1.title', { text: NAMES[id] })), h('section.panel.glass.lens.closed', { 'aria-label': 'Locked' }, h('p', { text: 'Locked' }), h('button.btn.solid', { type: 'button', text: 'Open with your PIN', 'data-fk': 'open-' + id, onclick: open })))); };
}
A.closedCard = () => h('section.panel.glass.lens.tsaving.closed-card', { key: 'saving-closed', 'aria-label': 'Savings' }, h('div.head', null, h('h2', { text: 'Savings' })), h('p.dim', { text: 'Locked' }), h('div.save-foot', null, h('span'), h('button.link', { type: 'button', text: 'Open', 'data-fk': 'open-card', onclick: open })));
