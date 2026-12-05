# Colony4X design target

Status: written 2026-12-05 against `ac/` v0.26.8. This is the whole game we are building toward, one
system at a time, with the order of small builds that gets us there.

**Method (Robert, 2026-12-05):**
1. Write each system down the way the classic game this genre grew from plays it.
2. Build it that way.
3. After testing, decide what to change so it plays better.

So every system below describes the **baseline behaviour** first: rules, thresholds and formulas as
behaviour, in our own words. Each one has a **Tuning after test** line, empty for now. Every later
change is logged there against the baseline, with the test that justified it.

Rules that still hold:
- All names, words and pictures in this repo are ours ([`CLEAN-ROOM-AUDIT.md`](CLEAN-ROOM-AUDIT.md)).
- Behaviour is checked as behaviour only (S-014; see [`ROADMAP.md`](ROADMAP.md)).
- Where the public descriptions are unclear, the system says so and names a black-box test.

Status words, checked against the code in `ac/src` and the [`CHANGELOG`](../CHANGELOG.md):
**done** (the baseline is in the game), **partial** (some of it is in), **missing** (not in the game).

Integer conventions:
- A unit's moves are kept in thirds ("steps": 1 move = 3 steps).
- Combat strengths are kept in eighths (+12.5 % = +1/8).
- Our single fight roll stays: the attacker wins with chance A / (A + D).

## Summary

| # | System | Status | Lands in step |
|---|---|---|---|
| 1 | Turn flow and calendar | partial | 1, 44 |
| 2 | Start and founding | done | — |
| 3 | Growth and size limits | partial | 2, 15 |
| 4 | Tiles and yields | partial | 4, 19 |
| 5 | Native growth (the red ground cover) | partial | 3, 4 |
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
| 24 | Victory, score and end of term | partial | 37, 39 |
| 25 | Save and load | missing | 16 |
| 26 | Sea, air and covert units | missing | 41, 42, 43 |

Count: 26 systems, **1 done, 16 partial, 9 missing**.

## 1. Turn flow and calendar

- **Baseline:**
  - The turn ends by itself once no unit has a move left. There are no pop-ups between turns.
  - The view does not follow a moving unit.
  - The colony calendar goes up **one year per turn**.
  - The term ends at a fixed last turn (later on the easier levels than on the harder ones), with a
    warning 20 turns before.
  - Inside a base, a turn runs in this order: food, then production, then growth or starvation, then
    support, then energy.
- **Now:**
  - Automatic end of turn (v0.24.2) and the term end per level are in.
  - The calendar runs **two turns per year**, which differs from the baseline. That is a question for
    Robert, and the baseline is the default.
- **Unclear:** whether the automatic end of turn is an option. Black-box: look for it in the
  preferences.
- **Tuning after test:**

## 2. Start and founding

- **Baseline:**
  - Each side lands with a settler pod and a scout. At the easiest level the first base founds itself
    and one scout is left (our exp01).
  - A base can't be founded on a standing stone.
  - Our own rule (Robert): a new base needs one empty tile around it.
- **Now:** done (v0.24.1, v0.24.3, v0.26.7). The survey-first start option is still open in
  ROADMAP item 1.
- **Tuning after test:** (v0.26.7) one-tile gap between bases, Robert's rule.

## 3. Growth and size limits

- **Baseline:**
  - A base holds at most **7** citizens. A housing facility raises that by 7 (to 14), and a second,
    later housing facility, which needs the first, removes the limit. One great project gives every
    base +2.
  - At the limit, food fills the store but the base does not grow, and a notice names the facility it
    needs.
  - Food store for the next citizen = (size + 1) × (10 − growth rating). Each citizen eats 2 food.
  - A full store with no deficit gives +1 size. An empty store with a deficit costs 1 size. A base
    changes by at most 1 size a turn.
  - Growth rating:
    - each point from +1 to +5 shrinks the store by a tenth;
    - −3 stops growth;
    - +6, or a growth project, makes a base grow every turn while it has 2 or more spare food.
  - A nursery facility gives its base +2 growth rating.
  - A settler pod costs 1 size. Building one at size 1 removes the base, except on the easiest level.
- **Now:**
  - Growth from tile food is in (v0.25.0), with our own pace: store 10 + 8 × size, citizens eat 1, no
    starvation.
  - The size cap is a flat 12, and no facility or advance raises it.
  - Pods wait for size 2.
