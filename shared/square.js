/* The square code that joins the phone to the PC: drawing one, and reading one from a camera picture. Always the same size (29 by 29, version 3) with the second-strongest
   repair (Q), which is as much as this code needs. Follows ISO/IEC 18004. No screens, no saving, no internet. */
export const SIZE = 29;
const DATA = 34, BLOCKS = 2, REPAIR = 18, ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:', EACH = DATA / BLOCKS + REPAIR;

/* ---- counting with 256 numbers, as the repair codes need it ---- */
const EXP = new Uint8Array(512), LOG = new Uint8Array(256); for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x & 128 ? (x << 1) ^ 0x11d : x << 1; }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0), inv = (a) => EXP[255 - LOG[a]];
export function repairFor(data, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const next = new Array(g.length + 1).fill(0); g.forEach((c, k) => { next[k] ^= c; next[k + 1] ^= mul(c, EXP[i]); }); g = next; }
  const out = [...data, ...new Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const c = out[i]; if (c) for (let k = 0; k < g.length; k++) out[i + k] ^= mul(g[k], c); } return out.slice(data.length);
}
/* puts back up to n / 2 wrong ones. Answers null when there are more */
export function repair(all, n) {
  const w = [...all], value = (p, x) => p.reduce((s, c) => mul(s, x) ^ c, 0), syn = (l) => Array.from({ length: n }, (_, i) => value(l, EXP[i])), s = syn(w); if (s.every((x) => !x)) return w;
  let c = [1], b = [1], len = 0, m = 1, last = 1;   /* lowest first */
  for (let k = 0; k < n; k++) {
    let d = s[k]; for (let i = 1; i <= len; i++) d ^= mul(c[i] || 0, s[k - i]); if (!d) { m++; continue; }
    const was = [...c], f = mul(d, inv(last)); b.forEach((x, i) => { c[i + m] = (c[i + m] || 0) ^ mul(f, x); }); for (let i = 0; i < c.length; i++) c[i] ||= 0; if (2 * len <= k) { len = k + 1 - len; b = was; last = d; m = 1; } else m++;
  }
  while (c.length && !c.at(-1)) c.pop(); if (len > n / 2 || c.length - 1 !== len) return null;
  const omega = Array.from({ length: n }, (_, i) => c.reduce((x, y, k) => (k <= i ? x ^ mul(y, s[i - k]) : x), 0)), low = (p, x) => p.reduceRight((t, y) => mul(t, x) ^ y, 0); let found = 0;
  for (let i = 0; i < w.length; i++) {
    const at = w.length - 1 - i, x = EXP[(255 - at) % 255]; if (low(c, x)) continue; found++; const slope = c.reduce((t, y, k) => (k & 1 ? t ^ mul(y, EXP[(LOG[x] * (k - 1)) % 255]) : t), 0); if (!slope) return null;
    w[i] ^= mul(EXP[at % 255], mul(low(omega, x), inv(slope)));
  }
  return found === len && syn(w).every((x) => !x) ? w : null;
}

/* ---- what stands where ---- */
const near = (r, c, r0, c0, n) => Math.max(Math.abs(r - r0), Math.abs(c - c0)) <= n, ring = (r, c, r0, c0) => Math.max(Math.abs(r - r0), Math.abs(c - c0)), EYES = [[3, 3], [3, 25], [25, 3]];
/* the fixed parts: 1 dark, 0 light, null: here is content. The places of the format are fixed too, but hold it */
const PLACES = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]], AGAIN = [...Array.from({ length: 7 }, (_, i) => [28 - i, 8]), ...Array.from({ length: 8 }, (_, i) => [8, 21 + i])];
const FORMAT = new Set([...PLACES, ...AGAIN].map(([r, c]) => r * SIZE + c));
function fixed(r, c) {
  for (const [r0, c0] of EYES) if (near(r, c, r0, c0, 4)) { const d = ring(r, c, r0, c0); return d === 4 ? 0 : d === 2 ? 0 : 1; }
  if (near(r, c, 22, 22, 2)) return ring(r, c, 22, 22) === 1 ? 0 : 1; if (r === 6) return c % 2 ? 0 : 1; if (c === 6) return r % 2 ? 0 : 1; if (r === 21 && c === 8) return 1; return FORMAT.has(r * SIZE + c) ? 0 : null;
}
const MASKS = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2].map((f) => (r, c) => (f(r, c) === 0 ? 1 : 0));
const formatOf = (mask) => { const x = (0b11 << 3) | mask; let v = x << 10; for (let i = 14; i >= 10; i--) if (v & (1 << i)) v ^= 0x537 << (i - 10); return ((x << 10) | v) ^ 0x5412; };   /* 11: Q */
/* the way through the content: two columns at a time, from the right, up and down in turn */
const WAY = []; for (let c = SIZE - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let i = 0; i < SIZE; i++) for (const k of [c, c - 1]) { const r = up ? SIZE - 1 - i : i; if (fixed(r, k) === null) WAY.push([r, k]); } }

