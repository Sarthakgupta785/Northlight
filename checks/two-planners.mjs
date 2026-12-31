/* Runs the original and the moved planner side by side, gives both the same clicks and keys, and compares them after every one.
   The moved planner is a temporary copy, so a check can plant a mistake in it. The clock stands still and only moves when a check says so. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openApp, putIn } from './open.mjs';
import { differ, SPECKS } from './pictures.mjs';
import './original.mjs';
import { practicePlanner } from './practice.mjs';
import { WORDS } from '../tools/changes.mjs';
const LONGER = 'It is not locked, so anyone who has it can read it.';

const ROOT = path.resolve(import.meta.dirname, '..');
export const TODAY = '2027-01-13', NOW = new Date(2027, 0, 13, 10, 20).getTime();   /* a Wednesday morning */

/* PLANNER_MISTAKE = file, text and other text on three lines plants a mistake in the copy, to see whether a check notices it */
function makeCopy() {
  const to = fs.mkdtempSync(path.join(os.tmpdir(), 'planner-copy-'));
  for (const x of ['background', 'shared', 'window', 'package.json']) fs.cpSync(path.join(ROOT, x), path.join(to, x), { recursive: true });
  if (process.env.PLANNER_MISTAKE) { const [file, a, b] = process.env.PLANNER_MISTAKE.split('\n'), f = path.join(to, file), s = fs.readFileSync(f, 'utf8'); if (s.split(a).length !== 2) throw new Error(`mistake: "${a}" is there ${s.split(a).length - 1} times`); fs.writeFileSync(f, s.replace(a, () => b)); }
  return to;
}

