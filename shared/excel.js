/* Lists for Excel: what is on each sheet, and the file itself. An Excel file is a zip with a few text files in it, so no extra package is needed.
   Days, times and amounts are real days, times and numbers, so Excel can sort and add them up. Words are always words, never formulas.
   No screens, no saving, no internet. */
import D from './dates.js';
import T from './workout.js';
import { FIRST, amount } from './savings.js';
import { areaOf } from './tasks.js';
import { SLOTS } from './diet.js';
import { amountOn, forGoal } from './habits.js';
import { PARTS, shownIn, unitOf } from './body.js';
import { catName } from './money.js';
import { ASK, MOST } from './review.js';

export const MOODS = ['Rough', 'Low', 'Okay', 'Good', 'Great'];
const LONGEST = 32000;   /* Excel holds 32,767 letters in one cell */
const col = (title, kind = 'text') => ({ title, kind }), used = (rows, i) => rows.some((r) => r[i] !== '' && r[i] != null);
/* leaves out the columns at the end that nobody uses. fixed: how many always stay */
function trim(columns, rows, fixed) { const keep = columns.map((c, i) => i < fixed || used(rows, i)); return { columns: columns.filter((c, i) => keep[i]), rows: rows.map((r) => r.filter((x, i) => keep[i])) }; }

