#!/usr/bin/env python3
"""Make web/planet.webp, the title-screen planet (dev only, not run by build.sh).

Source: NASA "Earth Eastern Hemisphere" (Blue Marble, 2002, MODIS on Terra),
public domain: https://upload.wikimedia.org/wikipedia/commons/6/6f/Earth_Eastern_Hemisphere.jpg
Reworked for Colony4X into an alien world of our own: the disc is resampled
as a sphere and turned (other coastlines), recoloured rust and red-brown,
given cloud streaks along the latitudes from our own noise, lit from the
left (the distant sun at the top left of the title screen) and fading into
night towards the right. Only the left part of a very large disc is kept:
on the title screen its limb runs down the right side as a curved band.
usage: make_planet.py Earth_Eastern_Hemisphere.jpg web/planet.webp
"""
import sys
import numpy as np
from PIL import Image

src, dst = sys.argv[1:3]
R = 880                      # disc radius in the output, pixels
KEEP = 0.86                  # share of the radius kept, from the left limb
H = 2 * R
W = int(R * KEEP) + 40       # a little room for the glow left of the limb
rng = np.random.default_rng(2026)

earth = np.asarray(Image.open(src).convert("RGB").resize((2048, 2048), Image.LANCZOS)).astype(np.float32) / 255
ecx, ecy, er = 1016.0, 1024.0, 900.0      # disc in the NASA picture

# Sphere normals for every output pixel (disc centre at x = 40 + R).
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
nx = (xx - (40 + R)) / R
ny = (yy - R) / R
rr = nx * nx + ny * ny
inside = rr < 1
nz = np.sqrt(np.clip(1 - rr, 0, 1))
# The planet's axis leans 24 degrees, so the cloud bands curve.
ROLL = np.radians(24)
px = nx * np.cos(ROLL) - ny * np.sin(ROLL)
py = nx * np.sin(ROLL) + ny * np.cos(ROLL)
lat = np.arcsin(np.clip(py, -1, 1))
lon = np.arctan2(px, nz)

# Turn the globe so other continents face us: rotate about the vertical
# axis by 150 degrees and tilt 35 degrees, then sample the NASA disc.
def rot(lat, lon, dlon, tilt):
    x = np.cos(lat) * np.sin(lon + dlon); y = np.sin(lat); z = np.cos(lat) * np.cos(lon + dlon)
    c, s = np.cos(tilt), np.sin(tilt)
    y2 = y * c - z * s; z2 = y * s + z * c
    return x, y2, z2
sx, sy, sz = rot(lat, lon, np.radians(150), np.radians(35))
# Points on the far side of the NASA disc are mirrored onto the near side
# (a different, unseen pattern) so the whole sphere has surface.
u = np.clip(ecx + sx * er, 0, 2047).astype(np.int32)
v = np.clip(ecy + sy * er, 0, 2047).astype(np.int32)
base = earth[v, u]
r, g, b = base[..., 0], base[..., 1], base[..., 2]
lum = 0.3 * r + 0.59 * g + 0.11 * b
cloud = np.clip((np.minimum(np.minimum(r, g), b) - 0.42) * 3.0, 0, 1)    # white = cloud
sea = np.clip((b - r) * 4.0 + 0.2, 0, 1) * (1 - cloud)

# Our own cloud streaks: noise stretched along the latitudes.
def octave_noise(h, w, cells_y, cells_x, octaves):
    acc = np.zeros((h, w), np.float32); amp = 1.0; tot = 0.0
    for o in range(octaves):
        g_ = rng.random((cells_y * 2 ** o + 1, cells_x * 2 ** o + 1)).astype(np.float32)
        img = Image.fromarray((g_ * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        acc += amp * np.asarray(img, np.float32) / 255; tot += amp; amp *= 0.55
    return acc / tot
TN_H, TN_W = 1024, 1024                  # latitude x longitude
streak = octave_noise(TN_H, TN_W, 56, 9, 6)
warp = octave_noise(TN_H, TN_W, 8, 4, 3)
ti = np.clip(((lat / np.pi + 0.5) * (TN_H - 1)).astype(np.int32), 0, TN_H - 1)
tj = (((lon + np.pi) / (2 * np.pi) + 0.25 * warp[ti, 0]) * (TN_W - 1)).astype(np.int32) % TN_W
wv = warp[ti, tj]
ti2 = np.clip(ti + ((wv - 0.5) * 60).astype(np.int32), 0, TN_H - 1)
st = streak[ti2, tj]
streaks = np.clip((st - 0.55) * 4.5, 0, 1) ** 1.6

# Colours: rust land, dark oxblood lowlands where the seas were, tan clouds.
land_dark = np.array([0.33, 0.14, 0.07]); land_light = np.array([0.72, 0.38, 0.18])
low = np.array([0.20, 0.07, 0.05]); cloud_col = np.array([0.86, 0.70, 0.55])
t = np.clip((lum - 0.1) * 1.8, 0, 1)[..., None]
col = land_dark * (1 - t) + land_light * t
# Old sea floors get our own mottled basins and ridges.
mott = octave_noise(TN_H, TN_W, 24, 24, 6)[ti, tj]
low_col = low[None, None, :] * (0.7 + 0.9 * mott[..., None]) + np.array([0.18, 0.08, 0.03]) * np.clip((mott[..., None] - 0.55) * 3, 0, 1)
col = col * (1 - sea[..., None]) + low_col * sea[..., None]
c_all = np.clip(0.55 * cloud + 0.75 * streaks, 0, 1)[..., None]
col = col * (1 - c_all) + cloud_col * c_all
col = np.clip((col - 0.5) * 1.15 + 0.5, 0, 1)          # a little more contrast

# Light from the left and a little above (the distant sun), soft
# terminator, deep night on the right; warm haze on the lit limb.
L = np.array([-0.82, -0.30, 0.48]); L /= np.linalg.norm(L)
diff = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
light = 0.03 + 0.97 * diff ** 1.3
col = col * light[..., None] * 0.78
rim = np.clip(1 - nz, 0, 1) ** 3 * np.clip(diff * 1.6, 0, 1)
col = col + np.array([0.55, 0.25, 0.10]) * rim[..., None] * 0.55

# Edge: anti-aliased disc and a thin warm glow outside the lit limb.
d = np.sqrt(rr) * R
disc = np.clip((R - d) / 1.5 + 0.5, 0, 1)
lit_side = np.clip(-(nx * L[0] * -1) * 0 + (np.clip(-nx, 0, 1) * 1.2 - ny * 0.2), 0, 1)
glow = np.exp(-np.clip(d - R, 0, None) / (R * 0.018)) * (d >= R - 2) * 0.55 * lit_side
alpha = np.maximum(disc, glow)
glow_col = np.array([0.95, 0.55, 0.30])
out = col * disc[..., None] + glow_col * (glow * (1 - disc))[..., None]
rgb = np.clip(out / np.maximum(alpha, 1e-6)[..., None], 0, 1) * 255
rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
img = Image.fromarray(rgba, "RGBA")
q = 72
while True:
    img.save(dst, quality=q, method=6, alpha_quality=70)
    import os
    if os.path.getsize(dst) <= 195_000 or q <= 40: break
    q -= 6
print(dst, W, "x", H, "quality", q, os.path.getsize(dst), "bytes")
