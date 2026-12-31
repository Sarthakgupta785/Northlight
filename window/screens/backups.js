/* The parts of Settings that only the Windows app has: going back to a backup, locked copies, the folders, and starting with Windows.
   They use the planner's own rows, buttons and pop-up list. data-new marks them, so the comparison with the original knows them. */
import D from '/shared/dates.js';
import { NAMES } from '/shared/counts.js';

const A = window.WP.app, S = window.WP.store, h = A.h, door = window.planner; let chosen = null, about = null, checked = 0;
/* "today, 2:05 PM", "Tuesday, January 12, 10:20 PM". Before 6:00 AM still counts as the day before, as everywhere */
function when(ms) { const d = new Date(ms), day = D.at(d).today, t = D.fmtTime(d.getHours() * 60 + d.getMinutes(), A.profile().clock), p = D.parts(day), gone = D.diffDays(day, A.today()); return [gone === 0 ? 'today' : gone === 1 ? 'yesterday' : `${D.DAY_NAMES[D.dow(day)]}, ${D.MONTH_NAMES[p.m - 1]} ${p.d}${p.y === +A.today().slice(0, 4) ? '' : ', ' + p.y}`, t]; }
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1), facts = () => (about ||= door.about());
const GROUPS = [['Daily', 'Every day'], ['Before changes', 'Before something big'], ['Monthly', 'First of each month']];

function choose(anchor) {
  const { list } = door.backupList(); if (!list.length) { A.toast('There is no backup yet. The first one is made a few seconds after the planner starts.'); return; }
  A.panel(anchor, 'Backups', () => [h('h3', { key: 't', text: 'Go back to' }), h('div.poplist.tall', { key: 'l' }, GROUPS.flatMap(([kind, name]) => { const some = list.filter((x) => x.kind === kind); return some.length ? [h('p.dim', { key: kind, text: name }), ...some.map((x) => { const [day, time] = when(x.made); return h('button.poprow', { type: 'button', key: x.id, 'data-fk': 'bk-' + x.id, title: x.why ? upper(x.why) : null, onclick: () => { chosen = x; A.closePop(); A.render(); document.querySelector('.settingsview [data-fk="bk-yes"]')?.scrollIntoView({ block: 'nearest' }); } }, h('span', { text: upper(day) }), h('i', { text: time })); })] : []; }))]);
}
function goBack() {
  const x = chosen, before = S.exportText(); chosen = null; const problem = S.restore(x.id);
  if (problem) { A.toast({ safety: 'Your planner could not be saved first, so nothing was changed.', newer: 'That backup is from a newer version, so nothing was changed.', full: 'The disk is full, so nothing was changed.' }[problem] || 'That backup cannot be used, so nothing was changed. Choose another one.'); A.render(); return; }
  A.toast('Went back to ' + when(x.made).join(', '), () => S.importText(before));
}
function comparison() {
  const { now } = door.backupList(), rows = Object.keys(NAMES).filter((k) => now[k] || chosen.counts?.[k]);
  return h('div.confirm', { key: 'go-back', role: 'alertdialog', 'aria-label': 'Go back to a backup', 'data-new': '' }, h('p', { text: `Go back to ${when(chosen.made).join(', ')}?` }),
    h('div.thennow', null, h('b'), h('b', { text: 'Then' }), h('b', { text: 'Now' }), rows.flatMap((k) => [h('span', { text: NAMES[k] }), h('i', { text: A.num(chosen.counts?.[k] ?? 0) }), h('i', { text: A.num(now[k]) })])),
    h('p.help', { text: 'Your planner as it is now is saved first, so you can come back to it.' }),
    h('div.row-actions', null, h('button.btn.solid', { type: 'button', text: 'Go back', 'data-fk': 'bk-yes', onclick: goBack }), h('button.btn', { type: 'button', text: 'Cancel', 'data-fk': 'bk-no', onclick: () => { chosen = null; A.render(); } })));
}

