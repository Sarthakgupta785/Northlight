/* Quick capture: keys that work in any program open a small window with the planner's sentence box (window/capture.js).
   It is kept ready and hidden: making a window takes half a second, and the first letters would land in the other program. */
import { BrowserWindow, globalShortcut, screen } from 'electron';

export const USUAL = 'Control+Alt+N';
/* always two of Ctrl, Alt and Shift: one alone would take keys away that other programs need, such as Ctrl + C */
const GOOD = /^(Control\+Alt\+Shift|Control\+Alt|Control\+Shift|Alt\+Shift)\+([A-Z0-9]|F([1-9]|1\d|2[0-4]))$/;
/* checks never take keys from Windows, they only write down which ones would be taken. used: keys another program has */
export function pretend() { const on = new Map(), used = new Set(); return { on, used, register: (k, f) => !used.has(k) && !!on.set(k, f), unregister: (k) => on.delete(k) }; }

/* real: false in checks, where the window also stays behind everything else. instead(): opens the planner, when it was never set up */
export function capture({ data, real, look, page, instead, book = real ? globalShortcut : pretend() }) {
  let box = null, area = null, wanted = false, keys = data.note('capture keys'), held = false; if (!GOOD.test(keys)) keys = USUAL;
  const take = (k) => { try { return book.register(k, press) === true; } catch (e) { console.error(e.message); return false; } };
  held = take(keys);

  const here = () => screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea, front = () => { if (real) { box.show(); box.focus(); } else box.showInactive(); };
  function press() {
    if (box?.isVisible()) { front(); return; }
    if (!data.of('profile')[0]?.setup) { instead(); return; }
    area = here(); wanted = true; if (box) box.webContents.send('news', 'capture'); else ready();
  }
  /* makes the window, hidden */
  function ready() {
    if (box || !data.of('profile')[0]?.setup) return; area ||= here();
    box = new BrowserWindow({ ...look, x: area.x, y: area.y, width: 800, height: 200, show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, resizable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: real });
    box.on('page-title-updated', (e) => e.preventDefault()); box.on('closed', () => { box = null; wanted = false; }); box.webContents.on('render-process-gone', () => box?.destroy()); box.loadURL(page);
  }
  return {
    book, press, ready, get box() { return box; },
    /* the page knows how much room it needs, and asks for it when it is ready to be seen */
    size(w, h) {
      if (!box) return; const width = Math.min(Math.round(w) || 0, area.width), height = Math.min(Math.round(h) || 0, area.height); if (width < 100 || height < 50) return;
      box.setBounds({ x: area.x + Math.round((area.width - width) / 2), y: area.y + Math.min(Math.round(area.height * 0.2), area.height - height), width, height });
      if (wanted && !box.isVisible()) front();
    },
    /* the program that was in front before gets the keyboard back, not the planner's own big window */
    close() { wanted = false; if (!box?.isVisible()) return; if (real) box.blur(); box.hide(); },
    /* keys another program had may be free by now */
    state() { if (!held) held = take(keys); return { keys, held }; },
    /* while new ones are being chosen, the old ones do nothing */
    pause() { book.unregister(keys); held = false; },
    choose(k) {
      const good = GOOD.test(k); if (held) { book.unregister(keys); held = false; }
      if (good && take(k)) { keys = k; held = true; data.note('capture keys', k); return { keys, held }; }
      held = take(keys); return { keys, held, problem: good ? 'taken' : 'keys' };
    },
    stop() { book.unregister(keys); box?.destroy(); },
  };
}
