/* The data file. This is the only place that reads or writes it: one SQLite file, and every change is all or nothing.
   A change counts as saved only once Windows says it is on the disk. */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { count } from '../shared/counts.js';

const LAYOUT = 1, OURS = 0x506c616e;   /* the file's layout number, and the mark that says it is a planner file ("Plan") */
const TABLES = `
  create table records (kind text not null, id text not null, pos real not null, data text not null, primary key (kind, id)) strict, without rowid;
  create table notes (name text primary key, data text not null) strict, without rowid;`;

/* why: missing (the folder is not there), damaged, newer (made by a later version), full, disk */
export class DataTrouble extends Error { constructor(why, cause) { super('The data file: ' + why + (cause ? ' (' + cause.message + ')' : ''), { cause }); this.why = why; } }
const CODES = { 11: 'damaged', 26: 'damaged', 13: 'full' };
const kinds = (db) => count((function* () { for (const r of db.prepare('select kind, count(*) n from records group by kind').iterate()) yield [r.kind, r.n]; for (const r of db.prepare("select data from records where kind = 'habits'").iterate()) yield ['habits', 0, JSON.parse(r.data)]; })());
const trouble = (e) => (e instanceof DataTrouble ? e : new DataTrouble(CODES[e.errcode & 255] || 'disk', e));

/* mostPages: only for checks, to act as a full disk */
export function openData(file, { mostPages } = {}) {
  if (!fs.existsSync(path.dirname(file))) throw new DataTrouble('missing');
  const isNew = !fs.existsSync(file) || fs.statSync(file).size === 0; let db, saved, removed, inside;
  try {
    db = new DatabaseSync(file, { timeout: 2000 });
    db.exec('pragma locking_mode = exclusive; pragma journal_mode = wal; pragma synchronous = full');
    if (isNew) db.exec(`begin; ${TABLES} pragma application_id = ${OURS}; pragma user_version = ${LAYOUT}; commit`);
    const one = (what) => Object.values(db.prepare('pragma ' + what).get())[0];
    if (one('quick_check') !== 'ok' || one('application_id') !== OURS) throw new DataTrouble('damaged');
    if (one('user_version') > LAYOUT) throw new DataTrouble('newer');
    if (mostPages) db.exec(`pragma max_page_count = ${mostPages}`);
    saved = db.prepare('insert into records values (?, ?, ?, ?) on conflict (kind, id) do update set pos = excluded.pos, data = excluded.data');
    removed = db.prepare('delete from records where kind = ? and id = ?');
  } catch (e) { try { db?.close(); } catch { /* it never opened */ } throw trouble(e); }

  /* everything inside happens, or none of it */
  function together(work) {
    if (inside) return work();
    try { db.exec('begin immediate'); inside = true; const out = work(); db.exec('commit'); return out; }
    catch (e) { try { db.exec('rollback'); } catch { /* it was already taken back */ } throw trouble(e); } finally { inside = false; }
  }
  const noted = (name, value) => db.prepare('insert into notes values (?, ?) on conflict (name) do update set data = excluded.data').run(name, JSON.stringify(value));
  const write = (rows) => { for (const { kind, id, pos, data } of rows) if (data === undefined) removed.run(kind, id); else saved.run(kind, id, pos, data); };
  return {
    file, isNew,
    /* rows: { kind, id, pos, data } to save, { kind, id } to remove */
    save: (rows) => together(() => write(rows)),
    /* rows, and a note that belongs to them: both or neither */
    saveWith: (rows, name, value) => together(() => { write(rows); noted(name, value); }),
    replaceAll: (rows) => together(() => { db.exec('delete from records'); write(rows); }),
    /* the whole planner as one text: [[kind, id, place, value], ...] in order */
    load() { try { const out = []; for (const r of db.prepare('select kind, id, pos, data from records order by kind, pos, id').iterate()) out.push(`[${JSON.stringify(r.kind)},${JSON.stringify(r.id)},${r.pos},${r.data}]`); return `[${out.join(',\n')}]`; } catch (e) { throw trouble(e); } },
    of(kind) { try { return db.prepare('select data from records where kind = ? order by pos, id').all(kind).map((r) => JSON.parse(r.data)); } catch (e) { throw trouble(e); } },
    /* some kinds, as rows that join() in shared/records.js understands */
    rows(kinds) { try { const q = db.prepare('select id, pos, data from records where kind = ? order by pos, id'); return kinds.flatMap((k) => q.all(k).map((r) => [k, r.id, r.pos, JSON.parse(r.data)])); } catch (e) { throw trouble(e); } },
    /* small things the planner notes for itself, such as which reminders were already shown. Not part of a backup */
    note(name, value) { if (value === undefined) { const r = db.prepare('select data from notes where name = ?').get(name); return r ? JSON.parse(r.data) : null; } together(() => noted(name, value)); },
    counts() { try { return kinds(db); } catch (e) { throw trouble(e); } },
    /* a complete copy of the file as it is at this moment. The new file must not be there yet */
    copyTo(to) { try { db.prepare('vacuum into ?').run(to); } catch (e) { throw trouble(e); } },
    close() { db.close(); },
  };
}

/* Reads a copy without changing it: { counts, rows }. Throws if it is not a good planner file. counts: only how much is in it */
export function readCopy(file, { counts } = {}) {
  let db; try {
    db = new DatabaseSync(file, { readOnly: true }); const one = (what) => Object.values(db.prepare('pragma ' + what).get())[0];
    if (one('quick_check') !== 'ok' || one('application_id') !== OURS) throw new DataTrouble('damaged'); if (one('user_version') > LAYOUT) throw new DataTrouble('newer');
    return { counts: kinds(db), rows: counts ? null : db.prepare('select kind, id, pos, data from records').all().map((r) => ({ ...r })) };
  } catch (e) { throw trouble(e); } finally { try { db?.close(); } catch { /* it never opened */ } }
}

/* Moves a damaged file out of the way, with everything that belongs to it, and says where it went. Nothing is deleted. */
export function setAside(file, now = new Date()) {
  const two = (n) => String(n).padStart(2, '0'), when = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}.${two(now.getMinutes())}.${two(now.getSeconds())}`;
  const to = path.join(path.dirname(file), 'Damaged ' + when); fs.mkdirSync(to, { recursive: true });
  for (const end of ['', '-wal', '-shm', '-journal']) if (fs.existsSync(file + end)) fs.renameSync(file + end, path.join(to, path.basename(file) + end));
  return to;
}