/* ---- locked copies: one file for a USB stick that nobody can open without its password (background/locked.js) ---- */
let form = null, shut = null, making = false;   /* form: setting it up. shut: a locked file somebody chose, waiting for its password */
const focusOn = (fk) => document.querySelector(`.settingsview [data-fk="${fk}"]`)?.focus();
const secret = (label, on, key, help) => h('div.set-row', { key, 'data-type': 'input' }, h('div.set-label', null, h('span', { text: label }), help ? h('small', { text: help }) : null), h('input.field', { type: 'password', value: on[key], 'aria-label': label, 'data-fk': 'lk-' + key, 'data-draft': true, maxlength: 200, autocomplete: 'off', oninput() { on[key] = this.value; if (on.wrong) { on.wrong = ''; A.render(); } } }));
const lower = (key, label, send, ...kids) => h('div.set-extra', { key, 'data-new': '' }, h('form.confirm', { 'aria-label': label, onsubmit: (e) => { e.preventDefault(); send(); } }, kids));
/* what is wrong is said in the form itself, where the message at the bottom would cover the buttons */
const oops = (on, words, fk) => { on.wrong = words; A.render(); if (fk) focusOn(fk); }, wrongLine = (on) => (on.wrong ? h('p.help.warn', { key: 'wrong', role: 'alert', text: on.wrong }) : null);
const FAILED = (l) => ({ missing: `${l.folder} is not there. Connect drive ${l.disk} and try again.`, full: `There is no room for it on drive ${l.disk}.` });

