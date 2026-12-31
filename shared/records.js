/* What the planner remembers, seen as separate records: one task, one habit, one day of water, one journal entry.
   follow() watches a change and notes only the records it touches, so saving takes the same moment after ten years,
   and Undo puts back exactly those records and nothing else. No screens, no saving, no internet. */

/* where each kind lives. A list keeps its order; a map has one record a day; the rest are single records */
const LISTS = { items: ['items'], goals: ['goals'], habits: ['habits'], money: ['money'], pots: ['pots'], sessions: ['focus', 'sessions'], 'w.exercises': ['workout', 'exercises'], 'w.plans': ['workout', 'plans'], 'w.sessions': ['workout', 'sessions'] };
const MAPS = { water: ['water'], journal: ['journal'], savings: ['savings'], diet: ['diet'], days: ['days'], body: ['body'], reviews: ['reviews'] };
const ONES = { profile: ['profile'], own: ['own'], active: ['focus', 'active'], 'w.week': ['workout', 'week'], 'w.dates': ['workout', 'dates'], 'w.rests': ['workout', 'rests'], 'w.timer': ['workout', 'timer'] };
const KIND = Object.fromEntries(Object.entries({ ...LISTS, ...MAPS, ...ONES }).map(([kind, path]) => [path.join('/'), kind]));
/* an older version must leave alone what a newer one keeps here, or going back a version would lose it */
export const known = (kind) => !!(LISTS[kind] || MAPS[kind] || ONES[kind]);
const at = (state, path) => path.reduce((x, k) => x[k], state);
const put = (state, path, value) => { at(state, path.slice(0, -1))[path.at(-1)] = value; };
const thing = (x) => x !== null && typeof x === 'object';

/* the whole planner as rows for the data file, and back. places: kind -> id -> a number that keeps the order */
export function split(state) {
  const rows = [], places = {};
  for (const [kind, path] of Object.entries(LISTS)) { places[kind] = new Map(); at(state, path).forEach((x, i) => { places[kind].set(x.id, i + 1); rows.push({ kind, id: x.id, pos: i + 1, data: JSON.stringify(x) }); }); }
  for (const [kind, path] of Object.entries(MAPS)) { places[kind] = new Map(); Object.entries(at(state, path)).forEach(([day, x], i) => { places[kind].set(day, i + 1); rows.push({ kind, id: day, pos: i + 1, data: JSON.stringify(x) }); }); }
  for (const [kind, path] of Object.entries(ONES)) rows.push({ kind, id: '', pos: 0, data: JSON.stringify(at(state, path) ?? null) });
  return { rows, places };
}
/* list: [kind, id, pos, value] for each row, in the order of pos */
export function join(list) {
  const state = { focus: {}, workout: {} }, places = {};
  for (const [kind, path] of Object.entries(LISTS)) { put(state, path, []); places[kind] = new Map(); } for (const [kind, path] of Object.entries(MAPS)) { put(state, path, {}); places[kind] = new Map(); }
  for (const [kind, id, pos, value] of list) {
    if (LISTS[kind]) { at(state, LISTS[kind]).push(value); places[kind].set(id, pos); } else if (MAPS[kind]) { at(state, MAPS[kind])[id] = value; places[kind].set(id, pos); } else if (ONES[kind]) put(state, ONES[kind], value);
  }
  return { state, places };
}
/* puts rows that another window saved into this state, so nothing has to be read again. Lists keep the order of their numbers */
export function merge(state, places, rows) {
  const mixed = new Set();
  for (const { kind, id, pos, data } of rows) {
    const x = data === undefined ? undefined : JSON.parse(data), where = places[kind]; if (ONES[kind]) { put(state, ONES[kind], x); continue; }
    if (MAPS[kind]) { const days = at(state, MAPS[kind]); if (x === undefined) { delete days[id]; where.delete(id); } else { days[id] = x; where.set(id, pos); } continue; }
    const list = at(state, LISTS[kind]), i = where.has(id) ? list.findIndex((y) => y.id === id) : -1;
    if (x === undefined) { if (i >= 0) list.splice(i, 1); where.delete(id); continue; }
    if (i >= 0) { list[i] = x; if (where.get(id) !== pos) mixed.add(kind); } else { if (list.length && where.get(list.at(-1).id) > pos) mixed.add(kind); list.push(x); }
    where.set(id, pos);
  }
  for (const kind of mixed) { const where = places[kind]; at(state, LISTS[kind]).sort((a, b) => where.get(a.id) - where.get(b.id)); }
}
/* two things in one list never share an id, or one would be saved over the other. A second one gets its own */
export function separate(state) {
  for (const path of Object.values(LISTS)) { const seen = new Set(); for (const x of at(state, path)) { if (seen.has(x.id)) { let n = 2; while (seen.has(x.id + '-' + n)) n++; x.id += '-' + n; } seen.add(x.id); } }
  return state;
}

