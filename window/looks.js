/* The background: which picture is behind the planner, and with it the colour (looks/looks.css). Kept with the planner (own.look), so it is in every backup.
   Its own small question to the background part (door.look), because the lock and the first picture come before the planner is loaded. */
import { LOOKS } from '/shared/own.js';
const root = document.documentElement, sure = (x) => (LOOKS.some(([id]) => id === x) ? x : ''), dress = (x) => { if (x) root.dataset.look = x; else delete root.dataset.look; };
let now = sure(window.planner.look()), kept = []; dress(now);

/* its pictures, complete before they are shown: as they are drawn once, they stay. A missing one must never stop anything */
const NAMES = (look) => ['wide', 'tall'].map((size) => (look ? `/looks/${look}-${size}.jpg` : `/look/media/aurora-${size}.jpg`));
async function fetchAll(look) { const list = NAMES(look).map((name) => { const i = new Image(); i.src = name; return i; }); await Promise.allSettled(list.map((i) => i.decode())); return list; }
export async function pictures() { const of = now, list = await fetchAll(of); if (of === now) kept = list; }

/* another one: the picture there was fades away over it */
export async function show(look) {
  look = sure(look); if (look === now) return; now = look; const list = await fetchAll(look); if (look !== now) return; kept = list;
  const photo = document.getElementById('photo'), WP = window.WP; let old = null;
  if (photo?.classList.contains('on') && !WP.glass.calm.matches) { const s = getComputedStyle(photo); old = photo.cloneNode(); old.removeAttribute('id'); for (const k of ['backgroundImage', 'backgroundPosition', 'filter']) old.style[k] = s[k]; for (const x of document.querySelectorAll('.photo.old')) x.remove(); old.classList.add('old'); document.getElementById('sky').after(old); }
  dress(look); WP.sky?.rest(!!look); old?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'ease' }).finished.then(() => old.remove(), () => old.remove());
}
/* follows what is kept: a choice in Settings, Undo, a backup that is loaded, or the other window */
export function follow() { const { store: S, sky } = window.WP, look = () => show(S.get().own.look); sky?.rest(!!now); S.on((why) => { if (why !== 'status') look(); }); look(); }
