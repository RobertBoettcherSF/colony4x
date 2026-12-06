#!/usr/bin/env python3
"""Generate Colony4X's own built-in game data (v0.22.0, clean room).

Everything here is designed for Colony4X: the names, the numbers and the
text. Nothing is read from any other game's files. Output:

  src/ac-rules-builtin.adb        the built-in rule tables (numbers only)
  src/ac-faction_file-builtin.adb the built-in numbers of the 14 factions
  web/template.html               the block between the "BEGIN OWN DATA" and
                                  "END OWN DATA" markers (names, factions)

Usage (from ac/):  python3 tools/gen_own_data.py
Run it again after editing the tables below; it is deterministic.
"""
import json
import re
import sys

# ---------------------------------------------------------------- names ----
TERRAIN = ["Tilled Plot", "Compost Bed", "Stone Cut", "Mirror Array", "Timber Belt", "Dirt Road",
           "Rail Spur", "Watchtower", "Landing Pad", "Beacon Mast", "Burn Back Growth", "Seed Growth"]
RESOURCES = ["Open sea", "Base site", "Rich site", "Woodland", "Recycler site", "Worked land",
             "Worked sea", "Elder stone"]
WORLD_SIZE = ["Tiny world", "Small world", "Medium world", "Large world", "Vast world"]
TECH_TIERS = [
    ["Basic Tools", "Seed Selection", "Signal Fires", "Simple Machines", "Shared Stories"],
    ["Metal Casting", "Crop Rotation", "Radio Waves", "Steam Power", "Written Law"],
    ["Steel Work", "Soil Chemistry", "Circuit Craft", "Electric Motors", "Courts and Councils"],
    ["Alloys", "Gene Mapping", "Data Networks", "Fusion Basics", "Civic Charters"],
    ["Ceramic Armour", "Cloning Vats", "Learning Machines", "Compact Reactors", "Planet Council"],
    ["Field Plating", "Tailored Organisms", "Distributed Minds", "Gravity Control", "Free Markets"],
    ["Smart Armour", "Synthetic Life", "Mind Mapping", "Antimatter Studies", "Cooperative Law"],
    ["Adaptive Armour", "Life Engineering", "Swarm Intelligence", "Zero-Point Power", "Unified Society"],
]
TECH = [n for tier in TECH_TIERS for n in tier]

