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
    # Invented metal bar: left cap, tiled-looking mid, right cap. Not SMAC art.
    pix = fill(w, h, 16)
    # top unused band (dark)
    rect(pix, w, 0, 0, w, 40, 10)
    # main bar
    rect(pix, w, 0, 40, w, h - 40, 24)
    left, right = 160, 200
    rect(pix, w, 0, 40, left, h - 40, 32)  # left cap
    rect(pix, w, w - right, 40, right, h - 40, 40)  # right cap
    # rivets along the mid
    for x in range(left + 8, w - right - 8, 16):
        rect(pix, w, x, 48, 3, 3, 48)
        rect(pix, w, x, h - 12, 3, 3, 48)
    # MENU and COMMLINK plates
    rect(pix, w, 12, 48, 80, 22, 56)
    rect(pix, w, w - 108, 48, 96, 22, 56)
    pal = pal_rgb({
        10: (12, 16, 14),
        16: (28, 36, 30),
        24: (48, 58, 46),
        32: (62, 78, 52),
        40: (70, 62, 40),
        48: (110, 120, 90),
        56: (90, 70, 30),
    })
    return pcx(w, h, pix, pal)


def interface_pcx() -> bytes:
    w, h = 750, 900
    pix = fill(w, h, 255)
    # a few invented widgets so the file is a real 750x900 atlas
    rect(pix, w, 10, 10, 80, 22, 40)
    rect(pix, w, 10, 40, 96, 22, 40)
    rect(pix, w, 10, 80, 120, 80, 24)
    pal = pal_rgb({24: (40, 50, 40), 40: (90, 70, 30)})
    return pcx(w, h, pix, pal)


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
    z.writestr(top + "texture.pcx", texture_pcx())
    z.writestr(top + "Units.pcx", units_pcx())
    z.writestr(top + "flags.pcx", flags_pcx())
    z.writestr(top + "console.pcx", console_pcx(800, 257))
    z.writestr(top + "console2.pcx", console_pcx(1024, 257))
    z.writestr(top + "interface.pcx", interface_pcx())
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
