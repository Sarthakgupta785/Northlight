/* The part that runs behind the window. It opens the planner and keeps it closed off from everything else. */
import { app, BrowserWindow, clipboard, ipcMain, Menu, Notification, powerMonitor, protocol, safeStorage, session, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { HOME, answer, webAddress } from './files.js';
import { openOrTell, ask, askFolder } from './opening.js';
import { reminders } from './reminders.js';
import { backups } from './backups.js';
import { lockedCopies } from './locked.js';
import { keepInstaller } from './versions.js';
import { startup, corner, ICON, QUIETLY, CLOSE } from './staying.js';
import { capture } from './capture.js';
import { onePage } from './paper.js';
import { pinLock } from './pin.js';
import { phoneLink } from './link.js';
import { isEmpty } from '../shared/counts.js';

const CHECKING = !!process.env.PLANNER_PRACTICE, OWN = JSON.parse(fs.readFileSync(path.join(app.getAppPath(), 'package.json'), 'utf8')).planner, practice = process.env.PLANNER_PRACTICE || path.resolve(import.meta.dirname, '../practice-data/app');
/* Where things are kept is written once, in package.json; ~ is the folder of this Windows account. Until the planner is installed, everything goes into the practice folder, never near real data. */
const at = (p) => path.resolve(p.replace(/^~(?=[\\/])/, () => app.getPath('home'))), REAL = app.isPackaged && !CHECKING, DATA = REAL ? at(OWN.data) : process.env.PLANNER_DATA || practice, FAR = REAL ? at(OWN.backups) : process.env.PLANNER_FAR || (CHECKING ? path.join(practice, 'no other disk/Backups') : path.join(practice, '../backups'));
app.setPath('userData', REAL ? path.join(process.env.LOCALAPPDATA, OWN.id) : practice);
/* Installed, it keeps running when its window is closed, so reminders and backups go on. The preview just ends. */
const STAYS = REAL || process.env.PLANNER_STAYS === 'yes', said = (args, word) => args.includes(word);
/* The planner's name is written once, as productName in package.json. */
app.setAppUserModelId(OWN.id);
protocol.registerSchemesAsPrivileged([{ scheme: 'planner', privileges: { standard: true, secure: true } }]);

const FIRST_PAGE = HOME + 'index.html', login = startup({ real: REAL, name: OWN.id });
let win = null, data = null, due = null, copies = null, locked = null, quick = null, pin = null, link = null, icon = null, folder = null, updated = null, ending = false;

/* Checks, and trial versions of the installer, write notifications down instead of showing them over the person's work, and never take the focus. */
const HUSH = CHECKING || OWN.trial === true, noted = []; if (CHECKING) globalThis.planner = { noted, login, bring, get data() { return data; }, get due() { return due; }, get copies() { return copies; }, get locked() { return locked; }, get pin() { return pin; }, get link() { return link; }, later: 0, get quick() { return quick; }, get open() { return !!win; } };
/* own: nothing of the planner is in it. While everything is locked, a reminder only says that there is one */
const shown = new Set();
function show(title, body, own = title === 'Focus time is up') {
  if (!own && pin?.all()) { title = 'A reminder'; body = 'Unlock the planner to read it.'; }
  const n = HUSH ? { close() { noted.push(['taken back', title]); } } : new Notification({ title, body }); if (!own) { shown.add(n); if (shown.size > 60) shown.delete(shown.values().next().value); }
  if (HUSH) { noted.push([title, body]); return; } n.on('click', bring); n.show();
}
/* it was locked, opened or set differently. Reminders that are still in the list of Windows are taken back, because they say what is planned */
function lockNews() { tell('lock', null, null, pin.state()); if (!pin.state().locked) return; if (pin.all()) { for (const n of shown) n.close(); shown.clear(); } cover(); }
/* Windows shows the last picture of a minimised window in its previews. So the lock is drawn there too, while nobody can see it and without taking the keyboard.
   Windows may still hand it over, when the program in front closes in that moment. Then the window goes down again at once, which gives it back, and tries once more */
let drawn = null, covering = null;
async function cover() {
  const w = win, wait = (ms) => new Promise((r) => setTimeout(r, ms)); if (!w?.isMinimized() || covering) return; let down = false, ready = null;
  const away = () => { if (covering !== away) return; down = true; w.minimize(); ready?.(); }; covering = away; w.on('focus', away);
  try {
    for (let i = 0; i < 5; i++) { down = false; const done = new Promise((r) => { drawn = ready = r; setTimeout(r, 2000); }); w.setOpacity(0); w.showInactive(); if (w.isFocused()) away(); await done; await wait(150); if (w.isDestroyed() || covering !== away) return; if (!down) break; await wait(250); if (w.isDestroyed() || covering !== away) return; }
    w.minimize(); w.setOpacity(1);
  } finally { if (covering === away) covering = null; if (!w.isDestroyed()) w.off('focus', away); }
}
function bring() { if (!data) return; if (!win) { open(); return; } if (covering) { covering = null; win.setOpacity(1); } if (HUSH) { win.showInactive(); return; } if (win.isMinimized()) win.restore(); win.show(); win.focus(); }

/* What the window may ask for. Only the planner's own page is answered. */
function listen() {
  const ours = (e) => e.senderFrame && e.senderFrame.url.startsWith(HOME);
  let from = null;
  const asked = (name, work) => ipcMain.on(name, (e, ...x) => { let out = 'disk'; from = e.sender; try { if (ours(e)) out = work(...x); } catch (err) { console.error(err.message); out = err.why || 'disk'; } e.returnValue = out; });
  /* while everything is locked, the planner's window gets nothing. Quick capture does, because it still adds things, but it shows nothing (window/capture.js) */
  asked('load', () => (pin.all() && from === win?.webContents ? 'locked' : data.load()));
  asked('look', () => data.of('own')[0]?.look ?? null);
  asked('pin', () => pin.state()); asked('pin-lock', () => { pin.lock(); return null; }); ipcMain.on('pin-used', (e) => { if (ours(e)) pin.used(); }); ipcMain.on('pin-shown', (e) => { if (ours(e) && e.sender === win?.webContents) drawn?.(); });
  asked('save', (rows) => { data.save(rows); copies.touched(); due.saved(rows); link.touched(rows); tell('changed', from, rows); return null; });
  asked('replace-all', (rows) => { data.replaceAll(rows); copies.touched(); due.load(); link.touched(); tell('changed', from); return null; });
  /* backups: what there is, a safety copy before something big, and going back to one */
  asked('backups', () => copies.state()); asked('backup-list', () => ({ now: data.counts(), list: copies.list() }));
  asked('before', (why) => copies.before(String(why).slice(0, 60)));
  asked('keep-file', (text, name) => copies.keepFile(String(text), String(name)));
  /* id 'locked': the locked copy that was just opened with its password */
  asked('restore', (id) => { const problem = id === 'locked' ? useLocked() : copies.restore(String(id)); if (!problem) { due.load(); link.touched(); tell('changed', from); } return problem; });
  /* locked copies. The folder is only ever one the person chose in Windows' own box; the page cannot name one */
  const later = (name, work) => ipcMain.handle(name, async (e, ...x) => { try { return ours(e) ? await work(...x) : 'disk'; } catch (err) { console.error(err.message); return 'failed'; } }); let place = null;
  asked('locked', () => locked.state()); asked('locked-stop', () => { locked.forget(); return null; });
  later('locked-folder', async () => { const to = await askFolder(win, 'Choose a folder for the locked copies', place || locked.state().folder); if (to) place = to; return place; });
  later('locked-set', async (password) => { const problem = await locked.use(place || locked.state().folder, String(password)); if (!problem) place = null; return problem; });
  later('locked-now', () => locked.make()); later('locked-open', (text, password) => locked.open(String(text), String(password)));
  later('pin-open', (x) => pin.open(String(x))); later('pin-code', (x) => pin.recover(String(x))); later('pin-off', (x) => pin.off(String(x))); later('pin-set', (x) => pin.set({ old: String(x.old), pin: String(x.pin), minutes: x.minutes, covers: x.covers }));
  /* the phone. The code to join one is only shown while the planner is open */
  asked('phone', () => (pin.state().locked ? { ...link.state(), code: null, square: null } : link.state())); later('phone-connect', () => (pin.state().locked ? 'locked' : link.connect())); later('phone-off', () => link.disconnect());
  asked('show-folder', (which) => { const at = which === 'backups' ? (fs.existsSync(FAR) ? FAR : path.join(folder, 'Backups')) : folder; if (CHECKING) noted.push(['folder', at]); else shell.openPath(at); return null; });
  asked('copy', (text) => { const x = String(text).slice(0, 2e6); if (CHECKING) noted.push(['copied', x]); else clipboard.writeText(x); return null; });
  later('page-pdf', () => onePage(win.webContents));
  asked('about', () => ({ version: app.getVersion(), made: OWN.made || null, stays: STAYS, starts: login.on }));
  asked('start-with-windows', (yes) => { data.note('starts with Windows', yes === true); login.on = yes === true; return login.on; });
  /* after an update, once: how much there was before it and how much there is now */
  asked('updated', () => { const u = updated; updated = null; return u && { ...u, now: data.counts() }; });
  /* quick capture: the small window's size, closing it, and the keys that open it. what: nothing, 'pause' or the new keys */
  asked('capture-size', (w, h) => { quick.size(w, h); return null; }); asked('capture-close', () => { quick.close(); return null; });
  asked('capture-keys', (what) => { if (what === undefined) return quick.state(); if (what === 'pause') { quick.pause(); return null; } return quick.choose(String(what)); });
  ipcMain.on('notify', (e, title, body) => { if (ours(e) && !due.already(String(title))) show(String(title).slice(0, 300), String(body).slice(0, 300)); });
}

/* puts the opened locked copy in place of what is there now: first a safety copy, then all of it in one step, or nothing */
function useLocked() { const o = locked.take(); if (!o) return 'gone'; const no = copies.before('before loading a backup'); if (no) return no; data.replaceAll(o.rows); copies.touched(); return null; }

const LOOK = { title: app.name, icon: ICON, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, spellcheck: false, preload: path.join(import.meta.dirname, 'bridge.cjs') } };
function open() {
  win = new BrowserWindow({ ...LOOK, width: 1440, height: 900, minWidth: 380, minHeight: 560, show: false, backgroundColor: '#05070b' });
  win.once('ready-to-show', () => (HUSH ? win.showInactive() : win.show()));
  win.on('page-title-updated', (e) => e.preventDefault());
  /* the window is really gone when it is closed, so it takes no memory */
  win.on('closed', () => { win = null; if (!STAYS) { app.quit(); return; } if (ending) return; quick.state(); if (!data.note('told it stays')) { data.note('told it stays', true); show(app.name + ' keeps running', 'So your reminders still come. Open it or quit it with its icon beside the clock.', true); } });
  win.loadURL(FIRST_PAGE);
}
/* news for the windows. except: the one that did it knows already */
const tell = (what, except, ...more) => { for (const w of [win, quick?.box]) if (w && !w.isDestroyed() && w.webContents !== except) w.webContents.send('news', what, ...more); };

