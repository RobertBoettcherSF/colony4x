# SMAC map files (`.MP`) as read by `AC.Map.File`

Worked out for item 3b from Robert's own map files (never committed), with
public notes on the SMAC tile layout (OpenSMACX, Thinker) as references for
the meaning of the bits. No code was copied. All integers are
little-endian; "i32" is a signed 32-bit integer.

## Layout

| Offset | Size | Contents |
|---|---|---|
| 0 | 11 | `TERRANMAP`, a zero byte, byte 26 |
| 11 | i32 | format version (5 in the files we have) |
| 15 | i32 | width in half-columns (X wraps) |
| 19 | i32 | rows (Y) |
| 23 | i32 | random seed of the map |
| 27 | i32 | sea level |
| 31 | i32 | sea level changes |
| 35 | i32 | tiles = width x rows / 2 |
| 39 | i32 | square root of the tile count |
| 43 | i32 | flat-map flag |
| 47 | i32 | count of named places (0..64) |
| 51 | 64 x 40 | named places: i32 x, i32 y, 32-byte name (zero-padded); x = -1 is an empty slot |
| 2611 | i32 x 3 | abstract map: width, rows, size in bytes |
| 2623 | 116 | not used by us |
| 2739 | tiles x 44 | the tiles, row by row, width / 2 per row (tile (x, y) exists where x + y is even) |
| after | abstract size | the abstract map (not used by us) |

The standard planet file is 80 x 80 (3200 tiles), the huge one 128 x 128
(8192 tiles); Alien Crossfire ships its own copies with an `x` in front of
the name. Our reader refuses a file whose sizes do not add up (result 3)
and warns about bytes after the end.

## One tile (44 bytes)

| Byte | Contents |
|---|---|
| 0 | climate: altitude level in bits 5..7 (0 trench, 1 ocean, 2 shelf, 3 sea level, 4 1000 m, 5 2000 m, 6 3000 m), rainfall in bits 3..4 (0 arid, 8 moist, 16 rainy), temperature in bits 0..2 |
| 1 | contour: height detail, 20 steps per altitude level; we read metres as (contour - 60) x 50, kept inside the level |
| 2 | site / owner nibbles (not used) |
| 3 | region: number of the land mass (1..62) or water body (65..126) |
| 4 | visibility per faction (not used) |
| 5 | rockiness in bits 6..7 (0 flat, 64 rolling, 128 rocky); faction locks below |
| 6 | flags (not used) |
| 7 | territory owner, -1 for none (not used) |
| 8..11 | item bits, see below |
| 12..15 | landmark bits in the low 16 bits (kind K = bit K), landmark art in the high bits |
| 16..43 | what each faction has seen (not used) |

Item bits we read: road 0x4, mag tube 0x8, mine 0x10, fungus 0x20, solar
0x40, river 0x80, river source 0x100, lake 0x200, bonus square 0x400,
bunker 0x800, monolith 0x2000, farm 0x8000, energy type 0x10000, mineral
type 0x20000, airbase 0x40000, soil enricher 0x80000, forest 0x200000,
condenser 0x400000, echelon mirror 0x800000, thermal borehole 0x1000000,
supply pod 0x10000000, "type from the bits" 0x20000000, sensor 0x80000000.
A bonus square is energy if the energy bit is set, else minerals if the
mineral bit is set, else nutrients. Improvements go to `Tile.Improvements`
as #TERRAIN row bits.

Landmark kinds (bit order): crater, volcano, jungle, uranium,
sargasso, ruins, dunes, fresh water, mesa, canyon, geothermal, ridge,
borehole cluster, nexus, wreckage, fossil ridge. A named place whose tile
carries a landmark bit takes the lowest such kind; otherwise it is a sea or
a land name by the tile's terrain.

## What the reader does with bad data

Never a crash; each case is a warning with its byte offset or tile index:
altitude 7 (read as 3000 m), both rain bits (moist), both rock bits
(rocky), a named place off the map (dropped), a name with a control byte
(cut there), more than 64 places (cut), bytes after the map (ignored).
`tests/fixtures/sample-map.mp` (made up by `ac/tools/make_mp_fixture.py`)
triggers each of them.

Not read yet: the seed-scattered bonus squares and pods the game adds to
maps with a non-zero seed, and the abstract map.
