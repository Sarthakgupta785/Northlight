/* Compares the moved look with the original, pixel by pixel: node checks/look.pictures.mjs [folder for the pictures that differ]
   Every screen of the original is copied once and then drawn in both windows in the same way: the glass edges, water and lit body
   are drawn again by each window's own code. Three runs share the work.
   Passes when every element has the same place, size and styles, and the pictures look the same. The engine varies a little on its own:
   the graphics chip may round a shade up or down, and an edge on half a pixel may be drawn one pixel to either side. So a picture only counts
   as different where the difference is at least 3 pixels thick. Thin lines and borders are covered by comparing the styles.
   With PLANNER_CONTROL=1 the original is compared with a second copy of itself, which shows how much the engine varies.
   With PLANNER_QUICK=1 only one window size is checked. */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { openApp, putIn } from './open.mjs';
import { practicePlanner } from './practice.mjs';
import { differ, VISIBLE, SPECKS } from './pictures.mjs';
import './original.mjs';

const SHARES = { a: [[1440, 900], [390, 844]], b: [[1920, 1080], [1024, 700]], motion: [] }, out = process.argv[2] || '', share = process.argv[3];
if (process.env.PLANNER_QUICK) { SHARES.a.length = 1; delete SHARES.b; }
if (!share) { const codes = await Promise.all(Object.keys(SHARES).map((s) => new Promise((r) => spawn(process.execPath, [import.meta.filename, out, s], { stdio: 'inherit' }).on('exit', r)))); process.exit(codes.some(Boolean) ? 1 : 0); }

const VIEWS = ['today', 'week', 'week:hours', 'week:month', 'goals', 'habits', 'workout', 'focus', 'journal', 'settings', 'welcome'];
const started = Date.now(), results = [], notes = [], why = new Set(), plan = practicePlanner(new Intl.DateTimeFormat('en-CA').format(new Date()), {}, {});
const [was, is] = await Promise.all([openApp('checks/original-window.mjs'), openApp(process.env.PLANNER_CONTROL ? 'checks/original-window.mjs' : '.')]), windows = [was, is];
/* the Windows app has ten menus, so on a very narrow window their names are smaller. That is on purpose, and left out here as in two-planners.mjs */
await is.page.context().addInitScript(() => { const s = new CSSStyleSheet(); s.replaceSync('.rail button span { font-size: inherit !important }'); document.adoptedStyleSheets = [s]; }); await is.page.reload();
const both = (fn, arg) => Promise.all(windows.map((o) => o.page.evaluate(fn, arg)));

async function compare(name, facts = {}, animations = 'disabled') {
  const [a, b] = await Promise.all(windows.map((o) => o.page.screenshot({ animations }))), d = await differ(is.app, a, b), r = { name, off: 0, ...d, ...facts }; results.push(r);
  if (out && (d.seen > SPECKS || r.off || r.restyled || r.bent)) for (const [kind, picture] of [['original', a], ['moved', b]]) fs.writeFileSync(`${out}/${name.replace(/\W+/g, '-')}-${kind}.png`, picture);
}

