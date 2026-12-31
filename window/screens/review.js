/* Looking back: a week or a month beside the one before, time by life area, three questions, the monthly check-in of the goals, patterns, and the text for an AI app.
   Everything is worked out from what is in the planner (shared/review.js). Only the answers and choices made here are kept. */
import * as R from '/shared/review.js';
import * as M from '/shared/money.js';
import { paper } from './review-paper.js';
const { app: A, store: S, dates: D } = window.WP, { h, icon, ui } = A, all = () => S.plain(S.get()), ws = () => A.profile().weekStart ?? 1, many = (n, w) => `${A.num(n)} ${w}${n === 1 ? '' : 's'}`, closed = () => A.shut('journal'), change = (f, said) => { const undo = A.change(f); if (undo && said) A.toast(said, undo); return undo; };
const ways = () => ({ water: (n) => A.fmtWater(n, true), weight: (n) => `${A.num(A.profile().weight === 'lb' ? n * 2.2046226 : n)} ${A.profile().weight || 'kg'}`, closed: closed() });
/* the month a budget is set for after looking at this one: the one after it, but never one that is over */
const nextMonthOf = (ym, today) => { const n = M.next(ym), now = today.slice(0, 7); return n < now ? now : n; };
const name = (ym) => `${D.MONTH_NAMES[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`, short = (d) => D.label(d, null, { plain: true }).replace(/^\w+, /, ''), days = (a, b) => (a.slice(0, 7) === b.slice(0, 7) ? `${D.MONTH_SHORT[+a.slice(5, 7) - 1]} ${+a.slice(8)} to ${+b.slice(8)}` : `${short(a)} to ${short(b)}`);

/* ---- which week and month. Until somebody turns the page: the last one that is ready, or the running one when there is nothing in that ---- */
const running = () => ({ week: R.weekOf(A.today(), ws()).from, month: A.today().slice(0, 7) }), has = (from, to) => R.numbers(all(), from, to, A.today()).any;
function usual() { const r = R.ready(A.today(), A.nowMin(), ws()), now = running(), m = R.monthOf(r.month); return { week: has(r.week, D.addDays(r.week, 6)) ? r.week : now.week, month: has(m.from, m.to) ? r.month : now.month }; }
const pageOf = () => { const u = usual(); return { week: ui.backWeek ? R.weekOf(ui.backWeek, ws()).from : u.week, month: ui.backMonth || u.month }; };
const keep = (key, f) => (s) => { const r = { ...S.plain(s.reviews[key] || {}) }; f(r); if (Object.keys(r).length) s.reviews[key] = r; else delete s.reviews[key]; };
const saw = (key) => { if (!S.get().reviews[key]?.seen) setTimeout(() => { if (ui.view === 'review' && !S.get().reviews[key]?.seen) S.change(keep(key, (r) => { r.seen = 1; }), { silent: true }); dot(); }); };