# ------------------------------------------------------------ base names ----
# v0.28.9: sixteen names for each of the 14 factions (our own words, one list a faction in the order of FAC); the page
# names a side's n-th base after the n-th entry and appends a number once the list is used up (the 17th base is the
# first name and 2). In zip mode a faction file's own #BASES and #WATERBASES lines are used instead.
BASE_NAMES = [
    "Folio Hall, Vellum Reach, Codex Landing, Margin Rest, Index Point, Scroll Ford, Quire Hill, Ledger Mere, Annal Cross, Tome Hollow, Glossary Bay, Colophon Step, Binding Ridge, Marginalia, Stack Haven, Reading Light",
    "Anvil Rest, Slag Hill, Crucible Hold, Bellows Gate, Ingot Ford, Temper Works, Quench Pool, Forgeside, Cinder Row, Tong Hollow, Ore Landing, Mould Reach, Hammerfall, Girder Point, Rivet Cross, Smelter Rise",
    "Keel Harbour, Spindrift, Tideway, Anchor Reach, Bowline Cove, Wake Landing, Fathom Point, Gunwale Bay, Mooring, Windward Quay, Lee Shore, Halyard, Ballast Strand, Brine Haven, Chart House, Swell Point",
    "Seedfall, Greenmantle, Loam Hollow, Furrow Rise, Blossom Reach, Sapling Ford, Trellis Hill, Bramble Rest, Dewfield, Pollen Cross, Sprout Landing, Orchard Gate, Root Haven, Tendril Bay, Mulch Row, Fern Hold",
    "Kindling, Embers Rest, Hearthstone, Warmwall, Lamp Row, Cairn Fold, Shelter Ford, Flue Hill, Mantle Gate, Stove Hollow, Candle Reach, Ash Haven, Blanket Cross, Bellhouse, Ladle Point, Tinder Rise",
    "Ledger Quay, Tally Row, Margin Square, Escrow Gate, Barter Hollow, Toll Cross, Mint Landing, Abacus Hill, Voucher Rest, Parcel Point, Haggle Ford, Stamp House, Tariff Bay, Receipt Reach, Surety, Proxy Rise",
    "Accord Hall, Treaty Ford, Parley Hill, Concord Rest, Charter Gate, Gavel Row, Compact Reach, Witness Point, Seal Haven, Clause Cross, Mediate Bay, Amity, Quorum Hollow, Verdict Landing, Oath Rise, Bridgeline",
    "Scorch Hold, Ashfall, Brand Ridge, Embergate, Soot Row, Charwick, Blaze Ford, Pyre Hill, Clinker Reach, Smoulder, Torchlit, Burnside, Flint Cross, Kiln Landing, Ravage Point, Slagmoor",
    "Warp Hollow, Weft Row, Loomgate, Shuttle Ford, Thread Reach, Knot Hill, Selvage, Skein Landing, Relay Point, Tangle Cross, Spindle Rest, Patch Haven, Mesh Rise, Bobbin Bay, Stitchwick, Lattice",
    "Sheaf Row, Stubble Hill, Gleanfield, Barley Ford, Harvest Rest, Chaff Hollow, Binder Cross, Granary Gate, Rakewell, Reaper Landing, Threshing Point, Straw Reach, Haymarket, Mowlea, Furlong, Corner Field",
    "Updraft, Windcatch, Skyhook, Cloudstep, Altitude Point, Thermal Rise, Gale Landing, Aerie Hill, Vane Cross, Contrail Reach, Glidepath, Zephyr Gate, Lofthold, Tether Row, Rotor Ford, Canopy",
    "Deepwell, Shaft Hollow, Lode Rest, Seam Landing, Gallery Cross, Pit Prop, Drift Ford, Stope Hill, Adit Gate, Cavern Reach, Rockfall, Vein Haven, Strata Point, Undergate, Pick Row, Bedrock",
    "Fallow Rest, Lea Hollow, Restfield, Stillwater, Quiet Furrow, Meadow Ford, Mend Hill, Lull Landing, Idle Reach, Settle Cross, Slow Haven, Clover Row, Renewal Point, Calm Gate, Dormant Rise, Patience",
    "Murmur, Flock Landing, Roost Hill, Wingbeat, Swoop Ford, Feather Row, Nestgate, Plume Reach, Migrate Point, Chirrup, Together Cross, Perch Haven, Twilight Rise, Downy Hollow, Formation, Skein Rest",
]
BASE_NAMES = [[n.strip() for n in row.split(",")] for row in BASE_NAMES]

CHASSIS = ["Walker", "Wheeler", "Hoverskid", "Cutter", "Glider", "Lifter"]
REACTORS = ["Basic Cell", "Dense Cell", "Deep Cell"]
WEAPONS = ["Hand Rifle", "Pulse Rifle", "Arc Gun", "Rail Gun", "Missile Pod", "Beam Lance",
           "Plasma Lance", "Shock Mortar", "Settler Module", "Builder Module", "Troop Bay",
           "Cargo Bay", "Spy Kit", "Dig Kit"]
DEFENSES = ["Bare Frame", "Light Plate", "Alloy Plate", "Ceramic Plate", "Field Plate",
            "Smart Plate", "Wide Screen", "Adaptive Plate"]
UNITS = ["Settlers", "Builders", "Scout Team", "Mule Hauler", "Spy Team", "Relic Crate",
         "Raider Skiff", "Marine Cutter", "Wing Fighter", "Rocket", "Gun Walker", "Heavy Walker"]
BUILDINGS = ["Command Hub", "Nursery", "Recycler", "Perimeter Wall", "Rapid Transit", "Rec Hall",
             "Treasury", "Data Hub", "Biolab", "Test Workshop", "Light Theatre", "Skygarden",
             "Orchard", "Genome Vault", "Fusion Lab", "Dock", "Clinic", "Habitat Block",
             "Habitat Dome", "Command Post", "Training Yard", "Sea Farm", "Sea Mine", "Sky Dock",
             "Reserve Park", "Spy Office", "Power Link", "Shield Grid", "Silo", "Observatory"]
