/* Saves without pause until it is stopped from outside. Each change touches three records that belong together, and is announced only once it is saved. */
import { openData } from '../../background/data.js';
import fs from 'node:fs';
const [, , file, list] = process.argv, told = fs.openSync(list, 'w'), d = openData(file); let n = (d.of('profile')[0] || {}).n || 0;
const pad = 'x'.repeat(3000); fs.writeSync(1, 'ready ' + n + '\n');
for (;;) { n++; const x = JSON.stringify({ n, pad }); d.save([{ kind: 'profile', id: '', pos: 0, data: x }, { kind: 'items', id: 'gym', pos: 1, data: x }, { kind: 'w.sessions', id: 's' + (n % 40), pos: n % 40, data: x }]); fs.writeSync(told, n + '\n'); }
