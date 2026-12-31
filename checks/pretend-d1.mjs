/* A stand-in for Cloudflare's database (D1), with the same few words: prepare, bind, all, first, run and batch. A batch is kept whole or not at all, as there. Only for the checks */
import { DatabaseSync } from 'node:sqlite';
export function pretendD1() {
  /* busy: called before every batch that writes, so a check can let something else come in between. asked: how often the database was asked, as Cloudflare counts it. wrote: rows */
  const db = new DatabaseSync(':memory:'), o = { db, asked: 0, wrote: 0, busy: null }, later = () => new Promise(setImmediate);
  const go = (sql, args) => { const s = db.prepare(sql), a = Object.fromEntries(args.map((x, i) => ['?' + (i + 1), x])); if (args.length > 100 || sql.length > 1e5 || args.some((x) => typeof x === 'string' && x.length > 2e6)) throw new Error('D1_ERROR: too big'); try { if (/^SELECT/.test(sql)) return { results: s.all(a).map((r) => ({ ...r })) }; const n = Number(s.run(a).changes); if (!/^CREATE/.test(sql)) o.wrote += n; return { results: [], meta: { changes: n } }; } catch (e) { throw new Error('D1_ERROR: ' + e.message + ': SQLITE_CONSTRAINT'.repeat(/constraint/.test(e.message))); } };
  const statement = (sql, args = []) => ({ sql, bind: (...a) => statement(sql, a), all: async () => { o.asked++; await later(); return go(sql, args); }, first: async () => { o.asked++; await later(); return go(sql, args).results[0] || null; }, run: async () => { o.asked++; await later(); return go(sql, args); }, now: () => go(sql, args) });
  o.prepare = (sql) => statement(sql); o.batch = async (list) => { o.asked++; await later(); if (o.busy && !list.every((s) => /^SELECT/.test(s.sql))) { const f = o.busy; o.busy = null; await f(); } db.exec('BEGIN'); try { const out = list.map((s) => s.now()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  return o;
}