/* ---- the numbers ---- */
const MARK = { 1: ['better', 'Better'], '-1': ['less', 'Less good'] };
function table(rows, then) {
  const b = rows.some((x) => x.was !== '\u2013'); return h('table', { key: 't' }, b ? h('thead', null, h('tr', null, h('td'), h('th', { scope: 'col' }, h('span.sr', { text: 'Now' })), h('th.before', { scope: 'col', text: then }))) : null,
    h('tbody', null, rows.map((x) => h('tr', { key: x.id }, h('th', { scope: 'row', text: x.name }), h('td' + (x.better ? '.' + MARK[x.better][0] : ''), null, x.better ? h('span.sr', { text: MARK[x.better][1] + ': ' }) : null, x.now), b ? h('td.before', { text: x.was }) : null))));
}
function numbers(n, b, title, then, more) {
  const rows = R.lines(n, b, ways()), up = rows.filter((x) => x.better > 0).map((x) => R.UP[x.id]), over = n.to < A.today() || (n.to === A.today() && A.nowMin() >= R.READY);
  return h('section.panel.glass.lens.recap.back-num', { key: 'num', 'aria-label': 'In numbers' }, h('div.head', null, h('h2', { text: title }), h('span.meta', { text: over ? '' : n.last < n.from ? '' : 'so far' })),
    rows.length ? table(rows, then) : h('p.empty', { key: 'none', text: 'Nothing was written down in these days.' }), up.length ? h('p.help.improved', { key: 'up' }, h('b', { text: 'Improved: ' }), D.joinWords(up)) : null, more);
}
/* ---- time by life area. The mark on the bar is what the person wants ---- */
function areas(from, to, n) {
  const a = R.areaTime(all(), from, to, A.today(), n), set = (id, v) => (s) => { const o = { ...S.plain(s.own.split || {}) }; if (v == null) delete o[id]; else o[id] = v; const good = R.cleanSplit(o); if (good) s.own.split = good; else delete s.own.split; };
  const want = (x) => A.edit({ key: 'bk-w-' + x.id, text: x.want == null ? 'Set' : `${x.want}%`, value: x.want == null ? '' : String(x.want), label: `How much time ${x.name} should get, in percent`, kind: 'num', cls: 'amt', max: 5, title: 'How much of your time you want for it', save(v) { const t = v.trim().replace(/%$/, ''), k = t ? Number(t) : null; if (t && !(k >= 0 && k <= 100)) return 'Type a number from 0 to 100.'; const to2 = k == null ? null : Math.round(k); if (to2 === x.want) return; change(set(x.id, to2), to2 == null ? `No wish for ${x.name}` : `${x.name}: ${to2}% of your time`); } });
  return h('section.panel.glass.lens.back-areas', { key: 'areas', 'aria-label': 'Time by life area' }, h('div.head', null, h('h2', { text: 'Time by life area' }), h('span.meta', { title: 'Counted from what you finished with a length, focus time and workouts', text: a.named ? R.long(a.named) : '' })),
    h('ul.budgets.scroll', { key: 'l', 'data-sk': 'back-areas' }, a.rows.map((x) => h('li.budget', { key: x.id || 'none' }, h('span.budget-name', { text: x.name, dir: 'auto' }), h('span.budget-nums', null, h('b', { text: x.minutes ? R.long(x.minutes) : '\u2013' }), x.share != null && x.minutes ? h('span', { text: `${Math.round(x.share * 100)}%` }) : null, x.id ? [h('span.dim', { text: 'want' }), want(x)] : null),
      x.id ? h('span.mbar.saved.aim', { role: 'img', 'aria-label': `${Math.round((x.share || 0) * 100)} percent${x.want != null ? `, wanted ${x.want}` : ''}` }, h('i', { style: `transform:scaleX(${(x.share || 0).toFixed(4)})` }), x.want != null ? h('u', { style: `left:${x.want}%` }) : null) : null))),
    a.wanted && a.asked !== 100 ? h('p.help' + (a.asked > 100 ? '.warn' : ''), { key: 'h', text: `What you want adds up to ${a.asked}%.` }) : a.named ? null : h('p.help', { key: 'h', text: 'Give a task a life area and a length, and its time shows here once it is done.' }));
}

/* ---- finished and left undone ---- */
function lists(n) {
  const t = n.tasks, row = (x, k, meta) => h('li.item' + (k === 'd' ? '.done' : ''), { key: k + x.item.id }, h('button.item-title', { type: 'button', text: x.item.title, title: x.item.title, dir: 'auto', 'data-fk': `bk-${k}-${x.item.id}`, onclick: () => A.editItem(x.item.id, x.day || n.last) }), h('span.item-when', { text: meta })), when = (x) => (x.item.repeat ? `${x.n} of ${x.of}` : x.day ? D.label(x.day, null, { plain: true }).slice(0, 3) + (n.days > 7 ? ` ${+x.day.slice(8)}` : '') : '');
  const part = (title, list, k, count, none, f) => h('div.back-part', { key: k }, h('div.head', null, h('h2', { text: title }), h('span.meta', { text: count ? A.num(count) : '' })), list.length ? h('ul.list', null, list.slice(0, 60).map(f), list.length > 60 ? h('li.dim', { key: 'more', text: `and ${list.length - 60} more` }) : null) : h('p.dim', { text: none }));
  return h('section.panel.glass.lens.tall.back-lists', { key: 'lists', 'aria-label': 'What happened' }, h('div.scroll', { 'data-sk': 'back-lists' }, part('Left undone', t.missed.toSorted((a, b) => b.of - b.n - (a.of - a.n)), 'm', t.open, n.done ? 'Nothing. Everything you planned was finished.' : 'Nothing.', (x) => row(x, 'm', x.item.repeat ? `${x.of - x.n} of ${x.of}` : when(x))),
    t.late.length ? part('Past their deadline', t.late.map((item) => ({ item })), 'l', t.late.length, '', (x) => row(x, 'l', short(x.item.due))) : null, part('Finished', t.done.toSorted((a, b) => (a.day || '') < (b.day || '') ? -1 : 1), 'd', t.finished, 'Nothing was ticked.', (x) => row(x, 'd', when(x)))));
}