- **Unclear:**
  - The exact notice and store behaviour at the limit. Black-box: grow a base to its limit and watch
    the store and notices for 5 turns.
  - Black-box: build a pod at size 1 on level 2.
- **Tuning after test:**

## 4. Tiles and yields

- **Baseline:**
  - Food from rain, minerals from rock, energy from rivers and height. Bonus tiles add more.
  - Until mid-game advances, a tile gives at most 2 of each. The base tile and bonus tiles are exempt.
  - A base works its own tile plus one tile per citizen, within its radius.
  - Standing stones give 2/2/2 on any ground. Landmark regions add 1 of a resource per tile.
- **Now:** partial. Yields, the 2-cap and the base view are in (v0.25.0). The working radius is our
  ring of 8. Bigger radii come with step 19.
- **Tuning after test:** (v0.25.0) a base works one neighbour per size, our pace.

## 5. Native growth

- **Baseline:**
  - **Movement.**
    - Entering a growth tile costs a normal unit 3 moves.
    - With fewer than 3 moves left, it gets one try with chance moves-left / 3, and the try uses all
      its moves either way.
    - A unit can always step into growth that holds a friendly unit or base.
    - Workers always get in.
    - Wild life moves through growth as if on a road.
    - Roads and rivers override the growth cost.
  - **Combat.**
    - A normal unit defending in growth gets +50 % against another side's units, but no bonus against
      wild life.
    - Wild life gets +100 % in growth.
    - A unit can't retreat into growth.
  - **Yields.**
    - Growth gives nothing at first. Growth advances add +1 food (two advances), +1 minerals (three)
      and +1 energy (three).
    - A negative Harmony setting subtracts from growth yields, and growth food needs Harmony 0 or
      more.
    - Improvements and bonus resources on growth count for nothing.
  - **Clearing and planting.** A worker clears growth in 6 turns. Planting growth needs a later
    advance.
  - **Spread.** Growth spreads through planet backlash (system 9) and from growth spires (system 6).
    It never spreads onto a base tile.
- **Now:** partial.
  - Growth is on the map (v0.24.6) and gives 0/0/0.
  - Every step costs 1 move, growth included (`Do_Move`).
  - There is no combat modifier and no growth advance.
  - Field works can raise food on a growth tile without clearing it, which goes against the baseline.
- **Unclear:** whether growth hides units from sight. Black-box: a rival unit in growth at 1, 2 and
  3 tiles from our scout.
- **Tuning after test:**

## 6. Wild life

- **Baseline:**
  - **Who.** The planet itself controls a wild side:
    - land beasts;
    - a ranged spitter that fires 2 tiles and can wreck improvements;
    - growth spires that never move, block the way, and seed growth nearby (stronger with more growth
      around them, +50 % when attacked);
    - sea beasts that can carry land beasts;
    - rare flyers.
  - **Brood levels.** Seven levels, each +12.5 % in a fight. Killing a beast pays 10 energy per
    level.
  - **Mind-force fights.** Weapons and armour don't count. On land the attacker counts 3 and the
    defender 2; at sea or in the air it is 1 against 1. Morale or brood level adds 12.5 % per level,
    and the attacker's Harmony adds or takes 10 % per point. Wild life gets +100 % in growth.
  - **Early grace.** Wild life fights at reduced strength in the field for the first 15 turns, and
    against bases for the first 50.
  - **Spawning.**
    - A unit that enters an empty growth tile not next to a base or sensor wakes a beast with chance
      1 in 3; 1 in 9 with a river, 1 in 27 with a road; less at sea. The unit is stopped but spends
      no moves.
    - Pollution backlash spawns beasts too (system 9).
    - Some supply pods are infested.
    - The planet sends more beasts against sides that pollute, run low Harmony or commit atrocities.
    - The native-life map setting scales all of this.
  - **Peak season.** Every 80 turns, for 20 turns (the first at turn 90), wild life gets +1 brood
    level and pollution counts double.
  - **Taming.** With Harmony +1 or more, wild beasts can be captured, more often at +2 and +3, and
    Harmony caps how many a side may keep. Tamed beasts on growth need no support. Wild life doesn't
    usually attack tamed beasts.
  - **Breeding.** Sides can later breed their own beasts, and some facilities and projects add brood
    levels.
  - **Bases.** When the last defender of a base falls, the base loses 1 size.
- **Now:** missing. The native-life map setting already scales growth cover (v0.2x generator).
- **Unclear:**
  - The brood level of new wild beasts over time.
  - How wild life picks targets.
  - Whether a wild attack can wipe out a size-1 base.
  - Black-box: meet wild life at turns ~10, ~60 and ~120 and note levels and moves; leave a size-1
    base empty near growth.
