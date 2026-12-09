// v0.24.9 browser check (dev only) for research: twelve advances of our own in the core, the player picks the next
// one in the Research window (action 5), an Auto-pick switch (off by default, remembered) sends the AI's pick, Auto
// and the rival sides pick for themselves, the Auto summary lists the advances and F9 has custom.research. Two of the
// advances add food and production and one lets bases build rovers (two moves). Built-in data only (no zip).
// WebKit (GTK MiniBrowser), Firefox, Chromium, one after the other.
// usage: node tests/research_test.mjs [webkit|firefox|chromium ...]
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
// Written out here, not read from the page: the first advance's name in each language
const FIRST = { en: "Soil Lore", de: "Bodenkunde", es: "Saber del suelo", fr: "Science des sols" };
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
  const res = () => page.evaluate(() => acPlay().research);
  let achieved = "";
  try {
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=2");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    need(await page.evaluate(() => document.getElementById("researchBtn").hidden), "Research button shows before a game");
    // into a game the quickest way: Auto with a cap of 3 turns walks the menus and stops by itself
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 2, null, { timeout: 30000 });
    let r = await res();
    need(r && r.list.length === 13 && new Set(r.list.map((a) => a.name)).size === 13, "thirteen named advances: " + JSON.stringify(r && r.list.map((a) => a.name)));
    need(r.list.filter((a) => a.gives).length === 13, "thirteen advances say what they give");   // v0.29.6 Float Craft   // v0.25.8 Soil Lore, v0.26.0 Deep Survey, v0.27.4 Commons Charter, v0.28.6 Signal Craft and Grid Logic
    // v0.30.0: the first advance costs 1 or 2 labs, so the player's side may have learned it at the end of turn 1 and waits for its pick
    need((r.player.current >= 0 || r.player.known.length >= 1) && r.sides.every((s) => s.slot === r.player.slot || s.current >= 0), "Auto and the rival sides picked: " + JSON.stringify(r.sides.map((s) => s.current)));
    need(r.auto_pick === false, "Auto-pick is off by default");
    // the window: open advances are buttons, locked ones say what they need
    await page.click("#researchBtn");
    const w = await page.evaluate(() => ({ open: document.getElementById("resDlg").open, buttons: Array.from(document.querySelectorAll("#resList button")).map((b) => +b.dataset.adv), items: document.querySelectorAll("#resList li").length, now: document.getElementById("resNow").textContent, locked: Array.from(document.querySelectorAll("#resList li.locked")).map((l) => l.textContent) }));
    need(w.open && w.items === 13 && w.buttons.length >= 1 && w.buttons.every((k) => r.list[k].open), "window: " + JSON.stringify(w));
    need(w.locked.length >= 1 && w.locked.every((l) => /needs/.test(l)), "locked advances name what they need: " + JSON.stringify(w.locked));
    need(w.now.includes(String(r.player.cost)), "the window shows the cost: " + w.now);
    // a locked advance is refused by the core; a click on an open one makes it the current study
    const locked = r.list.find((a) => !a.open && !r.player.known.includes(a.k));
    need(await page.evaluate((k) => act(5, k, 0, 0, "test"), locked.k) !== 0, "a locked advance was taken");
    const pick = w.buttons[w.buttons.length - 1];
    await page.click(`#resList button[data-adv="${pick}"]`);
    r = await res();
    need(r.player.current === pick, "the click did not set the study: " + JSON.stringify([pick, r.player.current]));
    need((await page.evaluate(() => document.getElementById("researchBtn").textContent)).includes(r.list[pick].name), "the button names the study");
    for (const code of ["de", "es", "fr", "en"]) {
      await page.evaluate((c) => { lang = c; applyLang(); }, code);
      const items = await page.evaluate(() => Array.from(document.querySelectorAll("#resList li")).map((l) => l.textContent));
      need(items.some((x) => x.includes(FIRST[code])), code + ": advance names not in this language: " + items[0]);
    }
    await page.click("#resClose");
    // end turns until it is learned; then nothing is chosen (Auto-pick off) and the button asks for a choice
    const known0 = r.player.known.length;
    for (let i = 0; i < 80 && (await res()).player.known.length === known0; i++) await page.evaluate(() => act(1, 0, 0, 0, "test"));
    r = await res();
    need(r.player.known.includes(pick) && r.player.current === -1, "learned and waiting for a choice: " + JSON.stringify(r.player));
    need(await page.evaluate(() => document.getElementById("researchBtn").classList.contains("choose")), "the button does not ask for a choice");
    need(await page.evaluate(() => document.getElementById("log").textContent.includes("learned")), "the event log has no learned line");
    // Auto-pick on: the AI's pick is sent at once and after the next learned advance
    await page.click("#researchBtn");
    await page.check("#resAuto");
    r = await res();
    need(r.auto_pick && r.player.current >= 0 && await page.evaluate(() => localStorage.getItem("ac.respick")) === "on", "Auto-pick did not pick: " + JSON.stringify([r.auto_pick, r.player.current]));
    await page.click("#resClose");
    const known1 = r.player.known.length;
    for (let i = 0; i < 80 && (await res()).player.known.length === known1; i++) await page.evaluate(() => act(1, 0, 0, 0, "test"));
    r = await res();
    need(r.player.known.length === known1 + 1 && (r.player.current >= 0 || r.player.known.length === 13), "Auto-pick did not pick again: " + JSON.stringify(r.player));
    // F9
    const f9 = await page.evaluate(() => acReport("", "research").custom.research);
    need(f9 && f9.player && f9.player.known.length === r.player.known.length && f9.sides.length >= 2 && f9.auto_pick === true && f9.picks >= 2, "F9 custom.research " + JSON.stringify(f9 && { k: f9.player.known, s: f9.sides.length, a: f9.auto_pick, p: f9.picks }));
    // Auto summary lists the advances; after a long Auto run bases have built rovers (the Light Frames advance)
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=60");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && document.getElementById("autoSummary") && !document.getElementById("autoSummary").hidden, null, { timeout: 60000 });
    const s = await page.evaluate(() => ({ sum: document.getElementById("autoSummary").textContent, r: acPlay().research, rovers: acPlay().units.filter((u) => u.alive && u.kind === 2).map((u) => ({ max: u.max, name: kindName(u.kind) })) }));
    need(s.r.player.known.length >= 3 && s.sum.includes("Techs: " + s.r.player.known.length) && s.r.player.known.every((k) => s.sum.includes(s.r.list[k].name)), "summary techs: " + s.sum);
    need(s.rovers.length >= 1 && s.rovers.every((u) => u.max === 2 && u.name === "Rover"), "rovers: " + JSON.stringify(s.rovers));
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = `after 60 turns of Auto: you know ${s.r.player.known.length} advances, the sides ${s.r.sides.map((x) => x.known.length).join("/")}, ${s.rovers.length} rovers on the map`;
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} research: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} research: ok (${checks} checks: twelve advances, window with open and locked ones, refused locked pick, click to study, 4 languages, learned and waiting, Auto-pick remembered, F9 custom.research, Auto summary techs, rovers)\n  ${name} ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
