/* Opens the planner, or the original, in the same Electron window for the picture checks. Always with practice data. */
import { _electron } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import electron from 'electron';

/* test windows open behind the person's work; Windows would pause them there, and half-drawn pictures would be compared */
export const AWAKE = ['--mute-audio', '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'];
const ROOT = path.resolve(import.meta.dirname, '..');
/* inside the page: puts a practice planner where this planner keeps its data (null: nothing at all, as before the first opening) */
export async function putIn(plan) {
  localStorage.clear(); if (!window.planner) { if (plan) localStorage.setItem('ambitiousPlanner.v2', JSON.stringify(plan)); return; }
  const { split, separate } = await import('/shared/records.js'), shape = (await import('/shared/shape.js')).default, problem = window.planner.replaceAll(plan ? split(separate(shape.normalize(plan))).rows : []); if (problem) throw new Error('practice planner not saved: ' + problem);
}
/* PLANNER_APP=out/installer/win-unpacked/resources/app.asar runs a check on what is inside the finished installer. Always with practice data, never installed */
/* plan: a practice planner to open with; without one it is a first opening */
export async function openApp(main = '.', extra = {}, plan = null) {
  const practice = extra.PLANNER_PRACTICE || fs.mkdtempSync(path.join(os.tmpdir(), 'planner-check-')), env = { ...process.env, ...extra, PLANNER_PRACTICE: practice }; delete env.ELECTRON_RUN_AS_NODE;
  const app = await _electron.launch({ executablePath: electron, args: [...AWAKE, path.resolve(ROOT, main === '.' ? process.env.PLANNER_APP || '.' : main)], env, cwd: ROOT }), page = await app.firstWindow(), trouble = []; let closing = false;
  /* if the program ends by itself, say how: a check that stopped early must never look like one that passed */
  let said = ''; app.process().stderr?.on('data', (b) => { said = (said + b).slice(-1500); }); app.process().on('exit', (code, signal) => { if (!closing) console.error(`THE PROGRAM ENDED BY ITSELF (${main}), code ${code} ${signal ?? ''}\n${said.split('\n').filter((l) => l.trim() && !/DevTools|Debugger|inspector/.test(l)).slice(-12).join('\n')}`); }); page.on('crash', () => console.error('THE PAGE CRASHED (' + main + ')'));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) trouble.push(m.text()); }); page.on('pageerror', (e) => trouble.push('crash: ' + (e.stack || e.message).split('\n').slice(0, 3).join(' < ')));
  /* a check must never open the person's real browser: links are only written down */
  const caught = await app.evaluate(({ shell }) => { globalThis.linksOpened = []; const f = async (u) => { globalThis.linksOpened.push(u); }; shell.openExternal = f; return shell.openExternal === f; }); if (!caught) { await app.close(); throw new Error('could not hold back links, so nothing was checked'); }
  /* nor may it save files or show a file picker */
  await app.evaluate(({ session }) => { session.defaultSession.on('will-download', (e) => e.preventDefault()); }); page.on('filechooser', () => {});
  /* the person's own mouse may be resting where a test window opens; it must not light anything up */
  await app.evaluate(({ BrowserWindow }) => { for (const w of BrowserWindow.getAllWindows()) w.setIgnoreMouseEvents(true); });
  if (plan) { await page.waitForFunction(() => window.WP?.welcome && !document.getElementById('welcome').hidden); await page.evaluate(putIn, plan); await page.reload(); }
  return { app, page, trouble, /* the planner itself is stopped, not the small program the test tool starts it with */
    kill: async () => { closing = true; const pid = await app.evaluate(() => process.pid), gone = new Promise((r) => app.process().once('exit', r)); process.kill(pid, 'SIGKILL'); await gone; }, close: async () => { closing = true; await app.close(); if (!extra.PLANNER_PRACTICE) fs.rmSync(practice, { recursive: true, force: true, maxRetries: 5 }); } };
}
