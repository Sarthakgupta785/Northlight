/* Every place where a part that was moved from the original differs from it on purpose, with the reason.
   Each entry is [why, the original's text, the new text]. A check makes sure there are no other differences.
   node tools/changes.mjs writes the parts again: the original's text with these changes and nothing else. */
import fs from 'node:fs';
import { scripts } from '../checks/original.mjs';

/* a longer piece of the original, from one text up to another (not included) */
function piece(part, from, to) { const s = scripts[part], a = s.indexOf(from), b = s.indexOf(to, a); if (a < 0 || b < 0 || s.indexOf(from, a + 1) >= 0) throw new Error('piece not found: ' + from); return s.slice(a, b); }

/* ---- step 11: undo, storage and reminders ---- */
const UNDO = `  /* ---- every change can be taken back. The store notes exactly which saved things a step touched, and this returns
     a function that puts only those back, so nothing done since is lost. ---- */
  function change(fn) {
    var undo = null;
    S.change(fn, { noted: function (notes) {
      /* a running focus timer is not part of Undo; stopping it has its own way back */
      var diff = notes.filter(function (d) { return d[0] !== 'active'; }).sort(function (x, y) { return (x[2] ? x[2][1] : 0) - (y[2] ? y[2][1] : 0); });
      if (!diff.length) return;
      undo = function () {
        S.change(function (s2) {
          diff.forEach(function (d) {
            var kind = d[0], id = d[1], was = d[2], list, all, i, pos = -1;
            if (kind === 'own') { s2.own = JSON.parse(was[0]); return; }
            if (kind === 'savings' || kind === 'diet' || kind === 'days' || kind === 'body' || kind === 'reviews') { if (was) s2[kind][id] = JSON.parse(was[0]); else delete s2[kind][id]; return; }
`;
const BLOCKED = `    if (st.problem === 'blocked') msg = 'This browser is blocking saved data, so the planner forgets everything when this tab closes.';\n`;

