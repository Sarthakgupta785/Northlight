/* Settings: the background. A press shows it at once, and Undo brings the one before back. */
import { LOOKS } from '/shared/own.js';
const { app: A, store: S } = window.WP, { h, icon } = A, ALL = [['', 'Aurora'], ...LOOKS];
function pick(id, name) { if ((S.get().own.look || '') === id) return; const undo = A.change((s) => { if (id) s.own.look = id; else delete s.own.look; }); A.toast(`Background: ${name}`, undo); }
A.lookPanel = () => { const on = S.get().own.look || ''; return h('section.panel.glass.lens.look-panel', { key: 'look', 'data-new': '', 'aria-label': 'Background' }, h('h2', { text: 'Background' }),
  h('div.look-list', { role: 'group', 'aria-label': 'Background' }, ALL.map(([id, name]) => h('button.look-pick', { key: 'l-' + id, type: 'button', 'aria-pressed': String(on === id), 'data-fk': 'look-' + (id || 'aurora'), onclick: () => pick(id, name) },
    h('span.look-pic', null, h('img', { src: `/looks/${id || 'aurora'}-small.jpg`, alt: '', width: 384, height: 216, draggable: 'false' }), h('i', { 'aria-hidden': 'true' }, icon('check'))), h('span', { text: name }))))); };
