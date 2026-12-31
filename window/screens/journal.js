/* Journal: one entry a day, how it felt, and search. */
(function () {
  'use strict';
  var WP = window.WP, A = WP.app, h = A.h, icon = A.icon, D = WP.dates, S = WP.store, P = WP.parse, ui = A.ui;
  function bar(title, extra) { return h('div.bar', null, h('h1.title.fadein', { text: title, dir: 'auto' }), extra || null); }

  /* ================= Journal ================= */
  var PROMPTS = ['What went well today?', 'What is one thing you want to remember from today?', 'What took more energy than it should have?', 'Who made today better?', 'What are you looking forward to?', 'What would make tomorrow easier?', 'What did you learn today?', 'What are you putting off, and why?', 'What felt good to finish?', 'What is on your mind right now?', 'What would you do differently if today started over?', 'What small thing are you grateful for?', 'Where did your time really go today?', 'What do you want more of this week?', 'What can you let go of?', 'What was the best part of today?', 'What is one step toward a goal you can take tomorrow?', 'How did you look after yourself today?', 'What surprised you today?', 'What do you need right now?', 'What made you laugh today?', 'What is worth saying no to?', 'What are you proud of this week?', 'What would a calm version of tomorrow look like?'];
  var MOODS = [[1, 'Rough', 'M8.5 16.6c1-2.2 6-2.2 7 0'], [2, 'Low', 'M9 16.2c1-1.2 5-1.2 6 0'], [3, 'Okay', 'M9 15.6h6'], [4, 'Good', 'M9 14.6c1 1.6 5 1.6 6 0'], [5, 'Great', 'M8.4 14c1 3.2 6.2 3.2 7.2 0']];
  var FACE = 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16z M9.2 10v.9 M14.8 10v.9 ';
  /* jw is the entry being typed: the day it belongs to, what was saved when typing began, and the words now.
     Saving compares all three, so words written in another tab are joined in and never replaced. */
  var jw = null, jTimer = 0;
  function jBox() { return ui.view === 'journal' ? document.querySelector('[data-fk="j-text"]') : null; }
  function grow(el) {
    if (!el) return;
    if (!document.documentElement.classList.contains('phone')) { if (el.style.height) el.style.height = ''; return; }
    el._keepStyle = true; el.style.height = 'auto'; el.style.height = (el.scrollHeight + 2) + 'px';
  }
  function jFlush() {
    clearTimeout(jTimer); jTimer = 0;
    if (!jw) return;
    var w = jw, saved = w.text, joined = false, el; jw = null;
    S.change(function (s) {
      var e = s.journal[w.day] || { text: '', mood: null };
      saved = P.joinTexts(w.base, w.text, e.text || '').slice(0, 50000); joined = saved !== w.text;
      e.text = saved;
      if (e.text.trim() || e.mood) s.journal[w.day] = e; else delete s.journal[w.day];
    }, { silent: true });
    el = jBox();
    if (el && el.getAttribute('data-day') === w.day) { if (joined) el.value = saved; el._v = saved; grow(el); }
    if (joined) A.toast('This day was also written in another tab. Both sets of words are kept.');
  }
  window.addEventListener('pagehide', jFlush);
  A.views.journal = {
    render: function (box) {
      var t = A.today(), day = ui.journalDay && ui.journalDay <= t ? ui.journalDay : t, e = S.get().journal[day] || { text: '', mood: null }, q = ui.journalQuery.trim().toLowerCase(), tokens = q.split(/\s+/).filter(Boolean);
      function goDay(d) { jFlush(); ui.journalDay = d >= A.today() ? null : d; A.render(); }
      var text = h('textarea.field.page', { key: 'jt-' + day, value: e.text, placeholder: 'Write a few lines', 'aria-label': 'Journal entry for ' + D.label(day, t, { long: true }), 'data-fk': 'j-text', 'data-day': day, 'data-draft': true, dir: 'auto', maxlength: 50000,
        oninput: function () {
          var d = this.getAttribute('data-day'), lab = document.querySelector('.jfoot .saved');
          if (!jw || jw.day !== d) { jFlush(); jw = { day: d, base: this._v || '', from: Date.now() }; }
          jw.text = this.value; grow(this);
          if (lab) lab.textContent = 'Saving';
          clearTimeout(jTimer); jTimer = setTimeout(function () { jFlush(); if (ui.view === 'journal') A.render(); }, Math.min(500, Math.max(0, jw.from + 5000 - Date.now())));
        },
        onblur: function () { if (jw) { jFlush(); A.render(); } } });
      var entries = Object.keys(S.get().journal).sort().reverse().filter(function (d) {
        if (!tokens.length) return true;
        var x = S.get().journal[d], hay = (x.text + ' ' + (x.mood ? MOODS[x.mood - 1][1] : '') + ' ' + D.label(d, null, { plain: true, long: true })).toLowerCase();
        return tokens.every(function (k) { return hay.indexOf(k) >= 0; });
      });
      var search = h('input.field', { type: 'search', placeholder: 'Search your journal', 'aria-label': 'Search your journal', value: ui.journalQuery, 'data-fk': 'j-search', dir: 'auto', autocomplete: 'off', oninput: function () { ui.journalQuery = this.value; A.render(); } });
      function jump(d) { if (d && d <= A.today()) goDay(d); }
      var head = D.label(day, t, { long: true }) + (day === t || D.diffDays(day, t) === 1 ? ', ' + D.label(day, null, { plain: true }).replace(/^\w+, /, '') : '');
      A.patch(box, h('div.pageview.journalview', null, bar('Journal'),
        h('div.two', null,
          h('section.panel.glass.lens.tall.entry', { 'aria-label': 'Entry', 'data-type': '[data-fk="j-text"]' },
            h('div.jnav', null,
              h('button.icon-btn', { type: 'button', 'aria-label': 'Day before', 'data-fk': 'j-prev', onclick: function () { goDay(D.addDays(day, -1)); } }, icon('left')),
              h('h2', null, A.dayButton({ fk: 'j-date', date: day, max: t, text: head, title: 'Go to a day', pick: jump })),
              h('button.icon-btn', { type: 'button', 'aria-label': 'Day after', 'data-fk': 'j-next', disabled: day >= t, onclick: function () { goDay(D.addDays(day, 1)); } }, icon('right')),
              h('span.grow'),
              h('button.icon-btn', { type: 'button', 'aria-label': 'Pick a day', title: 'Pick a day', 'data-fk': 'j-pick', onclick: function (e) { if (A.popOpen()) { A.closePop(); return; } A.pickDay(this, { date: day, max: t, keys: e.detail === 0, pick: jump }); } }, icon('week')),
              day !== t ? h('button.btn', { type: 'button', text: 'Today', 'data-fk': 'j-today', onclick: function () { goDay(A.today()); } }) : null),
            h('div.moods', { role: 'group', 'aria-label': 'How the day felt' }, MOODS.map(function (m) {
              return h('button', { type: 'button', 'aria-pressed': String(e.mood === m[0]), 'data-fk': 'mood-' + m[0], onclick: function () {
                jFlush();
                S.change(function (s) { var x = s.journal[day] || { text: '', mood: null }; x.mood = x.mood === m[0] ? null : m[0]; if (x.text.trim() || x.mood) s.journal[day] = x; else delete s.journal[day]; });
              } }, icon(FACE + m[2]), h('span', { text: m[1] }));
            })),
            h('p.prompt', { text: PROMPTS[(D.dayOfYear(day) + +day.slice(0, 4)) % PROMPTS.length] }),
            text, h('div.jfoot', null, h('span.dim.saved', { text: jw && jw.day === day ? 'Saving' : e.text ? 'Saved' : '' }))),
          h('section.panel.glass.lens.past', { 'aria-label': 'Past entries', 'data-type': '[data-fk="j-search"]' },
            A.dayFacts(day), h('label.searchbox', null, icon('search'), search),
            entries.length ? h('ul.list.entries.scroll', null, entries.slice(0, 200).map(function (d) {
              var x = S.get().journal[d];
              return h('li', { key: 'je-' + d }, h('button.entry-row' + (d === day ? '.cur' : ''), { type: 'button', 'data-fk': 'je-' + d, onclick: function () { goDay(d); } },
                h('span.entry-top', null, h('b', { text: D.label(d, t) }), x.mood ? h('span.dim', { text: MOODS[x.mood - 1][1] }) : null),
                x.text ? h('span.entry-text', { text: x.text.slice(0, 160), dir: 'auto' }) : null));
            })) : h('div.empty', null, h('p', { text: q ? 'No entries match \u201c' + ui.journalQuery.trim() + '\u201d.' : 'No entries yet.' }))))));
      grow(box.querySelector('[data-fk="j-text"]'));
    },
    resize: function () { grow(jBox()); },
    /* midnight while writing: stay on the entry being written, so its words never land on the new day */
    dayChange: function (was) {
      var el = jBox();
      if (el && !ui.journalDay && el.getAttribute('data-day') === was && (jw || (document.activeElement === el && el.value.trim()))) ui.journalDay = was;
      jFlush();
    },
    escape: function (target) { if (ui.journalQuery && target && target.getAttribute('data-fk') === 'j-search') { ui.journalQuery = ''; A.render(); } }
  };
})();