PROJECTS = ["Genome Atlas", "Council Hall", "Weather Engine", "Trade Exchange", "Guild Hall",
            "Peace Garrison", "Dreamline", "Orbital Lift", "Great Collider", "Elder Medicine",
            "Grand Unified Notes", "Shared Language"]
FACILITIES = BUILDINGS + PROJECTS

# ---------------------------------------------------------- number tables ----
_seed = [20261203]


def rnd(n):
    _seed[0] = (_seed[0] * 1103515245 + 12345) & 0x7FFFFFFF
    return (_seed[0] >> 8) % n


def line(vals, is_tech=0):
    """A #RULES / #WORLDBUILDER row: count, is-tech flag, six values."""
    v = list(vals) + [0] * (6 - len(vals))
    return [len(vals), is_tech] + v


RULES = [line([v]) for v in (4, 2, 9, 12, 60, 35, 100)] + [line([2, 5]), line([-1]), line([6]),
    line([1]), line([20]), line([3]), line([15]), line([40]), line([70]), line([10]), line([0]),
    line([1, 2]), line([8]), line([30]), line([50]), line([25]), line([5])] + [line([14], 1)]

# World builder constants (row = index; row 25 holds one value per world size).
WB_VALUES = [420, 230, 10, 26, 2, 2, 5, 6, 10, 10, 12, 16, 9, 7, 6, 4, 4, 2, 18, 8, 12, 12, 12,
             30, 2, None, 30]
WB_RATIO = [6, 9, 12, 15, 20, 24]
WORLD_BUILDER = [line(WB_RATIO) if v is None else line([v]) for v in WB_VALUES]
SIZES = [(22, 44), (30, 60), (38, 76), (46, 92), (60, 120)]
RESOURCE_ROWS = [(1, 0, 1, 0), (1, 1, 0, 0), (2, 2, 2, 0), (1, 2, 0, 0), (0, 3, 0, 0), (1, 1, 1, 0),
                 (1, 0, 1, 0), (1, 2, 2, 0)]
TERRAIN_ROWS = [(-1, -1, 4), (1, 6, 6), (0, 5, 8), (2, 7, 8), (1, 6, 6), (0, 4, 3), (7, 14, 6),
                (5, 8, 8), (13, 15, 10), (12, 17, 10), (5, 10, 6), (10, -2, 8)]


def tech_rows():
    rows = []
    for i in range(len(TECH)):
        tier, col = divmod(i, 5)
        a = [rnd(10) for _ in range(4)]
        if tier == 0:
            rows.append(a + [-1, -1, 1])
        else:
            p1 = (tier - 1) * 5 + col
            p2 = (tier - 1) * 5 + (col + 2) % 5
            rows.append(a + [p1, p2, 1 << tier])
    return rows


CHASSIS_ROWS = [(1, 0, 0, 0, 0, 1, -1), (2, 0, 0, 0, 1, 2, 5), (2, 0, 0, 0, 0, 3, 12),
                (3, 1, 0, 0, 2, 2, 7), (6, 2, 4, 0, 1, 4, 18), (8, 2, 6, 0, 4, 6, 28)]
REACTOR_ROWS = [(1, -1), (2, 13), (3, 28)]
WEAPON_ROWS = [(1, 0, 1, 0, -1), (2, 1, 2, 1, 2), (3, 1, 3, 2, 7), (5, 0, 4, 3, 12),
               (7, 2, 5, 4, 14), (9, 1, 6, 5, 18), (12, 1, 8, 6, 23), (6, 0, 5, 7, 16),
               (0, 0, 3, 8, 1), (0, 0, 3, 9, 6), (0, 0, 2, 10, 5), (0, 0, 2, 11, 3),
               (0, 0, 2, 12, 11), (0, 0, 1, 13, 9)]
DEFENSE_ROWS = [(1, 0, 0, -1), (2, 0, 1, 5), (4, 0, 2, 10), (6, 0, 3, 20), (8, 0, 4, 25),
                (10, 0, 5, 30), (3, 1, 2, 22), (12, 0, 6, 35)]
