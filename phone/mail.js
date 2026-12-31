/* The way out and in. This is the only file that knows how the phone reaches the PC: over the helper online (helper/cloud.js).
   Everything is locked before it leaves the phone, and opened only here (shared/seal.js). Whoever passes it on sees that there is a note, and nothing else. */
import { seal, unseal, from64 } from './shared/seal.js';
import { lockAll } from './shared/push.js';

/* last: it is sent as the planner is being closed, and has to arrive all the same. A phone allows that for small notes only, 64 KB together, and one that was answered but not read still counts */
const SMALL = 5e4;
const ask = async (pass, body, last) => {
  const stop = new AbortController(), late = setTimeout(() => stop.abort(), 12000);
  try { const r = await fetch(new URL('api/phone', document.baseURI), { method: 'POST', body, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + pass }, cache: 'no-store', keepalive: !!last && body.length < SMALL, signal: stop.signal }), words = await r.text(); if (r.status === 403) throw Object.assign(new Error('not joined'), { gone: true }); if (!r.ok) throw new Error('answer ' + r.status); return JSON.parse(words); } finally { clearTimeout(late); }
};
const home = () => new URL('./', document.baseURI).href, registration = () => ('serviceWorker' in navigator ? navigator.serviceWorker.getRegistration().catch(() => null) : null);
/* where the reminders of this phone go, once they are allowed: { endpoint, p256dh, auth, site } */
async function mine() { try { const s = await (await registration())?.pushManager?.getSubscription(), k = s?.toJSON().keys; return k ? { endpoint: s.endpoint, p256dh: k.p256dh, auth: k.auth, site: home() } : null; } catch { return null; } }
let key = '', told, owed = false;   /* key: what signs the helper's messages. told: the address the helper has, as far as this phone knows. owed: the newest reminders did not get there */

/* gives the acts that wait, with the reminders as they are after them, and gets the newest plan. Answers { plan }, or throws when there is no connection. e.gone: this phone is not joined any more */
export async function exchange(link, acts, reminders) {
  const me = await mine(), at = me?.endpoint || null, what = { notes: await Promise.all(acts.map(async (a) => ({ id: a.id, body: await seal(link, 'act', a) }))) };
  if (at !== told) { what.push = at; if (at) what.me = await seal(link, 'me', { p256dh: me.p256dh, auth: me.auth, site: me.site }); } const due = me && reminders && (acts.length || owed) ? await lockAll(link, me, reminders) : null, whole = JSON.stringify(due ? { ...what, due } : what), last = document.hidden, apart = !!due && last && whole.length >= SMALL;
  /* being closed with much to say: what was ticked goes first, by itself, as that must not be lost */
  if (due) owed = true; const [got] = await Promise.all([ask(link.pass, apart ? JSON.stringify(what) : whole, last), apart ? ask(link.pass, JSON.stringify({ due })).then(() => { owed = false; }, () => {}) : null]); if (due && !apart) owed = false; told = at; key = got.key || ''; return { plan: got.plan ? await unseal(link, 'plan', got.plan) : null };
}
/* can this phone get reminders? 'yes': it does. 'ask': they can be allowed. 'no': they were refused. 'home': first the planner has to be on the Home Screen. '': not here, or not yet */
export async function reminding() {
  if (await mine()) return 'yes'; if (!('PushManager' in window) || !('Notification' in window)) return /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? 'home' : ''; if (Notification.permission === 'denied') return 'no'; return key ? 'ask' : '';
}
/* has to follow a press of the person. Answers whether it worked */
export async function allow() {
  if ((await Notification.requestPermission()) !== 'granted') return false; const r = await navigator.serviceWorker.ready; await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: from64(key) }); return true;
}
/* the helper does not have the newest reminders yet, so they go along with the next exchange */
export const owes = () => owed, owe = () => { owed = true; };
/* this phone is not joined any more */
export async function forget() { told = undefined; key = ''; owed = false; try { await (await (await registration())?.pushManager?.getSubscription())?.unsubscribe(); } catch { /* there was none */ } }