/* ---- the three questions, and what matters most. Not shown while the journal is closed ---- */
const box = (key, id, label, get, set, rows) => { const live = A.liveBox({ key: `rv-${key}-${id}`, get, set: (s, v) => keep(key, (r) => set(r, v))(s) }); return h('label.back-q', { key: id }, h('span', { text: label }), h('textarea.field', { rows, maxlength: id === 'most' ? 1000 : 5000, dir: 'auto', value: get(), 'data-fk': `bk-${id}`, spellcheck: false, oninput: live.input, onchange: live.change })); };
function words(from) {
  const r = () => S.get().reviews[from] || {}, before = S.get().reviews[D.addDays(from, -7)]?.most, put = (i) => (x, v) => { const a = [0, 1, 2].map((k) => x.a?.[k] || ''); a[i] = v; if (a.some((y) => y.trim())) x.a = a; else delete x.a; };
  if (closed()) return h('section.panel.glass.lens.tall.back-words', { key: 'closed', 'aria-label': 'Your answers' }, h('div.head', null, h('h2', { text: 'Your answers' })), h('p.dim', { text: 'What you wrote is locked with your journal.' }), h('div', null, h('button.btn', { type: 'button', text: 'Open', 'data-fk': 'bk-open', onclick: () => A.unlocked(() => A.render()) })));
  return h('section.panel.glass.lens.tall.back-words', { key: 'words-' + from, 'aria-label': 'Your answers' }, h('div.head', null, h('h2', { text: 'Three questions' })), h('div.scroll', { 'data-sk': 'back-words' }, before ? h('p.help.meant', { key: 'was' }, h('b', { text: 'You wanted most: ' }), before) : null,
    R.ASK.map((q, i) => box(from, 'q' + i, q, () => r().a?.[i] || '', put(i), 3)), box(from, 'most', R.MOST, () => r().most || '', (x, v) => { if (v.trim()) x.most = v; else delete x.most; }, 2)));
}

/* ---- keep, change or drop each goal, once a month ---- */
function checkIn(ym) {
  const list = R.goalsAsked(all(), ym), left = list.filter((x) => !x.did).length, note = (s, x, did) => keep(ym, (r) => { const g = { ...(r.goals || {}) }; if (did) g[x.id] = { did, name: x.name }; else delete g[x.id]; if (Object.keys(g).length) r.goals = g; else delete r.goals; })(s);
  const say = (x, did) => { const again = x.did === did; if (did === 'drop') { change((s) => { note(s, x, 'drop'); s.goals = s.goals.filter((g) => g.id !== x.id); }, `Dropped: ${A.cut(x.name)}`); return; } const undo = change((s) => note(s, x, again ? null : did)); if (undo && did === 'change' && !again) { ui.goalOpen = x.id; A.go('goals'); A.toast(`Change \u201c${A.cut(x.name)}\u201d here`, undo); } };
  return h('section.panel.glass.lens.tall.back-goals', { key: 'goals', 'aria-label': 'Your goals' }, h('div.head', null, h('h2', { text: 'Your goals' }), h('span.meta', { text: list.length ? (left ? `${left} to look at` : 'all looked at') : '' })), list.length ? h('ul.scroll.back-check', { 'data-sk': 'back-goals' }, list.map((x) => h('li', { key: x.id }, h('div.budget', null, h('span.budget-name', { text: x.name, title: x.name, dir: 'auto' }), h('span.budget-nums', { text: x.goal ? R.goalFar(all(), x.goal, A.today()) : '' })),
      x.goal ? h('div.seg', { role: 'group', 'aria-label': x.name }, [['keep', 'Keep'], ['change', 'Change'], ['drop', 'Drop']].map(([k, t]) => h('button', { type: 'button', key: k, text: t, 'aria-pressed': String(x.did === k), 'data-fk': `bk-${k}-${x.id}`, onclick: () => say(x, k) }))) : h('span.dim', { text: 'Dropped this month' })))) : h('p.empty', { text: 'You have no open goals. On the Goals screen you can set one.' }));
}
function habits(n) { return n.habits.length ? h('section.panel.glass.lens.back-habits', { key: 'habits', 'aria-label': 'Habits' }, h('div.head', null, h('h2', { text: 'Habits' })), h('ul.budgets.scroll', { 'data-sk': 'back-habits' }, n.habits.map((x) => h('li.budget', { key: x.habit.id }, h('span.budget-name', { text: x.habit.name, dir: 'auto' }), h('span.budget-nums', { text: `${x.kept} of ${x.due}` }), h('span.mbar.saved', { role: 'img', 'aria-label': `${Math.round((x.kept / (x.due || 1)) * 100)} percent` }, h('i', { style: `transform:scaleX(${Math.min(1, x.kept / (x.due || 1)).toFixed(4)})` })))))) : null; }

