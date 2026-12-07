# Colony4X design target

Status: written 2026-12-05 against `ac/` v0.26.8, revised the same day after a review against our
values; statuses brought up to v0.28.1 on 2026-12-06. This is the whole game we are building toward, one system at a time, with the order of small
builds that gets us there.

**Method:**
1. Write down the testing baseline.
2. Build it.
3. Tune after testing.

Before any release every baseline number is replaced with our own tuned value and logged under
Tuning after test (S-014.3).

> "write it in design doc as it is in original game / try to implement like that / after testing
> consider what might be changed to work better" (Robert, chat, 2026-12-05 12:10 CET)

**Release gate:** no system ships with an empty **Tuning after test** line.

**In code,** baseline constants live in one table marked `-- TESTING BASELINE, retune before release`,
so every one of them can be found and replaced.

Rules that still hold:
- All names, words and pictures in this repo are ours ([`CLEAN-ROOM-AUDIT.md`](CLEAN-ROOM-AUDIT.md)).
- Behaviour is checked as behaviour only (S-014; see [`ROADMAP.md`](ROADMAP.md)).
- This document describes each system in our words. Where we already have a value, it says **our
  current value**. No value here is claimed to be anyone else's.

Status words, checked against the code in `ac/src` and the [`CHANGELOG`](../CHANGELOG.md):
**done** (in the game), **partial** (some of it is in), **missing** (not in the game).

## Summary

| # | System | Status | Steps |
|---|---|---|---|
| 1 | Turn flow and calendar | partial | 1, 44 |
| 2 | Start and founding | done | 14 (done) |
| 3 | Growth and size limits | partial | 2, 15 |
| 4 | Tiles and yields | partial | 4, 19 |
| 5 | Native growth | partial | 3, 4 |
| 6 | Wild life | partial | 5, 6, 25 |
| 7 | Unrest | partial | 7, 23 |
| 8 | Upkeep and unit support | done | 8, 9 |
| 9 | Pollution and planet backlash | partial | 10 |
| 10 | Terrain movement and zones of control | partial | 18, 19 |
| 11 | Terrain improvement | partial | 18, 19 |
| 12 | Research | partial | 20, 21, 38 |
| 13 | Facilities | partial | 2, 7, 22, 38 |
| 14 | Great projects | missing | 32, 38, 39 |
| 15 | Units and unit design | partial | 28 |
| 16 | Combat and morale | partial | 26, 27, 29 |
| 17 | Contact, diplomacy and territory | partial | 30, 31 |
| 18 | Social settings and council | missing | 24, 36 |
| 19 | Economy | partial | 8, 23, 31 |
| 20 | Exploration finds | partial | 34, 35 |
| 21 | Planet events | partial | 10, 33 |
| 22 | Computer sides (AI) and Auto | partial | every step |
| 23 | Difficulty levels | partial | 40 |
| 24 | Victory, score and end of term | partial | 37a (done), 37, 39 |
| 25 | Save and load | done | 16 |
| 26 | Sea, air and covert units | missing | 41, 42, 43 |

Count (checked against v0.28.4 on 2026-12-06): 26 systems, **3 done, 20 partial, 3 missing**.

## 1. Turn flow and calendar

- **Testing baseline:**
  - The turn ends by itself once no unit can move. There are no pop-ups between turns.
  - The view does not follow a moving unit.
  - The colony year moves on as turns pass.
  - The term ends at a last turn (later on easier levels), with an early warning.
  - Inside a base, a turn runs food, production, growth, support, energy.
- **Now:** partial. Automatic end of turn (v0.24.2); the term now really ends at the last turn and shows
  a result window (v0.28.1). Calendar (v0.28.8): one colony year per turn, the colony starts in year 1.
- **As in the original:** one year passes with every turn (Robert, 2026-12-06, "like the original game, one year per turn").
  Our own numbers: start year 1, so the year of a turn is the turn number; the term stays 300 turns (240 on the three hard
  levels), which is now retire year 300 (240).
- **Implemented:** `AC.Setup.Year (T) = Start_Year + T - 1`; `Retire_Year` 300 / 240; a term of N years ends on turn N
  (`Default_Term_Year` 300); the conquest bonus still counts the turns left, halved. Page text unchanged: "Year N", the result
  window says "colony year N".
- **Left:** an early warning before the last turn.
- **Unclear:** whether the automatic end of turn is an option. Black-box: look for it in the
  preferences.
- **Tuning after test:** (v0.28.8) none needed for the calendar: the turn limits did not change, so no long game or score moved; only
  the year numbers, the short test terms (a 20-year term is 20 turns now) and the hashes of runs that set a term did. (v0.28.1) the browser Auto cap is one turn past 300 so turn 300 is played and
  ends the game; long browser runs at the harder levels stop on their earlier term end.

## 2. Start and founding

- **Testing baseline:**
  - Each side lands with a settler pod and a scout. At the easiest level the first base founds itself.
  - A base can't be founded on an Elder stone.
  - Our own rule (Robert): a new base needs one empty tile around it.
- **Now:** done. Start rules (v0.24.1, v0.24.3), the one-tile gap (v0.26.7), and no base or start on an
  Elder stone (v0.27.0, with a refusal note). Step 14, help for weak starts (v0.28.7): landing rates each
  start site and a poor one gets 1 or 2 extra settler pods (our own rule, TESTING BASELINE).
- **Left:** the start option with a second pod (ROADMAP item 1, a black-box run is still owed).
  (The help for weak starts, step 14, is done: see Now.)
  Housekeeping (low priority): rename the `LM_*` landmark identifiers in `ac/src/ac-map.ads` to neutral
  names.
