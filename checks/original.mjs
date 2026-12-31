/* Opens the original planner, read only, so that new code can be compared with it.
   Stops at once if the original file has changed in any way. */
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

export const ORIGINAL = new URL('../original/Ambitious Planner 2027.html', import.meta.url);
export const FINGERPRINT = 'b036a96cea9c12810fad538b03247632183b558518b9f89d1099c282a322a40e';

const bytes = fs.readFileSync(ORIGINAL);
const now = crypto.createHash('sha256').update(bytes).digest('hex');
if (now !== FINGERPRINT) throw new Error('The original planner file has changed. Its fingerprint is now ' + now);

export const html = bytes.toString('utf8');
export const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

/* The original's rules, running in a bare room: no screen, no storage, no internet. */
export function originalRules() {
  const room = vm.createContext({});
  vm.runInContext('var self = this;', room);
  scripts.slice(0, 6).forEach((code) => vm.runInContext(code, room));
  return vm.runInContext('WP', room);
}
