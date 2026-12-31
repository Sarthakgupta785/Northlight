/* The data file: all or nothing, told when something is wrong, and never an empty planner by mistake. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openData, setAside, DataTrouble } from '../background/data.js';
import { split, join } from '../shared/records.js';
import shape from '../shared/shape.js';
import * as backup from '../shared/backup-text.js';
import { practicePlanner } from './practice.mjs';

const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'planner-data-')), gone = (f) => fs.rmSync(f, { recursive: true, force: true }), plan = () => shape.normalize(structuredClone(practicePlanner('2027-01-13')));
const why = (w) => (e) => e instanceof DataTrouble && e.why === w;
function filled(at) { const file = path.join(at, 'planner.db'), d = openData(file); d.replaceAll(split(plan()).rows); return [file, d]; }

test('a planner comes back exactly as it was saved', () => { const at = folder(), [file, d] = filled(at); assert.ok(d.isNew); d.close(); const again = openData(file); assert.ok(!again.isNew); assert.equal(JSON.stringify(shape.normalize(join(JSON.parse(again.load())).state)), JSON.stringify(plan())); again.close(); gone(at); });
test('saving waits for the disk, and a change is all or nothing', () => {
  const at = folder(), [file, d] = filled(at), before = d.load();
  assert.throws(() => d.save([{ kind: 'items', id: 'one', pos: 1, data: '{"id":"one"}' }, { kind: 'items', id: 'two', pos: null, data: '{}' }]), DataTrouble); assert.equal(d.load(), before, 'half of a failed change must not stay');
  d.save([{ kind: 'items', id: 'one', pos: 900, data: '{"id":"one"}' }]); d.save([{ kind: 'items', id: 'one' }]); assert.equal(d.load(), before); d.close();
  const raw = new DatabaseSync(file); assert.equal(raw.prepare('pragma journal_mode').get().journal_mode, 'wal'); raw.close(); gone(at);
});
test('two programs can never write to the file at once', () => { const at = folder(), [file, d] = filled(at); assert.throws(() => openData(file), why('disk')); d.close(); openData(file).close(); gone(at); });
test('a folder that is not there is reported, and none is made', () => { const at = folder(), file = path.join(at, 'not here', 'planner.db'); assert.throws(() => openData(file), why('missing')); assert.ok(!fs.existsSync(path.dirname(file))); gone(at); });
test('a file from a newer planner is refused and not touched', () => { const at = folder(), [file, d] = filled(at); d.close(); const raw = new DatabaseSync(file); raw.exec('pragma user_version = 99'); raw.close(); const was = fs.readFileSync(file); assert.throws(() => openData(file), why('newer')); assert.ok(fs.readFileSync(file).equals(was)); gone(at); });
test('damaged files are caught, kept, and moved aside whole', () => {
  const kinds = { 'its beginning overwritten': (f) => { const h = fs.openSync(f, 'r+'); fs.writeSync(h, Buffer.alloc(100, 7), 0, 100, 0); fs.closeSync(h); }, 'its middle overwritten': (f) => { const h = fs.openSync(f, 'r+'), size = fs.statSync(f).size; for (let p = 4096; p < size; p += 4096) fs.writeSync(h, Buffer.alloc(600, 7), 0, 600, p); fs.closeSync(h); }, 'cut in half': (f) => fs.truncateSync(f, Math.floor(fs.statSync(f).size / 8192) * 4096), 'another kind of file': (f) => fs.writeFileSync(f, 'this is not a planner at all, '.repeat(400)) };
  for (const [name, damage] of Object.entries(kinds)) { const at = folder(), [file, d] = filled(at); d.close(); damage(file); const was = fs.readFileSync(file); assert.throws(() => openData(file), why('damaged'), name); const to = setAside(file); assert.ok(!fs.existsSync(file)); assert.ok(fs.readFileSync(path.join(to, 'planner.db')).equals(was), name + ': kept as it was'); gone(at); }
});
test('a database of another program is not taken for a planner', () => { const at = folder(), file = path.join(at, 'planner.db'), raw = new DatabaseSync(file); raw.exec('create table x (a)'); raw.close(); assert.throws(() => openData(file), why('damaged')); gone(at); });
test('a full disk is reported and nothing is half saved', () => {
  const at = folder(), [file, d] = filled(at); d.close(); const raw = new DatabaseSync(file), pages = raw.prepare('pragma page_count').get().page_count; raw.close();
  const small = openData(file, { mostPages: pages + 2 }), before = small.load(), big = { kind: 'journal', id: '2027-01-14', pos: 99, data: JSON.stringify({ text: 'x'.repeat(200000), mood: null }) };
  assert.throws(() => small.save([{ kind: 'items', id: 'new', pos: 999, data: '{"id":"new"}' }, big]), why('full')); assert.equal(small.load(), before); small.save([{ kind: 'items', id: 'new', pos: 999, data: '{"id":"new"}' }]); small.close(); gone(at);
});
test('a backup of the original planner is read, and the text written is the same kind', () => {
  const p = plan(), text = backup.write(p), back = backup.read(text); assert.equal(JSON.stringify({ ...back, profile: { ...back.profile, setup: p.profile.setup } }), JSON.stringify(p)); assert.throws(() => backup.read('hello'), /could not be read/); assert.throws(() => backup.read('{"a":1}'), /not a planner backup/);
});
test('a backup from the original planner starts the week on Monday, one from this planner keeps the choice', () => {
  const p = plan(); for (const day of [0, 6]) { p.profile.weekStart = day; assert.equal(backup.read(JSON.stringify({ app: 'ambitious-planner', v: 1, saved: '', data: p })).profile.weekStart, 1); assert.equal(backup.read(backup.write(p)).profile.weekStart, day); }
});
