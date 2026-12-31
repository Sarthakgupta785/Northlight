/* Ten years of pretend data, 219,000 entries: how long opening takes, and one tick from the press until it is saved and drawn.
   node checks/ten-years.mjs */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openApp, putIn } from './open.mjs';
import D from '../shared/dates.js';
import { practicePlanner } from './practice.mjs';

const today = D.fromDate(new Date()), DAYS = 3650, plan = practicePlanner(today), id = (a, i) => a + i.toString(36); let entries = 0;
for (let k = 1; k <= DAYS; k++) {
  const day = D.addDays(today, -k);
  for (let i = 0; i < 20; i++) plan.items.push({ id: id('t', k * 20 + i), title: 'Something to do number ' + i, date: day, time: i % 3 ? null : 480 + i * 30, dur: null, done: true, doneAt: day });
  plan.water[day] = Array.from({ length: 10 }, (x, i) => ({ id: id('v', k * 10 + i), ml: 250 })); for (let i = 0; i < 5; i++) plan.focus.sessions.push({ id: id('f', k * 5 + i), date: day, minutes: 25, label: 'Study', at: 0 });
  plan.workout.sessions.push({ id: id('s', k), date: day, name: 'Push', plan: null, done: true, items: ['bench'], sets: Array.from({ length: 14 }, (x, i) => ({ id: id('z', k * 14 + i), ex: 'bench', w: 60, r: 8, at: 0 })) });
  plan.journal[day] = { text: 'A few lines about this day, as one would write them in the evening. '.repeat(3), mood: 1 + k % 5 }; entries += 20 + 10 + 5 + 14 + 1;
}
const habits = Array.from({ length: 10 }, (x, i) => ({ id: 'hb' + i, name: 'Habit ' + i, days: [], created: D.addDays(today, -DAYS), log: Object.fromEntries(Array.from({ length: DAYS }, (y, k) => [D.addDays(today, -k - 1), 1])) })); plan.habits = habits; entries += 10 * DAYS;
const o = await openApp('.', {}, null), page = o.page, ready = () => page.waitForFunction(() => window.WP?.app?.lightUp && !document.getElementById('app').hidden, null, { polling: 20 });
await page.waitForFunction(() => window.WP?.app?.lightUp && !document.getElementById('welcome').hidden);
const text = path.join(os.tmpdir(), 'planner-ten-years.json'); fs.writeFileSync(text, JSON.stringify(plan)); await page.evaluate(putIn, plan); fs.rmSync(text);
const opens = []; for (let k = 0; k < 3; k++) { await page.reload(); await ready(); opens.push(await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(() => r(Math.round(performance.now()))))))); }
const kept = await page.evaluate(() => [WP.store.get().items.length, window.planner.load().length]);
const time = (sel, n = 12) => page.evaluate(async ([s, count]) => { const out = []; for (let i = 0; i < count; i++) { const x = document.querySelector(s); if (!x) return 'nothing to press: ' + s; const a = performance.now(); x.click(); const b = performance.now(); await new Promise((r) => requestAnimationFrame(() => setTimeout(r))); out.push([b - a, performance.now() - a]); await new Promise((r) => setTimeout(r, 350)); } out.sort((p, q) => p[0] - q[0]); return `middle ${out[count >> 1][0].toFixed(0)} ms, slowest ${out.at(-1)[0].toFixed(0)} ms (until drawn ${Math.max(...out.map((q) => q[1])).toFixed(0)} ms)`; }, [sel, n]);
const go = async (k) => { await page.keyboard.press(String(k)); await page.waitForTimeout(900); };
console.log(`${entries.toLocaleString('en-US')} entries, ${kept[0].toLocaleString('en-US')} things in the plan, ${(kept[1] / 1048576).toFixed(0)} MB`); console.log('opening the page:', opens.join(', '), 'ms');
await page.evaluate(() => document.activeElement?.blur()); console.log('tick on Today:   ', await time('.view .item button[aria-pressed], .item .tick, .item [role=checkbox]')); console.log('a glass of water:', await time('.glass-tap')); console.log('saving alone:    ', await page.evaluate(() => { const out = [], id = WP.store.get().items[70000].id; for (let i = 0; i < 15; i++) { const a = performance.now(); WP.store.change((s) => { WP.app.findItem(id, s).title = 'changed ' + i; }, { silent: true }); out.push(performance.now() - a); } out.sort((a, b) => a - b); return `middle ${out[7].toFixed(1)} ms, slowest ${out[14].toFixed(1)} ms`; }));
console.log('Undo:            ', await page.evaluate(() => { const undo = WP.app.change((s) => { s.items.splice(5, 1); }), a = performance.now(); undo(); return `${(performance.now() - a).toFixed(0)} ms, with drawing`; }));
for (const [k, name] of [[2, 'Workout'], [3, 'Week'], [4, 'Goals'], [5, 'Habits'], [6, 'Focus'], [7, 'Journal'], [1, 'Today']]) console.log('showing', name.padEnd(9), await page.evaluate(async (n) => { const a = performance.now(); document.querySelectorAll('#rail [data-fk], #rail button')[n - 1]?.click(); const b = performance.now(); await new Promise((r) => setTimeout(r, 700)); return (b - a).toFixed(0) + ' ms'; }, k));
/* quick capture: until its box is there, after something changed in the planner, and until the planner has what was typed */
const come = o.app.waitForEvent('window'); await o.app.evaluate(() => globalThis.planner.quick.ready()); const box = await come; await box.waitForFunction(() => document.activeElement?.id === 'say'); await page.evaluate(() => WP.store.change((s) => { s.items[3].title = 'changed'; })); await page.waitForTimeout(300);
const shown = await o.app.evaluate(async () => { const q = globalThis.planner.quick, t = performance.now(); q.press(); while (!q.box.isVisible()) await new Promise((r) => setTimeout(r, 1)); return performance.now() - t; }); await box.fill('#say', 'call Sam tomorrow at 5'); const enter = await box.evaluate(() => { const a = performance.now(); document.getElementById('ask').requestSubmit(); return performance.now() - a; }), from = Date.now(); await page.waitForFunction(() => WP.store.get().items.at(-1).title === 'Call Sam', null, { polling: 10 });
console.log(`quick capture:    there after ${shown.toFixed(0)} ms, saved in ${enter.toFixed(0)} ms, in the planner ${Date.now() - from} ms later`);
if (o.trouble.length) console.log(o.trouble.slice(0, 5)); await o.close();
