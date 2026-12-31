/* The first opening: it asks for a name. */
(function () {
  'use strict';
  var WP = window.WP, A = WP.app, h = A.h, icon = A.icon, D = WP.dates, S = WP.store, P = WP.parse, ui = A.ui;

  /* ================= First run ================= */
  WP.welcome = function () {
    var box = A.$('welcome'), d = S.get().profile, data = A.kept('setup') || { name: '' }, field;
    A.$('app').hidden = true; box.hidden = false;
    ui.day = ui.week = ui.month = ui.goalOpen = ui.journalDay = ui.habitEdit = ui.waterDay = null; ui.query = ui.journalQuery = ''; ui.weekMode = d.weekView; ui.focusLen = d.lengths[1];
    A.views.today.reset(); A.views.workout.reset(); ui.hourDay = null; ui.view = 'today';
    field = h('input.field.big', { type: 'text', value: data.name, 'aria-label': 'Your first name', maxlength: 60, autocomplete: 'given-name', dir: 'auto', enterkeyhint: 'done', oninput: function () { data.name = field.value; A.keep('setup', data); } });
    box.replaceChildren(h('form.welcome-box.glass.lens', { 'aria-label': 'Set up', onsubmit: function (e) {
      e.preventDefault(); A.keep('setup', null);
      S.change(function (s) { s.profile.setup = true; s.profile.name = field.value.trim().slice(0, 60); }, { silent: true });
      A.begin(); A.jumpToAsk();
    } }, h('div.welcome-body', null, h('h1', { text: 'What\u2019s your name?' }), field), h('div.welcome-foot', null, h('span.grow'), h('button.btn.solid', { type: 'submit', text: 'Start' }))), A.movingIn());
    WP.glass.refresh(); setTimeout(function () { field.focus(); }, 30);
  };
})();
