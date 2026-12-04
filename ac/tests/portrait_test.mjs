#!/usr/bin/env node
// v0.23.8 synthetic guard for the leader-portrait cut (no browser, no third-party
// files). It takes isClearPx + portraitBoxes straight out of web/template.html
// and feeds them invented atlases: the classic and AC-like layouts of the older
// tests, and a "real-shaped" band whose geometry (cells only, invented pixels)
// matches the shapes that once broke the big picture: a mark beside the big
// window that is 0.6 .. 0.9 of its height wide. Any change to the cut that lets
// a mark, a logo or the base view become a portrait fails here, in run-tests.sh.
// usage: node tests/portrait_test.mjs [path/to/template.html]
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(process.argv[2] || join(here, "..", "web", "template.html"), "utf8");
const a = src.indexOf("function isClearPx"), b = [src.indexOf("// v0.23.8 loader"), src.indexOf("async function loadPortraits")].filter((q) => q > 0).sort((p, q) => p - q)[0];
if (a < 0 || b < a) { console.error("portrait_test: portraitBoxes not found in the template"); process.exit(1); }
const { portraitBoxes } = new Function(src.slice(a, b) + "\nreturn { portraitBoxes };")();

function atlas(w, h, rects) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { data[i * 4] = 255; data[i * 4 + 1] = 0; data[i * 4 + 2] = 255; data[i * 4 + 3] = 255; }
  rects.forEach((r, k) => {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const o = (y * w + x) * 4; data[o] = 40 + (x * 3 + y + k * 17) % 150; data[o + 1] = 60 + (x + y * 2) % 120; data[o + 2] = 30 + (k * 40) % 200; data[o + 3] = 255;
    }
  });
  return { width: w, height: h, data };
}
let fails = 0, checks = 0;
const eq = (what, got, want) => { checks++; const g = JSON.stringify(got), w = JSON.stringify(want); if (g !== w) { fails++; console.error("portrait_test FAIL " + what + ": got " + g + ", want " + w); } };
const box = (c) => c && [c.x, c.y, c.w, c.h];

// classic and AC-like layouts (as the browser tests of v0.19.7)
let r = portraitBoxes(atlas(448, 660, [{ x: 80, y: 470, w: 109, h: 90 }, { x: 295, y: 470, w: 136, h: 90 }]));
eq("classic small", box(r.small), [80, 470, 109, 90]); eq("classic big", box(r.big), [295, 470, 136, 90]);
r = portraitBoxes(atlas(500, 660, [{ x: 80, y: 470, w: 230, h: 90 }, { x: 320, y: 470, w: 140, h: 120 }]));
eq("AC-like small", box(r.small), [80, 470, 230, 90]); eq("AC-like big", box(r.big), [320, 470, 140, 120]);

// real-shaped band: logo cell, small + big joined by a caption strip, a mark, base view
function band(markW, markH, markX) {
  const rects = [{ x: 20, y: 24, w: 99, h: 75 }, { x: 140, y: 24, w: 99, h: 75 },
    { x: 12, y: 456, w: 64, h: 159 },                                   // logo / banner, far left
    { x: 87, y: 456, w: 103, h: 147 }, { x: 190, y: 560, w: 105, h: 40 }, // small leader + caption strip
    { x: 295, y: 456, w: 137, h: 159 },                                 // big leader
    { x: 501, y: 456, w: 235, h: 154 }];                                // base view
  if (markW) rects.push({ x: markX || 444, y: 456, w: markW, h: markH || 77 });
  return atlas(1024, 768, rects);
}
for (const mw of [0, 30, 35, 39, 43, 47, 48, 49, 53, 60, 63]) {
  r = portraitBoxes(band(mw));
  eq("band mark " + mw + " small", box(r.small), [87, 456, 103, 147]);
  eq("band mark " + mw + " big", box(r.big), [295, 456, 137, 159]);
  eq("band mark " + mw + " no logo/base as cells", (r.cells || []).every((c) => c.x >= 80 && c.x + c.w <= 436), true);
}
// a mark that is itself 64+ px wide must still lose to the real big picture (largest wins)
for (const mw of [64, 70, 90]) { r = portraitBoxes(band(mw, 77, 441)); eq("wide mark " + mw + " big", box(r.big), [295, 456, 137, 159]); }
// the mark is reported as skipped, with a reason, not silently dropped
r = portraitBoxes(band(49)); eq("mark skipped", (r.skipped || []).some((k) => k.box.x === 444 && /too small/.test(k.why)), true);
// one portrait cell only: small and big are that cell
r = portraitBoxes(atlas(448, 660, [{ x: 100, y: 470, w: 120, h: 100 }])); eq("single small", box(r.small), [100, 470, 120, 100]); eq("single big", box(r.big), [100, 470, 120, 100]);
// nothing portrait-like: no picture (our emblem is shown, never a logo crop)
r = portraitBoxes(atlas(1024, 768, [{ x: 12, y: 456, w: 64, h: 159 }, { x: 444, y: 456, w: 49, h: 77 }])); eq("logo only: no small", r.small, null); eq("logo only: no big", r.big, null);
if (fails) { console.error("portrait_test: " + fails + " of " + checks + " checks failed"); process.exit(1); }
console.log("portrait cut ok: " + checks + " synthetic checks (classic, AC-like, real-shaped band with marks 30-90 px wide, logo only)");
