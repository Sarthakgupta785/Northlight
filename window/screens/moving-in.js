/* The first opening: bringing in a planner that was kept before. A backup of the original planner, a backup of this one, or a locked copy.
   What is in the file is counted from the file itself, and then again from what really moved in, so anything missing would show. */
import { NAMES, same } from '/shared/counts.js';

const A = window.WP.app, S = window.WP.store, D = window.WP.dates, h = A.h, door = window.planner, $ = A.$;
let wrong = '', shut = null, leave = null;   /* wrong: why the last file did not work. shut: a locked copy waiting for its password. leave: what Escape does */

const longDay = (ms) => { const d = new Date(ms), p = D.parts(D.fromDate(d)); return `${D.MONTH_NAMES[p.m - 1]} ${p.d}, ${p.y}, ${D.fmtTime(d.getHours() * 60 + d.getMinutes(), A.profile().clock)}`; };
/* columns: [heading, counts]. Only what is there in one of them */
const table = (columns) => h('div.thennow.many' + columns.length, null, h('b'), columns.map(([t]) => h('b', { text: t })), Object.keys(NAMES).filter((k) => columns.some(([, n]) => n[k])).flatMap((k) => [h('span', { text: NAMES[k] }), ...columns.map(([, n]) => h('i', { text: A.num(n[k] || 0) }))]));
function show(label, title, body, foot, send, back) {
  const box = $('welcome'); leave = back || null; box.hidden = false; $('app').hidden = true;
  box.replaceChildren(h('form.welcome-box.glass.lens', { 'aria-label': label, onsubmit: (e) => { e.preventDefault(); send(); } }, h('div.welcome-body', null, h('h1', { text: title }), body), h('div.welcome-foot', null, foot)));
  window.WP.glass.refresh(); setTimeout(() => (box.querySelector('input') || box.querySelector('[type=submit]'))?.focus(), 30);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && leave && !$('welcome').hidden) { e.preventDefault(); leave(); } });
const start = () => { shut = leave = null; window.WP.welcome(); }, cancel = () => h('button.btn', { type: 'button', text: 'Cancel', 'data-fk': 'mv-no', onclick: start }), go = (text, busy) => h('button.btn.solid', { type: 'submit', text, disabled: !!busy, 'data-fk': 'mv-yes' });
const no = (words) => { wrong = words; start(); $('welcome').querySelector('[data-fk="mv-pick"]').focus(); };

/* the second box on the first screen */
A.movingIn = () => { const was = wrong; wrong = ''; return h('section.welcome-box.moving.glass.lens', { 'data-new': '', 'aria-label': 'Bring in a planner' }, h('div.moving-words', null, h('h2', { text: 'Already have a planner?' }), h('p.help', { text: 'In your old planner, open Settings and press \u201cDownload a backup\u201d. Then choose that file here.' }), was ? h('p.help.warn', { role: 'alert', text: was }) : null), h('button.btn', { type: 'button', text: 'Choose the file', 'data-fk': 'mv-pick', onclick: () => A.pickFile('.json,application/json,.locked', chosen) })); };

function chosen(text, name) {
  if (A.isLocked(text)) { shut = { text, made: A.isLocked(text).made, password: '', wrong: '', busy: false }; password(); return; }
  let f; try { f = S.inFile(text); } catch (e) { no(e.message); return; }
  if (!Object.values(f.file).some(Boolean)) { no('There is nothing in that file yet. Choose another one.'); return; }
  const lost = Object.keys(NAMES).reduce((n, k) => n + Math.max(0, (f.file[k] || 0) - (f.moves[k] || 0)), 0);
  show('Move this in', 'Move this in?', [h('p.help', null, h('span', { text: name, dir: 'auto' }), f.saved ? `, saved on ${longDay(f.saved)}` : ''), table([['Your file', f.file], ['Moves in', f.moves]]),
    lost ? h('p.help.warn', { text: `${A.num(lost)} ${lost === 1 ? 'entry in the file is damaged and cannot move in. It stays' : 'entries in the file are damaged and cannot move in. They stay'} in the file.` }) : null,
    h('p.help', { text: 'Your old planner is not changed, and this file is kept with your backups for good.' })], [go('Move it in'), cancel()], () => {
    const problem = S.moveIn(text, name); if (problem) { no({ full: 'The disk is full, so nothing was moved in. Free some space and try again.', safety: 'The file could not be kept with your backups, so nothing was moved in.', differs: 'Not everything arrived as it is in the file, so nothing was moved in. Try again.' }[problem] || 'It could not be saved, so nothing was moved in. Try again.'); return; }
    done(f.file, 'Your file', lost);
  }, start);
}
function password() {
  const s = shut; show('This copy is locked', 'This copy is locked', [h('p.help', { text: `Made on ${longDay(s.made)}.` }), h('input.field.big', { type: 'password', value: s.password, 'aria-label': 'Password', placeholder: 'Password', maxlength: 200, autocomplete: 'off', 'data-fk': 'mv-password', oninput() { s.password = this.value; } }), s.wrong ? h('p.help.warn', { role: 'alert', text: s.wrong }) : null], [go(s.busy ? 'Opening it\u2026' : 'Open it', s.busy), cancel()], async () => {
    if (s.busy || !s.password) return; s.busy = true; s.wrong = ''; password(); const got = await door.lockedOpen(s.text, s.password); s.busy = false; if (shut !== s) return;
    if (got.problem) { s.wrong = A.lockedWrong(got.problem); password(); return; }
    shut = null; show('Move this in', 'Move this in?', [h('p.help', { text: `A locked copy, made on ${longDay(got.made)}.` }), table([['In the copy', got.counts]])], [go('Move it in'), cancel()], () => { if (S.restore('locked')) { no('It could not be saved, so nothing was moved in. Try again.'); return; } done(got.counts, 'In the copy', 0); }, start);
  }, start);
}
/* how much is there now comes from the data file, not from what was just read */
function done(file, heading, lost) {
  const here = door.backupList().now, all = !lost && same(file, here);
  show('Your planner is in', all ? 'Everything is in' : 'Your planner is in', [table([[heading, file], ['Here', here]]), h('p.help', { text: (all ? 'It was read back from this PC and is the same. ' : '') + 'From now on, use only this planner. What you add here does not go to the old one.' })], [h('span.grow'), go('Open my planner')], () => { A.begin(); A.jumpToAsk(); });
}
