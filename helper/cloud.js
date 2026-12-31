/* The helper as it runs at Cloudflare, in your own free account: the post office (post-office.js) with a small database, the way to Apple (apple.js), and the phone planner's page.
   This is the only file that knows Cloudflare. It needs a D1 database called DB, and to be woken every minute (* * * * *). tools/online.mjs makes one file of it all.
   Free: 100,000 requests and 100,000 written rows a day. Your PC and iPhone need about 3,000 and 10,000 */
import { postOffice } from './post-office.js';
import { newKeys, sender } from './apple.js';
import { printOf } from '../shared/seal.js';

const TABLES = ['CREATE TABLE IF NOT EXISTS box (name TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID', 'CREATE TABLE IF NOT EXISTS own (name TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID', 'CREATE TABLE IF NOT EXISTS page (mark TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (mark, name))'];
const SMALL = 4000, AGAIN = 8, MOST = 6e6, MARK = /^phone-[0-9a-f]{12}$/, NAME = /^[\w-]+(\/[\w-]+){0,4}\.(html|js|css|webmanifest|png|jpg|woff2)$/;
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2' };
const SAFE = { 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'Strict-Transport-Security': 'max-age=31536000', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "frame-ancestors 'none'", 'Cross-Origin-Resource-Policy': 'same-origin' };

/* The box in the database. Several of these can run at the same moment, so each remembers the number the box had when it began. If that is another one at the end, nothing is kept and it starts again */
export function cloudBox(DB) {
  const put = (name, value) => DB.prepare('INSERT INTO box (name, value) VALUES (?1, ?2) ON CONFLICT (name) DO UPDATE SET value = excluded.value').bind(name, value);
  return { async whole(work) {
    for (let i = 1; ; i++) {
      const [num, rows] = await DB.batch([DB.prepare("SELECT value FROM own WHERE name = 'number'"), DB.prepare('SELECT name, CASE WHEN length(value) < ?1 THEN value END AS value FROM box').bind(SMALL)]);
      const was = num.results[0]?.value ?? '0', had = new Map(rows.results.map((r) => [r.name, r.value])), puts = new Map(), gone = new Set(); let moved = false;
      const box = {
        async get(n) {
          if (puts.has(n)) return JSON.parse(puts.get(n)); if (gone.has(n) || !had.has(n)) return null; if (had.get(n) === null) { const r = await DB.prepare('SELECT value FROM box WHERE name = ?1').bind(n).first(); if (!r) { moved = true; throw new Error('it changed meanwhile'); } had.set(n, r.value); } return JSON.parse(had.get(n));
        },
        async put(n, v) { gone.delete(n); puts.set(n, JSON.stringify(v)); }, async del(n) { puts.delete(n); if (had.has(n)) gone.add(n); },
        async names(start) { return [...new Set([...[...had.keys()].filter((k) => !gone.has(k)), ...puts.keys()])].filter((k) => k.startsWith(start)).sort(); },
      };
      try {
        const out = await work(box); for (const [n, v] of puts) if (had.get(n) === v) puts.delete(n); if (!puts.size && !gone.size) return out;
        /* another number than the one it began with becomes NULL, which the table refuses, and then the database takes back all of it */
        await DB.batch([DB.prepare("INSERT INTO own (name, value) VALUES ('number', ?2) ON CONFLICT (name) DO UPDATE SET value = CASE WHEN value = ?1 THEN ?2 END").bind(was, String(+was + 1)), ...(gone.size ? [DB.prepare('DELETE FROM box WHERE name IN (SELECT value FROM json_each(?1))').bind(JSON.stringify([...gone]))] : []), ...[...puts].map(([n, v]) => put(n, v))]); return out;
      } catch (e) { if (i >= AGAIN || !(moved || /constraint/i.test(e.message))) throw e; await new Promise((r) => setTimeout(r, 10 + Math.random() * 40 * i)); }
    }
  } };
}

