/* The helper as it runs online, on this PC and in the memory: the same code, a stand-in for Cloudflare's database, and a stand-in for Apple that looks at the signature as Apple does. Only for the checks */
import { cloud } from '../helper/cloud.js';
import { pretendD1 } from './pretend-d1.mjs';

const un64 = (s) => new Uint8Array(Buffer.from(s, 'base64url')), curve = { name: 'ECDSA', namedCurve: 'P-256' };
export async function signature(header, endpoint, now) {
  const m = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]{87})$/.exec(header); if (!m) throw new Error('not signed as Apple wants it'); const key = await crypto.subtle.importKey('raw', un64(m[4]), curve, false, ['verify']);
  if (!(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, un64(m[3]), new TextEncoder().encode(m[1] + '.' + m[2])))) throw new Error('a wrong signature'); const c = JSON.parse(Buffer.from(m[2], 'base64url'));
  if (c.aud !== new URL(endpoint).origin || c.exp * 1000 <= now || c.exp * 1000 > now + 24 * 36e5 || !/^https:\/\/[\w.]+\/$/.test(c.sub)) throw new Error('a signature for something else'); return { key: m[4], text: m[1] + '.' + m[2] };
}
/* w: { t: the time now }. apple({ endpoint, body }): the status Apple answers with */
export function atCloudflare(w, pc, apple, maker = 'nobody') {
  const db = w.db = pretendD1(), rows = (sql) => db.db.prepare(sql).all(), signed = w.signed = [];
  const make = () => cloud({ pc, maker, now: () => w.t, ask: async (to, how) => { signed.push(await signature(how.headers.Authorization, to, w.t)); if (how.headers['Content-Encoding'] !== 'aes128gcm' || !(+how.headers.TTL > 0)) throw new Error('not a message'); return new Response(null, { status: await apple({ endpoint: to, body: Buffer.from(how.body).toString('base64') }) }); } });
  let worker = make(); w.again = () => { worker = make(); };   /* Cloudflare starts it anew whenever it likes */ const env = { DB: db }; w.raw = (path, how) => worker.fetch(new Request('https://helper.example' + path, how), env);
  const say = async (what, pass, x) => { const r = await w.raw('/api/' + what, { method: 'POST', headers: { Authorization: 'Bearer ' + pass }, body: JSON.stringify(x) }); return { status: r.status, body: await r.json() }; };
  w.office = { forPc: (p, x) => say('pc', p, x), forPhone: (p, x) => say('phone', p, x), forPage: (p, x) => say('page', p, x), tick: () => worker.scheduled({}, env) };
  w.box = { get: async (n) => { const r = db.db.prepare('SELECT value FROM box WHERE name = ?').get(n); return r ? JSON.parse(r.value) : null; }, names: async (s) => rows('SELECT name FROM box').map((r) => r.name).filter((n) => n.startsWith(s)), all: { get size() { return rows('SELECT name FROM box').length; }, clear: () => db.db.exec('DELETE FROM box'), entries: () => rows('SELECT name, value FROM box UNION ALL SELECT name, value FROM own').map((r) => [r.name, r.value]) } }; return w;
}
