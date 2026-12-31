/* Gives the same input to the old and the new code, and fails on the first difference. */
import assert from 'node:assert/strict';

/* Everything an answer can hold, written out so that two answers can be compared letter by letter. */
const written = (x) => JSON.stringify(x, (k, v) => (v === undefined ? '(undefined)' : typeof v === 'number' && !Number.isFinite(v) ? '(' + v + ')' : typeof v === 'function' ? '(function)' : v)) ?? '(undefined)';
/* Both sides get their own copy, copied in one go so that things inside belong together as before.
   A function with .fresh gives each side its own new one, such as a counter that starts again. */
const copy = (args) => { const plain = structuredClone(args.map((a) => (typeof a === 'function' ? null : a))); return args.map((a, i) => (typeof a === 'function' ? (a.fresh ? a.fresh() : a) : plain[i])); };
export const counter = Object.assign(() => 0, { fresh: () => { let n = 0; return () => 'new' + ++n; } });
const run = (fn, args) => { try { return written(fn(...args)); } catch (e) { return 'error: ' + e.message; } };

/* mended: set when a crash of the original was repaired on purpose. Then the new part may answer where the original crashed, and those inputs are listed */
export function same(oldPart, newPart, name, inputs, { mended = false } = {}) {
  const errors = []; /* inputs that crash the original too, in the same way */
  for (const args of inputs) {
    const a = copy(args), b = copy(args), was = run(oldPart[name], a), is = run(newPart[name], b);
    const about = `${name}(${written(args).slice(1, -1).slice(0, 400)})`;
    if (mended && was.startsWith('error: ') && !is.startsWith('error: ')) { errors.push({ args, message: was }); continue; }
    assert.equal(is, was, about);
    assert.equal(written(b), written(a), about + ' changed what it was given differently');
    if (was.startsWith('error: ')) errors.push({ args, message: was });
  }
  return { tried: inputs.length, errors };
}

/* Repeatable "random" numbers, so that a failure can be repeated exactly. */
export function dice(seed) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const upTo = (n) => Math.floor(next() * n);
  return { next, upTo, pick: (list) => list[upTo(list.length)], chance: (p) => next() < p, many: (n, make) => Array.from({ length: n }, (_, i) => make(i)) };
}

/* A part is complete when it offers exactly what the original offered, with the same fixed values. */
const kind = (x) => Object.prototype.toString.call(x);
const fixed = (x) => (kind(x) === '[object RegExp]' ? String(x) : written(x));
/* more: what the new part offers on top of it, on purpose */
export function sameShape(oldPart, newPart, more = []) {
  assert.deepEqual(Object.keys(newPart).filter((k) => !more.includes(k)), Object.keys(oldPart));
  for (const k of Object.keys(oldPart)) {
    assert.equal(kind(newPart[k]), kind(oldPart[k]), k);
    if (typeof oldPart[k] !== 'function') assert.equal(fixed(newPart[k]), fixed(oldPart[k]), k);
  }
}
