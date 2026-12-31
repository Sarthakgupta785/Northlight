/* The reminders on this PC. A task with a time must come at the same moment, with the same words, as the original's own. What is new (quiet hours, meals, savings and the rest)
   is checked while days go by minute by minute, with things ticked, delayed and removed in between, a PC that sleeps, and a planner that is started again. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { scripts } from './original.mjs';
import { reminders } from '../background/reminders.js';
import D from '../shared/dates.js';
import shape from '../shared/shape.js';
import { split } from '../shared/records.js';
import { dice } from './compare.mjs';
import { practicePlanner } from './practice.mjs';

const T = '2027-01-13', MIN = 60e3, at = (h, m = 0, d = 13) => new Date(2027, 0, d, h, m).getTime(), clock24 = (ms) => D.fmtTime(new Date(ms).getHours() * 60 + new Date(ms).getMinutes(), 24);
/* a pretend data file */
const rowsOf = (state) => split(state).rows.map((r) => ({ ...r, data: typeof r.data === 'string' ? r.data : JSON.stringify(r.data) }));
function pretend(state) { const notes = {}; return { state, rows: (kinds) => rowsOf(state).filter((r) => kinds.includes(r.kind)).map((r) => [r.kind, r.id, r.pos, JSON.parse(r.data)]), note: (n, v) => { if (v === undefined) return notes[n] ? JSON.parse(notes[n]) : null; notes[n] = JSON.stringify(v); } }; }
/* tells the reminders what is different in the planner since the last time, as saving it does */
function follow(state) { let was = new Map(rowsOf(state).map((r) => [r.kind + ' ' + r.id, r])); return () => { const now = new Map(rowsOf(state).map((r) => [r.kind + ' ' + r.id, r])), out = []; for (const [k, r] of now) { const w = was.get(k); if (!w || w.data !== r.data || w.pos !== r.pos) out.push(r); } for (const [k, r] of was) if (!now.has(k)) out.push({ kind: r.kind, id: r.id }); was = now; return out; }; }

