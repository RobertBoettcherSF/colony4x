# Colony4X design target

Status: written 2026-12-05 against `ac/` v0.26.8, revised the same day after a review against our
values. This is the whole game we are building toward, one system at a time, with the order of small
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
| 2 | Start and founding | partial | queued fix |
| 3 | Growth and size limits | partial | 2, 15 |
| 4 | Tiles and yields | partial | 4, 19 |
| 5 | Native growth | partial | 3, 4 |
| 6 | Wild life | missing | 5, 6, 25 |
| 7 | Unrest | missing | 7, 23 |
| 8 | Upkeep and unit support | missing | 8, 9 |
| 9 | Pollution and planet backlash | missing | 10 |
| 10 | Terrain movement and zones of control | missing | 17 |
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
| 24 | Victory, score and end of term | partial (end of term and unification, v0.28.1) | 37, 39 |
| 25 | Save and load | done (v0.28.0) | 16 |
| 26 | Sea, air and covert units | missing | 41, 42, 43 |

Count: 26 systems, **0 done, 17 partial, 9 missing**.

## 1. Turn flow and calendar

- **Testing baseline:**
  - The turn ends by itself once no unit can move. There are no pop-ups between turns.
  - The view does not follow a moving unit.
  - The colony year moves on as turns pass.
  - The term ends at a last turn (later on easier levels), with an early warning.
  - Inside a base, a turn runs food, production, growth, support, energy.
- **Our current value:** two turns per colony year. Automatic end of turn (v0.24.2). End of term by
  level.
- **Unclear:** whether the automatic end of turn is an option. Black-box: look for it in the
  preferences.
- **Tuning after test:**

## 2. Start and founding

- **Testing baseline:**
  - Each side lands with a settler pod and a scout. At the easiest level the first base founds itself.
  - A base can't be founded on an Elder stone.
  - Our own rule (Robert): a new base needs one empty tile around it.
- **Now:** partial. Start rules (v0.24.1, v0.24.3) and the one-tile gap (v0.26.7) are in. `Do_Found`
  does not yet refuse an Elder stone tile; that fix is queued.
- **Housekeeping (low priority):** rename the `LM_*` landmark identifiers in `ac/src/ac-map.ads` to
  neutral names.
- **Tuning after test:** (v0.26.7) one-tile gap between bases, Robert's rule.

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
- **Our current value:**
  - flat size cap 12;
  - store 10 + 8 × size;
  - citizens eat 1 food;
  - no starving;
  - pods wait for size 2.
- **Unclear:** the store and note behaviour at the limit. Black-box: grow a base to its limit and
  watch it for 5 turns.
- **Tuning after test:**

## 4. Tiles and yields

- **Testing baseline:**
  - Rain gives food, rock gives minerals, rivers and height give energy, and bonus tiles give more.
  - Early on, a tile's yield is capped until certain advances. The base tile and bonus tiles are
    exempt.
  - A base works its own tile plus one tile per citizen.
  - Elder stones give food, minerals and energy on any ground. Landmark regions add a resource.
- **Our current value:**
  - at most 2 of each per tile until the advances (v0.25.0);
  - one worked neighbour per size, in a ring of 8.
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
- **Now:** partial.
  - Growth is on the map (v0.24.6) and yields nothing.
  - Every step costs 1 move, growth included.
  - There is no combat effect.
  - Field works can raise food on a growth tile without clearing it. That goes against the baseline
    and is fixed in step 3.
- **Unclear:** whether growth hides units. Black-box: a rival unit in growth at 1, 2 and 3 tiles from
  a scout.
- **Tuning after test:**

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
- **Now:** missing. The native-life map setting already scales growth cover.
- **Unclear:**
  - The brood level of new beasts over time.
  - How beasts pick targets.
  - Whether they can empty a size-1 base.
  - Black-box: meet wild life early, mid and late game; leave a small base unguarded near growth.
- **Tuning after test:**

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
- **Now:** missing. Mood is always 0.
- **Tuning after test:**

## 8. Upkeep and unit support