# chassis, weapon, defence, plan, cost, carry, tech, icon, flags
UNIT_ROWS = [(0, 8, 0, 3, 3, 0, 1, 0, 0), (0, 9, 0, 4, 3, 0, 6, 1, 0), (1, 0, 0, 0, 2, 0, -1, 2, 0),
             (1, 11, 0, 5, 4, 4, 3, 3, 0), (0, 12, 0, 6, 3, 0, 11, 4, 0), (0, 13, 0, 7, 1, 0, 9, 5, 0),
             (3, 1, 0, 1, 3, 0, 7, 6, 0), (3, 10, 1, 2, 5, 3, 5, 7, 0), (4, 2, 1, 1, 5, 0, 18, 8, 0),
             (5, 4, 0, 1, 8, 0, 28, 9, 0), (0, 3, 2, 1, 6, 0, 12, 10, 0), (2, 5, 4, 1, 10, 0, 22, 11, 0)]


def facility_rows():
    rows = []
    for i, name in enumerate(FACILITIES):
        if i < len(BUILDINGS):
            cost = 2 + (i * 3) % 9 if i else 0
            rows.append([cost, (i % 3) if i else 0, -1 if i < 2 else (i * 7 + 3) % 40, -1,
                         0, 0, 0, 0, 0, 0])
        else:
            j = i - len(BUILDINGS)
            rows.append([60 + j * 6, 0, 8 + j * 3, -1, 1,
                         rnd(9) - 3, rnd(9) - 3, rnd(9) - 3, rnd(9) - 3, rnd(9) - 3])
    return rows


FACTION_ROWS = [(0,)] * 7 + [(1,)] * 7