/* ---- patterns ---- */
function patterns() {
  const list = R.patterns(all(), A.today(), { closed: closed() });
  return h('div.scroll.back-patterns', { key: 'patterns', 'data-sk': 'patterns' }, list.length ? h('div.pattern-grid', { key: 'g' }, list.map((p) => h('section.panel.glass.lens.pattern.' + p.state, { key: p.id, 'aria-label': p.title }, h('h2', { text: p.title }), h('p', { text: R.patternSay(p) }), h('ul.budgets', null, p.sides.map((s) => h('li.budget', { key: s.name }, h('span.budget-name', { text: s.name }), h('span.budget-nums', null, h('b', { text: p.state === 'little' ? '' : s.say }), h('span.dim', { text: many(s.days, 'day') })), p.state === 'little' ? null : h('span.mbar' + (p.state === 'apart' ? '.saved' : ''), { 'aria-hidden': 'true' }, h('i', { style: `transform:scaleX(${Math.min(1, s.value / p.scale).toFixed(4)})` })))))))) : h('p.empty', { key: 'none', text: 'Patterns need days to look at: moods, workouts, sleep, focus, meals or spending. They show here by themselves.' }),
    h('p.help', { key: 'h', text: `From the last four months.${closed() ? ' Mood and money are locked.' : ''} This only shows what went together. It cannot say that one thing causes another.` }));
}

