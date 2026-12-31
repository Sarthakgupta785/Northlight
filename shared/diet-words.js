/* What is said about a day's meals, in the same words on the PC and on the phone. No screens, no saving, no internet. */
import * as F from './diet.js';
import * as R from './food-rules.js';

export { WHY } from './food-rules.js';

export const num = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
const SLOT = Object.fromEntries(F.SLOTS.map((s) => [s.id, s])), and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`), upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const low = (id) => SLOT[id].name.toLowerCase();
export const nums = (x) => (x.kcal == null && x.protein == null ? 'numbers not known' : `${x.kcal == null ? '?' : num(x.kcal)} kcal \u00b7 ${x.protein == null ? '?' : num(x.protein)} g`);
/* a number that was typed: "1,200", "320 kcal", "12.5 g". null: nothing. NaN: not a number */
export const number = (t) => { t = t.trim().replace(/(\d),(?=\d{3}\b)/g, '$1').replace(',', '.'); if (!t) return null; const m = /^(\d+(?:\.\d+)?)\s*(?:kcal|cal|g|grams?)?$/i.exec(t); return m ? +m[1] : NaN; };

/* how the day stands, in a few words */
export function stands(v) {
  if (v.state === 'empty') return v.past ? 'Nothing was logged' : 'Nothing chosen yet'; if (v.state === 'on') return 'On target'; if (v.state === 'all') return `All four meals ${v.past ? 'ticked' : 'chosen'}`;
  if (v.unknown.length) return `Not complete: no numbers for ${v.unknown.length > 2 ? v.unknown.length + ' things' : and(v.unknown.map((x) => x.name))}`;
  if (v.open.length && v.past) return `Not complete: ${and(v.open.map(low))} ${v.open.length === 1 ? 'was' : 'were'} not ticked`; if (v.open.length) return `${upper(and(v.open.map(low)))} still open`;
  const say = (n, unit) => (n ? `${num(Math.abs(n))} ${unit} ${n < 0 ? 'under' : 'over'}` : ''); return [say(v.off.kcal, 'kcal'), say(v.off.protein, 'g protein')].filter(Boolean).join(', ');
}
export const SAY = {
  ...R.SAY, low: (a) => `${num(a.by)} kcal under your target.${a.do.length ? ' Add:' : ''}`, swap: () => 'One other meal puts the day on target:', rested: (a) => `No workout today, so the evening does not need the after-gym meal${a.do.length ? '. This fits better:' : '.'}`,
};
/* the same in two or three words */
export const SHORT = (a, v) => R.SHORT[a.id] || { low: `${num(-v.off.kcal)} kcal under`, swap: 'One swap fits', rested: 'No workout: other evening meal' }[a.id];