- **Tuning after test:** (v0.26.7) one-tile gap between bases, Robert's rule; (v0.27.0) a start that
  falls on a stone moves to the next free tile.
- **Base names (v0.28.9, Robert's request 2026-12-06):**
  - **As in the original:** each faction names its bases from its own list, a coastal base from a second list, and a
    number is added when a list is used up.
  - **Implemented:** the page names a side's n-th base (the number the core already keeps, 1 + the bases the side has founded
    or taken) after the n-th entry of its list: sixteen names of our own for each of the 14 built-in factions (`OWN_BASE_NAMES`,
    generated by `tools/gen_own_data.py`), the 17th base is the first name and 2. In zip mode the faction file's `#BASES` and
    `#WATERBASES` lines are read at runtime by `AC.Faction_File` (parts 4 and 5) and used instead; nothing of them is stored in the
    repo. The name shows on the map label, in the base view, in the event lines and the notes, and in F9 (`custom.base_names`).
    A taken base gets the next number of its new owner, as it always did, so a side never has two bases of one name. The core and
    the saves are unchanged. No separate list for coastal bases of our own yet: the file's water names come after its land names.
  - **Tuning after test:** none; names are display only, so no game moved.

## 3. Growth and size limits

- **Testing baseline:**
  - **Size limit.** A base has a size limit. A **Dwelling Ring** raises it, and **High Terraces**,
    which need a Dwelling Ring, remove it. A great project can raise it for every base.
  - **At the limit.** Food fills the store but the base does not grow, and a note names the facility
    it needs.
  - **Food store.** The store a base needs to grow grows with its size and shrinks with a better growth
    setting.
  - **Food use and starving.** Every citizen eats food. A full store grows the base by one; a hungry
    base with an empty store shrinks by one.
  - **Growth setting.** A very good setting, or a growth project, lets a base grow every turn while
    it has spare food. A very poor setting stops growth.
  - **Nursery.** It improves its base's growth setting.
  - **Settler pods.** A pod costs one size.
- **Now:** partial. Size limit with Dwelling Ring and High Terraces and their advances (v0.26.9); a
  faction trait that lowers or raises the limit (v0.27.2, v0.27.3); the growing food store, citizens
  eating, and starving (v0.27.3).
- **Left:** the growth setting (comes with social settings, system 18), the Nursery, a growth project
  (system 14), every-turn growth at a top setting.
- **Unclear:** the store and note behaviour at the limit. Black-box: grow a base to its limit and
  watch it for 5 turns.
- **Tuning after test:** (v0.27.3) faithful food use stalled bases at size 1, so food use stays and our
  governor and AI changed instead: they work food tiles first when a base would starve, and pods found
  only where a small base can feed itself; (v0.26.9) the housing advances come early in the AI's order.

## 4. Tiles and yields

- **Testing baseline:**
  - Rain gives food, rock gives minerals, rivers and height give energy, and bonus tiles give more.
  - Early on, a tile's yield is capped until certain advances. The base tile and bonus tiles are
    exempt.
  - A base works its own tile plus one tile per citizen.
  - Elder stones give food, minerals and energy on any ground. Landmark regions add a resource.
- **Now:** partial. Yields, the early per-tile cap and the base view (v0.25.0).
- **Our current value:** one worked neighbour per size, in a ring of 8.
- **Left:** a wider working radius, the advances that lift the per-tile cap, growth yields (system 5).
- **Tuning after test:** (v0.25.0) a base works one neighbour per size, our pace.

## 5. Native growth

- **Testing baseline:**
  - **Movement.**
    - Entering growth costs a normal unit several moves.
    - A unit short of moves gets a chance-based try that uses all its moves.
    - A unit can always step into growth that holds a friendly unit or base.
    - Workers always get in.
    - Wild life moves through growth like a road.
    - Roads and rivers override the cost.
  - **Combat.**
    - A defender in growth is stronger against another side, but not against wild life.
    - Wild life is much stronger in growth.
    - A unit can't fall back into growth.
  - **Yields.** Growth yields nothing until growth advances add food, minerals and energy. A poor
    Harmony setting reduces growth yields. Improvements and bonuses on growth count for nothing.
  - **Clearing and planting.** Workers clear growth (Burn Back Growth). Planting growth (Seed Growth)
    needs a later advance.
  - **Spread.** Growth spreads through backlash (system 9) and from growth spires (system 6). It never
    covers a base tile.
- **Now:** partial. Slow entry with a chance try and a "stuck" note, moves kept in thirds, defence in
  growth, works clear growth first (v0.27.1); growth spreads with backlash (v0.27.6); creatures wake in
  it (v0.27.7).
- **Left:** the growth advances that make growth yield; Seed Growth (workers clear growth since v0.28.4); growth
  spires; no falling back into growth (needs combat rounds).
- **Unclear:** whether growth hides units. Black-box: a rival unit in growth at 1, 2 and 3 tiles from
  a scout.
- **Tuning after test:** (v0.27.1) the pods-in-flight bound of the Auto check was raised because growth
  slows pods; the AI's first growth weighting left pods bouncing next to bases, so it weighs the
  distance gained and may cross growth when no plain step gains.

## 6. Wild life