/* pc: what is kept of the PC's pass. maker: the same for the pass that may change the page, which is only on the PC it was made on. Neither opens anything by itself */
export function cloud({ pc, maker, now = () => Date.now(), ask }) {
  let ready = null, kept = new Map(), mark = ''; const own = (DB) => (ready ||= start(DB)).catch((e) => { ready = null; throw e; });
  async function start(DB) {
    await DB.batch(TABLES.map((t) => DB.prepare(t))); const read = async () => Object.fromEntries((await DB.prepare("SELECT name, value FROM own WHERE name <> 'number'").all()).results.map((r) => [r.name, JSON.parse(r.value)])); let x = await read();
    if (!x.keys) { await DB.prepare("INSERT INTO own (name, value) VALUES ('keys', ?1) ON CONFLICT (name) DO NOTHING").bind(JSON.stringify(await newKeys())).run(); x = await read(); } return x;
  }
  const keep = (DB, name, value) => DB.prepare('INSERT INTO own (name, value) VALUES (?1, ?2) ON CONFLICT (name) DO UPDATE SET value = excluded.value').bind(name, JSON.stringify(value));
  const office = (DB, x) => postOffice({ box: cloudBox(DB), pc, key: x.keys.open, now, send: sender({ own: x, now, ask, keepToken: (t) => keep(DB, 'token', t).run() }) });
  const say = (status, body = {}) => new Response(JSON.stringify(body), { status, headers: { ...SAFE, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  const whole = async (q) => { if (+q.headers.get('content-length') > MOST) return null; const t = await q.text(); if (t.length > MOST) return null; try { return JSON.parse(t); } catch { return null; } };

  async function answer(what, q, DB, site) {
    if (q.method !== 'POST') return say(405); const pass = (q.headers.get('authorization') || '').replace(/^Bearer /, '');
    /* a stranger is sent away before anything is read */
    if (!/^[\w-]{20,100}$/.test(pass)) return what === 'phone' ? say(403, { gone: true }) : say(401); if (what !== 'phone' && (await printOf(pass)) !== (what === 'pc' ? pc : maker)) return say(401);
    const x = await whole(q); if (!x || typeof x !== 'object') return say(400); const o = await own(DB); if (what === 'page') return newPage(x, DB); if (what === 'pc' && o.site !== site) { o.site = site; await keep(DB, 'site', site).run(); }
    const a = await office(DB, o)[what === 'pc' ? 'forPc' : 'forPhone'](pass, x); return say(a.status, a.body);
  }
  /* the phone planner's own files. Each new one is brought whole, beside the one that is shown, and only then takes its place */
  async function newPage(x, DB) {
    if (!MARK.test(x.mark)) return say(400); if (x.do === 'file') { if (!NAME.test(x.name) || typeof x.body !== 'string' || x.body.length > 1.5e6 || !/^[\w-]*$/.test(x.body)) return say(400); await DB.prepare('INSERT INTO page (mark, name, body) VALUES (?1, ?2, ?3) ON CONFLICT (mark, name) DO UPDATE SET body = excluded.body').bind(x.mark, x.name, x.body).run(); return say(200); }
    if (x.do !== 'show' || !Array.isArray(x.names) || !x.names.includes('index.html')) return say(400); const has = new Set((await DB.prepare('SELECT name FROM page WHERE mark = ?1').bind(x.mark).all()).results.map((r) => r.name)), missing = x.names.filter((n) => !has.has(n)); if (missing.length) return say(409, { missing });
    await DB.batch([keep(DB, 'page', { mark: x.mark }), DB.prepare('DELETE FROM page WHERE mark <> ?1').bind(x.mark)]); return say(200);
  }
  async function file(name, q, DB) {
    await own(DB); const r = await DB.prepare("SELECT value FROM own WHERE name = 'page'").first(), at = r && JSON.parse(r.value).mark; if (!at || !NAME.test(name)) return say(404); if (at !== mark) { mark = at; kept = new Map(); }
    const tag = `"${at}"`, head = { ...SAFE, 'Content-Type': TYPE[name.split('.').at(-1)], 'Cache-Control': 'no-cache', ETag: tag }; if (q.headers.get('if-none-match')?.includes(tag)) return new Response(null, { status: 304, headers: head });
    let b = kept.get(name); if (!b) { const f = await DB.prepare('SELECT body FROM page WHERE mark = ?1 AND name = ?2').bind(at, name).first(); if (!f) return say(404); b = bytes(f.body); if (mark === at) kept.set(name, b); } return new Response(q.method === 'HEAD' ? null : b, { headers: head });
  }
  const bytes = (t) => (Uint8Array.fromBase64 ? Uint8Array.fromBase64(t, { alphabet: 'base64url' }) : Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
  return {
    async fetch(q, env) {
      const u = new URL(q.url), p = u.pathname.slice(1); try {
        if (p.startsWith('api/')) { const what = p.slice(4); return ['pc', 'phone', 'page'].includes(what) ? await answer(what, q, env.DB, u.origin + '/') : say(404); }
        return q.method === 'GET' || q.method === 'HEAD' ? await file(p || 'index.html', q, env.DB) : say(405);
      } catch (e) { console.error(e.message); return say(500); }
    },
    async scheduled(_, env) { await office(env.DB, await own(env.DB)).tick(); },
  };
}
