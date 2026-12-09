#!/usr/bin/env python3
"""Invented PCX, WAV and AMB fixtures for Colony4X zip-mode tests.

No third-party art or audio is used or copied. The files only imitate
file names, sizes and layout conventions so the page can be tested
without a player's own data zip.
"""
from __future__ import annotations

import math
import struct
import zipfile
from pathlib import Path

MAGENTA = (255, 0, 255)


def pcx(w: int, h: int, pix: list[int], pal: bytes | None = None) -> bytes:
    hdr = bytearray(128)
    hdr[0:4] = bytes([10, 5, 1, 8])
    hdr[8:10] = (w - 1).to_bytes(2, "little")
    hdr[10:12] = (h - 1).to_bytes(2, "little")
    hdr[65] = 1
    hdr[66:68] = w.to_bytes(2, "little")
    body = bytearray()
    for y in range(h):
        row = pix[y * w : (y + 1) * w]
        i = 0
        while i < w:
            n = 1
            while i + n < w and n < 63 and row[i + n] == row[i]:
                n += 1
            if n > 1 or row[i] >= 0xC0:
                body += bytes([0xC0 | n, row[i]])
            else:
                body.append(row[i])
            i += n
    if pal is None:
        cols = []
        for k in range(256):
            if k == 255:
                cols.extend(MAGENTA)
            else:
                cols.extend(((k * 37) % 256, (k * 91) % 256, (k * 53) % 256))
        pal = bytes(cols)
    return bytes(hdr) + bytes(body) + bytes([12]) + pal


def pal_rgb(colors: dict[int, tuple[int, int, int]]) -> bytes:
    out = []
    for k in range(256):
        if k in colors:
            out.extend(colors[k])
        elif k == 255:
            out.extend(MAGENTA)
        else:
            out.extend(((k * 29) % 256, (k * 67) % 256, (k * 41) % 256))
    return bytes(out)


def fill(w, h, v=255):
    return [v] * (w * h)


def rect(pix, w, x, y, rw, rh, c, h=None):
    for yy in range(y, y + rh):
        for xx in range(x, x + rw):
            if 0 <= xx < w and (h is None or 0 <= yy < h):
                pix[yy * w + xx] = c


def texture_pcx() -> bytes:
    # 1024x768, 56px cells on a 57 pitch, in three by three blocks of cells
    # framed by 1px cyan (index 254) lines that stop at the block edges, so
    # no line crosses the sheet (gap columns 5 and 11, gap rows 4 and 9).
    # Inside: index 255 (magenta key). Invented noise: land cells get
    # greener further down, cells 6-8 of rows 1-3 are water, row 0 holds
    # partly see-through rock overlays and rows 10-12 (columns 12-16) a
    # block of 15 growth overlays, thin to full. Two flat
    # "mask" cells sit on the expected ocean and shelf spots so the content
    # check has to reject them. Rows 5-8, columns 12-15 are a river block:
    # cell k joins the sides in the bits of k (1 right, 2 bottom, 4 left,
    # 8 top), drawn as invented blue strokes. Row 0, columns 13-15 are shore cells
    # (bright yellow sand along the left side, the rest see-through) and
    # column 16 a shore corner (sand at the top right).
    w, h = 1024, 768
    pix = [255] * (w * h)
    seed = 12345
    SEP = 254

    def rnd() -> int:
        nonlocal seed
        seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
        return seed >> 16

    gap_c, gap_r = (5, 11), (4, 9)
    for r in range(13):
        for c in range(17):
            x0, y0 = 1 + c * 57, 1 + r * 57
            if x0 + 56 > w or y0 + 56 > h or c in gap_c or r in gap_r or (c == 16 and 5 <= r <= 8):
                continue
            for k in range(-1, 57):          # the cell's frame
                for (xx, yy) in ((x0 + k, y0 - 1), (x0 + k, y0 + 56), (x0 - 1, y0 + k), (x0 + 56, y0 + k)):
                    if 0 <= xx < w and 0 <= yy < h:
                        pix[yy * w + xx] = SEP
            flat = (c == 4 and r in (1, 2))
            river = 5 <= r <= 8 and 12 <= c <= 15
            mask = (r - 5) * 4 + (c - 12)
            for y in range(56):
                for x in range(56):
                    n = rnd() % 6
                    if flat:
                        v = 250            # flat cyan mask
                    elif river:
                        dx, dy = x - 28, y - 28
                        on = dx * dx + dy * dy < (100 if mask == 0 else 30)
                        on = on or (mask & 1 and x >= 28 and abs(dy) < 4) or (mask & 4 and x <= 28 and abs(dy) < 4)
                        on = on or (mask & 2 and y >= 28 and abs(dx) < 4) or (mask & 8 and y <= 28 and abs(dx) < 4)
                        v = 120 + n if on else 255
                    elif r == 0 and 13 <= c <= 15:
                        v = 230 + n if x < 20 else 255                                   # shore: sand along the left side
                    elif r == 0 and c == 16:
                        v = 230 + n if x > 36 and y < 20 else 255                        # shore corner: sand top right
                    elif r == 0 and c < 4:
                        v = 255 if (x - 28) ** 2 + (y - 28) ** 2 > 380 else 200 + n   # rock
                    elif 10 <= r <= 12 and c >= 12:
                        # growth: 15 cells from a lone patch (k 0) to a full cover (k 12-14), spreading to the
                        # top from k 1, the right from k 3, the bottom from k 6 and the left from k 9
                        k = (r - 10) * 5 + (c - 12)
                        dx, dy = x - 28, y - 28
                        on = k >= 12 or dx * dx + dy * dy < (10 + k) ** 2
                        on = on or (k >= 1 and y <= 28 and abs(dx) < 12) or (k >= 3 and x >= 28 and abs(dy) < 12)
                        on = on or (k >= 6 and y >= 28 and abs(dx) < 12) or (k >= 9 and x <= 28 and abs(dy) < 12)
                        v = 210 + n if on and (x * 7 + y * 3) % 5 else 255                # growth
                    elif 1 <= r <= 3 and 6 <= c <= 8:
                        v = 100 + n                                                      # water
                    else:
                        v = 10 + min(r, 9) * 8 + n                                       # land, greener lower down
                    pix[(y0 + y) * w + x0 + x] = v
    cols: dict[int, tuple[int, int, int]] = {250: (0, 255, 255), SEP: (0, 255, 252)}
    for k in range(6):
        cols[100 + k] = (20 + 4 * k, 60 + 6 * k, 150 + 8 * k)
        cols[120 + k] = (40 + 5 * k, 120 + 6 * k, 170 + 6 * k)
        cols[200 + k] = (120 + 6 * k, 118 + 6 * k, 112 + 6 * k)
        cols[210 + k] = (190 + 6 * k, 70 + 4 * k, 170 + 6 * k)
        cols[230 + k] = (255, 220 - 2 * k, 0)
    for g in range(10):
        for k in range(6):
            cols[10 + g * 8 + k] = (150 - g * 8 + 5 * k, 110 + g * 6 + 5 * k, 60 + 4 * k)
    return pcx(w, h, pix, pal_rgb(cols))