- **Tuning after test:**

## 7. Unrest

- **Baseline:**
  - **Content citizens.** In each base the first 6 citizens are content at the easiest level, one
    fewer per level up (1 at the hardest). Citizens beyond that start restless.
  - **Sprawl.** A side's council can run (8 − level) × (4 + efficiency) × map-size factor / 2 bases.
    The factor is 1 on a standard map, below 1 on smaller maps and above 1 on larger ones. Each base
    beyond that adds one restless citizen, spread across the side's bases. Founding past the limit
    gets a warning.
  - **Captured bases** have extra restless citizens for about 50 turns.
  - **Riot.** When restless citizens outnumber inspired ones, the base riots. It still eats and pays
    upkeep, but its production is lost.
  - **Calming:**
    - a recreation hall: −2 restless;
    - a second hall, built after the first: −2 more and +50 % mood;
    - armed units at home act as police, 1–3 by the police setting (doubled at the top setting).
      Low settings make units away from home cause unrest instead;
    - mood spending: every 2 energy turns a content citizen inspired, or a restless one content;
    - specialists (citizens off the tiles);
    - projects.
  - **Golden age.** A base of size 3 or more with no restless citizens and at least as many inspired
    as the rest gets +1 economy and +2 growth.
- **Now:** missing. Mood is always 0 (`Refresh_Yields`).
- **Tuning after test:**

## 8. Upkeep and unit support

- **Baseline:**
  - **Upkeep.** Most facilities cost 1–4 energy a turn, paid from the reserve after all bases have
    paid in. If the reserve is short, facilities are sold at random until the bill is met. Facilities
    given by projects are free.
  - **Support.** Every unit has a home base. A base supports a few units free (2 at the neutral
    setting, 1–4 across settings). Each further unit costs 1 mineral a turn from its home base. If the
    base can't pay, a unit is disbanded.
- **Now:** missing. Facilities and units cost nothing after they are built. Energy only comes from
  founding, raids and ruins, and is spent on buying (v0.26.5).
- **Tuning after test:**

## 9. Pollution and planet backlash

- **Baseline:**
  - **Chance.** Each base has a pollution chance per turn:
    - Start with the base's improvements: worked ones count twice, heavy works count extra, each
      forest takes one off. Divide this by 8.
    - Add the minerals the base produced this turn.
    - Take off the side's **clean allowance**: 16, plus 1 for every backlash the side has had, plus 1
      for every forestry or preserve facility it built after its first backlash. The allowance never
      shrinks.
    - Divide by 1 + the base's clean facilities.
    - Multiply by the number of advances known × a level factor (3 on the four easier levels, 5 on
      the two hardest) × (3 − Harmony, at least 1) × the native-life setting (1–3), then divide by
      300.
    - Peak season doubles it, and atrocities add to it.
  - **Backlash.** When the roll hits, growth blooms around the base, wiping improvements under it, and
    wild life spawns. Each backlash raises the clean allowance by 1.
- **Now:** missing. Our planet events (v0.25.4) include a random "spore bloom" that halves a base's
  food. It is a stand-in and goes away when backlash lands.
- **Tuning after test:**

## 10. Terrain movement and zones of control

- **Baseline:**
  - Rocky land and forest cost 2 moves. Moving along a river, or from road to road, costs 1/3 move.
    Growth is covered in system 5.
  - A unit can always enter a friendly base.
  - Every land unit holds a zone of control over the tiles around it. A unit standing next to a
    non-friendly unit may not step to another tile next to one, unless that tile holds a friendly base
    or unit. Wild units and truce partners hold zones too.
  - A slowed unit always keeps at least 1 move.
- **Now:** missing. Every step costs 1 move.
- **Tuning after test:**

## 11. Terrain improvement

- **Baseline:**
  - Workers change tiles over several turns:
    - farms, mines, roads and forests;
    - solar collectors, sensors, bunkers and airbases;
    - rain makers, deep heat drills and mirrors;
    - levelling and raising or lowering land;
    - clearing and planting growth.
  - Improvements add yield, and some add pollution.
  - Forests spread slowly and reduce pollution.
  - Roads speed movement and make spawns rarer.
  - Sensors stop spawns nearby and add sight and defence.
- **Now:** partial. Bases can spend production on field works (+1 food, v0.25.8) and mine works
  (+1 minerals, v0.26.0) on a worked tile. There are no workers, roads, forests or sensors.
