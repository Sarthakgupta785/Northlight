/* The PC's side of the phone: joins one, hands it the plan and the reminders, and takes in what was done on it. Everything is locked here before it leaves (shared/seal.js).
   This is the only file on the PC that talks to the helper (helper/cloud.js). */
import D from '../shared/dates.js';
import { join, follow, merge } from '../shared/records.js';
import { planFor, apply, isAct } from '../shared/phone.js';
import { reminders, envelopes } from '../shared/reminders.js';
import { newSecret, codeOf, inSquare, keysOf, seal, unseal, printOf } from '../shared/seal.js';
import { draw } from '../shared/square.js';
import { lockAll, isMe, namesOf } from '../shared/push.js';

const NOTE = 'phone', SOON = 4000, MINUTE = 6e4, DAY = 864e5, KEPT = 400, LATE = 3 * DAY;
/* a place the planner may talk to: a locked connection, or this PC itself while it is tested */
export const goodAddress = (u) => { try { const x = new URL(u); return !x.username && !x.password && (x.protocol === 'https:' || (x.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(x.hostname))) ? x.href.replace(/\/?$/, '/') : null; } catch { return null; } };

/* data: the data file. keeper: hides and shows a secret with the help of Windows. helper(): { address, pass }, or nothing while there is none. news(rows): the phone changed something. changed(): the panel in Settings looks different */
export function phoneLink({ data, keeper, helper, news = () => {}, changed = () => {}, now = () => new Date(), every = MINUTE, ask = overTheNet }) {
  let kept = data.note(NOTE), keys = null, code = null, busy = null, later = 0, dirty = true, day = '', stopped = false;   /* kept: { secret, since, seen, got, heard, met, me, came, last, lost, stopped, trouble, owes } */
  /* the planner as it is now, only while a phone is connected. Read once, and then kept up with what is saved */
  let whole = null; const planner = () => { if (!whole) { whole = join(JSON.parse(data.load())); whole.state.own ||= {}; whole.state.profile ||= {}; } return whole; };
  const keep = (x) => { data.note(NOTE, x); kept = x; if (!x || x.owes === 'leave') whole = null; }, note = (more) => { const next = { ...kept, ...more }; if (JSON.stringify(next) === JSON.stringify(kept)) return; keep(next); changed(); };
  const open = async () => (keys ||= await keysOf(new Uint8Array(Buffer.from(keeper.show(kept.secret), 'base64')))), place = () => { const x = helper(); return x && goodAddress(x.address) ? x : null; };
  const send = (what) => { const p = place(); if (!p) throw new Error('no helper'); return ask(goodAddress(p.address) + 'api/pc', p.pass, what); };

  /* what the phone did, one act after another. Each is saved together with the fact that it was, so that after a power cut it is neither lost nor counted twice */
  async function take(notes) {
    if (!notes.length) return; const k = await open(), told = [];
    for (const m of notes) {
      let act = null; try { act = await unseal(k, 'act', m.body); } catch { console.error('a note from the phone could not be opened'); } let rows = []; const got = kept.got || [], { state, places } = planner();   /* after the last wait, so nothing gets in between */
      if (act && isAct(act) && !got.includes(act.id)) { const t = follow(state); try { apply(t.state, act); rows = t.finish(places).rows; } catch (e) { t.takeBack(); rows = []; console.error('an act of the phone was left out: ' + act.do + ', ' + e.message); } }
      const next = { ...kept, seen: m.n, got: act?.id && !got.includes(act.id) ? [...got, String(act.id).slice(0, 60)].slice(-KEPT) : got, met: true }; try { data.saveWith(rows, NOTE, next); } catch (e) { whole = null; throw e; } kept = next; if (rows.length) { told.push(...rows); news(rows); }
    }
    dirty = true; if (told.length) changed();
  }
  async function hand() {
    const k = await open(); for (let i = 0; i < 6; i++) {
      const at = now(), ms = at.getTime(), today = D.at(at).today; if (today !== day) dirty = true; const what = { do: 'hand', seen: kept.seen || 0 }, fresh = dirty; let me = null, sent = kept.sent || [];
      if (fresh) {
        dirty = false; const { state } = planner(), plan = planFor(state, at, kept.got || []); what.plan = await seal(k, 'plan', plan); day = today;
        if (kept.me) try { me = await unseal(k, 'me', kept.me); } catch { /* from another code */ }
        if (isMe(me)) { const first = D.fromDate(at), list = (told) => reminders(state, first, plan.to, { told, older: plan.older, ends: true, now: ms }).filter((m) => m.at > ms), told = new Set(); for (const m of list()) for (const x of m.parts) if (sent.includes(await namesOf(k, x.key))) told.add(x.key); what.due = await lockAll(k, me, envelopes(told.size ? list(told) : list())); }
      }
      let r; try { r = await send(what); } catch (e) { if (fresh) dirty = true; throw e; } if (r.status === 409 || r.status === 401) { note({ trouble: 'refused' }); dirty = true; return; } if (r.status !== 200) { if (fresh) dirty = true; throw new Error('answer ' + r.status); }
      const b = r.body, met = kept.met || b.phone.heard > 0, newMe = b.phone.me !== (kept.me || null); note({ sent: b.sent || [], heard: b.phone.heard, met, allowed: !!b.phone.allowed, stopped: b.phone.stopped || 0, last: b.phone.last || 0, came: b.phone.came || 0, lost: b.phone.lost || 0, me: b.phone.me || null, trouble: '', reached: kept.reached && ms - kept.reached < 10 * MINUTE ? kept.reached : ms }); if (met) code = null;
      if (b.notes.length) { dirty = true; await take(b.notes); continue; } if (newMe) { dirty = true; continue; } if (!dirty) return;
    }
  }
  /* one exchange at a time. What changed meanwhile goes along with the next */
  function work() {
    if (stopped) return Promise.resolve(); if (busy) return busy; clearTimeout(later); later = 0; if (!kept || !place()) return Promise.resolve();
    busy = (async () => {
      try { if (kept.owes) { const r = await send(kept.owes === 'leave' ? { do: 'leave' } : { do: 'join', phone: await printOf((await open()).pass) }); if (r.status !== 200) throw new Error('answer ' + r.status); if (kept.owes === 'leave') { keep(null); changed(); return; } note({ owes: '', trouble: '' }); dirty = true; } await hand(); }
      catch (e) { if (kept) note({ trouble: 'away' }); }
    })().finally(() => { busy = null; if (dirty && kept && !kept.trouble && !later) soon(); }); return busy;
  }
  const soon = (ms = SOON) => { if (stopped) return; clearTimeout(later); later = setTimeout(() => { later = 0; work(); }, ms); later.unref?.(); };
  const clock = every ? setInterval(work, every) : 0; if (kept && every) soon(1500);
  return {
    work, busy: () => busy,
    /* something in the planner is different. rows: what was saved. Without them everything may be */
    touched(rows) { dirty = true; if (rows && whole) { merge(whole.state, whole.places, rows); whole.state.own ||= {}; whole.state.profile ||= {}; } else whole = null; if (kept && !kept.owes) soon(); },
    /* can: there is a helper to talk to. code, square: only until the phone has answered. quiet: reminders were sent and none came for a day. lost: several could not even be sent. gone: nothing heard from the phone for days */
    state() {
      const k = kept && kept.owes !== 'leave' ? kept : null, ms = now().getTime(); if (!k) return { can: !!place(), set: false, owes: !!kept };
      const wrong = k.trouble === 'refused' ? 'refused' : !k.met ? '' : k.stopped ? 'stopped' : k.lost > 2 ? 'lost' : k.last && k.last - (k.came || k.since) > DAY ? 'quiet' : k.heard && ms - k.heard > LATE ? 'gone' : k.trouble === 'away' && ms - (k.reached || k.since) > DAY ? 'away' : '';
      return { can: !!place(), set: true, met: !!k.met, since: k.since, heard: k.heard || 0, allowed: !!k.allowed, wrong, offline: k.trouble === 'away', address: place()?.address || '', code: k.met ? null : code?.words || null, square: k.met ? null : code?.square || null };
    },
    /* a new phone. The one before it, if any, is out from this moment */
    async connect() {
      if (!place()) return 'none'; await busy; const secret = newSecret(); keys = null; code = { words: codeOf(secret), square: draw(inSquare(secret)) }; dirty = true;
      keep({ secret: keeper.hide(Buffer.from(secret).toString('base64')), since: now().getTime(), seen: 0, got: kept?.got || [], owes: 'join' }); changed(); await work(); return kept?.owes ? 'away' : null;
    },
    /* the phone is lost, or another one takes its place. Its key is thrown away here at once. The helper is cleared now, or as soon as it can be reached */
    async disconnect() { if (!kept) return null; stopped = true; await busy; stopped = false; clearTimeout(later); later = 0; keys = code = null; keep({ owes: 'leave', since: now().getTime() }); changed(); await work(); return kept ? 'away' : null; },
    stop() { stopped = true; clearInterval(clock); clearTimeout(later); },
  };
}
async function overTheNet(to, pass, what) {
  const r = await fetch(to, { method: 'POST', body: JSON.stringify(what), headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + pass }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000) }); let body = {}; try { body = await r.json(); } catch { /* an empty answer */ } return { status: r.status, body };
}
