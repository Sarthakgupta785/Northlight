/* Joining this phone to the PC: the camera reads the square code on the PC's screen, or the code is typed. Shown until that is done, and again after the PC let the phone go. */
import { $, h } from '../kit.js';
import * as M from '../plan.js';
import { readCode } from '../shared/seal.js';
import { find } from '../shared/square.js';
import { reminding, allow } from '../mail.js';
import { render, toast } from '../app.js';

let way = '', typed = '', wrong = '', busy = false, stream = null, film = null, looking = 0;   /* way: '', 'camera' or 'type' */
const WRONG = { code: 'That is not the code of your PC. Check it and try again.', gone: 'This code is not valid any more. Make a new one on your PC.', away: 'There is no connection right now. Try again in a moment.', camera: 'The camera could not be used. Allow it when the phone asks, or type the code.' };
const home = () => /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;   /* in Safari, before it is on the Home Screen. What is joined there would not be joined in the app */
async function use(text) {
  const secret = readCode(text); if (!secret) { wrong = WRONG.code; render(); return false; } if (busy) return true; stop(); busy = true; wrong = ''; render(); const no = await M.join(secret); busy = false; secret.fill(0);
  if (no) { way = no === 'away' ? way : ''; wrong = WRONG[no]; if (way === 'camera') way = ''; } else { way = typed = ''; toast('Your phone is connected'); } render(); return true;
}
export function stop() { clearTimeout(looking); for (const t of stream?.getTracks() || []) t.stop(); stream = film = null; }
async function camera() {
  way = 'camera'; wrong = ''; render();
  try { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 } } }); if (way !== 'camera') { for (const t of s.getTracks()) t.stop(); return; } stream = s; film = document.createElement('video'); film.setAttribute('playsinline', ''); film.muted = true; film.srcObject = s; await film.play(); render(); look(); }
  catch (e) { console.warn(e.message); stop(); way = 'type'; wrong = WRONG.camera; render(); }
}
/* the middle of the picture, three times a second */
const paper = document.createElement('canvas');
function look() {
  if (!film) return; const w = film.videoWidth, v = film.videoHeight, side = Math.min(w, v); if (side) { const n = Math.min(620, side); paper.width = paper.height = n; const c = paper.getContext('2d', { willReadFrequently: true }); c.drawImage(film, (w - side) / 2, (v - side) / 2, side, side, 0, 0, n, n); let got = null; try { got = find(c.getImageData(0, 0, n, n)); } catch (e) { console.error(e.message); } if (got && readCode(got)) { use(got); return; } } looking = setTimeout(look, 330);
}
const leave = () => { stop(); way = typed = wrong = ''; render(); };
export function connect() {
  const bad = wrong ? h('p.help.warn', { key: 'wrong', role: 'alert', text: wrong }) : null;
  if (busy) return h('section.panel.glass.first', { key: 'busy' }, h('h1', { text: 'Connecting\u2026' }), h('p.help', { text: 'One moment.' }));
  if (home() && !way) return h('section.panel.glass.first', { key: 'home' }, h('h1', { text: 'First, your Home Screen' }), h('ol.steps3', null, h('li', { text: 'Press the Share button below' }), h('li', { text: 'Choose Add to Home Screen' }), h('li', { text: 'Open the planner from there' })), h('p.help', { text: 'Reminders only work from the Home Screen.' }));
  if (way === 'camera') return h('section.panel.glass.scan', { key: 'camera' }, h('h1', { text: 'Point it at the square' }), h('div.finder', { key: 'f', 'aria-label': 'Camera picture' }, film), h('p.help', { text: 'Hold the phone so the whole square on your PC is in the picture.' }), h('div.ways', null, h('button.btn', { type: 'button', text: 'Type the code', 'data-fk': 'co-type', onclick: () => { stop(); way = 'type'; render(); $('view').querySelector('input')?.focus(); } }), h('button.btn', { type: 'button', text: 'Cancel', 'data-fk': 'co-no', onclick: leave })));
  if (way === 'type') return h('form.panel.glass.first.typed', { key: 'type', onsubmit(e) { e.preventDefault(); use(typed); } }, h('h1', { text: 'Type the code' }), h('p.help', { text: 'The 28 letters and digits under the square on your PC.' }), h('input.field.code-field', { type: 'text', value: typed, 'aria-label': 'Code from your PC', placeholder: 'XXXX-XXXX-XXXX-\u2026', autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', maxlength: 60, 'data-fk': 'co-code', oninput() { typed = this.value; if (wrong) { wrong = ''; render(); } } }), bad, h('button.btn.solid.wide', { type: 'submit', text: 'Connect', 'data-fk': 'co-go' }), h('button.btn.ghost.wide', { type: 'button', text: 'Back', 'data-fk': 'co-no', onclick: leave }));
  return h('section.panel.glass.first', { key: 'start' }, h('h1', { text: M.isCut() ? 'Not connected any more' : 'Connect to your PC' }), h('p.help', { text: M.isCut() ? 'Your PC has disconnected this phone, and nothing of your planner is left on it.' : 'On your PC, open Settings, then Your phone, and press Connect. A square code appears.' }), bad, h('button.btn.solid.wide', { type: 'button', 'data-fk': 'co-scan', onclick: camera }, h('span', { text: 'Scan the square code' })), h('button.btn.wide', { type: 'button', text: 'Type it instead', 'data-fk': 'co-type', onclick: () => { way = 'type'; wrong = ''; render(); $('view').querySelector('input')?.focus(); } }));
}

/* ---- the reminders of this phone: asked for once, on Today ---- */
let can = '', asked = 0, asking = false; const check = async () => { asked = Date.now(); const was = can; can = await reminding(); if (was !== can) render(); };
export function allowCard() {
  if (Date.now() - asked > 5000) check(); if (can !== 'ask' && can !== 'no') return null;
  return h('section.panel.glass.allow', { key: 'allow' }, h('h2', { text: 'Reminders on this phone' }), h('p.help' + (can === 'no' ? '.warn' : ''), { text: can === 'no' ? 'They are switched off. In the iPhone\u2019s Settings, open Notifications, then Planner, and allow them.' : 'Your planner can remind you here, also while your PC is off.' }), can === 'no' ? null : h('button.btn.solid', { type: 'button', text: asking ? 'One moment\u2026' : 'Allow reminders', disabled: asking, 'data-fk': 'allow', onclick: async () => { asking = true; render(); let ok = false; try { ok = await allow(); } catch (e) { console.error(e.message); } asking = false; await check(); toast(ok ? 'Reminders are on' : 'Reminders stay off'); if (ok) M.sync(); render(); } }));
}
