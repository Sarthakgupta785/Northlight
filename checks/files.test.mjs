import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LOOKS, cleanOwn } from '../shared/own.js';
import { fileFor, answer, webAddress } from '../background/files.js';

test('private address: gives the planner its own files', async () => {
  for (const [a, type] of [['index.html', 'text/html'], ['planner.js', 'text/javascript'], ['look/styles.css', 'text/css'], ['shared/dates.js', 'text/javascript'], ['look/media/aurora-wide.jpg', 'image/jpeg']]) { const r = await answer(new Request('planner://app/' + a)); assert.equal(r.status, 200, a); assert.ok(r.headers.get('content-type').startsWith(type)); assert.match(r.headers.get('content-security-policy'), /connect-src 'none'/); }
});
test('private address: refuses everything else', async () => {
  for (const a of ['planner://app/', 'planner://app/nothing.js', 'planner://app/../package.json', 'planner://app/..%2fbackground/main.js', 'planner://app/shared/..%2f..%2fbackground/main.js', 'planner://app/shared/%2e%2e/background/main.js', 'planner://app/..%5cbackground%5cmain.js', 'planner://app/package.json', 'planner://app/background/main.js', 'planner://app/%00.js', 'planner://app/C:/Windows/win.js', 'planner://other/index.html', 'planner://app/%ff.js', 'https://example.com/index.html', 'file:///E:/x.js']) {
    const f = fileFor(a); if (f) assert.equal((await answer(new Request(a))).status, 404, a + ' gave ' + f); }
  assert.equal((await answer(new Request('planner://app/index.html', { method: 'POST' }))).status, 404);
});
test('links: only ordinary web addresses may open in the browser', () => {
  for (const a of ['https://example.com/a?b=c#d', 'http://example.com/']) assert.equal(webAddress(a), a);
  for (const a of ['file:///C:/Windows/win.ini', 'javascript:alert(1)', 'ms-settings:privacy', 'data:text/html,x', 'planner://app/index.html', 'mailto:a@example.com', 'https://user:pass@example.com/', 'about:blank', '', 'C:\\Windows\\notepad.exe', '\\\\server\\share']) assert.equal(webAddress(a), null, a);
});
test('pictures: every picture the look uses is loaded before drawing', () => {
  const list = fs.readFileSync(new URL('../window/pictures.js', import.meta.url), 'utf8').match(/const NAMES = (.*);/)[1], names = new Function('return ' + list)();
  assert.deepEqual([...names].sort(), fs.readdirSync(new URL('../window/look/media/', import.meta.url)).filter((n) => !n.endsWith('.woff2') && !n.startsWith('aurora-')).sort());
});
test('backgrounds: each one has its colour, its wide and tall picture and its small one, and nothing else is there', () => {
  const folder = new URL('../window/looks/', import.meta.url), css = fs.readFileSync(new URL('looks.css', folder), 'utf8'), ids = LOOKS.map(([id]) => id), files = fs.readdirSync(folder);
  assert.deepEqual(files.sort(), ['looks.css', 'aurora-small.jpg', ...ids.flatMap((id) => ['wide', 'tall', 'small'].map((s) => `${id}-${s}.jpg`))].sort()); assert.deepEqual([...css.matchAll(/url\((.*?)\)/g)].map((m) => m[1]).sort(), ids.flatMap((id) => [`${id}-wide.jpg`, `${id}-tall.jpg`]).sort());
  for (const id of ids) assert.match(css, new RegExp(`\\[data-look=${id}\\] \\{ --ac: #[0-9a-f]{6}; --rgb: \\d+, \\d+, \\d+; \\}`)); assert.deepEqual([cleanOwn({ look: 'sea' }).look, cleanOwn({ look: 'forest' }).look, cleanOwn({ look: ['sea'] }).look, cleanOwn({ look: 'sea);x' }).look], ['sea', undefined, undefined, undefined]);
});
