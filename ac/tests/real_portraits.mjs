#!/usr/bin/env node
// v0.23.8 PRIVATE regression guard for the leader portraits, run with your own
// zip: it loads the built ac/index.html, imports the zip like a player, loads the
// portrait of every faction slot in every art pack present (the page's own loader,
// so sheet choice, pack fallback and the cut are all exercised) and compares the
// boxes with tests/fixtures/portrait-boxes.expect. That file holds only numbers:
// pack, faction slot (0-13), the pack the sheet came from, and the small and big
// boxes as x,y,w,h. No pixels and no names from your files.
// It then reloads the page (the zip comes back from the browser cache) and checks
// the same boxes again, then loads all slots at once to catch load-order races.
//   C4X_REAL_ZIP=/path/to/your.zip node tests/real_portraits.mjs [--record]
// --record writes the expect file from the current result (check it by eye first:
// small should be about 103x147 at x 87 and big about 137x159 at x 295).
// build.sh runs this when C4X_REAL_ZIP is set; without it nothing private is touched.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
const here = dirname(fileURLToPath(import.meta.url));
const zip = process.env.C4X_REAL_ZIP;
if (!zip || !existsSync(zip)) { console.error("real_portraits: set C4X_REAL_ZIP to your zip (it is never copied or committed)"); process.exit(2); }
const req = createRequire(import.meta.url);
let pw; try { pw = req("playwright"); } catch (e) { pw = req("playwright-core"); }   // either package
const record = process.argv.includes("--record");
const expectPath = join(here, "fixtures", "portrait-boxes.expect");
const b = await pw.chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addInitScript(() => { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.artpack"); });
const page = await ctx.newPage();
const root = join(here, "..");
const srv = createServer((q, r) => { const f = join(root, decodeURIComponent(q.url.split("?")[0]).replace(/^\/$/, "/index.html")); if (f.startsWith(root) && existsSync(f)) { r.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html" : "text/plain" }); r.end(readFileSync(f)); } else { r.writeHead(404); r.end(); } });
await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));   // plain http: file:// cannot fetch version.txt
const url = "http://127.0.0.1:" + srv.address().port + "/?intro=0";
const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
await page.goto(url);
await page.waitForFunction(() => typeof ada !== "undefined" && ada && document.querySelectorAll("#menuItems button").length > 0, null, { timeout: 30000 });
await page.setInputFiles("#zipInput", zip);
await page.waitForFunction(() => !importing && zipIndex, null, { timeout: 120000 });
await page.waitForFunction(() => zipNames, null, { timeout: 60000 }).catch(() => { throw new Error("the zip imported but the faction names never came up (zipNames)"); });

const collect = () => page.evaluate(async () => {
  const geo = (q) => q ? [q.x, q.y, q.w, q.h].join(",") : "-", out = [];
  const packs = ["root", "alternative", "color-blind"].filter((p) => p === "root" || zipIndex.some((e) => artPackOf(e.key) === p));
  const keep = artPack;
  for (const pk of packs) {
    artPack = pk; resetPortraits();
    const res = await Promise.all(Array.from({ length: 14 }, (_, i) => loadPortraits(i)));   // all at once: load-order races show up here
    res.forEach((r, i) => out.push([pk, i, r ? r.pack.split(" ")[0] : "-", r ? geo(r.boxes.small) : "-", r ? geo(r.boxes.big) : "-"].join(" ")));
  }
  artPack = keep; resetPortraits();
  return out;
});
const first = await collect();
let bad = [];
// structural sanity on the root pack, independent of the expect file
for (const l of first) {
  const [pk, i, from, s, g] = l.split(" ");
  if (pk !== "root") continue;
  if (g === "-" || s === "-") { bad.push("root faction " + i + ": no portrait (emblem shown)"); continue; }
  const [sx, , sw, sh] = s.split(",").map(Number), [gx, , gw, gh] = g.split(",").map(Number);
  if (!(gx >= 280 && gx + gw <= 440 && gw >= 100 && gh >= 100 && gw * gh > sw * sh && sx < gx)) bad.push("root faction " + i + ": big " + g + " is not the large picture beside the small " + s);
}
if (record) {
  writeFileSync(expectPath, "# pack faction-slot sheet-pack small-box big-box (x,y,w,h); numbers only, from tests/real_portraits.mjs --record\n" + first.join("\n") + "\n");
  console.log("recorded " + first.length + " lines to " + expectPath);
} else {
  const want = readFileSync(expectPath, "utf8").split("\n").filter((l) => l && !l.startsWith("#"));
  const w = new Map(want.map((l) => [l.split(" ").slice(0, 2).join(" "), l]));
  for (const l of first) { const k = l.split(" ").slice(0, 2).join(" "); if (!w.has(k)) bad.push("not in the expect file: " + l); else if (w.get(k) !== l) bad.push("changed: was '" + w.get(k) + "' now '" + l + "'"); w.delete(k); }
  for (const l of w.values()) bad.push("missing now: " + l);
}
// reload: the zip comes back from the browser cache; the portraits must be the same
await page.reload();
let second = null;
try {
  await page.waitForFunction(() => typeof zipIndex !== "undefined" && zipIndex && zipNames, null, { timeout: 60000 });
  second = await collect();
} catch (e) { bad.push("after reload the cached zip did not come back within 60 s: " + e.message.split("\n")[0]); }
if (second && JSON.stringify(second) !== JSON.stringify(first)) bad.push("after reload the boxes differ: " + second.filter((l, i) => l !== first[i]).join(" | "));
if (errs.length) bad.push("page errors: " + errs.slice(0, 3).join(" | "));
await b.close(); srv.close();
if (bad.length) { console.error("real_portraits FAIL:\n  " + bad.join("\n  ")); process.exit(1); }
console.log("real portraits ok: " + first.length + " pack/faction boxes match" + (record ? " (recorded)" : " the expect file") + (second ? ", same after reload from the cache" : ""));
