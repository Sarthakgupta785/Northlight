/* Runs the checks as if this PC were in countries that change their clocks: node tools/check-time-zones.mjs */
import { spawn } from 'node:child_process';
const run = (zone, args) => new Promise((done) => { let out = ''; const p = spawn(process.execPath, args, { env: { ...process.env, TZ: zone } }); p.stdout.on('data', (x) => { out += x; }); p.on('exit', (code) => done({ code, out })); });
const ZONES = ['Asia/Kolkata', 'America/New_York', 'Australia/Lord_Howe'];
const results = await Promise.all(ZONES.map(async (zone) => {
  const seen = (await run(zone, ['-p', '[0,6].map((m)=>-new Date(2027,m,1).getTimezoneOffset()/60).join(" and ")'])).out.trim();
  const { code, out } = await run(zone, ['--test', 'checks/*.test.mjs']), n = (k) => (out.match(new RegExp(`${k} (\\d+)`)) || [])[1];
  console.log(`${zone}: hours from UTC in January and July ${seen} | passed ${n('pass')}, failed ${n('fail')}`); for (const l of out.split('\n').filter((x) => /^(✖|not ok)/.test(x)).slice(0, 5)) console.log('  ', l);
  return { code, seen };
}));
if (new Set(results.map((r) => r.seen)).size !== ZONES.length) { console.log('The time zone was not applied, so this proves nothing.'); process.exit(1); }
process.exit(results.some((r) => r.code) ? 1 : 0);
