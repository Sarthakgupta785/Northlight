/* PC, helper and phone together, all on this PC and in the memory: nothing gets lost, nothing twice, and the helper can read none of it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openData } from '../background/data.js';
import { phoneLink, goodAddress } from '../background/link.js';
import { postOffice, boxInMemory } from '../helper/post-office.js';
import { atCloudflare } from './online.mjs';
import { split, separate, join } from '../shared/records.js';
import shape from '../shared/shape.js';
import D from '../shared/dates.js';
import { readCode, keysOf, seal, unseal, printOf } from '../shared/seal.js';
import { shown } from '../shared/phone.js';
import { lockAll, message, isMe } from '../shared/push.js';
import { reminders, envelopes } from '../shared/reminders.js';
import { practicePlanner } from './practice.mjs';
import { pretendPhone } from './pretend-phone.mjs';
import { dice } from './compare.mjs';

const T = '2027-01-13', at = (h, m = 0, d = 13) => new Date(2027, 0, d, h, m).getTime(), PASS = 'the-pass-of-the-PC-in-these-checks-1234567', MIN = 6e4;
const quiet = (t) => t.mock.method(console, 'error', () => {});
let online = false; const twice = (name, work) => { for (const at of [false, true]) test(name + (at ? ', as it runs at Cloudflare' : ''), (t) => { online = at; return work(t); }); };   /* each of these with the helper in the memory, and with the code and the kind of database it has online */
async function world(more) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'planner-link-')), file = path.join(dir, 'planner.db'), plan = practicePlanner(T); plan.own = {}; plan.diet = {}; plan.savings = {}; plan.days = { [T]: { up: at(7) } }; more?.(plan);
  const w = { t: at(12), on: true, data: openData(file), sent: [], apple: 201, phone: await pretendPhone(), news: [], hidden: [], asked: 0 }; w.data.replaceAll(split(separate(shape.normalize(plan))).rows);
  const apple = async (m) => { if (w.apple === 201) w.sent.push({ at: w.t, to: m.endpoint, ...(await w.phone.open(new Uint8Array(Buffer.from(m.body, 'base64')))) }); return w.apple; };
  if (online) atCloudflare(w, await printOf(PASS), apple); else { w.box = boxInMemory(); w.office = postOffice({ box: w.box, pc: await printOf(PASS), key: 'the public key', now: () => w.t, send: apple }); } const office = w.office;
  w.pc = (o = {}) => { w.link = phoneLink({ data: w.data, keeper: { hide: (x) => { w.hidden.push(x); return Buffer.from(x).map((b) => b ^ 90).toString('base64'); }, show: (x) => Buffer.from(Buffer.from(x, 'base64').map((b) => b ^ 90)).toString() }, helper: () => ({ address: 'https://helper.example/p/', pass: PASS }), news: (rows) => w.news.push(...rows), now: () => new Date(w.t), every: 0,
    ask: async (to, pass, what) => { w.asked++; assert.equal(to, 'https://helper.example/p/api/pc'); await new Promise(setImmediate); if (!w.on) throw new Error('no internet'); return JSON.parse(JSON.stringify(await office.forPc(pass, JSON.parse(JSON.stringify(what))))); }, ...o }); return w.link; }; w.pc();
  w.state = () => join(JSON.parse(w.data.load())).state; w.item = (title) => w.state().items.find((x) => x.title === title);
  /* what somebody changes at the PC */
  w.change = (fn) => { const s = w.state(), i = s.items.findIndex(fn.find), pos = JSON.parse(w.data.load()).find(([k, id]) => k === 'items' && id === s.items[i].id)[2]; fn.change(s.items[i]); const rows = [{ kind: 'items', id: s.items[i].id, pos, data: JSON.stringify(s.items[i]) }]; w.data.save(rows); w.link.touched(rows); };
  /* a phone, as phone/mail.js does it */
  w.join = async (code) => { const k = await keysOf(readCode(code)), p = { keys: k, plan: null, n: 0, me: true, async ask(acts = [], { due, first } = {}) { const what = { notes: await Promise.all(acts.map(async (a) => ({ id: a.id, body: await seal(k, 'act', a) }))), ...(due ? { due } : {}), ...(first ? { push: w.phone.details.endpoint, me: await seal(k, 'me', { p256dh: w.phone.details.p256dh, auth: w.phone.details.auth, site: 'https://helper.example/p/' }) } : {}) }, r = await office.forPhone(k.pass, JSON.parse(JSON.stringify(what))); if (r.status === 200 && r.body.plan) p.plan = await unseal(k, 'plan', r.body.plan); return r; },
    act: (what) => ({ id: 'f' + p.n++ + '-x', at: w.t, day: T, ...what }) }; return p; };
  w.all = () => [...w.box.all.entries()].map((x) => x.join(' ')).join('\n'); w.end = () => { w.link.stop(); w.data.close(); fs.rmSync(dir, { recursive: true, force: true }); }; return w;
}

