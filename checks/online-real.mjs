/* The real helper online, with practice notes: node tools/online.mjs check. It joins a made-up phone, passes a plan, a tick and a reminder through, looks at what Apple says to the signature, and clears everything again.
   It does nothing at all while a phone is connected. Takes up to two minutes, as the helper wakes once a minute */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { newSecret, keysOf, seal, unseal, printOf } from '../shared/seal.js';
import { lockAll } from '../shared/push.js';
import { pretendPhone } from './pretend-phone.mjs';

export default async function check(x) {
  const began = Date.now(), ok = (s) => console.log(`ok  ${s} (${Math.round((Date.now() - began) / 1000)} s)`), ask = async (what, pass, body, how = {}) => { const r = await fetch(x.address + 'api/' + what, { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + pass }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000), ...how }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
  const pc = (body) => ask('pc', x.pc, body), first = await pc({ do: 'hand', seen: 0 }); if (first.status === 200) { console.log('A phone is connected, so nothing was done.'); return; } assert.equal(first.status, 409, 'it knows this PC, and no phone is connected');
  for (const what of ['pc', 'phone', 'page']) assert.ok([401, 403].includes((await ask(what, randomBytes(32).toString('base64url'), {})).status)); assert.equal((await ask('page', x.pc, {})).status, 401); ok('it knows this PC, and strangers get nothing');
  try {
    const keys = await keysOf(newSecret()), phone = await pretendPhone(), me = { p256dh: phone.details.p256dh, auth: phone.details.auth, site: x.address }, plan = { practice: true, words: 'only this PC and its phone can read this' }, own = (body) => ask('phone', keys.pass, body);
    const j = await pc({ do: 'join', phone: await printOf(keys.pass) }); assert.equal(j.status, 200); assert.match(j.body.key, /^[\w-]{87}$/); assert.equal((await pc({ do: 'hand', seen: 0, plan: await seal(keys, 'plan', plan) })).status, 200);
    /* an address of the right kind that belongs to no phone */
    const got = await own({ push: 'https://web.push.apple.com/' + randomBytes(48).toString('base64url'), me: await seal(keys, 'me', me), notes: [{ id: 'one', body: await seal(keys, 'act', { id: 'one', practice: true }) }] }); assert.deepEqual(await unseal(keys, 'plan', got.body.plan), plan); ok('the plan reaches the phone, locked on the way');
    const back = await pc({ do: 'hand', seen: 0 }); assert.equal(back.body.notes.length, 1); assert.deepEqual(await unseal(keys, 'act', back.body.notes[0].body), { id: 'one', practice: true }); assert.equal((await pc({ do: 'hand', seen: back.body.notes[0].n })).body.notes.length, 0); ok('a tick of the phone reaches the PC once');
    const at = Date.now() + 5000; await pc({ do: 'hand', seen: 1, plan: await seal(keys, 'plan', plan), due: await lockAll(keys, me, [{ at, id: 'practice', note: { title: 'Practice', body: '' } }]) });
    let r = null; for (const end = Date.now() + 100000; Date.now() < end;) { await new Promise((f) => setTimeout(f, 5000)); r = (await pc({ do: 'hand', seen: 1 })).body.phone; if (r.answer) break; } assert.ok(r.answer, 'the helper has not woken up yet. A new schedule can take 15 minutes');
    ok(`it woke up ${Math.round((Date.now() - at) / 1000)} s after the time and asked Apple, who said ${r.answer}${r.stopped ? ', so this phone is let go' : ''}`);
  } finally { const l = await pc({ do: 'leave' }); assert.equal(l.status, 200); assert.equal((await pc({ do: 'hand', seen: 0 })).status, 409); ok('everything is cleared there again'); }
}