/* ---- step 12: your day runs until 6:00 AM (Product Specification, decision 1) ---- */
const LIVING = `  /* A day runs until 6:00 AM: at 1 AM it is still yesterday, 25 hours in. today and nowMin are the day being lived.
     clockDay and clockMin are what the clock on the wall says, for things with an hour. From 6:00 AM on they are the same. */
  var TURN = 360;
  function at(now) {
    var day = fromDate(now), min = now.getHours() * 60 + now.getMinutes(), night = min < TURN;
    return { today: night ? addDays(day, -1) : day, nowMin: night ? min + 1440 : min, clockDay: day, clockMin: min };
  }
`;
const DAY = {
  'shared/dates.js': [
    ['the day that is being lived', '  function startOfWeek(s, weekStart)', LIVING + '  function startOfWeek(s, weekStart)'],
    ['the same: for the others to use', '    occursOn: occursOn,', '    at: at, occursOn: occursOn,'],
  ],
  'shared/sentence.js': [
    ['words about days follow the day being lived', 'var now = opts.now || new Date(), today = D.fromDate(now), m = M.mend(text);', 'var now = opts.now || new Date(), c = D.at(now), today = c.today, m = M.mend(text);'],
    ['the same', 'var ctx = { today: today, nowMin: now.getHours() * 60 + now.getMinutes(), defaultDate:', 'var ctx = { today: today, nowMin: c.nowMin, defaultDate:'],
    ['an hour with no other day means the clock on the wall: at 1 AM, "call mom at 9am" is this coming morning', 'var today = ctx.today, nowMin = ctx.nowMin;\n', 'var today = ctx.today, nowMin = ctx.nowMin, small = nowMin >= 1440, clockDay = small ? D.addDays(today, 1) : today, clockMin = nowMin % 1440, saidToday = false;\n'],
    ['the same: "today at 9"', "setDate(D.addDays(today, w === 'today' ? 0 : w === 'yesterday' ? -1 : 1), m); })", "setDate(D.addDays(today, w === 'today' ? 0 : w === 'yesterday' ? -1 : 1), m); saidToday = w === 'today'; })"],
    ['the same: morning and evening words', 'roll: isToday && !fixedDay && ht < nowMin ? 1 : 0 }; }', 'roll: isToday && !fixedDay && ht < clockMin ? 1 : 0 }; }'],
    ['the same: working hours', 'roll: isToday && !fixedDay && am < nowMin ? 1 : 0 };', 'roll: isToday && !fixedDay && am < clockMin ? 1 : 0 };'],
    ['the same: hours without am or pm', 'if ((a.h >= 7 || (a.h >= 5 && nowMin >= 240)) && am >= nowMin) return { t: am };\n        if (pm >= nowMin) return { t: pm };', 'if ((a.h >= 7 || (a.h >= 5 && clockMin >= 240)) && am >= clockMin) return { t: am };\n        if (pm >= clockMin) return { t: pm };'],
    ['the same: "today and friday at 9"', "if (el.w === 'today') return today;", "if (el.w === 'today') return t != null || a ? clockDay : today;"],
    ['the same: a weekday whose hour has just gone by', '      if (diff) return D.addDays(today, diff);\n', '      if (diff) { var wd = D.addDays(today, diff); return small && wd === clockDay && (t != null ? t : a ? pick(a, true, true).t : 1440) < clockMin ? D.addDays(wd, 7) : wd; }\n'],
    ['the same: which day the hour is on', 'c = pick(amb, !plain && d === today, fixed);', 'c = pick(amb, !plain && d === clockDay, fixed);'],
    ['the same: things that repeat start with the coming hour', 'var anchor = explicit ? date : pending ? dayFor(pending, null, null) : today, until =', 'var hour = time != null || amb, anchor = explicit ? (saidToday && hour ? clockDay : date) : pending ? dayFor(pending, null, null) : hour ? clockDay : today, until ='],
    ['the same: every midnight', 'if (midnight && !explicit && !pending && anchor === today) anchor = D.addDays(today, 1);', 'if (midnight && !explicit && !pending && anchor === clockDay) anchor = D.addDays(clockDay, 1);'],
    ['the same: "today", "tonight" and no day at all', "      if (explicit) d0 = date;\n", "      if (small && (time != null || amb) && (saidToday || tonight || thisPart)) d0 = clockDay;\n      else if (explicit) d0 = date;\n"],
    ['the same', "else { d0 = ctx.defaultDate; fixed = false; }", "else { d0 = small && (time != null || amb) && ctx.defaultDate === today ? clockDay : ctx.defaultDate; fixed = false; }"],
  ],
  'shared/shape.js': [
    ['the week starts on Monday. Settings can still change it', 'weekStart: d.weekStart, clock: d.clock', 'weekStart: 1, clock: d.clock'],
    ['the person\u2019s own lists, life areas and deadlines (shared/own.js)', "import train from './workout.js';\n", "import train from './workout.js';\nimport { cleanOwn, cleanItem, cleanLived, cleanHabitMore } from './own.js';\nimport { cleanDay } from './diet.js';\nimport { clean as cleanBody } from './body.js';\nimport { cleanMoney, cleanPots } from './money.js';\nimport { cleanReviews } from './review.js';\n"],
    ['a goal that adds up what a habit did (shared/habits.js)', "      o.marks = dateMap(g.marks, function (v) { return v ? 1 : null; });\n", "      o.marks = dateMap(g.marks, function (v) { return v ? 1 : null; }); if (g.adds && o.habitId) o.adds = true;\n"],
    ['when a habit reminds (shared/reminders.js)', "      return { id: String(h.id), name: str(h.name, 200), days: arr(h.days)", "      return cleanHabitMore(h, { id: String(h.id), name: str(h.name, 200), days: arr(h.days)"],
    ['the same: its end', "log: dateMap(h.log, function (v) { return v ? 1 : null; }) };", "log: dateMap(h.log, function (v) { return v ? 1 : null; }) });"],
    ['the same: the extra parts of a task', "      if (x.uid) it.uid = str(x.uid, 300);\n", "      if (x.uid) it.uid = str(x.uid, 300);\n      cleanItem(x, it);\n"],
    ['the savings challenge (shared/savings.js)', 'journal: {}, workout: WP.train.blank()', 'journal: {}, savings: {}, diet: {}, days: {}, body: {}, money: [], pots: [], reviews: {}, own: {}, workout: WP.train.blank()'],
    ['the same: repaired when it is loaded', "    b.journal = dateMap(d.journal, function (e) {", "    var kept = obj(d.savings);\n    Object.keys(kept).forEach(function (k) { var on = obj(kept[k]).on; if (D.isDateStr(k) && k >= '2027-01-01' && kept[k]) b.savings[k] = { on: D.isDateStr(on) && on > k ? on : k }; });\n    b.diet = dateMap(d.diet, cleanDay);\n    b.days = dateMap(d.days, cleanLived);\n    b.body = dateMap(d.body, cleanBody);\n    b.money = cleanMoney(d.money);\n    b.pots = cleanPots(d.pots);\n    b.reviews = cleanReviews(d.reviews);\n    b.own = cleanOwn(d.own);\n    b.journal = dateMap(d.journal, function (e) {"],
    ['your day runs until 6:00 AM: a habit with no first day', "days: arr(h.days).filter(function (x) { return x >= 0 && x <= 6; }), created: D.isDateStr(h.created) ? h.created : D.fromDate(new Date())", "days: arr(h.days).filter(function (x) { return x >= 0 && x <= 6; }), created: D.isDateStr(h.created) ? h.created : D.at(new Date()).today"],
  ],
  'shared/commands.js': [
    ['"skip gym later" crashed when gym repeats. Now it reads the same as for a gym that does not repeat', 'd = when && when.said.date ? (D.occursOn(it, when.date) ? when.date : null)', 'd = when && when.said.date ? (when.date && D.occursOn(it, when.date) ? when.date : null)'],
    ['commands too: words about days follow the day being lived, hours follow the clock', 'var now = opts.now || new Date(), ctx = { now: now, today: D.fromDate(now), nowMin: now.getHours() * 60 + now.getMinutes(), items:', 'var now = opts.now || new Date(), c = D.at(now), ctx = { now: now, today: c.today, nowMin: c.nowMin, clockDay: c.clockDay, clockMin: c.clockMin, items:'],
    ['the same: "move gym to 7"', 'if ((o.date || ctx.today) === ctx.today && tm < ctx.nowMin && pm >= ctx.nowMin) tm = pm;', 'if ((o.date || clockDay) === clockDay && tm < clockMin && pm >= clockMin) tm = pm;'],
    ['the same', '      if (!d.saidDate && o.date < ctx.today) o.date = tm >= ctx.nowMin ? ctx.today : D.addDays(ctx.today, 1);', '      if (!d.saidDate && o.date < clockDay) o.date = tm >= clockMin ? clockDay : D.addDays(clockDay, 1);'],
    ['the same', "    if (d.saidTime) {\n      tm = d.time;\n", "    if (d.saidTime) {\n      var clockDay = ctx.clockDay || ctx.today, clockMin = ctx.clockMin == null ? ctx.nowMin : ctx.clockMin;\n      tm = d.time;\n"],
  ],
};

