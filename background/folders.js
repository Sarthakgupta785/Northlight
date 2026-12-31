/* The folders on this PC that belong to the planner: where they are, and who may open them. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const tool = (name) => path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', name);
const run = (name, args) => execFileSync(tool(name), args, { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000 }).toString();

/* Only this Windows account, administrators of the PC and Windows itself. Any account can open an ordinary new folder on another drive */
export function limit(dir) {
  try {
    const me = /S-1-5-[\d-]+/.exec(run('whoami.exe', ['/user', '/fo', 'csv', '/nh']))[0];
    run('icacls.exe', [dir, '/inheritance:r', '/grant:r', ...[me, 'S-1-5-32-544', 'S-1-5-18'].map((who) => `*${who}:(OI)(CI)F`)]); return true;
  } catch (e) { console.error('folder not limited: ' + e.message); return false; }
}
/* makes the folder if its drive is there. Answers false if there is no such drive */
export function make(dir) {
  if (fs.existsSync(dir)) return true; const above = path.dirname(dir); if (!fs.existsSync(above)) return false;
  fs.mkdirSync(dir); limit(dir); return true;
}
/* a file that is either the old one or the new one, never half of it */
export function putFile(file, text) {
  const part = file + '.part', f = fs.openSync(part, 'w'); try { fs.writeSync(f, text); fs.fsyncSync(f); } finally { fs.closeSync(f); } fs.renameSync(part, file);
}
