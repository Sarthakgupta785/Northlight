/* What only the online helper has: many things at the same moment, strangers, Cloudflare's free limits, and bringing a new page. With stand-ins for the database and for Apple; nothing goes online. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { printOf } from '../shared/seal.js';
import { atCloudflare } from './online.mjs';
import { pretendD1 } from './pretend-d1.mjs';
import { oneFile } from '../tools/online.mjs';
import { build } from '../tools/phone-site.mjs';

const PC = 'pass-of-the-pc-'.padEnd(43, 'p'), PHONE = 'pass-of-the-phone-'.padEnd(43, 'f'), MAKER = 'pass-of-the-maker-'.padEnd(43, 'm'), MIN = 6e4, HOUR = 36e5, T0 = Date.UTC(2027, 0, 13, 6), to = 'https://web.push.apple.com/practice';
async function world() { const w = { t: T0, status: 201, sent: [] }; atCloudflare(w, await printOf(PC), async (m) => { await w.slow?.(); if (w.status === 201) w.sent.push(Buffer.from(m.body, 'base64').toString()); return w.status; }, await printOf(MAKER)); w.pc = (x) => w.office.forPc(PC, x); w.phone = (x) => w.office.forPhone(PHONE, x); return w; }
const due = (at, name) => ({ at, id: name, body: Buffer.from('locked ' + name).toString('base64') }), joined = async () => { const w = await world(); assert.equal((await w.pc({ do: 'join', phone: await printOf(PHONE) })).status, 200); assert.equal((await w.phone({ push: to, me: 'locked' })).status, 200); return w; };

test('ten wake-ups at the same moment send each reminder once', async () => {
  const w = await joined(); await w.pc({ do: 'hand', seen: 0, plan: 'p1', due: Array.from({ length: 12 }, (_, i) => due(T0 + MIN + i, 'r' + i)) }); w.t = T0 + 2 * MIN; w.slow = () => new Promise((r) => setTimeout(r, Math.random() * 15)); await Promise.all(Array.from({ length: 10 }, () => w.office.tick())); assert.deepEqual([...w.sent].sort(), Array.from({ length: 12 }, (_, i) => 'locked r' + i).sort());
  assert.equal(await w.box.get('due'), null); assert.equal((await w.pc({ do: 'hand', seen: 0 })).body.sent.length, 12); assert.equal(new Set(w.signed.map((s) => s.text)).size <= 2, true, 'the signature is used again'); const n = w.sent.length; w.t += 10 * MIN; await w.office.tick(); assert.equal(w.sent.length, n);
});
test('a new list and a tick while one is being sent: nothing is lost, nothing comes twice', async () => {
  const w = await joined(); await w.pc({ do: 'hand', seen: 0, plan: 'p1', due: [due(T0 + MIN, 'now'), due(T0 + HOUR, 'old')] }); w.t = T0 + MIN + 2000; let once = false;
  w.slow = async () => { if (once) return; once = true; await w.pc({ do: 'hand', seen: 0, plan: 'p2', due: [due(T0 + MIN, 'now'), due(T0 + 2 * HOUR, 'new')] }); await w.phone({ notes: [{ id: 'n1', body: 'a tick' }] }); await w.office.tick(); };
  await w.office.tick(); assert.deepEqual(w.sent, ['locked now']); assert.deepEqual((await w.box.get('due')).map((m) => m.id), ['new']); const r = await w.pc({ do: 'hand', seen: 0 }); assert.deepEqual(r.body.notes, [{ n: 1, id: 'n1', body: 'a tick' }]); assert.deepEqual(r.body.sent, ['now']); assert.equal((await w.phone({})).body.plan, 'p2');
});
test('the helper stops in the middle of sending: it is sent after a moment, and a wrong moment keeps nothing half', async () => {
  const w = await joined(); await w.pc({ do: 'hand', seen: 0, plan: 'p1', due: [due(T0 + MIN, 'a')] }); w.t = T0 + MIN; let on; w.slow = () => new Promise((r) => { on = r; }); const lost = w.office.tick(); while (!on) await new Promise(setImmediate); w.slow = null; w.again(); await w.office.tick(); assert.deepEqual(w.sent, []); w.t += 2 * MIN; await w.office.tick(); assert.deepEqual(w.sent, ['locked a']); w.status = 500; on(); await lost; assert.equal(await w.box.get('due'), null);
  /* between looking and keeping, something else is kept: it looks again, so both are there */
  w.status = 201; w.db.busy = async () => { await w.phone({ notes: [{ id: 'between', body: 'b' }] }); }; await w.phone({ notes: [{ id: 'mine', body: 'm' }] }); assert.deepEqual((await w.pc({ do: 'hand', seen: 0 })).body.notes.map((n) => [n.n, n.id]), [[1, 'between'], [2, 'mine']]);
});
test('fifty exchanges at once: every tick of the phone arrives, each with its own number', async () => {
  const w = await joined(), all = Array.from({ length: 24 }, (_, i) => 'k' + i); let got = []; const take = async () => { const r = await w.pc({ do: 'hand', seen: got.at(-1)?.n || 0 }); if (r.status === 200) for (const n of r.body.notes) if (!got.some((g) => g.n === n.n)) got.push(n); };
  for (let i = 0; i < all.length; i += 4) { await Promise.all([...all.slice(i, i + 4).map((id) => w.phone({ notes: [{ id, body: 'x' }] })), take()]); } await take(); assert.deepEqual(got.map((g) => g.id).sort(), [...all].sort()); assert.deepEqual(got.map((g) => g.n), [...got.map((g) => g.n)].sort((a, b) => a - b));
});
test('strangers get nothing and do not even reach the database', async () => {
  const w = await joined(), n = w.db.asked, post = (what, h, body = '{}') => w.raw('/api/' + what, { method: 'POST', headers: h, body });
  for (const what of ['pc', 'page']) for (const pass of ['', 'x', 'guess'.padEnd(43, 'g'), PHONE, "' OR 1=1 --".padEnd(43)]) assert.equal((await post(what, { Authorization: 'Bearer ' + pass })).status, 401); assert.equal((await post('page', { Authorization: 'Bearer ' + PC })).status, 401, "the PC's own pass does not change the page"); assert.equal((await post('pc', { Authorization: 'Bearer ' + MAKER })).status, 401); assert.equal(w.db.asked, n);
  assert.equal((await post('phone', { Authorization: 'Bearer ' + 'guess'.padEnd(43, 'g') }, '{"notes":[{"id":"a","body":"b"}]}')).status, 403); assert.deepEqual(await w.box.names('note/'), []); for (const [p, m, s] of [['/api/pc', 'GET', 405], ['/api/other', 'POST', 404], ['/', 'POST', 405], ['/../own', 'GET', 404], ['/own', 'GET', 404], ['/%2e%2e/x.js', 'GET', 404]]) assert.equal((await w.raw(p, { method: m })).status, s, m + ' ' + p);
  for (const body of ['', 'rubbish', '[]', '1', 'null', '{"do":"format"}', 'x'.repeat(6e6 + 1)]) assert.equal((await post('pc', { Authorization: 'Bearer ' + PC }, body)).status, 400, body.slice(0, 20)); assert.equal((await w.phone({})).status, 200, 'and the phone is still connected');
});
test("within Cloudflare's free limits, with plenty of room", async () => {
  const w = await joined(), list = Array.from({ length: 160 }, (_, i) => ({ ...due(T0 + i * HOUR, 'r'.repeat(16) + i), body: 'b'.repeat(700) })), cost = async (work) => { const a = w.db.asked, b = w.db.wrote; await work(); return [w.db.asked - a, w.db.wrote - b]; }, few = ([asked, wrote], a, b, what) => assert.ok(asked <= a && wrote <= b, `${what}: ${asked} questions, ${wrote} rows`);
  few(await cost(() => w.pc({ do: 'hand', seen: 0, plan: 'p'.repeat(20000), due: list })), 6, 6, 'a new plan'); few(await cost(() => w.pc({ do: 'hand', seen: 0 })), 3, 0, 'a minute in which nothing changed'); few(await cost(() => w.phone({ notes: [{ id: 'a', body: 'b' }], due: list })), 8, 8, 'a tick on the phone'); w.t = T0 + MIN; few(await cost(() => w.office.tick()), 9, 8, 'a reminder'); assert.equal(w.sent.length, 1); few(await cost(() => w.office.tick()), 2, 0, 'a minute without one');
  w.again(); few(await cost(() => w.office.tick()), 5, 0, 'started anew');
});
test('reminders that never get through are counted, and one that does ends that', async () => {
  const w = await joined(); w.status = 403; await w.pc({ do: 'hand', seen: 0, plan: 'p', due: [0, 1, 2].map((i) => due(T0 + MIN + i, 'z' + i)) }); for (let i = 1; i < 8; i++) { w.t = T0 + i * MIN * 2; await w.office.tick(); } const { phone } = (await w.pc({ do: 'hand', seen: 0 })).body; assert.deepEqual([phone.lost, phone.answer, w.sent.length], [3, 403, 0]);
  w.status = 201; await w.pc({ do: 'hand', seen: 0, plan: 'p', due: [due(w.t + MIN, 'fine')] }); w.t += MIN; await w.office.tick(); assert.equal((await w.pc({ do: 'hand', seen: 0 })).body.phone.lost, 0);
});
test('a new page comes whole or not at all, and is the same as here', async () => {
  const w = await world(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'planner-page-')), site = build(path.join(dir, 'site')), put = (mark, name, body = 'aGFsbG8') => w.office.forPage(MAKER, { do: 'file', mark, name, body }); assert.equal((await w.raw('/')).status, 404);
  for (const n of site.names) assert.equal((await put(site.mark, n, fs.readFileSync(path.join(site.to, n)).toString('base64url'))).status, 200, n); assert.equal((await w.raw('/')).status, 404, 'not shown before all of it is there'); assert.equal((await w.office.forPage(MAKER, { do: 'show', mark: site.mark, names: site.names })).status, 200);
  for (const n of ['', ...site.names]) { const r = await w.raw('/' + n); assert.equal(r.status, 200); assert.ok(Buffer.from(await r.arrayBuffer()).equals(fs.readFileSync(path.join(site.to, n || 'index.html'))), n); } const r = await w.raw('/'); assert.match(r.headers.get('content-type'), /^text\/html/); assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow'); assert.equal(r.headers.get('content-security-policy'), "frame-ancestors 'none'"); assert.equal((await w.raw('/', { headers: { 'If-None-Match': r.headers.get('etag') } })).status, 304);
  const next = 'phone-0123456789ab'; await put(next, 'index.html'); assert.deepEqual((await w.office.forPage(MAKER, { do: 'show', mark: next, names: ['index.html', 'app.js'] })).body, { missing: ['app.js'] }); assert.match(await (await w.raw('/')).text(), /<title>Planner<\/title>/); await put(next, 'app.js'); await w.office.forPage(MAKER, { do: 'show', mark: next, names: ['index.html', 'app.js'] }); assert.equal(await (await w.raw('/')).text(), 'hallo'); assert.equal((await w.raw('/phone.css')).status, 404);
  for (const bad of ['../x.js', 'a.exe', 'a//b.js', '/a.js', 'a.js?x', '']) assert.equal((await put(next, bad)).status, 400, bad); fs.rmSync(dir, { recursive: true, force: true });
});
test('the one file that goes online is the same helper, and holds no pass', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'planner-one-')), f = path.join(dir, 'helper.mjs'), text = oneFile({ pc: await printOf(PC), maker: await printOf(MAKER) }); fs.writeFileSync(f, text); assert.ok(!text.includes(PC) && !text.includes(MAKER)); assert.doesNotMatch(text, /^import /m); assert.ok(text.length < 60000);
  const { default: h } = await import(pathToFileURL(f)), DB = pretendD1(), ask = async (what, pass, x) => { const r = await h.fetch(new Request('https://helper.example/api/' + what, { method: 'POST', headers: { Authorization: 'Bearer ' + pass }, body: JSON.stringify(x) }), { DB }); return [r.status, await r.json()]; }; const [s, b] = await ask('pc', PC, { do: 'join', phone: await printOf(PHONE) }); assert.equal(s, 200); assert.match(b.key, /^[\w-]{87}$/); assert.deepEqual((await ask('phone', PHONE, {})), [200, { plan: null, key: b.key }]); await h.scheduled({}, { DB }); assert.equal((await ask('pc', MAKER, {}))[0], 401); fs.rmSync(dir, { recursive: true, force: true });
});