- **Testing baseline:**
  - **Who.** The planet controls a wild side:
    - land beasts;
    - a spitter that gives ranged support and can spoil tile works;
    - growth spires that never move, block the way and seed growth nearby;
    - sea beasts that can carry land beasts;
    - rare flyers.
  - **Brood levels.** Beasts have brood levels, and each level makes them stronger. Driving off a beast
    pays **glow seeds** (energy) by its level.
  - **Mind-force contests.** Gear doesn't count. The attacker has an edge on land. Morale, brood level
    and Harmony matter. Beasts are stronger in growth.
  - **Early grace.** Beasts are weaker early in the game, for longer against bases.
  - **Spawning.**
    - A unit entering empty growth away from bases can wake a beast; rivers and roads make it rarer.
      The unit is stopped but loses no moves.
    - Pollution backlash wakes beasts too (system 9).
    - Some supply pods hold a nest.
    - The planet sends more beasts against sides that pollute or run a poor Harmony setting.
    - The native-life setting scales all of this.
  - **Peak season.** Now and then a long season makes wild life stronger and pollution count more.
  - **Taming.** A good Harmony setting lets a side tame beasts and caps how many it keeps. Tamed beasts
    on growth need no support.
  - **Breeding.** Sides can later breed their own beasts.
  - **Bases.** When a base's last defender is defeated, the base loses one size.
- **Now:** partial (v0.27.7, v0.27.8). Creatures wake in land and sea growth away from bases, roam along
  growth, strike units and bases next to them, are driven off for glow seeds, are stronger by brood level
  and in growth, and are weaker early. A base is hurt at most every so many turns and a size-1 base is
  never reduced. The creature cap rises with the turn; the planet's backlash adds to the wake chance.
  Pods keep clear of creatures unless escorted.
- **Left:** creature art (placeholder now), taming and breeding (M2), growth spires and the peak season,
  different creature kinds beyond brood level, nests that can be cleared, a page setting for native
  life, hunting further than one tile, crossing from sea to land.
- **Unclear:** brood level of new creatures over time; how they pick targets. Black-box: meet wild life
  early, mid and late game.
- **Tuning after test:** (v0.27.7) the first strengths killed most scouts early and sides never met, so
  the growth bonus is smaller, the early grace is longer and bases are hurt less often; (v0.27.8) the
  creature cap now rises with the turn.

## 7. Unrest

- **Testing baseline:**
  - **Restless citizens.** In each base the first few citizens are content (fewer on harder levels).
    The rest start restless.
  - **Sprawl.** A side's council can run only so many bases, depending on level, efficiency and map
    size. Each base beyond that adds restless citizens, spread across the side. Founding past the
    limit gets a warning.
  - **Joined bases.** A base that joins by capture is restless for a while.
  - **Riot.** When restless citizens outnumber inspired ones, the base riots. It eats and pays upkeep,
    but its production is lost.
  - **Calming:**
    - a **Lantern Hall**, and a second hall built after it;
    - units at home keeping **order** (how many depends on the order setting);
    - mood spending;
    - specialists;
    - projects.
  - **Flourishing.** A base with no restless citizens and many inspired ones gets an economy and
    growth boost.
- **Now:** partial (v0.28.3). Content and restless citizens by level, the sprawl limit with its
  warning and AI brake, riots that stop production, specialists (the governor sets them to stop a
  riot unless the base would starve), the Lantern Hall, mood spending (every 2 energy of a base's mood
  share calms a restless citizen, then inspires a content one; the AI and Auto raise it while a base
  would riot).
- **Left:** units at home keeping order, Flourishing, a second hall, extra restlessness
  in a newly joined base, a riot marker on the map.
- **Tuning after test:** (v0.27.4) the first sprawl brake let bases keep founding, so a base also holds
  a finished pod back when its side is well past the limit; specialists are only taken when they stop
  the riot completely and never when the base would starve; (v0.28.3) at the hardest level riots took a
  third to a half of the base-turns, so mood now comes first (17.6 %, 14.7 % and 20.0 % on the three seeds).

## 8. Upkeep and unit support

- **Testing baseline:**
  - **Upkeep.** Facilities cost energy each turn, paid from the reserve. If the reserve runs short, a
    facility is sold. Facilities given by projects are free.
  - **Support.** Every unit has a home base. A base supports a few units for free, depending on the
    support setting. Each further unit costs minerals from its home base. If the base can't pay, a
    unit is sent home for good (disbanded).
- **Now:** done for this system (v0.27.5). Facility upkeep from the reserve with a random sale when it
  can't be paid; every built unit has a home base; units past the free count cost their base
  production, and a base that can't pay disbands one; the free count is a faction trait.
- **Left:** support changes from social settings (system 18). The coin/study split of income belongs to
  the economy (system 19).
- **Tuning after test:** (v0.27.5) at the hardest level the AI's emergency Lantern Hall pushed upkeep
  past income, so that exception now needs a reserve; a base whose units take all its production now
  lets its oldest unit go.

## 9. Pollution and planet backlash

- **Testing baseline:**
  - **Chance.** Each base has a pollution chance per turn. It rises with its tile works (worked ones
    more, heavy works most), its mineral output, the side's advances known, a poor Harmony setting,
    harder levels and the native-life setting. Forests and clean facilities lower it.
  - **Clean allowance.** A side has a clean allowance that grows with every backlash it has had and
    with the clean facilities it builds afterwards. The allowance never shrinks. Peak season raises the
    chance.
  - **Backlash.** When the roll hits, growth blooms around the base, wiping the tile works under it, and
    beasts wake.
- **Now:** partial (v0.27.6). A pollution chance per base from minerals and tile works over the side's
  clean allowance; backlash spreads growth over nearby tiles and wipes their works; the allowance grows
  with each backlash and with Filter Marshes built after it; blight on tiles that bases and pods clear.
  The old "spore bloom" event is gone.
