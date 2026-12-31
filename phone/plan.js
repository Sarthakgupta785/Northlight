/* The plan on this phone: what the PC sent, and what was done here since. Every tick is kept on the phone first and sent afterwards, so nothing waits for a connection. */
import * as P from './shared/phone.js';
import * as R from './shared/rhythm.js';
import D from './shared/dates.js';
import { reminders, envelopes } from './shared/reminders.js';
import { read, write } from './keep.js';
import { exchange, forget, owes, owe } from './mail.js';
import { keysOf } from './shared/seal.js';

const PAUSE = 7000;   /* a tick waits this long before it is sent, so Undo can simply take it back */
let plan = null, acts = [], state = null, told = {}, coming = [], heard = 0, trouble = null, busy = null, later = 0, link = null, wrote = [], ready = false, cut = false, wanted = false; const listeners = [];   /* link: the keys that came with the PC's square code. wrote: the money typed on this phone today and yesterday, so it can be seen and taken back here, and that there was a line for the journal. cut: the PC let this phone go. wanted: something was due while it was still sending, so it goes again right after */
export const on = (fn) => { listeners.push(fn); };
const tell = () => { for (const fn of listeners) fn(); }, draw = () => { state = plan && P.shown(plan, acts); };
/* the reminders this phone still expects. told: those whose time has come, so none comes a second time. What can still be undone is not counted yet */
function expect() {
  const ms = Date.now(), first = D.fromDate(new Date(ms)); for (const m of coming) if (m.at <= ms) for (const x of m.parts) told[x.key] = m.at; for (const k of Object.keys(told)) if (told[k] < ms - 3 * 864e5) delete told[k];
  coming = plan && first <= plan.to ? reminders(P.shown(plan, acts.filter((a) => a.sent)), first, plan.to, { told: new Set(Object.keys(told)), older: plan.older, ends: true, now: ms }).filter((m) => m.at > ms) : []; return coming;
}
/* what the quiet hours held back until Good morning */
export const held = () => (state ? reminders(state, today(), today()).screen[today()] || [] : []);

export const get = () => state, has = () => !!state, clock = () => state?.profile.clock || 12, off = (what) => !!state?.own.off?.includes(what) || (what === 'diet' && !!state && !state.own.meals);   /* a PC with 1.6.0 or older sends no list of meals, and this page has none: the meals then stay away until the PC is newer */
export const now = () => new Date(), where = () => R.stateOf(state?.days || {}, now()), today = () => R.dayOf(state?.days || {}, now()), minute = () => R.minuteOf(today(), now().getTime());
export const time = (m) => D.fmtTime(((m % 1440) + 1440) % 1440, clock());
/* how it stands with the PC: heard: when a plan last came. made: when the PC made it. waiting: what is not there yet. over: the plan has no days left */
export const post = () => ({ heard, made: plan?.made || 0, waiting: P.waiting(plan, acts).length, trouble, over: !!plan && today() > plan.to, near: !!plan && D.diffDays(today(), plan.to) < 3, to: plan?.to, older: plan?.older || 0 });

export async function start() {
  try { [plan, acts, heard, told, link, wrote] = await Promise.all([read('plan'), read('acts'), read('heard'), read('told'), read('link'), read('wrote')]); } catch (e) { trouble = 'keep'; console.error(e.message); } plan ||= null; acts ||= []; heard ||= 0; told ||= {}; link ||= null; wrote ||= []; ready = true; draw(); expect(); tell(); sync();
}
/* joined: this phone has the PC's keys. ready: it has looked. cut: it was joined until the PC ended it */
export const joined = () => !!link, isReady = () => ready, isCut = () => cut;
/* the secret of the square code. It is not kept, only the keys that come from it, and those cannot be taken out of the phone's memory again. Answers null, 'gone' (an old code) or 'away' */
export async function join(secret) {
  const k = await keysOf(secret); let got; try { got = await exchange(k, [], null); } catch (e) { return e.gone ? 'gone' : 'away'; }
  link = k; cut = false; acts = []; wrote = []; told = {}; coming = []; trouble = null; plan = got.plan?.v === 1 ? got.plan : null; heard = plan ? Date.now() : 0; await write({ link, plan, acts, heard, told, wrote }).catch(() => { trouble = 'keep'; }); draw(); expect(); tell(); if (!plan) soon(3000); return null;
}
/* the PC ended it: nothing of the planner stays on this phone */
async function leave() { link = plan = state = null; acts = []; wrote = []; told = {}; coming = []; heard = 0; trouble = null; cut = true; await write({ link: undefined, plan: undefined, acts: undefined, heard: undefined, told: undefined, wrote: undefined }).catch(() => {}); await forget(); }
const newId = () => { const b = crypto.getRandomValues(new Uint8Array(9)); return 'f' + Date.now().toString(36) + '-' + Array.from(b, (x) => (x % 36).toString(36)).join(''); };
/* writes are done one after another, so an older one can never land on top of a newer one */
let line = Promise.resolve(); const keep = () => (line = line.then(() => write({ acts, wrote })).then(() => { if (trouble === 'keep') { trouble = null; tell(); } }, (e) => { trouble = 'keep'; console.error(e.message); tell(); }));

