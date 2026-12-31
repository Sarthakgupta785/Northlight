/* Money: what was spent and what came in, the budget of each month, and what is put aside for savings goals. Rupees only. The planner keeps track; it never moves anything.
   state.money: { id, date, amount, what, cat, in: true for money that came in }. state.pots: savings goals. own.spend: { cats, learned, budget }.
   No screens, no saving, no internet. */
import D from './dates.js';
import { between, amount as challenge, FIRST } from './savings.js';

const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), text = (x, max) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max) : ''), cents = (n) => Math.round(n * 100) / 100;
export const MOST = 1e8, NEAR = 0.8, OTHER = 'other', valid = (n) => Number.isFinite(n) && n > 0 && n <= MOST;
export const rupees = (n) => (n < 0 ? '\u2212' : '') + '\u20b9' + Math.abs(cents(n)).toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(cents(n)) ? 0 : 2, maximumFractionDigits: 2 });

/* ---- the categories, and the words that belong to them ---- */
const LIST = [
  ['food', 'Food', 'food lunch dinner breakfast brunch snack snacks coffee tea chai restaurant swiggy zomato pizza burger samosa momos momo sandwich juice cafe canteen mess tiffin dosa biryani thali maggi dominos mcdonalds kfc starbucks shake icecream dessert sweets chaat'],
  ['groceries', 'Groceries', 'groceries grocery vegetables veggies sabzi fruit fruits milk eggs egg chicken fish paneer curd dahi rice atta oats dal bread supermarket kirana blinkit zepto instamart bigbasket dmart'],
  ['transport', 'Transport', 'transport uber ola rapido auto rickshaw bus metro train cab taxi petrol fuel diesel parking toll fastag flight ticket tickets irctc bike scooty'],
  ['bills', 'Rent and bills', 'rent bill bills electricity recharge wifi internet broadband phone mobile water gas maintenance hostel laundry emi insurance subscription netflix spotify'],
  ['health', 'Health and gym', 'health gym protein whey creatine medicine medicines tablets doctor pharmacy chemist dentist hospital clinic supplement supplements test haircut salon'],
  ['study', 'Education', 'education book books course courses fee fees tuition coaching exam college stationery pen pens notebook notebooks print prints printout xerox photocopy udemy'],
  ['shopping', 'Shopping', 'shopping clothes shirt tshirt jeans shoes socks jacket watch bag amazon flipkart myntra headphones charger cable electronics'],
  ['fun', 'Fun', 'fun movie movies cinema game games concert party trip outing gift gifts bowling drinks'],
  [OTHER, 'Other', ''],
];
export const CATS = LIST.map(([id, name]) => ({ id, name })); const WORDS = new Map(LIST.flatMap(([id, , words]) => words.split(' ').filter(Boolean).map((w) => [w, id])));
export const cats = (own) => own?.spend?.cats || CATS, catName = (own, id) => cats(own).find((c) => c.id === id)?.name || cats(own).find((c) => c.id === OTHER).name;
const norm = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), has = (own, id) => cats(own).some((c) => c.id === id);
/* what was corrected before comes first, then the name of a category, then the words above */
export function sort(what, own) {
  const t = norm(what), learned = own?.spend?.learned || {}, words = t.split(' '), ok = (id) => (id && has(own, id) ? id : null); if (!t) return OTHER; if (ok(learned[t])) return learned[t];
  const said = cats(own).find((c) => c.id !== OTHER && (norm(c.name) === t || (norm(c.name).length > 2 && ` ${t} `.includes(` ${norm(c.name)} `)))); if (said) return said.id;
  for (const w of words) if (ok(learned[w])) return learned[w]; for (const w of words) if (ok(WORDS.get(w)) || ok(WORDS.get(w.replace(/s$/, '')))) return WORDS.get(w) || WORDS.get(w.replace(/s$/, '')); return OTHER;
}
/* the next time the same words go where they were put this time. s: the planner, inside a change */
export function learn(s, what, cat) { const t = norm(what); if (!t || t.length > 60) return; const spend = (s.own.spend ||= {}), l = { ...spend.learned }; delete l[t]; if (sort(t, { spend: { ...spend, learned: l } }) !== cat) l[t] = cat; const all = Object.entries(l).slice(-300); if (all.length) spend.learned = Object.fromEntries(all); else delete spend.learned; if (!Object.keys(spend).length) delete s.own.spend; }