- **Tuning after test:** (v0.25.8, v0.26.0) works are bought with base production until workers exist.

## 12. Research

- **Baseline:**
  - About 80 advances in four directions (explore, build, conquer, discover). The player may choose
    to steer only by direction.
  - Cost per advance is roughly (advances known + 1) × a per-level factor. The factor is 8 + 4 ×
    level, limited by how many advances you know; computer sides use their own factor. A slowly
    growing extra depends on advances known compared with the turn number. A side behind the leader
    gets up to 30 % off. Map size scales the cost.
  - Research points come from the energy share set to study.
- **Now:** partial. Ten advances of our own with prerequisites (v0.24.9). Cost is 10 + 8 × known.
- **Unclear:** parts of the cost formula. Black-box: time the first 5 advances at the easiest level.
- **Tuning after test:**

## 13. Facilities

- **Baseline:**
  - About 45 facilities, one of each per base, most with upkeep:
    - housing (system 3);
    - nursery, recreation halls, labs, vaults, defence walls and command posts;
    - forestry and preserves (pollution);
    - orbital ones.
  - Buying a build costs about 2 energy per missing mineral for a facility, more for a project, and
    a rising price for units, doubled when almost nothing is stored.
- **Now:** partial. Greenhouse Ring and Study Hall (v0.25.2) and our own buying rule (v0.26.5).
- **Tuning after test:**

## 14. Great projects

- **Baseline:**
  - One of each per world, at a high cost, with side-wide effects.
  - Others race for them, and whoever finishes first gets it.
  - Examples of the kinds of effect:
    - +2 size limit for every base;
    - all bases grow every turn;
    - every new base starts at size 3;
    - growth counts as road for you;
    - +1 brood level for bred beasts.
  - The final project wins the game (system 24).
- **Now:** missing.
- **Tuning after test:**

## 15. Units and unit design

- **Baseline:**
  - Units are designed from a body (foot, fast ground, hover, sea, air), a weapon, armour, a power
    plant (sets hit points), and up to two abilities.
  - Cost = weapon × (armour + speed) × 10 / 2^(plant + 1), with:
    - a minimum cost;
    - half cost for speed 1;
    - sea and air rules;
    - +25 % per ability step;
    - extra cost when every value is above 1.
  - The first unit of a new design costs 50 % more and gets +1 morale.
  - Settler pods, scouts and workers are fixed designs.
- **Now:** partial. Settler pod, scout, rover (v0.24.9). No designs.
- **Tuning after test:**

## 16. Combat and morale

- **Baseline:**
  - Attack value comes from the weapon and defence value from the armour.
  - Combat effects add up within a group and multiply across groups.
  - Units fight rounds until one side runs out of hit points. Each round's hit chance is A / (A + D).
  - **Terrain:**
    - +50 % for a defender on rocky land or in forest;
    - +25 % for land defenders in a base;
    - +50 % for a growth defender against other sides.
  - **Damage and repair.** Damage slows units. Units repair at least 10 % a turn (fully in a base with
    the right facility, at most 80 % in the field), and fully at a standing stone.
  - **Retreat.** Faster units can retreat at 50 % damage.
  - **Artillery** fires 2 tiles.
  - **Morale.** Seven levels at +12.5 % each. Winners are often promoted (more likely when low), and
    the top level gets +1 move.
  - **Bases.** When a base's last defender dies, the base loses 1 size, and a land unit may then take
    it.
- **Now:** partial.
  - One roll per fight, rover 2 / others 1, +1 on own base (v0.25.3).
  - Veterans (v0.26.4).
  - Small bases can change hands (v0.26.1).
- **Tuning after test:** (v0.25.6) raids only by rovers on size 3+ bases, limited by a cool-down.

## 17. Contact, diplomacy and territory

- **Baseline:**
  - **States.** Sides meet and then talk: truce, treaty, pact, or vendetta (war).
  - **Moods.** Nine moods from warm to seething, shaped by:
    - social choices;
    - nearness;
    - strength;
    - past dealings;
    - integrity (how well a side keeps its word).
  - **Trade.** Advances, energy and maps can be traded, and commerce flows between treaty partners.
  - **Territory.** A side's land is the land nearer to its bases than to anyone else's, at most 7
    tiles from a base. Units inside a partner's land annoy it.
  - **Atrocities.** Breaking the colony charter brings sanctions and a war from everyone.
