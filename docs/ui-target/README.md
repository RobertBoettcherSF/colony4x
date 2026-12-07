# UI target

How UI work is checked against a target (D-034, fleet rules "UI target").

## Where the target images are

Robert's reference screenshots are **not in this repo**. Most of them show another game, and nothing
protected goes in a repo, page or screenshot (fleet rules, Content; studio rule: no screenshots of other
games or private shots in the repo). They live on the bot's box only, in
`/workspace/colony4x-ref-private/ui-target/`. This README describes each target screen in our own words, so
the repo still holds the durable knowledge of what we aim for. A reference that is our own work (a mockup
Robert or a bot drew with Colony4X's own names and art) may be added here; this README must then name
the file, and `tools/check_docs.sh` fails when a file here is not named.

## Workflow for every UI build

1. Before the round: Robert's reference for the screen is saved box-only (see above) and listed below with a
   short description in our own words.
2. Each UI build posts our screenshot of the same screen (same build, same game state where possible) next
   to the target, in the chat only, never in the repo.
3. With it comes a numbered list of the remaining visible differences (layout, sizes, colours, fonts,
   missing or extra elements).
4. A UI item is done only when Robert says it matches. The bot's own judgment does not close an item.
5. A deep-modules refactor of the UI code is its own milestone and needs Robert's Go.

## Target screens

Each entry: screen name, box-only file name in `/workspace/colony4x-ref-private/ui-target/`,
what it shows (our words), date received, status (open / matches, with Robert's words and date).

1. **Menu strip (in-game menus)**, box-only `menu-strip.png` (1024 x 576).
   - **What it shows:** the map screen with the console at the bottom. Above the console's left MENU button sits a narrow dark
     panel with nine headings in white capitals, one per line, left-aligned, no gaps (game, HQ, network, map, action, terraform,
     scenario, map editor, help); the panel is as wide as the console's left box. A dropdown's look is not shown.
   - **What counts (Robert, 2026-12-07):** "Menu width we have is ok. The points that are available are whats important. Even if
     they are just implemented greyed out for now." So the entries matter, not the pixel look; the full entry list is in
     `docs/DESIGN-TARGET.md` section 27 and `ac/tests/menus_test.mjs`.
   - **Received:** 2026-12-04 (in the first batch of reference shots); listed as a target 2026-12-07 (v0.29.3).
   - **Status:** open (our side-by-side posted with v0.29.3; done only when Robert says it matches).