/* ---- a sentence: "240 lunch", "spent 1,200 on shoes yesterday", "got 5k from dad" ---- */
const NUM = '(\\d[\\d,]*(?:\\.\\d+)?)\\s*(k|thousand|lakhs?|lacs?|crores?|cr)?', TIMES = { k: 1e3, thousand: 1e3, lakh: 1e5, lac: 1e5, crore: 1e7, cr: 1e7 }, SIGN = '(?:\\u20b9|rs\\.?|inr|rupees?)';
const NOT = '(?!\\s*(?:hours?|hrs?|hr|h|minutes?|mins?|min|seconds?|secs?|days?|weeks?|months?|years?|km|kms|kg|kgs|gm|g|ml|litres?|liters?|pages?|reps?|sets?|am|pm|%|:\\d|x\\s*\\d|st|nd|rd|th)\\b)(?![\\d:%])';
const MONTHS = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?', DAYS = 'sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?';
const IN = /^(?:received|recieved|got|earned|income|salary|stipend|refund(?:ed)?|cashback|credited|pocket money|allowance)\b/i, IN_WORD = /\b(?:salary|stipend|pocket money|allowance|refund(?:ed)?|cashback|income|scholarship)\b/i, OUT = /^(?:spent|spend|paid|pay|bought|gave|expense)\b/i, AHEAD = /\b(?:tomorrow|tonight|next|later|to(?:-|\s)?do|will|should|must|need to|have to|remind)\b/i;
/* the day that was meant: never one that is still to come */
function dayIn(t, today) {
  let m; const cut = (x) => (t.slice(0, x.index) + ' ' + t.slice(x.index + x[0].length)), last = (n) => D.addDays(today, -((D.dow(today) - n + 7) % 7));
  if ((m = /\b(?:the )?day before yesterday\b/i.exec(t))) return [D.addDays(today, -2), cut(m)]; if ((m = /\byesterday\b/i.exec(t))) return [D.addDays(today, -1), cut(m)]; if ((m = /\btoday\b/i.exec(t))) return [today, cut(m)];
  if ((m = new RegExp(`\\b(?:on\\s+)?(?:(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS})|(${MONTHS})\\s+(\\d{1,2})(?:st|nd|rd|th)?)\\b(?!\\s*(?:k|lakh))`, 'i').exec(t))) {
    const d = +(m[1] || m[4]), mo = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf((m[2] || m[3]).slice(0, 3).toLowerCase()) / 3 + 1, y = D.parts(today).y; for (const yy of [y, y - 1]) { const x = d >= 1 && d <= D.daysInMonth(yy, mo) ? D.ymd(yy, mo, d) : null; if (x && x <= today) return [x, cut(m)]; }
  }
  if ((m = new RegExp(`\\b(?:(?:on|last)\\s+(${DAYS})|(sunday|monday|tuesday|wednesday|thursday|friday|saturday))\\b`, 'i').exec(t))) return [last(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf((m[1] || m[2]).slice(0, 3).toLowerCase())), cut(m)];
  return [null, t];
}
const value = (n, times) => cents(parseFloat(n.replace(/,/g, '')) * (times ? TIMES[times.toLowerCase().replace(/s$/, '')] || 1 : 1));
/* the amount: the number with a rupee sign, else the largest one that is not a length of time, a weight or the like */
function amountIn(t) {
  let m = new RegExp(`(?:${SIGN}\\s*${NUM})|(?:${NUM}\\s*(?:${SIGN}|/-))(?![a-z])`, 'i').exec(t); if (m) return { amount: m[1] ? value(m[1], m[2]) : value(m[3], m[4]), at: m.index, size: m[0].length, marked: true };
  let best = null; const re = new RegExp(`(?<![\\p{L}\\d.,:/-])${NUM}(?![\\p{L}])${NOT}`, 'giu'); while ((m = re.exec(t))) { const amount = value(m[1], m[2]); if (!best || amount > best.amount) best = { amount, at: m.index, size: m[0].length, marked: false }; } return best;
}
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/* one of them. sure: said so that it can only be money, for a box where other things are typed too */
function one(piece, o, before) {
  let t = piece.trim().replace(/[.!]+$/, ''), plus = /^\+\s*/.test(t); t = t.replace(/^[+\u2212-]\s*/, ''); if (!t) return null; const [date, rest] = dayIn(t, o.today), a = amountIn(rest); if (!a || !valid(a.amount)) return null;
  const says = IN.test(rest.trim()), out = OUT.test(rest.trim()), into = plus || (says && !out) || (!out && IN_WORD.test(rest)) || (!out && !!before?.in), starts = new RegExp(`^\\s*(?:${SIGN})?\\s*\\d`, 'i').test(rest);
  if (o.strict && (AHEAD.test(piece) || !(before || (out && /^(?:spent|paid|bought|gave)\b/i.test(rest.trim()) && (a.marked || /^(?:spent|paid)\s+[\d\u20b9r]/i.test(rest.trim()) || /\s(?:for|of)\s*$/i.test(rest.slice(0, a.at)))) || (says && (a.marked || IN_WORD.test(rest) || /^(?:received|recieved|earned|got)\s+\d[\d,.]*k?\s+(?:from|as|for)\b/i.test(rest.trim()))) || (a.marked && starts)))) return null;
  let what = (rest.slice(0, a.at) + ' ' + rest.slice(a.at + a.size)).replace(/\s+/g, ' ').trim().replace(IN, (x) => (/salary|stipend|refund|cashback|pocket|allowance/i.test(x) ? x : '')).replace(OUT, '').trim(); for (let was = null; was !== what;) { was = what; what = what.replace(/^(?:on|for|to|at|from|of|as|in|with|the|a|an|and|:|-|,)\s+/i, '').replace(/\s+(?:on|for|to|at|from|of|as|in|with|and|the|:|-|,)$/i, '').replace(/^[\s,:-]+|[\s,:-]+$/g, ''); }
  if (/^(?:on|for|to|at|from|of|as|in|with|the)$/i.test(what)) what = ''; return { amount: a.amount, what: upper(what.slice(0, 120)), in: into, date: date || before?.date || o.today, saidDay: !!date };
}
/* text -> the entries in it, or null. o: { today, own, strict } */
export function read(text, o) {
  const t = String(text || '').trim(); if (!t || t.length > 600) return null; const parts = t.split(/\s*(?:;|\n|,(?!\d)|\s(?:and|plus|&)\s)\s*/i).filter(Boolean), out = [];
  if (parts.length > 1 && parts.every((p) => amountIn(dayIn(p, o.today)[1]))) for (const p of parts) { const x = one(p, o, out[0] || null); if (!x) { out.length = 0; break; } out.push(x); }
  /* beside something else, "spent 60 on auto, call mom at 6pm", each part is read by itself */
  if (!out.length && o.strict && (t.split(/;|\n|,(?!\d)/).filter((x) => x.trim()).length > 1 || /\b(?:at\s+\d|\d{1,2}(?::\d\d)?\s*[ap]m\b)/i.test(t))) return null;
  if (!out.length) { const x = one(t, o, null); if (!x) return null; out.push(x); } if (out.length > 1 && !out[0].saidDay) { const d = out.find((x) => x.saidDay)?.date; if (d) for (const x of out) if (!x.saidDay) x.date = d; }
  return out.map(({ saidDay, ...x }) => ({ ...x, cat: x.in ? null : sort(x.what, o.own) }));
}
export const entry = (id, x) => ({ id, date: x.date, amount: cents(x.amount), what: text(x.what, 120), ...(x.in ? { in: true } : { cat: x.cat }) });
export const nameOf = (x, own) => x.what || (x.in ? 'Income' : catName(own, x.cat));