/* ---- drawing ---- */
export function wordsOf(text, size = DATA) {
  if (/[^0-9A-Z $%*+\-./:]/.test(text)) throw new Error('not for a square code'); let bits = '0010' + text.length.toString(2).padStart(9, '0');
  for (let i = 0; i < text.length; i += 2) bits += i + 1 < text.length ? (ALNUM.indexOf(text[i]) * 45 + ALNUM.indexOf(text[i + 1])).toString(2).padStart(11, '0') : ALNUM.indexOf(text[i]).toString(2).padStart(6, '0');
  if (bits.length > size * 8) throw new Error('too long for this square code'); bits += '0'.repeat(Math.min(4, size * 8 - bits.length)); bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0');
  const out = bits.match(/.{8}/g).map((b) => parseInt(b, 2)); for (let i = 0; out.length < size; i++) out.push(i % 2 ? 17 : 236); return out;
}
/* how hard a drawing would be to read: long runs, blocks, and things that look like a corner */
function hard(m) {
  let n = 0, dark = 0; const line = (get) => { let s = ''; for (let i = 0; i < SIZE; i++) s += get(i); for (const run of s.match(/0{5,}|1{5,}/g) || []) n += run.length - 2; for (const p of ['10111010000', '00001011101']) for (let i = s.indexOf(p); i >= 0; i = s.indexOf(p, i + 1)) n += 40; };
  for (let i = 0; i < SIZE; i++) { line((k) => m[i][k]); line((k) => m[k][i]); } for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) { dark += m[r][c]; if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) n += 3; }
  return n + Math.floor(Math.abs((dark * 20) / SIZE / SIZE - 10)) * 10;
}
/* answers rows of 1 (dark) and 0 */
export function draw(text) {
  const words = wordsOf(text), half = DATA / BLOCKS, blocks = Array.from({ length: BLOCKS }, (_, i) => words.slice(i * half, (i + 1) * half)), more = blocks.map((b) => repairFor(b, REPAIR)), all = [];
  for (let i = 0; i < half; i++) for (const b of blocks) all.push(b[i]); for (let i = 0; i < REPAIR; i++) for (const b of more) all.push(b[i]); let best = null;
  for (let k = 0; k < 8; k++) {
    const m = Array.from({ length: SIZE }, (_, r) => Array.from({ length: SIZE }, (_2, c) => fixed(r, c))), f = formatOf(k); WAY.forEach(([r, c], i) => { m[r][c] = (((all[i >> 3] ?? 0) >> (7 - (i & 7))) & 1) ^ MASKS[k](r, c); });
    PLACES.forEach(([r, c], i) => { m[r][c] = (f >> (14 - i)) & 1; }); AGAIN.forEach(([r, c], i) => { m[r][c] = (f >> (14 - i)) & 1; }); const n = hard(m); if (!best || n < best.n) best = { n, m };
  }
  return best.m;
}

