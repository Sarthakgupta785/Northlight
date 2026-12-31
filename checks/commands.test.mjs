import test from 'node:test';
import assert from 'node:assert/strict';
import { originalRules } from './original.mjs';
import { same, sameShape, dice } from './compare.mjs';
import { commands, sentences } from './sentences.mjs';
import { NOW, anyItem, anyHabit } from './inputs.mjs';
import dates from '../shared/dates.js';
import commandRules from '../shared/commands.js';

const old = originalRules().change, d = dice(77);
/* Items close to "now", so that commands such as "move gym to 7" have something to find. */
function room(now) { const today = dates.fromDate(now); return { now, items: d.many(25, (i) => { const it = anyItem(d, i); if (it.date && !it.repeat && !it.end) it.date = dates.addDays(today, d.upTo(16) - 5); return it; }), habits: d.many(4, (i) => anyHabit(d, i)) }; }

test('commands: offers exactly what the original offered', () => sameShape(old, commandRules));
test('commands: does the same with every command', () => {
  const asked = [...commands(d, 1800), ...sentences(d, 400)].map((s) => [s, room(d.pick(NOW))]);
  const { errors } = same(old, commandRules, 'understand', asked, { mended: true });
  /* the original crashes on "skip gym later" when gym repeats, because "later" has no day. Mended in step 12. Nothing else crashed, and nothing crashes now */
  assert.ok(errors.length > 0); for (const { args } of errors) commandRules.understand(...args);
  for (const { args: [text, { items }] } of errors) { assert.match(text, /\b(?:later|some ?day)\b/i); assert.ok(items.some((x) => x.repeat)); }
  const kinds = {}; for (const a of asked.filter((x) => !errors.some((e) => e.args === x))) for (const x of commandRules.understand(...a)) kinds[x.kind + (x.act ? ':' + x.act : '')] = (kinds[x.kind + (x.act ? ':' + x.act : '')] || 0) + 1;
  console.log('# reached', JSON.stringify(kinds));
});
test('commands: finds the same item', () => { const n = NOW[0], r = room(n), ctx = { now: n, today: dates.fromDate(n), nowMin: 540, items: r.items, habits: r.habits }; same(old, commandRules, 'find', ['gym', 'lunch', 'call mike', 'mike', 'the dentist', 'read', 'meditate', 'gym tomorrow', 'gim', '"Pay rent"', 'x', ''].flatMap((q) => ['item', 'habit', null, undefined].map((k) => [q, k, ctx, null]))); });
test('commands: matches names and places the same way', () => {
  const t = ['Gym', 'Lunch with Sam', 'Call Mike about rent', 'Read 20 pages', '', 'The meeting', 'Caf\u00e9'], q = ['gym', 'lunch', 'sam lunch', 'call', 'the', 'mike rent', 'reading', '', 'cafe', 'meting']; same(old, commandRules, 'fit', t.flatMap((a) => q.map((b) => [a, b])));
  const ctx = { now: NOW[0], today: '2026-12-30', nowMin: 540, items: [], habits: [] }; same(old, commandRules, 'dest', ['later', 'tomorrow', '7pm', 'friday at 6', 'no date', 'someday', 'zzz', '', 'noon', 'the evening'].map((s) => [s, ctx]));
  same(old, commandRules, 'aim', d.many(400, () => [{ date: d.pick(['2026-12-30', '2026-12-31', null]), time: d.pick([null, 0, 600, 1430]), dur: d.pick([null, 30]) }, d.pick([{ mins: 30 }, { mins: -700 }, { days: 1 }, { days: -3 }, { date: '2027-01-02', saidDate: true }, { time: 420, saidTime: true, date: '2026-12-30' }, { date: null, saidDate: true }]), ctx]));
});
test('commands: "skip gym later" reads the same whether gym repeats or not (the original crashed)', () => {
  const gym = (repeat) => ({ now: NOW[0], habits: [], items: [{ id: 'a', title: 'Gym', date: '2026-12-30', time: null, ...(repeat ? { repeat: { freq: 'day' } } : {}) }] });
  for (const s of ['skip gym later', 'delete gym someday']) { assert.throws(() => old.understand(s, gym(true))); assert.deepEqual(commandRules.understand(s, gym(true)), commandRules.understand(s, gym(false))); assert.equal(JSON.stringify(commandRules.understand(s, gym(true))), JSON.stringify(old.understand(s, gym(false)))); }
});