PURPLE = 7      # key colour of the unit sheet (not index 255, not pure magenta)
CYAN_LINE = 5   # separator lines between cells
GUIDE = 3       # black footprint diamond drawn in every cell
RIM = 4         # light purple rim round the footprint (second template colour)


def units_pcx(building: bool = False) -> bytes:
    # A 4 x 3 grid of 64x48 cells framed by 1px cyan lines, a purple key
    # colour inside the cells and a two-colour footprint template in every
    # cell (a black diamond with a light purple rim, also in the empty
    # cells). Rows stand for chassis kinds with one picture each: r0 c0 a
    # small group of figures, r1 c0 a vehicle; the rest are empty templates.
    cw, ch, cols, rows = 64, 48, 4, 3
    w, h = cols * (cw + 1) + 1, rows * (ch + 1) + 1
    pix = [PURPLE] * (w * h)
    for y in range(h):
        for x in range(w):
            if x % (cw + 1) == 0 or y % (ch + 1) == 0:
                pix[y * w + x] = CYAN_LINE
    for r in range(rows):
        for c in range(cols):
            ox, oy = 1 + c * (cw + 1), 1 + r * (ch + 1)
            for y in range(ch):
                for x in range(cw):
                    d = abs(x - 32) / 30 + abs(y - 34) / 12
                    if d <= 1:
                        pix[(oy + y) * w + ox + x] = GUIDE
                    elif d <= 1.12:
                        pix[(oy + y) * w + ox + x] = RIM
    # r0 c0: three figures standing on the footprint
    ox, oy = 1, 1
    if building:   # real-shaped: r0 c0 is one big structure filling the cell, no figure and no capsule
        rect(pix, w, ox + 2, oy + 2, cw - 4, ch - 4, 40)
        for fx in (): pass
    for fx in (() if building else (18, 30, 42)):
        rect(pix, w, ox + fx, oy + 10, 6, 6, 90)
        rect(pix, w, ox + fx - 1, oy + 16, 8, 12, 70)
        rect(pix, w, ox + fx, oy + 28, 3, 9, 50)
        rect(pix, w, ox + fx + 4, oy + 28, 3, 9, 50)
    # r0 c1: a small grey capsule on treads (stands for a pod picture)
    ox, oy = 1 + (cw + 1), 1
    for y in range(0 if building else ch):
        for x in range(cw):
            cx, cy = x - 32, y - 28
            if cx * cx / 140 + cy * cy / 40 < 1:
                pix[(oy + y) * w + ox + x] = 20
            if 34 <= y <= 38 and 20 <= x <= 44:
                pix[(oy + y) * w + ox + x] = 50
    # r1 c0: an ochre vehicle
    ox, oy = 1, 1 + (ch + 1)
    for y in range(ch):
        for x in range(cw):
            cx, cy = x - 32, y - 26
            if cx * cx / 300 + cy * cy / 90 < 1:
                pix[(oy + y) * w + ox + x] = 40
            if cx * cx / 60 + (cy + 6) * (cy + 6) / 40 < 1:
                pix[(oy + y) * w + ox + x] = 80
    pal = pal_rgb({
        PURPLE: (120, 48, 160), CYAN_LINE: (0, 200, 220), GUIDE: (0, 0, 0), RIM: (152, 24, 228),
        20: (200, 200, 160), 40: (180, 120, 40), 50: (60, 50, 40),
        70: (210, 200, 170), 80: (240, 230, 200), 90: (230, 200, 160),
    })
    return pcx(w, h, pix, pal)


def bases_pcx() -> bytes:
    # Three invented building clusters (64x48 cells, grey lines, magenta key).
    cw, ch, n = 64, 48, 3
    w, h = n * (cw + 1) + 1, ch + 2
    pix = fill(w, h, 255)
    for y in range(h):
        for x in range(w):
            if x % (cw + 1) == 0 or y % (ch + 1) == 0:
                pix[y * w + x] = 9
    for i in range(n):
        ox = 1 + i * (cw + 1)
        for k, (bx, bw, bh) in enumerate(((12, 12, 18 + 4 * i), (26, 14, 26 + 2 * i), (42, 10, 14 + 3 * i))):
            rect(pix, w, ox + bx, 1 + 40 - bh, bw, bh, 30 + k)
        rect(pix, w, ox + 8, 1 + 40, 48, 3, 33)
    pal = pal_rgb({9: (40, 40, 40), 30: (150, 160, 165), 31: (120, 130, 140), 32: (175, 180, 170), 33: (70, 70, 60)})
    return pcx(w, h, pix, pal)


