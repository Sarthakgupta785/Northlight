/* How much a planner holds, to compare a backup with what is there now. No screens, no saving, no internet. */
export const NAMES = { tasks: 'Tasks and events', goals: 'Goals', habits: 'Habits', ticks: 'Habit ticks', water: 'Days with water', journal: 'Journal days', focus: 'Focus sessions', workouts: 'Workouts', savings: 'Days saved', diet: 'Days with meals', body: 'Days with weight', money: 'Money entries', pots: 'Savings goals', reviews: 'Reviews' };
const OF = { items: 'tasks', goals: 'goals', habits: 'habits', water: 'water', journal: 'journal', sessions: 'focus', 'w.sessions': 'workouts', savings: 'savings', diet: 'diet', body: 'body', money: 'money', pots: 'pots', reviews: 'reviews' };

/* each: goes through [kind, how many, the habit itself] */
export function count(each) {
  const n = Object.fromEntries(Object.keys(NAMES).map((k) => [k, 0]));
  for (const [kind, many, habit] of each) { if (OF[kind]) n[OF[kind]] += many; if (kind === 'habits' && habit) n.ticks += Object.values(habit.log || {}).filter(Boolean).length; }
  return n;
}
/* the same, straight from what is written in a backup file, before anything is read or repaired. d: the planner in it */
export function countFile(d) {
  const list = (x) => (Array.isArray(x) ? x : []), days = (x, ok) => Object.values(x && typeof x === 'object' ? x : {}).filter(ok).length;
  return { tasks: list(d.items).length, goals: list(d.goals).length, habits: list(d.habits).length, ticks: list(d.habits).reduce((n, x) => n + days(x?.log, Boolean), 0), water: days(d.water, (x) => list(x).length), journal: days(d.journal, (x) => x && (x.text || x.mood)), focus: list(d.focus?.sessions).length, workouts: list(d.workout?.sessions).length, savings: days(d.savings, Boolean), diet: days(d.diet, Boolean), body: days(d.body, Boolean), money: list(d.money).length, pots: list(d.pots).length, reviews: days(d.reviews, Boolean) };
}
export const same = (a, b) => Object.keys(NAMES).every((k) => (a?.[k] ?? 0) === (b?.[k] ?? 0));
export const isEmpty = (n) => Object.values(n).every((x) => !x);
