"""Light that spills: a bloom, and the flash of the burst, over the film frames.

  python scripts/blender/glow.py RAW_DIR hero|tall

Reads RAW_DIR/intro-NAME and writes RAW_DIR/intro-NAME-lit, laid on the page
colour. Both effects are gone before the last second, so the film still ends on
exactly the picture that takes over from it.
"""
import glob, math, os, sys
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageFilter

LEAD, BURST, FPS = 2.75, 1.05, 60  # as in laptop.py
PAGE = np.array((5, 5, 6), 'f') / 255


def soft(a, r):
    h, w = a.shape[:2]
    small = Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).resize((w // 4, h // 4), Image.BILINEAR)
    return np.asarray(small.filter(ImageFilter.GaussianBlur(r / 4)).resize((w, h), Image.BICUBIC), 'f') / 255


def one(job):
    src, to = job
    t = int(os.path.basename(src)[:-4]) / FPS - LEAD
    im = np.asarray(Image.open(src).convert('RGBA'), 'f') / 255
    a = im[..., 3:]
    x = im[..., :3] * a + PAGE * (1 - a)
    h, w = x.shape[:2]
    k = max(0.0, min(1.0, (3.5 - t) / .4))
    if k > 0:
        hot = np.clip(x - .62, 0, 1) / .38
        glow = soft(hot, h / 90) * .5 + soft(hot, h / 22) * .6
        u = t - BURST
        if -.12 < u < 1.4:
            f = math.exp(-u * 5.5) if u > 0 else (1 + u / .12) ** 2 * .5
            yy, xx = np.mgrid[0:h, 0:w].astype('f')
            d = np.hypot(xx - w / 2, yy - h / 2) / min(h, w)
            wide = .1 + .5 * (1 - math.exp(-max(0, u) * 9))
            core = np.exp(-(d / wide) ** 2)[..., None]
            glow = glow + core * f * np.array((1.0, .42, .2), 'f') * .95 + np.exp(-(d / (wide * .35)) ** 2)[..., None] * f * np.array((1, .85, .7), 'f') * .8
        x = 1 - (1 - np.clip(x, 0, 1)) * (1 - np.clip(glow * k, 0, 1))
    Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype('u1')).save(to, compress_level=1)


if __name__ == '__main__':
    raw, name = sys.argv[1:3]
    out = os.path.join(raw, f'intro-{name}-lit')
    os.makedirs(out, exist_ok=True)
    jobs = [(f, os.path.join(out, os.path.basename(f))) for f in sorted(glob.glob(os.path.join(raw, f'intro-{name}', '*.png')))]
    with Pool(8) as pool:
        pool.map(one, jobs)
    print(len(jobs), 'frames')
