/* Hands a locked message to Apple, which brings it to the iPhone. Signed, so that Apple knows it comes from the same helper the phone said yes to (RFC 8292). Proven on the real iPhone in the test of December 2026. */
import { to64, from64 } from '../shared/seal.js';

const HOUR = 36e5, C = globalThis.crypto, curve = { name: 'ECDSA', namedCurve: 'P-256' }, utf8 = new TextEncoder();
/* the pair that signs. open: the half the phone needs once. shut: the half that never leaves the helper */
export async function newKeys() { const p = await C.subtle.generateKey(curve, true, ['sign', 'verify']); return { open: to64(await C.subtle.exportKey('raw', p.publicKey)), shut: await C.subtle.exportKey('jwk', p.privateKey) }; }
/* site: who is asking, as Apple wants to know it. The helper's own address, never a mail address */
export async function signed({ to, site, until, shut }) {
  const part = (x) => to64(utf8.encode(JSON.stringify(x))), text = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: to, exp: Math.floor(until / 1000), sub: site });
  return text + '.' + to64(await C.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await C.subtle.importKey('jwk', shut, curve, false, ['sign']), utf8.encode(text)));
}
/* own: what the helper keeps for itself: { keys, site, token }. keepToken(token): Apple wants a signature to be used for a while and not made anew each time */
export const sender = ({ own, keepToken, now = () => Date.now(), ask = (...x) => fetch(...x) }) => async ({ endpoint, body }) => {
  const to = new URL(endpoint).origin, t = now(); if (!own.token || own.token.to !== to || own.token.until - t < HOUR) { const until = t + 12 * HOUR; own.token = { to, until, text: await signed({ to, site: own.site, until, shut: own.keys.shut }) }; await keepToken(own.token); }
  const r = await ask(endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), body: from64(body), headers: { TTL: String(6 * 3600), Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: `vapid t=${own.token.text}, k=${own.keys.open}` } });
  try { await r.body?.cancel(); } catch { /* it said nothing more */ } return r.status;
};
