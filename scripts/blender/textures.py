"""Draws the flat textures the Blender scenes use. Host Python (PIL), not bpy.

  python scripts/blender/textures.py OUT_DIR
"""
import os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FONT = os.path.join(ROOT, 'src', 'assets', 'Inter-SemiBold.ttf')
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from keyboard import KEYS, SPAN_X, SPAN_Y  # noqa: E402

font = lambda s: ImageFont.truetype(FONT, s)

# Key legends: one planar map over the whole keyboard. White on black; the
# colour comes from the material, so the seven name keys can share it.
W = 2048
S = W / SPAN_X
H = round(SPAN_Y * S)
SHIFT = dict(zip("1234567890-=[];'#,./\\`", '!"\u00a3$%^&*()_+{}:@~<>?|\u00ac'))
img = Image.new('L', (W, H), 0)
d = ImageDraw.Draw(img)
under = Image.new('L', (W // 2, H // 2), 0)  # the backlight that escapes round every cap
ud = ImageDraw.Draw(under)
for k in KEYS:
    x, y = (k['x'] + SPAN_X / 2) * S, H - (k['y'] + SPAN_Y / 2) * S
    w, h = k['w'] * S / 2, k['h'] * S / 2
    ud.rounded_rectangle([(x - w - 5) / 2, (y - h - 5) / 2, (x + w + 5) / 2, (y + h + 5) / 2], 8, fill=255)
    t = k['label']
    if not t:
        continue
    if t in SHIFT:
        d.text((x, y + 17), t, font=font(34), fill=255, anchor='mm')
        d.text((x, y - 21), SHIFT[t], font=font(26), fill=150, anchor='mm')
    else:
        d.text((x, y), t, font=font(44 if len(t) == 1 else 25), fill=255, anchor='mm')
img.convert('RGB').save(os.path.join(OUT, 'legends.png'))
under = under.filter(ImageFilter.GaussianBlur(5))
tint = lambda im, c: Image.merge('RGB', [im.point(lambda v, k=k: int(v * k / 255)) for k in c])
tint(under, (130, 143, 255)).save(os.path.join(OUT, 'under.png'))

# The screen: a quiet server log. Nothing here is a live figure.
w, h = 1280, 720
img = Image.new('RGB', (w, h), (7, 7, 11))
d = ImageDraw.Draw(img)
MONO = r'C:/Windows/Fonts/consola.ttf'
mono = lambda s: ImageFont.truetype(MONO, s)
INK, DIM, FAINT, GLOW = (240, 240, 245), (150, 150, 162), (84, 84, 96), (130, 143, 255)
d.text((72, 60), 'berktan.dev', font=font(58), fill=INK)
d.text((74, 140), 'London, UK', font=font(27), fill=DIM)
y = 232
for path, note in [('/', 'home'), ('/work', 'case studies'), ('/lab', 'live demos'),
                   ('/off-the-clock', 'guitar, basketball'), ('/contact', 'say hello')]:
    d.text((74, y), 'GET', font=mono(31), fill=GLOW)
    d.text((158, y), path, font=mono(31), fill=INK)
    d.text((560, y), note, font=mono(31), fill=FAINT)
    d.text((1140, y), '200', font=mono(31), fill=DIM)
    y += 62
d.text((74, 610), '>', font=mono(34), fill=GLOW)
d.rectangle([112, 612, 130, 646], fill=GLOW)
img.save(os.path.join(OUT, 'screen.png'))


def surface(name, streak, seed, strength):
    """A tileable normal map: noise, dragged sideways for brushed metal."""
    n = 512
    h = np.random.default_rng(seed).standard_normal((n, n))
    f = np.fft.fft2(h)
    fx, fy = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))
    f *= np.exp(-((fx * streak) ** 2 + (fy * 1.6) ** 2) * 18)
    h = np.real(np.fft.ifft2(f))
    h /= h.std()
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    v = np.stack([-dx, dy, np.ones_like(h)], -1)
    v /= np.linalg.norm(v, axis=-1, keepdims=True)
    Image.fromarray(((v * .5 + .5) * 255).astype('uint8')).save(os.path.join(OUT, name))


surface('grain.png', 1.6, 1, .1)
surface('brushed.png', 60, 2, .16)