- **Now:** partial. Meeting starts a 10-turn truce, then war (v0.25.3). Standings are shown (v0.25.9).
- **Tuning after test:** (v0.25.3) truce length 10 turns.

## 18. Social settings and council

- **Baseline:**
  - **Social settings.** Four rows of choices: politics, economics, values, future society.
  - **Effects.** Each choice moves some of ten effects up or down on a −3..+3 scale:
    - economy, efficiency, support, police, growth;
    - harmony, industry, research, morale, covert.
  - **Upheaval.** Changing settings costs a short upheaval.
  - **Council.** Once every side is in contact, a council votes on proposals, with votes equal to
    total base size. A governor holds a veto. A supreme election with 75 % of the votes, after a late
    advance, wins the game.
- **Now:** missing.
- **Tuning after test:**

## 19. Economy

- **Baseline:**
  - Each base's energy is split into coin (the reserve), mood and study by the side's budget.
    Inefficiency grows with distance from the capital.
  - The reserve pays upkeep, buys builds, trades, and later pays for covert actions.
  - Specialists add coin, mood or study.
- **Now:** partial. The reserve and buying are in (v0.26.5). Base energy goes to study only.
- **Tuning after test:**

## 20. Exploration finds

- **Baseline:**
  - **Supply pods** on the map give one of these:
    - energy (25–200, smaller early);
    - completion of the nearest base's build;
    - map reveal within 5 tiles;
    - resource marks;
    - a free vehicle;
    - an advance;
    - an infestation of wild life;
    - a ground rise;
    - a growth bloom;
    - a gate that moves the unit.
  - **Standing stones**: a free morale level once per unit, rarely used up; full repair any time.
  - **Landmark regions** with yield bonuses. Changing their height removes most of the bonus.
- **Now:** partial. Ruins with three finds (v0.26.6). Standing stones give their yield. Landmarks are
  read in zip mode.
- **Tuning after test:** (v0.26.6) up to 10 ruins near the starts, finds fixed by tile.

## 21. Planet events

- **Baseline:**
  - **Event kinds:**
    - paired events that turn out well or badly depending on whether the base has a certain facility;
    - ±1 food, minerals or energy for 10 turns;
    - a resource found or lost;
    - storms that wreck one kind of improvement;
    - a volcano;
    - a 20-turn communications blackout;
    - rare disasters.
  - **When:** never before turn 75 − 10 × level, and not at bases of size 3 or less or at a side's
    only base. Good events skip the top three sides and bad ones skip the bottom three.
- **Now:** partial. Three events of our own, 1 in 10 per turn (v0.25.4).
- **Tuning after test:**

## 22. Computer sides (AI) and Auto

- **Baseline:** computer sides expand hard early, defend bases, terraform, research, trade and make
  war by mood. On the easiest level they can't start a project until the player knows its advance.
  Auto plays the player's side with the same logic.
- **Now:** partial. The AI and Auto found, explore, choose builds, research, fight, raid and buy
  (v0.24.4–v0.26.7). Every new system above must come with its AI and Auto use in the same build.
- **Tuning after test:**

## 23. Difficulty levels

- **Baseline:** six levels. They change:
  - the content citizens per base (6 down to 1);
  - the computer's production cost (130 % at the easiest, down from there);
  - when events start;
  - a short research delay at the start;
  - the sprawl limit;
  - the pod-at-size-1 rule;
  - a combat handicap for the computer at the easiest level.
- **Now:** partial. The level is chosen at setup and sets the end of term. Nothing in play uses it
  yet.
- **Tuning after test:**

## 24. Victory, score and end of term

- **Baseline:**
  - **Ways to win:**
    - conquest (all other sides gone or sworn to you);
    - council election (system 18);
    - economic, by cornering the energy market: a reserve big enough to buy every rival base;
    - the final great project, which can only start after another late project exists.
  - **Score:** 1 per citizen, 1 per advance, 25 per great project, plus commerce and a victory bonus
    that shrinks by 2 per turn.
  - **End of term:** the game ends at the last turn.
- **Now:** partial. Standings and score lines (v0.25.9) and the end-of-term year. There is no way to
  win yet.
- **Tuning after test:**

## 25. Save and load

- **Baseline (ours, needed for long games):** a save is the seed, the setup and the action log. Load
  replays the log and checks the state hash, which the engine already guarantees. There is one slot
  in the browser and a file download.
- **Now:** missing (the replay and hash exist).
- **Tuning after test:**

## 26. Sea, air and covert units

