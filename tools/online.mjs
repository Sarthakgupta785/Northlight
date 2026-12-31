/* What goes online, into your own free Cloudflare account.
   node tools/online.mjs make    puts the helper together as one file: out/online/helper.js. The passes are made once, and only this Windows account can read them (private/online.json, never in Git)
   node tools/online.mjs page    brings the phone planner's page there
   node tools/online.mjs check   plays a PC and a phone with practice notes there, and clears it again. Only while no phone is connected */
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { build } from './phone-site.mjs';
import { printOf } from '../shared/seal.js';

const ROOT = path.resolve(import.meta.dirname, '..'), KEPT = path.join(ROOT, 'private/online.json');
/* Windows locks and opens it, for this account only. It travels over the program's own line, so no other program sees it */
const windows = (text, how) => execFileSync('powershell.exe', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd()); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${how}($b,$null,'CurrentUser'))`], { input: Buffer.from(text, 'base64').toString('base64'), windowsHide: true }).toString().trim();
const hide = (pass) => windows(Buffer.from(pass).toString('base64'), 'Protect'), show = (x) => Buffer.from(windows(x, 'Unprotect'), 'base64').toString();
const read = () => (fs.existsSync(KEPT) ? JSON.parse(fs.readFileSync(KEPT, 'utf8')) : null);
/* { address, pc, maker }: where the helper is, the PC's pass, and the pass for changing the page */
export function online() { const x = read(); return x ? { address: x.address, pc: show(x.pc), maker: show(x.maker) } : null; }

/* one file of all the parts. Each stays in a room of its own, so that equal names do not meet */
export function oneFile({ pc, maker }) {
  const parts = [], known = new Set(); (function add(f) {
    if (known.has(f)) return; known.add(f); let t = fs.readFileSync(path.join(ROOT, f), 'utf8'); const gives = [...t.matchAll(/^export (?:const|(?:async )?function) (\w+)/gm)].map((m) => m[1]), room = (x) => x.replace(/\W/g, '_');
    t = t.replace(/^import \{ ([\w, ]+) \} from '(\.[^']+)';$/gm, (_, names, from) => { const g = path.posix.join(path.posix.dirname(f), from); add(g); return `const { ${names} } = ${room(g)};`; }).replace(/^export /gm, ''); if (/^import /m.test(t)) throw new Error('an import this tool does not know, in ' + f);
    parts.push(`/* ==== ${f} ==== */\nconst ${room(f)} = (() => {\n${t}\nreturn { ${gives.join(', ')} };\n})();`);
  })('helper/cloud.js');
  return `/* Made by tools/online.mjs. Change the files in helper and shared instead. What stands at the end are prints of the two passes, not the passes. */\n${parts.join('\n')}\nexport default helper_cloud_js.cloud({ pc: '${pc}', maker: '${maker}' });\n`;
}

const to = async (x, what, body, pass) => { const r = await fetch(x.address + 'api/' + what, { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + pass }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) }); const said = await r.json().catch(() => null); return { status: said ? r.status : 0, body: said || {} }; };   /* an answer that is not ours counts as none: right after a change, Cloudflare still runs the old one here and there */
/* the page: every file beside the old ones, and then all of them at once in their place */
export async function bringPage(x, site = build()) {
  const bring = async (n) => { for (let i = 1; ; i++) { const r = await to(x, 'page', { do: 'file', mark: site.mark, name: n, body: fs.readFileSync(path.join(site.to, n)).toString('base64url') }, x.maker); if (r.status === 200) return; if (r.status || i > 5) throw new Error(`${n} was not taken: ${r.status}`); await new Promise((f) => setTimeout(f, 1500)); } };
  const four = async (names, work) => { const left = [...names]; await Promise.all([1, 2, 3, 4].map(async () => { while (left.length) await work(left.shift()); })); }; await four(site.names, bring); let r; for (let i = 0; i < 6; i++) { r = await to(x, 'page', { do: 'show', mark: site.mark, names: site.names }, x.maker); if (r.status === 409) await four(r.body.missing, bring); else if (r.status) break; else await new Promise((f) => setTimeout(f, 1500)); } if (r.status !== 200) throw new Error('the page was not taken: ' + r.status + ' ' + JSON.stringify(r.body));
  await four(['', ...site.names], async (n) => { const g = await fetch(x.address + n, { cache: 'no-store', redirect: 'error' }); if (g.status !== 200 || !Buffer.from(await g.arrayBuffer()).equals(fs.readFileSync(path.join(site.to, n || 'index.html')))) throw new Error((n || 'the page') + ' is not the same there'); }); return site;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const [what, more] = process.argv.slice(2);
  if (what === 'make') {
    let x = read(); if (!x) { fs.mkdirSync(path.dirname(KEPT), { recursive: true }); x = { address: '', pc: hide(randomBytes(32).toString('base64url')), maker: hide(randomBytes(32).toString('base64url')) }; } if (more) { const u = new URL(more); if (u.protocol !== 'https:') throw new Error('not a safe address'); x.address = u.origin + '/'; } fs.writeFileSync(KEPT, JSON.stringify(x, null, 1));
    const o = online(), text = oneFile({ pc: await printOf(o.pc), maker: await printOf(o.maker) }), f = path.join(ROOT, 'out/online/helper.js'); if (text.includes(o.pc) || text.includes(o.maker)) throw new Error('a pass is in it'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); fs.writeFileSync(path.join(path.dirname(f), 'package.json'), '{ "type": "module" }\n'); console.log(`${path.relative(ROOT, f)}, ${Math.round(text.length / 1024)} KB. Address: ${x.address || 'not known yet'}`);
  } else if (what === 'page') { const s = await bringPage(online()); console.log(`${s.names.length} files are online and the same as here, ${s.mark}`); }
  else if (what === 'check') await (await import('../checks/online-real.mjs')).default(online());
  else console.log('make [address], page or check');
}
