// v0.29.3 browser check (dev only) of the in-game menus (Robert, 2026-12-07: "The points that are available are whats important. Even if they are
// just implemented greyed out for now."): Menu opens a strip of nine headings; each heading opens its dropdown with every entry of the target, in
// order, with the target's shortcut; the entries we have are enabled and work, the rest are disabled with a "Not in yet" tooltip (4 languages);
// the start screen enables Resume Game and Credits and explains Scenarios and Multiplayer; F9 has custom.menus with the clicks.
// usage: node tests/menus_test.mjs [webkit|firefox|chromium ...]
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
// The target's entries per heading (our ids), in order; "*" marks the ones we have (enabled). Ours-only entries: game.rules, game.replayrep (v0.29.4), map.yields, act.clean, terra.stop, help.report, help.scan.
const WANT = {
  game: "menus prefs *warn adv *autoprefs *av *mapprefs *save *load resign *newgame *quit *rules *replayrep",
  hq: "society priorities *goal workshop library *labs *energy *bases projects orbit military *score milestones fame *comms buyout goals",
  net: "chat voice pause custom time basemsg bonus *endturn resume",
  map: "view *zin *zout *zstdin *zstdout *zfullin *zfullout flat grid basegrid routes patrols survey *names *yields namelm eraselm *findbase prevpos nextpos *center",
  act: "*found join raze longfire airdrop detonate gate convoy wreck disband automate explore patrol strike airguard *goto groupgo assemble gohome sethome movenow movelater unload upgrade handover defender *sentry alert hold10 *hold skip *clean",
  terra: "*plot enrich *stone sun *timber *road track bunker airstrip *mast *cleargrowth plantgrowth condenser mirror bore water raise lower level combosun combostone roadto trackto autoroads autotrack automasts autoclear improvehome autoworker *stop",
  scen: "editor seeall mkunit edunit grant edadv sides level reserve year remside reside remunits replay films resetadv resetall diplo persona strategy custrules scrules params victory undo redo loadsc savesc",
  edit: "savemap loadmap heights rocks rivers specials pods works cover placelm remlm minorlm placeat removeat paint brush round climate slowgen fastgen growth randrocks randres togres clear poles clearbases clearworks editoronly",
  help: "index *basics more advances facilities hprojects hsociety hsides units frames arms armor power abilities tourui tourland tourbase toursoc tourshop unrest *report *scan *about *version"
};
const HEADS = ["game", "hq", "net", "map", "act", "terra", "scen", "edit", "help"];
const HEAD_EN = "Game|HQ|Network|Map|Action|Terraform|Scenario|Edit Map|Help";
const SOON = { en: "Not in yet", de: "Noch nicht drin", es: "Aún no está", fr: "Pas encore là" };
const KEYS = { "game.save": "Ctrl+S", "game.load": "Ctrl+L", "hq.energy": "F3", "map.zin": "Z", "map.names": "Ctrl+N", "act.found": "B", "act.hold": "H", "act.clean": "C", "hq.milestones": "", "map.center": "" };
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
  const notes = [];
  try {
    await page.goto(base + "?mapseed=7919&seed=7919&menudelay=20&autocap=2");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    // 1. the start screen: Resume Game and Credits open, Scenarios and Multiplayer greyed with the tooltip
    const title = await page.$$eval("#menuItems button", (bs) => bs.map((b) => ({ off: b.disabled, tip: b.title })));
    need(title.map((b) => (b.off ? 0 : 1)).join("") === "1101011", "start screen open items " + JSON.stringify(title));
    need(title[2].tip === SOON.en && title[4].tip === SOON.en, "Scenarios / Multiplayer tooltip " + JSON.stringify(title));
    await page.click('#menuItems button[data-item="5"]');
    need(await page.evaluate(() => document.getElementById("menuDlg").open && /Carbon & Code/.test(document.getElementById("menuCredits").textContent) && ada.ac_flow_screen() === 0), "Credits shows our credits and stays on the start screen");
    await page.click("#menuDlgClose");
    await page.click('#menuItems button[data-item="3"]');
    need(await page.evaluate(() => document.getElementById("loadDlg").open), "Resume Game opens the load window");
    await page.click("#loadClose");
    // 2. into a game (Auto lands and stops after 2 turns)
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() >= 2, null, { timeout: 60000 });
    await page.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); closeResearchDone && closeResearchDone(); });
    await page.click("#menuGameBtn");
    const heads = await page.$$eval("#menuStrip button.mhead", (bs) => bs.map((b) => b.dataset.menu + "=" + b.textContent));
    need(heads.map((h) => h.split("=")[0]).join(" ") === HEADS.join(" "), "headings " + heads.join(", "));
    need(heads.map((h) => h.split("=")[1]).join("|") === HEAD_EN, "heading words " + heads.join(", "));
    let total = 0, built = 0;
    for (const m of HEADS) {
      await page.click("#mh-" + m);
      const rows = await page.$$eval("#menuDrop button.mentry", (bs) => bs.map((b) => ({ e: b.dataset.entry, off: b.disabled, aria: b.getAttribute("aria-disabled"), tip: b.title, key: b.querySelector(".mk").textContent, label: b.querySelector(".ml").textContent, vis: b.getBoundingClientRect().width > 0 })));
      const want = WANT[m].split(" ");
      need(rows.map((r) => r.e).join(" ") === want.map((w) => m + "." + w.replace("*", "")).join(" "), m + " entries " + rows.map((r) => r.e).join(" "));
      for (let i = 0; i < Math.min(rows.length, want.length); i++) {
        const r = rows[i], on = want[i].startsWith("*");
        if (on) need(!r.off && r.aria !== "true" && r.tip === "", r.e + " should be enabled " + JSON.stringify(r));
        else need(r.off && r.aria === "true" && r.tip === SOON.en, r.e + " should be greyed with the tooltip " + JSON.stringify(r));
        need(r.label.length > 0 && r.vis, r.e + " has no label or is not shown");
        if (r.e in KEYS) need(r.key === KEYS[r.e], r.e + " shortcut " + JSON.stringify(r.key));
        total++; if (on) built++;
      }
      need(await page.isVisible("#menuDrop") && await page.evaluate((mm) => document.getElementById("mh-" + mm).getAttribute("aria-expanded") === "true", m), m + " dropdown not open");
    }
    notes.push(`${total} entries, ${built} in, ${total - built} not in yet`);
    // 3. the built entries work: zoom, names, budget, comms, research, map prefs, find base, version, quit
    const z0 = await page.evaluate(() => zoomIx);
    await page.click("#mh-map"); await page.click("#mn-map-zfullout");
    need(await page.evaluate(() => zoomIx === 0 && document.getElementById("menuPop").hidden), "Full Zoom Out: zoom " + await page.evaluate(() => zoomIx));
    await page.click("#menuGameBtn"); await page.click("#mh-map"); await page.click("#mn-map-zstdin");
    need(await page.evaluate(() => zoomIx === PLAY_ZOOM_IX), "Standard Zoom: zoom " + await page.evaluate(() => zoomIx) + " (was " + z0 + ")");
    const lab0 = await page.evaluate(() => showLabels);
    await page.click("#menuGameBtn"); await page.click("#mh-map"); await page.click("#mn-map-names");
    need(await page.evaluate((l) => showLabels === !l, lab0), "Names and Production toggles the names");
    await page.click("#menuGameBtn"); await page.click("#mh-hq"); await page.click("#mn-hq-energy");
    need(await page.evaluate(() => document.getElementById("budgetDlg").open), "Energy Budget opens the budget"); await page.click("#budClose");
    await page.click("#menuGameBtn"); await page.click("#mh-hq"); await page.click("#mn-hq-comms");
    need(await page.evaluate(() => document.getElementById("commsDlg").open), "Comms opens the comms window"); await page.click("#commsClose");
    await page.click("#menuGameBtn"); await page.click("#mh-hq"); await page.click("#mn-hq-goal");
    need(await page.evaluate(() => document.getElementById("resDlg").open), "Research Goal opens the research window"); await page.click("#resClose");
    await page.click("#menuGameBtn"); await page.click("#mh-game"); await page.click("#mn-game-mapprefs");
    const mp = await page.$$eval("#menuDlgBody button", (bs) => bs.map((b) => b.dataset.src));
    need(mp.join(" ") === "yieldsBtn labelsBtn", "Map Display holds Yields and Names " + mp.join(" "));
    const y0 = await page.evaluate(() => yieldsOn()); await page.click('#menuDlgBody button[data-src="yieldsBtn"]');
    need(await page.evaluate((y) => yieldsOn() === !y, y0), "Map Display: the Yields toggle works"); await page.click('#menuDlgBody button[data-src="yieldsBtn"]'); await page.click("#menuDlgClose");
    await page.click("#menuGameBtn"); await page.click("#mh-map"); await page.click("#mn-map-findbase");
    const fb = await page.$$eval("#menuDlgBody button", (bs) => bs.length);
    need(fb >= 1, "Find Base lists your bases (" + fb + ")");
    if (fb) { await page.click("#menuDlgBody button"); need(await page.evaluate(() => !document.getElementById("menuDlg").open && mapSel >= 0), "Find Base selects the base"); }
    await page.click("#menuGameBtn"); await page.click("#mh-help"); await page.click("#mn-help-version");
    need(await page.evaluate(() => document.getElementById("menuVersion").textContent.includes(STAMP)), "Show Version shows the stamp"); await page.click("#menuDlgClose");
    // a greyed entry does nothing and closes nothing
    await page.click("#menuGameBtn"); await page.click("#mh-act");
    await page.click("#mn-act-disband", { force: true }).catch(() => {});
    need(await page.evaluate(() => !document.getElementById("menuPop").hidden && !document.querySelector("dialog[open]")), "a greyed entry changed something");
    // Escape closes, outside click closes
    await page.keyboard.press("Escape");
    need(await page.evaluate(() => document.getElementById("menuPop").hidden), "Escape closes the menu");
    // 4. bound keys: Ctrl+S saves, F3 opens the budget, Z zooms in, Ctrl+P is swallowed
    await page.evaluate(() => { zoomIx = 2; document.getElementById("mapCanvas").focus(); });
    await page.keyboard.press("z");
    need(await page.evaluate(() => zoomIx === 3), "Z zooms in " + await page.evaluate(() => zoomIx));
    await page.keyboard.press("F3");
    need(await page.evaluate(() => document.getElementById("budgetDlg").open), "F3 opens the budget"); await page.click("#budClose");
    const pd = await page.evaluate(() => { const e = new KeyboardEvent("keydown", { key: "p", ctrlKey: true, bubbles: true, cancelable: true }); document.body.dispatchEvent(e); const e2 = new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true, cancelable: true }); document.body.dispatchEvent(e2); return [e.defaultPrevented, e2.defaultPrevented]; });
    need(pd[0] && pd[1], "Ctrl+P / Ctrl+S not taken from the browser " + JSON.stringify(pd));
    // 5. four languages: headings and the tooltip
    const seen = new Set();
    for (const code of ["en", "de", "es", "fr"]) {
      const s = await page.evaluate((c) => { lang = c; applyLang(); document.getElementById("menuGameBtn").click(); document.getElementById("mh-scen").click();
        const r = { heads: Array.from(document.querySelectorAll("#menuStrip button")).map((b) => b.textContent).join("|"), tip: document.querySelector("#menuDrop button.mentry").title, first: document.querySelector("#menuDrop .ml").textContent };
        document.getElementById("menuGameBtn").click(); return r; }, code);
      need(s.tip === SOON[code], code + " tooltip " + s.tip);
      seen.add(s.heads + s.first);
    }
    need(seen.size === 4, "the four languages differ");
    await page.evaluate(() => { lang = "en"; applyLang(); });
    // 6. Quit asks, then goes to the start screen; F9 has the menus and the clicks
    const rep = await page.evaluate(() => buildReport("test", "").custom.menus);
    need(rep && rep.entries === total && rep.built === built && rep.headings.length === 9 && rep.clicks.some((c) => c.id === "map.zfullout" && c.built), "F9 custom.menus " + JSON.stringify(rep && { e: rep.entries, b: rep.built, c: rep.clicks.length }));
    await page.click("#menuGameBtn"); await page.click("#mh-game"); await page.click("#mn-game-quit");
    need(await page.evaluate(() => document.getElementById("menuDlg").open && !!document.getElementById("menuQuitOk")), "Quit asks first");
    await page.click("#menuQuitOk");
    await page.waitForFunction(() => !document.getElementById("title").hidden && ada.ac_flow_screen() === 0, null, { timeout: 10000 }).catch(() => {});
    need(await page.evaluate(() => !document.getElementById("title").hidden && ada.ac_flow_screen() === 0), "Quit goes to the start screen");
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} menus: FAIL\n  ${bad.slice(0, 40).join("\n  ")}${bad.length > 40 ? "\n  ... " + (bad.length - 40) + " more" : ""}`); }
  else console.log(`${name} menus: ok (${checks} checks: start screen items, 9 headings, every entry in order with its state and tooltip, built entries work, keys, 4 languages, Quit, F9)\n  ${name} ${notes.join("; ")}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