- **Baseline:**
  - Sea bases, transports and sea growth.
  - Air units with fuel limits.
  - Covert teams that steal, sabotage or take over bases for a price that rises with distance and
    size.
- **Now:** missing.
- **Tuning after test:**

## Implementation path

One small build per step. Every step changes something you can see in play: on the map, in the base
view, in a turn note or in the Auto summary. Every step brings its native check, a 300-turn Auto run
on three seeds in Chromium, Firefox and WebKit (one after another), and native = wasm hashes.

| Step | Build | Visible in play |
|---|---|---|
| 1 | v0.26.8 F9 keeps Auto running (shipped) | Auto goes on behind the report dialog |
| 2 | Size limits: cap 7, Habitat Block (+7), later Sky Habitat (no cap) | bases stop at 7; "needs a Habitat Block" note; size n/7 in the base view |
| 3 | Native growth bites: 3-move entry and chance try, +50 % defence, works clear growth | units bog down in growth; "stuck" note; moves in thirds |
| 4 | Growth advances: Growth Lore, Spore Craft, Bloom Tapping | growth tiles start to yield |
| 5 | Wild life wakes: beasts spawn from growth, mind-force fights, attacks on bases, pearls | beasts on the map; base size loss; energy from kills |
| 6 | Growth spires and peak season | spires seed growth; a season of stronger beasts |
| 7 | Unrest: restless citizens, sprawl limit, riots, Commons Hall, units as police | riot marker; production stops; warning before sprawl |
| 8 | Upkeep and a coin/study budget | energy +income −upkeep; facilities sold when broke |
| 9 | Unit support from the home base | "supports n (free 2)"; disbanded units |
| 10 | Pollution and planet backlash (replaces the spore-bloom event) | pollution % in the base view; growth blooms and beasts near dirty bases |
| 11 | Idle settler pods rejoin a base or disband | fewer wandering pods |
| 12 | Auto sends a new scout when it has none | Auto keeps exploring |
| 13 | Turn notes and Auto events in the lower-right panel | the empty panel fills |
| 14 | Help for weak starts | fewer stalled sides in seven-side games |
| 15 | Faithful growth: (size+1) × 10 store, 2 food per citizen, starvation | bases shrink when hungry |
| 16 | Save and load | Save/Load in the Game menu |
| 17 | Terrain movement (rocky, forest, river) and zones of control | slower rough ground; blocked slips past enemies |
| 18 | Workers and roads | worker unit; roads speed moves and calm spawns |
| 19 | Forests, sensors, clearing and planting growth by workers | new tile works on the map |
| 20 | Research cost formula and a study panel | cost and turns shown; catch-up for laggards |
| 21 | Research tree, first wave (about 25 advances) | more choices in the study panel |
| 22 | Facilities, first wave (nursery, defence wall, command post, coin vault, forestry) | new builds with their effects |
| 23 | Specialists, mood budget, golden age | citizens off the tiles; golden-age marker |
| 24 | Social settings (four rows, ten effects) | a settings screen; effects in numbers |
| 25 | Harmony effects: taming and breeding beasts | capture on a win; bred beasts |
| 26 | Seven morale levels | morale shown on units |
| 27 | Fights in rounds, hit points, repair, retreat | damage bars; healing |
| 28 | Unit design | design screen; first-of-a-kind cost |
| 29 | Artillery and the spitter | ranged fire |
| 30 | Diplomacy: treaty, pact, war, moods, integrity, territory | talks screen; borders on the map |
| 31 | Trade and commerce | swaps of advances and energy |
| 32 | Great projects, first wave | a project race; world notices |
| 33 | Planet events, full set | facility-gated events, storms, blackout |
| 34 | Supply pods, full set; standing-stone visits | more finds; morale from stones |
| 35 | Landmark regions in clean mode | named regions with bonuses |
| 36 | Council and votes | council screen; governor |
| 37 | Victory: conquest, election, economic | a win screen |
| 38 | Full research tree, facilities and projects | late game content |
| 39 | The final project victory | the last race |
| 40 | Difficulty effects in full | levels feel different |
| 41 | Sea bases, transports, sea life | sea play |
| 42 | Air units | air play |
| 43 | Covert teams | covert actions |
| 44 | Calendar: one year per turn (when Robert decides; can move earlier) | year shown per the baseline |

Open questions for Robert (the safe default is in brackets):
- the calendar (baseline: one year per turn);
- whether growth hides units (no change until tested);
- whether a wild attack can remove a size-1 base (no, until tested).
