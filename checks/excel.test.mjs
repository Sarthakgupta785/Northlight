/* The Excel file: everything arrives as it is in the planner, words are never formulas, and the zip is exactly right. The real Excel reads it in checks/excel.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { sheets, workbook, LISTS } from '../shared/excel.js';
import shape from '../shared/shape.js';
import { practicePlanner } from './practice.mjs';

const today = '2027-01-13', o = { today, weight: 'kg', dist: 'km', unit: 'ml', water: (d) => plan.water[d].reduce((n, x) => n + x.ml, 0) }, plan = shape.normalize(structuredClone(practicePlanner(today)));
/* a second, separate reading of the zip: the list at its end, each file, its checksum */
function open(file) {
  const b = Buffer.from(file), end = b.length - 22, out = {}; assert.equal(b.readUInt32LE(end), 0x06054b50); let at = b.readUInt32LE(end + 16); assert.equal(at + b.readUInt32LE(end + 12), end);
  for (let k = 0; k < b.readUInt16LE(end + 10); k++) { assert.equal(b.readUInt32LE(at), 0x02014b50); const small = b.readUInt32LE(at + 20), long = b.readUInt16LE(at + 28), name = b.toString('utf8', at + 46, at + 46 + long), from = b.readUInt32LE(at + 42); assert.equal(b.readUInt32LE(from), 0x04034b50); assert.equal(b.compare(b, from + 4, from + 30, at + 6, at + 32), 0, 'both places say the same'); const raw = zlib.inflateRawSync(b.subarray(from + 30 + long, from + 30 + long + small)); assert.equal(zlib.crc32(raw), b.readUInt32LE(at + 16)); assert.equal(raw.length, b.readUInt32LE(at + 24)); out[name] = raw.toString('utf8'); at += 46 + long; }
  assert.equal(at, end); return out;
}
const plain = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/_x([0-9a-f]{4})_/gi, (m, c) => String.fromCharCode(parseInt(c, 16)));   /* as Excel reads it */
const cells = (xml) => [...xml.matchAll(/<c r="([A-Z]+\d+)" s="(\d+)"(?: t="inlineStr"><is><t xml:space="preserve">([^<]*)<\/t><\/is>|><v>([^<]*)<\/v>)<\/c>/g)].map((m) => ({ at: m[1], style: +m[2], value: m[3] === undefined ? +m[4] : plain(m[3]) }));
const strange = (items, more = {}) => ({ ...plan, items: items.map((t, i) => ({ id: 'x' + i, title: t, date: null, time: null, dur: null, done: false })), ...more });

