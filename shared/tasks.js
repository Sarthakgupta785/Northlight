/* What the planner knows about tasks beyond the original: life areas, deadlines, and carrying over what was left. No screens, no saving, no internet.
   Everything here is optional. A task without any of it is exactly what it was before. */
import D from './dates.js';

/* ---- life areas: the five to start with. own.areas holds the person's own list as soon as it is changed ---- */
export const AREAS = [['study', 'Study'], ['career', 'Career'], ['business', 'Business'], ['fitness', 'Fitness'], ['personal', 'Personal']].map(([id, name]) => ({ id, name }));
export const areas = (own) => (Array.isArray(own?.areas) ? own.areas : AREAS);
export const areaOf = (own, id) => (id ? areas(own).find((a) => a.id === id) || null : null);
/* one area at a time. show: an area's id, '' for the things without one, null for everything. An area that was removed counts as none */
export const inArea = (item, show, own) => show == null || (show === '' ? !areaOf(own, item.area) : item.area === show);

/* ---- deadlines: the last day something can be done, apart from the day it is planned for ---- */
export const SOON = 3;   /* days before it, from when it warns */
/* null without a deadline. left: days until it. short: time is running short. after: it is planned for after its deadline */
export function deadline(item, today) {
  if (!item.due || item.repeat) return null; const left = D.diffDays(today, item.due), after = !item.done && !!item.date && (item.end || item.date) > item.due;
  return { day: item.due, at: item.dueAt ?? null, left, late: left < 0 && !item.done, short: !item.done && (left <= SOON || after), after };
}
/* "due today", "due Friday", "due January 20", "was due Monday" */
export function dueWords(d, today, clock) {
  const p = D.parts(d.day), n = d.left, far = `${D.MONTH_SHORT[p.m - 1]} ${p.d}${p.y === +today.slice(0, 4) ? '' : ', ' + p.y}`, day = n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : Math.abs(n) < 7 ? D.DAY_NAMES[D.dow(d.day)] : far;
  return `${n < 0 ? 'was due' : 'due'} ${day}${d.at == null ? '' : ', ' + D.fmtTime(d.at, clock)}`;
}
/* what needs a look now, the most urgent first */
export const running = (items, today) => items.filter((x) => !x.done && deadline(x, today)?.short).sort((a, b) => (a.due === b.due ? (a.dueAt ?? 1440) - (b.dueAt ?? 1440) : a.due < b.due ? -1 : 1));

/* ---- carrying over ---- */
export const OFTEN = 3;
/* counts a move: something whose day had come is put on a later day. Planning ahead does not count, nor do calendar events */
export function pushed(item, to, today) { if (item.repeat || item.done || item.cal || !item.date || !to || to <= item.date || to < today || item.date > today) return; item.moved = Math.min(99, (item.moved || 0) + 1); }
/* what is left since the day the planner was last open. seen: that day; without it, yesterday. again: can simply move. often: moved three times already */
export function leftOver(items, today, seen) {
  if (seen && seen >= today) return { again: [], often: [], older: 0 }; const since = seen || D.addDays(today, -1), last = (x) => x.end || x.date;
  const open = items.filter((x) => x.date && !x.repeat && !x.done && !x.cal && last(x) < today).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time ?? 1440) - (b.time ?? 1440))), fresh = open.filter((x) => last(x) >= since);
  return { again: fresh.filter((x) => (x.moved || 0) < OFTEN), often: fresh.filter((x) => (x.moved || 0) >= OFTEN), older: open.length - fresh.length };
}
/* smaller tasks in place of a big one: the first is for today, the others wait in Later. Area, deadline and note go along */
export function smaller(item, lines, today, uid) {
  return lines.map((t) => t.trim()).filter(Boolean).slice(0, 50).map((title, i) => { const x = { id: uid(), title: title.slice(0, 500), date: i ? null : today, time: null, dur: null, done: false }; for (const k of ['area', 'due', 'dueAt']) if (item[k] != null) x[k] = item[k]; if (!i && item.note) x.note = item.note; return x; });
}

