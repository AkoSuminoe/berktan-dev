"""room-light.npy (linear, from room.py) to public/3d/room-light.webp.

  python scripts/blender/lightmap.py RAW_DIR

Stored as sRGB after dividing by SCALE; RoomCanvas multiplies it back.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

SCALE = 6.0  # keep in step with LIGHT_SCALE in RoomCanvas.tsx
a = np.load(os.path.join(sys.argv[1], 'room-light.npy'))
print('percentiles', np.percentile(a, [50, 90, 99, 99.9]).round(2))
v = np.clip(a / SCALE, 0, 1)
v = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)
im = Image.fromarray((v * 255 + .5).astype('uint8')).filter(ImageFilter.MedianFilter(3))
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/3d/room-light.webp')
im.save(out, quality=93, method=6)
print(os.path.getsize(out) // 1024, 'KB')