# The motherboard, drawn over the same coordinates the model uses: W 3.59 by
# 1.5 units, its corner at (-1.795, -0.3).
BW, BH = 2048, 856
K = BW / 3.59
at = lambda x, y: ((x + 1.795) * K, BH - (y + .3) * K)


def pcb():
    r = random.Random(7)
    ss = 2
    im = Image.new('RGB', (BW * ss, BH * ss), (11, 14, 30))
    dr = ImageDraw.Draw(im)
    P = lambda x, y: tuple(v * ss for v in at(x, y))
    for _ in range(46):  # copper pours under the mask
        x, y = r.uniform(-1.8, 1.7), r.uniform(-.3, 1.1)
        w, h = r.uniform(.1, .6), r.uniform(.08, .35)
        dr.rounded_rectangle([*P(x, y + h), *P(x + w, y)], 14, fill=r.choice([(14, 18, 40), (17, 21, 47), (13, 17, 36)]))
    for _ in range(120):  # buses: parallel traces that turn at 45 degrees
        x, y = r.uniform(-1.75, 1.75), r.uniform(-.25, 1.1)
        n = r.choice([2, 3, 5, 8, 12])
        gap = .0135
        across = r.random() < .6
        a, b, c = r.uniform(.08, .5), r.uniform(.03, .16), r.uniform(.08, .5)
        s, q = r.choice([-1, 1]), r.choice([-1, 1])
        tone = r.choice([(34, 44, 92), (40, 52, 108), (30, 38, 78)])
        for i in range(n):
            o = i * gap
            # The corner moves with the lane, so the traces stay evenly apart.
            t = o * .414 * s * q
            pts = [(0, o), (a - t, o), (a - t + b, o + b * s * q), (a + b + c, o + b * s * q)]
            pts = [(x + s * u, y + v) if across else (x + v, y + s * u) for u, v in pts]
            dr.line([P(*p) for p in pts], fill=tone, width=4, joint='curve')
            for p in (pts[0], pts[-1]):
                u, v = P(*p)
                dr.ellipse([u - 7, v - 7, u + 7, v + 7], fill=(126, 104, 62))
                dr.ellipse([u - 3, v - 3, u + 3, v + 3], fill=(8, 8, 12))
    for _ in range(26):  # stitching vias
        x, y = r.uniform(-1.7, 1.6), r.uniform(-.25, 1.05)
        for i in range(r.randrange(3, 9)):
            for j in range(r.randrange(1, 4)):
                u, v = P(x + i * .03, y + j * .03)
                dr.ellipse([u - 5, v - 5, u + 5, v + 5], fill=(110, 92, 58))
    small = ImageFont.truetype(FONT, 26)
    white = (170, 176, 200)
    for _ in range(90):  # part numbers and outlines, as printed on any board
        x, y = r.uniform(-1.7, 1.65), r.uniform(-.25, 1.05)
        dr.text(P(x, y), r.choice('RCLUQD') + str(r.randrange(1, 480)), font=small, fill=white)
        if r.random() < .5:
            w, h = r.uniform(.05, .12), r.uniform(.03, .09)
            dr.rectangle([*P(x, y - .06), *P(x + w, y - .06 - h)], outline=white, width=3)
    for x, y, w, label in ((-.52, .52, .4, 'CPU'), (.42, .52, .47, 'GPU')):
        dr.rectangle([*P(x - w / 2, y + w / 2), *P(x + w / 2, y - w / 2)], outline=white, width=4)
        dr.text(P(x - w / 2, y + w / 2 + .055), label, font=ImageFont.truetype(FONT, 46), fill=(225, 228, 245))
    im.resize((BW, BH), Image.LANCZOS).save(os.path.join(OUT, 'pcb.png'))


pcb()