- **Left:** the peak season, the Harmony effect (system 18), the life and level settings as real inputs,
  clean-up without a keyboard. (v0.28.4: Timber Belts built by workers lower it.)
- **Tuning after test:** (v0.27.6) the first clean allowance gave no pollution at our base sizes, so it
  starts lower; the AI keeps nearly all blight cleared.

## 10. Terrain movement and zones of control

- **Testing baseline:**
  - Rocky land and forest are slow to enter. Moving along a river or a road is fast.
  - A unit can always enter a friendly base.
  - **Zones of control.** Every land unit holds a zone of control around it. A unit next to a
    non-friendly unit may not slip to another tile next to one, unless a friendly base or unit is
    there. Wild units and truce partners hold zones too.
  - A slowed unit keeps at least one move.
- **Now:** done in v0.28.2 with our own numbers: flat land 3 steps (one move), rocky land and forest 6, a river tile to a river tile
  1, a road tile to a road tile or from a base 1 (workers lay roads since v0.28.4), native growth 9 as before; a unit with a step left
  always enters a tile that is not growth. Zones of control as in the baseline: a settler pod or rover in a zone may not step to another
  tile in one (result 17); open exceptions are your own base, a tile with a unit of your side, scouts and attacks. Wild beasts and
  units of sides that are not allies hold zones. The AI and Auto never try a refused step.
- **Left:** river movement along an edge, alliances as friendly zones (system 17),
  forest generation, the fast chassis that ignores terrain, hidden units' zones.
- **Tuning after test:** rocky ground made the sides meet later (seed 7919 at turn 157, it was 64; seed 1 at 109, it was 87), so the
  contact checks allow 180 turns in the browser and 160 in the core and the first fight check 230; about a quarter of the land is rocky,
  and a rover now crosses one rocky tile a turn. If contact feels too late the first lever is `Rough_Steps` (6 -> 4), the second is the
  scout's sight. The pinned Auto lines changed and were regenerated (idle pods 0 on all).

## 11. Terrain improvement

- **Testing baseline:**
  - Workers change tiles over several turns:
    - Tilled Plot, Compost Bed, Stone Cut, Mirror Array, Timber Belt;
    - Dirt Road, Rail Spur;
    - Watchtower, Landing Pad, Beacon Mast;
    - Burn Back Growth, Seed Growth;
    - later, reshaping the land.
  - Works add yield, and some add pollution.
  - Timber Belts spread slowly and lower pollution.
  - Roads speed moves and make beasts rarer.
  - A Beacon Mast keeps beasts from waking nearby and widens sight.
- **Now:** partial. Bases buy field works and mine works with production (v0.25.8, v0.26.0); works clear
  growth first (v0.27.1); bases and pods clean blight (v0.27.6). Worker units (v0.28.4, built after Soil Lore) lay roads
  and do plot, stone cut, clearing, Timber Belt and Beacon Mast jobs over turns; the AI and Auto build and use them (one
  per four bases, at most 3); the bases' own field works stay as a fallback.
- **Left:** Rail Spur, Mirror Array, Watchtower, Landing Pad, Seed Growth, Compost Bed, belts that spread, reshaping the land,
  the mast's wider sight beyond its one reveal.
- **Tuning after test:** (v0.25.8, v0.26.0) works are bought with base production until workers exist. (v0.28.4) one worker per
  two bases lifted riots at level 5 (28.6 % on seed 1) and broke pinned contact and pod checks; one per four from size 3 holds
  them. Lever: `Workers_Wanted` and the size test in `Pick_Build`.

## 12. Research

- **Testing baseline:**
  - A deep tree of advances in four directions (explore, build, defend, discover). The player can steer
    by direction instead of picking each advance.
  - Cost grows with advances known and with level, eases slowly over time, and is lower for a side
    that is behind the leader. Map size scales it.
  - Research comes from the energy share set to study.
- **Now:** partial. Twelve advances of our own (v0.24.9, v0.26.9). Cost by advances known, level, map
  size and faction study rating, and a study panel with turns left and "pick for me" (v0.28.5).
