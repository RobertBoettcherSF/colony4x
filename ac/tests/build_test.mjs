// v0.25.1 browser check (dev only) for the production choice: the base view has one button per unit kind the base
// can build (the rover only after Light Frames) and Auto; a choice is the core's action 6, kept after each unit;
// Auto (the button in the base view, or Autoplay) gives the choice back to the AI. F9 lists build and choice.
// Built-in data only (no zip).
// WebKit (GTK MiniBrowser), Firefox, Chromium, one after the other.
// usage: node tests/build_test.mjs [webkit|firefox|chromium ...]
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
const AUTO = { en: "Auto (AI choice)", de: "Auto (KI wählt)", es: "Auto (elige la IA)", fr: "Auto (choix de l'IA)" };
let failed = 0;
for (const name of names) {
  let checks = 0;
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.setItem("ac.autoend", "off"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  const view = () => page.evaluate(() => ({ v: acPlay().base_view, buttons: Array.from(document.querySelectorAll("#baseBuild button")).map((b) => ({ k: +b.dataset.kind, on: b.getAttribute("aria-pressed") === "true", txt: b.textContent })) }));
  let achieved = "";
  try {
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=12");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 12, null, { timeout: 60000 });
    const id = await page.evaluate(() => { const b = listBases().find((q) => q.faction === ada.ac_player_slot()); openBaseView(b.id); return b.id; });
    let s = await view();
    const rover = await page.evaluate(() => ((ada.ac_research(ada.ac_player_slot(), 0) >> 4) & 1) === 1);
    const kn = await page.evaluate(() => ada.ac_research(ada.ac_player_slot(), 0));
    const want = [0, 1].concat(rover ? [2] : [], (kn >> 2) & 1 && !(s.v.facs & 1) ? [3] : [], (kn >> 3) & 1 && !(s.v.facs & 2) ? [4] : [], s.v.works >= 0 ? [5] : [], kn & 1 ? [10] : [], (kn >> 1) & 1 && !(s.v.facs & 64) ? [11] : [], (kn >> 7) & 1 && !(s.v.facs & 128) ? [12] : [], (kn >> 4) & 1 && !(s.v.facs & 256) ? [13] : [], (kn >> 6) & 1 && !(s.v.facs & 512) ? [14] : [], [-1]);   // v0.28.4: the worker is offered once Soil Lore is known; v0.28.6: the wave facilities after their advances
    need(s.v && s.v.id === id && s.buttons.map((b) => b.k).join() === want.join(), "build buttons: " + JSON.stringify([s.buttons, want]));
    need(s.buttons.find((b) => b.k === -1).on && !s.v.chosen, "Auto is not the starting choice: " + JSON.stringify(s.buttons));
    // refusals of the core: another side's base, an unknown base, a kind out of range
    const other = await page.evaluate(() => (listBases().find((q) => q.faction !== ada.ac_player_slot()) || {}).id || 0);
    need(await page.evaluate(([o]) => [o ? act(6, o, 1, 0, "test") : 2, act(6, 999, 1, 0, "test"), act(6, 0, 1, 0, "test")].every((r) => r !== 0), [other]), "a bad build order was taken");
    if (!rover) need(await page.evaluate((b) => act(6, b, 2, 0, "test"), id) !== 0, "a rover was taken before Light Frames");
    // choose scouts and keep them
    await page.click('#baseBuild button[data-kind="1"]');
    s = await view();
    need(s.v.build === 1 && s.v.chosen && s.buttons.find((b) => b.k === 1).on && !s.buttons.find((b) => b.k === -1).on, "the scout choice: " + JSON.stringify([s.v.build, s.v.chosen, s.buttons]));
    need((await page.evaluate(() => document.getElementById("baseRows").textContent)).includes(s.v.cost + ")") || (await page.evaluate(() => document.getElementById("baseRows").textContent)).includes("/" + s.v.cost), "the production line shows the new cost");
    let built = 0;
    for (let i = 0; i < 30 && built < 2; i++) built += await page.evaluate((b) => { const n0 = eventLines.length; act(1, 0, 0, 0, "test"); return eventLines.slice(n0).filter((e) => e.kind === 7 && e.a === b && e.b === 1).length; }, id);
    s = await view();
    need(built >= 2 && s.v.build === 1 && s.v.chosen, "the choice was not kept: " + JSON.stringify([built, s.v.build, s.v.chosen]));
    // Auto in the base view, then a choice and Autoplay: the AI chooses again
    await page.click('#baseBuild button[data-kind="-1"]');
    s = await view();
    need(!s.v.chosen && s.buttons.find((b) => b.k === -1).on, "Auto in the base view did not give the choice back");
    await page.click('#baseBuild button[data-kind="0"]');
    need((await view()).v.chosen, "the pod choice");
    for (const code of ["de", "es", "fr", "en"]) {
      await page.evaluate((c) => { lang = c; applyLang(); }, code);
      need((await view()).buttons.some((b) => b.txt === AUTO[code]), code + ": the Auto button is not in this language");
    }
    const f9 = await page.evaluate((b) => acReport("", "build").custom.yields.bases.find((q) => q.id === b), id);
    need(f9 && f9.build === 0 && f9.chosen === true, "F9 base build " + JSON.stringify(f9));
    await page.evaluate(() => act(4, 0, 0, 0, "test"));
    s = await view();
    need(!s.v.chosen, "Autoplay did not take the choice back");
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = `base ${id}: ${built} scouts built on the kept choice, rover button ${rover ? "shown" : "hidden"} (Light Frames ${rover ? "known" : "not known"})`;
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} build: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} build: ok (${checks} checks: buttons per kind, Auto at start, refusals, kept choice, Auto button, Autoplay, 4 languages, F9)\n  ${name} ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
