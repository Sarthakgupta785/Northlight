/* The small tools every screen uses: making elements, redrawing only what changed, and the icons. */
export const $ = (id) => document.getElementById(id);

/* h('button.btn.small', { text, onclick, key }, ...children) */
export function h(what, props, ...kids) {
  const [tag, ...names] = what.split('.'), el = document.createElement(tag || 'div'); if (names.length) el.className = names.join(' '); el.on = {};
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue; if (k === 'key') el.key = String(v); else if (k === 'text') el.append(v); else if (k.startsWith('on')) { el[k] = v; el.on[k] = 1; } else if (k === 'value') el.value = v; else if (k === 'style') el.style.cssText = v; else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(5).filter((x) => x != null && x !== false && x !== '')); return el;
}
/* makes what stands in the page the same as what was drawn anew, so a tick can move, the page stays where it was, and typing is not lost */
export function patch(box, list) {
  const kids = [list].flat(5).filter((x) => x != null && x !== false), named = new Map(); for (const c of box.childNodes) if (c.key != null) named.set(c.key, c); let at = box.firstChild;
  for (const n of kids) {
    let o = n.key != null ? named.get(n.key) : at && at.key == null ? at : null; if (o && (o.nodeName !== n.nodeName || (o.key ?? null) !== (n.key ?? null))) o = null;
    if (!o) { box.insertBefore(n, at); continue; } named.delete(n.key); if (o === at) at = at.nextSibling; else box.insertBefore(o, at); same(o, n);
  }
  while (at) { const x = at.nextSibling; at.remove(); at = x; }
}
function same(o, n) {
  if (o.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return; }
  for (const { name, value } of [...n.attributes]) if (o.getAttribute(name) !== value) o.setAttribute(name, value); for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
  for (const k of Object.keys({ ...o.on, ...n.on })) o[k] = n[k] || null; o.on = n.on;
  if ('value' in n && n.nodeName !== 'BUTTON' && o !== document.activeElement && o.value !== n.value) o.value = n.value;
  if (o.nodeName !== 'TEXTAREA') patch(o, [...n.childNodes]);
}

/* the planner's own pictures. checks/phone-site.test.mjs compares them with those of the PC */
const ICONS = {
  today: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8z M12 2.5v2 M12 19.5v2 M5.3 5.3l1.4 1.4 M17.3 17.3l1.4 1.4 M2.5 12h2 M19.5 12h2 M5.3 18.7l1.4-1.4 M17.3 6.7l1.4-1.4',
  week: 'M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z M4 10h16 M8 3v4 M16 3v4',
  habits: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16z M8.5 12.2l2.4 2.4 4.6-5',
  workout: 'M7 7v10 M4 9.5v5 M17 7v10 M20 9.5v5 M7 12h10',
  savings: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17z M9 8h6 M9 10.7h6 M10.2 8c3.6 0 3.6 5.1 0 5.1H9.2l4.4 3.9',
  diet: 'M6.5 3.5v5a2.6 2.6 0 0 0 5.2 0v-5 M9.1 3.5v17 M17.5 13.5v7 M17.5 13.5h-2.9c0-5.4 .9-8.7 2.9-10z',
  flag: 'M6.5 21V4 M6.5 5h11l-2.6 3.9 2.6 3.9h-11',
  plus: 'M12 5v14 M5 12h14', x: 'M6 6l12 12 M18 6L6 18', right: 'M9.5 6l6 6-6 6',
  repeat: 'M5 10V9a3 3 0 0 1 3-3h10 M15.5 3.5L18 6l-2.5 2.5 M19 14v1a3 3 0 0 1-3 3H6 M8.5 20.5L6 18l2.5-2.5',
  check: 'M5 12.5l4.5 4.5L19 7.5', note: 'M6 6h12 M6 10.5h12 M6 15h7',
};
/* only the phone has this one: the moon of Good night */
const OWN = { moon: 'M19.5 14.2A8 8 0 1 1 9.8 4.5a6.4 6.4 0 0 0 9.7 9.7z' };
export function icon(name) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[name] || OWN[name] || name); s.append(p); return s;
}
export const many = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`, upper = (s) => s.charAt(0).toUpperCase() + s.slice(1), and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
/* a round tick that can be pressed anywhere near it */
export const tick = (on, name, fk, press, big) => h('button.tick' + (big ? '.big' : ''), { type: 'button', role: 'checkbox', 'aria-checked': String(!!on), 'aria-label': name, 'data-fk': fk, onclick(e) { e.stopPropagation(); press.call(this, e); } }, icon('check'));
