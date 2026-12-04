#!/usr/bin/env node
// v0.23.9 synthetic guard (v0.23.8 cells + v0.23.9 framed windows and edge checks)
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
const { portraitBoxes, portraitEdgeCheck } = new Function(src.slice(a, b) + "\nreturn { portraitBoxes, portraitEdgeCheck: typeof portraitEdgeCheck === \"function\" ? portraitEdgeCheck : null };")();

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

// ---- v0.23.9: framed windows. Rejected in v0.23.8: a crop that started 8 px left of the real left
// frame (gap strip), stopped 4 px short of the right frame, and carried the caption under the small
// window. Now the window is found from its own frame and every edge is checked pixel by pixel.
const TEAL = [24, 184, 228], TEAL2 = [77, 156, 176], DARK = [30, 53, 30];
function framed(opts = {}) {
  const A = atlas(1024, 768, [{ x: 20, y: 24, w: 99, h: 75 }, { x: 12, y: 456, w: 64, h: 159 }, { x: 501, y: 456, w: 235, h: 154 }, { x: opts.markX || 444, y: 456, w: 49, h: 77 }]);
  const put = (x, y, c) => { const o = (y * 1024 + x) * 4; A.data[o] = c[0]; A.data[o + 1] = c[1]; A.data[o + 2] = c[2]; A.data[o + 3] = 255; };
  const clr = (x, y) => { const o = (y * 1024 + x) * 4; A.data[o] = 255; A.data[o + 1] = 0; A.data[o + 2] = 255; A.data[o + 3] = 255; };
  function win(x0, y0, w, h, inner, rightC) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, [40 + (x * 5 + y) % 160, 50 + (x + y * 3) % 150, 30 + (x * y) % 190]);
    for (let x = x0; x < x0 + w; x++) { put(x, y0, x % 4 === 0 ? TEAL : TEAL2); put(x, y0 + h - 1, opts.bottomC || TEAL); }
    for (let y = y0; y < y0 + h; y++) { put(x0, y, TEAL); put(x0 + w - 1, y, rightC); }
    if (inner) for (let y = y0 + 1; y < y0 + h - 1; y++) { put(x0 + 1, y, DARK); put(x0 + w - 2, y, DARK); }
  }
  win(87, 456, 98, 117, false, TEAL);
  for (let y = 573; y < 603; y++) { put(87, y, TEAL); put(184, y, TEAL); for (let x = 88; x < 184; x++) if ((x + y) % 5) clr(x, y); else put(x, y, [80, 80, 90]); }
  for (let y = 575; y < 587; y++) for (let x = 190; x < 290; x++) put(x, y, [80, 80, 90]);                 // caption strip between
  for (let y = 456; y < 615; y++) for (let x = 295; x < 301; x++) put(x, y, [80, 80, 90]);                  // junk strip left of the big window
  win(303, 456, 133, 159, true, opts.rightC || TEAL2);
  return A;
}
r = portraitBoxes(framed());
eq("framed small", box(r.small), [87, 456, 98, 117]); eq("framed big", box(r.big), [303, 456, 133, 159]); eq("framed flag", r.framed, true);
r = portraitBoxes(framed({ rightC: TEAL })); eq("framed same colours big", box(r.big), [303, 456, 133, 159]);
r = portraitBoxes(framed({ markX: 441 })); eq("framed mark at 441", box(r.big), [303, 456, 133, 159]);
r = portraitBoxes(framed({ bottomC: TEAL2 })); eq("framed other bottom colour small", box(r.small), [87, 456, 98, 117]);
// the 2 px dark inside line is not the frame, a caption under the small window is not part of it
eq("small height stops above the caption", box(portraitBoxes(framed()).small)[3], 117);
// the old v0.23.8 cuts are not accepted by the edge check, a one-pixel shift in any direction is not either
if (portraitEdgeCheck) {
  const F = framed();
  const good = { small: { x: 87, y: 456, w: 98, h: 117 }, big: { x: 303, y: 456, w: 133, h: 159 } };
  eq("edge good small", portraitEdgeCheck(F, good.small), []); eq("edge good big", portraitEdgeCheck(F, good.big), []);
  const old = { small: { x: 87, y: 456, w: 103, h: 147 }, big: { x: 295, y: 456, w: 137, h: 159 } };
  eq("edge old small rejected", portraitEdgeCheck(F, old.small).length > 0, true); eq("edge old big rejected", portraitEdgeCheck(F, old.big).length > 0, true);
  eq("edge: gap strip on the left (x 295)", portraitEdgeCheck(F, { x: 295, y: 456, w: 141, h: 159 }).length > 0, true);
  eq("edge: right frame missing (stops at 431)", portraitEdgeCheck(F, { x: 303, y: 456, w: 129, h: 159 }).length > 0, true);
  eq("edge: caption included", portraitEdgeCheck(F, { x: 87, y: 456, w: 98, h: 147 }).length > 0, true);
  for (const [n, k] of Object.entries(good)) for (const [dx, dy, dw, dh] of [[1, 0, 0, 0], [-1, 0, 0, 0], [0, 1, 0, 0], [0, -1, 0, 0], [0, 0, 1, 0], [0, 0, -1, 0], [0, 0, 0, 1], [0, 0, 0, -1], [2, 0, 0, 0], [0, -3, 0, 0]])
    eq("edge shifted " + n + " " + [dx, dy, dw, dh], portraitEdgeCheck(F, { x: k.x + dx, y: k.y + dy, w: k.w + dw, h: k.h + dh }).length > 0, true);
}
// no frames in the band: the old cell cut still works (classic and AC-like layouts above)
r = portraitBoxes(band(49)); eq("unframed band keeps the cell cut", r.framed, false);
if (fails) { console.error("portrait_test: " + fails + " of " + checks + " checks failed"); process.exit(1); }
console.log("portrait cut ok: " + checks + " synthetic checks (classic, AC-like, real-shaped band with marks 30-90 px wide, logo only, framed windows with pixel edge checks)");