twice('connecting: the code works once, the plan arrives, ticks come back once, and nothing at the helper can be read', async () => {
  const w = await world(); assert.deepEqual(w.link.state(), { can: true, set: false, owes: false }); assert.equal(await w.link.connect(), null); const s = w.link.state(); assert.deepEqual([s.set, s.met, s.square.length], [true, false, 29]);
  const p = await w.join(s.code); assert.equal((await p.ask([], { first: true })).status, 200); assert.ok(p.plan, 'the plan was waiting already'); const call = w.item('Call Mike about the flat'); assert.ok(JSON.stringify(p.plan).includes(call.title)); await w.link.work(); assert.deepEqual([w.link.state().met, w.link.state().code, w.link.state().allowed, w.link.state().heard], [true, null, true, w.t], 'the code is not shown again');
  const a = p.act({ do: 'task', item: call.id, of: T, yes: true }), b = p.act({ do: 'save', days: [T], yes: true }); await p.ask([a, b]); await p.ask([a, b]); assert.equal(w.item(call.title).done, false); await w.link.work(); assert.equal(w.item(call.title).done, true); assert.ok(w.state().savings[T]); assert.deepEqual(w.news.map((r) => r.kind), ['items', 'savings']);
  await p.ask(); assert.deepEqual(p.plan.got, [a.id, b.id]); await p.ask([a]); w.change({ find: (x) => x.id === call.id, change: (x) => { x.done = false; } }); await w.link.work(); assert.equal(w.item(call.title).done, false, 'an act that comes again is not done again');
  const all = w.all(); assert.ok(all.length > 5000); for (const word of [call.title, 'Mike', 'Practice', T, 'savings', 'title', w.phone.details.p256dh, w.phone.details.auth, p.keys.pass, PASS, w.hidden[0]]) assert.ok(!all.includes(word), word + ' can be read at the helper'); w.end();
});

twice('wrong passes, an old code and strange notes get nothing', async (t) => {
  quiet(t); const w = await world(); await w.link.connect(); const old = await w.join(w.link.state().code); await old.ask([], { first: true }); assert.equal((await w.office.forPc('guess', { do: 'hand' })).status, 401); for (const x of ['', null, undefined, 'guess', PASS]) assert.equal((await w.office.forPhone(x, {})).status, 403);
  /* another code: the first phone is out */
  await w.link.connect(); assert.deepEqual((await old.ask()), { status: 403, body: { gone: true } }); const p = await w.join(w.link.state().code); await p.ask([], { first: true }); await w.link.work(); assert.ok(p.plan || (await p.ask(), p.plan)); const was = w.data.load();
  /* a note locked with another key, one that is no act, and one that names something that is not there */
  await w.office.forPhone(p.keys.pass, { notes: [{ id: 'z1', body: await seal(old.keys, 'act', p.act({ do: 'save', days: [T], yes: true })) }, { id: 'z2', body: await seal(p.keys, 'act', { id: 'z2', do: 'format the disk' }) }, { id: 'z3', body: 'rubbish' }] }); await p.ask([p.act({ do: 'task', item: 'nobody', of: T, yes: true })]); await w.link.work(); assert.equal(w.data.load(), was); assert.equal(w.link.state().wrong, '');
  for (const x of [{ notes: 'x' }, { notes: Array(500).fill({ id: 'a', body: 'b' }) }, { due: [{ at: 'x' }] }, { push: 'https://evil.example/x', me: 'x' }, { push: 'http://web.push.apple.com/x', me: 'x' }, { notes: [{ id: '', body: 'x' }] }]) assert.equal((await w.office.forPhone(p.keys.pass, x)).status, 400, JSON.stringify(x).slice(0, 60)); assert.equal((await w.office.forPc(PASS, { do: 'erase' })).status, 400); w.end();
});

