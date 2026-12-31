/* Keeps the last three installers beside the backups, so an older version can be put back. The installer notes where it was started from.
   Copying goes on beside everything else, so the window never waits for it. Stopped halfway, it is done again at the next start. */
import fs from 'node:fs';
import path from 'node:path';
import { make } from './folders.js';

export async function keepInstaller({ note, far, keep = 3 }) {
  let from; try { from = fs.readFileSync(note, 'utf16le').replace(/^\uFEFF/, '').trim(); } catch { return null; }
  if (!/\.exe$/i.test(from) || !fs.existsSync(from) || !make(far)) return null;
  const dir = path.join(far, 'App versions'), to = path.join(dir, path.basename(from)); fs.mkdirSync(dir, { recursive: true });
  /* started from there to go back to that version: it is kept already */
  if (path.resolve(from).toLowerCase() !== path.resolve(to).toLowerCase()) { await fs.promises.copyFile(from, to + '.part'); fs.renameSync(to + '.part', to); } fs.utimesSync(to, new Date(), new Date());
  const all = fs.readdirSync(dir).filter((n) => /\.exe$/i.test(n)).map((n) => [fs.statSync(path.join(dir, n)).mtimeMs, n]).sort((a, b) => b[0] - a[0]); for (const [, n] of all.slice(keep)) fs.rmSync(path.join(dir, n));
  fs.rmSync(note, { force: true }); return to;
}
