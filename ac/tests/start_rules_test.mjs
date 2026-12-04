// v0.24.1 browser check (dev only) for the start rules: on a new game the first base founds itself from the
// settler pod on the start tile and one scout is left with its normal move; the landing screen has a new-game
// setting "found the first base by hand" that keeps the old start (pod waits for the player). WebKit (GTK
// MiniBrowser), Firefox, Chromium, one after the other. Built-in data only (no zip, nothing private).
// usage: node tests/start_rules_test.mjs [webkit|firefox|chromium ...]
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
// Written out here, not read from the page
const LABEL = { en: "Found the first base by hand", de: "Erste Basis von Hand gründen", es: "Fundar la primera base a mano", fr: "Fonder la première base à la main" };
const SC = { LANDING: 10, GAME: 11 };
const SEEDS = [7919, 1, 4242, 99991];
let failed = 0, checks = 0;
for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  // open the page, go to the landing screen; `hand` = null leave the box as it is, true/false set it by a real click
  async function toLanding(seed, hand) {
    await page.goto(base + "?mapseed=" + seed);
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.facnames"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); renderFlow(); });
    await page.click('#menuItems button[data-item="1"]');
    await page.waitForFunction((s) => ada.ac_flow_screen() === s, SC.LANDING, { timeout: 15000 });
    if (hand !== null) { const on = await page.isChecked("#pfHand"); if (on !== hand) await page.click("#pfHand"); }
  }
  async function begin() {
    await page.click("#pfOk");
    await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 20000 });
    await page.locator("#mapCanvas").focus();
  }
  const mine = () => page.evaluate(() => { const p = acPlay(); return { turn: p.turn, sel: p.sel, player: p.player, actions: ada.ac_log_count(), log: Array.from({ length: ada.ac_log_count() }, (_, i) => [1, 2, 3, 4, 5].map((f) => ada.ac_log(i + 1, f))),
    units: p.units.filter((u) => u.alive && u.faction === p.player), others: p.units.filter((u) => u.alive && u.faction !== p.player), bases: p.bases.filter((b) => b.faction === p.player), allBases: p.bases, hash: p.hash }; });
  try {
    // ---------- the box on the landing screen: present, unticked by default, four languages ----------
    await toLanding(7919, null);
    need(await page.locator("#pfHand").count() === 1, "no #pfHand box on the landing screen");
    need(await page.isChecked("#pfHand") === false, "the by-hand box is ticked by default (auto-found must be the default)");
    for (const code of ["en", "de", "es", "fr"]) {
      await page.evaluate((c) => { lang = c; applyLang(); renderFlow(); }, code);
      need((await page.textContent("#pfHandText")).trim() === LABEL[code], "label " + code + ": " + (await page.textContent("#pfHandText")).trim());
    }
    await page.evaluate(() => { lang = "en"; applyLang(); renderFlow(); });

    // ---------- by hand ON: the old start (pod waits, no base, scout beside it) ----------
    await toLanding(7919, true);
    need(await page.evaluate(() => localStorage.getItem("ac.foundhand")) === "1", "by-hand setting not stored");
    await begin();
    let h = await mine();
    const podH = h.units.find((u) => u.kind === 0), scH = h.units.find((u) => u.kind === 1);
    need(h.units.length === 2 && podH && scH, "by hand: units " + JSON.stringify(h.units));
    need(h.bases.length === 0 && h.allBases.length === 0 && h.actions === 0 && h.turn === 1, "by hand: base or action before the player asked " + JSON.stringify([h.bases.length, h.actions, h.turn]));
    need(h.sel === podH.id, "by hand: the pod is not selected");
    await page.evaluate(() => foundBase());
    h = await mine();
    need(h.bases.length === 1 && h.bases[0].x === podH.x && h.bases[0].y === podH.y && h.units.length === 1 && h.units[0].kind === 1, "by hand: manual found " + JSON.stringify([h.bases, h.units]));
    need(h.log.length === 1 && h.log[0][0] === 3 && h.log[0][1] === podH.id, "by hand: log " + JSON.stringify(h.log));
    const handHash = h.hash;

    // ---------- setting is remembered; a new game after a reload still shows it ticked; untick -> auto ----------
    await toLanding(7919, null);
    need(await page.isChecked("#pfHand") === true, "by-hand box forgot its state after a reload");
    await page.click("#pfHand");
    need(await page.evaluate(() => localStorage.getItem("ac.foundhand")) !== "1", "unticking did not clear the setting");

    // ---------- default: auto-found, several seeds ----------
    for (const seed of SEEDS) {
      await toLanding(seed, false);
      await begin();
      const a = await mine();
      const scouts = a.units.filter((u) => u.kind === 1), pods = a.units.filter((u) => u.kind === 0);
      need(pods.length === 0 && scouts.length === 1 && a.units.length === 1, seed + ": units left " + JSON.stringify(a.units));
      need(scouts[0] && scouts[0].moves === scouts[0].max && scouts[0].moves >= 1, seed + ": scout moves " + JSON.stringify(scouts[0]));
      need(a.bases.length === 1, seed + ": bases " + a.bases.length);
      need(a.turn === 1, seed + ": the turn moved on (" + a.turn + ")");
      need(a.log.length === 1 && a.log[0][0] === 3 && a.log[0][4] === 0 && a.log[0][2] === 0 && a.log[0][3] === 0, seed + ": action log " + JSON.stringify(a.log));
      need(a.sel === (scouts[0] || {}).id, seed + ": selection is not the scout (" + a.sel + ")");
      need(a.others.filter((u) => u.kind === 0).length >= 1 && a.allBases.length === 1, seed + ": the other side founded early or lost its pod " + JSON.stringify(a.others));
      // the base is on the tile of the pod: same seed by hand puts the pod there
      if (seed === 7919) {
        need(a.bases[0].x === podH.x && a.bases[0].y === podH.y, "auto base is not on the pod's start tile " + JSON.stringify([a.bases[0], podH]));
        need(a.units[0].x === scH.x && a.units[0].y === scH.y, "scout start tile differs from the by-hand start");
        // the same state as by hand + manual found (same actions, same hash)
        need(a.hash === handHash, "auto start hash " + a.hash + " differs from hand + found " + handHash);
      }
      const r = await page.evaluate(() => acReport("", "start").custom.start_rules);
      need(r && r.mode === "auto" && r.result === 0 && r.pod_unit > 0 && r.units_left === 1 && r.bases === 1, seed + ": F9 start_rules " + JSON.stringify(r));
    }

    // ---------- the scout moves normally (numpad 6 east, or any step the land allows), no turn change ----------
    await toLanding(7919, false);
    await begin();
    const before = await mine(), sc = before.units[0];
    let moved = null;
    for (const code of ["Numpad6", "Numpad4", "Numpad8", "Numpad2", "Numpad9", "Numpad3", "Numpad1", "Numpad7"]) {
      await page.keyboard.press(code);
      const now = await mine();
      if (now.units[0].x !== sc.x || now.units[0].y !== sc.y) { moved = [code, now]; break; }
    }
    need(moved && moved[1].units[0].moves === 0 && moved[1].turn === 1, "scout could not make its move " + JSON.stringify(moved && moved[1].units));
    // the other side still founds on the first end of turn, as before
    await page.click("#endTurnBtn");
    await page.waitForFunction(() => acPlay().turn === 2, null, { timeout: 8000 });
    const after = await mine();
    need(after.allBases.length === 2 && after.units.length === 1 && after.units[0].moves === after.units[0].max, "after end of turn " + JSON.stringify([after.allBases.length, after.units]));
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} start rules: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} start rules: ok (${checks} checks: box default off and 4 languages, auto-found at 4 seeds with one scout left and the base on the pod tile, by-hand start unchanged and equal in hash, setting remembered, F9 record, scout moves, other side founds on turn end)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
