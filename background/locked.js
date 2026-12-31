/* Locked copies: the whole planner in one file for a USB stick or another folder, that nobody can open without its password.
   The locking itself is what the app's engine brings, nothing home-made: scrypt turns the password into a key, AES-256-GCM locks and
   notices every change. The PC remembers the key, protected by the Windows account, never the password. */
import { createCipheriv, createDecipheriv, createHmac, randomBytes, scrypt } from 'node:crypto';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import D from '../shared/dates.js';
import { count, same } from '../shared/counts.js';

const APP = 'ambitious-planner-locked', LAYOUT = 1, HARD = { N: 131072, r: 8, p: 1 }, SHORTEST = 12, KEEP = 3;
const AGAIN = 5 * 60e3, DAY = 864e5, TOO_LONG = 30 * DAY, NAME = /^Locked copy \d{4}-\d\d-\d\d\.locked$/;
const pack = promisify(zlib.gzip), unpack = promisify(zlib.gunzip), stretch = promisify(scrypt), no = (why) => Object.assign(new Error(why), { why });

/* 0.3 seconds of work, so that guessing passwords is slow. The same letters count as the same, however a keyboard makes them */
export const keyFrom = (password, salt) => stretch(password.normalize('NFKC'), Buffer.from(salt, 'base64'), 32, { ...HARD, maxmem: 256 * 1024 * 1024 });
/* tells a wrong password from a damaged file */
const mark = (key) => createHmac('sha256', key).update('the right password').digest('base64').slice(0, 11);
/* everything that can be read without the password. It is not secret, but a change in it is noticed too */
const label = (f) => Buffer.from(JSON.stringify([f.app, f.layout, f.made, f.version, f.hard, f.salt, f.mark, f.iv]));
const bytes = (text, size) => { const b = Buffer.from(String(text), 'base64'); if (b.toString('base64') !== text || (size && b.length !== size)) throw no('damaged'); return b; };

export async function lock(words, { key, salt, made, version }) {
  const f = { app: APP, layout: LAYOUT, made, version, hard: HARD, salt, mark: mark(key), iv: randomBytes(12).toString('base64') }, c = createCipheriv('aes-256-gcm', key, Buffer.from(f.iv, 'base64')); c.setAAD(label(f));
  const data = Buffer.concat([c.update(await pack(words)), c.final()]); return JSON.stringify({ ...f, tag: c.getAuthTag().toString('base64'), data: data.toString('base64') });
}
/* what a file says about itself, or null when it is not a locked copy */
export function labelOf(text) { let f; try { f = JSON.parse(text); } catch { return null; } return f && f.app === APP && Number.isFinite(f.made) ? f : null; }
/* with: { password } or { key } */
export async function unlock(text, { password, key }) {
  const f = labelOf(text); if (!f) throw no('damaged'); if (f.layout !== LAYOUT || JSON.stringify(f.hard) !== JSON.stringify(HARD)) throw no(f.layout > LAYOUT ? 'newer' : 'damaged');
  bytes(f.salt, 16); key ||= await keyFrom(password, f.salt); if (mark(key) !== f.mark) throw no('password');
  /* exactly what lock() writes and nothing else, so no change can hide in a part that is not looked at */
  const { app, layout, made, version, hard, salt, iv, tag, data } = f; if (JSON.stringify({ app, layout, made, version, hard, salt, mark: f.mark, iv, tag, data }) !== text.trim()) throw no('damaged');
  try { const d = createDecipheriv('aes-256-gcm', key, bytes(f.iv, 12), { authTagLength: 16 }); d.setAAD(label(f)); d.setAuthTag(bytes(f.tag, 16)); return { made: f.made, words: String(await unpack(Buffer.concat([d.update(bytes(f.data)), d.final()]))) }; } catch { throw no('damaged'); }
}
const rowsOf = (words) => JSON.parse(words).map(([kind, id, pos, value]) => ({ kind, id, pos, data: JSON.stringify(value) }));
const countsOf = (words) => count(JSON.parse(words).map(([kind, , , value]) => [kind, 1, value]));

