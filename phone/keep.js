/* What the phone remembers, in its own small database, so everything is there without signal. A tick counts as kept only once it is written. */
let open = null;
const db = () => (open ||= new Promise((yes, no) => { const r = indexedDB.open('planner', 1); r.onupgradeneeded = () => r.result.createObjectStore('kept'); r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { r.result.close(); open = null; }; yes(r.result); }; r.onerror = () => { open = null; no(r.error); }; }));
const run = async (mode, work, again = true) => {
  try { const t = (await db()).transaction('kept', mode, { durability: 'strict' }), r = work(t.objectStore('kept')); return await new Promise((yes, no) => { t.oncomplete = () => yes(r.result); t.onerror = t.onabort = () => no(t.error || new Error('not kept')); }); }
  catch (e) { if (!again) throw e; open = null; return run(mode, work, false); }   /* iPhones sometimes close the database while the app sleeps */
};
export const read = (name) => run('readonly', (s) => s.get(name));
/* all of them, or none */
export const write = (all) => run('readwrite', (s) => { let r; for (const [name, value] of Object.entries(all)) r = value === undefined ? s.delete(name) : s.put(value, name); return r; });