/* ---- a month ---- */
export const monthOf = (day) => day.slice(0, 7), prev = (ym) => monthOf(D.addDays(ym + '-01', -1)), next = (ym) => monthOf(D.addDays(ym + '-28', 5));
const ends = (ym) => { const { y, m } = D.parts(ym + '-01'); return D.ymd(y, m, D.daysInMonth(y, m)); };
/* a budget stays until it is changed, so an old month keeps the one it had */
export function budgetOf(own, ym) { const b = own?.spend?.budget || {}, k = Object.keys(b).filter((x) => x <= ym).sort().at(-1); return k ? b[k] : {}; }
/* n: null takes it away. From this month on */
export function setBudget(s, ym, cat, n) { const spend = (s.own.spend ||= {}), now = { ...budgetOf(s.own, ym) }; if (n == null) delete now[cat]; else now[cat] = n; spend.budget = { ...spend.budget, [ym]: now }; for (const k of Object.keys(spend.budget)) if (k > ym) { const x = { ...spend.budget[k] }; if (n == null) delete x[cat]; else x[cat] = n; spend.budget[k] = x; } }
const sum = (l, f = (x) => x) => cents(l.reduce((n, x) => n + f(x), 0));
export const savedIn = (state, from, to) => cents((state.own?.off?.includes('savings') ? 0 : between(state.savings || {}, from, to)) + sum((state.pots || []).flatMap((p) => p.puts).filter((x) => x.date >= from && x.date <= to), (x) => x.n));
/* what the challenge asks for in this month */
export function challengeIn(ym) { let n = 0; for (let d = ym + '-01'; d <= ends(ym); d = D.addDays(d, 1)) if (d >= FIRST) n += challenge(d); return n; }

