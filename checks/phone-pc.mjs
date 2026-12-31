/* The same thing done on the phone and with the PC's own buttons leaves the same planner behind. node checks/phone-pc.mjs. Practice data. */
import assert from 'node:assert/strict';
import { openApp } from './open.mjs';
import { practicePlanner } from './practice.mjs';
import { dice } from './compare.mjs';
import D from '../shared/dates.js';
import { SLOTS, optionsOf } from '../shared/diet.js';
import { MEALS } from './meals.mjs';
import { tasksOn, leftBefore } from '../shared/day.js';
import { apply, isAct, startOn } from '../shared/phone.js';

const T = '2027-01-13', NOW = new Date(2027, 0, 13, 13, 10).getTime(), plan = practicePlanner(T); plan.diet = {}; plan.savings = {}; plan.own.off = []; plan.items.push({ id: 'trip', title: 'Trip', date: '2027-01-12', end: '2027-01-15', time: null, dur: null, done: false }, { id: 'trip2', title: 'Fair', date: '2027-01-13', end: '2027-01-14', time: null, dur: null, done: false });
for (const [i, r] of [[1], [2], [3, { freq: 'day' }], [4, { freq: 'week', days: [3] }]]) plan.items.push({ id: 'pack' + i, title: 'Pack ' + i, date: T, time: r ? 1100 : null, dur: null, done: false, checks: ['a', 'b'].map((c) => ({ id: c + i, text: c, ...(r ? { on: {} } : { done: false }) })), ...(r ? { repeat: r, skip: [], doneOn: {} } : {}) });
const o = await openApp('.'), p = o.page, did = {}; p.setDefaultTimeout(6000); let same = 0;
try {
  await p.waitForFunction(() => window.WP?.app?.lightUp); await p.clock.install({ time: NOW }); const { putIn } = await import('./open.mjs'); await p.evaluate(putIn, plan); await p.reload(); await p.waitForFunction(() => window.WP?.app?.lightUp && !document.getElementById('app').hidden, null, { polling: 50 });
  const get = () => p.evaluate(() => { const s = JSON.parse(JSON.stringify(WP.store.get())); return s; }), d = dice(2027), pick = (list) => d.pick(list);
  /* a: what the phone sends. go: the same with the PC's own actions, as its buttons do it */
  const ways = {
    task: (s, x) => ({ a: { do: 'task', item: x.item.id, of: x.date, yes: !x.done }, go: [([i, of]) => WP.app.act.toggle(i, of), [x.item.id, x.date]] }),
    step: (s) => { const x = pick(tasksOn(s.items, T).filter((y) => y.item.checks)); if (!x) return null; const c = pick(x.item.checks), on = c.on ? !!c.on[x.date] : !!c.done; return { a: { do: 'step', item: x.item.id, step: c.id, of: x.date, yes: !on }, go: [([i, c2, of]) => WP.app.act.toggleStep(i, c2, of), [x.item.id, c.id, x.date]] }; },
    move: (s, x) => { const to = pick([D.addDays(T, 1), T, D.addDays(T, 2)]); return { a: { do: 'move', item: x.item.id, of: x.date, to: startOn(x.item, x.date, to) }, go: [([i, of, to2]) => void WP.app.act.move(i, of, to2), [x.item.id, x.date, to]] }; },
    drop: (s, x) => ({ a: { do: 'drop', item: x.item.id, of: x.date }, go: [([i, of]) => void WP.app.act.remove(i, of, 'one'), [x.item.id, x.date]] }),
    delay: (s, x) => { if (x.item.time == null) return null; const time = Math.min(1435, x.item.time + 60); return { a: { do: 'delay', item: x.item.id, of: x.date, to: startOn(x.item, x.date, x.date), time }, go: [([i, of, time2]) => void WP.app.act.tweak(i, of, { time: time2 }), [x.item.id, x.date, time]] }; },
    habit: (s) => { const x = pick(s.habits); return { a: { do: 'habit', habit: x.id, of: T, yes: !x.log[T] }, go: [([i, of]) => WP.app.act.toggleHabit(i, of), [x.id, T]] }; },
    meals: (s) => { const slot = pick(SLOTS).id, { id, name, kcal, protein } = pick(optionsOf(s.own, slot)), eaten = d.chance(0.4); if (s.diet[T]?.meals[slot]?.id === id) return null; return { a: { do: 'meals', of: T, eaten, meals: [{ slot, meal: { id, name, kcal, protein } }] }, go: [([of, sl, m, e]) => { const opt = WP.app.meals.read(of) && m; WP.app.meals.pick(of, sl, opt, e); }, [T, slot, MEALS.find((m) => m.id === id) || { id, name, kcal, protein }, eaten]] }; },
    eat: (s) => { const slot = pick(SLOTS).id, x = s.diet[T]?.meals[slot]; if (!x) return null; return { a: { do: 'eat', of: T, slot, yes: !x.eaten }, go: [([of, sl]) => WP.app.meals.tick(of, sl, WP.app.meals.read(of).m[sl]), [T, slot]] }; },
    save: (s) => ({ a: { do: 'save', days: [T], yes: !s.savings[T] }, go: [() => void WP.app.savingToday().flip(), null] }),
    mood: (s) => { const m = 1 + d.upTo(5), was = s.journal[T]?.mood; return { a: { do: 'mood', of: T, mood: was === m ? null : m }, go: [(x) => { WP.app.go('journal'); document.querySelector(`[data-fk="mood-${x}"]`).click(); WP.app.go('today'); }, m] }; },
  };
  const names = new Map(), plain = (s) => { const x = JSON.parse(JSON.stringify(s, (k, v) => (v === null || k === 'v' ? undefined : v))); for (const i of x.items) { i.id = names.get(i.id) || i.id; if (i.skip) i.skip.sort(); if (i.checks) for (const c of i.checks) if (c.on && !Object.keys(c.on).length) c.on = {}; } return x; };
  for (let i = 0; i < 260; i++) {
    const s = await get(), day = d.chance(0.7) ? T : D.addDays(T, 1), k = pick(Object.keys(ways)), list = d.chance(0.2) ? leftBefore(s.items, T).map((item) => ({ item, date: item.date, done: false })) : tasksOn(s.items, day), x = ['task', 'move', 'drop', 'delay'].includes(k) ? pick(list) : null; if (x === undefined) continue; if (k === 'drop' && !d.chance(0.3)) continue;
    const w = ways[k](s, x); if (!w) continue; const act = { id: 'act' + i, at: NOW, day: T, ...w.a }; assert.ok(isAct(act), JSON.stringify(act)); const phone = structuredClone(s); apply(phone, act); await p.evaluate(...w.go); const pc = await get(), before = new Set(s.items.map((y) => y.id)), fresh = pc.items.find((y) => !before.has(y.id)); if (fresh) names.set(fresh.id, 'act' + i);
    const a = plain(phone), b = plain(pc); try { assert.deepEqual(a, b); } catch (e) { throw new Error(`${JSON.stringify(act)} of ${JSON.stringify(x?.item)}\n${e.message.slice(0, 900)}`); } same++; did[k] = (did[k] || 0) + 1; if (fresh) { await p.evaluate(([from, to]) => { WP.store.change((st) => { st.items.find((y) => y.id === from).id = to; }); }, [fresh.id, 'act' + i]); names.delete(fresh.id); }
  }
  assert.deepEqual(o.trouble, []); for (const k of Object.keys(ways)) assert.ok(did[k] >= 4, `${k}: only ${did[k] || 0}`); console.log(`ok  ${same} things done both ways, the same planner each time: ${Object.entries(did).map(([k, v]) => `${k} ${v}`).join(', ')}`);
} catch (e) { console.log('BAD after ' + same + '\n' + String(e.stack).slice(0, 1800)); process.exitCode = 1; }
await o.close();
