/* Goals: steps, a number to reach, a habit that counts, and the year at a glance. */
(function () {
  'use strict';
  var WP = window.WP, A = WP.app, h = A.h, icon = A.icon, D = WP.dates, S = WP.store, P = WP.parse, ui = A.ui;
  function fmtNum(n) { return (+n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function bar(title, extra) { return h('div.bar', null, h('h1.title.fadein', { text: title, dir: 'auto' }), extra || null); }

  /* ================= Goals ================= */
  function splitUnit(unit) { var m = /^[$\u20ac\u00a3\u00a5]/.exec(unit || ''); return { sym: m ? m[0] : '', rest: (unit || '').slice(m ? 1 : 0).trim() }; }
  function amount(n, unit, bare) { var u = splitUnit(unit); return u.sym + fmtNum(n) + (!bare && u.rest ? ' ' + u.rest : ''); }
  function parseTarget(text) {
    var m = /^\s*([$\u20ac\u00a3\u00a5]?)\s*(\d[\d,]*(?:\.\d+)?)\s*(?:(k|m)(?![a-z]))?\s*(.*)$/i.exec(text || '');
    if (!m) return null;
    var n = parseFloat(m[2].replace(/,/g, '')); if (m[3]) n *= /k/i.test(m[3]) ? 1e3 : 1e6;
    if (!(n > 0) || !isFinite(n)) return null;
    return { n: n, unit: (m[1] || '') + m[4].trim().slice(0, 28) };
  }
  function habitCount(id, year, adds) {
    var hb = A.byId(S.get().habits, id); if (!hb) return null;
    if (adds && hb.amount) return A.habit.total(hb, year);
    return Object.keys(hb.log).filter(function (d) { return +d.slice(0, 4) === year; }).length;
  }
  function progress(g) {
    var year = A.planYear(), linked = g.habitId ? habitCount(g.habitId, year, g.adds) : null, done;
    if (g.target) { var have = linked != null ? linked : g.target.have; return { frac: Math.min(1, have / g.target.n), have: have, text: amount(have, g.target.unit, true) + ' of ' + amount(g.target.n, g.target.unit) }; }
    if (linked != null && A.habit.adds(g)) return { frac: null, text: A.habit.added(g, linked, year) };
    if (linked != null) return { frac: null, text: linked + (linked === 1 ? ' time' : ' times') + ' in ' + year };
    if (g.steps.length) { done = g.steps.filter(function (s) { return s.done; }).length; return { frac: done / g.steps.length, text: done + ' of ' + g.steps.length + (g.steps.length === 1 ? ' step' : ' steps') }; }
    return { frac: null, text: '' };
  }
  function goalChange(id, fn, msg) {
    var undo = A.change(function (s) { var g = A.byId(s.goals, id); if (g) fn(g, s); });
    if (undo && msg) A.toast(msg, undo);
  }
  var stepDrafts = A.kept('steps') || {}, goalDraft = A.kept('goal') || '';
  function noteStep(id, v) { if (v) stepDrafts[id] = v; else delete stepDrafts[id]; A.keep('steps', Object.keys(stepDrafts).length ? stepDrafts : null); }
  /* the count, the number to reach and the words of a step can be changed where they stand */
  function setHave(x, n) { var was = x.target.have; x.target.have = Math.max(0, Math.round(n * 100) / 100); if (x.target.have > was) { x.marks = x.marks || {}; x.marks[A.today()] = 1; } }
  function editHave(g) {
    return A.edit({ key: 'gh-' + g.id, text: amount(g.target.have, g.target.unit, true), value: fmtNum(g.target.have), label: 'So far', kind: 'num', max: 14, title: 'Change how far you are', save: function (v) {
      var p = v === '0' || v === '' ? { n: 0 } : parseTarget(v); if (!p) return 'Type a number, like 12.';
      goalChange(g.id, function (x) { if (x.target) setHave(x, p.n); }, 'Now ' + amount(p.n, g.target.unit));
    } });
  }
  function editTarget(g) {
    var now = amount(g.target.n, g.target.unit);
    return A.edit({ key: 'gt2-' + g.id, text: now, value: now, label: 'Number to reach', max: 40, cls: 'knum', title: 'Change the number to reach', save: function (v) {
      var p = parseTarget(v); if (!p) return 'Type a number, like 100 workouts.';
      if (!p.unit) p.unit = g.target.unit;
      goalChange(g.id, function (x) { if (x.target) { x.target.n = p.n; x.target.unit = p.unit; } }, 'Now ' + amount(p.n, p.unit));
    } });
  }
  function goalRow(g) {
    var open = ui.goalOpen === g.id, pr = progress(g), t = A.today();
    function flip() { ui.goalOpen = open ? null : g.id; A.render(); }
    var counted = g.habitId && habitCount(g.habitId, A.planYear()) != null, extra = [g.month ? 'by ' + D.MONTH_NAMES[g.month - 1] : '', pr.frac === 1 ? 'reached' : ''].filter(Boolean);
    var head = h('div.goal-head', { onclick: function (e) { if (!e.target.closest('button, input')) flip(); } },
      h('button.goal-title', { type: 'button', 'aria-expanded': String(open), 'data-fk': 'goal-' + g.id, text: g.title, dir: 'auto', onclick: flip }),
      h('span.goal-meta', null, g.target ? [counted ? pr.text.split(' of ')[0] : editHave(g), ' of ', editTarget(g)] : pr.text, extra.length ? (pr.text ? ' \u00b7 ' : '') + extra.join(' \u00b7 ') : ''),
      pr.frac != null ? h('span.pbar', { role: 'img', 'aria-label': Math.round(pr.frac * 100) + ' percent' }, h('i', { style: 'transform:scaleX(' + pr.frac + ')' })) : null);
    if (!open) return h('li.goal', { key: 'goal-' + g.id, 'data-gid': g.id }, head);
    var linked = g.habitId && A.byId(S.get().habits, g.habitId);
    var liveTitle = A.liveBox({ key: 'gt-' + g.id, get: function () { return (A.byId(S.get().goals, g.id) || g).title; }, set: function (s, v) { var x = A.byId(s.goals, g.id); if (x) x.title = v; }, ok: function (v) { return !!v; } });
    var liveWhy = A.liveBox({ key: 'gw-' + g.id, get: function () { return (A.byId(S.get().goals, g.id) || g).why || ''; }, set: function (s, v) { var x = A.byId(s.goals, g.id); if (x) x.why = v; } });
    var title = h('input.field', { type: 'text', value: g.title, 'aria-label': 'Goal', 'data-fk': 'gt-' + g.id, maxlength: 300, dir: 'auto', oninput: liveTitle.input, onchange: liveTitle.change });
    var why = h('textarea.field', { rows: 2, value: g.why || '', placeholder: 'Why this matters to you', 'aria-label': 'Why this matters to you', 'data-fk': 'gw-' + g.id, maxlength: 1000, dir: 'auto', oninput: liveWhy.input, onchange: liveWhy.change });
    var stepIn = h('input.field', { type: 'text', value: stepDrafts[g.id] || '', placeholder: 'Add a step', 'aria-label': 'Add a step', 'data-fk': 'gs-' + g.id, 'data-draft': true, maxlength: 300, dir: 'auto', enterkeyhint: 'done', oninput: function () { noteStep(g.id, this.value); } });
    var tgt = h('input.field', { type: 'text', value: g.target ? amount(g.target.n, g.target.unit) : '', placeholder: '100 workouts', 'aria-label': 'Number to reach, like 100 workouts or $20,000 saved', 'data-fk': 'gn-' + g.id, maxlength: 40, onchange: function () {
      var p = parseTarget(this.value);
      goalChange(g.id, function (x) { x.target = p ? { n: p.n, unit: p.unit, have: x.target ? x.target.have : 0 } : null; }, 'Saved');
    } });
    function bump(by) { goalChange(g.id, function (x) { if (!x.target) return; x.target.have = Math.max(0, Math.round((x.target.have + by) * 100) / 100); if (by > 0) { x.marks = x.marks || {}; x.marks[t] = 1; } }); }
    var have = h('input.field.num', { type: 'text', inputmode: 'decimal', value: g.target ? fmtNum(g.target.have) : '', 'aria-label': 'How many so far', 'data-fk': 'gso-' + g.id, onchange: function () {
      var n = parseFloat(String(this.value).replace(/[^\d.]/g, ''));
      goalChange(g.id, function (x) { if (x.target) setHave(x, n >= 0 ? n : 0); }, 'Saved');
    } });
    return h('li.goal.open', { key: 'goal-' + g.id, 'data-gid': g.id }, head, h('div.goal-detail', null,
      title, why,
      h('ul.list.steps', null, g.steps.map(function (st) {
        return h('li.item' + (st.done ? '.done' : ''), { key: 'st-' + st.id },
          h('button.tick', { type: 'button', role: 'checkbox', 'aria-checked': String(st.done), 'aria-label': st.text, 'data-fk': 'st-' + st.id, onclick: function () { goalChange(g.id, function (x) { var s = A.byId(x.steps, st.id); if (s) { s.done = !s.done; s.doneAt = s.done ? t : null; } }); } }, icon('check')),
          A.edit({ key: 'sp-' + st.id, text: st.text, value: st.text, label: 'Step', cls: 'fill item-title', max: 300, title: 'Change', save: function (v) { if (!v) return 'It needs a few words.'; goalChange(g.id, function (x) { var s = A.byId(x.steps, st.id); if (s) s.text = v; }, 'Saved'); } }),
          h('button.icon-btn.small', { type: 'button', 'aria-label': 'Remove step: ' + st.text, 'data-fk': 'sx-' + st.id, onclick: function () { goalChange(g.id, function (x) { x.steps = x.steps.filter(function (s) { return s.id !== st.id; }); }, 'Step removed'); } }, icon('x')));
      })),
      h('form.inline-add', { onsubmit: function (e) {
        e.preventDefault(); var i = this.querySelector('input'), v = i.value.trim(); if (!v) { i.focus(); return; }
        noteStep(g.id, ''); i.value = '';
        goalChange(g.id, function (x) { x.steps.push({ id: S.uid(), text: v, done: false, doneAt: null }); }, 'Step added');
        i.focus();
      } }, stepIn, h('button.btn', { type: 'submit', text: 'Add step' })),
      h('div.goal-grid', null,
        h('label.gcell', { key: 'c-num' }, h('span', { text: 'Number to reach' }), tgt),
        g.target && !linked ? h('div.gcell', { key: 'c-have' }, h('span', { text: 'So far' }), h('div.stepper', null,
          h('button.icon-btn', { type: 'button', 'aria-label': 'One less', 'data-fk': 'gm-' + g.id, onclick: function () { bump(-1); } }, h('b', { text: '\u2212' })), have,
          h('button.icon-btn', { type: 'button', 'aria-label': 'One more', 'data-fk': 'gp-' + g.id, onclick: function () { bump(1); } }, icon('plus')))) : g.target && linked ? h('div.gcell', { key: 'c-counted' }, h('span', { text: 'So far' }), h('p.fixed', { text: fmtNum(progress(g).have) + ', counted from the habit' })) : null,
        h('label.gcell', { key: 'c-habit' }, h('span', { text: 'Count a habit' }), h('select.field', { 'data-fk': 'gb-' + g.id, onchange: function () { var v = this.value; goalChange(g.id, function (x, s) { A.habit.link(x, v, s); }, 'Saved'); } },
          h('option', { value: '', text: S.get().habits.length ? 'None' : 'No habits yet' }), S.get().habits.map(function (hb) { return A.habit.options(hb, g); }))),
        h('label.gcell', { key: 'c-month' }, h('span', { text: 'Aim for' }), h('select.field', { 'data-fk': 'gmo-' + g.id, onchange: function () { var v = +this.value; goalChange(g.id, function (x) { x.month = v || null; }, 'Saved'); } },
          h('option', { value: '', text: 'Any time in ' + A.planYear() }), D.MONTH_NAMES.map(function (m, i) { return h('option', { value: i + 1, text: m, selected: g.month === i + 1 }); })))),
      h('div.goal-foot', null, h('button.btn.ghost.danger', { type: 'button', 'data-fk': 'gd-' + g.id, onclick: function () {
        ui.goalOpen = null;
        A.toast('Goal deleted', A.change(function (s) { s.goals = s.goals.filter(function (x) { return x.id !== g.id; }); }));
      } }, icon('trash'), 'Delete goal'))));
  }
  function newGoal(text) {
    var tg = P.goal(text);
    return { id: S.uid(), title: text.slice(0, 300), why: '', steps: [], target: tg ? { n: tg.n, unit: tg.unit, have: 0 } : null, month: null, habitId: null, done: false, created: A.today(), marks: {} };
  }
  function yearPanel() {
    var year = A.planYear(), t = A.today(), map = A.finishedMap(), n = D.daysInYear(year), first = year + '-01-01', gone = 0, fin = 0, rows = [], m, d;
    for (m = 1; m <= 12; m++) {
      var cells = [];
      for (d = 1; d <= D.daysInMonth(year, m); d++) {
        var ds = D.ymd(year, m, d), c = map[ds] || 0, state = ds === t ? 'now' : c ? 'done' : ds < t ? 'gone' : 'ahead';
        if (ds < t) gone++; if (c && ds <= t) fin++;
        cells.push(h('i.' + state, { 'data-d': ds, title: D.MONTH_SHORT[m - 1] + ' ' + d + (c ? ': ' + c + ' finished' : ds < t ? ': nothing finished' : '') }));
      }
      rows.push(h('div.yrow', null, h('button.ymon', { type: 'button', 'data-fk': 'ym-' + m, 'data-m': first.slice(0, 5) + D.pad(m) + '-01', title: 'Open ' + D.MONTH_NAMES[m - 1], 'aria-label': 'Open ' + D.MONTH_NAMES[m - 1], text: D.MONTH_SHORT[m - 1] }), h('div.ydots', null, cells)));
    }
    var before = D.diffDays(t, first), meta = before > 0 ? 'Starts in ' + before + (before === 1 ? ' day' : ' days') : t.slice(0, 4) > year ? 'Finished' : 'Day ' + D.dayOfYear(t) + ' of ' + n;
    return h('section.panel.glass.lens.year', { 'aria-label': year + ' at a glance' },
      h('div.head', null, h('h2', { text: String(year) }), h('span.meta', { text: meta })),
      h('div.ygrid', { role: 'group', onclick: function (e) { var x = e.target.closest('[data-d], [data-m]'), d; if (!x) return; d = x.getAttribute('data-d'); if (d) { A.openDay(d); return; } ui.month = x.getAttribute('data-m'); S.change(function (s) { s.profile.weekView = 'month'; }, { silent: true }); ui.weekMode = 'month'; A.go('week'); }, 'aria-label': n + ' days. ' + gone + ' gone, ' + fin + ' with something finished.' }, rows),
      before > 0 ? null : h('p.ysum', { text: fin + (fin === 1 ? ' day' : ' days') + ' with something finished, ' + gone + ' gone, ' + Math.max(0, n - gone - 1) + ' ahead.' }),
      h('div.legend', null, h('span', null, h('i.done'), 'Something finished'), h('span', null, h('i.gone'), 'Day gone'), h('span', null, h('i.ahead'), 'Ahead'), h('span', null, h('i.now'), 'Today')));
  }
  A.views.goals = {
    render: function (box) {
      var goals = S.get().goals;
      var add = h('input.field', { type: 'text', value: goalDraft, placeholder: document.documentElement.classList.contains('phone') ? 'Like: read 12 books' : 'Add a goal, like: read 12 books', 'aria-label': 'Add a goal', 'data-fk': 'goal-add', 'data-draft': true, maxlength: 300, dir: 'auto', enterkeyhint: 'done', oninput: function () { goalDraft = this.value; A.keep('goal', goalDraft); } });
      A.patch(box, h('div.pageview.goalsview', null, bar('What you want from ' + A.planYear()),
        h('div.two', null,
          h('section.panel.glass.lens.tall', { 'aria-label': 'Goals', 'data-type': '[data-fk="goal-add"]' },
            h('form.inline-add', { onsubmit: function (e) {
              e.preventDefault(); var i = this.querySelector('input'), v = i.value.trim(); if (!v) { i.focus(); return; }
              var g = newGoal(v); ui.goalOpen = g.id; goalDraft = ''; A.keep('goal', null); i.value = '';
              A.toast('Goal added', A.change(function (s) { s.goals.push(g); }));
            } }, add, h('button.btn.solid', { type: 'submit', text: 'Add goal' })),
            goals.length ? h('ul.goals.scroll', null, goals.map(goalRow))
              : h('div.empty', null, h('p', { text: 'No goals yet.' }))),
          yearPanel())));
    },
    escape: function () { if (ui.goalOpen) { ui.goalOpen = null; A.render(); } }
  };
})();