/* ---- "Copy for AI" ---- */
const ask = { what: 'week', id: '', journal: false, money: false };
function copyPanel(fk) {
  const anchor = document.querySelector(`[data-fk="${fk}"]`); if (!anchor) return; const goals = all().goals.filter((g) => !g.done), p = pageOf(), span = () => (ask.what === 'month' ? R.monthOf(p.month) : R.weekOf(p.week, ws())), text = () => R.forAI(all(), ask.what, { ...span(), today: A.today(), id: ask.id, journal: ask.journal && !A.shut('journal'), money: ask.money && !A.shut('money'), ...ways() }); if (!goals.some((g) => g.id === ask.id)) ask.id = goals[0]?.id || '';
  const tick = (k, t) => h('button.poprow.xl', { type: 'button', key: k, role: 'checkbox', 'aria-checked': String(ask[k]), 'data-fk': 'ai-' + k, onclick() { if (!ask[k] && A.shut(k)) { A.closePop(true); A.unlocked(() => { ask[k] = true; copyPanel(fk); }); return; } ask[k] = !ask[k]; A.popRedraw(); } }, h('span.tick', { 'aria-checked': String(ask[k]), 'aria-hidden': 'true' }, icon('check')), h('span', { text: t }));
  A.panel(anchor, 'Copy for AI', () => [h('div.ai-copy', { key: 'c' }, h('h3', { text: 'Copy for AI' }), h('div.seg', { role: 'group', 'aria-label': 'What to copy' }, [['week', days(R.weekOf(p.week, ws()).from, R.weekOf(p.week, ws()).to)], ['month', name(p.month)], ...(goals.length ? [['goal', 'A goal']] : [])].map(([k, t]) => h('button', { type: 'button', key: k, text: t, 'aria-pressed': String(ask.what === k), 'data-fk': 'ai-' + k, onclick: () => { ask.what = k; A.popRedraw(); } }))),
    ask.what === 'goal' ? h('select.field', { key: 'g', 'aria-label': 'Which goal', 'data-fk': 'ai-which', onchange() { ask.id = this.value; A.popRedraw(); } }, goals.map((g) => h('option', { value: g.id, text: g.title, selected: g.id === ask.id }))) : h('div.poplist', { key: 'l' }, A.on('journal') ? tick('journal', 'Add my journal and answers') : null, A.on('money') || A.on('savings') ? tick('money', 'Add my money') : null),
    h('textarea.field.ai-text', { key: 't-' + ask.what, readonly: '', rows: 10, 'aria-label': 'What will be copied', 'data-draft': true, 'data-fk': 'ai-text', value: text() }), h('p.help', { text: 'This only copies. Nothing is sent until you paste it into an AI app yourself.' }), h('div.pop-foot', null, h('button.btn.solid', { type: 'button', text: 'Copy', 'data-first': '', 'data-fk': 'ai-copy', onclick() { const no = window.planner.copy(text()); A.closePop(true); A.toast(no ? 'That could not be copied.' : 'Copied. Paste it into your AI app.'); } })))]);
}
const copyButton = () => h('button.btn', { type: 'button', text: 'Copy for AI', 'data-fk': 'bk-ai', onclick: () => { ask.journal = ask.money = false; if (ui.back === 'month') ask.what = 'month'; else if (ui.back !== 'patterns') ask.what = 'week'; copyPanel('bk-ai'); } });

/* ---- one page as a PDF ---- */
let making = false;
async function pdf(ym) {
  if (making) return; making = true; A.render(); const m = R.monthOf(ym), state = all(), n = R.numbers(state, m.from, m.to, A.today()), page = paper({ state, ym, title: name(ym), n, rows: R.lines(n, R.before(state, m.from, m.to, A.today(), true), ways()), areas: R.areaTime(state, m.from, m.to, A.today(), n), then: D.MONTH_NAMES[+M.prev(ym).slice(5) - 1], today: A.today(), money: A.on('money') && !A.shut('money') ? M.month(state, ym, A.today()) : null });
  try { document.body.append(page); const bytes = await window.planner.pagePdf(); if (!bytes || typeof bytes === 'string') throw new Error('no page'); A.download(`${name(ym).toLowerCase().replace(' ', '-')}-report.pdf`, bytes, 'application/pdf'); A.toast(`${name(ym)} saved as a PDF`); }
  catch (e) { console.error(e); A.toast('The PDF could not be made.'); } finally { page.remove(); making = false; A.render(); }
}

