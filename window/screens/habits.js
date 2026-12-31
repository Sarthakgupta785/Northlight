/* Habits: the last 16 weeks of each, and water over 30 days. */
(function () {
  'use strict';
  var WP = window.WP, A = WP.app, h = A.h, icon = A.icon, D = WP.dates, S = WP.store, P = WP.parse, ui = A.ui;
  function bar(title, extra) { return h('div.bar', null, h('h1.title.fadein', { text: title, dir: 'auto' }), extra || null); }

  /* ================= Habits ================= */
  var newDays = [0, 1, 2, 3, 4, 5, 6], newName = A.kept('habit') || '';
  /* the habit being changed, with its words so far */
  ui.habitEdit = A.kept('habitEdit') || null;
  function noteHabit() { A.keep('habitEdit', ui.habitEdit); }
  function dayPick(days, onchange, fk) {
    var ws = A.profile().weekStart;
    return h('div.daypick', { role: 'group', 'aria-label': 'Days of the week' }, [0, 1, 2, 3, 4, 5, 6].map(function (k) {
      var d = (k + ws) % 7;
      return h('button', { type: 'button', text: D.DAY_SHORT[d], 'aria-label': D.DAY_NAMES[d], 'aria-pressed': String(days.indexOf(d) >= 0), 'data-fk': fk + d, onclick: function () { var at = days.indexOf(d); if (at >= 0) { if (days.length > 1) days.splice(at, 1); } else days.push(d); onchange(); } });
    }));
  }
  function editHabit(hb, key) {
    return A.edit({ key: key + '-' + hb.id, text: hb.name, value: hb.name, label: 'Habit', cls: 'fill ' + (key === 'th' ? 'item-title' : 'habit-name'), max: 200, title: 'Rename', save: function (v) {
      if (!v) return 'It needs a name.';
      var undo = A.change(function (s) { var x = A.byId(s.habits, hb.id); if (x) x.name = v; }); if (undo) A.toast('Renamed', undo);
    } });
  }
  A.editHabit = editHabit;
  function daysText(hb) { if (hb.week) return A.habit.often(hb); return D.repeatText({ freq: 'week', days: hb.days.length ? hb.days : [0, 1, 2, 3, 4, 5, 6] }); }
  function habitGrid(hb) {
    var t = A.today(), ws = A.profile().weekStart, start = D.addDays(D.startOfWeek(t, ws), -15 * 7), cells = [], w, r;
    for (r = 0; r < 7; r++) for (w = 0; w < 16; w++) (function (d) {
      /* days before the habit existed are left clearly blank: they are neither done nor missed */
      var on = !!hb.log[d], future = d > t, sched = A.habit.needs(hb, d), before = !on && !future && d < hb.created;
      cells.push(h('button.hcell' + (on ? '.on' : '') + (future ? '.future' : '') + (before ? '.before' : sched ? '' : '.rest') + (d === t ? '.now' : '') + (A.habit.fill(hb, d) ? '.part' : ''), { style: A.habit.fill(hb, d),
        type: 'button', disabled: future, 'aria-pressed': String(on), 'data-fk': 'hc-' + hb.id + d, title: D.label(d, null, { plain: true }) + (on ? ': done' : future ? '' : before ? ': before you started' : sched && !A.habit.fill(hb, d) ? ': not done' : A.habit.why(hb, d)),
        'aria-label': D.label(d, null, { plain: true, long: true }) + (on ? ', done' : before ? ', before you started' : ', not done'), onclick: function () { A.act.toggleHabit(hb.id, d); }
      }));
    })(D.addDays(start, w * 7 + r));
    return h('div.hgrid', { role: 'group', 'aria-label': 'Last 16 weeks of ' + hb.name }, cells);
  }
  function habitRow(hb) {
    var t = A.today(), on = !!hb.log[t], sched = D.scheduled(hb, t), n = A.habit.streak(hb, t), best = A.habit.best(hb, t);
    function openHabit() { ui.habitEdit = A.habit.words(hb); A.render(); }
    function shut() { ui.habitEdit = null; noteHabit(); }
    if (ui.habitEdit && ui.habitEdit.id === hb.id) {
      var e = ui.habitEdit;
      return h('li.habit.editing', { key: 'hb-' + hb.id }, h('form.habit-edit', { onsubmit: function (ev) {
        ev.preventDefault(); var v = e.name.trim(); if (!v || !A.habit.fine(e)) return;
        shut();
        var undo = A.change(function (s) { var x = A.byId(s.habits, hb.id); if (x) { x.name = v; x.days = e.days.length === 7 ? [] : e.days.slice().sort(); if (e.remind) x.remind = e.remind; else delete x.remind; A.habit.save(x, e); } });
        if (undo) A.toast('Saved', undo);
      } }, h('input.field', { type: 'text', value: e.name, 'aria-label': 'Habit name', 'data-fk': 'he-name', maxlength: 200, dir: 'auto', oninput: function () { e.name = this.value; noteHabit(); } }),
        e.week ? null : dayPick(e.days, function () { noteHabit(); A.render(); }, 'hed'), A.habit.rows(e, noteHabit), A.habitReminds(e, noteHabit), h('div.row-actions', null,
        h('button.btn.ghost.danger', { type: 'button', 'data-fk': 'he-del', onclick: function () {
          shut();
          A.toast('Habit deleted', A.change(function (s) { s.habits = s.habits.filter(function (x) { return x.id !== hb.id; }); }));
        } }, icon('trash'), 'Delete'),
        h('span.grow'), h('button.btn.ghost', { type: 'button', text: 'Cancel', onclick: function () { shut(); A.render(); } }), h('button.btn.solid', { type: 'submit', text: 'Save' }))));
    }
    return h('li.habit', { key: 'hb-' + hb.id, 'data-hid': hb.id, onclick: function (e) { if (!A.editing() && !e.target.closest('button, input, .ed, .hgrid')) openHabit(); } },
      h('div.habit-main', null,
        h('button.tick.big', { type: 'button', role: 'checkbox', 'aria-checked': String(on), 'aria-label': hb.name + ', today', 'data-fk': 'ht-' + hb.id, onclick: function () { A.act.toggleHabit(hb.id, t); } }, icon('check')),
        h('div.habit-text', null,
          editHabit(hb, 'hn'),
          h('span.dim', null, h('button.ed-b', { type: 'button', title: 'Change the days', 'aria-label': daysText(hb) + '. Change the days', 'data-fk': 'hd-' + hb.id, text: daysText(hb), onclick: openHabit }), A.habitSaid(hb), A.habit.today(hb, sched)),
          h('span.habit-streak', null, A.habit.amount(hb), h('b', { text: n }), A.habit.inRow(hb, n), best > n ? h('span.dim', { text: ' \u00b7 best ' + best }) : null)),
        h('button.icon-btn', { type: 'button', 'aria-label': 'Change ' + hb.name, title: 'Change', 'data-fk': 'hx-' + hb.id, onclick: openHabit }, icon('pencil'))),
      habitGrid(hb));
  }
  function waterPanel() {
    var p = A.profile(), t = A.today(), days = [], i, max = p.target, hit = 0, sum = 0, used = 0, run = 0, counting = true;
    for (i = 29; i >= 0; i--) { var d = D.addDays(t, -i), ml = A.waterOn(d); days.push({ d: d, ml: ml }); if (ml > max) max = ml; if (ml >= p.target - 0.5) hit++; if (ml) { sum += ml; used++; } }
    for (i = 29; i >= 0; i--) { if (days[i].ml >= p.target - 0.5) run++; else if (i !== 29) break; }
    max *= 1.12;
    var pickd = ui.waterDay && ui.waterDay >= days[0].d && ui.waterDay <= t ? ui.waterDay : null;
    function choose(d) { ui.waterDay = d; A.render(); }
    return h('section.panel.glass.lens.waterhist', { 'aria-label': 'Water, last 30 days' },
      h('div.head', null, h('h2', { text: 'Water' }), h('span.meta', { text: 'Last 30 days' })),
      h('div.stats', null,
        h('div', null, A.editWater(t, 'hwamt'), h('span', { text: p.unit + ' today' })),
        h('div', null, h('b', { text: hit }), h('span', { text: hit === 1 ? 'day at target' : 'days at target' })),
        h('div', null, h('b', { text: used ? A.fmtWater(sum / used) : '0' }), h('span', { text: p.unit + ' on an average day' }))),
      h('div.wchart', { role: 'group', 'aria-label': 'Water each day for 30 days against a target of ' + A.fmtWater(p.target, true) + '. ' + hit + ' days reached it.' },
        h('div.wline', { style: 'bottom:' + (p.target / max * 100) + '%' }, h('span', null, 'Target ', A.editTarget('hwtgt'))),
        h('div.wbars', { onkeydown: function (e) { var at = pickd || t, to; if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; to = D.addDays(at, e.key === 'ArrowLeft' ? -1 : 1); if (to < days[0].d || to > t) return; e.preventDefault(); choose(to); var b = document.querySelector('[data-fk="wb-' + to + '"]'); if (b) b.focus(); } }, days.map(function (x) {
          var said = D.label(x.d, null, { plain: true }) + ': ' + A.num(A.waterShown(x.d)) + ' ' + p.unit;
          return h('button.wbar' + (x.d === t ? '.now' : '') + (x.ml >= p.target - 0.5 ? '.hit' : '') + (x.d === pickd ? '.sel' : ''), { type: 'button', key: 'wb-' + x.d, 'data-fk': 'wb-' + x.d, tabindex: x.d === (pickd || t) ? 0 : -1, title: said, 'aria-label': said + '. Change', 'aria-pressed': String(x.d === pickd), onclick: function () { choose(x.d === pickd ? null : x.d); } }, h('i', { style: 'height:' + (x.ml / max * 100) + '%' }));
        }))),
      h('div.waxis', null, h('span', { text: D.label(days[0].d, null, { plain: true }).replace(/^\w+, /, '') }), h('span', { text: D.label(days[15].d, null, { plain: true }).replace(/^\w+, /, '') }), h('span', { text: 'Today' })),
      h('div.legend.wkey', { key: 'key' }, h('span', null, h('i.hit'), 'Reached the target'), h('span', null, h('i.low'), 'Below it'), h('span', null, h('i.now'), 'Today')),
      pickd ? h('div.wday', { key: 'wday' },
        h('button.icon-btn.small', { type: 'button', 'aria-label': 'Day before', 'data-fk': 'wd-prev', disabled: pickd <= days[0].d, onclick: function () { choose(D.addDays(pickd, -1)); } }, icon('left')),
        h('span', { text: document.documentElement.classList.contains('phone') ? D.label(pickd, t) : D.label(pickd, t, { long: true }) }),
        h('button.icon-btn.small', { type: 'button', 'aria-label': 'Day after', 'data-fk': 'wd-next', disabled: pickd >= t, onclick: function () { choose(D.addDays(pickd, 1)); } }, icon('right')),
        h('span.grow'), A.editWater(pickd, 'wd-' + pickd, h('b', { text: A.num(A.waterShown(pickd)) + ' ' + p.unit })))
        : run > 1 ? h('p.ysum', { key: 'run', text: run + ' days in a row at target.' }) : null);
  }
  A.views.habits = {
    render: function (box) {
      var list = S.get().habits;
      var name = h('input.field', { type: 'text', value: newName, placeholder: 'New habit, like: stretch for 10 minutes', 'aria-label': 'New habit', 'data-fk': 'habit-add', 'data-draft': true, maxlength: 200, dir: 'auto', enterkeyhint: 'done', oninput: function () { newName = this.value; A.keep('habit', newName); } });
      A.patch(box, h('div.pageview.habitsview', null, bar('Habits', A.habit.restButton()),
        h('div.two', null,
          h('section.panel.glass.lens.tall', { 'aria-label': 'Your habits', 'data-type': '[data-fk="habit-add"]' },
            h('form.habit-add', { onsubmit: function (e) {
              e.preventDefault(); var i = this.querySelector('input'), v = i.value.trim(); if (!v) { i.focus(); return; }
              var days = newDays.length === 7 ? [] : newDays.slice().sort();
              newDays = [0, 1, 2, 3, 4, 5, 6]; newName = ''; A.keep('habit', null); i.value = '';
              A.toast('Habit added', A.change(function (s) { s.habits.push(A.habit.make({ id: S.uid(), name: v, days: days, created: A.today(), log: {} })); }));
              i.focus();
            } }, name, A.habit.fresh().week ? null : dayPick(newDays, A.render, 'hnd'), A.habit.often1(), h('button.btn.solid', { type: 'submit', text: 'Add habit' })),
            list.length ? h('ul.habits.scroll', null, list.map(habitRow))
              : h('div.empty', null, h('p', { text: 'No habits yet.' }))),
          waterPanel())));
    },
    escape: function () { if (ui.habitEdit) { ui.habitEdit = null; noteHabit(); A.render(); } }
  };
})();
