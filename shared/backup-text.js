/* A whole planner as one text: the backup file of the original planner, which this one reads and writes the same way.
   The small mark "from" tells them apart: a week that comes from the original starts on Monday, whatever it was set to there. */
import shape from './shape.js';
import { separate } from './records.js';

export const write = (state) => JSON.stringify({ app: 'ambitious-planner', from: 'windows', v: shape.VERSION, saved: new Date().toISOString(), data: state }, null, 1);
/* does this text come from the original planner? */
export function isOld(text) { try { const d = JSON.parse(text); return !!d && d.from !== 'windows' && (d.app === 'ambitious-planner' || !!(d.profile && d.items)); } catch { return false; } }
export function read(text) {
  let d; try { d = JSON.parse(text); } catch { throw new Error('That file could not be read as a planner backup.'); }
  if (!d || typeof d !== 'object' || !(d.app === 'ambitious-planner' && d.data) && !(d.profile && d.items)) throw new Error('That file is not a planner backup.');
  const state = separate(shape.normalize(d.data || d)); state.profile.setup = true; if (d.from !== 'windows') state.profile.weekStart = 1; return state;
}