/* ---- in the original: a copy of what is on the screen now ---- */
function copyScreen() {
  document.activeElement?.blur(); getSelection().removeAllRanges();
  const live = ['app', 'welcome'].map((id) => document.getElementById(id)).find((x) => !x.hidden), all = [live, ...live.querySelectorAll('*')];
  for (const x of all) { if (x.nodeName === 'INPUT') { x.setAttribute('value', x.value); x.toggleAttribute('checked', x.checked); } if (x.nodeName === 'TEXTAREA') x.textContent = x.value; if (x.nodeName === 'OPTION') x.toggleAttribute('selected', x.selected); }
  const s = WP.store.get(), drunk = (s.water[WP.dates.fromDate(new Date())] || []).reduce((n, e) => n + e.ml, 0);
  return { html: live.outerHTML, scrolled: all.flatMap((x, i) => (x.scrollTop || x.scrollLeft ? [[i, x.scrollTop, x.scrollLeft]] : [])), body: [...document.body.attributes].map((a) => [a.name, a.value]), root: [document.documentElement.className, document.documentElement.getAttribute('style')], level: drunk / s.profile.target };
}
/* ---- in both windows: draw that copy, with the window's own code for everything that is alive ---- */
async function drawScreen(c) {
  for (let i = setInterval(() => {}, 1e6); i > 0; i--) clearInterval(i);   /* the planner behind this copy must not go on drawing */
  for (const id of ['app', 'welcome', 'look']) document.getElementById(id)?.remove();
  for (const a of [...document.body.attributes]) document.body.removeAttribute(a.name); for (const [k, v] of c.body) document.body.setAttribute(k, v);
  document.documentElement.className = c.root[0]; document.documentElement.style.cssText = c.root[1] || '';
  document.querySelector('.scene').insertAdjacentHTML('afterend', c.html); const live = document.getElementById('app') || document.getElementById('welcome');
  for (const x of [live, ...live.querySelectorAll('.lens')]) x.style.backdropFilter = '';
  for (const f of live.querySelectorAll('[data-fig]')) f.replaceChildren(); WP.app.lightUp(live);
  const water = [...live.querySelectorAll('canvas.water-canvas')]; for (const old of water) { const g = WP.water.create(); if (old.hasAttribute('style')) g.el.setAttribute('style', old.getAttribute('style')); old.replaceWith(g.el); g.set(c.level, 'still'); }
  await Promise.all([...live.querySelectorAll('svg image')].map((x) => { const i = new Image(); i.src = x.getAttribute('href'); return i.decode(); }));
  WP.glass.refresh(); WP.sky.at(3000); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await new Promise((r) => setTimeout(r, 300)); const all = [live, ...live.querySelectorAll('*')]; for (const [i, t, l] of c.scrolled) all[i].scrollTo(l, t);
  /* every style of every element, and of what is drawn before and after it. Addresses of pictures and numbered effects are named differently on purpose */
  const plain = (v) => v.replace(/url\("?(?:data:|planner:|file:)[^)]*\)/g, 'url()').replace(/#(?:lens\d+|b\d+-)/g, '#'), stylesOf = (x, part) => { const s = getComputedStyle(x, part), l = []; for (const k of s) l.push(k + ':' + plain(s.getPropertyValue(k))); return l.sort(); };
  const styles = all.map((x) => [null, '::before', '::after'].flatMap((part) => (part && ['none', 'normal'].includes(getComputedStyle(x, part).content) ? [] : stylesOf(x, part))));
  window.lastStyles = styles;
  const short = async (l) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(l.join(';'))))].slice(0, 8).join('.');
  /* the bent glass edges: their shape, blur and strength, which a blurred picture would hardly show */
  const lenses = [...document.querySelectorAll('#defs filter')].map((x) => x.outerHTML.replace(/ id="lens\d+"/, '')).sort();
  return { lenses, styles: await Promise.all(styles.map(short)), many: styles.reduce((n, l) => n + l.length, 0), places: all.map((x) => { const r = x.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }), glass: live.querySelectorAll('.lens').length, water: water.length, bodies: live.querySelectorAll('[data-fig]').length };
}
async function open(data) {
  await was.page.evaluate(putIn, data); await was.page.reload();
  await was.page.waitForFunction(() => document.getElementById('photo').classList.contains('on') && document.fonts.status === 'loaded'); await was.page.waitForTimeout(500);
}
const clearAll = () => both(() => { for (const id of ['app', 'welcome', 'look']) document.getElementById(id)?.remove(); for (const a of [...document.body.attributes]) document.body.removeAttribute(a.name); document.body.setAttribute('data-view', 'today'); document.body.setAttribute('data-part', 'evening'); });