def flags_pcx() -> bytes:
    # 14 flags, 24x32 cells on one row framed by 1px dark grey lines; the
    # inside of each cell is index 255 (magenta key).
    fw, fh, n = 24, 32, 14
    w, h = n * (fw + 1) + 1, fh + 2
    pix = fill(w, h, 255)
    for y in range(h):
        for x in range(w):
            if x % (fw + 1) == 0 or y % (fh + 1) == 0:
                pix[y * w + x] = 9
    cols = [12, 28, 44, 60, 76, 92, 108, 124, 140, 156, 172, 188, 204, 220]
    for i, c in enumerate(cols):
        x = 1 + i * (fw + 1)
        rect(pix, w, x + 2, 3, 3, fh - 4, 8)
        rect(pix, w, x + 5, 4, fw - 8, 14, c)
    pal = pal_rgb({
        8: (80, 80, 80), 9: (40, 40, 40),
        12: (200, 50, 40), 28: (40, 80, 200), 44: (40, 160, 70), 60: (200, 180, 40),
        76: (160, 40, 160), 92: (40, 160, 180), 108: (200, 100, 40), 124: (180, 180, 200),
        140: (90, 40, 40), 156: (40, 40, 90), 172: (40, 90, 40), 188: (90, 90, 40),
        204: (90, 40, 90), 220: (40, 90, 90),
    })
    return pcx(w, h, pix, pal)


def console_pcx(w: int = 1024, h: int = 257) -> bytes:
    # Invented metal HUD, native 1024x257 (or 800x257) layout, drawn as a
    # frame overlay: a top rail with MENU / COMMS plates and a raised centre,
    # a divider pipe and thin panel outlines; the body below the rail is
    # see-through (index 255), so the page paints its own body and panels.
    # Colours, rivets and shapes are made up.
    pix = fill(w, h, 255)
    sx = w / 1024.0
    def X(x): return int(round(x * sx))
    def box(x, y, rw, rh, c):
        rect(pix, w, X(x), y, max(1, X(x + rw) - X(x)), rh, c, h)
    def outline(x, y, rw, rh, c):
        box(x, y, rw, 1, c); box(x, y + rh - 1, rw, 1, c); box(x, y, 1, rh, c); box(x + rw - 1, y, 1, rh, c)
    # top rail with a lighter top edge and a raised centre beam
    box(0, 40, 1024, 18, 24)
    box(0, 40, 1024, 2, 30)
    box(250, 30, 530, 12, 24)
    box(250, 30, 530, 2, 30)
    # divider pipe on the left piece, rail ridges near the centre
    box(240, 58, 14, 130, 26)
    box(244, 58, 3, 130, 30)
    for x in (300, 360, 660, 720):
        box(x, 22, 40, 8, 26)
    # (no panel outlines: the page draws the panels under the bar)
    # MENU / COMMS plates
    box(10, 8, 118, 30, 56)
    box(14, 12, 110, 22, 58)
    box(886, 8, 128, 30, 56)
    box(890, 12, 120, 22, 58)
    pal = pal_rgb({
        16: (20, 24, 18),
        18: (16, 22, 18),
        24: (62, 70, 64),
        26: (88, 96, 86),
        28: (70, 88, 62),
        30: (128, 134, 120),
        32: (62, 58, 42),
        56: (140, 90, 30),
        58: (180, 120, 40),
    })
    return pcx(w, h, pix, pal)


def interface_pcx(kind: str = "root") -> bytes:
    # 750x900 invented widget sheet. The alternative copy is a loud purple
    # grid so a bug that paints the whole sheet as the console is obvious.
    w, h = 750, 900
    if kind == "alt":
        pix = fill(w, h, 20)
        for y in range(0, h, 60):
            for x in range(0, w, 60):
                rect(pix, w, x + 4, y + 4, 52, 52, 40)
        # a horizontal red band unlike any HUD bar
        rect(pix, w, 0, 400, w, 80, 60)
        pal = pal_rgb({20: (60, 0, 90), 40: (140, 20, 180), 60: (200, 20, 20)})
        return pcx(w, h, pix, pal)
    pix = fill(w, h, 255)
    # two wide grey buttons with a raised bevel (light top, dark bottom)
    for by, bw in ((10, 80), (40, 96)):
        rect(pix, w, 10, by, bw, 22, 75)
        rect(pix, w, 10, by, bw, 3, 74)
        rect(pix, w, 10, by + 19, bw, 3, 76)
    rect(pix, w, 10, 80, 120, 80, 24)     # a flat plate (not metal: no texture)
    # a 96x96 metal tile: invented grey-green noise
    seed = 777
    for y in range(96):
        for x in range(96):
            seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
            pix[(10 + y) * w + 200 + x] = 60 + (seed >> 16) % 6
    # a panel frame: 5 px ring (light edge, dark, green), see-through inside
    for y in range(60):
        for x in range(80):
            d = min(x, y, 79 - x, 59 - y)
            if d < 5:
                pix[(150 + y) * w + 200 + x] = (70, 71, 72, 71, 73)[d]
    rect(pix, w, 10, 200, 18, 18, 80)     # two small squares (M / I)
    rect(pix, w, 40, 200, 18, 18, 81)
    cols = {24: (40, 50, 40), 40: (90, 70, 30), 70: (126, 103, 78), 71: (12, 12, 16), 72: (49, 78, 44), 73: (35, 59, 34),
            80: (103, 91, 181), 81: (122, 160, 216), 74: (160, 160, 152), 75: (96, 98, 94), 76: (40, 40, 44)}
    for k in range(6):
        cols[60 + k] = (52 + 9 * k, 60 + 9 * k, 58 + 8 * k)
    return pcx(w, h, pix, pal_rgb(cols))