/* ---- the screen ---- */
const tabs = () => h('div.seg', { role: 'group', 'aria-label': 'What to show' }, [['week', 'Week'], ['month', 'Month'], ['patterns', 'Patterns']].map(([k, t]) => h('button', { type: 'button', text: t, 'aria-pressed': String((ui.back || 'week') === k), 'data-fk': 'bk-' + k, onclick: () => { ui.back = k; A.render(); } })));
const nav = (what, prev, next, last, usualOne, go) => h('div.bar-nav', { key: 'nav' }, h('button.icon-btn', { type: 'button', title: `The ${what} before`, 'aria-label': `The ${what} before`, 'data-fk': 'bk-prev', onclick: () => go(prev) }, icon('left')), h('button.icon-btn', { type: 'button', title: `The next ${what}`, 'aria-label': `The next ${what}`, disabled: last, 'data-fk': 'bk-next', onclick: () => go(next) }, icon('right')), h('button.btn', { type: 'button', text: 'Latest', disabled: usualOne, 'data-fk': 'bk-latest', onclick: () => go(null) }));
A.views.review = {
  render(root) {
    const t = A.today(), p = pageOf(), now = running(), back = ui.back || 'week', page = (bar, body) => A.patch(root, h('div.pageview.backview', null, h('div.bar', null, h('h1.title.fadein', { text: 'Looking back' }), tabs(), bar, h('span.grow'), h('div.back-ways', { key: 'w' }, back === 'month' ? h('button.btn', { type: 'button', key: 'pdf', text: making ? 'Making it\u2026' : 'Save as PDF', disabled: making, 'data-fk': 'bk-pdf', onclick: () => pdf(p.month) }) : null, copyButton())), body));
    if (back === 'patterns') { page(null, patterns()); return; }
    if (back === 'month') {
      const m = R.monthOf(p.month), n = R.numbers(all(), m.from, m.to, t), then = M.prev(p.month), b = R.before(all(), m.from, m.to, t, true), r = R.ready(t, A.nowMin(), ws()); if (r.month === p.month) saw(p.month);
      page(nav('month', M.prev(p.month), M.next(p.month), p.month >= now.month, p.month === usual().month, (ym) => { ui.backMonth = ym; A.render(); }), h('div.three', { key: 'm-' + p.month }, h('div.back-col', null, numbers(n, b, name(p.month), D.MONTH_NAMES[+then.slice(5) - 1] + (b.to < R.monthOf(then).to ? ` 1 to ${+b.to.slice(8)}` : ''), A.on('money') ? h('div', { key: 'bud' }, h('button.btn.small', { type: 'button', text: `Set the budget for ${D.MONTH_NAMES[+nextMonthOf(p.month, t).slice(5) - 1]}`, 'data-fk': 'bk-budget', onclick: () => { ui.moneyPots = false; ui.moneyMonth = nextMonthOf(p.month, t); A.go('money'); } })) : null)), h('div.back-col', null, areas(m.from, m.to, n), habits(n)), checkIn(p.month))); return;
    }
    const w = R.weekOf(p.week, ws()), n = R.numbers(all(), w.from, w.to, t), r = R.ready(t, A.nowMin(), ws()); if (r.week === w.from) saw(w.from);
    page(nav('week', D.addDays(w.from, -7), D.addDays(w.from, 7), w.from >= now.week, w.from === usual().week, (d) => { ui.backWeek = d; A.render(); }), h('div.three', { key: 'w-' + w.from }, h('div.back-col', null, numbers(n, R.before(all(), w.from, w.to, t), days(w.from, w.to), 'Week before'), areas(w.from, w.to, n)), lists(n), words(w.from)));
  },
  dayChange() { ui.backWeek = ui.backMonth = null; }, escape() { if (ui.back === 'patterns') ui.back = 'week'; else if (ui.backWeek || ui.backMonth) ui.backWeek = ui.backMonth = null; else return; A.render(); },
};

/* ---- a review that is ready and was not looked at yet: a small light on its place in the menu, and a line before sleep ---- */
A.reviewWaits = () => { if (!A.on('review')) return null; const t = A.today(), r = R.ready(t, A.nowMin(), ws()), w = R.weekOf(r.week, ws()); if (D.diffDays(w.to, t) > 3 || S.get().reviews[r.week]?.seen || !has(w.from, w.to)) return null; return { from: w.from, go: () => { ui.back = 'week'; ui.backWeek = null; A.go('review'); } }; };
function dot() { const b = document.querySelector('#rail button[data-view="review"]'); if (b) b.classList.toggle('waits', !!A.reviewWaits()); }
S.on((why) => { if (why !== 'status') dot(); }); setInterval(dot, 30000); setTimeout(dot);

/* ---- the facts of a day, beside its entry in the journal ---- */
A.dayFacts = (day) => { const l = R.facts(all(), day, A.today()); return l.length ? h('div.day-facts', { key: 'facts', 'data-new': '', 'aria-label': 'What happened that day' }, h('h3', { text: day === A.today() ? 'Today so far' : 'That day' }), h('ul', null, l.map((x) => h('li', { key: x.id }, icon(x.id === 'moon' ? 'M19 14.6A7.6 7.6 0 0 1 9.4 5a7.6 7.6 0 1 0 9.6 9.6z' : x.id), h('span', { text: x.words, dir: 'auto' }))))) : null; };
