/* The only door between the window and the background part. The window can ask for exactly these things and nothing else. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('planner', {
  load: () => ipcRenderer.sendSync('load'),                       /* the whole planner, as text */
  save: (rows) => ipcRenderer.sendSync('save', rows),             /* waits until the change is on the disk. Answers null, or what went wrong */
  replaceAll: (rows) => ipcRenderer.sendSync('replace-all', rows),
  backups: () => ipcRenderer.sendSync('backups'),                 /* when the last backup was made, and whether something is wrong */
  backupList: () => ipcRenderer.sendSync('backup-list'),
  before: (why) => ipcRenderer.sendSync('before', why),           /* a safety copy. Answers null, or 'safety' if none could be made */
  keepFile: (text, name) => ipcRenderer.sendSync('keep-file', text, name),   /* the file somebody moved in from, kept for good */
  restore: (id) => ipcRenderer.sendSync('restore', id),
  locked: () => ipcRenderer.sendSync('locked'),                   /* locked copies: { set, folder, disk, last, problem, late } */
  lockedFolder: () => ipcRenderer.invoke('locked-folder'),        /* asks for a folder. Answers where, or null */
  lockedSet: (password) => ipcRenderer.invoke('locked-set', password),   /* makes the first one. Answers null, or what went wrong */
  lockedNow: () => ipcRenderer.invoke('locked-now'),
  lockedStop: () => { ipcRenderer.sendSync('locked-stop'); },
  lockedOpen: (text, password) => ipcRenderer.invoke('locked-open', text, password),   /* Answers { made, counts } or { problem } */
  showFolder: (which) => { ipcRenderer.sendSync('show-folder', which); },
  copy: (text) => ipcRenderer.sendSync('copy', text),             /* puts text where Ctrl+V finds it. Answers null, or what went wrong */
  pagePdf: () => ipcRenderer.invoke('page-pdf'),                  /* the page as it would be printed, as one sheet of paper. Answers the bytes */
  about: () => ipcRenderer.sendSync('about'),
  startWithWindows: (yes) => ipcRenderer.sendSync('start-with-windows', yes),
  updated: () => ipcRenderer.sendSync('updated'),
  captureSize: (w, h) => { ipcRenderer.sendSync('capture-size', w, h); },   /* quick capture: its small window */
  captureClose: () => { ipcRenderer.sendSync('capture-close'); },
  captureKeys: (what) => ipcRenderer.sendSync('capture-keys', what),        /* the keys that open it. Answers { keys, held, problem } */
  pin: () => ipcRenderer.sendSync('pin'),                         /* the app lock: { set, locked, fresh, covers, minutes, wait, left } */
  look: () => ipcRenderer.sendSync('look'),                       /* the chosen background, or null. Known before the planner is loaded, and also while it is locked */
  pinOpen: (pin) => ipcRenderer.invoke('pin-open', pin),          /* these answer null, or what went wrong */
  pinCode: (code) => ipcRenderer.invoke('pin-code', code),
  pinOff: (pin) => ipcRenderer.invoke('pin-off', pin),
  pinSet: (what) => ipcRenderer.invoke('pin-set', what),          /* Answers { code } or { problem } */
  pinLock: () => { ipcRenderer.sendSync('pin-lock'); },
  pinUsed: () => { ipcRenderer.send('pin-used'); },
  pinShown: () => { ipcRenderer.send('pin-shown'); },
  phone: () => ipcRenderer.sendSync('phone'),                     /* the phone: { can, set, met, heard, allowed, wrong, offline, address, code, square } */
  phoneConnect: () => ipcRenderer.invoke('phone-connect'),        /* these answer null, or what went wrong */
  phoneOff: () => ipcRenderer.invoke('phone-off'),
  onNews: (fn) => { ipcRenderer.on('news', (e, what, ...more) => fn(String(what), ...more)); },
  notify: (title, body) => ipcRenderer.send('notify', title, body),
});
