/* What happens when the planner starts and something is wrong, or it was stopped by force: node checks/opening.mjs
   Every message is answered from a list, so nothing appears on the screen. Practice data only. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import electron from 'electron';
import { openApp, AWAKE } from './open.mjs';
import { openData } from '../background/data.js';
import { split } from '../shared/records.js';
import shape from '../shared/shape.js';
import * as backup from '../shared/backup-text.js';
import { practicePlanner } from './practice.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), plan = (name) => { const s = shape.normalize(structuredClone(practicePlanner('2027-01-13'))); s.profile.name = name; return s; }, rubbish = 'not a planner '.repeat(900);
function place(what) { const at = fs.mkdtempSync(path.join(os.tmpdir(), 'planner-opening-')), file = path.join(at, 'planner.db'); if (what === 'damaged') fs.writeFileSync(file, rubbish); else { const d = openData(file); d.replaceAll(split(plan('Saved')).rows); d.close(); } return { at, file }; }
/* starts the planner and waits until it ends by itself */
async function start(at, answers, more = {}) {
  const env = { ...process.env, ...more, PLANNER_PRACTICE: at, PLANNER_ANSWERS: JSON.stringify(answers) }; delete env.ELECTRON_RUN_AS_NODE; const p = spawn(electron, [...AWAKE, ROOT], { env, stdio: ['ignore', 'pipe', 'ignore'] }); let out = ''; p.stdout.on('data', (b) => { out += b; });
  const late = setTimeout(() => p.kill(), 20000), code = await new Promise((r) => p.on('exit', r)); clearTimeout(late); return { code, asked: out.split('\n').filter((l) => l.startsWith('ASKED ')).map((l) => JSON.parse(l.slice(6))) };
}
/* starts it and looks at the planner that opens */
async function look(at, answers = [], more = {}) { const o = await openApp('.', { ...more, PLANNER_PRACTICE: at, PLANNER_ANSWERS: JSON.stringify(answers) }); await o.page.waitForFunction(() => window.WP?.app?.lightUp && (!document.getElementById('app').hidden || !document.getElementById('welcome').hidden)); return { o, now: await o.page.evaluate(() => ({ name: WP.store.get().profile.name, items: WP.store.get().items.length, first: document.getElementById('app').hidden })) }; }
const items = plan('x').items.length, done = [], ok = (s) => done.push(s), tests = {
  async damaged() {
    const a = place('damaged'), r = await start(a.at, [2]); assert.equal(r.asked.length, 1); assert.match(r.asked[0].message, /damaged/); assert.deepEqual(r.asked[0].buttons, ['Choose a backup', 'Start with an empty planner', 'Close']); assert.equal(fs.readFileSync(a.file, 'utf8'), rubbish); ok('a damaged file: told, closed, nothing touched, and no empty planner');
    const from = path.join(a.at, 'mine.json'); fs.writeFileSync(from, backup.write(plan('From the backup'))); fs.writeFileSync(path.join(a.at, 'wrong.json'), '{"hello":1}'); const { o, now } = await look(a.at, [0, path.join(a.at, 'wrong.json'), 0, 0, from, 0]); assert.deepEqual(now, { name: 'From the backup', items, first: false }); await o.close();
    const kept = fs.readdirSync(a.at).find((n) => n.startsWith('Damaged ')); assert.equal(fs.readFileSync(path.join(a.at, kept, 'planner.db'), 'utf8'), rubbish); ok('a wrong backup is refused, a good one brings the planner back, and the damaged file is kept'); fs.rmSync(a.at, { recursive: true, force: true });
  },
  async empty() { const a = place('damaged'), { o, now } = await look(a.at, [1, 1, 1, 0, 0]); assert.deepEqual(now, { name: '', items: 0, first: true });
    /* what was typed into the previews, before there was a data file, is taken over once */
    await o.page.evaluate((d) => { localStorage.setItem('ambitiousPlanner.v2', JSON.stringify(d)); window.planner.replaceAll([]); }, plan('From the preview')); await o.page.reload(); await o.page.waitForFunction(() => window.WP?.app?.lightUp && !document.getElementById('app').hidden); assert.equal(await o.app.evaluate(() => globalThis.planner.data.of('profile')[0].name), 'From the preview'); await o.close(); fs.rmSync(a.at, { recursive: true, force: true }); ok('an empty planner only starts after being asked twice'); },
  async newer() { const a = place(), raw = new DatabaseSync(a.file); raw.exec('pragma user_version = 99'); raw.close(); const r = await start(a.at, []); assert.equal(r.asked.length, 1); assert.match(r.asked[0].message, /newer version/); fs.rmSync(a.at, { recursive: true, force: true }); ok('data from a newer version is left alone'); },
  async stopped() {
    const a = place(); let { o, now } = await look(a.at); assert.deepEqual(now, { name: 'Saved', items, first: false }); await o.page.evaluate(() => { for (let i = 0; i < 20; i++) WP.app.change((s) => { s.items.push({ id: 'k' + i, title: 'Added ' + i, date: null, time: null, dur: null, done: false }); }); }); await o.kill();
    ({ o, now } = await look(a.at)); assert.equal(now.items, items + 20); ok('stopped by force straight after 20 changes: all 20 are there');
    /* a second start while it is open: the second ends by itself and the first stays */
    const r = await start(a.at, []); assert.equal(r.code, 0); assert.deepEqual(r.asked, []); assert.equal(await o.page.evaluate(() => WP.store.get().items.length), items + 20); await o.close(); fs.rmSync(a.at, { recursive: true, force: true }); ok('a second start leaves the first one open and alone');
  },
  /* the data is missing: never an empty planner by mistake */
  async gone() {
    const a = place(), D = path.join(a.at, 'data'), more = { PLANNER_DATA: D }; let { o, now } = await look(a.at, [], more); assert.ok(now.first, 'the very first start makes the folder'); assert.ok(fs.existsSync(path.join(D, 'planner.db'))); await o.close();
    fs.renameSync(D, D + ' away'); let r = await start(a.at, [2], more); assert.match(r.asked[0].message, /cannot find your data/); assert.deepEqual(r.asked[0].buttons, ['Try again', 'Use another folder', 'Close']); assert.ok(!fs.existsSync(D)); fs.renameSync(D + ' away', D);
    fs.rmSync(path.join(D, 'planner.db')); r = await start(a.at, [2], more); assert.match(r.asked[0].message, /data file is not there/); assert.equal(r.asked.length, 1); assert.ok(!fs.existsSync(path.join(D, 'planner.db'))); ok('a missing folder or file is told, and never replaced by an empty planner');
    const other = path.join(a.at, 'elsewhere'); fs.mkdirSync(other); fs.rmSync(D, { recursive: true }); const from = path.join(a.at, 'mine.json'); fs.writeFileSync(from, backup.write(plan('Moved'))); ({ o, now } = await look(a.at, [1, other, 0, from], more)); assert.equal(now.name, 'Moved'); await o.close(); ({ o, now } = await look(a.at, [], more)); assert.equal(now.name, 'Moved', 'the new folder is remembered'); await o.close(); fs.rmSync(a.at, { recursive: true, force: true }); ok('another folder can be chosen, and is remembered');
  },
  async backups() {
    const a = place(), far = path.join(a.at, 'other', 'Backups'), more = { PLANNER_FAR: far }; fs.mkdirSync(path.dirname(far)); let { o, now } = await look(a.at, [], more); await o.app.evaluate(() => globalThis.planner.copies.check()); await o.close();
    for (const f of ['planner.db-wal', 'planner.db-shm']) fs.rmSync(path.join(a.at, f), { force: true }); fs.writeFileSync(a.file, rubbish); const r = await start(a.at, [3], more); assert.match(r.asked[0].buttons[0], /^Use the backup from \w+, \w+ \d+ at \d+:\d\d [AP]M$/); assert.equal(r.asked[0].buttons.length, 4);
    ({ o, now } = await look(a.at, [0, 0], more)); assert.deepEqual(now, { name: 'Saved', items, first: false }); await o.close(); const name = fs.readdirSync(path.join(far, 'Daily')).find((n) => n.endsWith('.db')); fs.rmSync(path.join(a.at, 'planner.db')); for (const f of ['planner.db-wal', 'planner.db-shm']) fs.rmSync(path.join(a.at, f), { force: true });
    ({ o, now } = await look(a.at, [1, path.join(far, 'Daily', name)], more)); assert.equal(now.items, items); await o.close(); fs.rmSync(a.at, { recursive: true, force: true }); ok('a damaged file is caught at the start, and one press brings back the newest backup');
  },
};
const which = process.argv[2] ? [[process.argv[2]]] : [['damaged', 'newer', 'gone'], ['empty', 'stopped', 'backups']], results = await Promise.allSettled(which.map(async (list) => { for (const n of list) await tests[n](); }));
for (const d of done) console.log('ok  ' + d); for (const r of results) if (r.status === 'rejected') { console.log('FAILED: ' + String(r.reason.stack).slice(0, 900)); process.exitCode = 1; } process.exit();
