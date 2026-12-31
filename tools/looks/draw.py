"""The backgrounds, drawn by code, so they belong to nobody else: python -I draw.py <folder> <dawn|sea|rain|stars> <wide|tall>, and python -I draw.py <folder> small for the little pictures in Settings.
wide: 2560 x 1440. tall: 1200 x 2400 for the phone, the most telling part of the same scene."""
import sys, os, numpy as np
from PIL import Image, ImageFilter
out, name = sys.argv[1], sys.argv[2]
if name == 'small':
    for n in ('aurora', 'dawn', 'sea', 'rain', 'stars'):
        i = Image.open(os.path.join(out, f'{n}-wide.jpg') if n != 'aurora' else os.path.join(out, '../look/media/aurora-wide.jpg')).convert('RGB'); h = round(i.width * 9 / 16); i.crop((0, i.height - h, i.width, i.height)).resize((384, 216), Image.LANCZOS).save(os.path.join(out, f'{n}-small.jpg'), quality=84, optimize=True)
    sys.exit()
tall = sys.argv[3] == 'tall'; W, H = (4266, 2400) if tall else (2560, 1440); K = H / 1080; rng = np.random.default_rng({'dawn': 11, 'sea': 5, 'rain': 23, 'stars': 7}[name])
y, x = np.mgrid[0:H, 0:W].astype(np.float32); u, v = x / W, y / H; hexa = lambda h: np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], np.float32) / 255
def noise(cx, cy, octaves=6, fall=.5, sx=W, sy=H):
    t = np.zeros((sy, sx), np.float32); a = 1.; n = 0.
    for _ in range(octaves):
        g = Image.fromarray(rng.random((max(2, int(cy) + 2), max(2, int(cx) + 2))).astype(np.float32)); t += a * np.asarray(g.resize((sx, sy), Image.BICUBIC)); n += a; a *= fall; cx *= 2; cy *= 2
    return t / n
def ramp(stops, t):
    p = [s[0] for s in stops]; c = np.array([hexa(s[1]) for s in stops]); return np.stack([np.interp(t, p, c[:, i]) for i in range(3)], -1).astype(np.float32)
def ridge(base, high, rough, octaves=9):
    n = np.zeros(W, np.float32); a, f = 1., rough; s = 0.
    for _ in range(octaves):
        k = int(f) + 3; pts = rng.random(k); n += a * np.interp(np.linspace(0, k - 1.001, W), np.arange(k), pts); s += a; a *= .5; f *= 2
    return base - high * (n / s - .35)
