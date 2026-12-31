/* Backups: made every day, checked before they count, kept as long as promised, and restored completely or not at all. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openData } from '../background/data.js';
import { backups, shelf } from '../background/backups.js';
import { keepInstaller } from '../background/versions.js';
import { split, join } from '../shared/records.js';
import shape from '../shared/shape.js';
import { practicePlanner } from './practice.mjs';

const plan = () => shape.normalize(structuredClone(practicePlanner('2027-01-13'))), days = (root, kind = 'Daily') => { try { return fs.readdirSync(path.join(root, kind)).filter((n) => n.endsWith('.db')).map((n) => n.slice(0, -3)).sort(); } catch { return []; } };
/* a data folder, another "disk", and a clock that a check moves itself */
function place({ empty } = {}) {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'planner-backups-')), disk = path.join(at, 'other disk'), home = path.join(at, 'data'); fs.mkdirSync(disk); fs.mkdirSync(home);
  const data = openData(path.join(home, 'planner.db')); if (!empty) data.replaceAll(split(plan()).rows);
  let pos = 9000; const o = { at, disk, home, data, far: path.join(disk, 'Backups'), near: path.join(home, 'Backups'), time: new Date(2027, 0, 13, 10), news: 0 };
  o.start = () => { o.places = shelf({ far: o.far, near: o.near }); o.b = backups({ data, places: o.places, version: '1', now: () => o.time, every: 0, changed: () => { o.news++; } }); return o.b; };
  o.to = (y, m, d, h, min = 0) => { o.time = new Date(y, m, d, h, min); o.b.check(); }; o.add = (id) => { data.save([{ kind: 'items', id, pos: pos++, data: JSON.stringify({ id, title: id, date: null, time: null, dur: null, done: false }) }]); o.b.touched(); };
  o.has = (id) => data.of('items').some((x) => x.id === id); o.end = () => { data.close(); fs.rmSync(at, { recursive: true, force: true }); }; o.start(); return o;
}
const quiet = (t) => t.mock.method(console, 'error', () => {});

