/* The online helper's own rules: a post office for locked notes. It keeps the newest plan for the phone, the notes that wait for the PC, and the reminders that are due, and it can read none of them.
   It knows no service: where things are kept (box) and how a message is sent (send) are given to it. Online that is Cloudflare (helper/cloud.js); the checks use the memory.
   box: { whole(work) }. work gets { get(name), put(name, value), del(name), names(start) }, all of them answering later. Everything it changes is kept together or not at all, and it may be asked to do it again when something else came in between, so it does nothing but that.
   send({ endpoint, body }): the status Apple answered with */
import { printOf } from '../shared/seal.js';

const HOUR = 36e5, KEEP = 3 * 24 * HOUR, TRIES = 4, SENDING = 9e4, ATONCE = 15, MOST = { plan: 1.5e6, notes: 200, note: 2e5, due: 400, body: 8e3, queue: 1.5e6 }, words = (x, max) => typeof x === 'string' && x.length > 0 && x.length <= max;
const number = (n) => String(n).padStart(12, '0');
const sameText = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1)); return d === 0; };

/* pc: what is kept of the PC's pass (printOf). key: the public half of what signs the messages, which the phone needs once. allowed(endpoint): is it really a phone's address? */
export function postOffice({ box, send, pc, key = '', now = () => Date.now(), allowed = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname.endsWith('.push.apple.com'); } catch { return false; } } }) {
  const clear = async (b) => { for (const n of await b.names('')) await b.del(n); }, good = (status, body = {}) => ({ status, body }), is = async (pass, print) => typeof pass === 'string' && !!print && sameText(await printOf(pass), print);
  const queued = (list) => Array.isArray(list) && list.length <= MOST.due && list.every((m) => Number.isFinite(m?.at) && words(m.id, 4000) && words(m.body, MOST.body));
  /* the reminders that wait, the earliest first. next: when the first of them is due, so that most minutes need no look at the list */
  const queue = async (b) => (await b.get('due')) || [], putBack = async (b, list) => { let size = 0; const fits = list.sort((x, y) => x.at - y.at).filter((m) => (size += m.body.length + m.id.length + 80) < MOST.queue); if (!fits.length) { await b.del('due'); await b.del('next'); return; } await b.put('due', fits); await b.put('next', fits[0].at); };
  /* a new list takes the place of the one before. What is due already stays: it is sent within the minute, and must not be lost because a new list came in between, nor come twice */
  async function newQueue(b, list) {
    const t = now(), stay = (await queue(b)).filter((m) => m.at <= t), known = new Set([...((await b.get('sent')) || []), ...stay].flatMap((m) => m.id.split(' ')));
    await putBack(b, [...stay, ...list.filter((m) => m.at > t - HOUR && !m.id.split(' ').every((x) => known.has(x))).map((m) => ({ at: m.at, id: m.id, body: m.body, tries: 0 }))]);
  }

  /* what the PC asks: join (a new phone, by what is kept of its pass), leave (a lost phone), or hand (gives the plan and the reminders, and gets the phone's notes) */
  const forPc = async (pass, x) => (!(await is(pass, pc)) ? good(401) : box.whole(async (box) => {
    if (x?.do === 'leave') { await clear(box); return good(200); } if (x?.do === 'join') { if (!words(x.phone, 100)) return good(400); await clear(box); await box.put('phone', { print: x.phone, since: now(), heard: 0 }); return good(200, { key }); }
    if (x?.do !== 'hand') return good(400); const phone = await box.get('phone'); if (!phone) return good(409);
    const waiting = []; for (const n of await box.names('note/')) { const at = +n.slice(5); if (at <= x.seen) await box.del(n); else waiting.push({ n: at, ...(await box.get(n)) }); }
    /* a plan made without the notes that wait here would be an old one */
    if (!waiting.length) { if (x.plan !== undefined) { if (!words(x.plan, MOST.plan)) return good(400); await box.put('plan', x.plan); } if (x.due !== undefined) { if (!queued(x.due)) return good(400); await newQueue(box, x.due); } }
    const sent = await box.get('sent') || []; return good(200, { notes: waiting, phone: { heard: phone.heard, allowed: !!phone.push, stopped: phone.stopped || 0, me: phone.me || null, last: sent.at(-1)?.at || 0, came: phone.came || 0, answer: phone.answer || 0, lost: phone.lost || 0 }, sent: sent.flatMap((s) => s.id.split(' ')) });
  }));
  /* what the phone asks: gives its notes, and gets the newest plan. due: the reminders as they are after those notes. push, me: where its reminders go, and with what they are locked (for the PC only). came: a reminder arrived */
  const forPhone = (pass, x) => box.whole(async (box) => {
    const phone = await box.get('phone'); if (!phone || !(await is(pass, phone.print))) return good(403, { gone: true }); const t = now(), next = { ...phone, heard: t }; if (x?.came) { next.came = t; await box.put('phone', next); return good(200); }
    const notes = x?.notes ?? []; if (!Array.isArray(notes) || notes.length > MOST.notes || !notes.every((m) => words(m?.id, 80) && words(m.body, MOST.note))) return good(400); if (x.due !== undefined && !queued(x.due)) return good(400);
    if (x.push !== undefined) { if (x.push === null) { delete next.push; delete next.me; } else { if (!allowed(x.push) || !words(x.me, 5000)) return good(400); next.push = x.push; next.me = x.me; delete next.stopped; } }
    const names = await box.names('note/'), had = new Set(); for (const n of names) had.add((await box.get(n)).id); let n = Math.max(phone.n || 0, +(names.at(-1)?.slice(5) || 0));
    for (const m of notes) if (!had.has(m.id)) { had.add(m.id); await box.put('note/' + number(++n), { id: m.id, body: m.body }); } next.n = n; await box.put('phone', next); if (x.due !== undefined) await newQueue(box, x.due); return good(200, { plan: (await box.get('plan')) ?? null, key });
  });
  /* every minute: sends what is due. It looks at the time and nothing else. What could not be sent for an hour is let go: nobody needs an old reminder.
     First it notes down what it is about to send, so that two of these can never send the same. Then it sends. Then it notes down how that went */
  async function tick() {
    const job = await box.whole(async (box) => {
      const t = now(), next = await box.get('next'); if (next === null || next > t + 5000) return null; const phone = await box.get('phone'), left = [], out = []; let lost = 0;
      for (const m of await queue(box)) {
        if (m.at > t + 5000 || (m.out && t - m.out < SENDING)) { left.push(m); continue; } if (!phone?.push || phone.stopped || m.at < t - HOUR || m.tries >= TRIES) { if (m.tries >= TRIES) lost++; continue; }
        if (out.length >= ATONCE) { left.push(m); continue; } const mine = { ...m, out: t, tries: m.tries + 1 }; left.push(mine); out.push(mine);
      } await putBack(box, left); if (phone && lost) await box.put('phone', { ...phone, lost: (phone.lost || 0) + lost }); return { to: phone?.push, out };
    }); if (!job?.out.length) return 0; const went = [];
    for (const m of job.out) { let status = 0; try { status = await send({ endpoint: job.to, body: m.body }); } catch { /* no connection: tried again in a minute */ } went.push([m, status]); if (status === 404 || status === 410) break; }
    return box.whole(async (box) => {
      const t = now(), list = await queue(box), phone = await box.get('phone'), sent = []; let was = null;
      for (const [m, status] of went) { const i = list.findIndex((x) => x.at === m.at && x.id === m.id && x.out === m.out); was = status; if (status >= 200 && status < 300) { sent.push({ id: m.id, at: t }); if (i >= 0) list.splice(i, 1); } else if (i >= 0) delete list[i].out; }
      if (!phone) return sent.length;   /* let go in the meantime */ await putBack(box, list); const gone = was === 404 || was === 410; await box.put('phone', { ...phone, answer: was, ...(sent.length ? { lost: 0 } : {}), ...(gone && phone.push === job.to ? { stopped: t } : {}) });
      if (sent.length) await box.put('sent', [...((await box.get('sent')) || []).filter((s) => s.at > t - KEEP), ...sent]); return sent.length;
    });
  }
  return { forPc, forPhone, tick };
}
/* a box in the memory, for the checks and the preview. One thing at a time, so nothing gets in between */
export function boxInMemory() {
  const m = new Map(), view = { get: async (n) => (m.has(n) ? JSON.parse(m.get(n)) : null), put: async (n, v) => { m.set(n, JSON.stringify(v)); }, del: async (n) => { m.delete(n); }, names: async (start) => [...m.keys()].filter((k) => k.startsWith(start)).sort() };
  let line = Promise.resolve(); return { ...view, all: m, whole: (work) => { const next = line.then(() => work(view)); line = next.catch(() => {}); return next; } };
}