const plainOf = new WeakMap();   /* a watched stand-in -> the real thing */
export const plain = (x) => (thing(x) && plainOf.get(x)) || x;

export function follow(state) {
  const watched = new WeakMap();   /* the real thing -> its stand-in during this change */
  const records = new Map(), lists = new Map(), days = new Map(), ones = new Map();   /* what each touched thing was before */
  /* something new is stored without any stand-ins inside it */
  function clean(x, seen = new Set()) {
    const real = plain(x); if (real !== x || !thing(x) || seen.has(x)) return real;
    seen.add(x); for (const k of Object.keys(x)) if (thing(x[k])) { const y = clean(x[k], seen); if (y !== x[k]) x[k] = y; } return x;
  }
  function watch(real, handler) { let w = watched.get(real); if (!w) { w = new Proxy(real, handler); watched.set(real, w); plainOf.set(w, real); } return w; }
  const LOOKING = new Set(['indexOf', 'lastIndexOf', 'includes']);
  const look = (list, name) => (x, ...more) => list[name](plain(x), ...more);
  const changing = (before) => ({ set(t, k, v) { before(k); t[k] = clean(v); return true; }, deleteProperty(t, k) { before(k); delete t[k]; return true; }, defineProperty(t, k, d) { before(k); if ('value' in d) d = { ...d, value: clean(d.value) }; return Reflect.defineProperty(t, k, d); } });
  /* anything inside one record: whatever changes in there, the record is noted first */
  const inside = (note) => ({ ...changing(note), get(t, k) { const v = t[k]; if (Array.isArray(t) && LOOKING.has(k)) return look(t, k); return thing(v) ? watch(v, inside(note)) : v; } });

  const noteRecord = (kind, x) => { if (!records.has(x)) records.set(x, { kind, id: x.id, was: JSON.stringify(x) }); };
  const noteList = (kind) => { if (!lists.has(kind)) lists.set(kind, at(state, LISTS[kind]).slice()); };
  const noteDay = (kind, day) => { const key = kind + '\n' + day; if (!days.has(key)) { const x = at(state, MAPS[kind])[day]; days.set(key, x === undefined ? null : JSON.stringify(x)); } };
  const noteOne = (kind) => { if (!ones.has(kind)) ones.set(kind, JSON.stringify(at(state, ONES[kind]) ?? null)); };

  /* a long list is walked through often, so all records of a list share one watcher, and only what is inside a record gets its own */
  const recordWatchers = {}; function recordWatcher(kind) {
    const deeper = new WeakMap(), within = (t) => { let w = deeper.get(t); if (!w) deeper.set(t, w = inside(() => noteRecord(kind, t))); return w; };
    return recordWatchers[kind] ||= { get(t, k) { const v = t[k]; return thing(v) ? watch(v, within(t)) : v; }, set(t, k, v) { noteRecord(kind, t); t[k] = clean(v); return true; }, deleteProperty(t, k) { noteRecord(kind, t); delete t[k]; return true; }, defineProperty(t, k, d) { return within(t).defineProperty(t, k, d); } };
  }
  function enter(kind, v) {
    if (LISTS[kind]) { const each = recordWatcher(kind); return watch(v, { ...changing(() => noteList(kind)), get(t, k) { const x = t[k]; if (thing(x)) return watch(x, each); return LOOKING.has(k) ? look(t, k) : x; } }); }
    if (MAPS[kind]) return watch(v, { ...changing((day) => noteDay(kind, day)), get(t, day) { const x = t[day]; return thing(x) ? watch(x, inside(() => noteDay(kind, day))) : x; } });
    return thing(v) ? watch(v, inside(() => noteOne(kind))) : v;
  }
  function holder(real, path) {
    const note = (k) => { const kind = KIND[[...path, k].join('/')]; if (LISTS[kind]) noteList(kind); else if (ONES[kind]) noteOne(kind); else if (MAPS[kind]) for (const day of Object.keys(real[k])) noteDay(kind, day); else throw new Error('The planner has no place to save "' + [...path, k].join('.') + '"'); };
    return watch(real, { ...changing(note), get(t, k) { const v = t[k]; if (!thing(v)) return v; const here = [...path, k].join('/'); if (KIND[here]) return enter(KIND[here], v); return here === 'focus' || here === 'workout' ? holder(v, [k]) : v; } });
  }

  /* what really changed. notes: [name, [text before, place in its list] or null] in the way Undo wants them. rows: for the data file */
  function finish(places) {
    const notes = [], rows = [], done = new Set();
    for (const [kind, before] of lists) {
      const after = at(state, LISTS[kind]), where = places[kind]; let a = 0, z = 0;
      while (a < before.length && a < after.length && before[a] === after[a]) a++;
      while (z < before.length - a && z < after.length - a && before[before.length - 1 - z] === after[after.length - 1 - z]) z++;
      const old = before.slice(a, before.length - z), now = after.slice(a, after.length - z), olds = new Map(old.map((x, i) => [x.id, [x, a + i]])), nows = new Map(now.map((x) => [x.id, x])), text = new Map();
      for (const [id, [x, i]] of olds) {
        const was = records.get(x)?.was ?? JSON.stringify(x), y = nows.get(id); done.add(x);
        if (!y) { notes.push([kind, id, [was, i]]); rows.push({ kind, id }); where.delete(id); continue; }
        const is = JSON.stringify(y); done.add(y); if (is !== was) { notes.push([kind, id, [was, i]]); text.set(id, is); }
      }
      for (const x of now) if (!olds.has(x.id)) { done.add(x); notes.push([kind, x.id, null]); text.set(x.id, JSON.stringify(x)); }
      /* keep the numbers that hold the order, and give new ones where they are missing or no longer in order */
      const from = a ? where.get(before[a - 1].id) : 0, to = z ? where.get(after[after.length - z].id) : from + (now.length + 1) * 2; let last = from, ordered = true;
      for (const x of now) { const n = where.get(x.id); if (!(n > last && (!z || n < to))) { ordered = false; break; } last = n; }
      if (!ordered) {
        const gap = z ? (to - from) / (now.length + 1) : 1, all = gap < 1e-6 ? after : null;   /* no room left between two numbers: number the whole list again */
        (all || now).forEach((x, i) => { const n = all ? i + 1 : from + gap * (i + 1); if (where.get(x.id) !== n) { where.set(x.id, n); if (!text.has(x.id)) text.set(x.id, JSON.stringify(x)); } });
      }
      for (const [id, data] of text) rows.push({ kind, id, pos: where.get(id), data });
    }
    for (const [x, { kind, id, was }] of records) {
      if (done.has(x)) continue; const list = lists.get(kind) || at(state, LISTS[kind]), i = list.indexOf(x), is = JSON.stringify(x);
      if (i < 0 || is === was) continue; notes.push([kind, id, [was, i]]); rows.push({ kind, id, pos: places[kind].get(id), data: is });
    }
    for (const [key, was] of days) { const [kind, day] = key.split('\n'), x = at(state, MAPS[kind])[day], is = x === undefined ? null : JSON.stringify(x); if (is === was) continue; notes.push([kind, day, was === null ? null : [was, 0]]);
      const where = places[kind]; if (is === null) { where.delete(day); rows.push({ kind, id: day }); continue; }
      if (!where.has(day)) { let last = 0; for (const n of where.values()) if (n > last) last = n; where.set(day, last + 1); } rows.push({ kind, id: day, pos: where.get(day), data: is }); }
    for (const [kind, was] of ones) { const is = JSON.stringify(at(state, ONES[kind]) ?? null); if (is !== was) { notes.push([kind, '', [was, 0]]); rows.push({ kind, id: '', pos: 0, data: is }); } }
    return { notes, rows };
  }
  /* the change failed halfway: leave everything as it was */
  function takeBack() {
    for (const [kind, was] of lists) put(state, LISTS[kind], was);
    for (const [x, { was }] of records) { for (const k of Object.keys(x)) delete x[k]; Object.assign(x, JSON.parse(was)); }
    for (const [key, was] of days) { const [kind, day] = key.split('\n'), map = at(state, MAPS[kind]); if (was === null) delete map[day]; else map[day] = JSON.parse(was); }
    for (const [kind, was] of ones) put(state, ONES[kind], JSON.parse(was));
  }
  return { state: holder(state, []), finish, takeBack };
}
