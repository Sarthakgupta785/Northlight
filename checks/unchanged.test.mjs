/* The moved parts must still be the original's own text, letter for letter, apart from the changes listed in tools/changes.mjs.
   When a part is changed freely later on, take it off this list and check the change itself. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PARTS, moved } from '../tools/move-rules.mjs';
import { LOOK, packedAgain } from '../tools/move-look.mjs';
import { SHELL, SHAPE } from '../tools/move-shell.mjs';
import { CHANGES, changed } from '../tools/changes.mjs';
import { SCREENS } from '../tools/move-screens.mjs';
import { html, scripts } from './original.mjs';

for (const name of Object.keys(PARTS)) test(`unchanged: ${name}`, () => {
  assert.ok(fs.readFileSync(new URL(`../shared/${name}.js`, import.meta.url), 'utf8') === changed(`shared/${name}.js`, moved(name)), `shared/${name}.js is no longer the same text as the original`);
});

for (const name of Object.keys(LOOK)) test(`unchanged: look/${name}`, () => {
  assert.ok(packedAgain(name) === changed(`look/${name}`, LOOK[name].text), `window/look/${name} or one of its pictures no longer matches the original`);
});

for (const name of Object.keys(SHELL)) test(`unchanged: shell/${name}`, () => {
  assert.ok(fs.readFileSync(new URL(`../window/shell/${name}`, import.meta.url), 'utf8') === changed(`shell/${name}`, SHELL[name]), `window/shell/${name} is no longer the same text as the original`);
});

for (const name of Object.keys(SCREENS)) if (fs.existsSync(new URL(`../window/screens/${name}`, import.meta.url))) test(`unchanged: screens/${name}`, () => {
  assert.ok(fs.readFileSync(new URL(`../window/screens/${name}`, import.meta.url), 'utf8') === changed(`screens/${name}`, SCREENS[name]), `window/screens/${name} is no longer the same text as the original`);
});

test('unchanged: what a planner holds, and how it is repaired', () => { assert.ok(fs.readFileSync(new URL('../shared/shape.js', import.meta.url), 'utf8') === changed('shared/shape.js', SHAPE)); });
test('every listed change belongs to a part that is compared', () => { for (const name of Object.keys(CHANGES)) assert.ok({ look: LOOK, shared: PARTS, shell: SHELL, screens: SCREENS }[name.split('/')[0]][name.split('/')[1].replace(name.startsWith('shared') ? '.js' : '', '')] || name === 'shared/shape.js', name); });

test('unchanged: nothing of the last screens was lost when they were split', () => {
  const line = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean), kept = new Set(['goals.js', 'habits.js', 'focus.js', 'journal.js', 'settings.js', 'first-run.js'].flatMap((n) => line(SCREENS[n])));
  assert.deepEqual(line(scripts[17]).filter((l) => !kept.has(l)), ['/* Goals, Habits, Focus, Journal, Settings and the first run. */']);
});

test('unchanged: the page itself', () => {
  const body = (s) => s.replace(/\r\n/g, '\n').match(/<body>([\s\S]*?)<(?:noscript|script type="module")/)[1];
  assert.match(body(html), /id="rail"[^]*id="sheet"/);
  assert.equal(body(fs.readFileSync(new URL('../window/index.html', import.meta.url), 'utf8')), body(html));
});
