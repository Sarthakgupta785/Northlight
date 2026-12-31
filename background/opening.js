/* Finds and opens the data file when the planner starts. If something is wrong, the person is told and decides.
   An empty planner is only started by itself the very first time, when there is nothing it could hide. */
import { dialog } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { openData, setAside } from './data.js';
import { make, putFile } from './folders.js';
import { shelf } from './backups.js';
import { split } from '../shared/records.js';
import shape from '../shared/shape.js';
import * as backup from '../shared/backup-text.js';

/* Checks answer from a list and write down what was asked, so no message ever appears over the person's work. */
const answers = process.env.PLANNER_ANSWERS ? JSON.parse(process.env.PLANNER_ANSWERS) : [];
const checking = !!process.env.PLANNER_PRACTICE, answer = (what) => { console.log('ASKED ' + JSON.stringify(what)); return answers.shift(); };
/* the last button always means: do nothing */
export function ask(message, detail, buttons) { const last = buttons.length - 1; return checking ? answer({ message, detail, buttons }) ?? last : dialog.showMessageBoxSync({ type: 'warning', title: 'Planner', message, detail, buttons, defaultId: 0, cancelId: last, noLink: true }); }
/* a folder for the locked copies. The window stays usable meanwhile */
export async function askFolder(win, title, from) { return checking ? answer(title) ?? null : (await dialog.showOpenDialog(win, { title, defaultPath: from || undefined, properties: ['openDirectory', 'createDirectory'] })).filePaths[0] ?? null; }
function pick(title, options) { return checking ? answer(title) : dialog.showOpenDialogSync({ title, ...options })?.[0]; }

/* o.usual: the folder it normally lives in. o.known: a small file that remembers the folder, so that a missing one is noticed.
   o.far: the folder with backups on the other disk */
export function openOrTell(o) {
  let folder = remembered(o.known); const first = !folder; folder ||= o.usual;
  for (;;) {
    const file = path.join(folder, 'planner.db'), store = shelf({ far: o.far, near: path.join(folder, 'Backups') }), done = (data) => { if (data) remember(o.known, folder); return data && { data, store, folder }; };
    try {
      /* the very first start makes the folder. After that, a missing folder or file is never replaced by an empty one */
      if (first ? !make(folder) : !fs.existsSync(folder)) {
        const n = ask('The planner cannot find your data', `This folder is not there: ${folder}\nIf it is on another drive, connect it and try again. Nothing was changed.`, ['Try again', 'Use another folder', 'Close']); if (n === 2) return null;
        if (n === 1) { const to = pick('Choose a folder for your data', { properties: ['openDirectory', 'createDirectory'] }); if (to) { folder = fs.existsSync(path.join(to, 'planner.db')) ? to : path.join(to, path.basename(o.usual)); make(folder); } } continue;
      }
      if (!first && !fs.existsSync(file)) { const data = startOver(file, store, 'Your data file is not there', `It should be here: ${file}\nChoose a backup to go on from.`); if (data === 'again') continue; return done(data); }
      return done(openData(file));
    } catch (e) {
      if (e.why === 'newer') { ask('Your data was saved by a newer version of the planner', 'This older version could spoil it, so it will not open it. Install the newer version again. Nothing was changed.', ['Close']); return null; }
      if (e.why === 'damaged') { const data = startOver(file, store, 'Your data file is damaged', 'Choose a backup to go on from. The damaged file is kept in its own folder beside it.'); if (data !== 'again') return done(data); }
      else if (ask('The planner cannot open your data file', `${file}\n${e.cause?.message ?? e.message}\nNothing was changed.`, ['Try again', 'Close']) !== 0) return null;
    }
  }
}
function remembered(known) { try { return JSON.parse(fs.readFileSync(known, 'utf8')).folder || null; } catch { return null; } }
function remember(known, folder) { if (remembered(known) !== folder) try { putFile(known, JSON.stringify({ folder })); } catch (e) { console.error(e.message); } }

const day = (ms) => new Date(ms).toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
function startOver(file, store, message, detail) {
  const newest = store.list().find((x) => x.kind !== 'Monthly'), buttons = [...(newest ? [`Use the backup from ${day(newest.made)}`] : []), 'Choose a backup', 'Start with an empty planner', 'Close'], choice = ask(message, detail, buttons) + (newest ? 0 : 1); let rows;
  if (choice === 0) { try { rows = store.take(newest.id).rows; } catch (e) { ask('That backup cannot be used', e.message, ['Go back']); return 'again'; } }
  else if (choice === 1) {
    const from = pick('Choose a backup', { defaultPath: store.far, properties: ['openFile'], filters: [{ name: 'Planner backup', extensions: ['db', 'json'] }] }); if (!from) return 'again';
    try { rows = /\.db$/i.test(from) ? store.takeFile(from).rows : split(backup.read(fs.readFileSync(from, 'utf8'))).rows; } catch (e) { ask('That backup cannot be used', e.message, ['Go back']); return 'again'; }
  } else if (choice === 2) { if (ask('Start with an empty planner?', 'Your plan, goals, habits and everything else will not be in it. Your backups are kept.', ['Start empty', 'Go back']) !== 0) return 'again'; rows = split(shape.blank()).rows; }
  else return null;
  const kept = fs.existsSync(file) ? setAside(file) : null, data = openData(file); data.replaceAll(rows); if (kept) ask('Your planner is ready', `The damaged file is kept here: ${kept}`, ['Open the planner']); return data;
}
