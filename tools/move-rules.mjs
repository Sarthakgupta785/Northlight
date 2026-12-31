/* Copies one rule part out of the original planner, letter for letter, and gives it a modern wrapper.
   Used once per part: node tools/move-rules.mjs dates */
import fs from 'node:fs';
import { scripts } from '../checks/original.mjs';

export const PARTS = {
  dates: { part: 0, was: 'dates', needs: {} },
  typing: { part: 1, was: 'mend', needs: {} },
  sentence: { part: 2, was: 'parse', needs: { D: 'dates', M: 'typing' } },
  commands: { part: 3, was: 'change', needs: { D: 'dates', M: 'typing', P: 'sentence' } },
  'calendar-files': { part: 4, was: 'ics', needs: { D: 'dates' } },
  workout: { part: 5, was: 'train', needs: { D: 'dates', M: 'typing' } },
};

/* The rules themselves: everything from "function (...) {" to its closing brace. */
export function insides(part) {
  const code = scripts[part], from = code.indexOf('this, function (') + 'this, '.length, to = code.lastIndexOf('});') + 1;
  return code.slice(from, to);
}

export function moved(name) {
  const { part, was, needs } = PARTS[name], about = scripts[part].match(/\/\*[\s\S]*?\*\//)[0], list = Object.keys(needs);
  const imports = list.map((k) => `import ${k} from './${needs[k]}.js';\n`).join('');
  return `${about}\n/* Moved unchanged from the original planner, where it was called WP.${was}. */\n${imports}\nexport default (${insides(part)})(${list.join(', ')});\n`;
}

const name = process.argv[2];
if (name && import.meta.filename === process.argv[1]) {
  if (!PARTS[name]) throw new Error('Unknown part: ' + name);
  const file = new URL(`../shared/${name}.js`, import.meta.url);
  if (fs.existsSync(file)) throw new Error('Already moved: ' + name);
  fs.writeFileSync(file, moved(name)); console.log('moved', name);
}