/* ---- savings goals: { id, name, target, by: a month or null, each: rupees a month or null, created, puts: [{ id, date, n }] } ---- */
export const inPot = (p, until = '9999') => sum(p.puts.filter((x) => x.date <= until), (x) => x.n);
/* what this month should bring: the rest divided by the months that are left, or the amount that was typed */
export function asks(p, ym) {
  const before = inPot(p, D.addDays(ym + '-01', -1)), left = cents(p.target - before); if (left <= 0 || ym < monthOf(p.created)) return 0; if (!p.by) return Math.min(p.each || 0, left);
  let n = 1; for (let m = ym; m < p.by && n < 600; m = next(m)) n++; return Math.ceil(left / n);
}
/* when it is reached at this pace, as a month, or null */
export function reached(p, ym) { const a = asks(p, ym), left = cents(p.target - inPot(p)); if (left <= 0) return null; if (p.by) return p.by >= ym ? p.by : ym; if (!a) return null; let m = ym, n = cents(left - Math.max(0, a - sum(p.puts.filter((x) => monthOf(x.date) === ym), (x) => x.n))); for (let i = 0; n > 0 && i < 600; i++) { m = next(m); n -= a; } return m; }
/* what is set aside in a month, one line for each: the challenge and the goals */
export function aside(state, ym) {
  const from = ym + '-01', to = ends(ym), out = []; if (!state.own?.off?.includes('savings')) { const n = challengeIn(ym); if (n) out.push({ id: 'challenge', name: '365-day challenge', plan: n, done: between(state.savings || {}, from, to) }); }
  for (const p of state.pots || []) { const plan = asks(p, ym), done = sum(p.puts.filter((x) => x.date >= from && x.date <= to), (x) => x.n); if (plan || done) out.push({ id: p.id, name: p.name, plan, done }); } return out;
}

/* everything about one month. until: the last day that counts, for a fair look at last month */
export function month(state, ym, today, until = ends(ym)) {
  const from = ym + '-01', to = until < ends(ym) ? until : ends(ym), list = (state.money || []).filter((x) => x.date >= from && x.date <= to), out = list.filter((x) => !x.in), budget = budgetOf(state.own, ym), all = cats(state.own), known = new Set(all.map((c) => c.id)), put = aside(state, ym), at = (x) => (known.has(x.cat) ? x.cat : OTHER);
  const rows = all.map((c) => { const mine = out.filter((x) => at(x) === c.id), spent = sum(mine, (x) => x.amount), n = budget[c.id] ?? null, share = n == null ? null : n > 0 ? spent / n : spent > 0 ? 9.99 : 0; return { ...c, spent, count: mine.length, budget: n, share, state: share == null ? null : spent > n ? 'over' : share >= NEAR && spent > 0 ? 'near' : 'fine' }; });
  const income = sum(list.filter((x) => x.in), (x) => x.amount), spent = sum(out, (x) => x.amount), planned = sum(put, (x) => x.plan), budgets = sum(rows, (r) => r.budget || 0);
  return { ym, from, to: ends(ym), list, income, spent, saved: savedIn(state, from, to), left: cents(income - spent - savedIn(state, from, to)), rows, budgets, planned, aside: put, free: income || budgets ? cents(income - budgets - planned) : null, days: ym === monthOf(today) ? D.diffDays(today, ends(ym)) + 1 : 0 };
}
/* the month before, up to the same day while this one is still running, as half a month against a whole one says nothing */
export function before(state, ym, today) { const p = prev(ym), running = ym === monthOf(today), d = +today.slice(8), until = running ? (d >= +ends(p).slice(8) || today === ends(ym) ? ends(p) : `${p}-${D.pad(d)}`) : ends(p); return { ...month(state, p, today, until), until, whole: until === ends(p) }; }
/* the categories that need a word: 80% of the budget is used, or all of it */
export const warnings = (state, today) => month(state, monthOf(today), today).rows.filter((r) => r.state === 'near' || r.state === 'over').sort((a, b) => b.share - a.share);
export const warnText = (r) => (r.state === 'over' ? `${r.name} is ${rupees(r.spent - r.budget)} over its budget of ${rupees(r.budget)}` : r.spent === r.budget ? `${r.name} has used its whole budget of ${rupees(r.budget)}` : `${r.name} is at ${Math.floor(r.share * 100)}% of its budget, ${rupees(r.budget - r.spent)} left`);
/* what a new entry pushed over a line: 80% or all of it */
export function crossed(was, is) { const a = new Map(was.rows.map((r) => [r.id, r.state])); return is.rows.filter((r) => (r.state === 'near' && a.get(r.id) === 'fine') || (r.state === 'over' && a.get(r.id) !== 'over')); }

