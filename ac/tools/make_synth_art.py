#!/usr/bin/env python3
"""Invented PCX, WAV and AMB fixtures for Colony4X zip-mode tests.

No SMAC / Alien Crossfire art or audio is used or copied. The files only
imitate names, sizes and layout conventions so the page can be tested
without Robert's zip.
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
    # 1024x768, 56px cells on a 57 pitch, invented stripes (matches the
    # existing test decoder size).
    w, h = 1024, 768
    pix = []
    for y in range(h):
        for x in range(w):
            if x % 57 == 0 or y % 57 == 0:
                pix.append(255)
            else:
                pix.append(((x // 57) * 7 + (y // 57) * 3) % 250)
    return pcx(w, h, pix)


def units_pcx() -> bytes:
    # 8 x 2 cells of 48x48 with a 1px magenta gutter. Cell 0 = pod, 1 = scout.
    cell, gap, cols, rows = 48, 1, 8, 2
    w = cols * (cell + gap) + gap
    h = rows * (cell + gap) + gap
    pix = fill(w, h, 255)
    # pod: ochre capsule
    ox, oy = gap, gap
    for y in range(cell):
        for x in range(cell):
            cx, cy = x - 24, y - 24
            if cx * cx / 140 + cy * cy / 280 < 1:
                pix[(oy + y) * w + (ox + x)] = 40
            if cx * cx / 40 + (cy + 6) * (cy + 6) / 70 < 1:
                pix[(oy + y) * w + (ox + x)] = 80
    # scout: standing figure
    ox = gap + (cell + gap)
    oy = gap
    rect(pix, w, ox + 20, oy + 8, 8, 8, 90)  # head
    rect(pix, w, ox + 16, oy + 16, 16, 18, 70)  # torso
    rect(pix, w, ox + 16, oy + 34, 6, 12, 50)  # legs
    rect(pix, w, ox + 26, oy + 34, 6, 12, 50)
    rect(pix, w, ox + 32, oy + 18, 10, 3, 20)  # rifle
    pal = pal_rgb({
        20: (200, 200, 160),
        40: (180, 120, 40),
        50: (60, 50, 40),
        70: (210, 200, 170),
        80: (240, 230, 200),
        90: (230, 200, 160),
    })
    return pcx(w, h, pix, pal)


def flags_pcx() -> bytes:
    # 14 flags, 24x32, 2px magenta gutter, one row.
    fw, fh, gap, n = 24, 32, 2, 14
    w = n * (fw + gap) + gap
    h = fh + 2 * gap
    pix = fill(w, h, 255)
    # invented colours, not SMAC palettes
    cols = [12, 28, 44, 60, 76, 92, 108, 124, 140, 156, 172, 188, 204, 220]
    for i, c in enumerate(cols):
        x = gap + i * (fw + gap)
        y = gap
        rect(pix, w, x + 2, y + 2, 3, fh - 4, 8)  # pole
        rect(pix, w, x + 5, y + 3, fw - 8, 14, c)  # banner
    pal = pal_rgb({
        8: (80, 80, 80),
        12: (200, 50, 40), 28: (40, 80, 200), 44: (40, 160, 70), 60: (200, 180, 40),
        76: (160, 40, 160), 92: (40, 160, 180), 108: (200, 100, 40), 124: (180, 180, 200),
        140: (90, 40, 40), 156: (40, 40, 90), 172: (40, 90, 40), 188: (90, 90, 40),
        204: (90, 40, 90), 220: (40, 90, 90),
    })
    return pcx(w, h, pix, pal)


def console_pcx(w: int = 1024, h: int = 257) -> bytes:
    # Invented metal HUD, native 1024x257 (or 800x257) layout. Transparent
    # upper corners so the map shows through, like the original silhouette.
    # Not SMAC art; colours and rivets are made up.
    pix = fill(w, h, 255)
    sx = w / 1024.0
    def X(x): return int(round(x * sx))
    def box(x, y, rw, rh, c):
        rect(pix, w, X(x), y, max(1, X(x + rw) - X(x)), rh, c, h)
    # main body from y=60, with a raised centre beam
    box(0, 60, 1024, h - 60, 24)
    box(250, 50, 530, 16, 24)
    # panel frames (olive)
    box(8, 62, 128, 188, 28)
    box(12, 66, 120, 180, 18)
    box(140, 62, 118, 118, 28)
    box(144, 66, 110, 110, 18)
    box(262, 62, 500, 118, 28)
    box(266, 66, 492, 110, 18)
    box(140, 188, 622, 62, 28)
    box(144, 192, 614, 54, 18)
    box(780, 62, 236, 118, 32)
    box(784, 66, 228, 110, 18)
    box(780, 188, 236, 62, 32)
    box(784, 192, 228, 54, 18)
    # MENU / COMMLINK plates
    box(10, 8, 118, 28, 56)
    box(14, 12, 110, 20, 58)
    box(886, 8, 128, 28, 56)
    box(890, 12, 120, 20, 58)
    pal = pal_rgb({
        16: (20, 24, 18),
        18: (16, 22, 18),
        24: (48, 62, 50),
        28: (70, 88, 62),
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
    rect(pix, w, 10, 10, 80, 22, 40)
    rect(pix, w, 10, 40, 96, 22, 40)
    rect(pix, w, 10, 80, 120, 80, 24)
    pal = pal_rgb({24: (40, 50, 40), 40: (90, 70, 30)})
    return pcx(w, h, pix, pal)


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
    # "AMB1" + version + a couple of invented command words. No SMAC bytes.
    return b"AMB1" + struct.pack("<HH", 1, 8) + b"loop=air loop2\nend\n"


def add_to_zip(z: zipfile.ZipFile, top: str = "Sid Meier's Alpha Centauri/") -> None:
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