test('one backup a day, refreshed after 4 hours if something changed', () => {
  const o = place(); o.b.check(); assert.deepEqual(days(o.far), ['2027-01-13']); assert.deepEqual(days(o.near), ['2027-01-13']); assert.deepEqual(days(o.far, 'Monthly'), ['2027-01']); const made = () => o.b.list().find((x) => x.kind === 'Daily').made, first = made();
  o.add('a'); o.to(2027, 0, 13, 13, 59); assert.equal(made(), first); o.to(2027, 0, 13, 14); assert.equal(made(), o.time.getTime()); assert.ok(o.places.take('Daily/2027-01-13').rows.some((r) => r.id === 'a')); assert.ok(!o.places.take('Monthly/2027-01').rows.some((r) => r.id === 'a'), 'the monthly copy is the first of the month');
  const second = made(); o.to(2027, 0, 13, 23); assert.equal(made(), second, 'nothing changed, so nothing is made'); o.to(2027, 0, 14, 5, 59); assert.equal(days(o.far).length, 1, 'the day ends at 6:00 AM'); o.to(2027, 0, 14, 6); assert.deepEqual(days(o.far), ['2027-01-13', '2027-01-14']);
  o.start(); o.to(2027, 0, 14, 7); assert.equal(o.b.list().filter((x) => x.kind === 'Daily').length, 2); o.end();
});
test('a backup of a planner that was still empty is replaced as soon as there is something', () => {
  const o = place({ empty: true }); o.b.check(); const has = (id) => o.places.take(id).rows.filter((r) => r.kind === 'items').length; assert.equal(has('Daily/2027-01-13'), 0); assert.equal(has('Monthly/2027-01'), 0); o.data.replaceAll(split(plan()).rows); o.b.touched(); o.to(2027, 0, 13, 10, 1); assert.equal(has('Daily/2027-01-13'), plan().items.length); assert.equal(has('Monthly/2027-01'), plan().items.length);
  o.add('a'); o.to(2027, 0, 13, 10, 2); assert.equal(has('Daily/2027-01-13'), plan().items.length, 'afterwards every 4 hours as before'); o.end();
});
test('the file somebody moved in from is kept word for word, for good, in both places', (t) => {
  quiet(t); const o = place(), kept = (root) => { try { return fs.readdirSync(path.join(root, 'Moved in')).sort(); } catch { return []; } }, text = '{"app":"ambitious-planner","data":{"items":[],"profile":{"name":"\u20b9 \u{1F9B7}"}}}\r\n ';
  assert.equal(o.b.keepFile(text, 'my: ../..\\backup?.json'), null); assert.deepEqual(kept(o.far), ['2027-01-13 10.00.00 my ....backup.json']); assert.deepEqual(kept(o.near), kept(o.far)); assert.equal(fs.readFileSync(path.join(o.far, 'Moved in', kept(o.far)[0]), 'utf8'), text); o.time = new Date(2027, 0, 13, 11); assert.equal(o.b.keepFile(text, 'again.json'), null); assert.equal(kept(o.far).length, 1, 'the same file once');
  /* the other disk is away: kept beside the data, and copied when it is back */ fs.renameSync(o.disk, o.disk + ' away'); assert.equal(o.b.keepFile(text + 'x', 'second.json'), null); assert.equal(kept(o.near).length, 2); fs.renameSync(o.disk + ' away', o.disk); assert.equal(kept(o.far).length, 1); o.to(2027, 0, 14, 10); assert.deepEqual(kept(o.far), kept(o.near)); for (let k = 0; k < 40; k++) o.to(2027, 1, 1 + k, 10); assert.equal(kept(o.far).length, 2); assert.equal(kept(o.near).length, 2, 'never removed');
  fs.rmSync(path.join(o.near, 'Moved in'), { recursive: true }); fs.writeFileSync(path.join(o.near, 'Moved in'), 'in the way'); fs.renameSync(o.disk, o.disk + ' away'); assert.equal(o.b.keepFile('third', 'third.json'), 'safety'); o.end();
});
test('30 days, 12 months and 3 beside the data are kept, however long the PC was off', () => {
  const o = place({ empty: true }); for (let k = 0; k < 45; k++) o.to(2027, 0, 1 + k, 10); assert.equal(days(o.far).length, 30); assert.equal(days(o.far).at(-1), '2027-02-14'); assert.equal(days(o.near).length, 3); o.to(2027, 5, 1, 10); assert.equal(days(o.far).length, 30); assert.ok(days(o.far).includes('2027-01-17'));
  for (let k = 0; k < 15; k++) o.to(2027, 6 + k, 3, 10); assert.equal(days(o.far, 'Monthly').length, 12); assert.equal(days(o.far, 'Monthly').at(-1), '2028-09'); assert.equal(fs.readdirSync(path.join(o.far, 'Daily')).length, 60, 'nothing else is left lying about'); o.end();
});
test('every one of the last 30 days opens and brings its planner back exactly', () => {
  const o = place(), was = []; for (let k = 0; k < 30; k++) { o.add('day' + k); o.to(2027, 0, 13 + k, 10); was.push(o.data.load()); } const list = o.b.list().filter((x) => x.kind === 'Daily').reverse(); assert.equal(list.length, 30);
  list.forEach((x, k) => { assert.equal(o.b.restore(x.id), null); assert.equal(o.data.load(), was[k]); assert.equal(JSON.stringify(join(JSON.parse(o.data.load())).state.items.at(-1).id), JSON.stringify('day' + k)); }); o.end();
});
test('going back saves what is there now first, and that can be brought back too', () => {
  const o = place(); o.b.check(); o.add('later'); o.time = new Date(2027, 0, 13, 11, 5, 9); assert.equal(o.b.restore('Daily/2027-01-13'), null); assert.ok(!o.has('later')); const safe = o.b.list().find((x) => x.kind === 'Before changes'); assert.equal(safe.id, 'Before changes/2027-01-13 11.05.09 before going back'); assert.equal(o.b.restore(safe.id), null); assert.ok(o.has('later'));
  for (let k = 0; k < 25; k++) { o.time = new Date(2027, 0, 14, 11, k); o.b.before('before loading a backup'); } assert.equal(days(o.far, 'Before changes').length, 20); assert.equal(days(o.near, 'Before changes').length, 3); o.end();
});
test('a restore that fails changes nothing', (t) => {
  quiet(t); const o = place(); o.b.check(); o.add('now'); const now = o.data.load(), id = 'Daily/2027-01-13', spoil = (root) => { const f = path.join(root, id + '.db'), b = fs.readFileSync(f); b[5000] ^= 1; fs.writeFileSync(f, b); };
  spoil(o.far); assert.equal(o.places.take(id).rows.length > 10, true, 'one bit changed on the other disk: the copy beside the data is used'); spoil(o.near); assert.equal(o.b.restore(id), 'damaged'); assert.equal(o.data.load(), now); for (const bad of ['Daily/2026-01-01', '../../data/planner', 'Daily/../../x']) assert.equal(o.b.restore(bad), 'gone');
  const real = o.data.replaceAll; o.data.replaceAll = (rows) => real([...rows, { kind: null, id: 'x', pos: 1, data: '{}' }]); o.time = new Date(2027, 0, 14, 10); o.b.check(); o.add('still here'); const then = o.data.load(); assert.equal(o.b.restore('Daily/2027-01-14'), 'disk'); assert.equal(o.data.load(), then, 'stopped halfway'); o.data.replaceAll = real;
  /* no safety copy, no restore */
  fs.rmSync(o.near, { recursive: true }); fs.writeFileSync(o.near, 'in the way'); fs.renameSync(o.far, o.far + '2'); fs.writeFileSync(o.far, 'in the way'); assert.equal(o.b.before('before erasing'), 'safety'); o.end();
});
test('without the other disk: copies stay beside the data, it is told, and it catches up by itself', (t) => {
  quiet(t); const o = place(); o.b.check(); fs.renameSync(o.disk, o.disk + ' away'); assert.equal(o.b.state().problem, null); o.add('b'); o.to(2027, 0, 14, 10); assert.deepEqual(days(o.near), ['2027-01-13', '2027-01-14']); assert.deepEqual([o.b.state().problem, o.b.state().late], ['missing', false]); assert.ok(o.news > 0);
  o.start(); o.to(2027, 0, 15, 9, 59); assert.equal(o.b.state().late, false); o.to(2027, 0, 15, 10, 5); assert.equal(o.b.state().late, true, 'more than 2 days, also when the PC was restarted in between'); assert.equal(o.b.list().length, 3);
  fs.renameSync(o.disk + ' away', o.disk); o.to(2027, 0, 15, 10, 6); assert.equal(o.b.state().problem, 'missing', 'tries again after 5 minutes'); o.to(2027, 0, 15, 10, 11); assert.deepEqual([o.b.state().problem, o.b.state().late], [null, false]); assert.deepEqual(days(o.far), ['2027-01-13', '2027-01-15']); o.end();
});
test('without room beside the data, the copy goes straight to the other disk', (t) => { quiet(t); const o = place(); fs.writeFileSync(o.near, 'in the way'); o.b.check(); assert.deepEqual(days(o.far), ['2027-01-13']); assert.equal(o.places.take('Daily/2027-01-13').rows.length, split(plan()).rows.length); o.end(); });
test('a copy whose counts differ does not count as a backup', (t) => { quiet(t); const o = place(), real = o.data.counts; o.data.counts = () => ({ ...real(), tasks: 1 }); o.b.check(); assert.deepEqual([days(o.far), days(o.near), o.b.state().problem], [[], [], 'failed']); o.data.counts = real; o.to(2027, 0, 13, 10, 5); assert.equal(o.b.state().problem, null); assert.equal(days(o.far).length, 1); o.end(); });
test('the last three installers are kept, and an older one can be started from there', async () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'planner-versions-')), far = path.join(at, 'Backups'), note = path.join(at, 'note.txt'), kept = () => fs.readdirSync(path.join(far, 'App versions')).sort(); let last;
  for (const v of [1, 2, 3, 4]) { const f = path.join(at, `Plänner ${v}.exe`); fs.writeFileSync(f, 'version ' + v); fs.writeFileSync(note, '\uFEFF' + f, 'utf16le'); last = await keepInstaller({ note, far }); if (v < 4) fs.utimesSync(last, new Date(2026, 0, v), new Date(2026, 0, v)); assert.ok(!fs.existsSync(note)); }
  assert.deepEqual(kept(), ['Plänner 2.exe', 'Plänner 3.exe', 'Plänner 4.exe']); fs.writeFileSync(note, '\uFEFF' + path.join(far, 'App versions', 'Plänner 2.exe'), 'utf16le'); await keepInstaller({ note, far }); assert.equal(kept().length, 3); assert.equal(fs.readFileSync(path.join(far, 'App versions', 'Plänner 2.exe'), 'utf8'), 'version 2'); assert.equal(await keepInstaller({ note, far }), null); fs.rmSync(at, { recursive: true, force: true });
});