/* ---- inside the page: everything a person could notice, one line for each element ---- */
async function whatIsThere() {
  for (const a of document.getAnimations()) { try { a.finish(); } catch { a.cancel(); } }
  const ids = new Map(), plain = (s) => String(s).replace(/data:(?:image|font)[^")'\s]*|(?:planner:\/\/app)?\/look\/media\/[^")'\s]*/g, 'PICTURE').replace(/lens\d+/g, 'lens').replace(/\bb\d+-/g, 'b-').replace(/my[t-v][a-z0-9]{8,11}/g, (x) => { if (!ids.has(x)) ids.set(x, 'ID' + ids.size); return ids.get(x); });
  const lines = [], walk = (x, depth) => {
    if (x.nodeType === 3) { if (x.data.trim()) lines.push(' '.repeat(depth) + '"' + plain(x.data) + '"'); return; }
    if (x.nodeType !== 1 || ['HEAD', 'SCRIPT', 'NOSCRIPT', 'STYLE', 'defs'].includes(x.nodeName) || x.classList.contains('scene') || x.hasAttribute('data-new')) return;
    const r = x.getBoundingClientRect(), more = []; for (const k of ['value', 'checked', 'selected', 'disabled', 'hidden', 'open']) if (typeof x[k] !== 'undefined' && x[k] !== false && x[k] !== '' && x.nodeName !== 'LI') more.push(k + '=' + x[k]);
    if (x.scrollTop || x.scrollLeft) more.push('scrolled ' + Math.round(x.scrollTop) + ',' + Math.round(x.scrollLeft)); if (x === document.activeElement) more.push('CURSOR ' + (typeof x.selectionStart === 'number' ? x.selectionStart + '-' + x.selectionEnd : ''));
    lines.push(plain(`${' '.repeat(depth)}<${x.nodeName} ${[...x.attributes].map((a) => a.name + '=' + a.value).sort().join(' ')}> ${more.join(' ')} @${[r.x, r.y, r.width, r.height].map((v) => v.toFixed(1)).join(',')}`));
    for (const k of x.childNodes) walk(k, depth + 1);
  };
  walk(document.documentElement, 0);
  /* what is really saved: the original's text in the browser, or the new data file read back from the disk. One line for each part */
  let kept = null; if (window.planner) { const list = JSON.parse(window.planner.load()); if (list.length) kept = (await import('/shared/records.js')).join(list).state; } else kept = JSON.parse(localStorage.getItem('ambitiousPlanner.v2'));
  const saved = []; kept = WP.store.normalize(kept || {}); const screen = JSON.stringify(kept) === JSON.stringify(WP.store.normalize(WP.store.get()));   /* before the first change the original has nothing saved, the new one a blank planner */
  /* what the original does not have is no difference as long as it is empty: savings, meals, own lists. When the planner was last open and how often something was put off are only noted */
  if (window.planner) { for (const k of ['savings', 'diet', 'days', 'body', 'money', 'pots', 'reviews']) if (kept[k] && !Object.keys(kept[k]).length) delete kept[k]; delete kept.own.seen; if (!Object.keys(kept.own).length) delete kept.own; for (const x of kept.items) delete x.moved; }
  for (const k of Object.keys(kept)) for (const [n, x] of Array.isArray(kept[k]) || ['focus', 'workout', 'water', 'journal'].includes(k) ? Object.entries(kept[k]) : [['', kept[k]]]) saved.push(`saved ${k} ${n} ${plain(JSON.stringify(x))}`);
  /* and what is on the screen must be what is saved */
  if (!screen) saved.push('THE SCREEN KNOWS SOMETHING THAT IS NOT SAVED');
  for (let i = 0; i < sessionStorage.length; i++) saved.push('typed ' + sessionStorage.key(i) + ' ' + plain(sessionStorage.getItem(sessionStorage.key(i))));
  return { lines, saved, told: window.toldTheGlass, title: document.title };
}
/* ---- inside the page: the middle of the thing to press ---- */
function middleOf({ sel, text, n = 0 }) {
  const seen = (x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== 'hidden'; };
  const all = [...document.querySelectorAll(sel)].filter(seen).filter((x) => text == null || x.textContent.trim() === text || x.getAttribute('aria-label') === text), x = n < 0 ? all.at(n) : all[n];
  if (!x) return { missing: `nothing to press: ${sel} ${text ?? ''} (found ${all.length})` };
  x.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const r = x.getBoundingClientRect(), at = [r.x + r.width / 2, r.y + r.height / 2], on = document.elementFromPoint(...at);
  return { at, covered: !on || !(x.contains(on) || on.contains(x)) };
}

/* the words that differ on purpose */
function asMeant(a, b) {
  if (!process.env.PLANNER_ITSELF) a.lines = a.lines.map((l) => WORDS.reduce((s, [x, y]) => s.replace(x, y), l));
  /* the one message at the bottom that is longer on purpose is also wider. Only its own two lines, only left and width; height and top still count */
  if (a.lines.some((l) => l.includes(LONGER)) && b.lines.some((l) => l.includes(LONGER))) for (const l of [a.lines, b.lines]) { const i = l.findIndex((x) => x.includes(' id=toast ')); for (const k of [i, i + 1]) if (i >= 0) l[k] = l[k].replace(/@[\d.-]+,([\d.-]+),[\d.-]+,([\d.-]+)/, '@*,$1,*,$2'); }
}
/* PLANNER_ITSELF=1 compares the original with the original: what differs then is the measuring, not the new planner */
export async function twoPlanners() {
  const copy = makeCopy(), pair = await Promise.all([openApp('checks/original-window.mjs'), openApp(process.env.PLANNER_ITSELF ? 'checks/original-window.mjs' : copy)]), [was, is] = pair, pages = pair.map((o) => o.page);
  const both = (f) => Promise.all(pages.map(f)), log = { steps: 0, read: [], lines: 0, pictures: 0, faults: [], still: [], crashes: [] }; let last = '', clock = NOW + 30e3;   /* the time both windows' stopped clocks show */
  for (const o of pair) o.page.on('dialog', (d) => d.dismiss());
  /* the same "random" numbers in both, or the water would sway differently */
  await both(async (p) => { await p.context().addInitScript(() => { let x = 20270113; Math.random = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
    /* and a list of what the water glass is told to do. How it then moves was compared in step 2 */
    let WP, water; window.toldTheGlass = [];
    Object.defineProperty(window, 'WP', { configurable: true, get: () => WP, set(v) { if (v === WP) return; WP = v; Object.defineProperty(WP, 'water', { configurable: true, enumerable: true, get: () => water, set(w) { const make = w.create; water = w; w.create = function () { const g = make.apply(this, arguments); for (const k of ['set', 'celebrate']) { const real = g[k]; g[k] = function (...x) { window.toldTheGlass.push([k, ...x.map((y) => (typeof y === 'number' ? y.toFixed(4) : y))].join(' ')); return real.apply(this, x); }; } return g; }; } }); } });
  }); await p.clock.install({ time: NOW }); });
  /* the original asks the browser for notifications. A pretend one says yes and writes them down, as the new planner's background part does in checks */
  await was.page.context().addInitScript(() => { window.notified ||= []; window.Notification = class { static permission = 'granted'; static requestPermission = async () => 'granted'; constructor(title, o) { window.notified.push([title, o.body]); } };
    /* the new planner's week starts on Monday by itself. The original asks the PC, which here says the same */
    Intl.Locale.prototype.getWeekInfo = () => ({ firstDay: 1, weekend: [6, 7], minimalDays: 1 }); });
  /* parts that only the Windows app has are left out here. settings.mjs checks them */
  await is.page.context().addInitScript(() => { const hide = () => { const s = new CSSStyleSheet(); s.replaceSync('[data-new] { display: none !important } .todayview .top h1 { max-width: none !important } .rail button span { font-size: inherit !important }'); document.adoptedStyleSheets = [s]; }; if (document.documentElement) hide(); else new MutationObserver((l, m) => { if (document.documentElement) { m.disconnect(); hide(); } }).observe(document, { childList: true }); });

  async function compare(name, o = {}) {
    const still = 'still' in o ? o.still : false;
    await both((p) => p.clock.runFor(60)); clock += 60; let [a, b] = await both((p) => p.evaluate(whatIsThere));
    /* gliding pages and letters being laid out follow real time, not the stopped clock: let them finish and read again. A real difference stays.
       Each time this helped is written down and shown, so it can never hide something quietly */
    const same = () => { asMeant(a, b); return ['lines', 'saved', 'told'].every((k) => a[k].length === b[k].length && a[k].every((l, i) => l === b[k][i])); };
    if (!same()) { await new Promise((r) => setTimeout(r, 500)); [a, b] = await both((p) => p.evaluate(whatIsThere)); if (same()) log.read.push(name); }
    log.steps++; log.lines += a.lines.length;
    const now = JSON.stringify(a); if (still !== undefined && (now === last) !== still) { const was = last ? JSON.parse(last) : a, i = a.lines.findIndex((l, k) => l !== was.lines[k]); log.still.push(name + (still ? ` (expected no change, but: ${String(was.lines[i]).trim().slice(0, 110)} became ${String(a.lines[i]).trim().slice(0, 110)})` : '')); } last = now;
    const off = []; for (const k of ['lines', 'saved', 'told']) for (let i = 0; i < Math.max(a[k].length, b[k].length) && off.length < 3; i++) if (a[k][i] !== b[k][i]) { const [p, q] = [String(a[k][i]).trim(), String(b[k][i]).trim()], at = Math.max(0, [...p].findIndex((c, j) => c !== q[j]) - 60); off.push(`${k} ${i}: original …${p.slice(at, at + 170)}… new …${q.slice(at, at + 170)}…`); }
    if (a.title !== b.title) off.push(`title: ${a.title} / ${b.title}`); if (off.length) { log.faults.push({ name, off }); if (process.env.PLANNER_MISTAKE) throw new Error('noticed'); }
    return a;
  }
  const sameTime = async () => { const times = await both((p) => p.evaluate(() => Date.now())); if (times.some((x) => x !== clock)) throw new Error('the two clocks differ, so nothing would be proved: ' + times.map((x) => x - clock)); };
  const api = {
    log, pages, was, is, both, compare, tick: (ms) => { clock += ms; },
    /* start again with the same practice planner; { empty: true } is a brand new one */
    async fresh({ empty = false, size = [1440, 900], change = null } = {}) {
      const plan = empty ? null : practicePlanner(TODAY, {}, {}); if (change) change(plan);
      clock += 5000; await both(async (p) => {
        await api.started(p); await p.setViewportSize({ width: size[0], height: size[1] }); await p.evaluate(() => { document.activeElement?.blur(); sessionStorage.clear(); }); await p.evaluate(putIn, plan);
        await api.reloadOne(p);
      });
      await sameTime(); return compare('start');
    },
    /* started completely: before that, the first start could still write its own practice plans over the ones put in here */
    async started(p) { await p.waitForFunction(() => window.WP?.app?.lightUp && document.fonts.status === 'loaded' && (!document.getElementById('app').hidden || !document.getElementById('welcome').hidden), null, { polling: 50 }); },
    async reloadOne(p) { await p.reload(); await api.started(p); await p.evaluate(() => document.fonts.ready.then(() => 1)); await p.clock.pauseAt(clock); },
    async reload(name) { clock += 5000; await both(api.reloadOne); await sameTime(); return compare(name); },
    async press(name, target, o = {}) {
      const t = typeof target === 'string' ? { sel: target } : target, found = await both((p) => p.evaluate(middleOf, t)), problem = found.find((f) => f.missing || f.covered); if (problem) { if (process.env.PLANNER_SEE) await pages[1].screenshot({ path: `${process.env.PLANNER_SEE}/stopped-${process.argv[2]}.png` }); throw new Error(`${name}: ${problem.missing || 'something else lies over it'}`); }
      await Promise.all(pages.map((p, i) => p.mouse.click(...found[i].at))); return compare(name, o);
    },
    async keys(name, list, o = {}) { await both(async (p) => { for (const k of [].concat(list)) await p.keyboard.press(k); }); return compare(name, o); },
    async type(name, text, o = {}) { await both((p) => p.keyboard.type(text)); return compare(name, o); },
    async wait(name, ms, o = {}) { await both((p) => (ms > 60e3 ? p.clock.fastForward(ms) : p.clock.runFor(ms))); clock += ms; return compare(name, o); },
    /* a picture of both windows at the same stopped moment, with the water at rest and the sky held still */
    async picture(name) {
      await both((p) => p.clock.runFor(4000)); clock += 4000; await both((p) => p.evaluate(() => WP.sky.at(3000)));
      /* words that differ on purpose were compared as text; for the picture the new planner shows the original's */
      const swap = (list) => pages[1].evaluate((l) => { const w = document.createTreeWalker(document.body, 4); while (w.nextNode()) for (const [from, to] of l) if (w.currentNode.data.includes(from)) w.currentNode.data = w.currentNode.data.replace(from, to); }, list);
      await swap(WORDS.map(([x, y]) => [y, x])); const [a, b] = await both((p) => p.screenshot({ animations: 'disabled' })); await swap(WORDS); const d = await differ(is.app, a, b); log.pictures++;
      if (d.seen > SPECKS) { log.faults.push({ name: 'picture of ' + name, off: [`${d.seen} spots look different, by at most ${d.most} of 255`] }); if (process.env.PLANNER_SEE) for (const [k, x] of [['original', a], ['new', b]]) fs.writeFileSync(`${process.env.PLANNER_SEE}/${name.replace(/\W+/g, '-')}-${k}.png`, x); if (process.env.PLANNER_MISTAKE) throw new Error('noticed'); }
    },
    async choose(name, sel, value, o = {}) { await both((p) => p.selectOption(sel, value)); return compare(name, o); },
    /* pick something up and put it down elsewhere. to: a target, or [right, down] from where it was picked up */
    async drag(name, from, to, o = {}) {
      const one = (t) => (typeof t === 'string' ? { sel: t } : t), a = await both((p) => p.evaluate(middleOf, one(from))); if (a.some((x) => x.missing)) throw new Error(`${name}: ${a[0].missing || a[1].missing}`);
      const b = Array.isArray(to) ? a.map((x) => ({ at: [x.at[0] + to[0], x.at[1] + to[1]] })) : await both((p) => p.evaluate(middleOf, one(to))); if (b.some((x) => x.missing)) throw new Error(`${name}: ${b[0].missing || b[1].missing}`);
      await Promise.all(pages.map(async (p, i) => { const [x, y] = a[i].at, [u, v] = b[i].at; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 8, y + 5); await p.mouse.move((x + u) / 2, (y + v) / 2); await p.mouse.move(u, v); }));
      await compare(name + ', in the air', o); if (o.esc) await both((p) => p.keyboard.press('Escape')); await both((p) => p.mouse.up()); await both((p) => p.clock.runFor(100)); clock += 100; return compare(name + ', put down', o);
    },
    async size(name, w, h) { await both((p) => p.setViewportSize({ width: w, height: h })); await both((p) => p.waitForFunction((x) => innerWidth === x, w, { polling: 30 })); return compare(name); },
    async close() { log.crashes.push(...new Set(is.trouble)); await Promise.all(pair.map((o) => o.close())); fs.rmSync(copy, { recursive: true, force: true, maxRetries: 5 }); },
  };
  return api;
}

export function report(name, log, started, broke) {
  if (broke) { log.faults.push({ name: 'the check stopped early', off: [String(broke.stack || broke).split('\n').slice(0, 4).join(' < ').slice(0, 900)] }); console.log(`[${name}] STOPPED EARLY, so nothing is proved`); }
  for (const f of log.faults.slice(0, 5)) { console.log(`DIFFERENT after "${f.name}"`); for (const l of f.off) console.log('   ' + l); }
  if (log.still.length) console.log('nothing changed after: ' + log.still.join('; ')); if (log.crashes.length) console.log('messages in the new planner:', JSON.stringify(log.crashes));
  for (const n of log.read) console.log(`the same after half a second more: "${n}"`);
  console.log(`[${name}] ${log.steps - log.faults.filter((f) => !f.name.startsWith('picture of')).length} of ${log.steps} moments identical,${log.read.length ? ` ${log.read.length} after half a second more,` : ''}${log.pictures ? ` ${log.pictures - log.faults.filter((f) => f.name.startsWith('picture of')).length} of ${log.pictures} pictures look the same,` : ''} ${log.lines.toLocaleString('en')} lines of screen compared (${Math.round((Date.now() - started) / 1000)} s)`);
}
