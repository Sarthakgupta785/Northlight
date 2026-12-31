/* Puts the phone planner together in one folder, ready to be served: its own files, the shared rules it uses, and the planner's look. node tools/phone-site.mjs [folder] */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { LOOKS } from '../shared/own.js';

const ROOT = path.resolve(import.meta.dirname, '..');
/* the page can be read by anybody who knows its address, so the owner's meals are not on it: the PC sends them inside the locked plan */
export const NO_MEALS = "/* The meals and the target come locked from the PC (shared/phone.js) */\nexport const AIM = {}, TARGET = null, NOTE = '', MEALS = [], FILL = [];\n";
export function build(to = path.join(ROOT, 'out/phone')) {
  const files = new Map(), read = (f) => fs.readFileSync(path.join(ROOT, f)), put = (name, data) => files.set(name, Buffer.from(data));
  for (const f of fs.readdirSync(path.join(ROOT, 'phone'), { recursive: true, withFileTypes: true })) if (f.isFile()) { const name = path.relative(path.join(ROOT, 'phone'), path.join(f.parentPath, f.name)).replaceAll('\\', '/'); put(name, read('phone/' + name)); }
  /* only the shared files that are really used, and what those use */
  const seen = new Set(); (function follow(names) { for (const n of names) { if (seen.has(n)) continue; seen.add(n); const text = n === 'meals.js' ? NO_MEALS : read('shared/' + n).toString(); put('shared/' + n, text); follow([...text.matchAll(/^(?:import|export)\b[^;]*?from '\.\/([\w-]+\.js)'/gm)].map((m) => m[1])); } })([...files].filter(([n]) => n.endsWith('.js')).flatMap(([, d]) => [...d.toString().matchAll(/from '\.{1,2}\/shared\/([\w-]+\.js)'/g)].map((m) => m[1])));
  put('look/styles.css', read('window/look/styles.css').toString().replaceAll('url(/look/media/aurora-wide.jpg)', 'url(media/aurora-tall.jpg)').replaceAll('/look/media/', 'media/')); put('look/sky.js', read('window/look/sky.js')); put('looks/looks.css', read('window/looks/looks.css').toString().replaceAll('-wide.jpg', '-tall.jpg')); for (const [id] of LOOKS) put(`looks/${id}-tall.jpg`, read(`window/looks/${id}-tall.jpg`)); for (const m of ['albert-sans.woff2', 'albert-sans-extended.woff2', 'aurora-tall.jpg']) put('look/media/' + m, read('window/look/media/' + m));
  const names = [...files.keys()].filter((n) => n !== 'sw.js').sort(), mark = 'phone-' + createHash('sha256').update(names.map((n) => n + createHash('sha256').update(files.get(n)).digest('hex')).join()).update(files.get('sw.js')).digest('hex').slice(0, 12);
  put('sw.js', files.get('sw.js').toString().replace("'__MARK__'", JSON.stringify(mark)).replace("['__FILES__']", JSON.stringify(['./', ...names.filter((n) => n !== 'index.html')])));
  fs.rmSync(to, { recursive: true, force: true }); let size = 0; for (const [n, d] of files) { const f = path.join(to, n); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, d); size += d.length; } return { to, mark, names: [...files.keys()], size };
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) { const b = build(process.argv[2] && path.resolve(process.argv[2])); console.log(`${b.names.length} files, ${Math.round(b.size / 1024)} KB, ${b.mark}`); }