/* keeper: hides the key so that only this Windows account can read it ({ hide, show }). newest(): when the last ordinary backup was made; a locked copy follows it */
export function lockedCopies({ data, keeper, newest, version = '', now = () => Date.now(), every = 60000, changed = () => {}, drives = 'CDEFGHIJKLMNOPQRSTUVWXYZ' }) {
  let set = data.note('locked'), key = null, problem = null, tried = 0, busy = null, making = false, told = '', opened = null;
  if (set) try { key = Buffer.from(keeper.show(set.key), 'base64'); if (key.length !== 32) throw new Error('not a key'); } catch (e) { key = null; problem = 'key'; console.error('locked copy: ' + e.message); }
  const remember = (x) => { set = x; data.note('locked', x); }, disk = (dir) => path.parse(dir).root.slice(0, 1).toUpperCase();
  const names = async (dir) => (await fs.readdir(dir)).filter((n) => NAME.test(n)).sort().reverse();

  /* the folder, also when Windows gave the USB stick another letter: then it is known by the copies in it */
  async function find() {
    if (existsSync(set.folder)) return set.folder; const rest = set.folder.slice(path.parse(set.folder).root.length);
    for (const letter of drives) { const dir = letter + ':\\' + rest; if (letter === disk(set.folder) || !existsSync(dir)) continue; try { const [n] = await names(dir); if (n && labelOf(await fs.readFile(path.join(dir, n), 'utf8'))?.salt === set.salt) { remember({ ...set, folder: dir }); return dir; } } catch { /* not ours */ } }
    throw no('missing');
  }
  /* writes one, reads it back from the disk and opens it again. Only then it counts, and older ones may go */
  async function put(dir, k, salt) {
    const made = now(), words = data.load(), counts = data.counts(), text = await lock(words, { key: k, salt, made, version }), file = path.join(dir, `Locked copy ${D.at(new Date(made)).today}.locked`), part = file + '.part';
    try {
      const f = await fs.open(part, 'w'); try { await f.writeFile(text); await f.sync(); } finally { await f.close(); }
      const back = await unlock(await fs.readFile(part, 'utf8'), { key: k }); if (back.words !== words || !same(countsOf(back.words), counts)) throw no('failed'); await fs.rename(part, file);
    } finally { await fs.rm(part, { force: true }).catch(() => {}); }
    for (const n of (await names(dir)).slice(KEEP)) await fs.rm(path.join(dir, n), { force: true }); return made;
  }
  const why = (e) => (['missing', 'failed'].includes(e.why) ? e.why : e.code === 'ENOSPC' ? 'full' : 'failed');
  /* one at a time */
  function alone(work) { const next = (busy || Promise.resolve()).then(work, work); busy = next.catch(() => {}); return next; }
  const make = () => alone(async () => {
    if (!set || !key) return problem; tried = now();
    try { const last = await put(await find(), key, set.salt); remember({ ...set, last }); problem = null; } catch (e) { problem = why(e); console.error('locked copy: ' + e.message); } news(); return problem;
  });
  async function check() { if (set && key && !making && newest() > set.last && (!problem || now() - tried >= AGAIN || now() < tried)) { making = true; try { await make(); } finally { making = false; } } else news(); }

  const state = () => ({ set: !!set, folder: set?.folder ?? null, disk: set ? disk(set.folder) : '', last: set?.last ?? 0, problem, late: set && now() - set.last >= TOO_LONG ? Math.floor((now() - set.last) / DAY) : 0 });
  function news() { const s = JSON.stringify(state()); if (s !== told) { told = s; changed(); } }
  const clock = every ? setInterval(check, every) : 0;
  return {
    state, check, make,
    /* folder: where. password: a new one, or empty to go on with the one there is. The first copy is made at once; if that fails, nothing is kept */
    use: (folder, password) => alone(async () => {
      if (password ? [...password].length < SHORTEST : !key) return 'short'; if (!folder || !existsSync(folder)) return 'missing';
      try { const salt = password ? randomBytes(16).toString('base64') : set.salt, k = password ? await keyFrom(password, salt) : key, hidden = keeper.hide(k.toString('base64')), last = await put(folder, k, salt); remember({ folder, salt, key: hidden, last }); key = k; problem = null; news(); return null; } catch (e) { console.error('locked copy: ' + e.message); return why(e); }
    }),
    /* no more copies. The ones that were made stay where they are */
    forget() { remember(null); key = null; problem = null; news(); },
    /* a file somebody chose, and its password: how much is in it. Nothing is changed yet */
    async open(text, password) { opened = null; try { const { made, words } = await unlock(text, { password }); opened = { rows: rowsOf(words), made, counts: countsOf(words) }; return { made, counts: opened.counts }; } catch (e) { return { problem: e.why || 'damaged' }; } },
    /* everything in the one that was opened, once */
    take() { const o = opened; opened = null; return o; },
    stop() { clearInterval(clock); },
  };
}