/* does something. Answers a way to take it back */
export function act(what) {
  const a = { id: newId(), at: Date.now(), day: today(), ...what }; if (!P.isAct(a)) { console.error('not an act: ' + JSON.stringify(a)); return null; }
  acts = [...acts, a]; const before = wrote; if (a.do === 'spend') wrote = [...wrote, a]; if (a.do === 'line') wrote = [...wrote, { id: a.id, at: a.at, day: a.day, of: a.of, do: 'line' }]; if (a.do === 'unspend') wrote = wrote.filter((x) => x.id !== a.spend); wrote = wrote.filter((x) => x.day >= D.addDays(today(), -1)); draw(); keep(); tell(); soon(); return () => undo(a, before);
}
/* lines: how many lines for the journal of a day were typed here. Their words are not kept once the PC has them */
export const lines = (day) => wrote.filter((x) => x.do === 'line' && x.of === day).length;
export const typed = () => wrote.filter((x) => x.do !== 'line' && x.day >= D.addDays(today(), -1)), isWaiting = (id) => acts.some((x) => x.id === id);
/* takes back what was typed: off the list when it was not sent yet, else the PC takes it off too */
export function untype(a) { const x = acts.find((y) => y.id === a.id); if (x && !x.sent) { undo(x); return () => { acts = [...acts, x]; wrote = [...wrote, x].sort((p, q) => p.at - q.at); draw(); keep(); tell(); soon(); }; } return act({ do: 'unspend', of: a.of, spend: a.id }); }
/* before it was sent an act is simply taken off the list. Once it was on its way the PC may have it, also when no answer came back, so then it stays */
function undo(a, before) { if (!acts.some((x) => x.id === a.id) || a.sent) return false; acts = acts.filter((x) => x.id !== a.id); if (a.do === 'spend' || a.do === 'line') wrote = wrote.filter((x) => x.id !== a.id); if (a.do === 'unspend') wrote = before; draw(); keep(); tell(); return true; }
const soon = (ms = PAUSE + 300) => { clearTimeout(later); later = setTimeout(() => sync(), ms); };

/* all: also what was done a moment ago, for when the app is being closed */
export function sync(all) {
  if (busy) { if (!all) wanted = true; return busy.then(() => (all ? sync(true) : null)); } clearTimeout(later); wanted = false; if (!link) return Promise.resolve();
  const send = P.waiting(plan, acts).filter((a) => all || Date.now() - a.at >= PAUSE), left = acts.length - send.length;
  busy = (async () => {
    let again = false; for (const a of send) a.sent = true;   /* again: the reminders just sent were worked out from an older plan than the PC's newest, so they are sent once more, from that one */
    try {
      const next = send.length || owes() ? envelopes(expect()) : null, got = await exchange(link, send.map(({ sent, ...a }) => a), next); if (got.plan?.v === 1 && (!plan || got.plan.made >= plan.made)) { if (next && plan && got.plan.made > plan.made) { owe(); again = true; } plan = got.plan; const gone = new Set(plan.got); acts = acts.filter((a) => !gone.has(a.id)); heard = Date.now(); expect(); await write({ plan, acts, heard, told }).catch(() => { trouble = 'keep'; }); } if (trouble === 'post') trouble = null;
    } catch (e) { if (e.gone) await leave(); else if (trouble !== 'keep') trouble = 'post'; }
    busy = null; draw(); tell(); if (link && (left > 0 || !plan || P.waiting(plan, acts).length)) soon(trouble ? 30000 : !plan ? 5000 : undefined); if (again || (wanted && !trouble)) sync();
  })(); return busy;
}
document.addEventListener('visibilitychange', () => sync(document.hidden)); addEventListener('online', () => sync()); setInterval(() => { if (!document.hidden) sync(); }, 60000);
