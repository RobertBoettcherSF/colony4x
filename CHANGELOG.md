# Changelog

Newest first. Only the `ac/` edition (the Ada core) is listed here; older
steps are in the git history (`git log --oneline -- ac`). Everything is our own
wording; nothing of another game is copied (see `docs/CLEAN-ROOM-AUDIT.md`).

## ac v0.24.2 - automatic end of turn (2026-12-04)

- Once none of your units has a move left, the turn now ends by itself after
  half a second (so the last move can be seen). No pop-up. Not while you drag a
  unit, while a refusal note or a panel is open, or while Autoplay runs, and
  never before you have given an order.
- A new side button "End turn auto: on/off" (English, German, Spanish, French)
  turns it off; the choice is remembered. The End Turn button works as before.
- The game, its rules and the interface to the page are unchanged (ABI 12): the
  page sends the ordinary end-turn action. F9 reports `custom.auto_end_turn`
  (setting, delay, count).
- New check: `ac/tests/auto_end_turn_test.mjs` (Chromium, Firefox, WebKit).

## ac v0.24.1 - start rules (2026-12-04)

- A new game now starts with the first base already founded: the settler pod
  founds it on the start tile, and one scout is left with its normal move.
  The other sides still found on the first end of turn, as before.
- New new-game setting on the landing screen, "Found the first base by hand"
  (English, German, Spanish, French). Ticked, the old start is kept: the pod
  waits and you found the base yourself. The choice is remembered.
- The game rules, the replay log and the interface to the page are unchanged
  (ABI 12): the page sends the ordinary found order as the first logged action.
  F9 reports how the game started (`custom.start_rules`).
- New checks: `ac/tests/start_rules_test.mjs` (Chromium, Firefox, WebKit) and a
  native/wasm `start` check with pinned lines for five seeds and two line-ups.
- Not yet: the survey-first option (open question in `docs/ROADMAP.md`).
