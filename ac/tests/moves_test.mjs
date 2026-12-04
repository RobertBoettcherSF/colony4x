#!/usr/bin/env node
// v0.24.0 synthetic guard for moving units (no browser, no third-party files). It takes the pure
// helpers between "v0.24.0 moves: pure helpers" and "end of pure helpers" out of web/template.html:
// the eight numpad directions (e.code, so Num Lock on or off is the same), the wrap round the planet,
// the step count as the game counts it, and the words for the game's refusal numbers.
// usage: node tests/moves_test.mjs [path/to/template.html]
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(process.argv[2] || join(here, "..", "web", "template.html"), "utf8");
const a = src.indexOf("// v0.24.0 moves: pure helpers"), b = src.indexOf("// v0.24.0 moves: end of pure helpers");
if (a < 0 || b < a) { console.error("moves_test: the pure helpers were not found in the template"); process.exit(1); }
const H = new Function(src.slice(a, b) + "\nreturn { NUMPAD_STEPS, NUMPAD_NAMES, moveTarget, moveDist, moveRefusalKey, predictRefusal };")();
let fails = 0, checks = 0;
const eq = (what, got, want) => { checks++; const g = JSON.stringify(got), w = JSON.stringify(want); if (g !== w) { fails++; console.error("moves_test FAIL " + what + ": got " + g + ", want " + w); } };

// the keys: 8 N, 9 NE, 6 E, 3 SE, 2 S, 1 SW, 4 W, 7 NW; 5 and the other keys are not directions
const want = { Numpad8: [0, -2, "N"], Numpad9: [1, -1, "NE"], Numpad6: [2, 0, "E"], Numpad3: [1, 1, "SE"], Numpad2: [0, 2, "S"], Numpad1: [-1, 1, "SW"], Numpad4: [-2, 0, "W"], Numpad7: [-1, -1, "NW"] };
eq("eight keys", Object.keys(H.NUMPAD_STEPS).sort(), Object.keys(want).sort());
for (const [k, [dx, dy, nm]] of Object.entries(want)) { eq(k + " step", H.NUMPAD_STEPS[k], [dx, dy]); eq(k + " name", H.NUMPAD_NAMES[k], nm); }
eq("Numpad5 is no direction", H.NUMPAD_STEPS.Numpad5, undefined);
eq("digit row is no direction", H.NUMPAD_STEPS.Digit8, undefined);
eq("NumpadAdd is no direction", H.NUMPAD_STEPS.NumpadAdd, undefined);
// every step is one tile for the game (the same table as AC.Game: DX/DY, x + y stays even)
for (const [k, [dx, dy]] of Object.entries(H.NUMPAD_STEPS)) { eq(k + " one step", H.moveDist(10, 20, 10 + dx, 20 + dy, 76), 1); eq(k + " even sum", (dx + dy) % 2 === 0, true); }
// all eight are different, and opposite keys cancel
eq("eight different steps", new Set(Object.values(H.NUMPAD_STEPS).map((s) => s.join(","))).size, 8);
for (const [p, q] of [["Numpad8", "Numpad2"], ["Numpad9", "Numpad1"], ["Numpad6", "Numpad4"], ["Numpad3", "Numpad7"]]) eq(p + "/" + q + " opposite", H.NUMPAD_STEPS[p].map((v, i) => v + H.NUMPAD_STEPS[q][i]), [0, 0]);
// wrap: x goes round the planet, y does not
eq("west of the seam", H.moveTarget(0, 10, H.NUMPAD_STEPS.Numpad4, 76), [74, 10]);
eq("NW of the seam", H.moveTarget(0, 10, H.NUMPAD_STEPS.Numpad7, 76), [75, 9]);
eq("east of the seam", H.moveTarget(74, 10, H.NUMPAD_STEPS.Numpad6, 76), [0, 10]);
eq("NE of the seam", H.moveTarget(75, 11, H.NUMPAD_STEPS.Numpad9, 76), [0, 10]);
eq("SE of the seam", H.moveTarget(75, 9, H.NUMPAD_STEPS.Numpad3, 76), [0, 10]);
eq("SW of the seam", H.moveTarget(0, 9, H.NUMPAD_STEPS.Numpad1, 76), [75, 10]);
eq("no wrap in y (north edge)", H.moveTarget(10, 0, H.NUMPAD_STEPS.Numpad8, 76), [10, -2]);
eq("no wrap in y (south edge)", H.moveTarget(10, 75, H.NUMPAD_STEPS.Numpad2, 76), [10, 77]);
eq("distance across the seam", H.moveDist(74, 10, 0, 10, 76), 1);
eq("distance two tiles", H.moveDist(10, 10, 14, 10, 76), 2);
eq("distance one step over y", H.moveDist(10, 10, 10, 12, 76), 1);
eq("not adjacent (knight step)", H.moveDist(10, 10, 12, 12, 76) === 1, false);
// the words for the game's refusal numbers (AC.Err_*: 5 no unit, 6 no moves, 7 not reachable, 8 not land, 10 tile taken, 11 not ready)
const rows = 76;
for (const [r, ty, key] of [[6, 10, "mv_no_moves"], [7, 10, "mv_far"], [8, 10, "mv_sea"], [8, -2, "mv_edge"], [8, 77, "mv_edge"], [8, 0, "mv_sea"], [8, 75, "mv_sea"], [10, 10, "mv_base"], [5, 10, "mv_no_unit"], [11, 10, "mv_not_ready"], [2, 10, "mv_other"], [9, 10, "mv_other"]])
  eq("result " + r + " at y " + ty, H.moveRefusalKey(r, ty, rows), key);
