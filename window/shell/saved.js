/* What the planner remembers, for the screens. They read it and change it exactly as before (WP.store).
   The saving is new: each change notes which records it touched, and the background part writes only those to the data file. */
import { split, join, separate, follow, merge, plain, known } from '/shared/records.js';
import shape from '/shared/shape.js';
import * as backup from '/shared/backup-text.js';
import { count, countFile } from '/shared/counts.js';

const { uid, blank, normalize } = shape, door = window.planner, listeners = [], status = { saving: true, problem: null, recovered: false, backup: '' };
let mine = null, state, places, unsaved = new Map(), again = 0, days = null, changing = false;

const emit = (why) => { for (const fn of listeners.slice()) try { fn(why || 'change'); } catch (e) { console.error(e); } };
function load() {
  const list = JSON.parse(door.load()).filter(([kind]) => known(kind)); if (!list.length) { replace(old() || blank()); return; }
  const got = join(list); state = separate(normalize(got.state)); places = got.places;
  /* if anything had to be repaired, the file gets the repaired planner too */
  const now = split(state), same = now.rows.length === list.length && list.every(([kind, id]) => (now.places[kind] ? now.places[kind].has(id) : true)); if (!same) replace(state);
}
/* only for practice: what was typed into the previews before there was a data file. Real data is moved in from a backup */
function old() { try { const text = localStorage.getItem('ambitiousPlanner.v2'); if (!text) return null; const whole = normalize(JSON.parse(text)); whole.profile.weekStart = 1; return whole; } catch { return null; } }

function told(problem) { const was = status.problem; status.problem = problem || null; clearTimeout(again); if (problem) again = setTimeout(retry, 5000); if (was !== status.problem) emit('status'); return !problem; }
/* a change that could not be saved stays on the list, and goes along with the next one */
function write(rows) {
  for (const r of rows) unsaved.set(r.kind + '\n' + r.id, r); if (!unsaved.size) return true;
  const problem = unsaved.all ? door.replaceAll(split(state).rows) : door.save([...unsaved.values()]); if (!problem) unsaved = new Map(); return told(problem);
}
function reload() { days = null; unsaved = new Map(); load(); told(null); emit('change'); }
function retry() { if (unsaved.size || unsaved.all) write([]); }
function replace(whole) {
  days = null; state = separate(whole); const all = split(state); places = all.places; unsaved = new Map(all.rows.map((r) => [r.kind + '\n' + r.id, r])); unsaved.all = true; return write([]);
}

/* o.silent: nothing is drawn again. o.noted: gets the list of records that changed, for Undo */
function change(fn, o) {
  const t = follow(state); let out; changing = true;
  try { out = fn(t.state); } catch (e) { t.takeBack(); throw e; } finally { changing = false; }
  const { notes, rows } = t.finish(places); if (rows.some((r) => r.kind === 'items')) days = null; if (o && o.noted) o.noted(notes);
  write(rows); if (!o || !o.silent) emit('change'); return plain(out);
}

/* the places in the list of everything that could be on a day, so a day is found without walking through ten years */
function onDay(day) {
  let d = days; if (!d) { d = { one: new Map(), more: [] }; state.items.forEach((it, i) => { if (!it.date) return; if (it.repeat || it.end) d.more.push(i); else if (d.one.has(it.date)) d.one.get(it.date).push(i); else d.one.set(it.date, [i]); }); if (!changing) days = d; }
  return (d.one.get(day) || []).concat(d.more);
}

load();
/* what the phone's reminders can suffer from. Said here, because nobody notices a reminder that does not come */
const PHONE = { refused: 'Your phone is not connected any more. Connect it again in Settings.', stopped: 'Your phone does not take reminders any more. Open the planner on it and allow them again.', quiet: 'No reminder has reached your phone for a day. Open the planner on it and see if it says why.', gone: 'Your PC has not heard from your phone for 3 days. Open the planner on it.', away: 'Your PC could not send your plan to your phone for a day. Check the internet connection.' };
/* backups are made by the background part. Here it is only told when there has been none for too long */
function backups() { const b = door.backups(), was = status.backup; status.backup = !b.late ? '' : b.problem === 'missing' ? `There has been no backup on drive ${b.disk} for more than 2 days. Connect the drive. Until then a copy is kept beside your data.` : 'The last good backup is more than 2 days old. The planner keeps trying. Settings shows more.'; const l = door.locked(); if (!status.backup && l.late) status.backup = `Your last locked copy is ${l.late} days old. ` + (l.problem === 'key' ? 'It needs its password once more. You can type it in Settings.' : l.problem && l.problem !== 'missing' ? 'A new one could not be made. Settings shows more.' : `Connect drive ${l.disk}, and a new one is made by itself.`); if (!status.backup) status.backup = PHONE[door.phone().wrong] || ''; if (was !== status.backup) emit('status'); }
/* the other window saved something. rows: what it was. Without them everything changed, so it is all read again */
function other(rows) { if (!rows) { reload(); return; } merge(state, places, rows); if (rows.some((r) => r.kind === 'items')) days = null; emit('change'); }
door.onNews((what, rows) => { if (what === 'backups' || what === 'phone') { backups(); emit('change'); } else if (what === 'changed') other(rows); }); backups();
/* a backup that comes from the original planner is kept for good, whichever way it is brought in. Answers null, or what went wrong */
const keep = (text, name) => (backup.isOld(text) ? door.keepFile(text, name || 'backup') : null);
/* the same planner, whatever order its parts are written in */
const inOrder = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((n) => [n, v[n]])) : v));
window.WP.store = {
  get: () => state, plain, onDay, change, status, uid, normalize, on: (fn) => { listeners.push(fn); },
  exportText: () => (mine = backup.write(state)),
  /* a safety copy first, unless this is Undo putting back what was here a moment ago */
  importText(text, name) { const next = backup.read(text); if (text !== mine && (keep(text, name) || door.before('before loading a backup'))) throw new Error('Your planner could not be saved first, so nothing was changed.'); replace(next); emit('change'); },
  /* what a backup file holds: counted in the file itself, and in what would move in from it. Throws if it is not one */
  inFile(text) { const next = backup.read(text), d = JSON.parse(text), moves = count(split(next).rows.map((r) => [r.kind, 1, r.kind === 'habits' ? JSON.parse(r.data) : null])); return { file: countFile(d.data || d), moves, saved: Date.parse(d.saved) || 0 }; },
  /* the first opening: takes everything from a backup file, and reads it back from the disk to see that it is the same. All of it or nothing */
  moveIn(text, name) {
    const next = backup.read(text), before = door.load(), no = keep(text, name); if (no) return no;
    if (!replace(next)) { const why = status.problem; reload(); return why; }
    const list = JSON.parse(door.load()), back = list.length ? join(list).state : null; if (back && inOrder({ ...back, v: state.v }) === inOrder(state)) return null;   /* v: the number of the layout, which is not kept in the file */
    door.replaceAll(JSON.parse(before).map(([kind, id, pos, data]) => ({ kind, id, pos, data: JSON.stringify(data) }))); reload(); return 'differs';
  },
  erase() { door.before('before erasing'); replace(blank()); emit('change'); },
  /* back to a backup. The background part does it all; here it is only read again */
  restore(id) { const problem = door.restore(id); if (!problem) reload(); return problem; },
};
