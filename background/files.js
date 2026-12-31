/* The planner's private address, planner://app/. It serves the planner's own files and nothing else:
   only the folders below, only to this app, with no web server and no internet. */
import fs from 'node:fs/promises';
import path from 'node:path';

export const HOME = 'planner://app/';
const ROOT = path.resolve(import.meta.dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

/* What a page may do. No outside code, pictures or connections. "data:" pictures are the bent glass edges, which are drawn on the spot. */
const RULES = "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/* The file behind an address, or null when the address is not one of ours. */
export function fileFor(address) {
  let url; try { url = new URL(address); } catch { return null; }
  if (url.protocol !== 'planner:' || url.host !== 'app') return null;
  let name; try { name = decodeURIComponent(url.pathname); } catch { return null; }
  if (name.includes('\0') || name.includes('\\') || !TYPES[path.extname(name)]) return null;
  const folder = path.join(ROOT, name.startsWith('/shared/') ? '' : 'window'), file = path.normalize(path.join(folder, name));
  const inside = path.join(ROOT, name.startsWith('/shared/') ? 'shared' : 'window') + path.sep;
  return file.startsWith(inside) ? file : null;
}

/* A web link the person's own browser may open, or null. Only ordinary web addresses: never files, programs or anything with a password in it. */
export function webAddress(address) {
  let url; try { url = new URL(address); } catch { return null; }
  return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url.href : null;
}

export async function answer(request) {
  const file = request.method === 'GET' ? fileFor(request.url) : null, headers = { 'content-security-policy': RULES, 'x-content-type-options': 'nosniff' };
  try { if (file) return new Response(await fs.readFile(file), { headers: { ...headers, 'content-type': TYPES[path.extname(file)] } }); } catch { /* not there */ }
  return new Response('Not found', { status: 404, headers });
}