/* the original's own reminder code, with a clock we can set */
function original(state, clock, out) {
  const s = scripts[10], cut = (from, to) => s.slice(s.indexOf(from), s.indexOf(to, s.indexOf(from))), store = {};
  const code = cut('  function timeOn(it, date)', '  function laterItems()') + cut('  function notify(title', '  /* ---- files ---- */') + 'return checkReminders;', N = class { static permission = 'granted'; constructor(t, o) { out.push([t, o.body]); } };
  return new Function('D', 'S', 'window', 'Notification', 'localStorage', 'today', 'nowMin', 'profile', code)(D, { get: () => state }, { Notification: N }, N, { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, () => D.fromDate(clock.now), () => clock.now.getHours() * 60 + clock.now.getMinutes(), () => state.profile);
}
const start = (d) => { const s = shape.normalize(structuredClone(practicePlanner(T))); s.profile.reminders = true; for (let i = 0; i < 25; i++) s.items.push({ id: 'r' + i, title: 'Thing ' + i, date: D.addDays(T, d.upTo(3) - 1), time: d.upTo(1440), dur: null, done: d.chance(0.2), ...(d.chance(0.3) ? { repeat: { freq: 'day' }, skip: ['2027-01-14'], doneOn: { [T]: 1 } } : d.chance(0.2) ? { end: '2027-01-15' } : {}) }); return s; };

test('tasks, three days, minute by minute: the same reminders as the original, also when things change in between', () => {
  let count = 0, together = 0, cutOff = 0; for (let seed = 1; seed <= 30; seed++) {
    /* only tasks: the original knows nothing else */
    const d = dice(seed), state = start(d); state.own = { ...state.own, off: ['diet', 'habits', 'savings', 'workout'], remind: { pc: ['morning', 'mine', 'event'] } }; for (const x of state.items) delete x.cal;
    const clock = { now: new Date(2027, 0, 12, 23, 50) }, a = [], b = [], was = original(state, clock, a), is = reminders({ data: pretend(state), show: (...x) => b.push(x), now: () => clock.now, every: 0 });
    for (let k = 0; k < 3 * 1440; k++) {
      clock.now = new Date(clock.now.getTime() + MIN); if (d.chance(0.05)) k += 7, clock.now = new Date(clock.now.getTime() + 7 * MIN);   /* the PC was busy or asleep */
      if (d.chance(0.05)) { const it = d.pick(state.items), n = clock.now.getHours() * 60 + clock.now.getMinutes(); if (d.chance(0.3)) { if (it.repeat) it.doneOn[D.fromDate(clock.now)] = 1; else it.done = !it.done; } else if (d.chance(0.2)) state.items.splice(state.items.indexOf(it), 1); else it.time = (n + d.upTo(20)) % 1440; is.saved(state.items.includes(it) ? [{ kind: 'items', id: it.id, pos: 1, data: JSON.stringify(it) }] : [{ kind: 'items', id: it.id }]); }
      was(); is.check(); const by = (x, y) => (x.join() < y.join() ? -1 : 1), all = b.splice(0); if (clock.now.getHours() < 9) assert.deepEqual(all, [], 'before 9:00 AM it is quiet');
      /* several at the same minute are one message here: taken apart again */
      if (all.some((x) => /^and \d+ more$/m.test(x[1]))) { cutOff++; a.length = 0; continue; }   /* too many at once to list them all */
      const one = all.flatMap(([t, w]) => (/ and \d+ more$/.test(t) ? (together++, w.split('\n').map((l) => [l.replace(/^\d+:\d\d [AP]M {2}/, ''), /^\d+:\d\d [AP]M/.exec(l)[0]])) : [[t, w]]));
      const day = (list) => list.filter((x) => !/^(12|[1-8]):\d\d AM/.test(x[1])), theirs = day(a.splice(0)), ours = day(one); count += theirs.length; assert.deepEqual(ours.sort(by), theirs.sort(by), `seed ${seed}, ${clock.now}`);
    }
  }
  assert.ok(count > 300 && together > 5 && cutOff < count / 10, `reminders came: ${count}, together: ${together}, too many: ${cutOff}`);
});

test('nothing comes twice after a restart, and nothing at all when reminders are off', () => {
  const state = start(dice(3)); state.items = [{ id: 'a', title: 'Call home', date: T, time: 600, dur: null, done: false }]; state.own = { off: ['diet', 'habits', 'savings', 'workout'], remind: { pc: ['morning'] } }; const data = pretend(state), out = [], o = { data, show: (...x) => out.push(x), now: () => new Date(2027, 0, 13, 10, 2), every: 0 };
  reminders(o).check(); reminders(o).check(); assert.deepEqual(out, [['Call home', '10:00 AM']]); state.profile.reminders = false; const off = reminders({ ...o, data: pretend(state) }); off.check(); assert.equal(out.length, 1); off.saved([{ kind: 'profile', id: '', pos: 0, data: JSON.stringify({ ...state.profile, reminders: true }) }]); off.check(); assert.equal(out.length, 2);
});

/* a day with only these things, looked at at these moments */
function day(items, times, more = {}) {
  const state = shape.blank(), out = [], clock = { now: new Date(2027, 0, 13, 0, 0) }; state.profile.reminders = true; state.own = { off: ['diet', 'habits', 'savings', 'workout'], ...more.own }; Object.assign(state, more.state); state.items = items.map(([title, time, x], i) => ({ id: 'q' + i, title, date: T, time, dur: null, done: false, ...x }));
  const r = reminders({ data: pretend(state), show: (...x) => out.push([clock24(clock.now.getTime()), ...x]), now: () => clock.now, every: 0, covered: () => !!more.covered }), changed = follow(state); for (const [h, m, act] of times) { clock.now = new Date(2027, 0, 13, h, m); if (act) { act(state); r.saved(changed()); } r.check(); } return out;
}
const allDay = Array.from({ length: 1440 }, (x, i) => [Math.floor(i / 60), i % 60]), noSum = { own: { off: ['diet', 'habits', 'savings', 'workout'], remind: { pc: ['morning'] } } };
test('nothing comes before 9:00 AM, and then everything held back in one message: the summary, or without it a message of its own', () => {
  const list = [['Gym', 420], ['Pills', 60], ['Stand-up', 540], ['Lunch', 780], ['Finished', 480, { done: true }]];
  assert.deepEqual(day(list, allDay), [['09:00', 'Good morning', '1:00 AM  Pills\n7:00 AM  Gym\n9:00 AM  Stand-up\nFirst: Lunch, 1:00 PM'], ['13:00', 'Lunch', '1:00 PM']]);
  assert.deepEqual(day(list, allDay, noSum), [['09:00', 'Pills and 2 more', '1:00 AM  Pills\n7:00 AM  Gym\n9:00 AM  Stand-up'], ['13:00', 'Lunch', '1:00 PM']]);
  assert.deepEqual(day([['Gym', 420]], allDay, noSum), [['09:00', 'Gym', '7:00 AM, from the quiet hours']]); assert.deepEqual(day([['Late call', 539]], allDay, noSum), [['09:00', 'Late call', '8:59 AM, from the quiet hours']]);
  assert.deepEqual(day([['Stand-up', 540]], allDay, noSum), [['09:00', 'Stand-up', '9:00 AM']], 'at the very end nothing was held back');
  assert.equal(day(Array.from({ length: 8 }, (x, i) => ['Thing ' + i, 400 + i]), allDay, noSum)[0][2].split('\n').at(-1), 'and 3 more');
});
test('a PC that wakes up at 9:20 still tells what was held back, one that wakes at 10:30 does not', () => { assert.equal(day([['Gym', 420]], [[8, 0], [9, 20]]).length, 1); assert.equal(day([['Gym', 420]], [[8, 0], [10, 30]]).length, 0); });
test('locked savings: no amount is told', () => {
  const o = { own: { off: ['diet', 'habits', 'workout'] } }, open = day([], allDay, o), shut = day([], allDay, { ...o, covered: true });
  assert.deepEqual(open.map((x) => x[0]), ['09:00', '12:00', '15:00', '18:00', '21:00']); assert.match(open[1][1], /^₹13 to save today$/); assert.deepEqual(shut.map((x) => x[0]), ['12:00', '15:00', '18:00', '21:00']); assert.ok(shut.every((x) => !/₹|\d+ to save|owed/.test(x.join(' ').replace(/around .*/, ''))), JSON.stringify(shut)); assert.equal(shut[0][1], 'Today\u2019s saving');
});
test('a PC that slept through three savings reminders tells it once, and a thing added late takes no meal with it', () => {
  const o = { own: { off: ['diet', 'habits', 'workout'], remind: { every: 60 } } }; const l = day([], [[9, 0], [9, 1], [12, 30]], o); assert.equal(l.filter((x) => /to save today$/.test(x[1])).length, 1); 
  /* lunch is at 1:30 PM. At 1:28 something is added for 1:21 PM: it is over, and lunch still comes */
  const food = day([], [...allDay.filter(([h, m]) => h * 60 + m < 808), [13, 28, (s) => s.items.push({ id: 'z', title: 'Forgot this', date: T, time: 801, dur: null, done: false })], ...allDay.filter(([h, m]) => h * 60 + m > 808)], { own: { off: ['habits', 'savings', 'workout'] } }); assert.deepEqual(food.filter((x) => /^Lunch/.test(x[1])).map((x) => x[0]), ['13:30']);
});

/* the whole planner while days go by. The rules are written down here a second time, in the plainest way, and not taken from the planner */
test('random days: nothing in quiet hours, each meal once, savings with their pause until the tick, nothing twice after a restart', () => {
  let total = 0, held = 0, mornings = 0, saved = 0; const kinds = new Set();
  for (let seed = 1; seed <= 24; seed++) {
    const d = dice(seed * 77), state = start(d), every = d.pick([60, 120, 180, 240]); state.own = { ...state.own, remind: { every }, mine: [{ id: 'v', name: 'Vitamins', at: d.upTo(1440), days: [] }] }; state.days = {}; state.savings = {}; state.diet = {}; state.habits[0].remind = { moment: d.pick(['up', 'lunch', 'dinner', 'night']) }; state.habits[1].remind = { at: d.upTo(1440) };
    const data = pretend(state), clock = { now: new Date(2027, 0, 12, 12, 0) }, out = [], make = () => reminders({ data, show: (t, b) => out.push([clock.now.getTime(), t, b]), now: () => clock.now, every: 0 }), changed = follow(state); let is = make(), down = null, up = null, since = null; const saves = [], meals = {}, seen = new Set();
    for (let k = 0; k < 4 * 1440; k++) {
      clock.now = new Date(clock.now.getTime() + MIN); const ms = clock.now.getTime(), h = clock.now.getHours(), cal = D.fromDate(clock.now), lived = h < 6 ? D.addDays(cal, -1) : cal;
      if (d.chance(0.002)) is = make(); let act = false; const did = () => (act = true);
      if (h >= 21 && !state.days[lived]?.down && d.chance(0.01)) { (state.days[lived] ||= {}).down = ms; down = ms; up = null; did(); }
      if (h >= 6 && h < 12 && !state.days[cal]?.up && d.chance(0.006)) { (state.days[cal] ||= {}).up = ms; up = ms; down = null; did(); }
      if (d.chance(0.0006)) { state.savings[cal] = { on: cal }; did(); }
      if (d.chance(0.01)) { const it = d.pick(state.items); if (it.time != null) { it.time = d.upTo(1440); did(); } }
      if (act) is.saved(changed()); is.check();
      for (const [t, title, body] of out.splice(0)) {
        total++; const all = `${title}\n${body}`, min = h * 60 + clock.now.getMinutes(), upToday = state.days[cal]?.up;
        /* quiet: Good night was said less than nine hours ago (or it is before 6 AM), or it is between midnight and nine and nobody said anything */
        const said = down && ms - down < 9 * 60 * MIN, silent = said || (min < 540 && !upToday && !(down && ms - down >= 9 * 60 * MIN && min >= 360)); assert.ok(!silent, `seed ${seed}: "${title}" in the quiet hours, ${clock.now}`);
        if (/^Good morning$/m.test(title)) { mornings++; assert.ok(!upToday || upToday > ms - MIN, 'no summary after Good morning'); assert.ok(!seen.has('g' + cal)); seen.add('g' + cal); if (/^\d+:\d\d [AP]M {2}/m.test(body)) held++; }
        for (const m of new Set([...all.matchAll(/^(Breakfast|Lunch|Evening meal|Dinner)\b/gm)].map((x) => x[1]))) { const key = m + cal; { meals[key] = (meals[key] || 0) + 1; assert.equal(meals[key], 1, `seed ${seed}: ${key} twice`); } kinds.add('meal'); }
        if (/₹\d+ to save today(?!,)/.test(title === 'Good morning' ? '' : all)) { assert.ok(!state.savings[cal], 'not after the tick'); const last = saves.at(-1); if (last && D.fromDate(new Date(last)) === cal && last > (upToday || 0)) assert.ok(t - last >= (every - 21) * MIN, `seed ${seed}: savings after only ${(t - last) / MIN} minutes`); saves.push(t); kinds.add('saving'); }
        if (/Vitamins/.test(all)) { assert.ok(!seen.has('v' + cal) || min < 600, 'my own reminder once a day'); seen.add('v' + cal); kinds.add('mine'); }
      }
    }
    saved += saves.length;
  }
  assert.ok(total > 900 && held > 10 && mornings > 20 && saved > 150 && kinds.size === 3, JSON.stringify([total, held, mornings, saved, [...kinds]]));
});

test('ten years of things: a look takes no time, and a change is worked out at once', () => {
  const state = start(dice(5)); for (let i = 0; i < 12000; i++) state.items.push({ id: 'o' + i, title: 'Old ' + i, date: D.addDays(T, -(i % 3650) - 5), time: 600, dur: null, done: i % 30 !== 0 }); const out = [], r = reminders({ data: pretend(state), show: (...x) => out.push(x), now: () => new Date(2027, 0, 13, 13, 0), every: 0 }); r.check();
  const t = performance.now(); for (let i = 0; i < 20; i++) { r.saved([{ kind: 'items', id: 'new', pos: 9e5, data: JSON.stringify({ id: 'new', title: 'New', date: T, time: 900 + i, dur: null, done: false }) }]); r.check(); } const each = (performance.now() - t) / 20; assert.ok(each < 60, `${each.toFixed(1)} ms for each change`);
});

test('focus time that ended with the window closed is told once, also when the window then saves it and says so itself', () => {
  for (const all of [false, true]) {
    const start = at(14), clock = { now: new Date(start) }, state = shape.normalize({ v: 2, profile: { reminders: true }, own: { off: ['diet', 'savings'] } }), out = []; state.focus.active = { start, paused: 0, length: 25 * MIN, itemId: null, label: '' };
    const saves = follow(state), r = reminders({ data: pretend(state), show: (t, b) => out.push([t, b]), now: () => clock.now, every: 0, watching: () => false }), ended = 'Focus time is up';
    clock.now = new Date(start + 25 * MIN + 1000); r.check(); r.check(); assert.deepEqual(out.splice(0), [[ended, '25 minutes']]);
    /* the window opens, puts the focus time away and tells: in a few rows, or as a whole */
    state.focus.active = null; if (all) { saves(); r.load(); } else r.saved(saves()); assert.equal(r.already(ended), true, 'the window says the same: not again'); assert.equal(r.already(ended), false);
    /* the next one, which ends while the window is open, is told by the window */
    state.focus.active = { start: start + 60 * MIN, paused: 0, length: 25 * MIN, itemId: null, label: '' }; r.saved(saves()); state.focus.active = null; r.saved(saves()); assert.equal(r.already(ended), false, 'only the window told of this one');
  }
});