twice('Disconnect: out at once, the helper is emptied, also when there is no internet at that moment', async () => {
  const w = await world(); await w.link.connect(); const p = await w.join(w.link.state().code); await p.ask([], { first: true }); await w.link.work(); assert.ok((await w.box.get('due')).length > 3); w.on = false; assert.equal(await w.link.disconnect(), 'away'); assert.deepEqual(w.link.state(), { can: true, set: false, owes: true }); assert.ok(!JSON.stringify(w.data.note('phone')).includes('secret'), 'the key is gone');
  w.link.stop(); w.pc(); await w.link.work(); assert.ok(w.box.all.size > 0); w.on = true; await w.link.work(); assert.equal(w.box.all.size, 0); assert.equal(w.data.note('phone'), null); assert.equal((await p.ask()).status, 403); assert.deepEqual(w.link.state(), { can: true, set: false, owes: false }); assert.equal(await w.link.connect(), null); assert.equal((await (await w.join(w.link.state().code)).ask()).status, 200); w.end();
});

twice('reminders with the PC off: each once, on time, as the PC would tell them, and a new list never loses the one that is due now', async () => {
  const w = await world((p) => { p.items = [['Tea', 13 * 60], ['Post', 14 * 60], ['Swim', 18 * 60]].map(([title, time]) => ({ id: title, title, date: T, time, dur: null, done: false })); p.own.off = ['savings', 'diet', 'habits', 'workout']; p.habits = []; }); await w.link.connect(); const p = await w.join(w.link.state().code); await p.ask([], { first: true }); await w.link.work(); await p.ask();
  /* the PC hands over a new list in the seconds between the time of a reminder and its sending */
  w.t = at(13) + 10000; w.change({ find: (x) => x.id === 'Swim', change: (x) => { x.title = 'Swim far'; } }); await w.link.work(); w.t += 20000; await w.office.tick(); await w.office.tick(); assert.deepEqual(w.sent.map((m) => m.notification.title), ['Tea']); await w.link.work(); await w.office.tick(); assert.equal(w.sent.length, 1);
  assert.deepEqual([w.sent[0].web_push, w.sent[0].notification.navigate.startsWith('https://helper.example/p/#'), w.sent[0].open.length > 0], [8030, true, true]);
  /* now the PC is off. Post is ticked on the phone, which sends the list as it is then */
  await p.ask();  const act = p.act({ do: 'task', item: 'Post', of: T, yes: true }), next = envelopes(reminders(shown(p.plan, [act]), T, p.plan.to, { told: new Set(), older: 0, ends: true, now: w.t }).filter((m) => m.at > w.t)), me = { p256dh: w.phone.details.p256dh, auth: w.phone.details.auth, site: 'https://helper.example/p/' }; assert.ok(isMe(me)); await p.ask([act], { due: await lockAll(p.keys, me, next) });
  for (; w.t < at(23, 30); w.t += MIN) await w.office.tick(); assert.deepEqual(w.sent.filter((m) => /Tea|Post|Swim/.test(JSON.stringify(m.notification))).map((m) => [m.notification.title, D.fromDate(new Date(m.at)), Math.floor((m.at - at(0)) / MIN)]), [['Tea', T, 780], ['Swim far', T, 1080]]); await w.link.work(); assert.equal(w.item('Post').done, true); w.end();
});

twice('Apple says no: tried again for a few minutes, given up after that, and a phone that is gone is noticed', async () => {
  const w = await world((p) => { p.items = [['One', 13 * 60], ['Two', 14 * 60], ['Three', 15 * 60]].map(([title, time]) => ({ id: title, title, date: T, time, dur: null, done: false })); p.own.off = ['savings', 'diet', 'habits', 'workout']; p.habits = []; }); await w.link.connect(); const p = await w.join(w.link.state().code); await p.ask([], { first: true }); await w.link.work(); const until = async (t) => { for (; w.t < t; w.t += MIN) await w.office.tick(); };
  w.apple = 503; await until(at(13, 2)); w.apple = 201; await until(at(13, 30)); assert.deepEqual(w.sent.map((m) => m.notification.title), ['One']); w.apple = 503; await until(at(14, 20)); w.apple = 201; await until(at(14, 40)); assert.equal(w.sent.length, 1, 'nobody needs it any more'); w.apple = 410; await until(at(15, 5)); await w.link.work(); assert.equal(w.link.state().wrong, 'stopped'); await p.ask([], { first: true }); await w.link.work(); assert.equal(w.link.state().wrong, '', 'allowed again on the phone'); w.end();
});

