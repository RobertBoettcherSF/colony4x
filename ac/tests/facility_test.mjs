// v0.25.2 browser check (dev only) for facilities: Tide Reading lets a base build a Greenhouse Ring (+2 food) and
// Field Optics a Study Hall (+2 study), once each; the base view offers them, lists what is built, and the map marks
// them beside the size box. The event log names it; F9 lists facs.
// Built-in data only (no zip).
// WebKit (GTK MiniBrowser), Firefox, Chromium, one after the other.
// usage: node tests/facility_test.mjs [webkit|firefox|chromium ...]
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const pw = await import("playwright-core");
const ac = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const server = createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/" || u.pathname === "/index.html") { res.writeHead(200, { "content-type": "text/html" }); res.end(readFileSync(path.join(ac, "index.html"))); return; }
  if (u.pathname === "/version.txt") { res.writeHead(200, { "content-type": "text/plain" }); res.end(readFileSync(path.join(ac, "version.txt"))); return; }
  res.writeHead(404); res.end();
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}/`;
const exe = { webkit: process.env.PW_WEBKIT, firefox: process.env.PW_FIREFOX, chromium: process.env.PW_CHROMIUM };
const names = process.argv.slice(2).length ? process.argv.slice(2) : ["webkit", "firefox", "chromium"];
const pageNoise = /raw\.githubusercontent|jsdelivr|Failed to load resource|ERR_|NS_ERROR|network|access control|Not allowed to request resource|loadMusic|assets\/music|Cannot load blob:/i;
const FAC = { en: "Greenhouse Ring", de: "Gewächshausring", es: "Anillo de invernaderos", fr: "Anneau de serres" };
let failed = 0;
for (const name of names) {
  let checks = 0;
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.respick"); localStorage.setItem("ac.autoend", "off"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  const view = () => page.evaluate(() => ({ v: acPlay().base_view, kinds: Array.from(document.querySelectorAll("#baseBuild button")).map((b) => +b.dataset.kind), rows: document.getElementById("baseRows").textContent }));
  let achieved = "";
  try {
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=3");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 3, null, { timeout: 60000 });
    const id = await page.evaluate(() => { const b = listBases().find((q) => q.faction === ada.ac_player_slot()); openBaseView(b.id); return b.id; });
    let s = await view();
    need(!s.kinds.includes(3) && !s.kinds.includes(4) && s.rows.includes("none"), "facilities offered before their advances: " + JSON.stringify(s));
    need(await page.evaluate((b) => act(6, b, 3, 0, "test"), id) !== 0, "a Greenhouse Ring was taken before Tide Reading");
    // study Soil Lore (if needed), then Tide Reading
    const turns = await page.evaluate(() => { let n = 0; for (const a of [0, 2]) { if ((ada.ac_research(ada.ac_player_slot(), 0) >> a) & 1) continue; act(5, a, 0, 0, "test"); while (!((ada.ac_research(ada.ac_player_slot(), 0) >> a) & 1) && n < 150) { act(1, 0, 0, 0, "test"); n++; } } return n; });
    s = await view();
    need(s.kinds.includes(3) && !s.kinds.includes(4), "Greenhouse Ring not offered after Tide Reading: " + JSON.stringify(s.kinds));
    await page.click('#baseBuild button[data-kind="3"]');
    s = await view();
    need(s.v.build === 3 && s.v.cost === 30 && s.v.chosen, "the Greenhouse choice: " + JSON.stringify([s.v.build, s.v.cost, s.v.chosen]));
    const t2 = await page.evaluate((b) => { let n = 0; while (!(baseInfo(baseIndexById(b)).facs & 1) && n < 120) { act(1, 0, 0, 0, "test"); n++; } return n; }, id);
    s = await view();
    need((s.v.facs & 1) && !s.kinds.includes(3) && s.v.build !== 3 && !s.v.chosen, "not built once: " + JSON.stringify([s.v.facs, s.kinds, s.v.build, s.v.chosen]));
    need(s.rows.includes("Greenhouse Ring"), "the base view does not list it: " + s.rows);
    need(await page.evaluate(() => document.getElementById("log").textContent.includes("built a Greenhouse Ring") || eventLines.some((e) => e.kind === 7 && e.b === 3)), "no built event");
    need(await page.evaluate((b) => act(6, b, 3, 0, "test"), id) !== 0, "a second Greenhouse Ring was taken");
    for (const code of ["de", "es", "fr", "en"]) {
      await page.evaluate((c) => { lang = c; applyLang(); }, code);
      need((await view()).rows.includes(FAC[code]), code + ": the facility name is not in this language");
    }
    const f9 = await page.evaluate((b) => acReport("", "fac").custom.yields.bases.find((q) => q.id === b), id);
    need(f9 && (f9.facs & 1), "F9 facs " + JSON.stringify(f9));
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = `Tide Reading after ${turns} turns, the Greenhouse Ring ${t2} turns later; base food now ${s.v.food_rate > 0 ? "+" : ""}${s.v.food_rate}`;
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} facility: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} facility: ok (${checks} checks: not before the advance, offered after, chosen, built once, listed, event, no second, 4 languages, F9)\n  ${name} ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
