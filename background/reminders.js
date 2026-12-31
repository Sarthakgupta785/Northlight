/* Reminders on this PC. They come from the background part, so they do not depend on what the window is doing.
   Which ones there are, when they come and what they say is worked out in shared/reminders.js, the same as on the phone. */
import D from '../shared/dates.js';
import { join, merge } from '../shared/records.js';
import { reminders as ahead, say, isQuiet } from '../shared/reminders.js';

const LATE = 6 * 60e3, KEEP = 3 * 864e5;   /* LATE: still in the fifth minute after its time */
const NEEDS = ['items', 'habits', 'savings', 'diet', 'days', 'profile', 'own', 'active', 'w.plans', 'w.sessions', 'w.week', 'w.dates', 'w.rests'];

/* data: the data file. show(title, words): shows one notification. watching(): whether the window is open, which then looks after the focus timer itself.
   covered(): the savings are locked, so no amounts are told */
export function reminders({ data, show, now = () => new Date(), every = 15000, watching = () => true, covered = () => false }) {
  let state = null, places = null, list = [], made = '', stale = true, seen = null, looked = 0, rung = null;
  /* what is finished and over needs no reminder, so ten years of it are not kept here */
  const old = () => D.addDays(D.fromDate(now()), -3), over = (kind, x, day) => (kind === 'items' ? x.done && !x.repeat && (x.end || x.date || x.doneAt || '') < day && !(x.doneAt >= day) : kind === 'w.sessions' && x.date < day);
  /* another focus time has begun. One that only ended is still remembered: the window tells of it too, a moment after it has saved it */
  const another = () => { const start = state.focus.active?.start; if (start && start !== rung) rung = null; };
  function load() { const day = old(), got = join(data.rows(NEEDS).filter(([kind, , , x]) => !over(kind, x, day))); ({ state, places } = got); state.profile ||= {}; state.own ||= {}; state.journal ||= {}; stale = true; another(); }
  function saved(rows) {
    const day = old(), mine = rows.filter((r) => NEEDS.includes(r.kind)).map((r) => (r.data !== undefined && over(r.kind, JSON.parse(r.data), day) ? { kind: r.kind, id: r.id } : r)); if (!mine.length) return;
    merge(state, places, mine); state.profile ||= {}; state.own ||= {}; stale = true; another();
  }
  /* the focus timer, while the window is closed. The person started it, so it also comes in the quiet hours */
  function focus(ms) {
    const timer = state.focus.active; if (!timer || timer.pausedAt || watching()) return; const end = timer.start + timer.paused + timer.length; if (ms < end || ms - end > LATE || rung === timer.start) return;
    rung = timer.start; const n = Math.round(timer.length / 60e3); show('Focus time is up', n + (n === 1 ? ' minute' : ' minutes'));
  }
  function check() {
    const at = now(), ms = at.getTime(), day = D.fromDate(at), before = looked; looked = ms; if (!state.profile.reminders) return; focus(ms);
    const hide = covered(), as = `${day} ${hide}`; if (stale || made !== as) { list = ahead(state, D.addDays(day, -1), D.addDays(day, 1), { where: 'pc', hide, now: before || ms }); made = as; stale = false; }
    if (!list.length || list[0].at > ms || isQuiet(state, ms)) return;   /* a PC that wakes just after midnight does not tell what was at 11:59 PM */
    seen ||= new Map(Object.entries(data.note('reminded')?.keys || {}).filter(([, t]) => t > ms - KEEP)); const told = [];
    /* what came since the last look, however long ago that was, as long as it still makes sense */
    for (const m of list) {
      if (m.at > ms) break; const due = m.parts.filter((x) => ms < x.until && !seen.has(x.key) && (m.at > before || ms - m.at < LATE)); if (due.length) told.push(due); for (const x of due) seen.set(x.key, ms);
    }
    if (!told.length) return; for (const [k, t] of seen) if (t < ms - KEEP) seen.delete(k); try { data.note('reminded', { keys: Object.fromEntries(seen) }); } catch (e) { console.error(e.message); }
    for (const due of told) { const { title, body } = say(due); show(title, body); }
  }
  load(); const clock = every ? setInterval(check, every) : 0;
  /* the window says the same when it is opened again; once is enough */
  function already(title) { if (title !== 'Focus time is up' || rung === null) return false; rung = null; return true; }
  return { load, saved, check, already, stop: () => clearInterval(clock) };
}