def interface_pcx_realshape() -> bytes:
    # v0.23.1: 750x900 like a player's real sheet, but invented: a catalogue
    # of colour swatches, a grid of small bright icons, coloured state bars
    # and small status squares. None of it is a console piece, so the page
    # must keep its own console look (each size match is rejected by look).
    w, h = 750, 900
    pix = fill(w, h, 255)
    # swatch column (left), purple / green / orange blocks
    for k in range(12):
        rect(pix, w, 2, 230 + k * 55, 36, 36, 90 + k % 3)
        rect(pix, w, 42, 230 + k * 55, 36, 36, 91 + (k + 1) % 3)
    # 111x100 icon grid: blue cells, dark grid lines every 12 px, yellow marks
    x0, y0 = 531, 142
    rect(pix, w, x0, y0, 111, 100, 94)
    for y in range(y0, y0 + 100):
        for x in range(x0, x0 + 111):
            if (x - x0) % 12 == 0 or (y - y0) % 12 == 0:
                pix[y * w + x] = 95
            elif 4 <= (x - x0) % 12 <= 7 and 4 <= (y - y0) % 12 <= 7:
                pix[y * w + x] = 96
    # a 64x22 red-orange state bar (button-sized)
    rect(pix, w, 396, 104, 64, 22, 97)
    rect(pix, w, 400, 108, 56, 14, 98)
    # small teal status squares
    for sx, sy in ((227, 1), (291, 2), (312, 2), (227, 20)):
        rect(pix, w, sx, sy, 18, 18, 99)
        rect(pix, w, sx + 5, sy + 5, 8, 8, 96)
    cols = {90: (150, 30, 190), 91: (40, 180, 60), 92: (230, 120, 20), 94: (64, 84, 120), 95: (22, 24, 34),
            96: (230, 200, 60), 97: (210, 70, 30), 98: (240, 110, 40), 99: (40, 170, 170)}
    return pcx(w, h, pix, pal_rgb(cols))


def faction_pcx_realshape() -> bytes:
    # v0.23.9: a faction atlas laid out like a player's real one (invented
    # content): base pictures on top; in the bottom band a tall narrow logo
    # cell at the far left, then two FRAMED windows, a small one (x 87-184, y 456-572,
    # 98 x 117) and a big one (x 303-435, y 456-614, 133 x 159), each with a 1 px
    # frame (teal; the top row part of another teal), the big one with a dark line
    # inside its sides. The side lines of the small window run on into a caption box
    # under it (to y 602); between the windows there are caption strips and a solid
    # junk strip (x 295-300). Then a small mark (49 x 77) and a wide base view.
    w, h = 768, 640
    pix = fill(w, h, 255)
    for k in range(4):
        rect(pix, w, 20 + k * 120, 24, 99, 75, 60)
    rect(pix, w, 12, 456, 64, 159, 61)                 # logo / banner
    FR, FR2, DARK = 254, 240, 241
    def window(x0, y0, ww, hh, base, inner, side_r):
        for y in range(y0, y0 + hh):
            for x in range(x0, x0 + ww):
                pix[y * w + x] = base + (x + y) % 20
        for x in range(x0, x0 + ww):                   # top row mixed, bottom row solid
            pix[y0 * w + x] = FR if x % 4 == 0 else FR2
            pix[(y0 + hh - 1) * w + x] = FR2
        for y in range(y0, y0 + hh):
            pix[y * w + x0] = FR
            pix[y * w + x0 + ww - 1] = side_r
        if inner:
            for y in range(y0 + 1, y0 + hh - 1):
                pix[y * w + x0 + 1] = DARK
                pix[y * w + x0 + ww - 2] = DARK
    window(87, 456, 98, 117, 100, False, FR)           # small leader
    for y in range(573, 603):                          # caption box: the side lines run on
        pix[y * w + 87] = FR; pix[y * w + 184] = FR
        for x in range(88, 184):
            pix[y * w + x] = 62 if (x + y) % 5 == 0 else 255
    rect(pix, w, 190, 575, 100, 12, 62)                # caption strip between the windows
    rect(pix, w, 295, 456, 6, 159, 62)                 # solid junk strip left of the big window (x 295-300)
    window(303, 456, 133, 159, 130, True, FR2)         # big leader (right line another teal)
    # v0.23.8: the mark is 49 x 77 at x 444 (0.64 of its height wide), the shape that
    # v0.23.7 took for the big leader picture; invented content, real-shaped geometry
    rect(pix, w, 444, 456, 49, 77, 63)                 # small mark
    rect(pix, w, 501, 456, 235, 154, 64)               # base view
    cols = {60: (140, 90, 50), 61: (200, 200, 40), 62: (80, 80, 90), 63: (90, 140, 200), 64: (120, 110, 70),
            254: (24, 184, 228), 240: (77, 156, 176), 241: (30, 53, 30)}
    for k in range(20):
        cols[100 + k] = (180 + k, 140 + k, 120 + k)
        cols[130 + k] = (90 + k * 3, 70 + k, 60 + k)
    return pcx(w, h, pix, pal_rgb(cols))


def tall_map_mp(W: int = 64, H: int = 96) -> bytes:
    # v0.23.1: an invented map file taller than a desktop window (planet map
    # file layout, docs/MP-FORMAT.md) with land up to the first and last
    # rows, so a landing can sit on an edge row as on a real 128-row map.
    N = W * H // 2
    ABS_W, ABS_H = 7, 4
    ABS = ABS_W * ABS_H // 2
    out = bytearray(b"TERRANMAP\0\x1a")
    out += struct.pack("<10i", 5, W, H, 4242, 0, 0, N, 22, 0, 6)
    for _ in range(64):
        out += struct.pack("<ii", -1, -1) + bytes(32)
    out += struct.pack("<3i", ABS_W, ABS_H, ABS) + bytes(116)
    for i in range(N):
        y = i // (W // 2); x = 2 * (i % (W // 2)) + (y & 1)
        land = (x % 16) < 9
        alt = 4 if land else 1
        rain = (x + y) % 3
        clim = alt * 32 + rain * 8 + 1
        out += bytes([clim, alt * 20 + (x + y) % 20, 0x0F, 1, 0, 0, 0, 0xFF])
        out += struct.pack("<II", 0, 0) + bytes(28)
    out += bytes(ABS)
    return bytes(out)