/* o: { today, weight: 'kg', dist: 'km', unit: 'ml', water(day): that day's amount as the planner shows it } */
const SHEETS = {
  tasks: ['Tasks and events', (s) => {
    const rank = (i) => i.date || '9999', rows = s.items.toSorted((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : (a.time ?? -1) - (b.time ?? -1))).map((i) => {
      const times = i.repeat ? Object.values(i.doneOn || {}).filter(Boolean).length : 0, step = (c) => (c.on ? c.text : c.text + (c.done ? ' (done)' : ''));
      return [i.date || 'Later', i.time ?? (i.part ? i.part[0].toUpperCase() + i.part.slice(1) : ''), i.title, i.dur || '', D.repeatText(i.repeat, i.date), i.repeat ? (times ? `${times} ${times === 1 ? 'time' : 'times'}` : 'No') : i.done ? 'Yes' : 'No', i.end || '', i.note || '', (i.checks || []).map(step).join('\n'), areaOf(s.own, i.area)?.name ?? '', i.due || ''];
    });
    return trim([col('Day', 'day'), col('Time', 'time'), col('Task or event'), col('Length', 'minutes'), col('Repeats'), col('Done'), col('Last day', 'day'), col('Note', 'long'), col('Steps', 'long'), col('Area'), col('Deadline', 'day')], rows, 6);
  }],
  goals: ['Goals', (s, o) => trim([col('Goal'), col('Done'), col('Month'), col('Target', 'number'), col('So far', 'number'), col('Unit'), col('Steps', 'long'), col('Why', 'long'), col('Habit')],
    s.goals.map((g) => { const did = forGoal(g, s.habits, Math.max(2027, +o.today.slice(0, 4))); return [g.title, g.done ? 'Yes' : 'No', g.month ? D.MONTH_NAMES[g.month - 1] : '', g.target?.n ?? '', did ? did.n : g.target ? g.target.have : '', g.target?.unit ?? (did?.adds ? did.h.amount.unit : did ? 'times' : ''), g.steps.map((x) => x.text + (x.done ? ' (done)' : '')).join('\n'), g.why, did?.h.name ?? '']; }), 2)],
  /* a column for each habit and a 1 for each tick, or the amount of that day, so Excel can add them up */
  habits: ['Habits', (s, o) => {
    const days = s.habits.flatMap((h) => Object.keys({ ...h.log, ...h.part }).filter((d) => h.log[d] || h.part?.[d])), rows = []; if (days.length) { const last = days.reduce((a, b) => (a > b ? a : b), o.today); for (let d = days.reduce((a, b) => (a < b ? a : b)); d <= last; d = D.addDays(d, 1)) rows.push([d, ...s.habits.map((h) => (h.amount ? amountOn(h, d) || '' : h.log[d] ? 1 : ''))]); }
    return { columns: [col('Day', 'day'), ...s.habits.map((h) => col(h.amount?.unit ? `${h.name} (${h.amount.unit})` : h.name, 'number'))], rows };
  }],
  water: ['Water', (s, o) => ({ columns: [col('Day', 'day'), col(`Water (${o.unit})`, 'number')], rows: Object.keys(s.water).sort().map((d) => [d, o.water(d)]) })],
  /* one line for each set */
  workouts: ['Workouts', (s, o) => trim([col('Day', 'day'), col('Workout'), col('Exercise'), col('Set', 'number'), col(`Weight (${o.weight})`, 'number'), col('Reps', 'number'), col('Time', 'seconds'), col(`Distance (${o.dist})`, 'number')],
    s.workout.sessions.toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.at - b.at)).flatMap((x) => { const n = {}; return x.sets.length ? x.sets.map((y) => [x.date, x.name, T.ex(s.workout, y.ex).name, (n[y.ex] = (n[y.ex] || 0) + 1), T.weightIn(y, o.weight) ?? '', y.r ?? '', y.sec ?? '', T.distIn(y, o.dist) ?? '']) : [[x.date, x.name, '', '', '', '', '', '']]; }), 4)],
  focus: ['Focus time', (s) => ({ columns: [col('Day', 'day'), col('Ended', 'time'), col('Minutes', 'number'), col('Working on')], rows: s.focus.sessions.toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.at - b.at)).map((x) => { const end = D.at(new Date(x.at)); return [x.date, end.today === x.date ? end.clockMin : '', x.minutes, x.label]; }) })],
  /* every day of the challenge until today, so the ones that are owed can be found too */
  savings: ['Savings', (s, o) => { const rows = []; for (let d = FIRST; d <= o.today; d = D.addDays(d, 1)) rows.push([d, amount(d), s.savings[d] ? 'Yes' : 'No', s.savings[d]?.on ?? '']); return { columns: [col('Day', 'day'), col('Amount (\u20b9)', 'number'), col('Saved'), col('Saved on', 'day')], rows }; }],
  /* one line for each meal */
  diet: ['Meals', (s) => trim([col('Day', 'day'), col('Meal'), col('Food'), col('kcal', 'number'), col('Protein (g)', 'number'), col('Eaten')], Object.keys(s.diet).sort().flatMap((d) => [...SLOTS.filter((x) => s.diet[d].meals[x.id]).map((x) => [x.name, s.diet[d].meals[x.id]]), ...s.diet[d].more.map((x) => ['Extra', x])].map(([n, x]) => [d, n, x.name + (x.bread ? `, with ${x.bread}` : ''), x.kcal ?? '', x.protein ?? '', x.eaten ? 'Yes' : 'No'])), 6)],
  body: ['Weight', (s, o) => { const p = { weight: o.weight, dist: o.dist }; return trim([col('Day', 'day'), ...PARTS.map((x) => col(`${x.name} (${unitOf(x.id, p)})`, 'number'))], Object.keys(s.body).sort().map((d) => [d, ...PARTS.map((x) => shownIn(x.id, s.body[d][x.id], p) ?? '')]), 2); }],
  money: ['Money', (s) => trim([col('Day', 'day'), col('What'), col('Category'), col('Spent (\u20b9)', 'number'), col('Income (\u20b9)', 'number')], s.money.toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).map((x) => [x.date, x.what, x.in ? '' : catName(s.own, x.cat), x.in ? '' : x.amount, x.in ? x.amount : '']), 4)],
  /* one line each time something was put aside for a goal, or taken out again */
  pots: ['Savings goals', (s) => ({ columns: [col('Goal'), col('Target (\u20b9)', 'number'), col('Day', 'day'), col('Put aside (\u20b9)', 'number')], rows: s.pots.flatMap((p) => (p.puts.length ? p.puts.toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).map((x) => [p.name, p.target, x.date, x.n]) : [[p.name, p.target, '', '']])) })],
  /* what was written about each week */
  reviews: ['Weekly reviews', (s) => ({ columns: [col('Week from', 'day'), ...[...ASK, MOST].map((q) => col(q, 'long'))], rows: Object.keys(s.reviews).filter((k) => D.isDateStr(k) && (s.reviews[k].a || s.reviews[k].most)).sort().map((k) => [k, ...ASK.map((q, i) => s.reviews[k].a?.[i] || ''), s.reviews[k].most || '']) })],
  journal: ['Journal', (s) => trim([col('Day', 'day'), col('Mood'), col('Text', 'long'), col('The rest of the text', 'long')], Object.keys(s.journal).sort().map((d) => { const x = s.journal[d]; return [d, x.mood ? MOODS[x.mood - 1] : '', x.text.slice(0, LONGEST), x.text.slice(LONGEST)]; }), 3)],
};
export const LISTS = Object.keys(SHEETS);
export const sheets = (state, names, o) => LISTS.filter((k) => names.includes(k)).map((k) => { const [name, make] = SHEETS[k]; return { name, ...make(state, o) }; });

/* ---- the file ---- */
/* letters that no such file may hold go, and Excel's own way of writing odd letters, _x0041_, stays what was typed */
const words = (t) => String(t).toWellFormed().replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').replace(/_x(?=[0-9a-f]{4}_)/gi, '_x005F_x').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const letters = (i) => (i < 26 ? '' : letters(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));
const STYLE = { head: 1, day: 2, time: 3, minutes: 4, seconds: 5, long: 6, text: 0, number: 0 }, SAFE = 7, HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PACK = 'http://schemas.openxmlformats.org/package/2006';
/* days since the day Excel counts from. Its calendar is wrong before March 1900, so older days stay words */
const dayNumber = (d) => (D.isDateStr(d) && d >= '1900-03-01' ? D.diffDays('1899-12-30', d) : null);

