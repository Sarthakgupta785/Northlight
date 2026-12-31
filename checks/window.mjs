/* Checks the planner's own window: what it may reach, where links go, and a first look around: node checks/window.mjs */
import assert from 'node:assert/strict';
import { openApp } from './open.mjs';
import { practicePlanner } from './practice.mjs';
import dates from '../shared/dates.js';
const now = new Date(), today = dates.at(now).today, plan = practicePlanner(today); plan.water[today] = [1, 2, 3, 4].map((k) => ({ id: 'glass' + k, ml: 250 }));
const o = await openApp('.', {}, plan), p = o.page; p.setDefaultTimeout(6000); const opened = () => o.app.evaluate(() => globalThis.linksOpened.splice(0)), windows = () => o.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), text = (s) => p.textContent(s), done = [];
const ready = () => p.waitForFunction(() => window.WP?.app && !document.getElementById('app').hidden, null, { timeout: 10000 }), ok = (name) => done.push(name);
try {
  await ready();
  /* 1. what the page may reach */
  const reach = await p.evaluate(async () => {
    const tryIt = async (f) => { try { await f(); return 'ALLOWED'; } catch { return 'refused'; } }, picture = (src) => new Promise((yes, no) => { const i = new Image(); i.onload = yes; i.onerror = no; i.src = src; });
    return { node: typeof require + typeof process, internet: await tryIt(() => fetch('https://example.com')), pcFile: await tryIt(() => fetch('file:///C:/Windows/win.ini')), outsidePicture: await tryIt(() => picture('https://example.com/a.png')), notifications: (await navigator.permissions.query({ name: 'notifications' })).state, door: Object.keys(window.planner).join(), outsideCode: await tryIt(() => new Promise((yes, no) => { const s = document.createElement('script'); s.src = 'https://example.com/a.js'; s.onload = yes; s.onerror = no; document.head.append(s); })) };
  });
  assert.deepEqual(reach, { node: 'undefinedundefined', internet: 'refused', pcFile: 'refused', outsidePicture: 'refused', notifications: 'denied', door: 'load,save,replaceAll,backups,backupList,before,keepFile,restore,locked,lockedFolder,lockedSet,lockedNow,lockedStop,lockedOpen,showFolder,copy,pagePdf,about,startWithWindows,updated,captureSize,captureClose,captureKeys,pin,look,pinOpen,pinCode,pinOff,pinSet,pinLock,pinUsed,pinShown,phone,phoneConnect,phoneOff,onNews,notify', outsideCode: 'refused' }); assert.deepEqual(await opened(), []); ok('internet, files, outside pictures and code, notifications: refused');
  /* 2. links in a note open in the person's browser, and nothing else does */
  await p.click('[aria-label^="Note. Open"], .marks');
  /* the planner puts the cursor in the title just after opening; text sent before that would land there */
  await p.waitForFunction(() => document.activeElement?.closest('#sheet') && document.activeElement.selectionEnd > 0); await p.fill('#sheet [aria-label="Note"]', 'see https://example.com/plan?a=1 or www.example.org.'); for (const n of [0, 1]) await p.click(`#sheet .linkout >> nth=${n}`); await p.waitForTimeout(200);
  assert.deepEqual(await opened(), ['https://example.com/plan?a=1', 'https://www.example.org/']); assert.equal(await windows(), 1);
  await p.evaluate(() => { for (const u of ['file:///C:/Windows/notepad.exe', 'ms-settings:privacy', 'javascript:1', 'data:text/html,hi']) window.open(u); }); await p.waitForTimeout(200); assert.deepEqual(await opened(), []); assert.equal(await windows(), 1); ok('web links go to the browser, everything else is refused');
  await p.keyboard.press('Escape'); await p.click('#sheet >> text=Don\u2019t save');
  /* 3. editing keys that Windows programs are expected to have. The clipboard is not touched: a paste is noticed and stopped */
  await p.click('#say'); await p.keyboard.type('gym at 8'); await p.keyboard.press('Control+z'); assert.notEqual(await p.inputValue('#say'), 'gym at 8'); await p.keyboard.press('Control+y'); assert.equal(await p.inputValue('#say'), 'gym at 8');
  await p.evaluate(() => { window.pastes = 0; document.addEventListener('paste', (e) => { e.preventDefault(); e.stopImmediatePropagation(); window.pastes++; }, true); }); await p.keyboard.press('Control+v'); assert.equal(await p.evaluate(() => window.pastes), 1); ok('Ctrl+Z, Ctrl+Y and Ctrl+V reach a box');
  /* 4. the planner as it is opened, with practice plans */
  await p.keyboard.press('Control+a'); await p.keyboard.type('buy stamps tomorrow 5pm'); assert.match(await text('#note'), /Tomorrow.*5:00 PM/); await p.keyboard.press('Enter'); assert.match(await text('#note'), /Added.*tomorrow, 5:00 PM/i);
  await p.click('.mic'); assert.match(await text('#toast'), /Windows key and H/); await p.waitForTimeout(100); assert.equal(await p.evaluate(() => document.activeElement.id), 'say'); assert.equal(await p.getAttribute('.mic', 'aria-pressed'), 'false'); ok('the microphone button points to Windows dictation, with the cursor ready');
  const amount = () => p.evaluate(() => WP.app.waterOn(WP.app.today())); assert.equal(await amount(), 1000); await p.click('.glass-tap'); assert.equal(await amount(), 1250); await p.click('[data-fk="wundo"]'); assert.equal(await amount(), 1000);
  const seen = new Set(); for (const name of ['week', 'goals', 'habits', 'workout', 'focus', 'journal', 'settings']) { await p.click(`#rail [data-view="${name}"]`); seen.add(await p.evaluate(() => document.getElementById('view').textContent)); assert.equal(await p.getAttribute('body', 'data-view'), name); } assert.equal(seen.size, 7);
  await p.reload(); await ready(); assert.ok(await p.evaluate(() => WP.store.get().items.some((x) => /stamps/i.test(x.title)))); ok('every menu opens, and what was added is still there after opening again');
  /* 5. saving, and what happens when it fails. The program behind the window is told to act as if the disk were full */
  await p.click('#rail [data-view="today"]'); const saved = () => o.app.evaluate(() => globalThis.planner.data.of('water').flat().reduce((n, x) => n + x.ml, 0)), before = await saved(); await p.click('.glass-tap'); assert.equal(await saved(), before + 250, 'a press is in the data file at once');
  await o.app.evaluate(() => { const d = globalThis.planner.data; globalThis.realSave = d.save; d.save = () => { throw Object.assign(new Error('pretend'), { why: 'full' }); }; }); await p.click('.glass-tap'); assert.match(await text('#notice'), /disk is full, so your latest changes are not saved/); assert.ok(await p.isVisible('#notice')); assert.equal(await saved(), before + 250);
  await o.app.evaluate(() => { globalThis.planner.data.save = globalThis.realSave; }); await p.waitForFunction(() => document.getElementById('notice').hidden, null, { timeout: 7000 }); assert.equal(await saved(), before + 500, 'saved by itself once there is room'); ok('a full disk is told at once, and nothing is lost when there is room again');
  /* typing that never pauses is saved within 5 seconds all the same. One letter every 80 ms, faster than the pause it normally waits for */
  for (const [view, box, kind, field] of [['journal', '[data-fk="j-text"]', 'journal', 'text'], ['settings', '[data-fk="s-name"]', 'profile', 'name']]) {
    await p.click(`#rail [data-view="${view}"]`); let at = 0, gap = 0;
    /* on a busy PC two letters can arrive too far apart, and then it is right to save sooner. Such a try says nothing, so it is done again, at most twice */
    for (let k = 0; k < 3; k++) { await p.click(box); await p.keyboard.press('Control+a'); await p.keyboard.type('new'); await p.waitForTimeout(700); await p.keyboard.press('Control+a'); const from = Date.now(); at = 0;
      /* typed inside the page, so a busy test program cannot leave pauses between the letters */
      await p.evaluate(() => { window.gap = 0; let last = performance.now(); window.typing = setInterval(() => { document.execCommand('insertText', false, 'q'); const n = performance.now(); window.gap = Math.max(window.gap, n - last); last = n; }, 80); }); while (Date.now() - from < 6000 && !at) { if (await o.app.evaluate((e, [k, f]) => globalThis.planner.data.of(k).some((x) => /^q{9,}$/.test(x[f])), [kind, field])) at = Date.now() - from; else await p.waitForTimeout(25); } await p.evaluate(() => clearInterval(window.typing)); gap = await p.evaluate(() => window.gap); if (gap < 450) break; }
    assert.ok(at > 4000 && at < 5700, `${view}: saved after ${at} ms of typing, longest gap ${Math.round(gap)} ms`);
  } ok('typing without a pause is saved within 5 seconds');
  /* 6. reminders come from the background part. In checks they are written down, never shown */
  const noted = () => o.app.evaluate(() => { globalThis.planner.due.check(); return globalThis.planner.noted.splice(0); }); /* the background part thinks it is noon, so this works at any hour of the day */ await o.app.evaluate(() => { const real = Date, noon = new real().setHours(12, 0, 30, 0); globalThis.Date = class extends real { constructor(...x) { if (x.length) super(...x); else super(noon); } static now() { return noon; } }; });
  await p.evaluate((day) => { WP.app.change((s) => { s.items.push({ id: 'now', title: 'Call home', date: day, time: 720, dur: null, done: false }); s.profile.reminders = false; }); }, dates.fromDate(now)); assert.deepEqual(await noted(), []);
  await p.click('#rail [data-view="settings"]'); await p.click('[data-fk="s-remind"]'); assert.equal(await p.getAttribute('[data-fk="s-remind"]', 'aria-checked'), 'true'); const [first, ...more] = await noted(); assert.equal(first[0], 'Call home'); assert.equal(first[1], '12:00 PM'); assert.deepEqual([more.filter((x) => x[0] === 'Call home'), await noted()], [[], []]);
  await p.evaluate(() => WP.app.notify('Focus time is up', '25 minutes saved')); assert.deepEqual(await noted(), [['Focus time is up', '25 minutes saved']]); ok('reminders come once, only when they are switched on, and the focus timer uses the same way');
  assert.equal(await o.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle()), await o.app.evaluate(({ app }) => app.name));
  const odd = o.trouble.filter((m) => !/example\.com|win\.ini|Content Security Policy|Not allowed to (load|launch)/i.test(m)); assert.deepEqual(odd, []);
  /* last, because the testing tool keeps waiting for a page change that was refused */
  await p.evaluate(() => { location.href = 'https://example.com/'; }); await new Promise((r) => setTimeout(r, 500)); assert.equal(await o.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getURL()), 'planner://app/index.html'); assert.deepEqual(await opened(), []); ok('the window cannot leave the planner');
} catch (e) { console.log('FAILED after: ' + (done.at(-1) || 'start') + '\n' + String(e.stack).slice(0, 700)); process.exitCode = 1; }
await o.close(); for (const d of done) console.log('ok  ' + d);
