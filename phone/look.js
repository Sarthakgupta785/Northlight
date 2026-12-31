/* The background that was chosen on the PC. It comes with the plan. The phone remembers its name, so the right picture is there before the plan is read. */
const root = document.documentElement, KEY = 'look'; let now = null;
export function dress(look) {
  look = /^[a-z]{2,12}$/.test(look || '') ? look : ''; if (look === now) return; now = look;
  if (look) root.dataset.look = look; else delete root.dataset.look; window.WP?.sky?.rest(!!look); try { if (look) localStorage.setItem(KEY, look); else localStorage.removeItem(KEY); } catch { /* it only comes a moment later then */ }
}
let kept = ''; try { kept = localStorage.getItem(KEY); } catch { /* private */ } dress(kept);
/* shown when it is complete, or when it cannot be */
const url = /url\(["']?(.*?)["']?\)/.exec(getComputedStyle(document.getElementById('photo')).backgroundImage)?.[1], img = new Image(), on = () => document.getElementById('photo').classList.add('on'); if (url) { img.src = url; img.decode().then(on, on); }
