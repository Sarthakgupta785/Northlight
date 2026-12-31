/* Backups. A copy of the data file is made once a day and refreshed every 4 hours if something changed. Each copy is read back and compared
   before it counts. They are kept in two places: far (another disk) and near (beside the data, only the newest three). */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import D from '../shared/dates.js';
import { same, isEmpty } from '../shared/counts.js';
import { readCopy } from './data.js';
import { make, putFile } from './folders.js';

const HOUR = 3600e3, REFRESH = 4 * HOUR, AGAIN = 5 * 60e3, TOO_LONG = 48 * HOUR;
const KEEP = { Daily: 30, Monthly: 12, 'Before changes': 20 }, NEAR = 3, GOOD = 'Moved in';   /* files somebody moved in from. They are never removed */
const print = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const settle = (file) => { const f = fs.openSync(file, 'r+'); try { fs.fsyncSync(f); } finally { fs.closeSync(f); } };
const read = (file) => { try { const x = JSON.parse(fs.readFileSync(file, 'utf8')); return x && x.print && x.made ? x : null; } catch { return null; } };

/* the copies that are there, without needing the data file: also used when that file is damaged */
export function shelf({ far, near }) {
  const places = [['far', far], ['near', near]];
  function list() {
    const all = new Map();
    for (const [place, root] of places) for (const kind of Object.keys(KEEP)) {
      let names = []; try { names = fs.readdirSync(path.join(root, kind)); } catch { continue; }
      for (const n of names) if (n.endsWith('.json')) { const id = kind + '/' + n.slice(0, -5), info = read(path.join(root, kind, n)); if (info && fs.existsSync(path.join(root, id + '.db')) && (!all.has(id) || all.get(id).made < info.made)) all.set(id, { id, kind, place, made: info.made, why: info.why || '', counts: info.counts }); }
    }
    return [...all.values()].sort((a, b) => b.made - a.made);
  }
  /* everything in one copy, after checking it. A copy that is not good any more is looked for in the other place */
  function take(id) {
    if (!list().some((x) => x.id === id)) throw Object.assign(new Error('no such backup'), { why: 'gone' }); let last;
    for (const [, root] of places) { const file = path.join(root, id + '.db'), info = read(path.join(root, id + '.json')); if (!info || !fs.existsSync(file)) continue; try { if (print(file) !== info.print) throw Object.assign(new Error('the fingerprint differs'), { why: 'damaged' }); return readCopy(file); } catch (e) { last = e; } }
    throw last || Object.assign(new Error('no such backup'), { why: 'gone' });
  }
  /* one the person picked in a folder. Its fingerprint is compared too, if it is there */
  function takeFile(file) { const info = read(file.replace(/\.db$/i, '.json')); if (info && print(file) !== info.print) throw new Error('This copy is damaged. Choose another one.'); return readCopy(file); }
  return { list, take, takeFile, far, near };
}

