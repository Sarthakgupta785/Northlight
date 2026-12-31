/* Locks what the PC and the phone tell each other. Both have the same secret, which only ever travels from the PC's screen to the phone's camera.
   Whoever passes the notes on, the online helper too, sees that there is one and nothing else.
   Nothing home-made: HKDF, AES-256-GCM and HMAC, as they are built into the app's engine and into every phone. No screens, no saving, no internet. */
const utf8 = new TextEncoder(), text = new TextDecoder(), C = globalThis.crypto;
/* letters and digits that cannot be mistaken for each other. O is read as 0, and I and L as 1 */
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', BYTES = 16, STEP = 512, MARK = 'PLANNER1:';

export const to64 = (b) => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const from64 = (t) => Uint8Array.from(atob(String(t).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/* ---- the code on the PC's screen: 128 bits by chance, and 12 more that notice a typing slip ---- */
const check = (b) => { let c = 0xfff; for (const x of b) { c ^= x << 4; for (let i = 0; i < 8; i++) c = c & 0x800 ? ((c << 1) ^ 0x80f) & 0xfff : (c << 1) & 0xfff; } return c; };
export const newSecret = () => C.getRandomValues(new Uint8Array(BYTES));
export function codeOf(secret) {
  let n = 0n; for (const x of secret) n = (n << 8n) | BigInt(x); n = (n << 12n) | BigInt(check(secret)); let s = ''; for (let i = 0; i < 28; i++) { s = LETTERS[Number(n & 31n)] + s; n >>= 5n; } return s.replace(/(.{4})(?=.)/g, '$1-');
}
export const inSquare = (secret) => MARK + codeOf(secret).replaceAll('-', '');
/* reads the code, typed or from the camera. Answers the secret, or null */
export function readCode(typed) {
  let s = String(typed).toUpperCase().trim(); if (s.startsWith(MARK)) s = s.slice(MARK.length); s = s.replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); if (s.length !== 28) return null;
  let n = 0n; for (const c of s) { const i = LETTERS.indexOf(c); if (i < 0) return null; n = (n << 5n) | BigInt(i); } const c = Number(n & 0xfffn); n >>= 12n; if (n >> 128n) return null; const b = new Uint8Array(BYTES); for (let i = BYTES - 1; i >= 0; i--) { b[i] = Number(n & 255n); n >>= 8n; } return check(b) === c ? b : null;
}

/* ---- the keys that come from the secret, each for one use only ---- */
export async function keysOf(secret) {
  const from = await C.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits', 'deriveKey']), how = (name) => ({ name: 'HKDF', hash: 'SHA-256', salt: utf8.encode('planner phone link 1'), info: utf8.encode(name) });
  return {
    lock: await C.subtle.deriveKey(how('notes'), from, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
    names: await C.subtle.deriveKey(how('names'), from, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']),
    pass: to64(await C.subtle.deriveBits(how('pass'), from, 256)),   /* what the phone shows the helper. It opens no note */
  };
}
/* kind: what it is, for example 'plan'. A note only opens as what it was locked as, so none can be passed off as another. Its length is rounded up, so that tells nothing either */
export async function seal(keys, kind, what) {
  const body = utf8.encode(JSON.stringify(what)), full = new Uint8Array(Math.ceil((body.length + 1) / STEP) * STEP).fill(32), iv = C.getRandomValues(new Uint8Array(12)); full.set(body);
  const shut = new Uint8Array(await C.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8.encode(kind) }, keys.lock, full)), out = new Uint8Array(12 + shut.length); out.set(iv); out.set(shut, 12); return to64(out);
}
/* throws when it was changed, is of another kind, or was locked with another secret */
export async function unseal(keys, kind, note) { const b = from64(note); return JSON.parse(text.decode(await C.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: utf8.encode(kind) }, keys.lock, b.slice(12)))); }
/* a name that says nothing, always the same for the same thing. The helper uses it to stop a repeat */
export const labelOf = async (keys, name) => to64((await C.subtle.sign('HMAC', keys.names, utf8.encode(name))).slice(0, 12));
/* what the helper keeps of a pass, so that its own list lets nobody in */
export const printOf = async (pass) => to64(await C.subtle.digest('SHA-256', utf8.encode(pass)));
