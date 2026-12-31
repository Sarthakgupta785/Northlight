/* Opens the original planner in the same kind of window, for comparing. Practice data only; the file itself is only read. */
import { app, BrowserWindow, session, Menu } from 'electron';
import path from 'node:path';
app.setPath('userData', process.env.PLANNER_PRACTICE);
app.whenReady().then(() => {
  session.defaultSession.webRequest.onBeforeRequest((d, reply) => reply({ cancel: !/^(file|data|blob|devtools):/.test(d.url) }));
  session.defaultSession.setPermissionRequestHandler((page, what, reply) => reply(false)); session.defaultSession.setPermissionCheckHandler(() => false); /* no real notifications during checks */
  Menu.setApplicationMenu(null);
  const w = new BrowserWindow({ show: false, width: 1440, height: 900, backgroundColor: '#05070b', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
  w.once('ready-to-show', () => w.showInactive());
  w.loadFile(path.resolve(import.meta.dirname, '../original/Ambitious Planner 2027.html'));
});
