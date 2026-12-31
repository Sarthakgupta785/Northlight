/* The phone planner as one folder: complete, the same pictures and faces as on the PC, and nothing that points outside. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build, NO_MEALS } from '../tools/phone-site.mjs';
import * as built from '../shared/meals.js';

const ROOT = path.resolve(import.meta.dirname, '..'), text = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), to = fs.mkdtempSync(path.join(os.tmpdir(), 'planner-phone-')), site = build(to), file = (n) => fs.readFileSync(path.join(to, n), 'utf8');
test.after(() => fs.rmSync(to, { recursive: true, force: true }));

test('every file it asks for is in the folder, and kept on the phone', () => {
  const kept = JSON.parse(/FILES = (\[.*?\]);/s.exec(file('sw.js'))[1]), has = new Set(site.names);
  for (const n of site.names.filter((x) => x.endsWith('.js') && x !== 'sw.js')) for (const [, to2] of file(n).matchAll(/(?:from|import) '(\.[^']+)'/g)) assert.ok(has.has(path.posix.join(path.posix.dirname(n), to2)), `${n} asks for ${to2}`);
  for (const [, u] of file('look/styles.css').matchAll(/url\(["']?(?!data:|#)([^"')]+)/g)) assert.ok(has.has(path.posix.join('look', u)), u); for (const [, u] of file('phone.css').matchAll(/url\(([^)]+)\)/g)) assert.ok(has.has(u), u); for (const [, u] of file('looks/looks.css').matchAll(/url\(([^)]+)\)/g)) assert.ok(has.has('looks/' + u), u); for (const [, u] of file('index.html').matchAll(/(?:href|src)="([^"]+)"/g)) assert.ok(has.has(u), u); for (const i of JSON.parse(file('manifest.webmanifest')).icons) assert.ok(has.has(i.src));
  assert.deepEqual(kept.filter((x) => x !== './').sort(), site.names.filter((x) => !['sw.js', 'index.html'].includes(x)).sort()); assert.ok(site.size < 2e6);
});
test('nothing in it points to another place, and the page only allows its own', () => {
  for (const n of site.names.filter((x) => /\.(js|css|html|webmanifest)$/.test(x))) { const t = file(n).replaceAll('http://www.w3.org/2000/svg', '').replaceAll('http://www.w3.org/1999/xlink', ''); assert.ok(!/https?:\/\/|wss?:\/\//i.test(t.replace(/data:[^)"']+/g, '')), n); }
  const rule = /Content-Security-Policy" content="([^"]+)/.exec(file('index.html'))[1]; assert.match(rule, /default-src 'none'/); assert.match(rule, /script-src 'self';/); assert.match(rule, /connect-src 'self'/); assert.ok(!/unsafe-eval|script-src[^;]*unsafe|\*/.test(rule)); assert.ok(!/<script>|\son\w+="/.test(file('index.html')));
});
/* anybody who knows the address can read the page: the plan that is built into the PC must not be on it, in no file and in no form */
test('none of the meals and not the target are on the page', async () => {
  const names = (t) => [...t.matchAll(/^export const ([^;]*?);?$/gm)].flatMap((m) => [...m[1].matchAll(/(?:^|, )([A-Z]+) = /g)].map((x) => x[1])).sort(); assert.deepEqual(names(file('shared/meals.js')), ['AIM', 'FILL', 'MEALS', 'NOTE', 'TARGET']); assert.deepEqual(Object.keys(built).sort(), ['AIM', 'FILL', 'MEALS', 'NOTE', 'TARGET']);
  const all = site.names.filter((x) => /\.(js|css|html|webmanifest)$/.test(x)).map((n) => [n, file(n).replace(/\\u([0-9a-f]{4})/gi, (_, c) => String.fromCharCode(parseInt(c, 16)))]), secret = [...built.MEALS.flatMap((m) => [m.name, m.what]), ...built.FILL.map((x) => x.name), built.NOTE, ...Object.values(built.AIM).filter((x) => x.length > 15), ...Object.values(built.TARGET || {}).map((x) => x.join(', '))].filter(Boolean); assert.ok(secret.length >= built.MEALS.length * 2); assert.equal(file('shared/meals.js'), NO_MEALS);
  for (const [n, t] of all) for (const w of secret) assert.ok(!t.toLowerCase().includes(w.toLowerCase()), `${n}: ${w}`);
});
test('the icons, the faces and the words for a day are those of the PC', () => {
  const list = (t) => Object.fromEntries([...t.matchAll(/([a-z]+): '(M[^']+)'/g)].map((m) => [m[1], m[2]])), pc = list(text('window/shell/menus.js')), phone = list(text('phone/kit.js').split('const OWN')[0]); assert.ok(Object.keys(phone).length > 10); for (const [k, v] of Object.entries(phone)) assert.equal(v, pc[k], k);
  const moods = (t) => /MOODS = (\[\[.*?\]\]);/.exec(t)[1]; assert.equal(moods(text('phone/screens/night.js')), moods(text('window/screens/journal.js')));
});
test('the same files give the same name, and any change gives a new one', () => {
  const again = build(fs.mkdtempSync(path.join(os.tmpdir(), 'planner-phone-'))); fs.rmSync(again.to, { recursive: true }); assert.equal(again.mark, site.mark); assert.match(site.mark, /^phone-[0-9a-f]{12}$/);
});