# ---------------------------------------------------------------- factions ----
# E: 0 economy 1 efficiency 2 support 3 talent 4 morale 5 police 6 growth
#    7 harmony 8 spycraft 9 industry 10 research
# rule codes: 1 tech(ref) 2 morale 4 free facility(row+1) 5 research 9 interest
#   10 commerce 11 base size cut (v0.27.2: the size limit of its bases is lower by this) 13 free unit(row) 14 tech cost % 16 terraform 17 social
#   22 native food 27 zeal 28 votes 30 sea faction 34 fewer discontent
#   35 native life police 36 free ability 37 spy cost % 38 defence % 39 attack %
FAC = [
    dict(formal="Lantern Guild", desc="The Archivists", leader="Archivist Sela Quinn", color="#e0b84a", g=1,
         quote="Every question is a candle. Carry many.", bg="Keeper of the ship's records",
         agenda="Knowledge shared freely", vals=[1, 2, 1, -1, 0, 1, 0, 0],
         rules=[("t", 7), ("s", 10, 2), ("s", 9, -1)],
         why={10: "Open archives", 9: "Slow, careful builders"}),
    dict(formal="Ironroot Union", desc="The Foundrymen", leader="Foreman Dag Halvor", color="#7a5a3a", g=0,
         quote="We build what lasts.", bg="Foundry shift lead", agenda="Industry before ease",
         vals=[0, 1, 0, 1, 1, 0, 0, 0], rules=[("t", 3), ("s", 9, 2), ("s", 3, -1), (4, 3)],
         why={9: "Heavy workshops", 3: "Few gifted idlers"}),
    dict(formal="Tidebound Fleet", desc="The Mariners", leader="Admiral Corin Ashby", color="#2f6fa0", g=0,
         quote="The tide takes what the shore will not keep.", bg="Harbour pilot, convoy master",
         agenda="Freedom of the water", vals=[1, 2, 0, 0, 1, 0, 1, 0],
         rules=[("t", 8), ("s", 0, 1), ("s", 6, -1), (30, 0)],
         why={0: "Trade routes", 6: "Cramped decks"}),
    dict(formal="Verdant Circle", desc="The Growers", leader="Healer Anwen Rhys", color="#3f9a4a", g=1,
         quote="Tend it, and it will tend you.", bg="Orchard medic", agenda="Living with the land",
         vals=[1, 2, 1, -1, 0, 0, 0, 1], rules=[("t", 1), ("s", 6, 2), ("s", 9, -1), (22, 1)],
         why={6: "Fertile habits", 9: "Slow to dig and smelt"}),
    dict(formal="Ember Concord", desc="The Hearthkeepers", leader="Speaker Hale Tormund", color="#c8503a", g=0,
         quote="Warmth is a duty we owe the cold.", bg="Heating engineer, shelter warden",
         agenda="No one left outside", vals=[1, 2, 0, 0, 0, 0, 0, 1],
         rules=[("t", 0), ("s", 4, 1), ("s", 2, 1), ("s", 10, -1)],
         why={4: "Strong common bonds", 2: "Shared burdens", 10: "Distrust of lab talk"}),
    dict(formal="Silent Cartel", desc="The Brokers", leader="Broker Nadia Pell", color="#8a8f99", g=1,
         quote="Everything is a ledger, if you read it closely.", bg="Cargo clerk, quiet fixer",
         agenda="Quiet profit", vals=[0, 2, 1, 0, 0, 0, 1, 0],
         rules=[("t", 2), ("s", 0, 2), ("s", 5, -1), (10, 1), (11, 3), (37, 75)],
         why={0: "Trading houses", 5: "Always watched, never seen"}),
    dict(formal="Aurora Pact", desc="The Pactmakers", leader="Chancellor Joss Merrin", color="#5fb0b0", g=0,
         quote="Agreement is slower than force, and cheaper.", bg="Ship's arbitrator",
         agenda="Rights for everyone", vals=[1, 2, 0, -1, 0, 1, 0, 0],
         rules=[("t", 9), ("s", 1, 1), ("s", 4, -1), (28, 2)],
         why={1: "Orderly councils", 4: "Reluctant to fight"}),
    dict(formal="Cinder Host", desc="The Cindermen", leader="Warlord Tessa Brandt", color="#a03a3a", g=1,
         quote="Strength is the only treaty that holds.", bg="Quarry foreman turned marshal",
         agenda="Take and keep", vals=[0, 2, 1, 1, 1, 0, 0, 0],
         rules=[("t", 3), ("s", 4, 2), ("s", 0, -1), (39, 125), (27, 0)],
         why={4: "Drilled and fearless", 0: "War before wages"}),
    dict(formal="Gloam Network", desc="The Weavers", leader="Weaver Ilya Kost", color="#7a5ab0", g=0,
         quote="A lock is only a suggestion.", bg="Systems tinkerer, relay keeper",
         agenda="Information wants to move", vals=[1, 2, 0, 0, 0, 1, 1, 0],
         rules=[("t", 12), ("s", 8, 2), ("s", 5, -1), (36, 1)],
         why={8: "Masters of the relays", 5: "Allergic to uniforms"}),
    dict(formal="Harvest Assembly", desc="The Gleaners", leader="Elder Mara Tull", color="#b8c84a", g=1,
         quote="Leave no field unwalked.", bg="Granary steward", agenda="Plenty, shared fairly",
         vals=[1, 2, 1, -1, 0, 0, 0, 1], rules=[("t", 6), ("s", 2, 1), ("s", 6, 1), ("s", 9, -1), (34, 1)],
         why={2: "Shared stores", 6: "Many hands in the field", 9: "Small workshops"}),
    dict(formal="Skyward Reach", desc="The Aeronauts", leader="Captain Ruan Idris", color="#4f8fd8", g=0,
         quote="The ground is only where we start.", bg="Shuttle pilot", agenda="Command of the air",
         vals=[0, 2, 0, 1, 0, 0, 0, 0], rules=[("t", 4), ("s", 9, 1), ("s", 1, -1), (13, 8)],
         why={9: "Busy hangars", 1: "Loose flight rosters"}),
    dict(formal="Deepwell Order", desc="The Delvers", leader="Prior Osric Vane", color="#5a8a7a", g=0,
         quote="What lies below keeps what lies above.", bg="Mine chaplain",
         agenda="Hold the deep places", vals=[1, 2, 0, 0, 1, 0, 0, 0],
         rules=[("t", 0), ("s", 7, 1), (2, 1), (38, 125), (35, 0)],
         why={7: "Quiet halls"}),
    dict(formal="Bright Fallow", desc="The Fallowers", leader="Rowan Ashdown", color="#c8a0d8", g=1,
         quote="Rest is the field's way of working.", bg="Soil surveyor", agenda="Slow, steady renewal",
         vals=[1, 2, 1, -1, 0, 0, 0, 1], rules=[("t", 5), ("s", 7, 2), ("s", 0, -1), (16, 0)],
         why={7: "Patient habits", 0: "Little appetite for coin"}),
    dict(formal="Starling Collective", desc="The Starlings", leader="Pilot Nia Okoro", color="#c87aa0", g=1,
         quote="We travel light and arrive together.", bg="Flock navigator", agenda="Move as one",
         vals=[1, 2, 1, 0, 0, 1, 0, 0], rules=[("t", 10), ("s", 3, 1), ("s", 2, -1), (9, 0), (14, 90)],
         why={3: "Gifted flock-mates", 2: "Light packers"}),
]


