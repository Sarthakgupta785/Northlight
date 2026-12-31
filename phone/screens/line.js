/* A line for the journal, typed here and written under the day's entry on the PC. The journal itself never comes to the phone: only a line that still waits is shown here, and after that only how many there were. */
import { h, many } from '../kit.js';
import * as M from '../plan.js';
import { toast, render } from '../app.js';
let words = '';
export function journalLine(day) {
  if (M.off('journal')) return null; const wait = M.get().journal[day]?.text.trim() || '', n = M.lines(day);
  const add = (e) => { e.preventDefault(); const text = words.trim(); if (!text) return; words = ''; e.target.querySelector('textarea').value = ''; toast('Written in your journal', M.act({ do: 'line', of: day, text })); render(); };
  return h('section.panel.glass.cash', { key: 'line' }, h('h2', { text: 'A line for your journal' }), h('form.cash-form', { onsubmit: add }, h('textarea.field', { rows: 2, value: words, placeholder: 'What was today like?', 'aria-label': 'A line for your journal', 'data-fk': 'line', maxlength: 2000, dir: 'auto', oninput() { words = this.value; } }), h('button.btn.solid', { type: 'submit', text: 'Add', 'data-fk': 'line-add' })),
    h('p.help', { 'aria-live': 'polite', dir: 'auto', text: wait ? `Not on your PC yet: ${wait}` : n ? `${many(n, 'line')} written from this phone. You read them on your PC.` : 'It goes under today\u2019s entry on your PC.' }));
}