- **Testing baseline:**
  - **Upkeep.** Facilities cost energy each turn, paid from the reserve. If the reserve runs short, a
    facility is sold. Facilities given by projects are free.
  - **Support.** Every unit has a home base. A base supports a few units for free, depending on the
    support setting. Each further unit costs minerals from its home base. If the base can't pay, a
    unit is sent home for good (disbanded).
- **Now:** missing. Facilities and units cost nothing after they are built. Energy comes from founding,
  raids and ruins and is spent on buying (v0.26.5).
- **Tuning after test:**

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
- **Now:** missing. Our "spore bloom" planet event (v0.25.4) stands in for it and goes when backlash
  lands.
- **Tuning after test:**

## 10. Terrain movement and zones of control

- **Testing baseline:**
  - Rocky land and forest are slow to enter. Moving along a river or a road is fast.
  - A unit can always enter a friendly base.
  - **Zones of control.** Every land unit holds a zone of control around it. A unit next to a
    non-friendly unit may not slip to another tile next to one, unless a friendly base or unit is
    there. Wild units and truce partners hold zones too.
  - A slowed unit keeps at least one move.
- **Now:** missing. Every step costs 1 move.
- **Tuning after test:**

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
- **Now:** partial. Bases buy field works (+1 food, v0.25.8) and mine works (+1 minerals, v0.26.0)
  with production. There are no workers yet.
- **Tuning after test:** (v0.25.8, v0.26.0) works are bought with base production until workers exist.

## 12. Research

- **Testing baseline:**
  - A deep tree of advances in four directions (explore, build, defend, discover). The player can steer
    by direction instead of picking each advance.
  - Cost grows with advances known and with level, eases slowly over time, and is lower for a side
    that is behind the leader. Map size scales it.
  - Research comes from the energy share set to study.
- **Our current value:** ten advances; cost 10 + 8 × advances known (v0.24.9).
- **Tuning after test:**

## 13. Facilities

- **Testing baseline:**
  - Many facilities, one of each per base, most with upkeep:
    - housing (system 3);
    - Nursery, Lantern Halls, labs, vaults, a defence wall, a command post;
    - forestry and preserves against pollution;
    - orbital ones.
  - Buying a build costs energy, more for projects, more again when little is stored.
- **Our current value:** Greenhouse Ring and Study Hall, cost 30 each (v0.25.2); our own buying rule
  (v0.26.5).
- **Tuning after test:**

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
- **Tuning after test:**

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
- **Now:** partial. Settler pod, scout, rover (v0.24.9). No designs.
- **Tuning after test:**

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
  - rover 2, others 1, +1 on own base (v0.25.3);
  - veterans (v0.26.4);
  - small bases change hands (v0.26.1).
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
  (v0.25.9).
- **Tuning after test:** (v0.25.3) truce length 10 turns.

## 18. Social settings and council

- **Testing baseline:**
  - **Rows.** Social settings come in four rows: **Rule, Trade, Ethos, Horizon**.
  - **Effects.** Each choice moves some of ten effects up or down:
    - economy, efficiency, support, order, growth;
    - harmony, industry, research, morale, covert.
  - **Transition cost.** Changing a setting has a transition cost.
  - **Council.** Once all sides are in contact, a council votes, with votes by population. A chair
    holds a veto. A council-wide mandate with 75% of the votes, after a late advance, wins the game.
- **Now:** missing.
- **Tuning after test:**

## 19. Economy

- **Testing baseline:**
  - Each base's energy is split into coin (the reserve), mood and study by the side's budget.
    Distance from the capital wastes some of it.
  - The reserve pays upkeep, buys builds, funds trades and covert work.
  - Specialists add coin, mood or study.
- **Now:** partial. The reserve and buying are in (v0.26.5). Base energy goes to study only.
- **Tuning after test:**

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
- **Now:** partial. Ruins with three finds (v0.26.6). Elder stones yield. Landmarks read in zip mode.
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
- **Our current value:** three events of our own, one turn in ten (v0.25.4).
- **Tuning after test:**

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
- **Now:** partial. The level is chosen at setup and sets the end of term only.
- **Tuning after test:**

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
  Not yet: council mandate, buy-out win, the final great project.