// the colour of a drag: what the game will say, worked out first (order as in AC.Game.Do_Move)
const u = { alive: true, moves: 1, x: 10, y: 10 };
eq("predict: ok", H.predictRefusal(u, 12, 10, 76, rows, true, false), null);
eq("predict: sea", H.predictRefusal(u, 12, 10, 76, rows, false, false), "mv_sea");
eq("predict: far", H.predictRefusal(u, 14, 10, 76, rows, true, false), "mv_far");
eq("predict: far before sea", H.predictRefusal(u, 14, 10, 76, rows, false, false), "mv_far");
eq("predict: rival base", H.predictRefusal(u, 12, 10, 76, rows, true, true), "mv_base");
eq("predict: no moves first", H.predictRefusal({ alive: true, moves: 0, x: 10, y: 10 }, 14, 10, 76, rows, true, false), "mv_no_moves");
eq("predict: edge", H.predictRefusal({ alive: true, moves: 1, x: 10, y: 0 }, 10, -2, 76, rows, false, false), "mv_edge");
eq("predict: across the seam", H.predictRefusal({ alive: true, moves: 1, x: 75, y: 10 }, 1, 10, 76, rows, true, false), null);
// every refusal key has text in all four languages (the table is read from the template itself)
const t12 = src.indexOf("const L12 = {"), e12 = src.indexOf("};", t12);
const L12 = new Function("return " + src.slice(t12 + "const L12 = ".length, e12 + 1).replace(/\/\/[^\n]*/g, ""))();
for (const lg of ["en", "de", "es", "fr"]) for (const k of ["mv_no_moves", "mv_far", "mv_sea", "mv_edge", "mv_base", "mv_no_unit", "mv_not_ready", "mv_other"]) eq(lg + " " + k, typeof L12[lg][k] === "string" && L12[lg][k].length > 3, true);
eq("de differs from en", L12.de.mv_far !== L12.en.mv_far && L12.es.mv_far !== L12.en.mv_far && L12.fr.mv_far !== L12.en.mv_far, true);
if (fails) { console.error("moves_test: " + fails + " of " + checks + " checks failed"); process.exit(1); }
console.log("moves ok: " + checks + " synthetic checks (8 numpad steps, wrap and edges, refusal words, drag colour, 4 languages)");