export function backups({ data, places, version = '', now = () => new Date(), every = 60000, changed = () => {} }) {
  const { far, near } = places, on = { far: shelfInfo(far), near: shelfInfo(near) }; let dirty = true, problem = null, tried = 0, told = '';
  /* when a copy last reached the other disk, and since when it should have. Remembered, because the PC is switched off in between */
  const memory = data.note('backups') || { first: now().getTime(), last: 0, beside: 0 }, remember = (x) => { Object.assign(memory, x); try { data.note('backups', memory); } catch (e) { console.error(e.message); } }; if (!data.note('backups')) remember({});
  /* today's copy, as each place has it. Looked up once, so a sleeping disk is not woken every minute */
  function shelfInfo(root) { const today = D.at(now()).today; return { day: today, info: read(path.join(root, 'Daily', today + '.json')) }; }

  /* one good copy in one place, made from the data file or from a copy that was just checked. All of it or nothing */
  function put(root, id, info, from) {
    if (!make(root)) throw Object.assign(new Error('there is no ' + path.parse(root).root), { why: 'missing' });
    const file = path.join(root, id + '.db'), words = path.join(root, id + '.json'), part = file + '.part'; fs.mkdirSync(path.dirname(file), { recursive: true }); fs.rmSync(part, { force: true });
    try {
      if (from) { fs.copyFileSync(from, part); settle(part); if (print(part) !== info.print) throw new Error('the copy differs'); }
      else { data.copyTo(part); settle(part); info.print = print(part); const copy = readCopy(part, { counts: true }).counts; info.counts = data.counts(); if (!same(copy, info.counts)) throw new Error('the counts differ'); }
      fs.rmSync(words, { force: true }); fs.renameSync(part, file); putFile(words, JSON.stringify(info));
    } finally { fs.rmSync(part, { force: true }); }
    return file;
  }
  /* the oldest go. Each kind has its own number, so days without the planner cost nothing */
  function tidy(root, kind, keep) {
    const dir = path.join(root, kind); let names = []; try { names = fs.readdirSync(dir).filter((n) => n.endsWith('.db')).sort().reverse(); } catch { return; }
    for (const n of names.slice(keep)) for (const end of ['.db', '.json']) fs.rmSync(path.join(dir, n.slice(0, -3) + end), { force: true });
  }
  const info = (more) => ({ made: now().getTime(), version, ...more });

  function check() {
    const at = now(), today = D.at(at).today, ms = at.getTime(); for (const k of ['far', 'near']) if (on[k].day !== today) on[k] = { day: today, info: null };
    const best = [on.near.info, on.far.info].filter(Boolean).sort((a, b) => b.made - a.made)[0], due = !best || (dirty && (ms - best.made >= REFRESH || isEmpty(best.counts || {}))) || ms < best.made;
    const behind = !due && on.far.info?.print !== best.print; if ((!due && !behind) || (problem && ms - tried < AGAIN && ms >= tried)) return;
    const id = 'Daily/' + today; let from = null, about = behind ? { ...best } : info(), bad = null; tried = ms;
    if (behind) from = path.join(near, id + '.db');
    else { try { from = put(near, id, about); on.near.info = about; remember({ beside: about.made }); tidy(near, 'Daily', NEAR); } catch (e) { bad = e; } }
    if (behind && !fs.existsSync(from)) { on.near.info = null; from = null; about = info(); }
    try {
      put(far, id, about, from); on.far.info = about; remember({ last: about.made }); dirty = false; const month = 'Monthly/' + today.slice(0, 7), first = read(path.join(far, month + '.json'));
      /* the first of the month, but never an empty planner when there is more by now */
      if (!first || (isEmpty(first.counts || {}) && !isEmpty(about.counts || {}))) put(far, month, { ...about }, path.join(far, id + '.db')); tidy(far, 'Daily', KEEP.Daily); tidy(far, 'Monthly', KEEP.Monthly); share(); bad = null;
    } catch (e) { bad = e; if (on.near.info === about) dirty = false; }
    if (bad) { console.error('backup: ' + bad.message); problem = bad.why === 'missing' ? 'missing' : 'failed'; } else problem = null; news();
  }
  /* the file somebody moved in from, word for word, in both places. Answers null, or 'safety' if it could not be kept anywhere */
  const names = (root) => { try { return fs.readdirSync(path.join(root, GOOD)).filter((n) => n.endsWith('.json')); } catch { return []; } };
  function keepFile(text, name) {
    const at = now(), two = (n) => String(n).padStart(2, '0'), as = `${D.fromDate(at)} ${two(at.getHours())}.${two(at.getMinutes())}.${two(at.getSeconds())} ${String(name).replace(/\.json$/i, '').replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 80).trim() || 'backup'}.json`; let good = 0;
    for (const root of [near, far]) try {
      if (!make(root)) throw new Error('there is no ' + path.parse(root).root); const dir = path.join(root, GOOD); fs.mkdirSync(dir, { recursive: true });
      if (!names(root).some((n) => fs.readFileSync(path.join(dir, n), 'utf8') === text)) { putFile(path.join(dir, as), text); if (fs.readFileSync(path.join(dir, as), 'utf8') !== text) throw new Error('the file differs'); } good++;
    } catch (e) { console.error('moved-in file: ' + e.message); }
    return good ? null : 'safety';
  }
  /* what was kept while the other disk was away goes there when it is back */
  function share() { const there = names(far); for (const n of names(near)) if (!there.includes(n)) { const words = fs.readFileSync(path.join(near, GOOD, n), 'utf8'); if (names(far).some((x) => fs.readFileSync(path.join(far, GOOD, x), 'utf8') === words)) continue; fs.mkdirSync(path.join(far, GOOD), { recursive: true }); putFile(path.join(far, GOOD, n), words); } }
  /* a copy of what is there now, just before something replaces it. Answers null, or 'safety' if it could not be made anywhere */
  function before(why) {
    if (isEmpty(data.counts())) return null;
    const at = now(), two = (n) => String(n).padStart(2, '0'), about = info({ why }), id = `Before changes/${D.fromDate(at)} ${two(at.getHours())}.${two(at.getMinutes())}.${two(at.getSeconds())} ${why.replace(/[^\w .-]/g, '')}`; let from = null, good = 0;
    for (const [root, keep] of [[near, NEAR], [far, KEEP['Before changes']]]) try { from = put(root, id, about, from); good++; tidy(root, 'Before changes', keep); } catch (e) { console.error('safety copy: ' + e.message); }
    dirty = true; return good ? null : 'safety';
  }
  /* puts a backup in place of what is there now: first a safety copy, then all of it in one step, or nothing */
  function restore(id) {
    let copy; try { copy = places.take(id); } catch (e) { console.error('restore: ' + e.message); return e.why || 'damaged'; }
    const no = before('before going back'); if (no) return no; try { data.replaceAll(copy.rows); } catch (e) { console.error('restore: ' + e.message); return e.why || 'disk'; } return null;
  }
  const state = () => ({ disk: path.parse(far).root.slice(0, 1), last: memory.last, beside: memory.beside, problem, late: !!problem && now().getTime() - (memory.last || memory.first) > TOO_LONG });
  function news() { const s = JSON.stringify(state()); if (s !== told) { told = s; changed(); } }

  const clock = every ? setInterval(check, every) : 0, soon = every ? setTimeout(check, 8000) : 0;
  return { check, before, restore, keepFile, state, list: places.list, touched() { dirty = true; }, stop() { clearInterval(clock); clearTimeout(soon); } };
}