def faction_rule_entries(rules):
    out = []
    for r in rules:
        if r[0] == "t":
            out.append((1, -3, -1, 0, r[1]))
        elif r[0] == "s":
            out.append((17, -3, r[1], r[2], -1))
        else:
            out.append((r[0], r[1], -1, 0, -1))
    return out


# ------------------------------------------------------------------ output ----
def wrap(vals, indent, width=78):
    out, cur = [], indent
    for i, v in enumerate(vals):
        item = str(v) + ("," if i < len(vals) - 1 else "];")
        if len(cur) + len(item) + 1 > width:
            out.append(cur.rstrip())
            cur = " " * (len(indent))
        cur += item + " "
    out.append(cur.rstrip())
    return "\n".join(out)


def rules_adb():
    sections = [RULES, [list(r) for r in TERRAIN_ROWS], [list(r) for r in RESOURCE_ROWS],
                WORLD_BUILDER, [list(r) for r in SIZES], tech_rows(), [list(r) for r in CHASSIS_ROWS],
                [list(r) for r in REACTOR_ROWS], [list(r) for r in WEAPON_ROWS],
                [list(r) for r in DEFENSE_ROWS], [list(r) for r in UNIT_ROWS], facility_rows(),
                [list(r) for r in FACTION_ROWS]]
    data = []
    for rows in sections:
        data.append(len(rows))
        for r in rows:
            data.extend(r)
    body = wrap(data, "     [")
    return """--  Generated by tools/gen_own_data.py from Colony4X's own tables. Numbers
--  only: for each section in Section_Id order, the row count, then each
--  row's cells.

package body AC.Rules.Builtin is

   Data : constant array (1 .. %d) of Integer :=
%s

   procedure Load (R : out Rule_Set) is
      P : Positive := 1;
      N : Natural;
      V : Integer;
   begin
      Clear (R);
      R.Source := Source_Builtin;
      for S in Section_Id loop
         exit when P > Data'Last;
         N := (if Data (P) in 0 .. Max_Rows (S) then Data (P) else 0);
         P := P + 1;
         for I in 1 .. N loop
            for C in 1 .. Col_Counts (S) loop
               exit when P > Data'Last;
               V := Data (P);
               P := P + 1;
               R.Cells (S, I, C) :=
                 (if V in Columns (S) (C).Lo .. Columns (S) (C).Hi
                  then V else Fallback (Columns (S) (C)));
            end loop;
            R.Rows (S) := I;
         end loop;
      end loop;
   end Load;

end AC.Rules.Builtin;
""" % (len(data), body)


def factions_adb():
    data, starts = [], []
    for f in FAC:
        starts.append(len(data))
        data.extend(f["vals"])
        ents = faction_rule_entries(f["rules"])
        data.append(len(ents))
        for e in ents:
            data.extend(e)
    src = open("src/ac-faction_file-builtin.adb").read()   # keeps the Load body
    head = """--  Generated by tools/gen_own_data.py from Colony4X's own tables. Numbers
--  only: for each faction the eight line-1 values, the rule count, then
--  per rule its code, number, social effect, plus/minus count and tech row.

package body AC.Faction_File.Builtin is

   Data : constant array (Natural range <>) of Integer :=
%s

   Start : constant array (0 .. Factions - 1) of Natural :=
%s
""" % (wrap(data, "     ["), wrap(starts, "     ["))
    tail = src[src.index("   procedure Load (Id : Natural; F : out File_Info) is"):]
    return head + "\n" + tail


