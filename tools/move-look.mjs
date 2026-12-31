/* Copies the look out of the original planner, letter for letter. The photos, fonts and pictures that were packed
   inside the text become real files. Only the sky's three small pictures stay packed: the sky's code reads them itself and
   counts on them being complete at once, which a file is not always. Used once: node tools/move-look.mjs */
import fs from 'node:fs';
import { html, scripts } from '../checks/original.mjs';

const css = html.match(/<style\b[^>]*>([\s\S]*?)<\/style>/)[1];
export const LOOK = {
  'styles.css': { text: css, media: ['albert-sans-extended.woff2', 'albert-sans.woff2', 'aurora-wide.jpg', 'aurora-tall.jpg'], stay: 'image/webp' },
  'scene.js': { text: scripts[7], media: [] },
  'sky.js': { text: scripts[8], media: [] },
  'water.js': { text: scripts[9], media: [] },
  'muscles.js': { text: scripts[11], media: [] },
  'body.js': { text: scripts[12], media: ['front', 'back', 'front-big', 'back-big'].flatMap((n) => [`body-${n}-dark.webp`, `body-${n}-lit.webp`]) },
};
const PACKED = /data:((?:font|image)\/[a-z0-9]+);base64,([A-Za-z0-9+/=]+)/g;
const FOLDER = new URL('../window/look/', import.meta.url);

/* What a moved file should contain, and the pictures that belong to it. */
export function moved(name) {
  const { text, media, stay } = LOOK[name], files = []; let n = 0;
  const out = text.replace(PACKED, (all, type, data) => { if (type === stay) return all; const file = media[n++]; files.push({ file, type, data }); return '/look/media/' + file; });
  if (n !== media.length) throw new Error(`${name}: expected ${media.length} pictures and fonts, found ${n}`);
  return { text: out, files };
}

/* The other way round: packs the files on disk back in, which must give the original's own text again. */
export function packedAgain(name) {
  const types = Object.fromEntries(moved(name).files.map((f) => [f.file, f.type]));
  return fs.readFileSync(new URL(name, FOLDER), 'utf8').replace(/\/look\/media\/([a-z-]+\.[a-z0-9]+)/g, (all, file) => `data:${types[file]};base64,${fs.readFileSync(new URL('media/' + file, FOLDER)).toString('base64')}`);
}

if (import.meta.filename === process.argv[1]) for (const name of Object.keys(LOOK)) {
  const to = new URL(name, FOLDER); if (fs.existsSync(to)) throw new Error('Already moved: ' + name);
  const { text, files } = moved(name); fs.writeFileSync(to, text);
  for (const f of files) fs.writeFileSync(new URL('media/' + f.file, FOLDER), Buffer.from(f.data, 'base64'));
  console.log('moved', name, text.length, 'characters,', files.length, 'pictures and fonts');
}
