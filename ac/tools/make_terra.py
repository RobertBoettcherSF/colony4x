#!/usr/bin/env python3
"""Make web/terra.webp, the title-screen planet (dev only, not run by build.sh).

Source: NASA "Earth Eastern Hemisphere" (Blue Marble, 2002, MODIS on Terra),
public domain: https://upload.wikimedia.org/wikipedia/commons/6/6f/Earth_Eastern_Hemisphere.jpg
Reworked for Colony4X: the left two thirds of the disc (the limb shows on the
right of the title screen), night-side shading, a thin atmosphere glow and a
transparent background.
usage: make_terra.py Earth_Eastern_Hemisphere.jpg web/terra.webp
"""
import sys
import numpy as np
from PIL import Image

src, dst = sys.argv[1:3]
im = Image.open(src).convert("RGB")
if im.size != (2048, 2048):
    im = im.resize((2048, 2048), Image.LANCZOS)
cx, cy, r, s = 1016, 1024, 906, 0.6          # disc centre and radius in the 2048 image
c = im.crop((0, 0, 1340, 2048))
c = c.resize((int(c.width * s), int(c.height * s)), Image.LANCZOS)
w, h = c.size
ccx, ccy, cr = cx * s, cy * s, r * s
yy, xx = np.mgrid[0:h, 0:w]
d = np.sqrt((xx - ccx) ** 2 + (yy - ccy) ** 2)
disc = np.clip((cr - d) / 1.5 + 0.5, 0, 1)
shade = np.clip(1.0 - 0.35 * np.clip((xx - ccx) / cr + 0.3, 0, 1), 0.55, 1)
rgb = np.asarray(c).astype(float) * shade[..., None]
glow = np.exp(-np.clip(d - cr, 0, None) / (cr * 0.022)) * (d >= cr - 2) * 0.6
alpha = np.maximum(disc, glow)
out = rgb * disc[..., None] + np.array([90, 150, 255.0]) * (glow * (1 - disc))[..., None]
rgba = np.dstack([np.clip(out / np.maximum(alpha, 1e-6)[..., None], 0, 255), alpha * 255]).astype(np.uint8)
Image.fromarray(rgba, "RGBA").save(dst, quality=75, method=6, alpha_quality=80)
print(dst, w, "x", h)