/* No page may open other windows, leave the planner, or embed anything. A web link that is pressed opens in the person's own browser. */
app.on('web-contents-created', (event, page) => {
  page.setWindowOpenHandler(({ url }) => { const link = webAddress(url); if (link) shell.openExternal(link); return { action: 'deny' }; });
  page.on('will-navigate', (e) => { if (!e.url.startsWith(HOME)) e.preventDefault(); });
  page.on('will-attach-webview', (e) => e.preventDefault());
});

/* A new version first makes a safety copy, before it touches anything. */
function afterUpdate() {
  const was = data.note('version'), is = app.getVersion(); if (was === is) return true; const counts = data.counts();
  if (was && !isEmpty(counts)) { if (copies.before('before updating to ' + is) && ask('The planner could not make a safety copy', 'It does this before a new version touches your data. Nothing was changed.', ['Open it anyway', 'Close']) !== 0) return false; updated = { version: is, before: counts }; }
  data.note('version', is); return true;
}

if (!app.requestSingleInstanceLock() || said(process.argv, CLOSE)) app.quit();
else {
  /* a second start only brings the first one forward. The installer asks it to close */
  app.on('second-instance', (e, args) => { if (said(args, CLOSE)) app.quit(); else if (!said(args, QUIETLY)) bring(); });
  app.on('before-quit', () => { ending = true; });
  app.on('window-all-closed', () => { if (!STAYS || !data) app.quit(); });
  app.on('will-quit', () => { if (pin?.state().set) for (const n of shown) n.close(); pin?.stop(); link?.stop(); due?.stop(); copies?.stop(); locked?.stop(); quick?.stop(); icon?.destroy(); data?.close(); data = null; });
  app.whenReady().then(() => {
    protocol.handle('planner', answer);
    const s = session.defaultSession;
    s.setPermissionRequestHandler((page, what, reply) => reply(false));
    s.setPermissionCheckHandler(() => false);
    s.webRequest.onBeforeRequest((d, reply) => reply({ cancel: !/^(planner|data|blob|devtools):/.test(d.url) }));
    Menu.setApplicationMenu(null);
    /* the data first: without it there is nothing to show, and never an empty planner by mistake */
    const found = openOrTell({ usual: DATA, known: path.join(app.getPath('userData'), 'place.json'), far: FAR }); if (!found) { app.quit(); return; }
    ({ data, folder } = found); copies = backups({ data, places: found.store, version: app.getVersion(), every: CHECKING ? 0 : 60000, changed: () => tell('backups') });
    if (!afterUpdate()) { app.quit(); return; }
    /* Windows hides the key: only this Windows account on this PC can use it */
    const keeper = { hide: (x) => { if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows cannot protect the key'); return safeStorage.encryptString(x).toString('base64'); }, show: (x) => safeStorage.decryptString(Buffer.from(x, 'base64')) };
    /* where the online helper is: { address, pass }. The installer brings it along (tools/installer.mjs). The preview and the checks may use one on this PC, never the real one */
    const helper = () => (REAL ? OWN.helper || null : process.env.PLANNER_HELPER ? { address: process.env.PLANNER_HELPER, pass: process.env.PLANNER_HELPER_PASS } : null);
    locked = lockedCopies({ data, keeper, version: app.getVersion(), newest: () => { const s = copies.state(); return Math.max(s.last, s.beside); }, every: CHECKING ? 0 : 60000, changed: () => tell('backups') });
    pin = pinLock({ data, changed: lockNews, ...(CHECKING ? { every: 0, now: () => performance.now() + globalThis.planner.later } : {}) }); for (const when of ['lock-screen', 'suspend']) powerMonitor.on(when, () => pin.lock());
    due = reminders({ data, show, watching: () => !!win, covered: () => pin.state().locked }); link = phoneLink({ data, keeper, helper, news: (rows) => { copies.touched(); due.saved(rows); tell('changed', null, rows); }, changed: () => tell('phone'), ...(CHECKING ? { every: 0 } : {}) }); powerMonitor.on('resume', () => link.work()); quick = capture({ data, real: !HUSH, look: LOOK, page: HOME + 'capture.html', instead: bring }); if (!HUSH) setTimeout(() => { if (data) quick.ready(); }, 4000); listen();
    /* it starts with Windows unless that was switched off in Settings. Switched off in the Task Manager, it stays off too */
    if (STAYS) { if (data.note('starts with Windows') !== false && !login.listed) login.on = true; if (!CHECKING) icon = corner({ open: bring, quit: () => app.quit() }); }
    if (!STAYS || !said(process.argv, QUIETLY)) open();
    if (REAL) setTimeout(() => { keepInstaller({ note: path.join(process.resourcesPath, 'installed-from.txt'), far: FAR }).catch((e) => console.error('installer not kept: ' + e.message)); }, 15000);
  });
}
