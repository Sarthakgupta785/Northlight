/* A stand-in for the iPhone's own part: the address and keys it gives for reminders, and opening one as RFC 8291 describes the receiving side. Only for the checks. */
const utf8 = new TextEncoder(), b64 = (b) => Buffer.from(b).toString('base64url'), C = globalThis.crypto.subtle, curve = { name: 'ECDH', namedCurve: 'P-256' };
async function stretch(salt, from, info, n) { return new Uint8Array(await C.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await C.importKey('raw', from, 'HKDF', false, ['deriveBits']), n * 8)); }
export async function pretendPhone() {
  const pair = await C.generateKey(curve, true, ['deriveBits']), pub = new Uint8Array(await C.exportKey('raw', pair.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  return { details: { endpoint: 'https://web.push.apple.com/practice', p256dh: b64(pub), auth: b64(auth) },
    async open(body) {
      const salt = body.slice(0, 16), size = new DataView(body.buffer, body.byteOffset + 16, 4).getUint32(0), n = body[20], sender = body.slice(21, 21 + n); if (size !== 4096 || n !== 65 || body.length > 4096) throw new Error('not a message for a phone');
      const shared = new Uint8Array(await C.deriveBits({ name: 'ECDH', public: await C.importKey('raw', sender, curve, false, []) }, pair.privateKey, 256)), start = await stretch(auth, shared, Buffer.concat([utf8.encode('WebPush: info\0'), pub, sender]), 32), key = await stretch(salt, start, utf8.encode('Content-Encoding: aes128gcm\0'), 16), once = await stretch(salt, start, utf8.encode('Content-Encoding: nonce\0'), 12);
      const plain = new Uint8Array(await C.decrypt({ name: 'AES-GCM', iv: once }, await C.importKey('raw', key, 'AES-GCM', false, ['decrypt']), body.slice(21 + n))); if (plain.at(-1) !== 2) throw new Error('wrong ending'); return JSON.parse(new TextDecoder().decode(plain.slice(0, -1)));
    } };
}
