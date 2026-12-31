/* What a planner holds, a blank one, and the repair of anything that is loaded, so the screens can trust it. */
/* Moved unchanged from the original planner, where it was part of WP.store. */
import dates from './dates.js';
import parse from './sentence.js';
import train from './workout.js';
import { cleanOwn, cleanItem, cleanLived, cleanHabitMore } from './own.js';
import { cleanDay } from './diet.js';
import { clean as cleanBody } from './body.js';
import { cleanMoney, cleanPots } from './money.js';
import { cleanReviews } from './review.js';

export default (function (D, WP) {
  'use strict';
  var VERSION = 1;

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function localDefaults() {
    var o = { unit: 'ml', weekStart: 1, clock: 24 };
    try {
      var lang = navigator.language || 'en-US';
      if (/-(US|LR|MM)$/i.test(lang)) o.unit = 'oz';
      o.clock = new Intl.DateTimeFormat(lang, { hour: 'numeric' }).resolvedOptions().hour12 === false ? 24 : 12;
      var loc = new Intl.Locale(lang), info = loc.getWeekInfo ? loc.getWeekInfo() : loc.weekInfo;
      if (info && info.firstDay) o.weekStart = info.firstDay === 7 ? 0 : info.firstDay === 6 ? 6 : 1;
      else if (/-(US|CA|MX|JP|BR|AU|PH|IL|IN|ZA|KR|TW|HK|CO|PE|VE|SA)$/i.test(lang)) o.weekStart = 0;
    } catch (e) { }
    return o;
  }
  function blank() {
    var d = localDefaults();
    return {
      v: VERSION,
      profile: { name: '', setup: false, unit: d.unit, target: d.unit === 'oz' ? 64 * WP.parse.OZ : 2000, weekStart: 1, clock: d.clock, reminders: false, sound: false, glass: { oz: 8, ml: 250 }, sizes: { oz: [4, 16, 24], ml: [125, 500, 750] }, lengths: [25, 50, 90], weekView: 'week', weight: d.unit === 'oz' ? 'lb' : 'kg', dist: d.unit === 'oz' ? 'mi' : 'km' },
      items: [], water: {}, habits: [], goals: [], focus: { sessions: [], active: null }, journal: {}, savings: {}, diet: {}, days: {}, body: {}, money: [], pots: [], reviews: {}, own: {}, workout: WP.train.blank()
    };
  }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function str(x, max) { return typeof x === 'string' ? x.slice(0, max || 2000) : ''; }
  function mins(x) { return typeof x === 'number' && isFinite(x) && x >= 0 && x < 1440 ? Math.round(x) : null; }
  function dateMap(x, fn) { var o = {}, src = obj(x); Object.keys(src).forEach(function (k) { if (D.isDateStr(k)) { var v = fn(src[k]); if (v != null) o[k] = v; } }); return o; }
  function cleanRepeat(r) {
    r = obj(r);
    if (['day', 'week', 'month', 'year'].indexOf(r.freq) < 0) return null;
    var o = { freq: r.freq };
    if (r.every > 1 && r.every < 1000) o.every = Math.round(r.every);
    if (r.freq === 'week') o.days = arr(r.days).filter(function (d) { return d >= 0 && d <= 6; });
    if (r.freq === 'month') {
      if ((r.nth === -1 || (r.nth >= 1 && r.nth <= 4)) && r.wd >= 0 && r.wd <= 6) { o.nth = r.nth; o.wd = Math.round(r.wd); }
      else o.dom = r.dom === 'last' ? 'last' : (r.dom >= 1 && r.dom <= 31 ? Math.round(r.dom) : undefined);
    }
    if (D.isDateStr(r.until)) o.until = r.until;
    return o;
  }
  function numbers(x, was, max) { x = arr(x); return was.map(function (w, i) { return x[i] > 0 && x[i] <= max ? +x[i] : w; }); }
  /* Repair anything loaded from storage or a backup file so the screens can trust it. */
  function normalize(d) {
    var b = blank(), p;
    d = obj(d); p = obj(d.profile);
    b.profile.name = str(p.name, 60);
    b.profile.setup = !!p.setup;
    if (p.unit === 'ml' || p.unit === 'oz') b.profile.unit = p.unit;
    b.profile.target = p.target >= 100 && p.target <= 20000 ? +p.target : (b.profile.unit === 'oz' ? 64 * WP.parse.OZ : 2000);
    if (p.weekStart === 0 || p.weekStart === 1 || p.weekStart === 6) b.profile.weekStart = p.weekStart;
    if (p.clock === 12 || p.clock === 24) b.profile.clock = p.clock;
    b.profile.glass = { oz: numbers([obj(p.glass).oz], [8], 500)[0], ml: numbers([obj(p.glass).ml], [250], 10000)[0] };
    b.profile.sizes = { oz: numbers(obj(p.sizes).oz, [4, 16, 24], 500), ml: numbers(obj(p.sizes).ml, [125, 500, 750], 10000) };
    b.profile.lengths = numbers(p.lengths, [25, 50, 90], 600).map(Math.round);
    if (['week', 'hours', 'month'].indexOf(p.weekView) >= 0) b.profile.weekView = p.weekView;
    if (p.weight === 'lb' || p.weight === 'kg') b.profile.weight = p.weight;
    if (p.dist === 'mi' || p.dist === 'km') b.profile.dist = p.dist;
    b.profile.reminders = !!p.reminders; b.profile.sound = !!p.sound;
    b.items = arr(d.items).filter(function (x) { return x && typeof x.title === 'string' && x.id; }).map(function (x) {
      var it = { id: String(x.id), title: str(x.title, 500), date: D.isDateStr(x.date) ? x.date : null, time: mins(x.time), dur: x.dur > 0 && x.dur <= 1440 ? Math.round(x.dur) : null, done: !!x.done };
      if (x.doneAt) it.doneAt = D.isDateStr(x.doneAt) ? x.doneAt : null;
      if (it.time == null && ['morning', 'afternoon', 'evening'].indexOf(x.part) >= 0) it.part = x.part;
      if (it.date) { var r = cleanRepeat(x.repeat); if (r) { it.repeat = r; it.skip = arr(x.skip).filter(D.isDateStr); it.doneOn = dateMap(x.doneOn, function (v) { return v ? 1 : null; }); } }
      if (it.date && !it.repeat && D.isDateStr(x.end) && x.end > it.date) it.end = x.end;
      if (x.cal) it.cal = 1;
      if (x.note) it.note = str(x.note, 4000);
      /* small steps inside a plan item. On a repeating one each day has its own ticks. */
      var steps = arr(x.checks).filter(function (c) { return c && typeof c.text === 'string' && c.text.trim(); }).slice(0, 200).map(function (c) {
        var o = { id: String(c.id || uid()), text: str(c.text, 300) };
        if (it.repeat) o.on = dateMap(c.on, function (v) { return v ? 1 : null; }); else o.done = !!c.done;
        return o;
      });
      if (steps.length) it.checks = steps;
      if (x.uid) it.uid = str(x.uid, 300);
      cleanItem(x, it);
      return it;
    });
    b.water = dateMap(d.water, function (list) {
      var out = arr(list).filter(function (e) { return e && e.ml > 0 && e.ml <= 10000; }).map(function (e) { return { id: String(e.id || uid()), ml: +e.ml }; });
      return out.length ? out : null;
    });
    b.habits = arr(d.habits).filter(function (h) { return h && typeof h.name === 'string' && h.id; }).map(function (h) {
      return cleanHabitMore(h, { id: String(h.id), name: str(h.name, 200), days: arr(h.days).filter(function (x) { return x >= 0 && x <= 6; }), created: D.isDateStr(h.created) ? h.created : D.at(new Date()).today, log: dateMap(h.log, function (v) { return v ? 1 : null; }) });
    });
    b.goals = arr(d.goals).filter(function (g) { return g && typeof g.title === 'string' && g.id; }).map(function (g) {
      var t = obj(g.target), o = { id: String(g.id), title: str(g.title, 300), why: str(g.why, 1000), month: g.month >= 1 && g.month <= 12 ? Math.round(g.month) : null, habitId: g.habitId ? String(g.habitId) : null, done: !!g.done, created: D.isDateStr(g.created) ? g.created : D.fromDate(new Date()) };
      o.steps = arr(g.steps).filter(function (s) { return s && typeof s.text === 'string'; }).map(function (s) { return { id: String(s.id || uid()), text: str(s.text, 300), done: !!s.done, doneAt: D.isDateStr(s.doneAt) ? s.doneAt : null }; });
      o.target = t.n > 0 ? { n: +t.n, unit: str(t.unit, 30), have: t.have > 0 ? +t.have : 0 } : null;
      o.marks = dateMap(g.marks, function (v) { return v ? 1 : null; }); if (g.adds && o.habitId) o.adds = true;
      return o;
    });
    var f = obj(d.focus), a = f.active;
    b.focus.sessions = arr(f.sessions).filter(function (s) { return s && D.isDateStr(s.date) && s.minutes > 0; }).map(function (s) { return { id: String(s.id || uid()), date: s.date, minutes: Math.round(s.minutes), label: str(s.label, 300), at: +s.at || 0 }; });
    if (a && a.start > 0 && a.length > 0) b.focus.active = { start: +a.start, length: +a.length, pausedAt: a.pausedAt > 0 ? +a.pausedAt : null, paused: +a.paused || 0, itemId: a.itemId ? String(a.itemId) : null, label: str(a.label, 300) };
    b.workout = WP.train.clean(d.workout, uid);
    var kept = obj(d.savings);
    Object.keys(kept).forEach(function (k) { var on = obj(kept[k]).on; if (D.isDateStr(k) && k >= '2027-01-01' && kept[k]) b.savings[k] = { on: D.isDateStr(on) && on > k ? on : k }; });
    b.diet = dateMap(d.diet, cleanDay);
    b.days = dateMap(d.days, cleanLived);
    b.body = dateMap(d.body, cleanBody);
    b.money = cleanMoney(d.money);
    b.pots = cleanPots(d.pots);
    b.reviews = cleanReviews(d.reviews);
    b.own = cleanOwn(d.own);
    b.journal = dateMap(d.journal, function (e) {
      e = obj(e); var o = { text: str(e.text, 50000), mood: e.mood >= 1 && e.mood <= 5 ? Math.round(e.mood) : null };
      return o.text || o.mood ? o : null;
    });
    return b;
  }

  return { VERSION: VERSION, uid: uid, blank: blank, normalize: normalize };
})(dates, { parse: parse, train: train });
