/* A believable practice planner around "today". None of it is real. Used by the picture and click checks. */
import dates from '../shared/dates.js';
import workout from '../shared/workout.js';
import { dice } from './compare.mjs';
import { OWN } from './meals.mjs';

/* own: what the original planner does not know. Beside the original it stays away */
export function practicePlanner(today, profile = {}, own = OWN) {
  const d = dice(2027), day = (n) => dates.addDays(today, n), w = structuredClone(workout.blank()); let n = 0; const id = () => 'p' + ++n;
  const item = (title, date, time, more) => ({ id: id(), title, date, time: time ?? null, dur: null, done: false, ...more });
  const items = [item('Gym', today, 420, { dur: 60, done: true }), item('Call Mike about the flat', today, 570), item('Team meeting', today, 660, { dur: 45, note: 'Bring the budget' }), item('Send proposal', today, null, { part: 'afternoon', checks: [{ id: id(), text: 'Prices', done: true }, { id: id(), text: 'Dates', done: false }] }),
    item('Read 20 pages', day(-20), 1290, { dur: 30, repeat: { freq: 'day' }, skip: [], doneOn: { [day(-1)]: 1, [day(-2)]: 1 } }), item('Pay rent \u20b912,000', day(2), null), item('Dentist', day(1), 870, { dur: 45 }), item('Trip to Jaipur', day(3), null, { end: day(6) }), item('Lunch with Sam', day(4), 780), item('Submit the form', day(-2), 600), item('Learn guitar', null, null), item('Sort old photos', null, null), item('Study physics', day(-10), 1080, { dur: 90, repeat: { freq: 'week', days: [1, 3, 5] }, skip: [], doneOn: {} })];
  for (let k = 0; k < 30; k++) items.push(item(d.pick(['Buy milk', 'Water plants', 'Email Ana', 'Wash the car', 'Plan the week', 'Fix the tap']), day(d.upTo(40) - 15), d.chance(0.6) ? 420 + d.upTo(56) * 15 : null, { done: d.chance(0.4) }));
  const habits = [['Meditate', []], ['Stretch', [1, 2, 3, 4, 5]], ['No sugar', []]].map(([name, days]) => { const log = {}; for (let k = 0; k < 90; k++) if (d.chance(0.75)) log[day(-k)] = 1; return { id: id(), name, days, created: day(-90), log }; });
  const goals = [{ id: id(), title: 'Read 24 books', why: 'More quiet evenings', month: 12, habitId: null, done: false, created: day(-30), steps: [{ id: id(), text: 'Make a list', done: true, doneAt: day(-9) }, { id: id(), text: 'Join the library', done: false, doneAt: null }], target: { n: 24, unit: 'books', have: 7 }, marks: {} }, { id: id(), title: 'Run a half marathon', why: '', month: 10, habitId: habits[1].id, done: false, created: day(-30), steps: [], target: null, marks: { [day(-3)]: 1 } }];
  const water = {}, journal = {}, sessions = []; for (let k = 0; k < 20; k++) { water[day(-k)] = Array.from({ length: 2 + d.upTo(6) }, () => ({ id: id(), ml: 250 })); if (d.chance(0.6)) journal[day(-k)] = { text: 'A calm day. Finished the proposal and walked home.', mood: 1 + d.upTo(5) }; if (d.chance(0.7)) sessions.push({ id: id(), date: day(-k), minutes: d.pick([25, 50, 90]), label: d.pick(['Study physics', 'Send proposal', '']), at: 1e12 + k }); }
  w.plans = workout.READY.slice(0, 3).map((p, k) => ({ id: 'plan' + k, name: p.name, items: structuredClone(p.items) })); for (let k = 0; k < 7; k++) w.week[k] = ['plan0', 'rest', 'plan1', 'plan2', 'rest', 'plan0', 'plan1'][k];
  for (let k = 0; k < 40; k += 1 + d.upTo(3)) { const p = d.pick(w.plans); w.sessions.push({ id: id(), date: day(-k), plan: p.id, name: p.name, items: structuredClone(p.items), done: k > 0, at: 1e12, sets: p.items.flatMap((x) => Array.from({ length: k ? x.sets : 1 }, () => ({ id: id(), ex: x.ex, at: 1e12, r: 5 + d.upTo(8), w: 20 + d.upTo(20) * 2.5, u: 'kg' }))) }); }
  return { v: 1, profile: { name: 'Practice', setup: true, unit: 'ml', target: 2000, weekStart: 1, clock: 12, weight: 'kg', dist: 'km', ...profile }, items, habits, goals, water, journal, focus: { sessions, active: null }, workout: w,
    own: { ...own, seen: '2199-12-31' } };   /* the question about what was left from yesterday stays away, except in the check for it */
}
