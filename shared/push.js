/* Locks one reminder for one iPhone, the way every phone expects it (RFC 8291). The PC and the phone do this themselves, so whoever delivers it, the online helper and Apple, can only pass it on.
   Proven on the real iPhone in the test of December 2026. No screens, no saving, no internet. */
import { from64, labelOf } from './seal.js';

const utf8 = new TextEncoder(), C = globalThis.crypto, MOST = 3400;   /* a message may be 4096 bytes with everything around it */
const together = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
async function stretch(salt, from, info, length) { const key = await C.subtle.importKey('raw', from, 'HKDF', false, ['deriveBits']); return new Uint8Array(await C.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8)); }

/* fixed: only for the checks, to compare with the standard's worked example */
export async function lockFor(words, { p256dh, auth }, fixed) {
  const phone = from64(p256dh), curve = { name: 'ECDH', namedCurve: 'P-256' }, pair = fixed ? fixed.pair : await C.subtle.generateKey(curve, true, ['deriveBits']), salt = fixed ? fixed.salt : C.getRandomValues(new Uint8Array(16));
  const shared = new Uint8Array(await C.subtle.deriveBits({ name: 'ECDH', public: await C.subtle.importKey('raw', phone, curve, false, []) }, pair.privateKey, 256)), ours = new Uint8Array(await C.subtle.exportKey('raw', pair.publicKey));
  const start = await stretch(from64(auth), shared, together(utf8.encode('WebPush: info\0'), phone, ours), 32), key = await stretch(salt, start, utf8.encode('Content-Encoding: aes128gcm\0'), 16), once = await stretch(salt, start, utf8.encode('Content-Encoding: nonce\0'), 12);
  const shut = new Uint8Array(await C.subtle.encrypt({ name: 'AES-GCM', iv: once }, await C.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']), together(utf8.encode(words), Uint8Array.of(2)))); return together(salt, Uint8Array.of(0, 0, 16, 0, ours.length), ours, shut);
}

/* is this what a phone gives when reminders are allowed? me: { p256dh, auth, site } */
export const isMe = (me) => /^[\w-]{87}$/.test(me?.p256dh) && /^[\w-]{22}$/.test(me?.auth) && /^https?:\/\/[^\s]{3,300}$/.test(me?.site);
/* the message as an iPhone reads it. Since iOS 18.4 it can show it by itself; older ones let the planner on the phone show it (phone/sw.js) */
export function message(note, id, site) {
  let body = note.body || ''; const make = () => JSON.stringify({ web_push: 8030, mutable: true, notification: { title: note.title.slice(0, 200), body, lang: 'en', dir: 'auto', navigate: site + (note.open ? '#' + encodeURI(note.open) : '') }, open: note.open || '', id });
  let text = make(); while (utf8.encode(text).length > MOST && body) { body = body.slice(0, Math.floor(body.length * 0.8)).trimEnd() + '\u2026'; if (body === '\u2026') body = ''; text = make(); } return text;
}
/* a name for a reminder that says nothing: one for each thing in it */
export const namesOf = async (keys, id) => (await Promise.all(id.split(' ').map((x) => labelOf(keys, x)))).join(' ');
/* list: as envelopes() in shared/reminders.js gives it. Answers what the helper gets: when, a name that says nothing, and the locked message */
export async function lockAll(keys, me, list) {
  const out = []; for (const m of list) { const id = await namesOf(keys, m.id), body = await lockFor(message(m.note, id, me.site), me); let s = ''; for (const b of body) s += String.fromCharCode(b); out.push({ at: m.at, id, body: btoa(s) }); } return out;
}