def still_pcx(w: int, h: int, popup: bool) -> bytes:
    # v0.23.2: a unit still. popup: a picture filling the whole frame (an
    # illustration); else a small capsule on a purple key background (a sprite).
    pix = [PURPLE] * (w * h)
    for y in range(h):
        for x in range(w):
            if popup:
                pix[y * w + x] = 20 + (x // 8 + y // 8) % 3
            else:
                cx, cy = x - w / 2, y - h * 0.6
                if cx * cx / ((w * 0.3) ** 2) + cy * cy / ((h * 0.22) ** 2) < 1: pix[y * w + x] = 20
                if h * 0.45 <= y <= h * 0.55 and w * 0.3 <= x <= w * 0.7: pix[y * w + x] = 50
    pal = pal_rgb({PURPLE: (120, 48, 160), 20: (200, 200, 160), 21: (180, 180, 140), 22: (160, 160, 120), 50: (60, 50, 40)})
    return pcx(w, h, pix, pal)


def cvr_like() -> bytes:
    # Invented chunked file (tag, size, data) standing in for a voxel model.
    import struct
    return b"PAL " + struct.pack("<I", 4) + b"\x01\x02\x03\x04" + b"GEOM" + struct.pack("<I", 2) + b"\x05\x06"


def cvr_model(db: str, obj: str, rx: int, rz: int, ry: int, dome: bool) -> bytes:
    # v0.23.3: a minimal valid voxel model in the chunk layout of the public
    # format notes, with invented content: a palette of three colour ramps (24
    # shade rows, row 23 brightest), one object whose voxels are an ellipsoid
    # body (and an optional dome), one jump header per row, every voxel
    # stepping +x. All numbers here are made up for the tests.
    import struct
    def ch(tag: int, data: bytes) -> bytes:
        return struct.pack("<II", tag, len(data) + 8) + data
    ramps = {16: (150, 150, 140), 32: (60, 90, 170), 48: (90, 200, 220)}
    rgb = bytearray(768)
    for base, (r, g, b) in ramps.items():
        for k in range(16):
            f = 0.25 + 0.75 * k / 15
            rgb[(base + k) * 3:(base + k) * 3 + 3] = bytes((int(r * f), int(g * f), int(b * f)))
    shade = bytearray(24 * 256)
    for lv in range(24):
        for c in range(256):
            shade[lv * 256 + c] = (c & 0xF0) + (lv * 15) // 23
    pal = ch(0x03000000, ch(0x01010000, b"testcols") + ch(0x01020000, bytes((16, 63)) + bytes(rgb) + bytes(shade)))
    rows = []
    for y in range(0, ry + (ry // 2 if dome else 0) + 1):
        for z in range(-rz, rz + 1):
            xs = []
            for x in range(-rx, rx + 1):
                body = (x * x) / (rx * rx) + (z * z) / (rz * rz) + (y * y) / (ry * ry) <= 1 and y <= ry * 0.8
                top = dome and (x * x + z * z) / (rz * rz * 0.5) + ((y - ry * 0.7) ** 2) / ((ry * 0.6) ** 2) <= 1 and y > ry * 0.5
                if body or top:
                    xs.append((x, 48 if top and not body else (32 if abs(y - ry * 0.4) < 1 else 16)))
            if xs:
                rows.append((y, z, xs))
    stream = bytearray()
    count = 0
    for (y, z, xs) in rows:
        x0 = xs[0][0]
        # a run must be contiguous along +x: split at gaps
        runs, cur = [], [xs[0]]
        for a, b in zip(xs, xs[1:]):
            if b[0] == a[0] + 1:
                cur.append(b)
            else:
                runs.append(cur)
                cur = [b]
        runs.append(cur)
        for r in runs:
            stream += struct.pack("<hhh", z, r[0][0], y) + bytes(18) + struct.pack("<II", len(r), 0)
            for (_, col) in r:
                stream += bytes((0x0F << 3, 0, col))   # step +x, normal straight up
            count += len(r)
    head = struct.pack("<IIfII", 2, 42 + len(stream), 1.0, 42 + len(stream), 42 + len(stream) - 1)
    head += struct.pack("<hhh", 2 * rz + 1, 2 * rx + 1, ry * 2) + struct.pack("<hhh", -rz, -rx, 0) + struct.pack("<hhh", 0, 0, 0) + struct.pack("<I", count)
    vox = ch(0x04040201, head + bytes(stream))
    o = ch(0x04040000, ch(0x04040100, obj.encode()) + ch(0x04040200, vox) + ch(0x04040300, ch(0x04040301, b"\x01")))
    scene = ch(0x04000000, ch(0x04010000, db.encode()) + ch(0x04020000, struct.pack("<I", 1)) + ch(0x04030000, struct.pack("<I", 1)) + o)
    return ch(0x00525643, ch(0x01000000, struct.pack("<f", 10.1)) + ch(0x02000000, db.encode()) + pal + scene)


def cvr_multi(db: str, parts: list) -> bytes:
    # v0.23.4: an invented multi-part voxel model in the same public chunk
    # layout: each part has its own voxels around its own origin and a frame-0
    # location (z, x, y) and identity matrix that stack the parts; drawn as
    # stored they pile on top of each other. Parts: (name, cells, loc_zxy).
    import struct
    def ch(tag: int, data: bytes) -> bytes:
        return struct.pack("<II", tag, len(data) + 8) + data
    whole = cvr_model(db, "X", 2, 2, 2, False)
    pal_at = whole.index(struct.pack("<I", 0x03000000))
    pal = whole[pal_at:pal_at + struct.unpack("<I", whole[pal_at + 4:pal_at + 8])[0]]
    objs = b""
    for part in parts:
        # v0.23.6: a part may carry stops=True: flags 10 (jump headers plus the
        # bit the notes leave open) and, as real files have it, every jump group
        # closed by a stop code that its own count includes but the header's
        # total leaves out (the v0.23.5 reader rejects the last group).
        # loc may be a list of per-frame locations (z, x, y): all frames are
        # stored, each with an identity matrix.
        (name, cells, loc), stops = part[:3], (len(part) > 3 and part[3])
        locs = loc if isinstance(loc, list) else [loc]
        cells = sorted(set(cells), key=lambda c: (c[1], c[2], c[0]))
        stream, count, rows = bytearray(), 0, {}
        for (x, y, z, col) in cells:
            rows.setdefault((y, z), []).append((x, col))
        for (y, z), xs in sorted(rows.items()):
            xs.sort()
            runs, cur = [], [xs[0]]
            for a, b in zip(xs, xs[1:]):
                if b[0] == a[0] + 1:
                    cur.append(b)
                else:
                    runs.append(cur)
                    cur = [b]
            runs.append(cur)
            for r in runs:
                body = bytearray()
                for (_, col) in r:
                    body += bytes((0x0F << 3, 0, col))
                if stops:
                    body += bytes((0x1A << 3, 0, 0))
                n = len(body) // 3
                stream += struct.pack("<hhh", z, r[0][0], y) + bytes(18) + struct.pack("<II", n, 0) + bytes(body)
                count += len(r)
        head = struct.pack("<IIfII", 10 if stops else 2, 42 + len(stream), 1.0, 42 + len(stream), 42 + len(stream) - 1)
        head += struct.pack("<hhh", 8, 8, 12) + struct.pack("<hhh", 0, 0, 0) + struct.pack("<hhh", 0, 0, 0) + struct.pack("<I", count)
        anim = ch(0x04040301, b"\x01") + ch(0x04040302, b"".join(struct.pack("<fff", *q) for q in locs)) + ch(0x04040303, struct.pack("<9f", 1, 0, 0, 0, 1, 0, 0, 0, 1) * len(locs))
        objs += ch(0x04040000, ch(0x04040100, name.encode()) + ch(0x04040200, ch(0x04040201, head + bytes(stream))) + ch(0x04040300, anim))
    scene = ch(0x04000000, ch(0x04010000, db.encode()) + ch(0x04020000, struct.pack("<I", len(parts))) + ch(0x04030000, struct.pack("<I", 1)) + objs)
    return ch(0x00525643, ch(0x01000000, struct.pack("<f", 10.1)) + ch(0x02000000, db.encode()) + pal + scene)


def test_figure() -> bytes:
    # three made-up parts: legs, body, head; each part's own y starts at 0
    legs = [(x, y, z, 16) for x in range(-3, 4) for z in range(-2, 3) for y in range(0, 10) if abs(x) >= 1]
    body = [(x, y, z, 32) for x in range(-4, 5) for z in range(-2, 3) for y in range(0, 10)]
    head = [(x, y, z, 48) for x in range(-3, 4) for z in range(-3, 4) for y in range(0, 7) if x * x + z * z + (y - 3) ** 2 <= 10]
    # v0.23.6: two frames; in frame 0 the legs swing 6 cells clear of the body
    # (mid-stride gap), in frame 1 they join it, so frame 1 must be chosen
    return cvr_multi("INFANTRY.MAX", [("LEGS", legs, [(0.0, 0.0, -6.0), (0.0, 0.0, 0.0)]), ("BODY", body, [(0.0, 0.0, 10.0)] * 2, True), ("HEAD", head, [(0.0, 0.0, 20.0)] * 2, True)])


def test_probe() -> bytes:
    # a probe-like decoy: a flat device whose part names mention infantry
    dev = [(x, y, z, 32) for x in range(-8, 9) for z in range(-8, 9) for y in range(0, 3)]
    return cvr_multi("PROBE.MAX", [("TAP", dev, (0.0, 0.0, 0.0)), ("infantry03", dev[:40], (0.0, 0.0, 3.0))])


def add_realshape(z: zipfile.ZipFile, top: str = "Game Data Folder/") -> None:
    # v0.23.2: units.pcx whose first cell is a structure (no fitting unit), a popup
    # unit picture, a sprite named for the pod and a voxel-model stand-in.
    z.writestr(top + "Units.pcx", units_pcx(True))
    z.writestr(top + "unit_sm.pcx", still_pcx(120, 90, True))
    z.writestr(top + "vi.cvr", test_figure())     # v0.23.4: the confirmed scout file name, three parts
    z.writestr(top + "vpt.cvr", test_probe())     # decoy: part named infantry, must not be used
    z.writestr(top + "models/infantry.cvr", cvr_like())   # broken on purpose: the scout stays ours
    z.writestr(top + "colcaps.cvr", cvr_model("COLONY_CAPSULE.MAX", "CAPSULE", 20, 10, 8, True))
    z.writestr(top + "acolpod.cvr", cvr_model("MB_ALIEN_TEST.MAX", "ALIENTEST", 12, 8, 6, False))
    # v0.23.7: invented stand-ins for the pod candidate pair (tracks, hull on top);
    # the page composes them for F9 only, the map keeps our own pod
    z.writestr(top + "vgmt.cvr", cvr_model("INFANTRY.MAX", "TRACKS", 10, 6, 2, False))
    z.writestr(top + "vwntt.cvr", cvr_model("NONCOMB.MAX", "HULL", 9, 5, 6, True))
    z.writestr(top + "interface.pcx", interface_pcx_realshape())
    z.writestr(top + "firstone.pcx", faction_pcx_realshape())
    z.writestr(top + "maps/xplanetx.mp", tall_map_mp())


def console_pcx_colorblind(w: int = 1024, h: int = 257) -> bytes:
    # Unmistakable yellow bar so a wrong pack pick shows up in shots and tests.
    pix = fill(w, h, 2)
    rect(pix, w, 0, 0, w, h, 2)
    rect(pix, w, 0, h // 3, w, h // 3, 4)
    pal = pal_rgb({2: (255, 230, 0), 4: (0, 255, 255)})
    return pcx(w, h, pix, pal)


def units_pcx_colorblind() -> bytes:
    cell, gap, cols, rows = 48, 1, 8, 2
    w = cols * (cell + gap) + gap
    h = rows * (cell + gap) + gap
    pix = fill(w, h, 255)
    for r in range(rows):
        for c in range(cols):
            ox = gap + c * (cell + gap)
            oy = gap + r * (cell + gap)
            rect(pix, w, ox + 4, oy + 4, cell - 8, cell - 8, 2)
    pal = pal_rgb({2: (255, 0, 160)})
    return pcx(w, h, pix, pal)


def flags_pcx_colorblind() -> bytes:
    fw, fh, gap, n = 24, 32, 2, 14
    w = n * (fw + gap) + gap
    h = fh + 2 * gap
    pix = fill(w, h, 255)
    for i in range(n):
        x = gap + i * (fw + gap)
        rect(pix, w, x + 2, gap + 2, fw - 4, fh - 4, 2)
    pal = pal_rgb({2: (255, 255, 0)})
    return pcx(w, h, pix, pal)


def texture_pcx_colorblind() -> bytes:
    w, h = 1024, 768
    pix = [2 if (x % 57 and y % 57) else 255 for y in range(h) for x in range(w)]
    return pcx(w, h, pix, pal_rgb({2: (255, 0, 255)}))


def faction_pcx_graded() -> bytes:
    # v0.24.7: a faction atlas with its base pictures in a framed grid at the top left, like a player's file
    # (invented content): 4 columns x 6 rows of 100x75 cells between 1 px teal lines (index 253, also the top
    # left pixel). Column c holds a plain block (24 + 16c) x (18 + 12c), feet 9 px above the cell bottom, in its
    # own colour (indices 160-163 on land rows 0-2, 170-173 on sea rows 3-5). Portraits as in faction_pcx.
    w, h = 448, 660
    pix = fill(w, h, 255)
    LINE = 253
    for k in range(5):
        for y in range(0, 457):
            pix[y * w + k * 101] = LINE
    for r in range(7):
        for x in range(0, 405):
            pix[r * 76 * w + x] = LINE
    for r in range(6):
        for c in range(4):
            bw, bh = 24 + 16 * c, 18 + 12 * c
            x0, y0 = 1 + 101 * c, 1 + 76 * r
            rect(pix, w, x0 + 50 - bw // 2, y0 + 66 - bh, bw, bh, (160 if r < 3 else 170) + c)
    for y in range(470, 560):
        for x in range(w):
            if 80 <= x < 189 or 295 <= x < 431:
                pix[y * w + x] = ((x * 3 + y) % 140) + 1
    cols = {LINE: (60, 150, 170), 160: (230, 40, 40), 161: (40, 230, 40), 162: (40, 40, 230), 163: (230, 230, 140),
            170: (200, 90, 20), 171: (20, 200, 90), 172: (90, 20, 200), 173: (200, 200, 200)}
    return pcx(w, h, pix, pal_rgb(cols))


def faction_pcx_framed_label(variant: str = "label", k: int = 0, w: int = 800, h: int = 660) -> bytes:
    # v0.29.7: a faction file with its base pictures in a framed grid (invented content): 4 columns x 6 rows of 100x75
    # cells between 1 px teal lines (index 253, also the top left pixel); land rows 0-2, sea rows 3-5. Column c holds a
    # plain block (24 + 16c + 2k) x (18 + 12c + k) in its own colour (160-163 on land, 170-173 at sea), so faction k
    # differs from the others. variant "label" lays it out like a player's expansion file: right of the grid a wider
    # framed label box (x 405-529, 125 px) with stroke "text" in the frame colour, so the label cell looks empty, and a
    # portrait frame (x 530-695); "plain" is the grid alone, like the original seven; "nogrid" leaves out the lines
    # (the page must keep its own building cluster). Every variant has an emblem block (index 180, 67 x 68 at 703,2)
    # that a "first base-sized block" pick would take.
    pix = fill(w, h, 255)
    LINE = 253
    if variant != "nogrid":
        for x in range(5):
            for y in range(0, 457):
                pix[y * w + x * 101] = LINE
        for r in range(7):
            for x in range(0, 700 if variant == "label" and r in (0, 6) else 405):
                pix[r * 76 * w + x] = LINE
    if variant == "label":
        for x in (530, 695):
            for y in range(0, 200):
                pix[y * w + x] = LINE
        for x in range(530, 696):
            pix[199 * w + x] = LINE
        for r in range(6):
            for q in range(5):  # label strokes in the frame colour, beside each row
                rect(pix, w, 410 + 18 * q, 20 + 76 * r, 12, 3, LINE)
                rect(pix, w, 410 + 18 * q, 20 + 76 * r, 3, 14, LINE)
        rect(pix, w, 540, 10, 145, 180, 90)   # a portrait-like block in its frame
    for r in range(6):
        for c in range(4):
            bw, bh = 24 + 16 * c + 2 * k, 18 + 12 * c + k
            x0, y0 = 1 + 101 * c, 1 + 76 * r
            rect(pix, w, x0 + 50 - bw // 2, y0 + 66 - bh, bw, bh, (160 if r < 3 else 170) + c)
    rect(pix, w, 703, 2, 67, 68, 180)     # the emblem
    for y in range(470, 560):
        for x in range(min(w, 448)):
            if 80 <= x < 189 or 295 <= x < 431:
                pix[y * w + x] = ((x * 3 + y) % 140) + 1
    cols = {LINE: (60, 150, 170), 90: (120, 100, 80), 180: (250, 200, 0), 160: (230, 40, 40), 161: (40, 230, 40),
            162: (40, 40, 230), 163: (230, 230, 140), 170: (200, 90, 20), 171: (20, 200, 90), 172: (90, 20, 200),
            173: (200, 200, 200)}
    return pcx(w, h, pix, pal_rgb(cols))


def faction_set() -> dict[str, bytes]:
    # v0.29.7: fourteen invented faction files at 1024 x 768 (all six rows inside the searched band): seven plain
    # grids like the original factions' files, seven with the label box like the expansion factions' files
    out = {}
    for k in range(7):
        out["plain%d" % k] = faction_pcx_framed_label("plain", k, 1024, 768)
        out["label%d" % k] = faction_pcx_framed_label("label", k, 1024, 768)
    out["nogrid"] = faction_pcx_framed_label("nogrid", 0, 1024, 768)
    return out


def faction_pcx() -> bytes:
    # 448x660 like the existing portrait fixture, plus a 99x75 base square
    # in the upper band (portraits stay in the lower band).
    w, h = 448, 660
    pix = fill(w, h, 255)
    rect(pix, w, 20, 24, 99, 75, 60)  # base picture
    # portrait cells (same region as the previous synthetic atlas)
    for y in range(470, 560):
        for x in range(w):
            if 80 <= x < 189 or 295 <= x < 431:
                pix[y * w + x] = ((x * 3 + y) % 200) + 1
    pal = pal_rgb({60: (140, 90, 50)})
    return pcx(w, h, pix, pal)


def wav_tone(freq: int, n: int = 16000, vol: int = 6000) -> bytes:
    pcm = b"".join(
        struct.pack("<h", int(vol * math.sin(2 * math.pi * freq * k / 8000)))
        for k in range(n)
    )
    return (
        b"RIFF"
        + struct.pack("<I", 36 + len(pcm))
        + b"WAVEfmt "
        + struct.pack("<IHHIIHH", 16, 1, 1, 8000, 16000, 2, 16)
        + b"data"
        + struct.pack("<I", len(pcm))
        + pcm
    )


def amb_script() -> bytes:
    # Not a WAV: a short invented sequencer header so the host logs it.
    # "AMB1" + version + a couple of invented command words. Invented bytes only.
    return b"AMB1" + struct.pack("<HH", 1, 8) + b"loop=air loop2\nsound=wind pad a\nsound=low drone\nend\n"


def add_to_zip(z: zipfile.ZipFile, top: str = "Game Data Folder/") -> None:
    # Write the misleading copies FIRST so a first-match lookup would pick
    # them. Tests assert that the host still uses the root files.
    z.writestr(top + "Alternative Art/interface.pcx", interface_pcx("alt"))
    z.writestr(top + "Color Blind Palette/units.pcx", units_pcx_colorblind())
    z.writestr(top + "Color Blind Palette/flags.pcx", flags_pcx_colorblind())
    z.writestr(top + "Color Blind Palette/texture.pcx", texture_pcx_colorblind())
    z.writestr(top + "Color Blind Palette/console.pcx", console_pcx_colorblind(800, 257))
    z.writestr(top + "Color Blind Palette/console2.pcx", console_pcx_colorblind(1024, 257))
    z.writestr(top + "Color Blind Palette/interface.pcx", interface_pcx("alt"))
    z.writestr(top + "Color Blind Palette/firstone.pcx", faction_pcx())
    z.writestr(top + "texture.pcx", texture_pcx())
    z.writestr(top + "Units.pcx", units_pcx())
    z.writestr(top + "flags.pcx", flags_pcx())
    z.writestr(top + "console.pcx", console_pcx(800, 257))
    z.writestr(top + "console2.pcx", console_pcx(1024, 257))
    z.writestr(top + "interface.pcx", interface_pcx("root"))
    z.writestr(top + "firstone.pcx", faction_pcx())
    # mset1 is wav-like (decode and loop). gset1 / aset1 are script headers.
    z.writestr(top + "fx/mset1.amb", wav_tone(110, 24000, 4000))
    z.writestr(top + "fx/gset1.amb", amb_script())
    z.writestr(top + "fx/aset1.amb", amb_script())
    z.writestr(top + "fx/air loop2.wav", wav_tone(90, 24000, 3000))
    z.writestr(top + "fx/wind pad a.wav", wav_tone(140, 20000, 2500))
    z.writestr(top + "fx/low drone.wav", wav_tone(70, 22000, 2500))
    z.writestr(top + "bases.pcx", bases_pcx())
    # an end-of-turn voice found by its name (an invented two-tone chime)
    z.writestr(top + "fx/computer turn complete.wav", wav_tone(330, 9000, 5000) + b"")


def write_dir(dest: Path) -> None:
    dest.mkdir(parents=True, exist_ok=True)
    (dest / "texture.pcx").write_bytes(texture_pcx())
    (dest / "Units.pcx").write_bytes(units_pcx())
    (dest / "flags.pcx").write_bytes(flags_pcx())
    (dest / "console.pcx").write_bytes(console_pcx(800, 257))
    (dest / "console2.pcx").write_bytes(console_pcx(1024, 257))
    (dest / "interface.pcx").write_bytes(interface_pcx())
    (dest / "firstone.pcx").write_bytes(faction_pcx())
    (dest / "mset1.amb").write_bytes(wav_tone(110, 24000, 4000))
    (dest / "gset1.amb").write_bytes(amb_script())
    (dest / "air_loop2.wav").write_bytes(wav_tone(90, 24000, 3000))


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        write_dir(Path(sys.argv[1]))