/* ---- in a sentence: "essay due friday #study". Both are taken out before the sentence is read, and put back on what it says.
   read: reads a sentence. mine: the person's areas. later: a deadline and no day means no day yet, unless it is today ---- */
const PROBE = 'zzq', MARK = (i) => '#due' + 'abcdefghij'[i], DUE = /(?<!\b(?:the|an?|its?|my|your|our|their|this|that))(\s*[,;]\s*|\s+)(?:(?:which|that)\s+)?(?:(?:is|are)\s+)?(?:due|deadline)\s*:?\s+(?:(?:date|day|is)\s+)*(\S[^,;\n]*)/i;
/* the longest run of words that is only a day, or a day and an hour. "due diligence call" is not one */
function dayIn(words, read) {
  const list = words.trim().split(/\s+/); for (let n = Math.min(6, list.length); n; n--) {
    const said = list.slice(0, n).join(' '); if (/^(?:and|then|at|on|by|in)$/i.test(list[n - 1])) continue; const got = read(`${PROBE} ${said}`), x = got[0];
    if (got.length === 1 && x.kind === 'item' && x.title.toLowerCase() === PROBE && x.date && !x.repeat && !x.end && !x.part && !x.month && (x.said.date || x.said.time)) return { said, due: x.date, at: x.said.time ? x.time : null };
  } return null;
}
export function readMore(text, read, mine, later) {
  const areaFor = (w) => { const name = (a) => a.name.toLowerCase().replace(/\s+/g, ''), k = w.toLowerCase(), some = mine.filter((a) => name(a).startsWith(k)); return mine.find((a) => name(a) === k) || (k.length > 1 && some.length === 1 ? some[0] : null); };
  /* "essay, #study" is one thing */
  const found = [], marks = []; let t = String(text).replace(/\s*[,;]\s*#([\p{L}\p{N}_-]+)(?=\s*(?:[,;]|$))/gu, (all, w) => (areaFor(w) ? ' #' + w : all));
  for (let from = 0; found.length < 10;) {
    const m = DUE.exec(t.slice(from)); if (!m) break; const start = from + m.index, words = start + m[0].length - m[2].length, d = dayIn(m[2], read); if (!d) { from = words; continue; }
    const end = words + t.slice(words).indexOf(d.said.split(/\s+/)[0]) + lengthOf(t.slice(words), d.said); marks.push([MARK(found.length), t.slice(start, end)]); t = `${t.slice(0, start)} ${MARK(found.length)}${t.slice(end)}`; found.push(d); from = start + 6;
  }
  const back = (s) => marks.reduce((x, [k, was]) => x.split(' ' + k).join(was), s);
  return read(t).map((x) => {
    if (marks.length) { x.text = back(x.text); if (x.name) x.name = back(x.name); } if (x.kind !== 'item') return x;
    const clean = (s) => { let y = s.replace(/\s*#due([a-j])\b/g, (all, k) => { const d = found['abcdefghij'.indexOf(k)]; if (d) { x.due = d.due; x.dueAt = d.at; } return ''; }).replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (all, a, w) => { const area = areaFor(w); if (!area) return all; x.area = area.id; return a; }); if (y === s) return s; y = y.replace(/\s{2,}/g, ' ').trim(); return y.charAt(0).toUpperCase() + y.slice(1); };
    const title = clean(x.title); if (!title) { delete x.due; delete x.dueAt; delete x.area; x.title = back(x.title); return x; } x.title = title;
    for (const k of ['asName', 'short']) if (x[k]) x[k] = clean(x[k]); if (x.maybe) x.maybe.title = clean(x.maybe.title);
    if (x.due && (x.repeat || x.asHabit)) { delete x.due; delete x.dueAt; } if (x.due && later && !x.said.date && !x.said.time && !x.part && !x.end && x.due > x.date) x.date = null;
    return x;
  });
}
/* how many letters of a text these words take, whatever spaces are between them */
function lengthOf(text, said) { const words = said.split(/\s+/); let at = 0, i = 0; while (i < words.length) { at = text.indexOf(words[i], at) + words[i].length; i++; } return at - text.indexOf(words[0]); }