- **Tuning after test:** all three M1 seeds ended by score, none by unification (the sides rarely capture every base), so the unification
  bonus and rule stay as the baseline until the war systems (37) change that; the bonus numbers are still TESTING BASELINE.

## 25. Save and load

- **Testing baseline (ours):** a save is the seed, the setup and the action log. Load replays it and
  checks the state hash. There is one browser slot and a file download.
- **Now:** done in v0.28.0, by a state dump rather than a replay: the blob holds the whole game (state, map, rules, faction file, start
  flow, lineup) behind a versioned, checksummed header, and a load gives the same state hash and the same play (3 seeds x 2 levels at turns
  1, 51, 150 and 300; native = wasm). The browser keeps an autosave after every turn and a manual slot in localStorage, and downloads or
  uploads a file. The replay still exists as the old check.
- **Tuning after test:** none yet beyond the build notes in the changelog.

## 26. Sea, air and covert units

- **Testing baseline:**
  - Sea bases, transports and sea growth.
  - Air units with range limits.
  - **Covert teams** that copy an advance, disrupt a build, or win a base over by persuasion. There is
    no plague, no poison and no action against people.
- **Now:** missing.
- **Tuning after test:**

## Implementation path

Step numbers are fixed IDs. Milestones set the order. Every step is one small build that changes
something you can see in play. Each step brings:
- its native check;
- a 300-turn Auto run on three seeds in Chromium, Firefox and WebKit (one after another);
- native = wasm hashes.

No hour estimates have been made for these steps yet. Each step is sized when it is picked up.

### M1: feels like the original, single player, Auto plays to a win

**Done when** 300-turn Auto games reach a win screen on 3 seeds and save/load round-trips with the
state hash.

| Order | Step | Build | Visible in play |
|---|---|---|---|
| 1 | 1 | v0.26.8 F9 keeps Auto running (done) | Auto goes on behind the report dialog |
| 2 | 2 | Size limits with Dwelling Ring and High Terraces | bases stop at the limit; "needs a Dwelling Ring" note |
| 3 | 3 | Native growth bites: slow entry, defence in growth, works clear growth (early because Robert raised it) | units bog down in growth; a "stuck" note |
| 4 | 11 | Idle settler pods rejoin a base or disband (done v0.27.8) | fewer wandering pods |
| 5 | 12 | Auto sends a new scout when it has none (done v0.27.8) | Auto keeps exploring |
| 6 | 13 | Turn notes and Auto events in the lower-right panel (done v0.27.9) | the empty panel fills |
| 7 | 16 | Save and load (done v0.28.0) | Save and Load buttons, autosave, a save file |
| 8 | 15 | Growth store, food use and starving | hungry bases shrink |
| 9 | 7 | Unrest, sprawl, riots, Lantern Hall, order from units | riot marker; production stops |
| 10 | 8 | Upkeep and a coin/study budget | energy income and upkeep shown |
| 11 | 9 | Unit support from the home base | "supports n"; disbanded units |
| 12 | 17 | Terrain movement and zones of control | slow rough ground; no slipping past rivals |
| 13 | 18 | Workers and Dirt Roads | worker unit; faster roads |
| 14 | 5 | Basic wild life: beasts wake in growth, contests, pressure on bases, glow seeds | beasts on the map |
| 15 | 10 | Pollution and planet backlash | pollution in the base view; blooms near dirty bases |
| 16 | 20 | Research cost and a study panel | cost and turns shown |
| 17 | 22 | Facilities, first wave | new builds |
| 18 | 14 | Help for weak starts | fewer stalled sides |
| 19 | 37a | Score win at the end of term, and Unification by capture (done v0.28.1) | a win screen |
| 20 | 44 | Calendar, once Robert decides | year per Robert's choice |

### M2: depth (does not start without Robert's go)

- Step 4: growth advances.
- Step 6: spires and peak season.
- Step 19: Timber Belt, Beacon Mast, Burn Back and Seed Growth by workers.
- Step 21: research tree, first wave.
- Step 23: specialists, mood budget, Flourishing.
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
- **Calendar:** two turns per year. (Default: unchanged.)
- **Growth and sight:** does growth hide units? (Default: no.)
- **Small bases:** can wild life empty a size-1 base? (Default: no.)