export const CHANGES = {
  ...DAY,
  'shell/menus.js': [
    ['a section that is switched off cannot be opened (window/screens/sections.js)', "    if (!views[view]) return;\n", "    if (!views[view]) return;\n    if (!WP.app.on(view)) { if (viewEl.firstChild) return; view = 'today'; }\n"],
    ['the same: it is not in the menu', "    go(ui.view); focus.run(); fit();\n", "    WP.app.menu(); go(ui.view); focus.run(); fit();\n"],
    ['your day runs until 6:00 AM: every screen asks here what day it is', "  function today() { return D.fromDate(new Date()); }\n  function nowMin() { var n = new Date(); return n.getHours() * 60 + n.getMinutes(); }\n", "  function clock() { return D.at(new Date()); }\n  function today() { return clock().today; }\n  function nowMin() { return clock().nowMin; }\n"],
    ['the same: the year', 'Math.max(2027, new Date().getFullYear())', 'Math.max(2027, +today().slice(0, 4))'],
    ['the same: focus after midnight counts for the evening it belongs to', 'date: D.fromDate(new Date(endAt)), minutes:', 'date: D.at(new Date(endAt)).today, minutes:'],
    ['the same: for the screens', '    today: today, nowMin: nowMin,', '    today: today, nowMin: nowMin, clock: clock,'],
    ['finding one thing among ten years of them walks through the plain list, which is far quicker', "function findItem(id, s) { var list = (s || S.get()).items, i; for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }", "function findItem(id, s) { var list = (s || S.get()).items, all = S.plain(list), i; for (i = 0; i < all.length; i++) if (all[i].id === id) return list[i]; return null; }"],
    ['the same for the things on one day', "    var out = [];\n    S.get().items.forEach(function (it, i) {\n      if (D.occursOn(it, date))", "    var out = [], all = S.get().items;\n    S.onDay(date).forEach(function (i) {\n      var it = all[i];\n      if (D.occursOn(it, date))"],
    ['the same in Undo', "            for (i = 0; i < list.length; i++) if (list[i].id === id) { pos = i; break; }\n", "            all = S.plain(list); for (i = 0; i < all.length; i++) if (all[i].id === id) { pos = i; break; }\n"],
    ['undo notes only what changed, instead of copying the whole planner twice', piece(10, '  /* ---- every change can be taken back. change()', "            if (kind.slice(0, 2) === 'w.' && !id)"), UNDO],
    ['the same, its last line', '      };\n    });\n    return undo;\n', '      };\n    } });\n    return undo;\n'],
    ['typing without a pause is saved every 5 seconds too', "live = { from: o.get() }; } live.o = o; live.text = this.value; clearTimeout(live.timer); live.timer = setTimeout(liveSave, 400);", "live = { from: o.get() }; } live.o = o; live.text = this.value; clearTimeout(live.timer); live.since = live.since || Date.now(); live.timer = setTimeout(liveSave, Math.min(400, Math.max(0, live.since + 5000 - Date.now())));"],
    ['the same: count again after saving', '    clearTimeout(live.timer);\n    var o = live.o', '    clearTimeout(live.timer); live.since = 0;\n    var o = live.o'],
    ['reminders come from the background part (background/reminders.js)', piece(10, '  /* ---- reminders: only while the planner is open ---- */', '  function notify('), '  /* ---- reminders for planned times come from the background part. This one is for the focus timer ---- */\n'],
    ['the same: the old check goes', piece(10, '  function checkReminders() {', '  /* ---- '), ''],
    ['the same: and is no longer called', '      checkReminders();\n', ''],
    ['the messages no longer speak of a browser', BLOCKED, `    if (st.problem && st.problem !== 'full') msg = 'The data file cannot be written, so your latest changes are not saved. Download a backup in Settings.';\n`],
    ['the same', "'Storage is full, so your latest changes are not saved. Download a backup in Settings.'", "'The disk is full, so your latest changes are not saved. Free some space, or download a backup in Settings.'"],
    ['the savings challenge has its own menu, after the others so their number keys stay (window/screens/savings.js)', "['journal', 'Journal']];", "['journal', 'Journal'], ['savings', 'Savings'], ['diet', 'Diet'], ['money', 'Money'], ['review', 'Review']];"],
    ['the same: marked as new', "return h('button', { type: 'button', 'data-view': m[0], title: m[1] + ' (' + (i + 1) + ')'", "return h('button', { type: 'button', 'data-new': i > 6 ? '' : null, 'data-view': m[0], title: m[1] + (i < 9 ? ' (' + (i + 1) + ')' : '')"],
    ['the same: its picture, a coin', "    settings: 'M4 7h10", "    savings: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17z M9 8h6 M9 10.7h6 M10.2 8c3.6 0 3.6 5.1 0 5.1H9.2l4.4 3.9',\n    diet: 'M6.5 3.5v5a2.6 2.6 0 0 0 5.2 0v-5 M9.1 3.5v17 M17.5 13.5v7 M17.5 13.5h-2.9c0-5.4 .9-8.7 2.9-10z',\n    money: 'M17.5 7.5V5.6a1.1 1.1 0 0 0-1.4-1.1L5 7.5 M5 7.5h13.5A1.5 1.5 0 0 1 20 9v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18V8.5a1 1 0 0 1 1-1z M20 11.5h-3.5a2 2 0 0 0 0 4H20',\n    review: 'M4 12a8 8 0 1 0 2.6-5.9 M4 4.5v3.8h3.8 M12 8v4.3l2.8 1.8',\n    settings: 'M4 7h10"],
    /* life areas, deadlines and carrying over: window/screens/tasks.js answers all of these */
    ['one area at a time: the things of a day', "      if (D.occursOn(it, date))", "      if (D.occursOn(it, date) && WP.app.task.shown(it))"],
    ['the same: Later', "filter(function (it) { return !it.date; }).map(", "filter(function (it) { return !it.date && WP.app.task.shown(it); }).map("],
    ['the same: what is left from earlier', "(it.end || it.date) < t; })\n", "(it.end || it.date) < t && WP.app.task.shown(it); })\n"],
    ['a new task keeps the area and the deadline that were said', "        s.items.push(it); r._id = id;\n", "        WP.app.task.add(it, r); s.items.push(it); r._id = id;\n"],
    ['one day of a repeating thing keeps the area when it moves', "if (it.note) copy.note = it.note; if (it.cal) copy.cal = 1;", "if (it.note) copy.note = it.note; if (it.cal) copy.cal = 1; if (it.area) copy.area = it.area; if (it.remind != null) copy.remind = it.remind;"],
    ['how often something was put off is counted', "        var by = D.diffDays(occDate || it.date, to);\n", "        WP.app.task.pushed(it, to);\n        var by = D.diffDays(occDate || it.date, to);\n"],
    ['the same: from the window of a task', "      function single(x) {\n        x.date = f.date;", "      function single(x) {\n        WP.app.task.pushed(x, f.date); x.date = f.date;"],
    ['area and deadline are saved with the rest', "        if (f.checks) x.checks = f.checks;\n", "        WP.app.task.save(x, f);\n        if (f.checks) x.checks = f.checks;\n"],
    ['the same: one day of a repeating thing', "if (it.cal) one.cal = 1; if (it.note) one.note = it.note;", "if (it.cal) one.cal = 1; if (it.note) one.note = it.note; if (it.area) one.area = it.area; if (it.remind != null) one.remind = it.remind;"],
    ['the marks in a row', "it.repeat ? icon('repeat', 'rep') : null, marks(o, open),\n", "it.repeat ? icon('repeat', 'rep') : null, marks(o, open), X.task.tags(o),\n"],
    ['the window of a task: area and deadline', "      function base() { return D.isDateStr(dateI.value) ? dateI.value : t; }\n", "      var more = WP.app.task.form(it, function () { note_(); });\n      function base() { return D.isDateStr(dateI.value) ? dateI.value : t; }\n"],
    ['the same: a repeating thing has no deadline', "endRow.hidden = repI.value !== 'none';\n", "endRow.hidden = repI.value !== 'none'; more.once(repI.value === 'none', function () { return !D.isDateStr(dateI.value) ? null : endI.value > dateI.value ? endI.value : dateI.value; });\n"],
    ['the same: its two lines', "h('label', { text: 'Repeats' }), h('div.form-cell', null, repI, dayRow)),\n", "h('label', { text: 'Repeats' }), h('div.form-cell', null, repI, dayRow)), more.rows,\n"],
    ['the same: what it gives back', "        if (f.time == null) f.dur = null;\n        if (wasRepeat &&", "        more.read(f);\n        if (f.time == null) f.dur = null;\n        if (wasRepeat &&"],
    ['the same: is it as it was?', "f.checks.map(function (c) { return [c.id, c.text]; })]); }", "f.checks.map(function (c) { return [c.id, c.text]; }), f.area, f.due, f.dueAt, f.remind]); }"],
    ['the same: what is typed is kept for a restart', "steps: steps, step: stepIn.value });", "steps: steps, step: stepIn.value, more: more.words() });"],
    ['the same: and comes back', "stepIn.value = was.step; days = was.days;", "stepIn.value = was.step; more.back(was.more); days = was.days;"],
    ['ten menus: the number keys reach the first nine', "e.key <= String(MENUS.length)", "e.key <= String(Math.min(9, MENUS.length))"],
    ['money that was spent or came in (window/screens/money-words.js)', "      if (r.kind === 'sets') { WP.app.recordSets(s, t, r.groups, Date.now()); return; }\n", "      if (r.kind === 'sets') { WP.app.recordSets(s, t, r.groups, Date.now()); return; }\n      if (r.kind === 'money') { WP.app.recordMoney(s, r); return; }\n"],
    ['the picture for a deadline, a flag', "    settings: 'M4 7h10", "    flag: 'M6.5 21V4 M6.5 5h11l-2.6 3.9 2.6 3.9h-11',\n    settings: 'M4 7h10"],
    ['a tick that is taken back also takes back its amount (shared/habits.js)', "if (hb.log[date]) delete hb.log[date]; else hb.log[date] = 1; });", "WP.app.habit.tick(hb, date, !hb.log[date]); });"],
    ['told when there has been no backup for 2 days', "    n.hidden = !msg; n.textContent = msg;", "    else if (st.backup) msg = st.backup;\n    n.hidden = !msg; n.textContent = msg;"],
  ],
  'shell/editing.js': [
    ['your day runs until 6:00 AM: hours that are moved follow the clock', 'ctx = { today: t, nowMin: A.nowMin() };', 'ctx = A.clock();'],
    ['a sentence can say the life area and the deadline: "essay due friday #study" (shared/tasks.js)', "var list = o.commands ? C.understand(rd.text, { now: now,", "var list = A.task.read(rd.text, o, opt.defaultDate, function (text) { return o.commands ? C.understand(text, { now: now,"],
    ['the same, its end', "return g ? { kind: 'sets', text: p, groups: g } : null; } }) : P.parse(rd.text, opt);", "return g ? { kind: 'sets', text: p, groups: g } : null; } }) : P.parse(text, opt); });"],
    ['money in a sentence: "spent 240 on lunch" (window/screens/money-words.js)', "      if (whole) return [{ kind: 'sets', text: rd.text, groups: whole, _k: 'sets' }];\n", "      if (whole) return [{ kind: 'sets', text: rd.text, groups: whole, _k: 'sets' }];\n      var cash = A.readMoney(rd.text, o, over); if (cash) return [cash];\n"],
    ['the same: beside other things', "first: over.sets && over.sets.plain ? null : function (p) { var g = T.logged(p, units); return g ? { kind: 'sets', text: p, groups: g } : null; } })", "first: function (p) { var g = over.sets && over.sets.plain ? null : T.logged(p, units); return g ? { kind: 'sets', text: p, groups: g } : A.readMoney(p, o, over); } })"],
    ['the same: shown while typing', "      if (x.kind === 'water') return h('li', { key: 'r' + x._k }, icon('drop')", "      if (x.kind === 'money') return A.moneyRow(x, over, hold, o);\n      if (x.kind === 'water') return h('li', { key: 'r' + x._k }, icon('drop')"],
    ['the same: said when it is added', "    if (x.kind === 'water') return 'Added ' + A.fmtWater(", "    if (x.kind === 'money') return A.toldMoney(x);\n    if (x.kind === 'water') return 'Added ' + A.fmtWater("],
    ['the same: when it is a new thing after all', "function plain() { P.parse(x.text, opt).forEach(", "function plain() { A.task.read(x.text, o, opt.defaultDate, function (text) { return P.parse(text, opt); }).forEach("],
    ['the same: shown while typing', "        if (x.dur) bits.push(h('span', { text: D.fmtDur(x.dur) }));\n", "        if (x.dur) bits.push(h('span', { text: D.fmtDur(x.dur) }));\n        bits.push(A.task.said(x));\n"],
    ['the same: said when it is added', ": placeText(x.date, x.time, x.part));\n", ": placeText(x.date, x.time, x.part)) + A.task.told(x);\n"],
  ],
  'screens/today.js': [
    ['your day runs until 6:00 AM: the date and the greeting stay with it', "    var now = new Date(), hr = now.getHours(), name = A.profile().name.trim();\n    el.date.textContent = D.DAY_NAMES[now.getDay()] + ', ' + D.MONTH_NAMES[now.getMonth()] + ' ' + now.getDate();", "    var hr = Math.floor(A.nowMin() / 60), t = A.today(), pt = D.parts(t), name = A.profile().name.trim();\n    el.date.textContent = D.DAY_NAMES[D.dow(t)] + ', ' + D.MONTH_NAMES[pt.m - 1] + ' ' + pt.d;"],
    ['the same', "'Good ' + (hr < 5 ? 'evening' : hr < 12 ?", "'Good ' + (hr < 12 ?"],
    ['the same', "hr >= 5 && hr < 12 ? 'morning'", "hr < 12 ? 'morning'"],
    ['what was spent flies to Money', "      if (r.kind === 'sets') adds.push(", "      if (r.kind === 'money') adds.push({ text: A.moneySum(r), target: A.$('rail').querySelector('[data-view=\"money\"]'), small: true });\n      else if (r.kind === 'sets') adds.push("],
    ['the cards of the Windows app, in the free place at the top right (window/screens/savings.js)', 'drawFocus(); drawDays();\n', 'drawFocus(); drawDays(); A.drawExtras(root);\n'],
    ['the same: they follow the clock too', 'minute: function () { drawTop(); drawPlan(); },', 'minute: function () { drawTop(); drawPlan(); A.drawExtras(root); },'],
    ['one area at a time (window/screens/tasks.js)', "h('h2', { text: isToday ? 'Today' : D.label(day, t, { long: true }) }),", "h('h2', { text: isToday ? 'Today' : D.label(day, t, { long: true }) }), A.task.picker('today'),"],
    ['how often something was put off is counted', "by = D.diffDays(it.date, t); it.date = t;", "A.task.pushed(it, t); by = D.diffDays(it.date, t); it.date = t;"],
    ['times a week, amounts and days that pause a streak (window/screens/habit-more.js)', "list = all.filter(function (hb) { return D.scheduled(hb, t); }),", "list = all.filter(function (hb) { return A.habit.asked(hb, t); }),"],
    ['the same', "h('span.meta', { text: list.length ? doneN + ' of ' + list.length : '' })", "h('span.meta', { text: A.habit.meta(doneN, list) })"],
    ['the same: the streak', "var n = D.streak(hb, t), on = !!hb.log[t];", "var n = A.habit.streak(hb, t), on = !!hb.log[t];"],
    ['the same: its number at the end of the row', "h('time.item-when', { title: n ? n + (n === 1 ? ' day' : ' days') + ' in a row' : null, text: n ? String(n) : '' }));", "A.habit.mark(hb, n));"],
    ['the same: its form keeps everything the habit has', "ui.habitEdit = { id: hb.id, name: hb.name, days: hb.days.length ? hb.days.slice() : [0, 1, 2, 3, 4, 5, 6] }; A.go('habits');", "ui.habitEdit = A.habit.words(hb); A.go('habits');"],
  ],
  'screens/week.js': [
    ['sections that are switched off or locked are not in the numbers of the week (window/screens/sections.js)', "    a.any = a.any || wa.done > 0 || va > 0; b.any = b.any || wb.done > 0 || vb > 0;", "    [a, b].forEach(function (x) { if (!A.on('habits')) x.kept = x.waterDays = 0; if (!A.on('focus')) x.focus = 0; x.any = !!(x.done || x.kept || x.waterDays || x.focus); });\n    if (!A.on('workout')) wa.done = wb.done = va = vb = 0;\n    a.any = a.any || wa.done > 0 || va > 0; b.any = b.any || wb.done > 0 || vb > 0;"],
    ['the same: nor found by searching', "    Object.keys(groups).forEach(function (k) { groups[k].sort(", "    Object.keys(groups).forEach(function (k) { if (!A.seen(k.toLowerCase())) groups[k] = []; groups[k].sort("],
    ['your day runs until 6:00 AM: in the hours, the line for now stays on the real day and hour', "var t = A.today(), nm = A.nowMin(), all = A.occurrences(d)", "var t = A.today(), real = A.clock(), nm = d === real.clockDay ? real.clockMin : d === t ? real.nowMin : null, all = A.occurrences(d)"],
    ['the same: what is going on now', "live = d === t && !o.done", "live = nm != null && !o.done"],
    ['the same: the line', "d === t ? h('div.hnow'", "d === real.clockDay ? h('div.hnow'"],
    ['one area at a time (window/screens/tasks.js)', "onclick: show(m[0]) });\n          })),\n", "onclick: show(m[0]) });\n          })), A.task.picker('week'),\n"],
    ['the deadline and the area on a card', "parts = A.whenParts(o, { off: busy, len: !!x.hour && (it.dur || 0) >= 60 });\n", "parts = A.whenParts(o, { off: busy, len: !!x.hour && (it.dur || 0) >= 60 }); var tags = A.task.tags(o, true);\n"],
    ['the same', "parts.length || it.repeat || it.note || it.checks ? h('span.card-when', null, parts, it.repeat ? icon('repeat', 'rep') : null, A.marks(o, open)) : null),", "parts.length || it.repeat || it.note || it.checks ? h('span.card-when', null, parts, it.repeat ? icon('repeat', 'rep') : null, A.marks(o, open), tags) : tags ? h('span.card-when', { 'data-new': '' }, tags) : null),"],
    ['deadlines stand on the day they are due: in the list', "}, dayHead(d),\n", "}, dayHead(d), A.task.dues(d),\n"],
    ['the same: in the hours', "h('div.hallcell', { key: 'ha-' + d, 'data-drop': d, 'data-allday': true },", "h('div.hallcell', { key: 'ha-' + d, 'data-drop': d, 'data-allday': true }, A.task.dues(d, true),"],
    ['the same: in the month', "        h('ul.cards', null, list.slice(0, 3).map(", "        A.task.dues(d, true), h('ul.cards', null, list.slice(0, 3).map("],
    ['how often something was put off is counted', "by = D.diffDays(it.date, d); it.date = d;", "by = D.diffDays(it.date, d); A.task.pushed(it, d); it.date = d;"],
    ['the week in numbers also says what was saved', "    if (a.focus || b.focus) add('Focus',", "    if (sa || sb) add('Saved', A.rupees(sa), A.rupees(sb));\n    if (ea.days || eb.days) add('Days on target', ea.on + ' of ' + ea.days, eb.days ? eb.on + ' of ' + eb.days : '0');\n    if (a.focus || b.focus) add('Focus',"],
    ['the same: a week with nothing else in it', '    if (!a.any && !b.any && !n) return null;', '    var sa = A.savedIn(start), sb = A.savedIn(D.addDays(start, -7)); a.any = a.any || sa > 0; b.any = b.any || sb > 0;\n    var ea = A.dietIn(start), eb = A.dietIn(D.addDays(start, -7)); a.any = a.any || ea.days > 0; b.any = b.any || eb.days > 0;\n    if (!a.any && !b.any && !n) return null;'],
    ['times a week, and days that pause a streak, in the numbers of the week (window/screens/habit-more.js)', "b = D.weekNumbers(s, D.addDays(start, -7), t);", "b = D.weekNumbers(s, D.addDays(start, -7), t); A.habit.inWeek(a, start); A.habit.inWeek(b, D.addDays(start, -7));"],
    ['the same: where the hours open', "min = here ? Math.max(0, Math.min(A.nowMin() - 100, 1440)) : 420;", "min = here ? Math.max(0, Math.min((phone() ? A.nowMin() : A.clock().clockMin) - 100, 1440)) : 420;"],
  ],
  'screens/workout.js': [
    ['finishing a workout ticks the gym task of that day (shared/day.js)', "function (q) { T.sessionOn(q.workout, d).done = on; q.workout.timer = null; }", "function (q) { T.sessionOn(q.workout, d).done = on; if (on) A.task.trained(q, d); q.workout.timer = null; }"],
    ['the same, when the last set is done', "if (x.plan && !T.left(x)) x.done = o.done = true;", "if (x.plan && !T.left(x)) { x.done = o.done = true; A.task.trained(s, d); }"],
    ['the after-gym meal comes up when a workout is done (window/screens/measures.js)', "on ? 'Workout done, ' + many(n, 'set') : 'Open again'); }", "on ? 'Workout done, ' + many(n, 'set') : 'Open again', on ? A.afterWorkout(d) : null); }"],
    ['the same, when the last set is done', "setsText(groups[groups.length - 1].sets), u);", "setsText(groups[groups.length - 1].sets), u, o.done ? A.afterWorkout(d) : null);"],
    ['a planned workout can be skipped, and the evening meal follows (window/screens/measures.js)', "text: x.done ? 'Open again' : 'Finish', onclick: finish }) : null),", "text: x.done ? 'Open again' : 'Finish', onclick: finish }) : null, A.skipWorkout(d)),"],
    ['how an exercise went over time, in its small window (window/screens/measures.js)', "h('h3', { key: 'm', text: 'Muscles' }), muscles(id),\n", "A.progressPart(id), h('h3', { key: 'm', text: 'Muscles' }), muscles(id),\n"],
  ],
  'screens/habits.js': [
    ['when a habit reminds, how often and how much (window/screens/reminding.js, habit-more.js)', "ui.habitEdit = { id: hb.id, name: hb.name, days: hb.days.length ? hb.days.slice() : [0, 1, 2, 3, 4, 5, 6] }; A.render(); }", "ui.habitEdit = A.habit.words(hb); A.render(); }"],
    ['the same: its line in the form', "dayPick(e.days, function () { noteHabit(); A.render(); }, 'hed'), h('div.row-actions'", "e.week ? null : dayPick(e.days, function () { noteHabit(); A.render(); }, 'hed'), A.habit.rows(e, noteHabit), A.habitReminds(e, noteHabit), h('div.row-actions'"],
    ['the same: it is saved with the rest', "x.days = e.days.length === 7 ? [] : e.days.slice().sort(); } });", "x.days = e.days.length === 7 ? [] : e.days.slice().sort(); if (e.remind) x.remind = e.remind; else delete x.remind; A.habit.save(x, e); } });"],
    ['an amount that is not a number', "ev.preventDefault(); var v = e.name.trim(); if (!v) return;", "ev.preventDefault(); var v = e.name.trim(); if (!v || !A.habit.fine(e)) return;"],
    ['the same: told beside its days', "onclick: openHabit }), sched ? null : ' \\u00b7 rest day today'),", "onclick: openHabit }), A.habitSaid(hb), A.habit.today(hb, sched)),"],
    ['times a week, amounts and days that pause a streak (window/screens/habit-more.js): the words for its days', "  function daysText(hb) { return ", "  function daysText(hb) { if (hb.week) return A.habit.often(hb); return "],
    ['the same: its squares', "sched = D.scheduled(hb, d), before", "sched = A.habit.needs(hb, d), before"],
    ['the same', "+ (d === t ? '.now' : ''), {", "+ (d === t ? '.now' : '') + (A.habit.fill(hb, d) ? '.part' : ''), { style: A.habit.fill(hb, d),"],
    ['the same: what a square says', "sched ? ': not done' : ': rest day'),", "sched && !A.habit.fill(hb, d) ? ': not done' : A.habit.why(hb, d)),"],
    ['the same: the streak', "n = D.streak(hb, t), best = D.bestStreak(hb, t);", "n = A.habit.streak(hb, t), best = A.habit.best(hb, t);"],
    ['the same: its words', "h('span.habit-streak', null, h('b', { text: n }), n === 1 ? ' day in a row' : ' days in a row',", "h('span.habit-streak', null, A.habit.amount(hb), h('b', { text: n }), A.habit.inRow(hb, n),"],
    ['the same: a new habit', "name, dayPick(newDays, A.render, 'hnd'),", "name, A.habit.fresh().week ? null : dayPick(newDays, A.render, 'hnd'), A.habit.often1(),"],
    ['the same: it is kept with it', "s.habits.push({ id: S.uid(), name: v, days: days, created: A.today(), log: {} });", "s.habits.push(A.habit.make({ id: S.uid(), name: v, days: days, created: A.today(), log: {} }));"],
    ['the same: the button for days that pause it', "bar('Habits'),", "bar('Habits', A.habit.restButton()),"],
  ],
  'screens/settings.js': [
    ['a backup holds the journal and the savings too, so it needs the PIN while those are locked (window/lock.js)', "'data-fk': 's-save', onclick: function () { A.download(", "'data-fk': 's-save', onclick: function () { if (A.shut('journal')) { A.unlocked(function () { A.$('view').querySelector('[data-fk=\"s-save\"]').click(); }); return; } A.download("],
    ['the data is in a file on this PC now', 'Saved in this browser only. Download a backup to move it or keep it safe.', 'Saved on this PC only. Download a backup to move it or keep it safe.'],
    ['daily backups, and the person\u2019s own lists (window/screens/backups.js, own-lists.js)', "            data))));\n", "            data, A.backupsPart()), A.ownLists())));\n"],
    ['the same: a locked copy asks for its password first', "A.pickFile('.json,application/json', function (text, fname) {\n", "A.pickFile('.json,application/json,.locked', function (text, fname) {\n          if (A.lockedFile(text)) return;\n"],
    ['moving in again: how much is in the file, beside what is here now', "h('p', { text: 'Replace everything here with the backup \\u201c' + pendingBackup.name + '\\u201d?' }),", "h('p', { text: 'Replace everything here with the backup \\u201c' + pendingBackup.name + '\\u201d?' }), A.fileCounts(pendingBackup.text),"],
    ['the same: the file is kept under its own name', 'S.importText(b.text);', 'S.importText(b.text, b.name);'],
    ['lists for Excel (window/screens/excel-lists.js)', "        h('button.btn.ghost.danger', { type: 'button', 'data-fk': 's-erase',", "        A.excelButton(),\n        h('button.btn.ghost.danger', { type: 'button', 'data-fk': 's-erase',"],
    ['the planner says that a saved backup is not locked (Technical Architecture, section 9)', "A.toast('Backup downloaded');", "A.toast('Backup downloaded. It is not locked, so anyone who has it can read it.');"],
    ['the same: Escape closes that too', 'escape: function () { if (confirmErase', 'escape: function () { if (A.leaveBackup()) return; if (confirmErase'],
    ['the same: they are not erased. The savings challenge is', "water, focus time and journal?' }),", "water, focus time and journal?' }), h('p.help', { text: 'Your savings ticks and meals are erased too. Your backups are kept.', 'data-new': '' }),"],
    ['the keys for quick capture (window/screens/capture-keys.js)', "}, 's-clock'))),\n", "}, 's-clock')), A.captureRow()),\n"],
    ['starting with Windows, and reminders while the window is closed', "canNotify ? 'Only works while this planner is open.'", "canNotify ? (A.staysOpen() ? 'They also come while this window is closed.' : 'Only works while this planner is open.')"],
    ['the same', "            noteLine ? h('p.help.warn', { text: noteLine }) : null),\n", "            noteLine ? h('p.help.warn', { text: noteLine }) : null, A.startSwitch()),\n"],
  ],
  'screens/first-run.js': [
    ['bringing in the planner from before (window/screens/moving-in.js)', "h('button.btn.solid', { type: 'submit', text: 'Start' }))));", "h('button.btn.solid', { type: 'submit', text: 'Start' }))), A.movingIn());"],
  ],
  'look/sky.js': [
    ['the moving sky rests while another background is chosen (window/looks.js)', "    var on = !document.hidden && !calm.matches && (tier", "    var on = !document.hidden && !calm.matches && !resting && (tier"],
    ['the same', "raf = 0, stars = [],", "raf = 0, resting = false, stars = [],"],
    ['the same', "lower: lower, at: function (t) {", "lower: lower, rest: function (yes) { resting = yes; run(); }, at: function (t) {"],
  ],
  'screens/goals.js': [
    ['a goal can add up what a habit did, like pages, and not only its days (shared/habits.js)', "    return Object.keys(hb.log).filter(function (d) { return +d.slice(0, 4) === year; }).length;", "    if (adds && hb.amount) return A.habit.total(hb, year);\n    return Object.keys(hb.log).filter(function (d) { return +d.slice(0, 4) === year; }).length;"],
    ['the same', "function habitCount(id, year) {", "function habitCount(id, year, adds) {"],
    ['the same', "habitCount(g.habitId, year) : null, done;", "habitCount(g.habitId, year, g.adds) : null, done;"],
    ['the same, for a goal without a number', "    if (linked != null) return { frac: null, text: linked", "    if (linked != null && A.habit.adds(g)) return { frac: null, text: A.habit.added(g, linked, year) };\n    if (linked != null) return { frac: null, text: linked"],
    ['the same: chosen in the list of habits', "goalChange(g.id, function (x) { x.habitId = v || null; }, 'Saved'); } },", "goalChange(g.id, function (x, s) { A.habit.link(x, v, s); }, 'Saved'); } },"],
    ['the same', "return h('option', { value: hb.id, text: hb.name, selected: g.habitId === hb.id }); }))),", "return A.habit.options(hb, g); }))),"],
  ],
  'screens/journal.js': [
    ['the facts of the day beside its entry (window/screens/review.js)', "            h('label.searchbox', null, icon('search'), search),\n            entries.length", "            A.dayFacts(day), h('label.searchbox', null, icon('search'), search),\n            entries.length"],
    ['typing without a pause is saved every 5 seconds too', "jw = { day: d, base: this._v || '' }; }", "jw = { day: d, base: this._v || '', from: Date.now() }; }"],
    ['the same', "if (ui.view === 'journal') A.render(); }, 500);", "if (ui.view === 'journal') A.render(); }, Math.min(500, Math.max(0, jw.from + 5000 - Date.now())));"],
  ],
};

