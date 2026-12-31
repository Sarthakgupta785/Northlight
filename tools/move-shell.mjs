/* Copies the menus, shortcuts, pickers and editing out of the original planner, letter for letter.
   Used once: node tools/move-shell.mjs */
import fs from 'node:fs';
import { scripts } from '../checks/original.mjs';

export const SHELL = {
  'menus.js': scripts[10],    /* menus, shortcuts, the item and day windows, messages with Undo */
  'editing.js': scripts[13],  /* day and time pickers, click to edit, and the boxes that read what you type */
};
/* What a planner looks like, and how anything loaded is repaired: the original's own words, out of the part that used to save in the browser.
   The saving itself is new since step 11 (window/shell/saved.js and background/data.js). */
const OLD = scripts[6], CUT = OLD.slice(OLD.indexOf('  function uid()'), OLD.indexOf('  function emit(why)'));
export const SHAPE = `/* What a planner holds, a blank one, and the repair of anything that is loaded, so the screens can trust it. */
/* Moved unchanged from the original planner, where it was part of WP.store. */
import dates from './dates.js';
import parse from './sentence.js';
import train from './workout.js';

export default (function (D, WP) {
  'use strict';
  var VERSION = 1;

${CUT.trimEnd()}

  return { VERSION: VERSION, uid: uid, blank: blank, normalize: normalize };
})(dates, { parse: parse, train: train });
`;
const FOLDER = new URL('../window/shell/', import.meta.url);

if (import.meta.filename === process.argv[1]) for (const [name, text] of Object.entries(SHELL)) {
  const to = new URL(name, FOLDER); if (fs.existsSync(to)) throw new Error('Already moved: ' + name);
  fs.writeFileSync(to, text); console.log('moved', name, text.length, 'characters');
}
