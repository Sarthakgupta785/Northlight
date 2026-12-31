/* Settings, backups and calendar files. */
(function () {
  'use strict';
  var WP = window.WP, A = WP.app, h = A.h, icon = A.icon, D = WP.dates, S = WP.store, P = WP.parse, ui = A.ui;
  function seg(label, options, value, onpick, fk) {
    return h('div.seg', { role: 'group', 'aria-label': label }, options.map(function (o) {
      return h('button', { type: 'button', text: o[1], 'aria-pressed': String(o[0] === value), 'data-fk': fk + '-' + o[0], onclick: function () { onpick(o[0]); } });
    }));
  }
  function bar(title, extra) { return h('div.bar', null, h('h1.title.fadein', { text: title, dir: 'auto' }), extra || null); }

  /* ================= Settings ================= */
  var confirmErase = false, pendingBackup = null, noteLine = '';
  function row(label, control, help) { return h('div.set-row', { 'data-type': 'input' }, h('div.set-label', null, h('span', { text: label }), help ? h('small', { text: help }) : null), control); }
  A.views.settings = {
    render: function (box) {
      var p = A.profile(), canNotify = 'Notification' in window, perm = canNotify ? Notification.permission : 'denied';
      function set(fn, msg) { var undo = A.change(function (s) { fn(s.profile); }); if (undo && msg) A.toast(msg, undo); }
      var liveName = A.liveBox({ key: 's-name', get: function () { return A.profile().name; }, set: function (s, v) { s.profile.name = v; } });
      var name = h('input.field', { type: 'text', value: p.name, placeholder: 'Your name', 'aria-label': 'Your name', 'data-fk': 's-name', maxlength: 60, dir: 'auto', autocomplete: 'off', oninput: liveName.input, onchange: liveName.change });
      var target = h('input.field.num', { type: 'text', inputmode: 'decimal', value: A.fmtWater(p.target), 'aria-label': 'Daily water target in ' + p.unit, 'data-fk': 's-target', maxlength: 12, onchange: function () {
        var ml = P.amount(this.value, p.unit);
        if (ml >= 100 && ml <= 20000) set(function (x) { x.target = ml; }, 'Saved'); else { this.value = A.fmtWater(p.target); A.toast(p.unit === 'oz' ? 'Pick a target between 4 and 670 oz.' : 'Pick a target between 100 and 20,000 ml.'); }
      } });
      var remind = h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(p.reminders && perm === 'granted'), disabled: !canNotify, 'data-fk': 's-remind', onclick: function () {
        if (p.reminders && perm === 'granted') { set(function (x) { x.reminders = false; }); return; }
        if (perm === 'denied') { noteLine = 'Notifications are blocked for this page in your browser settings.'; A.render(); return; }
        Promise.resolve(Notification.requestPermission()).then(function (r) { noteLine = r === 'granted' ? '' : 'Notifications were not allowed, so reminders stay off.'; set(function (x) { x.reminders = r === 'granted'; }); });
      } }, h('i'), h('span', { text: 'Remind me when a planned time arrives' }));
      var data;
      if (confirmErase) data = h('div.confirm', { key: 'erase', role: 'alertdialog', 'aria-label': 'Erase everything' }, h('p', { text: 'Erase your plan, goals, habits, workouts, water, focus time and journal?' }), h('p.help', { text: 'Your savings ticks and meals are erased too. Your backups are kept.', 'data-new': '' }),
        h('div.row-actions', null, h('button.btn.danger-solid', { type: 'button', text: 'Erase for good', 'data-fk': 's-erase2', onclick: function () {
          var before = S.exportText();
          confirmErase = false; A.forget(); S.erase(); A.$('app').hidden = true; WP.welcome();
          A.toast('Everything erased', function () { S.importText(before); A.begin(); });
        } }),
          h('button.btn', { type: 'button', text: 'Keep my data', 'data-fk': 's-keep', onclick: function () { confirmErase = false; A.render(); } })));
      else if (pendingBackup) data = h('div.confirm', { key: 'load', role: 'alertdialog', 'aria-label': 'Load backup' }, h('p', { text: 'Replace everything here with the backup \u201c' + pendingBackup.name + '\u201d?' }), A.fileCounts(pendingBackup.text),
        h('div.row-actions', null, h('button.btn.solid', { type: 'button', text: 'Replace with backup', 'data-fk': 's-load2', onclick: function () {
          var b = pendingBackup, before = S.exportText(); pendingBackup = null;
          try { S.importText(b.text, b.name); A.toast('Backup loaded', function () { S.importText(before); }); } catch (err) { A.toast(err.message); A.render(); }
        } }), h('button.btn', { type: 'button', text: 'Cancel', 'data-fk': 's-load-no', onclick: function () { pendingBackup = null; A.render(); } })));
      else data = h('div.data-actions', { key: 'actions' },
        h('button.btn', { type: 'button', text: 'Download a backup', 'data-fk': 's-save', onclick: function () { if (A.shut('journal')) { A.unlocked(function () { A.$('view').querySelector('[data-fk="s-save"]').click(); }); return; } A.download('ambitious-planner-backup-' + A.today() + '.json', S.exportText(), 'application/json'); A.toast('Backup downloaded. It is not locked, so anyone who has it can read it.'); } }),
        h('button.btn', { type: 'button', text: 'Load a backup', 'data-fk': 's-load', onclick: function () { A.pickFile('.json,application/json,.locked', function (text, fname) {
          if (A.lockedFile(text)) return;
          try { var d = JSON.parse(text); if (!d || typeof d !== 'object' || !((d.app === 'ambitious-planner' && d.data) || (d.profile && d.items))) throw 0; pendingBackup = { text: text, name: fname }; A.render(); }
          catch (err) { A.toast('That file is not a planner backup.'); }
        }); } }),
        h('button.btn', { type: 'button', text: 'Add events from a calendar file', 'data-fk': 's-ics-in', title: 'Reads a .ics file from Google, Apple or Outlook calendar', onclick: function () { A.pickFile('.ics,text/calendar', importCalendar); } }),
        h('button.btn', { type: 'button', text: 'Save the plan as a calendar file', 'data-fk': 's-ics-out', onclick: function () {
          var items = S.get().items.filter(function (i) { return i.date; });
          if (!items.length) { A.toast('There is nothing with a day in the plan yet.'); return; }
          A.download('ambitious-planner-' + A.today() + '.ics', WP.ics.buildICS(items), 'text/calendar'); A.toast(items.length + (items.length === 1 ? ' item' : ' items') + ' saved as a calendar file');
        } }),
        A.excelButton(),
        h('button.btn.ghost.danger', { type: 'button', 'data-fk': 's-erase', onclick: function () { confirmErase = true; A.render(); } }, icon('trash'), 'Erase everything'));
      A.patch(box, h('div.pageview.settingsview', null, bar('Settings'),
        h('div.set-grid', null,
          h('section.panel.glass.lens', { 'aria-label': 'You and your days' }, h('h2', { text: 'You' }),
            row('Name', name),
            row('Week starts on', seg('Week starts on', [[0, 'Sunday'], [1, 'Monday'], [6, 'Saturday']], p.weekStart, function (v) { ui.week = null; set(function (x) { x.weekStart = v; }); }, 's-ws')),
            row('Clock', seg('Clock', [[12, '12 hour'], [24, '24 hour']], p.clock, function (v) { set(function (x) { x.clock = v; }); }, 's-clock')), A.captureRow()),
          h('section.panel.glass.lens', { 'aria-label': 'Water and workouts' }, h('h2', { text: 'Water and workouts' }),
            row('Water unit', seg('Water unit', [['ml', 'Milliliters'], ['oz', 'Ounces']], p.unit, function (v) {
              set(function (x) { if (x.unit === v) return; var per = x.target / (x.unit === 'oz' ? P.OZ : 1); x.unit = v; x.target = v === 'oz' ? Math.round(x.target / P.OZ) * P.OZ : Math.round(x.target / 50) * 50; if (!(per > 0)) x.target = v === 'oz' ? 64 * P.OZ : 2000; });
            }, 's-unit')),
            row('Daily target', h('div.inline', null, target, h('span.dim', { text: p.unit }))),
            row('Weights', seg('Weights', [['lb', 'Pounds'], ['kg', 'Kilos']], p.weight, function (v) { set(function (x) { x.weight = v; }); }, 's-weight')),
            row('Distance', seg('Distance', [['mi', 'Miles'], ['km', 'Kilometers']], p.dist, function (v) { set(function (x) { x.dist = v; }); }, 's-dist'))),
          h('section.panel.glass.lens', { 'aria-label': 'Reminders' }, h('h2', { text: 'Reminders' }),
            remind,
            h('p.help', { text: canNotify ? (A.staysOpen() ? 'They also come while this window is closed.' : 'Only works while this planner is open.') : 'This browser cannot show notifications.' }),
            noteLine ? h('p.help.warn', { text: noteLine }) : null, A.startSwitch()),
          h('section.panel.glass.lens', { 'aria-label': 'Your data' }, h('h2', { text: 'Your data' }),
            h('p.help', { text: 'Saved on this PC only. Download a backup to move it or keep it safe.' }),
            data, A.backupsPart()), A.ownLists())));
    },
    escape: function () { if (A.leaveBackup()) return; if (confirmErase || pendingBackup) { confirmErase = false; pendingBackup = null; A.render(); } }
  };
  /* ---- events from a calendar file. An event already in the plan is never added twice: it is known by the
     calendar's own id for it, by the planner's id when the file came from here, or by being the same thing
     at the same time. Events are history and dates, not chores, so past ones never show as overdue. ---- */
  function ruleKey(r) { return r ? [r.freq, r.every || 1, (r.days || []).slice().sort().join(''), r.dom || '', r.nth || '', r.wd == null ? '' : r.wd, r.until || ''].join(',') : ''; }
  function sameThing(x) { return [String(x.title || '').trim().toLowerCase(), x.date || '', (!x.repeat && x.end) || '', x.time == null ? '' : x.time, ruleKey(x.repeat)].join('|'); }
  function importCalendar(text) {
    var events = WP.ics.parseICS(text), added = 0, dup = 0;
    if (!events.length) { A.toast('No events were found in that file.'); return; }
    var undo = A.change(function (s) {
      var ids = {}, uids = {}, sigs = {};
      s.items.forEach(function (i) { ids[i.id] = 1; if (i.uid) uids[i.uid] = 1; sigs[sameThing(i)] = 1; });
      events.slice(0, 5000).forEach(function (ev) {
        var own = /^(.+)@ambitious-planner$/.exec(ev.uid || ''), sg = sameThing(ev);
        if ((ev.uid && uids[ev.uid]) || (own && ids[own[1]]) || sigs[sg]) { dup++; return; }
        if (ev.uid) uids[ev.uid] = 1;
        sigs[sg] = 1;
        var it = { id: S.uid(), title: ev.title, date: ev.date, time: ev.time, dur: ev.dur, done: false };
        if (ev.uid) it.uid = ev.uid;
        if (!ev.task) it.cal = 1;
        if (ev.repeat) { it.repeat = ev.repeat; it.skip = ev.skip || []; it.doneOn = {}; (ev.doneOn || []).forEach(function (d) { it.doneOn[d] = 1; }); }
        else { if (ev.end && ev.end > ev.date) it.end = ev.end; if (ev.done) { it.done = true; it.doneAt = ev.end || ev.date; } }
        s.items.push(it); added++;
      });
    });
    var some = added + (added === 1 ? ' event' : ' events'), were = dup === 1 ? '1 was already here' : dup + ' were already here';
    A.toast(added ? 'Added ' + some + (dup ? '. ' + were + '.' : '') : dup === 1 ? 'That event is already in your plan.' : 'All ' + dup + ' events are already in your plan.', added ? undo : null);
  }
})();