/* the original's text of a part, with its changes. Each one must fit in exactly one place */
export function changed(name, text) {
  for (const [why, from, to] of CHANGES[name] || []) { if (text.split(from).length !== 2) throw new Error(`${name}: "${why}" fits ${text.split(from).length - 1} places`); text = text.replace(from, () => to); }
  return text;
}
/* words on the screen that differ on purpose, for the side-by-side checks: [original, new] */
export const WORDS = [['Saved in this browser only. Download a backup', 'Saved on this PC only. Download a backup'], ['Backup downloaded', 'Backup downloaded. It is not locked, so anyone who has it can read it.']];

if (import.meta.filename === process.argv[1]) {
  const { SHELL, SHAPE } = await import('./move-shell.mjs'), { SCREENS } = await import('./move-screens.mjs'), { moved } = await import('./move-rules.mjs'), look = await import('./move-look.mjs');
  for (const name of Object.keys(CHANGES)) {
    const [folder, file] = name.split('/'), text = changed(name, folder === 'look' ? look.moved(file).text : folder === 'shell' ? SHELL[file] : folder === 'screens' ? SCREENS[file] : file === 'shape.js' ? SHAPE : moved(file.replace('.js', '')));
    fs.writeFileSync(new URL((folder === 'shared' ? '../' : '../window/') + name, import.meta.url), text); console.log('written', name, CHANGES[name].length, 'changes');
  }
}
