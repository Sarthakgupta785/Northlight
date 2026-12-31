/* Draws the planner's icon and writes window/icon/planner.ico with every size Windows asks for: npx electron tools/make-icon.mjs */
import { app, BrowserWindow } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

/* night sky, northern lights and the mountain from the planner's own background. Small sizes leave out the stars and draw the lights thicker */
const svg = (n) => { const small = n <= 32; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="${n}" height="${n}"><defs>
<linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1626"/><stop offset="1" stop-color="#0c2f33"/></linearGradient>
<linearGradient id="a" x1="0" y1="1" x2=".55" y2="0"><stop offset="0" stop-color="#5ef2ae"/><stop offset=".65" stop-color="#5ef2ae" stop-opacity=".75"/><stop offset="1" stop-color="#7fd8ff" stop-opacity=".15"/></linearGradient>
<linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16202c"/><stop offset="1" stop-color="#05080d"/></linearGradient><clipPath id="c"><rect x="8" y="8" width="240" height="240" rx="56"/></clipPath><filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${small ? 3 : 7}"/></filter></defs>
<g clip-path="url(#c)"><rect width="256" height="256" fill="url(#n)"/>
<path d="M20 190C60 170 52 118 96 104s52-18 66-60l26-26 34 10c-6 50-44 66-74 82s-40 46-54 88z" fill="url(#a)" ${small ? '' : 'filter="url(#b)"'}/>${small ? '' : '<path d="M36 186C72 164 66 120 104 106s54-22 70-66" fill="none" stroke="#c9ffe6" stroke-width="5" stroke-linecap="round" opacity=".8"/><g fill="#fff"><circle cx="58" cy="60" r="4"/><circle cx="96" cy="36" r="2.6"/><circle cx="214" cy="104" r="3.4"/><circle cx="188" cy="134" r="2.4"/><circle cx="36" cy="104" r="2.4"/></g>'}
<path d="M0 214l46-34 26 16 58-66 34 38 22-16 70 58v60H0z" fill="url(#m)"/>${small ? '' : '<path d="M130 130l-30 34 20-6 10 14 14-14 14 4z" fill="#dff7ee" opacity=".85"/>'}</g>
<rect x="10" y="10" width="236" height="236" rx="54" fill="none" stroke="#fff" stroke-opacity="${small ? .28 : .2}" stroke-width="${small ? 8 : 4}"/></svg>`; };
const SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256], to = path.resolve(import.meta.dirname, '../window/icon');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true } }); await w.loadURL('about:blank');
  const draw = (n, how = svg) => w.webContents.executeJavaScript(`(async()=>{const i=new Image();i.src='data:image/svg+xml;base64,${Buffer.from(how(n)).toString('base64')}';await i.decode();const c=document.createElement('canvas');c.width=c.height=${n};c.getContext('2d').drawImage(i,0,0,${n},${n});return c.toDataURL('image/png').split(',')[1]})()`);
  const all = []; for (const n of SIZES) all.push(Buffer.from(await draw(n), 'base64'));
  const head = Buffer.alloc(6 + 16 * all.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(all.length, 4); let at = head.length;
  all.forEach((b, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = SIZES[i] % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(b.length, o + 8); head.writeUInt32LE(at, o + 12); at += b.length; });
  fs.mkdirSync(to, { recursive: true }); fs.writeFileSync(path.join(to, 'planner.ico'), Buffer.concat([head, ...all])); if (process.env.PLANNER_SEE) SIZES.forEach((n, i) => fs.writeFileSync(`${process.env.PLANNER_SEE}/icon-${n}.png`, all[i]));
  /* the same for the phone, up to the edges: an iPhone rounds the corners itself */
  const full = (n) => svg(n).replace('x="8" y="8" width="240" height="240" rx="56"', 'width="256" height="256"').replace(/<rect x="10"[^>]*\/>/, ''); for (const n of [180, 192, 512]) fs.writeFileSync(path.resolve(to, `../../phone/icon-${n}.png`), Buffer.from(await draw(n, full), 'base64')); console.log('written', SIZES.join(', ')); app.quit();
});
