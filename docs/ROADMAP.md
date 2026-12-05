# Colony4X roadmap (Ada core, `ac/`)

Status: written 2026-12-04 against `ac/` v0.24.0. Plain-English plan, not a
promise. Robert's order of priority: **mechanics and play feel first** (4X
rules, turn flow, sound), **graphics later**.

Full design target, system by system, with the build path: [`DESIGN-TARGET.md`](DESIGN-TARGET.md).

All names, words, numbers and pictures in this repo stay our own
([`CLEAN-ROOM-AUDIT.md`](CLEAN-ROOM-AUDIT.md)). Where we compare with the
original game we compare **behaviour only**.

## How we check behaviour (S-014)

For every gap below the same three steps are used:

1. **Experiment.** A short black-box run of the original on Robert's own
   copy, private to the build box (never committed). One question per
   experiment, e.g. "what happens at turn 1 with the survey-first option off".
2. **Raw-data log.** What was seen, written down privately with the setup,
   what is certain and what is not. Only the behaviour is carried over,
   in our own words, never labels, texts or numbers from the screen.
3. **Test in this repo.** The behaviour becomes a rule in the Ada core (or
   the page) with a native check in `ac/tests/ac_check.adb` and, where it is
   visible, a browser check (`ac/tests/*browser_test.mjs`, Chromium, Firefox,
   WebKit one after the other). Synthetic data only.

First experiment (start of a game, easiest level, survey-first option off),
as behaviour:

- the first base founds itself from the settler pod at the start; the pod is
  used up and only one scout is left;
- a scout has one move per turn;
- the turn ends by itself once no unit has a move left (no End Turn press);
- a move that is (probably) refused shows nothing at all;
- the view stays where it was, it does not follow the moving unit;
- no pop-ups between turns; the year goes up by one each turn.

Still open from it: the same start with the survey-first option on, at a
harder level, a clean refused move into water, the manual found-base order
and its name prompt, and whether the automatic end of turn is an option.

## 1. Feel: mechanics and play-feel gaps, in priority order

Size: S = one build, M = two to four builds, L = five or more.

| # | Gap | What we have now | Verify against the original | Size |
|---|---|---|---|---|
| 1 | **Start rules** | pod and scout are placed, the player founds by hand | exp01 done; repeat with the survey-first option on and at a harder level; then native check of the start state per level and option | M |
| 2 | **Automatic end of turn** | End Turn button only | experiment: does it happen with units on hold, is it an option; native check of the turn counter, browser check that no press is needed | S |
| 3 | **Founding and growth** | found order, a base appears; no growth yet | experiment: found order, name prompt, growth turns on plain land; native check of size over N turns | M |
| 4 | **Production queue** | none | experiment: what a new base builds first, how the queue advances, what happens when an item is done; native check of the queue and completion turn | L |
| 5 | **Terrain yields** | yields per tile in the core and the tile info, not used yet | experiment: worked tiles around a base, yield of a few terrain kinds; native check of the totals per turn | M |
| 6 | **Research** | faction stock counters only, no advances | experiment: research per turn and when the first advance arrives; native check of points and the turn it lands | M |
| 7 | **Combat odds** | none (units do not fight) | experiment: a few fixed fights with known units on known terrain, many repeats; native check of the odds formula over seeded fights | L |
| 8 | **AI factions** | a simple AI that founds and moves | experiment: what an AI does in its first ten turns; seeded replays, native checks that AI turns are legal and deterministic | L |
| 9 | **Contact and talks** | none | experiment: when first contact happens and what choices it offers (behaviour only); page check of the dialog flow with our own text | M |
| 10 | **Planet events** | none | experiment: frequency and kind of random events early on; seeded native check of their rate | M |
| 11 | **Audio cues and music flow** | voices, clicks, turn sound and ambience in zip mode | experiment: which actions make a sound, when music changes or stops; browser check of the cue log (already in F9) | M |
| 12 | **Turn flow and pop-ups** | no pop-ups | experiment: which notices appear between turns and in which order; page check of the order with our own words | M |
| 13 | **Map follow and centre** | view stays; drag on empty ground pans; numpad moves the unit (v0.24.0) | exp01 says the view does not follow; add a centre-on-unit key and check that only it moves the view | S |
| 14 | **Refused-move feedback** | our note at the unit (v0.24.0) | exp01: the original shows nothing; keep ours as an option (it helps play), default to be decided by Robert | S |

Also waiting: **CX-37**, an Autoplay log file written when Autoplay is switched
off (S, page only, browser check that the file appears and parses).

## 2. Look: two tracks

### (a) Zip mode: still missing with the player's own files

- **Relief and coasts**: shore lines and raised land from the planet files,
  so the map reads like the player's own game.
