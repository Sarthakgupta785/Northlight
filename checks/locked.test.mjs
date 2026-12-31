/* Locked copies: they open with the password on any PC, and never without it or after any change. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openData } from '../background/data.js';
import { lock, unlock, labelOf, keyFrom, lockedCopies } from '../background/locked.js';
import { split, join } from '../shared/records.js';
import shape from '../shared/shape.js';
import { practicePlanner } from './practice.mjs';

const PASS = 'a long walk by the sea', DAY = 864e5, refused = (p, why) => assert.rejects(p, (e) => e.why === why), quiet = (t) => t.mock.method(console, 'error', () => {});
/* a planner, a "stick", and a pretend Windows account that hides the key */
function place(account = 'me') {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'planner-locked-')), stick = path.join(at, 'stick', 'Planner'); fs.mkdirSync(stick, { recursive: true }); const data = openData(path.join(at, 'planner.db')); data.replaceAll(split(shape.normalize(structuredClone(practicePlanner('2027-01-13')))).rows);
  const o = { at, stick, data, time: new Date(2027, 0, 13, 10).getTime(), backup: 0, news: 0, account, files: () => fs.readdirSync(stick).sort() }; o.keeper = { hide: (x) => o.account + ':' + Buffer.from(x).toString('hex'), show: (x) => { if (!x.startsWith(o.account + ':')) throw new Error('another account'); return Buffer.from(x.slice(o.account.length + 1), 'hex').toString(); } };
  o.start = (more) => { o.c = lockedCopies({ data, keeper: o.keeper, newest: () => o.backup, version: '1', now: () => o.time, every: 0, changed: () => { o.news++; }, drives: '', ...more }); return o.c; }; o.end = () => { data.close(); fs.rmSync(at, { recursive: true, force: true }); }; o.start(); return o;
}
test('the right password opens it, anything else does not', async () => {
  const salt = randomBytes(16).toString('base64'), key = await keyFrom(PASS, salt), words = JSON.stringify([['items', 'a', 1, { title: 'Zahnarzt \u{1F9B7} \u20b9500' }]]), text = await lock(words, { key, salt, made: 5, version: '1' });
  assert.deepEqual(await unlock(text, { password: PASS }), { made: 5, words }); assert.ok(!/Zahnarzt|items|title/.test(text)); for (const bad of ['', PASS + ' ', PASS.toUpperCase(), 'another password']) await refused(unlock(text, { password: bad }), 'password');
  /* the same word typed on another keyboard */ const k2 = await keyFrom('Caf\u00e9 am Meer 12', salt); assert.deepEqual(await keyFrom('Cafe\u0301 am Meer 12', salt), k2); assert.notDeepEqual(await keyFrom('Cafe am Meer 12', salt), k2);
  /* two copies of the same planner never look alike */ const again = await lock(words, { key, salt, made: 5, version: '1' }); assert.notEqual(labelOf(again).data, labelOf(text).data);
  for (const [change, why] of [[{ layout: 2 }, 'newer'], [{ hard: { N: 2 ** 30, r: 8, p: 1 } }, 'damaged'], [{ hard: { N: 2, r: 8, p: 1 } }, 'damaged'], [{ made: 6 }, 'damaged'], [{ version: '2' }, 'damaged'], [{ extra: 1 }, 'damaged']]) await refused(unlock(JSON.stringify({ ...JSON.parse(text), ...change }), { password: PASS }), why); for (const x of ['', '{}', 'null', '[]', '{"app":"ambitious-planner"}']) assert.equal(labelOf(x), null);
});
test('a file with any one bit changed is refused, every single bit of it', async () => {
  const salt = randomBytes(16).toString('base64'), key = await keyFrom(PASS, salt), whole = Buffer.from(await lock('[["items","a",1,{"title":"Call Sam"}]]', { key, salt, made: 1798000000000, version: '0.1.0' })); let n = 0;
  for (let i = 0; i < whole.length; i++) for (let bit = 0; bit < 8; bit++) { const b = Buffer.from(whole); b[i] ^= 1 << bit; await assert.rejects(unlock(b.toString('utf8'), { key }), undefined, `byte ${i}, bit ${bit}`); n++; } assert.ok(n === whole.length * 8 && n > 2000);
});
test('it can be opened with nothing but the file and the password, in another program, as on another PC', async () => {
  const o = place(); assert.equal(await o.c.use(o.stick, PASS), null); const file = path.join(o.stick, o.files()[0]), code = `import fs from 'node:fs'; import { unlock } from ${JSON.stringify(new URL('../background/locked.js', import.meta.url).href)}; process.stdout.write((await unlock(fs.readFileSync(process.argv[1], 'utf8'), { password: process.argv[2] })).words);`;
  assert.equal(execFileSync(process.execPath, ['--input-type=module', '-e', code, file, PASS], { env: {}, maxBuffer: 1e8 }).toString(), o.data.load()); o.end();
});
test('setting it up: at least 12 characters, a folder that is there, and the first copy at once', async (t) => {
  quiet(t); const o = place(); assert.equal(o.c.state().set, false); assert.equal(await o.c.use(o.stick, 'elevenchars'), 'short'); assert.equal(await o.c.use(o.stick, ''), 'short'); assert.equal(await o.c.use(path.join(o.at, 'nowhere'), PASS), 'missing'); assert.equal(await o.c.use(null, PASS), 'missing'); assert.deepEqual([o.files(), o.data.note('locked')], [[], null]);
  assert.equal(await o.c.use(o.stick, PASS), null); assert.deepEqual(o.files(), ['Locked copy 2027-01-13.locked']); const s = o.c.state(); assert.deepEqual([s.set, s.last, s.problem, s.late], [true, o.time, null, 0]);
  const saved = JSON.stringify(o.data.note('locked')); assert.ok(!saved.includes(PASS)); const key = (await keyFrom(PASS, o.data.note('locked').salt)).toString('base64'); assert.ok(!saved.includes(key), 'the key is only there hidden'); o.end();
});
test('a copy follows each backup, and the newest three are kept', async () => {
  const o = place(); await o.c.use(o.stick, PASS); fs.writeFileSync(path.join(o.stick, 'Holiday.jpg'), 'mine'); fs.writeFileSync(path.join(o.stick, 'Locked copy of my own.locked'), 'mine too'); const first = o.c.state().last; o.time += 3600e3; await o.c.check(); assert.equal(o.c.state().last, first, 'no new backup, no new copy'); o.backup = o.time; o.time += 60e3; await o.c.check(); assert.equal(o.c.state().last, o.time); assert.equal(o.files().length, 3);
  for (let k = 1; k <= 5; k++) { o.time += DAY; o.backup = o.time - 1000; o.start(); await o.c.check(); } assert.deepEqual(o.files(), ['Holiday.jpg', 'Locked copy 2027-01-16.locked', 'Locked copy 2027-01-17.locked', 'Locked copy 2027-01-18.locked', 'Locked copy of my own.locked'], 'also after starting again, without the password, and nothing else is touched');
  /* and it holds what is there now */ o.data.save([{ kind: 'items', id: 'new', pos: 9999, data: JSON.stringify({ id: 'new', title: 'New' }) }]); assert.equal(await o.c.make(), null); const got = await o.c.open(fs.readFileSync(path.join(o.stick, 'Locked copy 2027-01-18.locked'), 'utf8'), PASS); assert.deepEqual(got.counts, o.data.counts()); const { rows } = o.c.take(); assert.equal(o.c.take(), null); assert.deepEqual(join(rows.map((r) => [r.kind, r.id, r.pos, JSON.parse(r.data)])).state, join(JSON.parse(o.data.load())).state); o.end();
});
test('without the stick: nothing happens, it catches up by itself, and after 30 days it is told', async (t) => {
  quiet(t); const o = place(); await o.c.use(o.stick, PASS); const away = path.join(o.at, 'away'); fs.renameSync(path.dirname(o.stick), away); o.time += DAY; o.backup = o.time; await o.c.check(); assert.deepEqual([o.c.state().problem, o.c.state().late], ['missing', 0]); assert.equal(await o.c.make(), 'missing'); assert.ok(!fs.existsSync(o.stick), 'the folder is not made somewhere else');
  o.time += 28 * DAY; o.start(); await o.c.check(); assert.equal(o.c.state().late, 0); const n = o.news; o.time += DAY; await o.c.check(); assert.equal(o.c.state().late, 30); assert.ok(o.news > n); o.time += 4 * DAY; assert.equal(o.c.state().late, 34);
  fs.renameSync(away, path.dirname(o.stick)); o.time += 6 * 60e3; await o.c.check(); assert.deepEqual([o.c.state().problem, o.c.state().late], [null, 0]); assert.equal(o.files().length, 2); o.end();
});
test('a stick that gets another letter is found by the copies on it, and a different one is not', async (t) => {
  quiet(t); const o = place(), real = fs.realpathSync(o.stick); await o.c.use(o.stick, PASS); const here = path.parse(real).root.slice(0, 1).toUpperCase(), wrong = 'Q:' + o.stick.slice(2); o.data.note('locked', { ...o.data.note('locked'), folder: wrong }); o.backup = o.time + 1; o.time += DAY; o.start({ drives: here }); await o.c.check(); assert.equal(o.c.state().folder.toLowerCase(), (here + o.stick.slice(1)).toLowerCase()); assert.equal(o.c.state().problem, null); assert.equal(o.files().length, 2);
  o.data.note('locked', { ...o.data.note('locked'), folder: wrong, salt: randomBytes(16).toString('base64') }); o.backup = o.time + 1; o.time += DAY; o.start({ drives: here }); await o.c.check(); assert.deepEqual([o.c.state().problem, o.c.state().folder], ['missing', wrong]); assert.equal(o.files().length, 2); o.end();
});
test('another Windows account cannot use the remembered key: the password is asked for again', async (t) => {
  quiet(t); const o = place(); await o.c.use(o.stick, PASS); o.account = 'someone else'; o.start(); assert.equal(o.c.state().problem, 'key'); o.backup = o.time + 1; o.time += DAY; await o.c.check(); assert.equal(await o.c.make(), 'key'); assert.equal(o.files().length, 1); assert.equal(await o.c.use(o.stick, ''), 'short'); assert.equal(await o.c.use(o.stick, PASS), null); assert.equal(o.c.state().problem, null); o.end();
});
test('changing the folder keeps the password; stopping keeps the copies', async () => {
  const o = place(), other = path.join(o.at, 'other'); fs.mkdirSync(other); await o.c.use(o.stick, PASS); assert.equal(await o.c.use(other, ''), null); const [n] = fs.readdirSync(other); assert.ok((await o.c.open(fs.readFileSync(path.join(other, n), 'utf8'), PASS)).counts); o.c.forget(); assert.equal(o.c.state().set, false); o.backup = o.time + 1; o.time += DAY; await o.c.check(); assert.deepEqual([fs.readdirSync(other).length, o.files().length], [1, 1]); o.start(); assert.equal(o.c.state().set, false); o.end();
});
test('a copy that cannot be written or read back does not count, and the older ones stay', async (t) => {
  quiet(t); const o = place(); await o.c.use(o.stick, PASS); o.time += DAY; o.backup = o.time; const real = o.data.counts; o.data.counts = () => ({ ...real(), tasks: 1 }); await o.c.check(); assert.equal(o.c.state().problem, 'failed'); assert.deepEqual(o.files(), ['Locked copy 2027-01-13.locked'], 'no half copy is left'); o.data.counts = real; o.time += 60e3; await o.c.check(); assert.equal(o.c.state().problem, 'failed', 'tries again after 5 minutes'); o.time += 5 * 60e3; await o.c.check(); assert.equal(o.c.state().problem, null);
  assert.deepEqual(await o.c.open('{}', PASS), { problem: 'damaged' }); assert.equal(o.c.take(), null); const text = fs.readFileSync(path.join(o.stick, o.files()[0]), 'utf8'); assert.deepEqual(await o.c.open(text, 'not the password'), { problem: 'password' }); assert.equal(o.c.take(), null); assert.deepEqual(await o.c.open(text.replace(/"data":"(.)/, (m, a) => `"data":"${a === 'A' ? 'B' : 'A'}`), PASS), { problem: 'damaged' }); o.end();
});
