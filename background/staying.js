/* Staying in the background: starting with Windows, and the small icon beside the clock. */
import { app, Menu, Tray, nativeImage } from 'electron';
import path from 'node:path';

export const QUIETLY = '--quietly', CLOSE = '--close', ICON = path.join(import.meta.dirname, '../window/icon/planner.ico');

/* Windows keeps the list of programs that start with it. real: false in checks, which must not change that list */
export function startup({ real, name }) {
  const args = [QUIETLY], ask = { path: process.execPath, args }; let pretend = false, there = false;
  return {
    /* off too when it was switched off in the Task Manager */
    get on() { return real ? app.getLoginItemSettings(ask).executableWillLaunchAtLogin : pretend; },
    /* whether it is on that list at all, also when it was switched off there */
    get listed() { return real ? app.getLoginItemSettings(ask).launchItems.some((x) => x.name === name) : there; },
    set on(yes) { if (!real) { pretend = there = !!yes; return; } app.setLoginItemSettings({ ...ask, name, openAtLogin: !!yes, enabled: !!yes }); },
  };
}

/* the icon beside the clock: a click opens the planner, and its menu can quit it */
export function corner({ open, quit }) {
  const tray = new Tray(nativeImage.createFromPath(ICON)); tray.setToolTip(app.name);
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open ' + app.name, click: open }, { type: 'separator' }, { label: 'Quit', click: quit }])); tray.on('click', open); return tray;
}