/* ---- repairing what was kept ---- */
export function cleanMoney(list) { const seen = new Set(), out = []; for (const x of Array.isArray(list) ? list : []) { const id = String(x?.id || '').slice(0, 80), amount = cents(+x?.amount); if (!id || seen.has(id) || !D.isDateStr(x.date) || !valid(amount)) continue; seen.add(id); out.push({ id, date: x.date, amount, what: text(x.what, 120), ...(x.in ? { in: true } : { cat: text(x.cat, 80) || OTHER }) }); } return out; }
export function cleanPots(list) {
  const seen = new Set(), out = []; for (const x of Array.isArray(list) ? list : []) { const id = String(x?.id || '').slice(0, 80), name = text(x?.name, 80), target = cents(+x?.target); if (!id || !name || seen.has(id) || !valid(target) || out.length >= 100) continue; seen.add(id); const ids = new Set();
    out.push({ id, name, target, by: /^\d{4}-(0[1-9]|1[0-2])$/.test(x.by) ? x.by : null, each: valid(+x.each) ? cents(+x.each) : null, created: D.isDateStr(x.created) ? x.created : D.at(new Date()).today, puts: (Array.isArray(x.puts) ? x.puts : []).filter((y) => y?.id && !ids.has(String(y.id)) && ids.add(String(y.id)) && D.isDateStr(y.date) && valid(Math.abs(+y.n))).map((y) => ({ id: String(y.id), date: y.date, n: cents(+y.n) })) }); } return out;
}
export function cleanSpend(d) {
  d = obj(d); const o = {}; if (Array.isArray(d.cats)) { const seen = new Set(), l = []; for (const x of d.cats) { const id = String(x?.id || '').slice(0, 80), name = text(x?.name, 80); if (!id || !name || seen.has(id) || l.length >= 40) continue; seen.add(id); l.push({ id, name }); } if (!seen.has(OTHER)) l.push({ id: OTHER, name: 'Other' }); o.cats = l; }
  const learned = Object.entries(obj(d.learned)).filter(([k, v]) => k && k.length <= 60 && typeof v === 'string' && v).slice(-300); if (learned.length) o.learned = Object.fromEntries(learned.map(([k, v]) => [k, v.slice(0, 80)]));
  const budget = {}; for (const [ym, b] of Object.entries(obj(d.budget))) if (/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) budget[ym] = Object.fromEntries(Object.entries(obj(b)).filter(([, n]) => Number.isFinite(n) && n >= 0 && n <= MOST).map(([k, n]) => [k, cents(n)])); if (Object.keys(budget).length) o.budget = budget; return Object.keys(o).length ? o : null;
}
/* "5,000", "5k", "1.2 lakh". null: that is no amount */
export function amountOf(t) { const m = new RegExp(`^\\s*(?:${SIGN})?\\s*${NUM}\\s*(?:${SIGN}|/-)?\\s*$`, 'i').exec(String(t ?? '')); const n = m ? value(m[1], m[2]) : NaN; return Number.isFinite(n) && n >= 0 && n <= MOST ? n : null; }
