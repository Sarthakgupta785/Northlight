/* In Settings, under "You": the keys that open quick capture from any program. Press the button, then the new keys. */
const A = window.WP.app, h = A.h, door = window.planner, NAMES = { Control: 'Ctrl' }; let choosing = false;
const shown = (keys) => keys.split('+').map((k) => NAMES[k] || k).join(' + ');
function leave() { if (!choosing) return; choosing = false; door.captureKeys(door.captureKeys().keys); A.render(); }
/* the key itself, whatever Alt or Shift would turn it into */
const keyOf = (e) => (/^(?:Key([A-Z])|Digit(\d)|(F\d+))$/.exec(e.code) || []).slice(1).find(Boolean);
function pressed(e) {
  if (!choosing || e.key === 'Tab') return; e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') { leave(); return; }
  if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return;
  const was = door.captureKeys().keys, key = keyOf(e), wish = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', key || '?'].filter(Boolean).join('+'), now = door.captureKeys(wish);
  if (now.problem === 'taken') A.toast(`Another program already uses ${shown(wish)}. Choose other keys.`); else if (now.problem) A.toast('Use two of Ctrl, Alt and Shift with a letter, a number or an F key.');
  if (now.problem) { door.captureKeys('pause'); return; }
  choosing = false; A.render(); if (now.keys !== was) A.toast(`Quick capture opens with ${shown(now.keys)}`, () => { door.captureKeys(was); A.render(); });
}
A.captureRow = () => {
  const { keys, held } = choosing ? { keys: '', held: true } : door.captureKeys();
  return h('div.set-row', { 'data-new': '' }, h('div.set-label', null, h('span', { text: 'Quick capture' }), h(held ? 'small' : 'small.warn', { text: held ? 'Opens over any program' : 'Another program uses these keys. Press to choose others.' })),
    h('button.btn', { type: 'button', text: choosing ? 'Press the new keys' : shown(keys), 'aria-label': choosing ? 'Press the new keys. Escape keeps the old ones' : `Quick capture opens with ${shown(keys)}. Press to change`, 'data-fk': 's-capture', onclick: () => { if (choosing) return; choosing = true; door.captureKeys('pause'); A.render(); }, onkeydown: pressed, onblur: leave }));
};