try {
  await Promise.all(windows.map((o) => o.page.waitForFunction(() => window.WP?.app?.lightUp && (!document.getElementById('look') || document.querySelector('#look .lit')) && document.getElementById('photo').classList.contains('on') && getComputedStyle(document.getElementById('sky')).opacity === '1')));
  for (const [w, h] of SHARES[share]) {
    await Promise.all(windows.map((o) => o.page.setViewportSize({ width: w, height: h })));
    /* 1. every screen */
    const copies = []; await open(null); copies.push(['welcome', await was.page.evaluate(copyScreen)]); await open(plan);
    for (const view of VIEWS.filter((v) => v !== 'welcome')) { const [name, mode] = view.split(':'); await was.page.evaluate(([v, m]) => { WP.app.ui.weekMode = m || 'week'; WP.app.go(v, { quiet: true }); }, [name, mode]); await was.page.waitForTimeout(250); copies.push([view, await was.page.evaluate(copyScreen)]); }
    if (new Set(copies.map(([, c]) => c.html)).size !== VIEWS.length) throw new Error('some screens were copied twice, so this proves nothing');
    for (const [view, c] of copies) {
      const [a, b] = await both(drawScreen, c), off = a.places.length !== b.places.length ? -1 : a.places.filter((p, i) => p.some((v, k) => Math.abs(v - b.places[i][k]) > 0.02)).length;
      const restyled = a.styles.filter((x, i) => x !== b.styles[i]).length, bent = a.lenses.join() === b.lenses.join() ? 0 : 1;
      if (restyled) { const at = a.styles.findIndex((x, i) => x !== b.styles[i]), [p, q] = await both((i) => window.lastStyles[i], at); why.add(p.map((x, i) => (x !== q[i] ? `${x.slice(0, 120)} became ${String(q[i]).slice(0, 120)}` : '')).filter(Boolean).slice(0, 3).join(' | ')); }
      await compare(`${w}x${h} ${view}`, { off, restyled, bent, lenses: a.lenses.length, styles: a.many, elements: a.places.length, glass: b.glass, water: b.water, bodies: b.bodies });
    }
    /* 2. the scene alone, at several moments of the slow sky */
    await clearAll();
    for (const [part, t] of [['evening', 0], ['morning', 5200], ['afternoon', 21700], ['evening', 61300]]) { await both(([p, x]) => { document.body.setAttribute('data-part', p); WP.sky.at(x); }, [part, t]); await compare(`${w}x${h} sky ${part} ${t}`); }
  }

  if (share === 'motion') {
    await clearAll(); await Promise.all(windows.map((o) => o.page.setViewportSize({ width: 1280, height: 720 })));
    /* 3. water being poured and drained, one moment at a time, with the same clock and the same "random" sway */
    const film = await both(() => {
      const queue = [], film = [], real = [window.requestAnimationFrame, Math.random]; window.requestAnimationFrame = (f) => queue.push(f); Math.random = () => 0.3;
      const g = WP.water.create(); g.el.style.cssText = 'position:fixed;left:0;top:0;width:222px;height:300px'; document.body.append(g.el); let t = 1000;
      const play = (frames) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; for (const f of queue.splice(0)) f(t); if (i % 9 === 0) film.push(g.el.toDataURL()); } };
      g.set(0.2, 'still'); film.push(g.el.toDataURL()); g.set(0.75, 'pour'); play(180); g.celebrate(); play(90); g.set(0.1, 'drain'); play(150);
      g.el.remove(); [window.requestAnimationFrame, Math.random] = real; return film;
    });
    const same = film[0].filter((f, i) => f === film[1][i]).length, kinds = new Set(film[0].map((f) => crypto.createHash('sha1').update(f).digest('hex'))).size;
    if (kinds < 20) throw new Error('the water hardly moved, so this proves nothing');
    results.push({ name: 'moving water', off: 0, n: film[0].length - same, most: 0, seen: same === film[0].length ? 0 : 1e9 }); notes.push(`moving water: ${same} of ${film[0].length} moments identical`);
    /* 4. pieces of glass flying from the sentence box to their place, stopped at five moments */
    await both(() => { document.documentElement.style.fontSize = '15px'; document.documentElement.className = ''; const t = document.createElement('div'); t.id = 'spot'; t.textContent = 'Gym at 7'; t.style.cssText = 'position:fixed;left:700px;top:420px;width:260px;height:44px'; document.body.append(t); });
    for (const at of [60, 250, 500, 760, 880]) {
      const flying = await both((ms) => { document.querySelectorAll('.drop').forEach((x) => x.remove()); WP.sky.at(3000); const t = document.getElementById('spot'); WP.glass.fly({ left: 80, right: 900, top: 90, width: 820, height: 60 }, [{ text: 'Gym at 7', target: t }, { text: 'Call Mike', target: t, small: true }]); for (const a of document.getAnimations()) { a.pause(); a.currentTime = ms; } return document.querySelectorAll('.drop').length; }, at);
      if (flying.some((n) => n !== 2)) throw new Error('nothing was flying, so this proves nothing'); await compare(`flying glass at ${at} ms`, {}, 'allow');
    }
  }
} finally { await Promise.all(windows.map((o) => o.close())); }

const bad = results.filter((r) => r.seen > SPECKS || r.off || r.restyled || r.bent), good = results.filter((r) => !bad.includes(r)), sum = (k) => results.reduce((n, r) => n + (r[k] || 0), 0);
for (const r of bad) console.log(`DIFFERENT ${r.name}: ${r.seen} spots look different, by at most ${r.most} of 255; ${r.off} elements moved, ${r.restyled || 0} with other styles${r.bent ? ', the glass bends differently' : ''}`);
console.log(`[${share}] ${good.length} of ${results.length} look the same. Every pixel identical: ${good.filter((r) => !r.n).length}. At most ${VISIBLE} shades off: ${good.filter((r) => r.n && r.most <= VISIBLE).length}. With an edge one pixel to the side: ${good.filter((r) => r.edge).length}.${sum('elements') ? ` ${sum('elements')} elements with the same place, size and ${sum('styles').toLocaleString('en')} styles. Drawn by the moved code: ${sum('glass')} glass panels with ${sum('lenses')} identical glass effects, ${sum('water')} water glasses, ${sum('bodies')} bodies.` : ''} ${notes.join('. ')} (${Math.round((Date.now() - started) / 1000)} s)`);
for (const x of [...why].slice(0, 6)) console.log('  style:', x);
if (is.trouble.length) console.log('messages in the new window:', JSON.stringify([...new Set(is.trouble)])); process.exitCode = bad.length || is.trouble.length ? 1 : 0;
