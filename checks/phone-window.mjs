/* The phone planner in a window of an iPhone's size, from the practice helper on this PC. For the checks only: nothing here belongs to the planner. */
import { app, BrowserWindow, session } from 'electron';
app.setPath('userData', process.env.PLANNER_PRACTICE);
/* a pretend camera that shows a film; the real one is never used */
app.commandLine.appendSwitch('use-fake-device-for-media-stream'); if (process.env.PLANNER_CAMERA) app.commandLine.appendSwitch('use-file-for-fake-video-capture', process.env.PLANNER_CAMERA);
app.whenReady().then(() => {
  /* only this PC, or your own helper in the check that is meant for it (checks/online-app.mjs): anything else is stopped, and written down by the check as a failed request */
  const also = process.env.PLANNER_ONLINE || null; session.defaultSession.webRequest.onBeforeRequest((d, go) => go({ cancel: !/^(https?:\/\/(localhost|127\.0\.0\.1):|data:|blob:|devtools:)/.test(d.url) && !(also && d.url.startsWith(also)) }));
  const w = new BrowserWindow({ width: 390, height: 844, useContentSize: true, show: false, frame: false, webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false } }); w.showInactive(); w.loadURL(process.env.PLANNER_PHONE);
});
app.on('window-all-closed', () => app.quit());
