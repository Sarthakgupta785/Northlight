/* The helper as it runs online (helper/cloud.js) behind a small server on this PC, with the phone planner on it. For the checks only. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { atCloudflare } from './online.mjs';
import { printOf } from '../shared/seal.js';
import { pretendPhone } from './pretend-phone.mjs';

const MAKER = 'the-pass-that-may-change-the-page-in-the-checks';
/* page(office): a script that is put into the page, only here. heard: all that reached it. off: no internet */
export async function startOffice({ site, now = () => Date.now(), page = null, port = 0 }) {
  const o = { get t() { return now(); }, pass: 'practice-pass-of-the-pc-' + Math.random().toString(36).slice(2).padEnd(12, 'x'), phone: await pretendPhone(), sent: [], heard: [], off: false, apple: 201 };
  atCloudflare(o, await printOf(o.pass), async (m) => { if (o.apple === 201) o.sent.push(await o.phone.open(new Uint8Array(Buffer.from(m.body, 'base64')))); return o.apple; }, await printOf(MAKER));
  for (const n of site.names) await o.office.forPage(MAKER, { do: 'file', mark: site.mark, name: n, body: fs.readFileSync(path.join(site.to, n)).toString('base64url') }); if ((await o.office.forPage(MAKER, { do: 'show', mark: site.mark, names: site.names })).status !== 200) throw new Error('the page was not taken');
  const server = http.createServer(async (q, r) => {
    if (o.off) { q.destroy(); return; } if (q.url === '/practice.js') { r.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }); r.end(page ? page(o) : ''); return; } const parts = []; for await (const b of q) parts.push(b); const body = Buffer.concat(parts); if (q.url.startsWith('/api/')) o.heard.push(body.toString());
    const a = await o.raw(q.url, { method: q.method, headers: q.headers, ...(q.method === 'POST' ? { body } : {}) }); let out = Buffer.from(await a.arrayBuffer()); if (q.url === '/' && a.status === 200) out = Buffer.from(out.toString().replace('<link rel="manifest"', '<script src="practice.js"></script>\n<link rel="manifest"')); r.writeHead(a.status, Object.fromEntries(a.headers)); r.end(out);
  }); await new Promise((ok) => server.listen(port, '127.0.0.1', ok)); o.url = `http://localhost:${server.address().port}/`; o.stop = () => new Promise((ok) => { server.close(ok); server.closeAllConnections(); }); return o;
}
/* what the phone's window has instead of Apple's part. yes: reminders are allowed already */
export const phonePart = (details, yes = false) => `(() => { let yes = ${yes} || localStorage.getItem('practice-allowed') === 'yes'; const sub = { endpoint: ${JSON.stringify(details.endpoint)}, toJSON: () => ({ keys: ${JSON.stringify({ p256dh: details.p256dh, auth: details.auth })} }), unsubscribe: async () => { yes = false; localStorage.removeItem('practice-allowed'); return true; } };
  PushManager.prototype.getSubscription = async () => (yes ? sub : null); PushManager.prototype.subscribe = async (o) => { globalThis.askedWith = o; yes = true; localStorage.setItem('practice-allowed', 'yes'); return sub; }; Object.defineProperty(Notification, 'permission', { configurable: true, get: () => (yes ? 'granted' : 'default') }); Notification.requestPermission = async () => 'granted'; })();`;
/* a picture as it lies in a PNG file: { data (red, green, blue, see-through), width, height } */
export async function pixels(png) {
  const { inflateSync } = await import('node:zlib'); let at = 8, w = 0, h = 0, n = 4; const parts = []; while (at < png.length) { const len = png.readUInt32BE(at), kind = png.toString('latin1', at + 4, at + 8), body = png.subarray(at + 8, at + 8 + len); if (kind === 'IHDR') { w = body.readUInt32BE(0); h = body.readUInt32BE(4); n = body[9] === 6 ? 4 : 3; } if (kind === 'IDAT') parts.push(body); at += len + 12; }
  const raw = inflateSync(Buffer.concat(parts)), line = w * n, out = new Uint8ClampedArray(w * h * 4).fill(255); let up = new Uint8Array(line);
  for (let y = 0, p = 0; y < h; y++) { const f = raw[p++], row = new Uint8Array(line); for (let x = 0; x < line; x++) { const a = x >= n ? row[x - n] : 0, b = up[x], c = x >= n ? up[x - n] : 0; let v = 0; if (f === 1) v = a; else if (f === 2) v = b; else if (f === 3) v = (a + b) >> 1; else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } row[x] = raw[p++] + v; } for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) out[(y * w + x) * 4 + k] = row[x * n + k]; up = row; } return { data: out, width: w, height: h };
}
/* a film for the phone's pretend camera: the picture, held a little askew and not quite sharp */
export function film(file, pic, { turn = 0.12, zoom = 1, w = 640, h = 480 } = {}) {
  const y = Buffer.alloc(w * h), cos = Math.cos(turn), sin = Math.sin(turn); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let v = 0, m = 0; for (const [a, b] of [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]]) { const X = (i + a - w / 2) / zoom, Y = (j + b - h / 2) / zoom, px = Math.floor(X * cos + Y * sin + pic.width / 2), py = Math.floor(-X * sin + Y * cos + pic.height / 2); m++; if (px >= 0 && py >= 0 && px < pic.width && py < pic.height) { const k = (py * pic.width + px) * 4; v += pic.data[k] * 0.3 + pic.data[k + 1] * 0.59 + pic.data[k + 2] * 0.11; } else v += 40; } y[j * w + i] = 16 + (v / m) * 0.86; }
  const frame = Buffer.concat([Buffer.from('FRAME\n'), y, Buffer.alloc((w * h) / 2, 128)]); fs.writeFileSync(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${w} H${h} F10:1 Ip A1:1 C420jpeg\n`), frame, frame]));
}
