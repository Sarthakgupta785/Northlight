/* Focus: the timer, its three lengths and the time saved. */
(function () {
  'use strict';
  var WP = window.WP, A = WP.app, h = A.h, icon = A.icon, D = WP.dates, S = WP.store, P = WP.parse, ui = A.ui;
  function bar(title, extra) { return h('div.bar', null, h('h1.title.fadein', { text: title, dir: 'auto' }), extra || null); }

  /* ================= Focus ================= */
  var fel = {}, customLen = '';
  function minutes(v) { var n = P.length(v); return n >= 1 && n <= 600 ? n : null; }
  /* the three lengths are the person's own: press the number to set another one */
  function editFocusLength(i, key, onopen) {
    var n = i < 0 ? ui.focusLen : A.profile().lengths[i];   /* below 0: a length of its own, not one of the three */
    return A.edit({ key: key + i, text: String(n), show: h('b', { text: n }), value: n, label: 'Minutes', kind: 'num', max: 6, title: 'Set your own minutes', save: function (v) {
      var m = minutes(v); if (!m) return 'Pick between 1 and 600 minutes.';
      if (ui.focusLen === n) ui.focusLen = m; if (i < 0) return;
      var undo = A.change(function (s) { s.profile.lengths[i] = m; }); A.toast('Now ' + m + ' minutes', undo && function () { if (ui.focusLen === m) ui.focusLen = n; undo(); });
    } });
  }
  A.editFocusLength = editFocusLength;
  function sessionChange(id, fn, msg) { var undo = A.change(function (s) { var x = A.byId(s.focus.sessions, id); if (x) fn(x); }); if (undo) A.toast(msg || 'Saved', undo); }
  var R = 118, CIRC = 2 * Math.PI * R;
  function ring() {
    var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), a = document.createElementNS(NS, 'circle'), b = document.createElementNS(NS, 'circle');
    s.setAttribute('viewBox', '0 0 260 260'); s.setAttribute('class', 'ring'); s.setAttribute('aria-hidden', 'true');
    [a, b].forEach(function (c) { c.setAttribute('cx', 130); c.setAttribute('cy', 130); c.setAttribute('r', R); });
    a.setAttribute('class', 'track'); b.setAttribute('class', 'prog'); b.setAttribute('stroke-dasharray', CIRC); b.setAttribute('transform', 'rotate(-90 130 130)');
    s.appendChild(a); s.appendChild(b);
    return s;
  }
  function setRing(frac) { if (fel.prog) fel.prog.setAttribute('stroke-dashoffset', CIRC * (1 - Math.max(0, Math.min(1, frac)))); }
  A.views.focus = {
    render: function (box) {
      var st = A.focus.state(), p = A.profile(), t = A.today(), tot = A.focusTotals(), open = A.occurrences(t).filter(function (o) { return !o.done; });
      var sessions = S.get().focus.sessions.slice().sort(function (a, b) { return b.at - a.at; }).slice(0, 40);
      fel.on = !!st;
      var custom = h('input.field.num', { type: 'text', inputmode: 'numeric', placeholder: 'Other', 'aria-label': 'Other length in minutes', value: customLen, 'data-fk': 'fcustom', 'data-draft': true, maxlength: 3, oninput: function () {
        customLen = this.value.replace(/\D/g, ''); var n = +customLen;
        if (n >= 1 && n <= 600) { ui.focusLen = n; A.render(); }
      } });
      var controls = st ? h('div.focus-controls', { key: 'run' },
        st.paused ? h('button.btn.solid', { type: 'button', 'data-fk': 'f-pause', onclick: A.focus.resume }, icon('play'), 'Resume') : h('button.btn.solid', { type: 'button', 'data-fk': 'f-pause', onclick: A.focus.pause }, icon('pause'), 'Pause'),
        h('button.btn', { type: 'button', 'data-fk': 'f-finish', title: 'Stop now and save the minutes so far', onclick: A.focus.finish }, icon('check'), 'Finish and save'),
        h('button.btn.ghost', { type: 'button', 'data-fk': 'f-discard', title: 'Stop without saving', onclick: A.focus.discard }, 'Stop without saving'))
        : h('div.focus-controls.setup', { key: 'setup' },
          h('div.seg.lenpick', { role: 'group', 'aria-label': 'Length' }, p.lengths.map(function (n, i) {
            return h('span.lp' + (ui.focusLen === n ? '.on' : ''), { key: 'lp' + i }, editFocusLength(i, 'fl'), h('button', { type: 'button', 'data-len': n, 'aria-pressed': String(ui.focusLen === n), 'aria-label': n + ' minutes', 'data-fk': 'fl-' + n, text: 'min', onclick: function () { ui.focusLen = n; customLen = ''; var c = document.querySelector('[data-fk="fcustom"]'); if (c) c.value = ''; A.render(); } }));
          }), custom),
          h('select.field', { 'aria-label': 'What you are working on', 'data-fk': 'f-item', onchange: function () { ui.focusItem = this.value; } },
            h('option', { value: '', text: open.length ? 'No plan item' : 'Nothing open today' }),
            open.map(function (o) { return h('option', { value: o.item.id, text: o.item.title, selected: ui.focusItem === o.item.id }); })),
          h('button.btn.solid.start', { type: 'button', 'data-fk': 'f-start', onclick: function () { A.focus.start(ui.focusLen, ui.focusItem || null); } }, icon('play'), 'Start'));
      var sound = h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(p.sound), 'data-fk': 'f-sound', onclick: function () { S.change(function (s) { s.profile.sound = !s.profile.sound; }); A.armSound(); } }, h('i'), h('span', { text: 'Soft sound when time is up' }));
      A.patch(box, h('div.pageview.focusview', null, bar('Focus'),
        h('div.two', null,
          h('section.panel.glass.lens.timer' + (st ? (st.paused ? '.paused' : '.running') : ''), { 'aria-label': 'Timer', 'data-type': '[data-fk="fcustom"]' },
            h('div.dial', { title: st ? (st.paused ? 'Resume' : 'Pause') : 'Start', onclick: function (e) { if (e.target.closest('.ed') || A.editing()) return; if (!st) A.focus.start(ui.focusLen, ui.focusItem || null); else if (st.paused) A.focus.resume(); else A.focus.pause(); } }, ring(), h('div.dial-text', { role: 'timer', 'aria-live': 'off' },
              st ? h('b.bigclock', { key: 'live', text: A.fmtClock(st.left) }) : A.edit({ key: 'bigclock', cls: 'bigclock', text: A.fmtClock(ui.focusLen * 60000), value: ui.focusLen, label: 'Minutes', kind: 'num', max: 6, title: 'Set the minutes', save: function (v) {
                var m = minutes(v); if (!m) return 'Pick between 1 and 600 minutes.'; ui.focusLen = m; customLen = p.lengths.indexOf(m) < 0 ? String(m) : '';
              } }),
              h('span.dim', { text: st ? (st.paused ? 'Paused' : (st.a.label || 'Focus time')) : ui.focusLen + (ui.focusLen === 1 ? ' minute' : ' minutes'), dir: 'auto' }))), controls, sound),
          h('section.panel.glass.lens.focuslog', { 'aria-label': 'Focus time saved' },
            h('div.head', null, h('h2', { text: 'Time saved' })),
            h('div.stats', null,
              h('div', null, h('b', { text: A.fmtMinutes(tot.today) }), h('span', { text: 'today' })),
              h('div', null, h('b', { text: A.fmtMinutes(tot.week) }), h('span', { text: 'this week' })),
              h('div', null, h('b', { text: A.fmtMinutes(tot.all) }), h('span', { text: 'all time' }))),
            sessions.length ? h('ul.list.scroll', null, sessions.map(function (f) {
              return h('li.item', { key: 'fs-' + f.id },
                A.edit({ key: 'fsl-' + f.id, text: f.label || 'Focus time', value: f.label, label: 'What it was', cls: 'fill item-title', max: 300, title: 'Change', save: function (v) { sessionChange(f.id, function (x) { x.label = v; }); } }),
                h('span.grow'), h('span.item-when', null, A.dayButton({ fk: 'fsd-' + f.id, date: f.date, max: t, text: D.label(f.date, t), pick: function (d) { if (d) sessionChange(f.id, function (x) { x.at += D.diffDays(x.date, d) * 864e5; x.date = d; }); } }), h('span.dim', { text: ' \u00b7 ' }),
                  A.edit({ key: 'fsm-' + f.id, text: A.fmtMinutes(f.minutes), value: f.minutes, label: 'Minutes', kind: 'num', max: 8, title: 'Correct the minutes', save: function (v) { var m = minutes(v); if (!m) return 'Pick between 1 and 600 minutes.'; sessionChange(f.id, function (x) { x.minutes = m; }); } })),
                h('button.icon-btn.small', { type: 'button', 'aria-label': 'Remove this session', 'data-fk': 'fx-' + f.id, onclick: function () {
                  A.toast('Session removed', A.change(function (s) { s.focus.sessions = s.focus.sessions.filter(function (x) { return x.id !== f.id; }); }));
                } }, icon('x')));
            })) : h('div.empty', null, h('p', { text: 'Nothing saved yet.' }))))));
      /* the pieces on screen are kept from one redraw to the next, so look them up again each time */
      fel.clock = box.querySelector('.bigclock'); fel.prog = box.querySelector('.ring .prog');
      setRing(st ? st.frac : 0);
    },
    focusBeat: function (st) {
      if (!!st !== fel.on) { A.render(); return; }
      if (st && fel.clock && fel.clock.isConnected && !fel.clock.firstElementChild) { fel.clock.textContent = A.fmtClock(st.left); setRing(st.frac); }
    }
  };
})();