- **Our current value:** the next advance costs `8 + 4 K + K^5 / 48` (K = advances known), then, each
  step rounded down: times `80 + 10 x level` per cent, times `75 + 25 x tiles / 3200` per cent (at most
  200), times `100 - 5 x study rating` per cent (the faction's research trait, -4 to 4); at least 1.
  Points come from the study share of the budget (v0.28.3). On seed 7919 the three sides know 8/7/7
  advances at turn 100, 11/10/10 at 200 and 12/12/11 at 300.
- **Left:** easing over time, a catch-up discount for a side behind the leader, the deep tree in four
  directions, steering by direction.
- **Tuning after test:** (v0.26.9, v0.27.4) the AI's research order puts housing and the Lantern Hall
  advance early. (v0.28.5) from level 4, or once a base riots, the AI goes for the Lantern Hall chain
  first; with a glut of energy it moves budget share to study; its scouts may explore through growth
  (two sides on seed 7919 once never met); a pod 11 turns old only acts where it stands.

- **Research complete (v0.29.0, Robert's request 2026-12-06):**
  - **As in the original:** learning an advance stops play with a window that names it, says what it brings and asks for the next
    study; its voice line plays.
  - **Implemented:** when the player's side learns an advance (not under Auto, which has its summary) a panel in the map names it
    and what it unlocks and offers "Choose next" (the Research window) and "Pick for me"; with Auto-pick on it names the advance
    already picked. It is a panel, not a modal window, so nothing else is blocked; the automatic end of turn waits while it asks
    for a choice. Sound: in zip mode the cached `voices/tech<N>.mp3` (or `.wav`) whose number `ADV_VOICE` gives for our advance
    (a number of the original's voice list picked by theme, no names or audio in the repo), else our own generated chime (three
    sine notes, no copied audio). It follows the sound setting and the UI sound rules (cut at 6 s for the voice, no retrigger within
    0.25 s). F9: `custom.research.completed` (turn, advance, name, what played) and `custom.audio.plays`.
  - **Tuning after test:** none; no rule of the core changed.

## 13. Facilities

- **Testing baseline:**
  - Many facilities, one of each per base, most with upkeep:
    - housing (system 3);
    - Nursery, Lantern Halls, labs, vaults, a defence wall, a command post;
    - forestry and preserves against pollution;
    - orbital ones.
  - Buying a build costs energy, more for projects, more again when little is stored.
- **Now:** partial. Greenhouse Ring, Study Hall (v0.25.2), Dwelling Ring, High Terraces (v0.26.9),
  Lantern Hall (v0.27.4), Filter Marsh (v0.27.6); upkeep (v0.27.5); our own buying rule (v0.26.5).
  First wave (v0.28.6): Trade Exchange (Signal Craft, 40, upkeep 1: coin energy +half, +1), Forge
  (Foundry Work, 60, upkeep 2: production +a quarter, +1, more pollution), Bulwark (Light Frames, 40,
  upkeep 1: defence x2, raids and beast strikes keep the size) and Drill Yard (Grid Logic, 50,
  upkeep 1: veterans from the start). On seed 7919 the three sides hold 22/22/23 of them at turn 300.
- **Left:** Nursery, labs and vaults, a repair facility (needs hit points first), a command post,
  preserves, orbital facilities, the rest of the set.
- **Tuning after test:** (v0.27.4) the AI buys a Lantern Hall at once for a rioting base;
  (v0.27.5) with a reserve check at the hardest level. (v0.28.6) one base in four of a side builds a
  wave facility at a time, after its units; the Exchange only where the base has 2 coin energy.

## 14. Great projects

- **Testing baseline:**
  - One of each per world, costly, with side-wide effects. Others race for them, and the first to
    finish gets it.
  - Kinds of effect:
    - a higher size limit for all bases;
    - every base growing each turn;
    - new bases starting bigger;
    - growth counting as road;
    - stronger bred beasts.
  - A final project wins the game.
- **Now:** missing.
- **Left:** everything in this system.
- **Tuning after test:** nothing yet: not built.

## 15. Units and unit design

- **Testing baseline:**
  - Units are designed from a body (foot, fast ground, hover, sea, air), a **strike module** in
    abstract tiers Mk I … Mk n, a **guard module** in tiers, a power plant (sets endurance), and up to
    two abilities.
  - Cost rises with strike tier, guard tier and speed, falls with a better power plant, and rises with
    abilities.
  - The first unit of a new design costs more and starts a little better.
  - Settler pods, scouts and workers are fixed designs.
- **Excluded by our values:** no gas-style attacks, no plague or poison, no mass-destruction or
  base-destruction payloads, and no real-world weapon names.
- **Now:** partial. Settler pod, scout, rover (v0.24.9); units have home bases (v0.27.5). No designs.
- **Left:** design from body, strike and guard modules, power plant and abilities; first-of-a-kind cost.
- **Tuning after test:** nothing yet beyond the fixed kinds.

## 16. Combat and morale

- **Testing baseline:**
  - Strike against guard values, with modifiers that add within a group and multiply across groups.
  - **Rounds.** Contests run in rounds until one side is defeated.
  - **Terrain.** Rough ground and forest help a defender, and so do bases. Growth helps a defender
    against other sides.
  - **Wear and repair.** Worn units move slower. They recover each turn, faster in a base with the
    right facility, and fully at an Elder stone.
  - **Falling back.** Faster units can fall back when badly worn.
  - **Ranged support** reaches two tiles.
  - **Morale.** Morale has several levels, each a little stronger. A winner is often promoted, and
    the top level moves faster.
  - **Bases.** When a base's last defender is defeated, the base loses one size and can be taken.
- **Our current value:**
  - one roll per contest;
  - rover stronger than scout, a bonus on own base (v0.25.3);
  - defence in growth (v0.27.1);
  - creatures fight by brood level (v0.27.7);
  - veterans (v0.26.4);
  - small bases change hands (v0.26.1).
- **Now:** partial.
- **Left:** rounds and wear, repair, falling back, rough-ground defence, ranged support, morale levels.
- **Tuning after test:** (v0.25.6) raids only by rovers on size 3+ bases, with a cool-down.

## 17. Contact, diplomacy and territory

- **Testing baseline:**
  - **States.** Sides meet and talk: truce, treaty, pact, or **conflict**.
  - **Moods.** Nine moods from friendly to hostile, shaped by:
    - social choices;
    - nearness;
    - strength;
    - past dealings;
    - each side's **trust record**.
  - **Trade.** Advances, energy and maps can be traded, and treaty partners gain from commerce.
  - **Territory.** A side's land is the land nearer to its bases than to anyone else's, up to a limit.
    Units inside a partner's land annoy it.
  - **Charter breach.** Breaking a truce or treaty brings sanctions and a trust penalty.
- **Our current value:** meeting starts a 10-turn truce, then conflict (v0.25.3). Standings are shown
  (v0.25.9). Scouts head for unseen ground so sides meet (v0.27.8).
- **Now:** partial.
- **Left:** treaties and pacts, moods, the trust record, trade, territory, charter breach.
- **Tuning after test:** (v0.25.3) truce length 10 turns; (v0.27.8) scouts seek unseen ground because
  some sides never met.

## 18. Social settings and council

- **Testing baseline:**
  - **Rows.** Social settings come in four rows: **Rule, Trade, Ethos, Horizon**.
  - **Effects.** Each choice moves some of ten effects up or down:
    - economy, efficiency, support, order, growth;
    - harmony, industry, research, morale, covert.
  - **Transition cost.** Changing a setting has a transition cost.
  - **Council.** Once all sides are in contact, a council votes, with votes by population. A chair
    holds a veto. A council-wide mandate with 75% of the votes, after a late advance, wins the game.
- **Now:** missing. Faction traits already change the size limit, unit support and restlessness.
- **Left:** everything in this system.
- **Tuning after test:** nothing yet: not built.

## 19. Economy

- **Testing baseline:**
  - Each base's energy is split into coin (the reserve), mood and study by the side's budget.
    Distance from the capital wastes some of it.
  - The reserve pays upkeep, buys builds, funds trades and covert work.
  - Specialists add coin, mood or study.
- **Now:** partial. A base's energy (one per citizen plus its tiles) is split by the side's budget into
  coin (the reserve), mood and study in steps of 10 %, no share above the side's cap (60, moved by a
  faction's economy setting; v0.28.3); upkeep from the reserve (v0.27.5); buying (v0.26.5).
- **Left:** waste with distance from the capital, specialists adding coin, mood or study, trade, the cap
  from social settings (a hook now).
- **Tuning after test:** (v0.26.5) the AI buys only when the price is low and a reserve is left over;
  (v0.28.3) the AI may use mood up to the whole cap (smaller limits left riots above a quarter), and keeps
  coin up first when the reserve and income cannot cover the upkeep.

## 20. Exploration finds

- **Testing baseline:**
  - **Supply pods** give one of these:
    - energy (smaller early);
    - completion of a nearby build;
    - a map reveal;
    - resource marks;
    - a free vehicle;
    - an advance;
    - a nest of beasts;
    - a ground rise;
    - a growth bloom;
    - a gate that moves the unit.
  - **Elder stones** give one morale level per unit, rarely used up, and full recovery.
  - **Landmark regions** give yield bonuses, mostly lost if their height is changed.
- **Now:** partial. Ruins with three finds (v0.26.6). Elder stones yield and refuse bases (v0.27.0).
  Landmarks read in zip mode.
- **Left:** the full supply-pod set, nests, Elder stone visits, landmark regions in clean mode.
- **Tuning after test:** (v0.26.6) up to 10 ruins near the starts, finds fixed by tile.

## 21. Planet events

- **Testing baseline:**
  - **Event kinds:**
    - paired events that turn out well or badly depending on whether the base has a certain facility;
    - short yield swings;
    - resources found or lost;
    - storms that spoil one kind of work;
    - a volcano;
    - a communications blackout.
  - **When:** none early (earlier on harder levels), none at small bases or a side's only base. Good
    events skip the leaders and bad ones skip the trailers.
- **Our current value:** two events of our own, one turn in ten (v0.25.4; the third, a food loss, went
  when backlash came in v0.27.6).
- **Now:** partial.
- **Left:** facility-gated pairs, yield swings, resources found or lost, storms, a volcano, a blackout,
  the timing and leader/trailer rules.
- **Tuning after test:** (v0.27.6) the food-loss event was removed so only pollution brings backlash.

## 22. Computer sides (AI) and Auto

- **Testing baseline:** computer sides expand early, guard their bases, work tiles, research, trade,
  and enter conflict by mood. On the easiest level they wait for the player before starting a
  project. Auto plays the player's side with the same logic.
- **Now:** partial (v0.24.4–v0.27.8). Every new system comes with its AI and Auto use in the same
  build. v0.27.8: a settler pod that has roamed three turns founds at the best legal site within
  eight steps, else clears blight within eight, else (from six turns) joins the nearest own base
  with room, else stands down at nine; a side with two or more bases and no scout, with land
  unseen near its bases, builds one at once; pods keep two tiles off creatures and out of growth
  near them unless an armed unit stands with them, and armed units go to a threatened pod; a scout
  with nothing unseen about it heads for the nearest unseen ground within twelve steps.
- **Machine brain (v0.29.1; Robert's go 2026-12-06, from his F9 report at turn 208: 78 bases, about one worker for four bases, 1,400 riot turns, no study notice):**
  - **As in the original:** the machine factions and the player's governor decide with one set of rules. Each option (a build, an advance,
    a unit job) has a want, the highest want is taken, and a faction decides from what it knows: its own bases and units, ground it has
    explored, and rivals or creatures it can see now.
  - **Implemented:** one Ada module (`Brain`, the separate unit `ac-game-brain.adb`) picks the next build of a base (`Best_Build`),
    the next advance of a side (`Best_Research`) and the tile job of a worker (`Job_Score`). Auto, the machine sides, a base's
    "choose for me" and the player's Pick for me all call it, so no second chooser exists. Each option gets a fitness, an integer: a rule
    weight (the old priority order, kept as weights so a rule is a number that can be tuned) plus terms; the best fitness wins and a tie
    goes to the lower option. Information is gated: a creature counts only on a tile one of the side's own units or bases sees now
    (`Sees_Beast`) for the guard build, the Bulwark, the guard that stays at home and the escort. The AI buys a build only while it keeps
    50 energy or one turn's upkeep bill (a reserve under the bill sells a facility at random). The choosers keep the old rules as weights,
    so with the gate and the reserve off the picks are the old ones to the byte; the terms of the next step (workers, founding, mood,
    calming, defence, growth) came in v0.29.2.
  - **Implemented (v0.29.2):** the terms, each a rule weight or a gate: workers wanted = bases / 2, capped by the bases with land to improve (`Land_To_Improve`); new bases wait when a
    side is in unrest (one base in five rioting) or past its sprawl limit; Ring and Terraces wait in a base near a riot (`Near_Riot`); a base with no armed unit at home and a
    raid or a rival armed unit within two steps builds one (`Threat`); the AI mood budget reaches 70 and keeps its coin while the income is under the bill. `ac_check calm`
    pins riot turns under a cap and workers over floors on three long 7-side games.
  - **Tuning after test:** the numbers are the testing baseline (private, in the wiki pass); the table before and after goes in each release report.
- **Left:** trading, conflict by mood, waiting for the player on the easiest level, hunting creatures
  out, using the systems still to come. Raids and base takings still read a rival base's size and raid record from the state
  (the player sees a base's size only when it is seen); the pods' walk-off from creatures, a raid target's strength and the unit moves still read the state directly (they are
  not yet behind the gate).
- **Tuning after test:** v0.27.8 (pods out at turn 200 and 300 on three seeds: 9 to 20 before, 0 to 3
  after; pods a dozen turns old: 8 to 18 before, none after; creature cap by turn 51: 9 before, now
  at most 6).

## 23. Difficulty levels

- **Testing baseline:** six levels. They change:
  - content citizens;
  - the computer's build cost;
  - when events start;
  - a short research delay;
  - the sprawl limit;
  - small easy-level protections.
- **Now:** partial. The level sets the content citizens and the sprawl limit (v0.27.4) and the end of
  term (v0.28.1).
- **Left:** the computer's build cost, event timing, a research delay, easy-level protections.
- **Unclear:** the setup's default level differs from the core's own default; a started game passes its
  level through.
- **Tuning after test:** (v0.27.5) up to 10 % of facilities sold is accepted at the hardest level as its
  cost.

## 24. Victory, score and end of term

- **Testing baseline:**
  - **Ways to win:**
    - **Unification:** every rival base joined to you, by capture or alliance;
    - the council-wide mandate (system 18);
    - a **buy-out win:** a reserve big enough to buy every rival base;
    - the final great project.
  - **Score** counts citizens, advances, projects and commerce, plus a win bonus that is bigger for an
    early win.
- **Now:** partial. Done in v0.28.1: the term ends at the retire year (turn 2 x year) and the best score wins (tie: citizens, then slot); a
  side that holds every base while the rest hold none wins by unification (the setup's `win_conquest` flag); a side with no bases and no pods
  is eliminated; a win window and a loss window with the final standings; Auto stops on it; save and load carry the end. Score is citizens +
  2 per advance + 3 per project + commerce (energy / 20) + a win bonus (25 at term end; 50 + half the turns left for unification).
- **Left:** council mandate, buy-out win, the final great project; Unification has not yet happened in
  a 300-turn Auto game.
- **Tuning after test:** all three M1 seeds ended by score, none by unification (the sides rarely capture every base), so the unification
  bonus and rule stay as the baseline until the war systems (37) change that; the bonus numbers are still TESTING BASELINE.

## 25. Save and load

- **Testing baseline (ours):** a save is the seed, the setup and the action log. Load replays it and
  checks the state hash. There is one browser slot and a file download.
- **Now:** done in v0.28.0, by a state dump rather than a replay: the blob holds the whole game (state, map, rules, faction file, start
  flow, lineup) behind a versioned, checksummed header, and a load gives the same state hash and the same play (3 seeds x 2 levels at turns
  1, 51, 150 and 300; native = wasm). The browser keeps an autosave after every turn and a manual slot in localStorage, and downloads or
  uploads a file. The replay still exists as the old check.
- **Left:** nothing for this system.
- **Tuning after test:** (v0.28.0) the Load button waits for the engine only where needed; the save
  tests set a longer term after v0.28.1 so they can play past the usual end.

## 26. Sea, air and covert units

- **Testing baseline:**
  - Sea bases, transports and sea growth.
  - Air units with range limits.
  - **Covert teams** that copy an advance, disrupt a build, or win a base over by persuasion. There is
    no plague, no poison and no action against people.
- **Now:** missing (sea creatures exist, v0.27.7).
- **Left:** everything in this system.
- **Tuning after test:** nothing yet: not built.

## 27. Menus

- **Testing baseline:**
  - A **Menu** button on the console opens a vertical strip of nine headings: Game, HQ, Network, Map, Action, Terraform,
    Scenario, Edit Map, Help. Each heading opens a dropdown with every command of that area and its keyboard shortcut.
  - Game holds the preferences, save, load, resign, new game and quit; HQ the overview windows (society, research, workshop,
    library, energy, bases, projects, military, score, comms); Network the multiplayer commands; Map the view (zoom steps, grids,
    names, landmarks, find a base, center); Action the unit orders; Terraform the worker jobs and their automation; Scenario and
    Edit Map the editors; Help the topic library, the tours, about and version.
  - A simple/detailed toggle trims the Map, Action and Terraform dropdowns.
- **Now (v0.29.3):** all nine headings and every entry (197, plus 6 of ours: Rules, Yields, Clean Blight, Stop Work, Save Report,
  Scan). The 39 entries backed by a feature are enabled; the other 164 are greyed with "Not in yet" (Robert, 2026-12-07: "Even if they
  are just implemented greyed out for now"). Shortcuts are shown as in the baseline; only those that clash with neither our keys
  (B, C, H, Y, F9) nor the browser's (Ctrl+W, Ctrl+Q, Ctrl+Shift+Q, Ctrl+F4, F12) are bound. The start screen opens Resume Game
  (the load window) and Credits; Scenarios and Multiplayer say "Not in yet". F9 has `custom.menus` with the last 50 menu clicks.
- **Left:** the 164 greyed entries arrive with their systems; the simple/detailed toggle; hiding entries a unit cannot do now.
- **Tuning after test:** the dropdown look (Robert's side-by-side with the target, `docs/ui-target/README.md`).

## Implementation path

Step numbers are fixed IDs. Milestones set the order. Every step is one small build that changes
something you can see in play. Each step brings:
- its native check;
- a 300-turn Auto run on three seeds in Chromium, Firefox and WebKit (one after another);
- native = wasm hashes.

Step 14 is the help for weak starts (system 2, Start and founding; done v0.28.7). It is not the system
"14. Great projects", which is built by steps 32, 38 and 39.

No hour estimates have been made for these steps yet. Each step is sized when it is picked up.

### M1: feels like the original, single player, Auto plays to a win

**Done when** 300-turn Auto games reach a win screen on 3 seeds and save/load round-trips with the
state hash.

State on 2026-12-06 (v0.28.8): the done-when check passes (`m1_test`: 3 seeds end on the result window,
and a save and load of the end gives the same hash; at v0.28.7 seeds 7919 and 4242 were won and seed 1 lost).
Every game so far ended by score, none by Unification. Every M1 step is done; step 44, the calendar, was decided by Robert (one year per turn) and built in v0.28.8.

| Order | Step | Build | Visible in play |
|---|---|---|---|
| 1 | 1 | v0.26.8 F9 keeps Auto running (done) | Auto goes on behind the report dialog |
| 2 | 2 | Size limits with Dwelling Ring and High Terraces (done v0.26.9, v0.27.2) | bases stop at the limit; "needs a Dwelling Ring" note |
| 3 | 3 | Native growth bites: slow entry, defence in growth, works clear growth (done v0.27.1) | units bog down in growth; a "stuck" note |
| 4 | 11 | Idle settler pods rejoin a base or disband (done v0.27.8) | fewer wandering pods |
| 5 | 12 | Auto sends a new scout when it has none (done v0.27.8) | Auto keeps exploring |
| 6 | 13 | Turn notes and Auto events in the lower-right panel (done v0.27.9) | the empty panel fills |
| 7 | 16 | Save and load (done v0.28.0) | Save and Load buttons, autosave, a save file |
| 8 | 15 | Growth store, food use and starving (done v0.27.3) | hungry bases shrink |
| 9 | 7 | Unrest, sprawl, riots, Lantern Hall (done v0.27.4; order from units and a riot marker left) | production stops in a riot |
| 10 | 8 | Upkeep and the energy budget (done v0.27.5, v0.28.3) | energy income and upkeep shown; a Budget window |
| 11 | 9 | Unit support from the home base (done v0.27.5) | disbanded units |
| 12 | 17 | Terrain movement and zones of control (done v0.28.2) | slow rough ground; no slipping past rivals |
| 13 | 18 | Workers and Dirt Roads (done v0.28.4) | worker unit; roads; Timber Belt and Beacon Mast |
| 14 | 5 | Basic wild life: creatures wake in growth, contests, pressure on bases, glow seeds (done v0.27.7; art is a placeholder) | creatures on the map |
| 15 | 10 | Pollution and planet backlash (done v0.27.6) | blight near dirty bases; growth spreads |
| 16 | 20 | Research cost and a study panel (done v0.28.5) | cost and turns shown |
| 17 | 22 | Facilities, first wave (done v0.28.6) | new builds |
| 18 | 14 (weak starts) | Help for weak starts (done v0.28.7: a poor start site lands with extra settler pods; Auto and the AI see the same ages) | fewer stalled sides |
| 19 | 37a | Score win at the end of term, and Unification by capture (done v0.28.1) | a win screen |
| 20 | 44 | Calendar: one year per turn (Robert's choice, done v0.28.8) | year = turn |

### M2: depth (does not start without Robert's go)

- Step 4: growth advances.
- Step 6: spires and peak season.
- Step 19: Seed Growth by workers (Timber Belt, Beacon Mast and Burn Back came in v0.28.4).
- Step 21: research tree, first wave.
- Step 23: specialists, Flourishing (the mood budget came in v0.28.3).
- Step 24: social settings.
- Step 25: taming and breeding.
- Step 26: morale levels.
- Step 27: rounds, wear and repair.
- Step 28: unit design.
- Step 29: ranged support and the spitter.
- Step 30: diplomacy, trust record, territory.
- Step 31: trade and commerce.
- Step 32: great projects, first wave.
- The rest of step 37: council mandate and buy-out win.

### M3: breadth (does not start without Robert's go)

- Step 33: planet events, full set.
- Step 34: supply pods and Elder stone visits.
- Step 35: landmark regions in clean mode.
- Step 36: council and votes.
- Step 38: full tree, facilities and projects.
- Step 39: the final project win.
- Step 40: difficulty in full.
- Step 41: sea.
- Step 42: air.
- Step 43: covert teams.

## Open for Robert

Each item has a default that holds until Robert decides:
- **Numbers:** baseline numbers in the public doc, or kept in a private baseline? (Default: private.)
- **M1 scope:** the scope and order above. (Default: as listed.)
- **Calendar:** one year per turn (Robert, 2026-12-06; done v0.28.8).
- **Growth and sight:** does growth hide units? (Default: no.)
- **Small bases:** can wild life empty a size-1 base? (Default: no.)
