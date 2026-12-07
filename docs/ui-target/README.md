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

None yet. Each entry: screen name, box-only file name in `/workspace/colony4x-ref-private/ui-target/`,
what it shows (our words), date received, status (open / matches, with Robert's words and date).
