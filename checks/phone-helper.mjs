/* A practice helper: serves the phone planner on this PC only, and plays the PC behind it with practice data. Nothing goes online.
   node checks/phone-helper.mjs [port] [moment], for example 8027 2027-01-13T08:05 to pretend it is that moment */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import shape from '../shared/shape.js';
import dates from '../shared/dates.js';
import { planFor, apply, isAct } from '../shared/phone.js';
import { reminders, envelopes } from '../shared/reminders.js';
import { practicePlanner } from './practice.mjs';
import { build } from '../tools/phone-site.mjs';
import { newSecret, keysOf, seal, unseal, to64 } from '../shared/seal.js';
import { pretendPhone } from './pretend-phone.mjs';

const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2' };
/* the page's own clock, moved by so many milliseconds, to pretend it is another moment. Only here, never in the planner itself */
/* each start is a fresh phone that has already scanned the code, and that gets reminders. allowed: false: it was not asked yet */
const PAGE = ({ by, run, secret, push, allowed, joined }) => `(() => {
  ${by ? `const Real = Date; globalThis.practiceShift = ${by}; globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + practiceShift); } static now() { return Real.now() + practiceShift; } };` : ''}
  let yes = ${allowed !== false} || localStorage.getItem('practice-allowed') === 'yes'; const sub = { endpoint: ${JSON.stringify(push.endpoint)}, toJSON: () => ({ keys: ${JSON.stringify({ p256dh: push.p256dh, auth: push.auth })} }), unsubscribe: async () => { yes = false; return true; } };
  if (window.PushManager) { PushManager.prototype.getSubscription = async () => (yes ? sub : null); PushManager.prototype.subscribe = async () => { yes = true; localStorage.setItem('practice-allowed', 'yes'); return sub; }; }
  Object.defineProperty(Notification, 'permission', { configurable: true, get: () => (yes ? 'granted' : localStorage.getItem('practice-refuses') ? 'denied' : 'default') }); Notification.requestPermission = async () => (localStorage.getItem('practice-refuses') ? 'denied' : 'granted');
  if (localStorage.getItem('practice') === '${run}') return; window.stop(); const gone = indexedDB.deleteDatabase('planner'); gone.onsuccess = gone.onerror = async () => { ${joined === false ? '' : `const { keysOf } = await import(new URL('shared/seal.js', location.href)), { write } = await import(new URL('keep.js', location.href)); await write({ link: await keysOf(Uint8Array.from(${JSON.stringify([...secret])})) });`} localStorage.setItem('practice', '${run}'); location.reload(); };
})();`;
/* plan: the whole practice planner. now(): what the PC thinks the time is */
/* pc: the same PC again, after the helper was stopped */
export async function startHelper({ port = 0, plan, pc: again, shift = 0, now = () => new Date(Date.now() + shift), site = build(), bar = false, allowed, joined, older = false } = {}) {
  /* asleep: the PC is switched off, and only the online helper answers. waiting: ticks it keeps for the PC. queue: the reminders it will send. sent: those it did */
  const pc = again || { state: shape.normalize(plan || practicePlanner(dates.at(now()).today)), got: [], refused: 0, off: false, asked: 0, now, asleep: false, waiting: [], queue: [], sent: [], plan: null, run: String(Date.now()) + Math.random(), secret: newSecret(), phone: await pretendPhone() }; const keys = await keysOf(pc.secret);
  const told = () => new Set(pc.sent.flatMap((m) => m.id.split(' '))), day = () => dates.fromDate(pc.now());
  /* what the PC does while it is on: takes in the ticks, then hands over the plan and the reminders of the coming days */
  pc.work = () => { if (pc.asleep) return; for (const a of pc.waiting.splice(0)) { if (pc.got.includes(a.id)) continue; apply(pc.state, a); pc.got.push(a.id); } const p = pc.plan = planFor(pc.state, pc.now(), pc.got); if (older) for (const k of ['meals', 'target', 'fill', 'note']) delete p.state.own[k]; const ms = pc.now().getTime(); pc.queue = envelopes(reminders(pc.state, day(), p.to, { told: told(), ends: true, now: ms }).filter((m) => m.at > ms)); };
  /* what the online helper does each minute: it looks at the time and nothing else */
  pc.tick = () => { const ms = pc.now().getTime(), due = pc.queue.filter((m) => m.at <= ms); pc.queue = pc.queue.filter((m) => m.at > ms); pc.sent.push(...due); return due; }; pc.work();
  const server = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://localhost'), say = (code, body, type = 'json') => { r.writeHead(code, { 'Content-Type': type === 'json' ? 'application/json' : type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); r.end(type === 'json' ? JSON.stringify(body) : body); };
    if (!u.pathname.startsWith('/p/')) { if (u.pathname === '/p' || u.pathname === '/') { r.writeHead(302, { Location: '/p/' + u.search }); r.end(); } else say(404, {}); return; } const name = decodeURIComponent(u.pathname.slice(3));
    if (name.startsWith('api/')) {
      pc.asked++; if (pc.slow) await new Promise((ok) => setTimeout(ok, pc.slow)); if (pc.off) { say(503, {}); return; }
      pc.tick(); if (name !== 'api/phone' || q.method !== 'POST') { say(404, {}); return; } let t = ''; for await (const b of q) { t += b; if (t.length > 1e6) { q.destroy(); return; } }
      let x = {}; try { x = JSON.parse(t); } catch { /* not ours */ } if (pc.cut || q.headers.authorization !== 'Bearer ' + keys.pass) { say(403, { gone: true }); return; } if (x.came) { pc.came = (pc.came || 0) + 1; say(200, {}); return; }
      if (/title|Dentist|meals|"meal/i.test(/* four letters alone turn up in sealed text by chance */ JSON.stringify({ ...x, notes: x.notes?.map((n) => n.body) }))) pc.leaked = true; for (const n of x.notes || []) { let a = null; try { a = await unseal(keys, 'act', n.body); } catch { /* not from this phone */ } if (!isAct(a) || a.id !== n.id) pc.refused++; else if (!pc.got.includes(a.id) && !pc.waiting.some((y) => y.id === a.id)) pc.waiting.push(a); }
      if (x.push) pc.me = { endpoint: x.push, ...(await unseal(keys, 'me', x.me)) }; if (Array.isArray(x.due)) { const list = []; for (const m of x.due) { const y = await pc.phone.open(new Uint8Array(Buffer.from(m.body, 'base64'))); list.push({ at: m.at, id: m.id, note: { title: y.notification.title, body: y.notification.body, open: y.open } }); } pc.queue = pc.byPhone = list; }
      pc.work(); say(200, { plan: await seal(keys, 'plan', pc.plan), key: to64(new Uint8Array(65).fill(4)) }); return;
    }
    if (name === 'practice/pc') { pc.asleep = !pc.asleep; pc.work(); say(200, { off: pc.asleep }); return; }
    if (name === 'practice/next') { pc.tick(); pc.work(); const m = pc.queue[0]; if (!m) { say(200, {}); return; } shift += m.at + 1000 - pc.now().getTime(); pc.tick(); pc.work(); say(200, { by: shift, note: m.note }); return; }
    if (name === 'practice-bar.js') { say(200, fs.readFileSync(path.join(import.meta.dirname, 'practice-bar.js')), TYPE.js); return; }
    if (name === 'practice-clock.js') { say(200, PAGE({ by: shift, run: pc.run, secret: pc.secret, push: pc.phone.details, allowed, joined }), TYPE.js); return; } const f = path.join(site.to, name || 'index.html'); if (!f.startsWith(site.to + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { say(404, {}); return; }
    let body = fs.readFileSync(f); if (!name || name === 'index.html') body = body.toString().replace('<link rel="manifest"', '<script src="practice-clock.js"></script>\n' + (bar ? '<script src="practice-bar.js"></script>\n' : '') + '<link rel="manifest"'); say(200, body, TYPE[f.split('.').at(-1)] || 'application/octet-stream');
  }); await new Promise((ok) => server.listen(port, '127.0.0.1', ok)); return { pc, site, url: `http://localhost:${server.address().port}/p/`, stop: () => new Promise((ok) => { server.close(ok); server.closeAllConnections(); }) };
}
/* for the preview: an ordinary morning, with yesterday behind it and two savings days missed */
function sample(at) {
  const { today: t } = dates.at(at), p = practicePlanner(t), y = dates.addDays(t, -1), on = (d, h, m) => { const x = dates.parts(d); return new Date(x.y, x.m - 1, x.d, h, m).getTime(); }; p.own = { mine: [{ id: 'vitamins', name: 'Take vitamins', at: 600, days: [] }] }; p.habits[0].remind = { moment: 'lunch' }; p.diet = {}; p.savings = {}; p.days = { [y]: { up: on(y, 8, 0), down: on(y, 23, 40) } };
  for (let d = `${t.slice(0, 4)}-01-01`; d < t; d = dates.addDays(d, 1)) if (!/-(05|09)$/.test(d)) p.savings[d] = { on: d }; const send = p.items.find((x) => x.title === 'Send proposal'); if (send) { send.due = dates.addDays(t, 2); send.moved = 3; } p.items = p.items.filter((x) => x.repeat || x.done || !x.date || x.date >= dates.addDays(t, -3)); return p;
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) { const at = process.argv[3] ? new Date(process.argv[3]) : new Date(), h = await startHelper({ port: +process.argv[2] || 8027, plan: sample(at), shift: process.argv[3] ? at - Date.now() : 0, bar: true }); console.log('The phone planner, with practice data: ' + h.url); }