test('each list has what the planner has, in order', () => {
  const [tasks, goals, habits, water, workouts, focus, journal] = sheets(plan, LISTS, o); assert.equal(tasks.rows.length, plan.items.length); assert.deepEqual(tasks.columns.slice(0, 6).map((c) => c.title), ['Day', 'Time', 'Task or event', 'Length', 'Repeats', 'Done']); assert.deepEqual(tasks.rows.map((r) => r[2]).sort(), plan.items.map((i) => i.title).sort()); const days = tasks.rows.map((r) => r[0]); assert.deepEqual(days.filter((d) => d !== 'Later'), days.filter((d) => d !== 'Later').toSorted()); assert.equal(days.at(-1), 'Later');
  const read = tasks.rows.find((r) => r[2] === 'Read 20 pages'); assert.deepEqual(read.slice(0, 6), ['2026-12-24', 1290, 'Read 20 pages', 30, 'Every day', '2 times']); assert.equal(tasks.rows.find((r) => r[2] === 'Send proposal')[1], 'Afternoon'); const line = (t) => Object.fromEntries(tasks.columns.map((c, i) => [c.title, tasks.rows.find((r) => r[2] === t)[i]])); assert.equal(line('Team meeting').Note, 'Bring the budget'); assert.equal(line('Send proposal').Steps, 'Prices (done)\nDates'); assert.equal(line('Trip to Jaipur')['Last day'], '2027-01-19');
  assert.equal(goals.rows.length, plan.goals.length); assert.equal(habits.rows.flatMap((r) => r.slice(1)).filter((x) => x === 1).length, plan.habits.reduce((n, h) => n + Object.keys(h.log).length, 0)); assert.equal(habits.rows.at(-1)[0], today); assert.equal(water.rows.length, 20); assert.equal(workouts.rows.length, plan.workout.sessions.reduce((n, s) => n + s.sets.length, 0)); assert.equal(focus.rows.reduce((n, r) => n + r[2], 0), plan.focus.sessions.reduce((n, s) => n + s.minutes, 0)); assert.equal(journal.rows.length, Object.keys(plan.journal).length);
  assert.deepEqual(sheets(plan, ['water', 'tasks'], o).map((s) => s.name), ['Tasks and events', 'Water']); assert.deepEqual(sheets(strange(['a']), ['tasks'], o)[0].columns.length, 6, 'no empty columns');
});
test('words arrive letter for letter and are never formulas', async () => {
  const odd = ['=1+1', '=HYPERLINK("http://x","y")', '+49 30 1234', '-5 degrees', '@home', '\tindented', '<b>&"\'</b>', 'R\u00e9sum\u00e9 \u20b9500 \u0928\u092e\u0938\u094d\u0924\u0947 \u{1F9B7}', '_x0041_ stays', '  spaces  ', 'two\nlines', '100%', '1/2', '00123'], x = open(await workbook(sheets(strange(odd), ['tasks'], o)))['xl/worksheets/sheet1.xml'], got = cells(x).filter((c) => /^C\d+$/.test(c.at) && c.at !== 'C1');
  assert.deepEqual(got.map((c) => c.value), odd); assert.ok(!/<f[ >]/.test(x)); assert.deepEqual(got.map((c) => c.style), odd.map((t) => (/^[=+\-@\t]/.test(t) ? 7 : 0)));
  const broken = open(await workbook(sheets(strange(['bad\u0000\u0008\u001f letters\ufffe', 'half \ud83d emoji', 'a\r\nb']), ['tasks'], o)))['xl/worksheets/sheet1.xml']; assert.deepEqual(cells(broken).filter((c) => /^C[2-9]$/.test(c.at)).map((c) => c.value), ['bad letters', 'half \ufffd emoji', 'a\nb']);
});
test('days, times and amounts are numbers Excel can count with', async () => {
  const at = (s, a) => cells(s).find((c) => c.at === a), item = { id: 'a', title: 'x', date: '2027-01-13', time: 1080, dur: 90, done: true }, one = async (more, clock) => open(await workbook(sheets({ ...plan, items: [{ ...item, ...more }] }, ['tasks'], o), { clock })); let f = await one({}, 12), s = f['xl/worksheets/sheet1.xml'];
  assert.deepEqual([at(s, 'A2'), at(s, 'B2'), at(s, 'D2')].map((c) => [c.value, c.style]), [[46400, 2], [0.75, 3], [90, 4]]); assert.match(f['xl/styles.xml'], /h:mm\\ AM\/PM/); f = await one({}, 24); assert.match(f['xl/styles.xml'], /formatCode="hh:mm"/); s = (await one({ time: 0 }))['xl/worksheets/sheet1.xml']; assert.equal(at(s, 'B2').value, 0, 'midnight is a time'); s = (await one({ date: '1899-05-01' }))['xl/worksheets/sheet1.xml']; assert.equal(at(s, 'A2').value, '1899-05-01');
});
test('long texts, many habits and empty lists', async () => {
  const text = 'word '.repeat(9999), s = shape.normalize({ ...plan, journal: { '2027-01-01': { text, mood: 5 }, '2027-01-02': { text: 'short', mood: null } } }), [j] = sheets(s, ['journal'], o); assert.equal(j.rows[0][2] + j.rows[0][3], s.journal['2027-01-01'].text); assert.ok(j.rows[0].every((x) => x.length <= 32767)); assert.deepEqual(j.rows[1], ['2027-01-02', '', 'short', '']);
  const many = { ...plan, habits: Array.from({ length: 60 }, (x, i) => ({ id: 'h' + i, name: 'H' + i, days: [], created: today, log: { [today]: 1 } })) }, x = open(await workbook(sheets(many, ['habits'], o)))['xl/worksheets/sheet1.xml'], heads = cells(x).filter((c) => /^[A-Z]+1$/.test(c.at)).map((c) => c.at); assert.deepEqual([heads.length, heads[25], heads[26], heads[52], heads[60]], [61, 'Z1', 'AA1', 'BA1', 'BI1']);
  const empty = open(await workbook(sheets(shape.blank(), LISTS, o))); assert.equal(Object.keys(empty).length, LISTS.length + 5); assert.ok(Object.values(empty).every((t) => !/undefined|NaN|null/.test(t)));
});