function lockedRow() {
  const l = door.locked(), again = l.problem === 'key', wrong = { full: `There is no room on drive ${l.disk} for a new locked copy. The planner tries again every 5 minutes.`, failed: 'The last locked copy did not work. The planner tries again every 5 minutes.' }[l.problem];
  return [h('div.set-row', { key: 'locked' }, h('div.set-label', null, h('span', { text: 'Locked copy' }), h('small', { text: !l.set ? 'For a USB stick or another folder' : again ? 'It needs its password once more' : `Last one ${when(l.last).join(', ')}, on drive ${l.disk}` })),
    !l.set || again ? h('button.btn', { type: 'button', text: 'Set it up', 'data-fk': 'lk-open', onclick: () => fill(l) })
      : h('div.inline', null, h('button.btn', { type: 'button', text: making ? 'Making it\u2026' : 'Make one now', disabled: making, 'data-fk': 'lk-now', onclick: makeNow }), h('button.btn.ghost', { type: 'button', text: 'Change', 'data-fk': 'lk-open', onclick: () => fill(l) }))),
  wrong ? h('p.help.warn', { key: 'locked-wrong', text: wrong }) : null];
}
function fill(l) { form = { folder: l.folder, first: '', again: '', keeps: l.set && l.problem !== 'key', busy: false }; A.render(); document.querySelector('.settingsview [data-fk="lk-make"]')?.scrollIntoView({ block: 'nearest' }); }
async function makeNow() { making = true; A.render(); const problem = await door.lockedNow(); making = false; A.render(); const l = door.locked(); A.toast(problem ? FAILED(l)[problem] || 'The locked copy could not be made. The older ones are still there.' : `The locked copy is on drive ${l.disk}`); }
function setUp() {
  const f = form; return lower('locked-form', 'Set up a locked copy', first, h('p', { text: 'Set up a locked copy' }), h('p.help', { text: 'Keep it away from this PC, in case the PC is lost or broken. Nobody can open it without the password.' }),
    h('div.set-row', { key: 'where' }, h('div.set-label', null, h('span', { text: 'Where' }), h('small', { text: f.folder || 'No folder yet', dir: 'auto' })), h('button.btn', { type: 'button', text: 'Choose a folder', 'data-fk': 'lk-folder', onclick: async () => { const to = await door.lockedFolder(); if (to && form === f) { f.folder = to; f.wrong = ''; A.render(); } } })),
    secret('Password', f, 'first', f.keeps ? 'At least 12 characters. Leave it empty to keep the one you have' : 'At least 12 characters'), secret('The same again', f, 'again'),
    h('p.help.warn', { text: 'If you forget this password, nobody can open the copy, not even you. Write it down and keep it apart from the USB stick.' }), wrongLine(f),
    h('div.row-actions', null, h('button.btn.solid', { type: 'submit', text: f.busy ? 'Making it\u2026' : 'Make the locked copy', disabled: f.busy, 'data-fk': 'lk-make' }), h('button.btn', { type: 'button', text: 'Cancel', 'data-fk': 'lk-no', onclick: () => A.leaveBackup() }), f.keeps ? h('button.btn.ghost', { type: 'button', text: 'Stop making them', 'data-fk': 'lk-stop', onclick: () => { form = null; door.lockedStop(); A.render(); A.toast('No more locked copies. The ones you have stay where they are.'); } }) : null));
}
async function first() {
  const f = form; if (!f || f.busy) return;
  if (!f.folder) { oops(f, 'Choose a folder first.', 'lk-folder'); return; } if ((f.first || f.again || !f.keeps) && [...f.first].length < 12) { oops(f, 'Use at least 12 characters.', 'lk-first'); return; } if (f.first !== f.again) { oops(f, 'The two passwords are not the same.', 'lk-again'); return; }
  f.busy = true; f.wrong = ''; A.render(); const problem = await door.lockedSet(f.first), disk = f.folder.slice(0, 1).toUpperCase(); f.busy = false;
  if (problem) { oops(f, FAILED({ folder: f.folder, disk })[problem] || 'The locked copy could not be made there. Choose another folder.'); return; }
  if (form === f) form = null; A.render(); A.toast(`The locked copy is on drive ${disk}. A new one is made after each daily backup.`);
}
function askPassword() {
  const s = shut, [, time] = when(s.made), p = D.parts(D.at(new Date(s.made)).today); return lower('locked-open', 'This copy is locked', openIt, h('p', { text: 'This copy is locked' }), h('p.help', { text: `Made on ${D.MONTH_NAMES[p.m - 1]} ${p.d}, ${p.y}, ${time}. After the password you see what is in it, before anything changes.` }), secret('Password', s, 'password'), wrongLine(s),
    h('div.row-actions', null, h('button.btn.solid', { type: 'submit', text: s.busy ? 'Opening it\u2026' : 'Open it', disabled: s.busy, 'data-fk': 'lk-yes' }), h('button.btn', { type: 'button', text: 'Cancel', 'data-fk': 'lk-no', onclick: () => A.leaveBackup() })));
}
async function openIt() {
  const s = shut; if (!s || s.busy) return; if (!s.password) { focusOn('lk-password'); return; } s.busy = true; s.wrong = ''; A.render(); const got = await door.lockedOpen(s.text, s.password); s.busy = false; if (shut !== s) return;
  if (got.problem) { oops(s, A.lockedWrong(got.problem), 'lk-password'); return; }
  shut = null; chosen = { id: 'locked', made: got.made, counts: got.counts }; A.render(); document.querySelector('.settingsview [data-fk="bk-yes"]')?.scrollIntoView({ block: 'nearest' });
}

