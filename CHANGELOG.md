# Changelog

Newest first. Only the `ac/` edition (the Ada core) is listed here; older
steps are in the git history (`git log --oneline -- ac`). Everything is our own
wording; nothing of another game is copied (see `docs/CLEAN-ROOM-AUDIT.md`).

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
