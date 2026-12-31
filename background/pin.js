/* The app lock: a PIN for the whole planner, or only for the journal and the savings. It keeps out somebody who sits down at this PC.
   It does not lock the data file. What is kept is never the PIN, only what scrypt makes of it, which takes 0.3 seconds a try. */
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { keyFrom } from './locked.js';

const GOOD = /^\d{6,32}$/, FREE = 5, WAITS = [30, 60, 120, 300, 600, 900], AFTER = [1, 2, 5, 10, 15, 30, 60], LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const waitAfter = (wrong) => (wrong < FREE ? 0 : WAITS[Math.min(wrong - FREE, WAITS.length - 1)]) * 1000;
const scramble = async (text) => { const salt = randomBytes(16).toString('base64'); return { salt, check: (await keyFrom(text, salt)).toString('base64') }; };
const fits = async (kept, text) => { const a = Buffer.from(String(kept?.check), 'base64'), b = await keyFrom(text, String(kept?.salt)); return a.length === b.length && timingSafeEqual(a, b); };
/* 16 letters and digits that cannot be mistaken for each other: more than anybody can try out */
const newCode = () => Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('')).join('-');
const plain = (code) => String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');

/* now: milliseconds that only ever go up, so setting the clock of Windows changes nothing. changed(): it was locked, opened or set */
export function pinLock({ data, now = () => performance.now(), every = 5000, changed = () => {} }) {
  let p = data.note('pin'), locked = !!p, fresh = false, used = now(), busy = Promise.resolve();   /* fresh: opened with the recovery code, so a new PIN may be set without the old one */
  let until = p ? now() + waitAfter(p.wrong) : 0;   /* starting the planner again does not shorten a wait */
  const keep = (x) => { data.note('pin', x); p = x; }, alone = (work) => { const next = busy.then(work); busy = next.catch(() => {}); return next; };
  /* a try counts as wrong before it is looked at, so ending the program in between gains nothing */
  async function guess(pin) {
    if (now() < until) return 'wait'; const wrong = p.wrong + 1; keep({ ...p, wrong }); until = now() + waitAfter(wrong);
    if (!(await fits(p.pin, String(pin)))) { until = now() + waitAfter(wrong); return 'wrong'; } keep({ ...p, wrong: 0 }); until = 0; return null;
  }
  function open() { locked = false; used = now(); changed(); }
  function lock() { if (!p || locked) return; locked = true; fresh = false; changed(); }
  /* the planner was not touched for as long as was chosen */
  function check() { if (p && !locked && now() - used >= p.minutes * 60e3) lock(); }
  const clock = every ? setInterval(check, every) : 0;
  return {
    lock, check, used() { if (!locked) used = now(); }, all: () => locked && p.covers === 'all',
    state: () => ({ set: !!p, locked, fresh, covers: p?.covers ?? 'all', minutes: p?.minutes ?? 5, wait: Math.max(0, Math.ceil((until - now()) / 1000)), left: p ? Math.max(0, FREE - p.wrong) : FREE }),
    /* both answer null, or why not */
    open: (pin) => alone(async () => { if (!locked) return null; const no = await guess(pin); if (!no) open(); return no; }),
    recover: (code) => alone(async () => { if (!locked) return null; if (!(await fits(p.code, plain(code)))) return 'wrong'; keep({ ...p, wrong: 0 }); until = 0; fresh = true; open(); return null; }),
    /* old: the PIN there is. pin: a new one, or empty to keep it. A new PIN comes with a new recovery code, which is told once, here, and never again */
    set: ({ old = '', pin = '', minutes, covers }) => alone(async () => {
      if (pin ? !GOOD.test(pin) : !p) return { problem: 'digits' }; if (!AFTER.includes(minutes) || !['all', 'part'].includes(covers) || locked) return { problem: 'failed' };
      if (p && !(fresh && pin)) { const no = await guess(old); if (no) return { problem: no }; }
      const code = pin ? newCode() : null, more = pin ? { pin: await scramble(pin), code: await scramble(plain(code)) } : {}; if (locked) return { problem: 'failed' }; keep({ ...p, ...more, minutes, covers, wrong: 0 }); until = 0; fresh = false; used = now(); changed(); return { code };
    }),
    off: (old) => alone(async () => { if (!p || locked) return null; const no = await guess(old); if (!no) { keep(null); fresh = false; changed(); } return no; }),
    stop() { clearInterval(clock); },
  };
}
