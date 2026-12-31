/* Force-stops a program while it saves, again and again, and looks whether anything saved was lost or half a change stayed.
   node checks/forced-stops.mjs [how many] [which folder's drive, for example D:/]   Only pretend data, in a folder of its own that is removed afterwards. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openData } from '../background/data.js';

const [, , times = '200', drive] = process.argv, at = fs.mkdtempSync(path.join(drive || os.tmpdir(), 'planner-stops-')), file = path.join(at, 'planner.db'), list = path.join(at, 'told.txt'); let lost = 0, half = 0, broken = 0, saved = 0, extra = 0; openData(file).close();
for (let k = 0; k < +times; k++) {
  const p = spawn(process.execPath, [path.join(import.meta.dirname, 'helpers/saver.mjs'), file, list], { stdio: ['ignore', 'pipe', 'inherit'] }); let text = '';
  await new Promise((go) => { p.stdout.on('data', (b) => { if (!text) setTimeout(() => p.kill('SIGKILL'), 3 + (k * 7) % 90); text += b; }); p.on('close', go); });
  /* the list of announced changes goes to a file, which survives the stop. A pipe would lose its last lines */
  const told = fs.readFileSync(list, 'utf8').split('\n').slice(0, -1).map(Number).at(-1) ?? 0; let d;
  try { d = openData(file); } catch (e) { broken++; console.log(e.message); break; }
  const p1 = d.of('profile')[0]?.n ?? 0, g = d.of('items')[0]?.n ?? 0, s = Math.max(0, ...d.of('w.sessions').map((x) => x.n)); d.close();
  if (p1 < told) lost++; if (p1 !== g || g !== s) half++; if (p1 > told) extra++; saved = p1;
}
fs.rmSync(at, { recursive: true, force: true });
console.log(`${times} forced stops during ${saved} saved changes: ${lost} lost, ${half} half finished, ${broken} files damaged. (${extra} times the last change was saved just before it could be announced)`); process.exit(lost || half || broken ? 1 : 0);