function cell(at, value, kind) {
  if (value === '' || value == null) return ''; let n = null; if (kind === 'day') n = dayNumber(value); else if (typeof value === 'number') n = kind === 'time' ? value / 1440 : kind === 'seconds' ? value / 86400 : value;
  if (n != null && Number.isFinite(n)) return `<c r="${at}" s="${STYLE[kind]}"><v>${n}</v></c>`;
  /* words that start like a formula also stay words when the cell is changed in Excel */
  const s = kind === 'head' ? 1 : (kind === 'long' ? STYLE.long : 0) + (/^[=+\-@\t]/.test(value) ? SAFE : 0); return `<c r="${at}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${words(value)}</t></is></c>`;
}
const shown = { day: () => 10, time: () => 8, minutes: () => 7, seconds: () => 7 };
function sheetText({ columns, rows }) {
  const wide = columns.map((c, i) => Math.min(60, 3 + rows.slice(0, 1000).reduce((n, r) => Math.max(n, shown[c.kind]?.() ?? Math.max(...String(r[i] ?? '').split('\n').map((l) => l.length))), c.title.length + 2))), line = (n, cells) => `<row r="${n}">${cells.join('')}</row>`;
  return HEAD + `<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${wide.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>`
    + line(1, columns.map((c, i) => cell(letters(i) + 1, c.title, 'head'))) + rows.map((r, k) => line(k + 2, r.map((x, i) => cell(letters(i) + (k + 2), x, columns[i].kind)))).join('') + `</sheetData>${rows.length ? `<autoFilter ref="A1:${letters(columns.length - 1)}${rows.length + 1}"/>` : ''}</worksheet>`;
}
function styles(clock) {
  const x = (n, more = '', inside = '') => `<xf numFmtId="${n}" fontId="0" fillId="0" borderId="0" xfId="0"${n ? ' applyNumberFormat="1"' : ''}${more}${inside ? ` applyAlignment="1">${inside}</xf>` : '/>'}`, top = '<alignment vertical="top" wrapText="1"/>';
  return HEAD + `<styleSheet xmlns="${MAIN}"><numFmts count="4"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="165" formatCode="${clock === 24 ? 'hh:mm' : 'h:mm\\ AM/PM'}"/><numFmt numFmtId="166" formatCode="0&quot; min&quot;"/><numFmt numFmtId="167" formatCode="[m]:ss"/></numFmts>`
    + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF1F5"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + `<cellXfs count="14">${x(0)}<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>${x(164)}${x(165)}${x(166)}${x(167)}${x(0, '', top)}${x(0, ' quotePrefix="1"').repeat(6)}${x(0, ' quotePrefix="1"', top)}</cellXfs></styleSheet>`;
}
const TABLE = Uint32Array.from({ length: 256 }, (x, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; }), checksum = (b) => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const squeeze = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
/* files: [name, text]. The zip as it has been since 1989: each file, then a list of them all */
async function zip(files) {
  const parts = [], list = []; let at = 0; const add = (to, b) => { to.push(b); return b.length; }, numbers = (...x) => { const b = new DataView(new ArrayBuffer(x.reduce((n, [, size]) => n + size, 0))); let p = 0; for (const [v, size] of x) { if (size === 2) b.setUint16(p, v, true); else b.setUint32(p, v, true); p += size; } return new Uint8Array(b.buffer); };
  for (const [name, text] of files) {
    const n = new TextEncoder().encode(name), raw = new TextEncoder().encode(text), small = await squeeze(raw), about = [[20, 2], [0x800, 2], [8, 2], [0, 2], [0x21, 2], [checksum(raw), 4], [small.length, 4], [raw.length, 4], [n.length, 2], [0, 2]], start = at;
    at += add(parts, numbers([0x04034b50, 4], ...about)) + add(parts, n) + add(parts, small); add(list, numbers([0x02014b50, 4], [20, 2], ...about, [0, 2], [0, 2], [0, 2], [0, 4], [start, 4])); add(list, n);
  }
  const size = list.reduce((n, b) => n + b.length, 0); return new Uint8Array(await new Blob([...parts, ...list, numbers([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2])]).arrayBuffer());
}
/* pages: what sheets() gives. clock: 12 or 24 */
export function workbook(pages, { clock = 12 } = {}) {
  const each = (f) => pages.map((p, i) => f(p, i + 1)).join(''), type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  return zip([
    ['[Content_Types].xml', HEAD + `<Types xmlns="${PACK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/>${each((p, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${type}worksheet+xml"/>`)}</Types>`],
    ['_rels/.rels', HEAD + `<Relationships xmlns="${PACK}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', HEAD + `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${each((p, n) => `<sheet name="${words(p.name)}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', HEAD + `<Relationships xmlns="${PACK}/relationships">${each((p, n) => `<Relationship Id="rId${n}" Type="${REL}/worksheet" Target="worksheets/sheet${n}.xml"/>`)}<Relationship Id="rId${pages.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', styles(clock)], ...pages.map((p, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetText(p)]),
  ]);
}