twice('what the PC warns about: nothing heard, nothing arriving, no internet', async () => {
  const w = await world(); await w.link.connect(); const p = await w.join(w.link.state().code); await p.ask([], { first: true }); await w.link.work(); assert.equal(w.link.state().wrong, ''); const DAY = 864e5, day = async (n) => { for (let i = 0; i < 24 * n; i++) { w.t += DAY / 24; await w.office.tick(); await w.link.work(); } };
  await day(0.9); assert.equal(w.link.state().wrong, ''); await day(0.6); assert.equal(w.link.state().wrong, 'quiet', 'sent, but none came'); await w.office.forPhone(p.keys.pass, { came: true }); await w.link.work(); assert.equal(w.link.state().wrong, ''); w.on = false; await day(1.2); assert.equal(w.link.state().wrong, 'away'); w.on = true; await w.link.work(); await w.office.forPhone(p.keys.pass, { came: true }); await w.link.work(); assert.equal(w.link.state().wrong, '');
  for (let i = 0; i < 4; i++) { w.t += DAY; w.link.touched(); await w.link.work(); } assert.equal(w.link.state().wrong, 'gone'); w.box.all.clear(); await w.link.work(); assert.equal(w.link.state().wrong, 'refused'); w.end();
});

twice('a power cut at any moment: no act is lost and none is done twice', async () => {
  const d = dice(11); for (let round = 0; round < 6; round++) {
    const w = await world((p) => { for (const x of p.items) delete x.checks; }); await w.link.connect(); const p = await w.join(w.link.state().code); await p.ask([], { first: round === 0 }); await w.link.work(); await p.ask(); const call = w.item('Call Mike about the flat'); let on = false, given = 0;
    for (let i = 0; i < 25; i++) {
      const acts = d.chance(0.6) ? [p.act({ do: 'delay', item: call.id, of: T, to: T, time: 600 + ++given }), p.act({ do: 'task', item: call.id, of: T, yes: (on = !on) })] : []; await p.ask(acts); if (d.chance(0.3)) await p.ask(acts);
      /* the PC stops in the middle: before, between or after the saving of single acts, or while it is handing over */
      const real = w.data.saveWith, stopAt = d.upTo(3); let n = 0, dead = false; if (d.chance(0.5)) w.data.saveWith = (...x) => { if (dead || n++ === stopAt) { dead = true; throw new Error('power cut'); } return real(...x); }; if (d.chance(0.2)) w.on = false; await w.link.work(); w.data.saveWith = real; w.on = true; if (d.chance(0.5) || dead) { w.link.stop(); w.pc(); }
    }
    await w.link.work(); await w.link.work(); const now = w.item(call.title); assert.deepEqual([now.done, now.time], [on, given ? 600 + given : now.time], `round ${round}`); assert.equal((await w.box.names('note/')).length, 0); await p.ask(); assert.deepEqual(shown(p.plan, []).items.find((x) => x.id === call.id)?.done ?? true, on); w.end();
  }
});

test('where the planner may talk to, and how long a message may be', () => {
  assert.equal(goodAddress('https://a.example/p'), 'https://a.example/p/'); assert.equal(goodAddress('http://localhost:1234/p/'), 'http://localhost:1234/p/'); for (const x of ['http://a.example/', 'ftp://a.example/', 'https://me:you@a.example/', 'javascript:1', 'file:///c:/x', '', null, 'http://localhost.evil.example/']) assert.equal(goodAddress(x), null, String(x));
  const long = message({ title: 'x'.repeat(900), body: '\u0928'.repeat(6000), open: 't-1' }, 'id', 'https://a.example/p/'); assert.ok(Buffer.byteLength(long) <= 3400); assert.ok(JSON.parse(long).notification.body.endsWith('\u2026'));
});