/* ---- reading ---- */
const ones = (x) => { let n = 0; for (; x; x &= x - 1) n++; return n; };
/* the text in 29 by 29 dark and light, or null */
export function readSquare(m) {
  let best = [4, 0]; for (const places of [PLACES, AGAIN]) { let f = 0; for (const [r, c] of places) f = (f << 1) | m[r][c]; for (let k = 0; k < 8; k++) { const d = ones(f ^ formatOf(k)); if (d < best[0]) best = [d, k]; } } if (best[0] > 3) return null;
  const all = new Array(BLOCKS * EACH).fill(0); WAY.forEach(([r, c], i) => { if (i >> 3 < all.length) all[i >> 3] |= (m[r][c] ^ MASKS[best[1]](r, c)) << (7 - (i & 7)); });
  const half = DATA / BLOCKS, blocks = Array.from({ length: BLOCKS }, () => []); all.forEach((x, i) => blocks[i % BLOCKS].push(x)); const good = blocks.map((b) => repair(b, REPAIR)); if (good.some((b) => !b)) return null;
  const bits = good.flatMap((b) => b.slice(0, half)).map((x) => x.toString(2).padStart(8, '0')).join(''); if (!bits.startsWith('0010')) return null; let n = parseInt(bits.slice(4, 13), 2), at = 13, out = '';
  for (; n > 0; n -= 2) { const two = n > 1, v = parseInt(bits.slice(at, (at += two ? 11 : 6)), 2); if (Number.isNaN(v) || v >= (two ? 2025 : 45)) return null; out += two ? ALNUM[Math.floor(v / 45)] + ALNUM[v % 45] : ALNUM[v]; } return out;
}
/* dark and light, each point against the light around it, so a shadow over half of the picture does no harm */
function darkness({ data, width: w, height: h }) {
  const sum = new Float64Array((w + 1) * (h + 1)), g = new Uint8Array(w * h), out = new Uint8Array(w * h), n = Math.max(8, Math.round(Math.min(w, h) / 10));
  for (let y = 0, i = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++, i++) { g[i] = (data[i * 4] * 77 + data[i * 4 + 1] * 151 + data[i * 4 + 2] * 28) >> 8; row += g[i]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row; } }
  for (let y = 0; y < h; y++) { const a = Math.max(0, y - n), b = Math.min(h, y + n + 1); for (let x = 0; x < w; x++) { const l = Math.max(0, x - n), r = Math.min(w, x + n + 1), mean = (sum[b * (w + 1) + r] - sum[a * (w + 1) + r] - sum[b * (w + 1) + l] + sum[a * (w + 1) + l]) / ((b - a) * (r - l)); out[y * w + x] = g[y * w + x] < mean - 6 ? 1 : 0; } }
  return out;
}
/* 1 dark, 1 light, 3 dark, 1 light, 1 dark: only the three corners look like that from every side */
function fits(run) { const u = (run[0] + run[1] + run[2] + run[3] + run[4]) / 7; if (u < 1) return 0; const t = Math.max(u * 0.55, 0.9); return Math.abs(run[0] - u) < t && Math.abs(run[1] - u) < t && Math.abs(run[2] - 3 * u) < 3 * t && Math.abs(run[3] - u) < t && Math.abs(run[4] - u) < t ? u : 0; }
function across(b, w, h, x, y, dx, dy, most) {   /* from the middle of a corner outwards, both ways */
  const run = [0, 0, 0, 0, 0], dark = (i) => { const a = Math.round(x + dx * i), c = Math.round(y + dy * i); return a < 0 || c < 0 || a >= w || c >= h ? -1 : b[c * w + a]; }; if (dark(0) !== 1) return null;
  let i = 0; while (dark(-i) === 1) i++; const l1 = i; while (dark(-i) === 0) i++; const l2 = i; while (dark(-i) === 1) i++; run[0] = i - l2; run[1] = l2 - l1; let k = 1; while (dark(k) === 1) k++; const r1 = k; while (dark(k) === 0) k++; const r2 = k; while (dark(k) === 1) k++; run[2] = l1 + r1 - 1; run[3] = r2 - r1; run[4] = k - r2;
  if (i > most || k > most) return null; const u = fits(run); return u ? { u, off: (r1 - l1) / 2 } : null;
}
function corners(b, w, h) {
  const found = [], most = Math.min(w, h) / 2;
  for (let y = 0; y < h; y++) {
    let run = [0, 0, 0, 0, 0], was = 0, x = 0; const look = () => {
      if (was !== 1 || !fits(run)) return; let cx = x - run[4] - run[3] - run[2] / 2 - 0.5, cy = y; const v = across(b, w, h, cx, cy, 0, 1, most); if (!v) return; cy += v.off; const z = across(b, w, h, cx, cy, 1, 0, most); if (!z) return; cx += z.off; if (!across(b, w, h, cx, cy, 0.7071, 0.7071, most)) return;
      const u = (v.u + z.u) / 2, same = found.find((f) => Math.hypot(f.x - cx, f.y - cy) < f.u * 3); if (same) { same.x = (same.x * same.n + cx) / (same.n + 1); same.y = (same.y * same.n + cy) / (same.n + 1); same.u = (same.u * same.n + u) / (same.n + 1); same.n++; } else found.push({ x: cx, y: cy, u, n: 1 });
    };
    for (; x < w; x++) { const v = b[y * w + x]; if (v === was) { run[4]++; continue; } look(); run = [run[1], run[2], run[3], run[4], 1]; was = v; } look();
  }
  return found.sort((p, q) => q.n - p.n).slice(0, 8);
}
/* the picture as seen straight from the front: from four points on the square to four in the picture */
function straight(from, to) {
  const m = []; from.forEach(([x, y], i) => { const [u, v] = to[i]; m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let i = 0; i < 8; i++) { let p = i; for (let k = i + 1; k < 8; k++) if (Math.abs(m[k][i]) > Math.abs(m[p][i])) p = k; if (Math.abs(m[p][i]) < 1e-9) return null; [m[i], m[p]] = [m[p], m[i]]; for (let k = 0; k < 8; k++) if (k !== i) { const f = m[k][i] / m[i][i]; for (let j = i; j < 9; j++) m[k][j] -= f * m[i][j]; } }
  const a = m.map((r, i) => r[8] / r[i]); return (x, y) => { const z = a[6] * x + a[7] * y + 1; return [(a[0] * x + a[1] * y + a[2]) / z, (a[3] * x + a[4] * y + a[5]) / z]; };
}
/* image: { data, width, height } as a canvas gives it. Answers the text of a square code in it, or null */
export function find(image) {
  const { width: w, height: h } = image, b = darkness(image), dots = corners(b, w, h), tried = [];
  for (let i = 0; i < dots.length; i++) for (let j = 0; j < dots.length; j++) for (let k = j + 1; k < dots.length; k++) {
    if (i === j || i === k) continue; const [o, p, q] = [dots[i], dots[j], dots[k]], a = Math.hypot(p.x - o.x, p.y - o.y), c = Math.hypot(q.x - o.x, q.y - o.y), far = Math.hypot(p.x - q.x, p.y - q.y), u = (o.u + p.u + q.u) / 3;
    const odd = Math.abs(a - c) / Math.max(a, c) + Math.abs(far - Math.hypot(a, c)) / far + Math.abs((a + c) / 2 / u - 22) / 22; if (odd < 1.1) tried.push([odd, o, p, q]);
  }
  for (const [, o, p, q] of tried.sort((x, y) => x[0] - y[0]).slice(0, 6)) {
    const [right, down] = (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x) > 0 ? [p, q] : [q, p], guess = (x, y) => [o.x + ((right.x - o.x) * (x - 3.5) + (down.x - o.x) * (y - 3.5)) / 22, o.y + ((right.y - o.y) * (x - 3.5) + (down.y - o.y) * (y - 3.5)) / 22];
    /* the small mark near the fourth corner says how the square leans. It is looked for around where it would be */
    const read = (at) => { const m = []; for (let r = 0; r < SIZE; r++) { m.push([]); for (let c = 0; c < SIZE; c++) { let dark = 0; for (const [dx, dy] of [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) { const [x, y] = at(c + 0.5 + dx, r + 0.5 + dy), X = Math.floor(x + 0.5), Y = Math.floor(y + 0.5); dark += X < 0 || Y < 0 || X >= w || Y >= h ? 0 : b[Y * w + X]; } m[r].push(dark >= 3 ? 1 : 0); } } return m; };
    const right4 = (m) => { let n = 0; for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) { const f = fixed(r, c); if (f !== null && !FORMAT.has(r * SIZE + c) && f !== m[r][c]) n++; } return n; }, ways = [], u = (o.u + right.u + down.u) / 3, [gx, gy] = guess(22.5, 22.5), three = [[3.5, 3.5], [25.5, 3.5], [3.5, 25.5]], points = [[o.x, o.y], [right.x, right.y], [down.x, down.y]];
    const step = Math.max(1, u / 2), n = Math.ceil((u * 6) / step); for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) { const x = gx + dx * step, y = gy + dy * step, at = straight([...three, [22.5, 22.5]], [...points, [x, y]]); if (!at) continue; let good = 0; for (let r = 20; r < 25; r++) for (let c = 20; c < 25; c++) { const [X, Y] = at(c + 0.5, r + 0.5).map((v) => Math.floor(v + 0.5)); if (X >= 0 && Y >= 0 && X < w && Y < h && b[Y * w + X] === fixed(r, c)) good++; } if (good >= 20) ways.push([good * 100 - Math.hypot(dx, dy), at]); }
    ways.sort((x, y) => y[0] - x[0]); for (const at of [...ways.slice(0, 12).map((x) => x[1]), guess]) { const m = read(at); if (right4(m) > 60) continue; const text = readSquare(m); if (text !== null) return text; }
  }
  return null;
}