Object.assign(A, {
  /* "Load a backup" gave this file. Is it a locked copy? Then its password is asked for */
  isLocked(text) { try { const f = JSON.parse(text); return f?.app === 'ambitious-planner-locked' ? { made: +f.made || 0 } : null; } catch { return null; } },
  lockedWrong: (why) => ({ password: 'That password does not open it.', newer: 'This copy is from a newer version of the planner. Update this one first.' }[why] || 'This copy is damaged, so it cannot be opened. Choose another one.'),
  /* how much is in the backup file somebody chose, beside what is here now */
  fileCounts(text) { const { file } = S.inFile(text), { now } = door.backupList(); return h('div.thennow', { key: 'counts', 'data-new': '' }, h('b'), h('b', { text: 'In the file' }), h('b', { text: 'Now' }), Object.keys(NAMES).filter((k) => now[k] || file[k]).flatMap((k) => [h('span', { text: NAMES[k] }), h('i', { text: A.num(file[k]) }), h('i', { text: A.num(now[k]) })])); },
  lockedFile(text) { const f = A.isLocked(text); if (!f) return false; chosen = form = null; shut = { text, made: f.made, password: '', busy: false }; A.render(); document.querySelector('.settingsview [data-fk="lk-yes"]')?.scrollIntoView({ block: 'nearest' }); focusOn('lk-password'); return true; },
  /* in "Your data" */
  backupsPart() {
    if (chosen) return comparison(); if (form) return setUp(); if (shut) return askPassword(); const b = door.backups(), last = b.last || b.beside, at = last ? when(last) : null;
    const problem = b.problem === 'missing' ? `Drive ${b.disk} is not connected. Backups are kept beside your data until it is back.` : b.problem ? 'The last backup did not work. The planner tries again every 5 minutes.' : '';
    return h('div.set-extra', { key: 'backups', 'data-new': '' },
      h('div.set-row', null, h('div.set-label', null, h('span', { text: 'Daily backups' }), h('small', { text: at ? `Last one ${at.join(', ')}${b.last ? `, on drive ${b.disk}` : ''}` : 'The first one is made in a moment' })), h('button.btn', { type: 'button', text: 'Go back to a backup', 'data-fk': 'bk-open', onclick() { choose(this); } })),
      problem ? h('p.help.warn', { key: 'problem', text: problem }) : null, lockedRow(),
      h('div.data-actions', { key: 'folders' }, h('button.btn.ghost', { type: 'button', text: 'Open the data folder', 'data-fk': 'bk-data', onclick: () => door.showFolder('data') }), h('button.btn.ghost', { type: 'button', text: 'Open the backups folder', 'data-fk': 'bk-folder', onclick: () => door.showFolder('backups') })), engine());
  },
  leaveBackup() { if (!chosen && !form && !shut) return false; chosen = form = shut = null; A.render(); return true; },
  /* in "Reminders" */
  staysOpen: () => facts().stays,
  startSwitch() {
    if (!facts().stays) return null;
    return h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(facts().starts), 'data-fk': 's-start', 'data-new': '', onclick: () => { about = { ...facts(), starts: door.startWithWindows(!facts().starts) }; A.render(); } }, h('i'), h('span', { text: 'Start with Windows, quietly in the background' }));
  },
  /* once after an update: is everything still there? */
  tellUpdate() {
    const u = door.updated(); if (!u) return; const lost = Object.keys(NAMES).filter((k) => u.before[k] !== u.now[k]), n = (k, x) => `${A.num(x)} ${NAMES[k].toLowerCase()}`;
    A.toast(lost.length ? `This is now version ${u.version}. Before it: ${lost.map((k) => n(k, u.before[k])).join(', ')}. Now: ${lost.map((k) => n(k, u.now[k])).join(', ')}. A copy from before is in your backups.` : `This is now version ${u.version}. Everything is still there: ${n('tasks', u.now.tasks)}, ${n('habits', u.now.habits)}, ${n('goals', u.now.goals)}.`);
  },
});
/* the engine inside the app gets security repairs only through a new version */
function engine() { const { version, made } = facts(); if (!made) return null; const old = D.diffDays(made, A.today()) > 120, p = D.parts(made); return h('p.help' + (old ? '.warn' : ''), { key: 'engine', text: `Version ${version}, made on ${D.MONTH_NAMES[p.m - 1]} ${p.d}, ${p.y}.${old ? ' It is more than 4 months old, so it is time for an update.' : ''}` }); }
/* the drive or another program may have changed the list of starting programs meanwhile */
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - checked > 5000) { checked = Date.now(); about = null; } });
