/* Copies the screens out of the original planner, letter for letter. Used once for each: node tools/move-screens.mjs today.js */
import fs from 'node:fs';
import { scripts } from '../checks/original.mjs';

/* The original keeps its last screens together in one part. Here each gets its own file: the same opening lines, the two or three
   helpers it uses, and its own piece, cut at the original's own headings. */
const LAST = scripts[17], [START, ...PIECES] = LAST.split(/(?=^  \/\* =+ [\w ]+ =+ \*\/$)/m), END = '})();\n';
const OPENING = START.slice(START.indexOf('(function'), START.indexOf('  function fmtNum')), HELPERS = Object.fromEntries(START.slice(OPENING.length + START.indexOf('(function')).split(/(?=^  function )/m).map((f) => [/function (\w+)/.exec(f)[1], f.trimEnd() + '\n']));
function own(heading, about, ...helpers) {
  const piece = PIECES.find((p) => p.startsWith(`  /* ================= ${heading} `)); if (!piece) throw new Error('No piece called ' + heading);
  return `/* ${about} */\n${OPENING}${helpers.map((n) => HELPERS[n]).join('')}\n${piece.trimEnd().replace(/\n\}\)\(\);$/, '')}\n${END}`;
}
export const SCREENS = {
  'today.js': scripts[14],    /* greeting, sentence box, plan, workout, water, habits, focus and the next 14 days */
  'workout.js': scripts[15],  /* exercises and sets, the rest timer, the lit body, the week, bests and history */
  'week.js': scripts[16],     /* list, hours and month, the Later list, the week in numbers, dragging and search */
  'goals.js': own('Goals', 'Goals: steps, a number to reach, a habit that counts, and the year at a glance.', 'fmtNum', 'bar'),
  'habits.js': own('Habits', 'Habits: the last 16 weeks of each, and water over 30 days.', 'bar'),
  'focus.js': own('Focus', 'Focus: the timer, its three lengths and the time saved.', 'bar'),
  'journal.js': own('Journal', 'Journal: one entry a day, how it felt, and search.', 'bar'),
  'settings.js': own('Settings', 'Settings, backups and calendar files.', 'seg', 'bar'),
  'first-run.js': own('First run', 'The first opening: it asks for a name.'),
};
const FOLDER = new URL('../window/screens/', import.meta.url);

if (import.meta.filename === process.argv[1]) for (const name of process.argv.slice(2)) {
  const to = new URL(name, FOLDER); if (!SCREENS[name] || fs.existsSync(to)) throw new Error('Unknown or already moved: ' + name);
  fs.writeFileSync(to, SCREENS[name]); console.log('moved', name, SCREENS[name].length, 'characters');
}