def labels():
    """Stickers and chip markings, one sheet. Generic on purpose: no makers."""
    im = Image.new('RGB', (1024, 1024), (10, 10, 13))
    dr = ImageDraw.Draw(im)
    r = random.Random(4)
    ink, dim = (215, 218, 232), (120, 124, 142)

    def bars(x, y, w, h, c=ink):
        while w > 0:
            n = r.choice([2, 3, 5])
            dr.rectangle([x, y, x + n, y + h], fill=c)
            x += n + r.choice([2, 3, 6]); w -= n + 4

    dr.rectangle([0, 0, 1023, 255], fill=(16, 16, 20))  # battery
    dr.text((40, 34), 'Li-ion battery', font=font(58), fill=ink)
    dr.text((42, 112), 'Rechargeable. Do not puncture, crush or heat.', font=font(27), fill=dim)
    dr.text((42, 150), 'Recycle it, never bin it.', font=font(27), fill=dim)
    bars(690, 46, 280, 92)
    dr.rectangle([40, 206, 984, 210], fill=(130, 143, 255))
    dr.rectangle([0, 256, 639, 419], fill=(226, 228, 236))  # drive
    dr.text((28, 276), 'NVMe SSD', font=font(52), fill=(16, 16, 22))
    dr.text((30, 346), 'M.2 2280', font=font(30), fill=(90, 92, 104))
    bars(400, 288, 200, 76, (16, 16, 22))
    dr.rectangle([640, 256, 1023, 419], fill=(226, 228, 236))  # memory
    dr.text((664, 280), 'DDR4', font=font(56), fill=(16, 16, 22))
    dr.text((666, 350), 'SO-DIMM', font=font(28), fill=(90, 92, 104))
    bars(850, 288, 150, 70, (16, 16, 22))
    for i in range(4):  # chip tops
        x = i * 256
        dr.rectangle([x, 420, x + 255, 675], fill=(19, 19, 23))
        dr.ellipse([x + 24, 446, x + 46, 468], fill=(44, 44, 52))
        for j, t in enumerate(('MEM', 'PWR', 'CTRL', 'LAN')[i:i + 1] + ('%04X' % r.randrange(65536), 'LDN 27')):
            dr.text((x + 128, 520 + j * 48), t, font=font(44 if j == 0 else 30), fill=(150, 153, 168) if j == 0 else (96, 98, 110), anchor='mm')
    for i, t in enumerate(('R15', 'R22', '1R0', '4R7')):  # chokes
        x = i * 256
        dr.rectangle([x, 676, x + 255, 855], fill=(46, 47, 54))
        dr.text((x + 128, 766), t, font=font(76), fill=(186, 188, 200), anchor='mm')
    dr.rectangle([0, 856, 167, 1023], fill=(14, 14, 18))  # fan hub
    dr.text((84, 916), 'DC FAN', font=font(30), fill=ink, anchor='mm')
    dr.text((84, 958), '5 V', font=font(30), fill=(130, 143, 255), anchor='mm')
    dr.rectangle([168, 856, 551, 1023], fill=(16, 16, 20))  # wireless card
    dr.text((190, 882), 'Wi-Fi', font=font(54), fill=ink)
    dr.text((192, 956), 'M.2 2230', font=font(28), fill=dim)
    for i in range(26):  # gold fingers
        dr.rectangle([560 + i * 17, 860, 560 + i * 17 + 11, 1019], fill=(214, 164, 72))
    im.save(os.path.join(OUT, 'labels.png'))


labels()
print('ok')

# Oak boards for the room: one tile is two metres.
r = random.Random(3)
im = Image.new('RGB', (1024, 1024))
dr = ImageDraw.Draw(im)
for row in range(12):
    y0, y1 = row * 1024 // 12, (row + 1) * 1024 // 12
    x = -r.randrange(500)
    while x < 1024:
        n = r.randrange(420, 700)
        v = r.uniform(.82, 1.08)
        c = tuple(int(k * v) for k in (150, 102, 66))
        dr.rectangle([x, y0, x + n, y1], fill=c)
        for _ in range(14):
            yy = r.randrange(y0, y1)
            dr.line([(x, yy), (x + n, yy + r.randrange(-3, 4))], fill=tuple(int(k * r.uniform(.93, 1.03)) for k in c), width=r.choice([1, 2, 3]))
        dr.rectangle([x, y0, x + n, y1], outline=(82, 54, 34), width=2)
        x += n
im.save(os.path.join(OUT, 'oak.png'))


def dos():
    """The picture on the DOOM monitor. Only a prompt: the game art is not ours."""
    w, h = 1024, 768
    im = Image.new('RGB', (w, h), (4, 4, 8))
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype('consola.ttf', 58)
    for i, t in enumerate(('C:\\>cd DOOM', 'C:\\DOOM>doom', '')):
        d.text((90, 120 + i * 82), t, font=f, fill=(190, 198, 255))
    d.rectangle((90, 300, 122, 352), fill=(190, 198, 255))
    im.save(os.path.join(OUT, 'dos.png'))


dos()
