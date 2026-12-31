/* Compares two screenshots the way an eye would: a shade or two of rounding and edges one pixel to the side do not count,
   anything at least 3 pixels thick does. See look.pictures.mjs for why. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
export const VISIBLE = 8;   /* shades out of 255; smaller differences cannot be seen */
export const SPECKS = 0;    /* blocks of 3 by 3 pixels that may differ in a whole picture */
export async function differ(app, a, b) {
  if (a.equals(b)) return { n: 0, most: 0, edge: 0, seen: 0 };
  /* the pictures go over as files: the test tool's own connection to Electron can crash on messages this large (seen once, 29 December 2026) */
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'planner-pictures-')), files = [a, b].map((x, i) => { const f = path.join(at, i + '.png'); fs.writeFileSync(f, x); return f; });
  try { return await app.evaluate(({ nativeImage }, [x, y, visible]) => {
    const pictures = [x, y].map((f) => nativeImage.createFromPath(f)), [p, q] = pictures.map((i) => i.toBitmap()); if (p.length !== q.length) return { n: -1, most: 255, edge: 0, seen: 1e9 };
    const w = pictures[0].getSize(1).width, apart = (r, i, t, j) => Math.max(Math.abs(r[i] - t[j]), Math.abs(r[i + 1] - t[j + 1]), Math.abs(r[i + 2] - t[j + 2]));
    const off = new Uint8Array(p.length / 4);
    let n = 0, most = 0, edge = 0, seen = 0;
    for (let i = 0; i < p.length; i += 4) { const d = apart(p, i, q, i); if (d) { n++; if (d > most) most = d; if (d > visible) { edge++; off[i / 4] = 1; } } }
    const row = (k) => off[k] && off[k + 1] && off[k + 2]; for (let k = 0; k + 2 * w + 2 < off.length; k++) if (k % w < w - 2 && row(k) && row(k + w) && row(k + 2 * w)) seen++;
    return { n, most, edge, seen };
  }, [...files, VISIBLE]); } finally { fs.rmSync(at, { recursive: true, force: true }); }
}