def js_block():
    def arr(a):
        return json.dumps(a, ensure_ascii=False)
    fac = []
    for f in FAC:
        fac.append([f["desc"], f["leader"], f["color"], f["quote"], f["g"], f["bg"], f["agenda"], f["why"]])
    why_js = []
    for row in fac:
        why = "{ " + ", ".join("%s: %s" % (k, json.dumps(v)) for k, v in row[7].items()) + " }"
        why_js.append("  [%s, %s, %s, %s, %d, %s, %s,\n    %s]" % (
            json.dumps(row[0]), json.dumps(row[1]), json.dumps(row[2]), json.dumps(row[3]), row[4],
            json.dumps(row[5]), json.dumps(row[6]), why))
    s = []
    s.append("// BEGIN OWN DATA (generated by tools/gen_own_data.py; do not edit by hand)")
    s.append("const ORIGINAL = {")
    for key, vals in (("terrain", TERRAIN), ("resources", RESOURCES), ("world_size", WORLD_SIZE),
                      ("technology", TECH), ("chassis", CHASSIS), ("reactors", REACTORS),
                      ("weapons", WEAPONS), ("defenses", DEFENSES), ("units", UNITS),
                      ("facilities", FACILITIES), ("factions", [f["formal"] for f in FAC])):
        s.append("  %s: %s," % (key, arr(vals)))
    s.append("};")
    s.append("// Built-in faction look: our own ideology, leader, colour and line for each")
    s.append("// of the 14 factions. The numbers behind them are AC.Faction_File.Builtin.")
    s.append("const ORIGINAL_FAC = [")
    s.append(",\n".join(why_js) + ",")
    s.append("].map(([desc, leader, color, quote, gender, background, agenda, why]) => ({ desc, leader, color, quote, gender, background, agenda, why }));")
    s.append("// Base names (v0.28.9): one list of 16 for each of the 14 factions.")
    s.append("const OWN_BASE_NAMES = " + arr(BASE_NAMES) + ";")
    s.append("// END OWN DATA")
    return "\n".join(s)


def main():
    ra, fa = rules_adb(), factions_adb()
    open("src/ac-rules-builtin.adb", "w").write(ra)
    open("src/ac-faction_file-builtin.adb", "w").write(fa)
    t = open("web/template.html").read()
    new = js_block()
    if "// BEGIN OWN DATA" in t:
        t = re.sub(r"// BEGIN OWN DATA.*?// END OWN DATA", lambda m: new, t, flags=re.S)
        open("web/template.html", "w").write(t)
    else:
        sys.stderr.write("template.html has no OWN DATA markers yet\n")
    # self-checks
    assert len(WB_VALUES) == 27 and len(TECH) == 40 and len(FAC) == 14
    assert len(BASE_NAMES) == 14 and all(len(l) == 16 and len(set(l)) == 16 for l in BASE_NAMES)
    assert len(TERRAIN_ROWS) == len(TERRAIN) and len(RESOURCE_ROWS) == len(RESOURCES)
    assert len(CHASSIS_ROWS) == len(CHASSIS) and len(REACTOR_ROWS) == len(REACTORS)
    assert len(WEAPON_ROWS) == len(WEAPONS) and len(DEFENSE_ROWS) == len(DEFENSES)
    assert len(UNIT_ROWS) == len(UNITS) and len(SIZES) == len(WORLD_SIZE)
    for r in UNIT_ROWS:
        assert r[0] < len(CHASSIS) and r[1] < len(WEAPONS) and r[2] < len(DEFENSES)
    print("rows:", sum(len(x) for x in (RULES, TERRAIN_ROWS, RESOURCE_ROWS, WORLD_BUILDER, SIZES, TECH,
          CHASSIS_ROWS, REACTOR_ROWS, WEAPON_ROWS, DEFENSE_ROWS, UNIT_ROWS, FACILITIES, FACTION_ROWS)))


main()