- **Native growth overlay** on the tiles that carry it.
- **Bases from the faction sheets**: the base picture of each faction taken
  from its own atlas, not our drawing.
- **Console frame** cut from the interface files (pieces, panels, corners),
  completing the bar we draw today.
- **Pod model**: the settler pod from the player's model files, like the scout.

Each item: a cut found from the file's own layout (as the portraits in
v0.23.9), a private real-zip guard with numbers only, and a synthetic fixture
in the repo. Size: M each, relief and coasts L.

### (b) Clean mode: our own art (needed for stage 2 and release)

No assets, names or text from anywhere else. Goal: the same readability as
zip mode, in our own style.

- tile set (land kinds, water depth, relief, coasts) drawn by us; M
- units (pod, scout, later fighting units) with eight facings; M
- bases by size and faction colour; S
- console and panels in our own frame; S
- faction emblems and leader pictures (our emblem today); M
- sounds and music of our own for every cue in the F9 cue list; M

Check: screenshot tests at three window sizes, contrast and size checks of
labels, and the clean-room check (`check_clean`) on every build.

## 3. Milestones

### Stage 1: plays similar with the zip

| Step | Content | Size | Proof |
|---|---|---|---|
| 1.1 | Start rules + automatic end of turn | M | native start-state checks per level; browser check of a 5-turn game without End Turn |
| 1.2 | Founding, growth, yields | M | native checks of base size and totals over 20 seeded turns |
| 1.3 | Production queue | L | native queue checks; replay hash unchanged after save and reload |
| 1.4 | Research | M | native checks of points per turn and first advance turn |
| 1.5 | Audio flow and turn notices | M | F9 cue log in the browser test; notice order check |
| 1.6 | AI factions, first pass | L | 100 seeded AI games without illegal actions, native = wasm hashes |
| 1.7 | Combat | L | odds checks over seeded fights |
| 1.8 | Zip look items from 2(a) | L | private real-zip guards, synthetic fixtures |

### Stage 2: plays without the zip

| Step | Content | Size | Proof |
|---|---|---|---|
| 2.1 | Own data for everything stage 1 uses (rules, names, texts) | M | `gen_own_data.py` output checked, no zip needed in any test |
| 2.2 | Own art and sound from 2(b) | L | screenshot tests, `check_clean` |
| 2.3 | Contact, talks and events with our own text | M | page checks in en, de, es, fr |

### Stage 3: mobile

| Step | Content | Size | Proof |
|---|---|---|---|
| 3.1 | Touch: tap to select, drag to move, two-finger pan and zoom | M | browser tests with touch emulation |
| 3.2 | Small screens: console and dialogs that fit 390 px wide | M | screenshot tests at phone sizes |
| 3.3 | Performance on a phone-class device | S | frame time budget in the browser test |

### Stage 4: triple copyright check

| Step | Content | Size | Proof |
|---|---|---|---|
| 4.1 | Automatic: `check_clean` term list reviewed and extended | S | run on every build |
| 4.2 | Second pass by another bot: every name, text, number table, image and sound traced to its source | M | written audit in `CLEAN-ROOM-AUDIT.md` |
| 4.3 | Third pass by Robert (or a person he names) before release | S | signed-off list |

## 4. Risks and open questions for Robert

Risks:

- Experiments are slow and partly uncertain (coordinates and refusals were
  hard to read in exp01). Each item may need two or three runs.
- Combat and AI are large; they can hold up stage 1 for many builds.
- The more the feel matches, the more care is needed to keep words,
  numbers and pictures our own.
- The WebKit wide-window console check still fails (pre-existing).

Questions, one per item:

1. Start rules: should our start copy the original (base founds itself, one scout left) or keep founding by hand as an option?
2. Automatic end of turn: on by default, or a setting that is off at first?
3. Founding and growth: do you want the name prompt when a base is founded?
4. Production queue: is a simple one-item queue enough for stage 1?
5. Terrain yields: is it fine to show yields on every tile, or only in a base view?
6. Research: pick the next advance yourself, or automatic at first?
7. Combat odds: should the odds be shown before a fight?
8. AI factions: how strong should the AI be at the easiest level?
9. Contact and talks: needed for stage 1, or can it wait for stage 2?
10. Planet events: in stage 1, or later?
11. Audio cues and music flow: which three sounds matter most to you?
12. Turn flow and pop-ups: should notices between turns stay off, as in the original?
13. Map follow and centre: which key should centre the view on the selected unit?
14. Refused-move feedback: keep our note at the unit, or show nothing like the original?
15. CX-37 Autoplay log: where should the file go, a download or the F9 report?
16. Clean-mode art: do you have a style reference of your own, or should we propose one?
17. Mobile: phones only, or tablets as well?
18. Copyright check: who does the third pass?
