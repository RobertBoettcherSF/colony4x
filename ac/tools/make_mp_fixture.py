#!/usr/bin/env python3
"""Writes tests/fixtures/sample-map.mp: a MADE-UP 32 x 16 map in the planet map
file layout (docs/MP-FORMAT.md), for the reader tests. Invented
terrain and invented place names; no data from any game. It also carries a few
deliberately bad values, one per reader warning."""
import struct, sys

W, H = 32, 16
N = W * H // 2
ABS_W, ABS_H = 7, 4
ABS = ABS_W * ABS_H // 2

def tile(x, y):
    # Invented relief: a ridge of land across the middle, sea elsewhere.
    d = abs(y - 8) * 3 + abs((x * 7) % 11 - 5)
    alt = max(0, min(6, 6 - d // 3))
    cont = alt * 20 + (x * 3 + y) % 20
    rain = (x + y) % 3
    rock = (x * y) % 3 if alt >= 3 else 0
    items = 0
    if alt >= 3 and (x + 2 * y) % 9 == 0: items |= 0x80          # river
    if (x * 5 + y) % 13 == 0: items |= 0x20                      # fungus
    if (x, y) == (10, 8): items |= 0x2000                        # monolith
    if (x, y) == (14, 8): items |= 0x400 | 0x20000               # mineral bonus
    if (x, y) == (18, 8): items |= 0x400 | 0x10000               # energy bonus
    if (x, y) == (20, 8): items |= 0x400                         # nutrient bonus
    if (x, y) == (22, 8): items |= 0x10000000                    # pod
    if (x, y) == (24, 8): items |= 0x200000 | 0x8000 | 0x4       # forest, farm, road
    marks = 0
    if 6 <= x <= 8 and 7 <= y <= 9: marks |= 0x1                 # crater
    if (x, y) in ((16, 6), (17, 7)): marks |= 0x2 | 0x800        # volcano + ridge
    if alt < 3 and x < 4: marks |= 0x80                          # fresh water
    return alt, rain, rock, cont, items, marks

out = bytearray(b"TERRANMAP\0\x1a")
out += struct.pack("<10i", 5, W, H, 4242, 0, 0, N, 22, 0, 6)
names = [(7, 9, b"Bowl of Echoes"), (16, 6, b"Ember Peak"), (1, 3, b"Glass Lagoon"),
         (25, 1, b"Copper Shoal"), (99, 4, b"Lost Beacon"), (12, 14, b"Bad\x07Name")]
for k in range(64):
    if k < len(names):
        x, y, nm = names[k]
        out += struct.pack("<ii", x, y) + nm.ljust(32, b"\0")
    else:
        out += struct.pack("<ii", -1, -1) + bytes(32)
out += struct.pack("<3i", ABS_W, ABS_H, ABS) + bytes(116)
assert len(out) == 2739
for i in range(N):
    y = i // (W // 2); x = 2 * (i % (W // 2)) + (y & 1)
    alt, rain, rock, cont, items, marks = tile(x, y)
    if i == 40: alt = 7                 # bad altitude
    if i == 41: rain = 3                # both rain bits
    if i == 42: rock = 3                # both rock bits
    clim = alt * 32 + rain * 8 + 1
    out += bytes([clim, cont, 0x0F, 1, 0, rock * 64, 0, 0xFF])
    out += struct.pack("<II", items, marks) + bytes(28)
out += bytes(ABS) + b"extra"            # trailing bytes
open(sys.argv[1] if len(sys.argv) > 1 else "tests/fixtures/sample-map.mp", "wb").write(out)