mix = lambda a, b, m: a * (1 - m[..., None]) + b * m[..., None]; soft = lambda e, w: np.clip((v - e[None, :]) * H / (w * K) + .5, 0, 1); glow = lambda cx, cy, rx, ry: np.exp(-(((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2))
def stars(img, many, top=1., power=.9):
    s = np.zeros((H, W), np.float32); n = many; px, py = (rng.random(n) * (W - 4)).astype(int) + 2, (rng.random(n) ** 1.2 * (H - 4) * top).astype(int) + 2; b = rng.random(n) ** 7 * power + .08; s[py, px] = b; big = b > .5
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): s[py[big] + dy, px[big] + dx] = b[big] * .45
    if K > 1.2: d = (K - 1) * .5; s = np.asarray(Image.fromarray((s * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(d))).astype(np.float32) / 255 * (1 + 5 * d * d)   # as large as on a small picture
    halo = np.asarray(Image.fromarray((np.where(s > .5, s, 0) * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2 * K))).astype(np.float32) / 255 * 9; return img + (s + halo * .25)[..., None] * np.array([.92, .96, 1.], np.float32)
if name == 'dawn':
    img = ramp([(0, '#12172e'), (.34, '#2c2547'), (.52, '#5a3350'), (.63, '#b0605c'), (.7, '#e08c6e'), (.76, '#f0b184'), (1, '#f0b184')], v + .03 * (noise(3, 2) - .5)); c = noise(3, 14, 6); band = np.clip((c - .5) * 5, 0, 1) * np.exp(-((v - .4) / .17) ** 2); img = mix(img, hexa('#c9807a'), band * .34); img += glow(.68, .73, .34, .15)[..., None] * np.array([.42, .24, .1]); img = stars(img, 500, .3, .5)
    far = [('#a96470', .75, .09, 4), ('#7a4a63', .79, .11, 5), ('#4c3450', .84, .14, 4), ('#2a2239', .91, .16, 3), ('#0f101e', .99, .18, 3)]
    for i, (c, b, hi, r) in enumerate(far): e = ridge(b, hi, r, 8); m = soft(e, 1.6); mist = np.clip((v - e[None, :]) / .16, 0, 1); body = mix(np.broadcast_to(hexa(c), (H, W, 3)), hexa('#e2977f') if i < 3 else hexa('#6b4860'), mist * (.42 - .09 * i)); img = mix(img, body, m)
elif name == 'sea':
    hz = .64; img = ramp([(0, '#040914'), (.38, '#0a1a33'), (.64, '#27506f'), (1, '#27506f')], v); cl = np.clip((noise(3, 9, 7) - .47) * 4.2, 0, 1); img = mix(img, hexa('#6c97b8'), cl * .22 * np.clip(v / .5, .15, 1)); img = stars(img, 900, .45, .8); a = W / H; d = np.hypot((u - .72) * a, v - .565); img += np.exp(-(d / .26) ** 2)[..., None] * np.array([.11, .2, .28]); disc = np.clip((.041 - d) * 420 * K, 0, 1); img = mix(img, hexa('#eef7ff') * (.86 + .22 * noise(40, 24, 4)[..., None]), disc)
    depth = np.clip((v - hz) / (1 - hz), 1e-4, 1); wave = noise(26, 170, 5, .6) - .5; lines = np.zeros_like(u); row = (1 / (depth + .035)); g = noise(9, 9, 5); lines = np.sin(row * 9 + g * 16) * .5 + wave * 2.2; water = ramp([(0, '#2c5877'), (.25, '#12324f'), (1, '#030a14')], depth); water += (np.clip(lines, 0, 2) * .055 * (1 - depth * .6))[..., None] * np.array([.6, .9, 1.1]); path = np.exp(-((u - .72) / (.022 + .13 * depth)) ** 2); spark = np.clip(noise(120, 300, 3, .6) * 2.6 - 1.25 + lines * .16, 0, 1); water += (path * spark * (1.05 - .55 * depth))[..., None] * np.array([.78, .95, 1.05]); img = mix(img, water, soft(np.full(W, hz), 1.5)); img += (np.exp(-((v - hz) / .02) ** 2) * .08 * np.exp(-((u - .72) / .4) ** 2))[..., None]
elif name == 'rain':
    img = ramp([(0, '#0a0b16'), (.55, '#191629'), (1, '#0b0a14')], v) + glow(.6, .62, .5, .3)[..., None] * np.array([.16, .09, .13]); lights = np.zeros((H, W, 3), np.float32); cols = ['#ff9e57', '#ffc27a', '#ff6f61', '#8fb4ff', '#c58bff', '#ffd9a0', '#5fd0c9']
    for i in range(120):
        r = K * rng.uniform(12, 62) * (1.25 if i % 9 == 0 else .8); cx, cy = rng.random() * W, H * np.clip(rng.normal(.62, .15), .22, .97); x0, x1, y0, y1 = [int(k) for k in (max(0, cx - r - 3), min(W, cx + r + 3), max(0, cy - r - 3), min(H, cy + r + 3))]
        if x1 <= x0 or y1 <= y0: continue
        d = np.hypot(x[y0:y1, x0:x1] - cx, y[y0:y1, x0:x1] - cy); m = np.clip((r - d) / (2.5 * K), 0, 1) * (.55 + .45 * np.clip((d / r), 0, 1) ** 4); lights[y0:y1, x0:x1] += m[..., None] * hexa(cols[rng.integers(len(cols))]) * rng.uniform(.1, .42)
    img += lights; base = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)); clear = np.asarray(base.filter(ImageFilter.GaussianBlur(2 * K))).astype(np.float32) / 255; fog = np.asarray(base.filter(ImageFilter.GaussianBlur(16 * K))).astype(np.float32) / 255 * .8 + .022; img = mix(clear, fog, np.clip(noise(5, 3, 4) * 1.5 - .1, .25, .85)); src = np.asarray(base.filter(ImageFilter.GaussianBlur(5 * K))).astype(np.float32) / 255
    for i in range(760):
        r = K * (rng.uniform(1.6, 4.2) if i > 110 else rng.uniform(5, 11)); cx, cy = rng.random() * W, rng.random() * H; R = int(r * 1.5) + 2; x0, x1, y0, y1 = int(max(0, cx - R)), int(min(W, cx + R)), int(max(0, cy - R)), int(min(H, cy + R)); dx, dy = (x[y0:y1, x0:x1] - cx) / r, (y[y0:y1, x0:x1] - cy) / (r * 1.22); d = np.hypot(dx, dy); m = np.clip((1 - d) * r * .9 / K ** .5, 0, 1)
        sy = np.clip(cy - dy * 95 * K, 0, H - 1).astype(int); sx = np.clip(cx - dx * 95 * K, 0, W - 1).astype(int); drop = src[sy, sx] * 1.25 + .02 + (np.clip(1 - np.hypot(dx + .35, dy + .45) * 3.2, 0, 1) * .75)[..., None] - (np.clip(d - .72, 0, 1) * .55)[..., None]; img[y0:y1, x0:x1] = mix(img[y0:y1, x0:x1], np.clip(drop, 0, 1), m)
elif name == 'stars':
    ang = np.radians(-28); p = (u - .56) * np.cos(ang) * 1.78 + (v - .4) * np.sin(ang); q = -(u - .56) * np.sin(ang) * 1.78 + (v - .4) * np.cos(ang); n1, n2, n3 = noise(5, 3, 8, .56), noise(7, 4, 8, .58), noise(4, 3, 8, .55); band = np.exp(-((q + (n1 - .5) * .32) / .2) ** 2); img = ramp([(0, '#070816'), (.6, '#120f2b'), (1, '#0b0a1a')], v); img += (band * np.clip(n2 * 1.9 - .5, 0, 1.4))[..., None] * np.array([.27, .18, .43]); img += (np.exp(-((q + (n1 - .5) * .2) / .085) ** 2) * np.clip(n3 * 2 - .55, 0, 1.4))[..., None] * np.array([.34, .2, .32]); img *= (1 - .72 * np.exp(-((q + .015 + (n3 - .5) * .2) / .035) ** 2) * np.clip(n1 * 2.4 - .7, 0, 1))[..., None]; img = stars(img, 5200, 1., 1.); e = ridge(.93, .15, 3, 8); img = mix(img, np.broadcast_to(hexa('#05050d'), (H, W, 3)), soft(e, 1.6))
if tall: at = round({'dawn': .66, 'sea': .7, 'rain': .57, 'stars': .55}[name] * W) - 600; img = img[:, at:at + 1200]
img = np.clip(img, 0, 1) + rng.normal(0, .0075, (H, img.shape[1], 1)); Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(os.path.join(out, f'{name}-{sys.argv[3]}.jpg'), quality=84 if tall else 91, optimize=True, progressive=True)
