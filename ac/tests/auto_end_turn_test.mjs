// v0.24.2 browser check (dev only) for the automatic end of turn: once none of the player's units has a move
// left, the turn ends by itself after a short delay (default on; a remembered setting turns it off; en/de/es/fr);
// not while a drag or a refusal note is showing, not while Autoplay runs, not before any order was given; the
// manual End Turn button keeps working; F9 reports setting and count. WebKit (GTK MiniBrowser), Firefox,
// Chromium, one after the other. Built-in data only (no zip, nothing private).
// usage: node tests/auto_end_turn_test.mjs [webkit|firefox|chromium ...]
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
const BTN = { en: ["End turn auto: on", "End turn auto: off"], de: ["Zug automatisch: an", "Zug automatisch: aus"], es: ["Fin de turno auto: sí", "Fin de turno auto: no"], fr: ["Fin de tour auto : oui", "Fin de tour auto : non"] };
const SC = { LANDING: 10, GAME: 11 };
const DIRS = ["Numpad6", "Numpad4", "Numpad8", "Numpad2", "Numpad9", "Numpad3", "Numpad1", "Numpad7"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0, checks = 0;
for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  async function start(seed, hand, clearSettings) {
    await page.goto(base + "?mapseed=" + seed);
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(([hand, clr]) => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.facnames"); if (clr) localStorage.removeItem("ac.autoend"); if (hand) localStorage.setItem("ac.foundhand", "1"); else localStorage.removeItem("ac.foundhand"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); renderFlow(); }, [hand, clearSettings]);
    await page.click('#menuItems button[data-item="1"]');
    await page.waitForFunction((s) => ada.ac_flow_screen() === s, SC.LANDING, { timeout: 15000 });
    await page.click("#pfOk");
    await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 20000 });
    await page.locator("#mapCanvas").focus();
  }
  const st = () => page.evaluate(() => { const p = acPlay(); return { turn: p.turn, actions: ada.ac_log_count(), units: p.units.filter((u) => u.alive && u.faction === p.player), bases: p.bases.filter((b) => b.faction === p.player).length,
    last: ada.ac_log_count() ? [1, 2, 3, 4, 5].map((f) => ada.ac_log(ada.ac_log_count(), f)) : null }; });
  const f9 = () => page.evaluate(() => acReport("", "autoend").custom.auto_end_turn);
  // press numpad keys until the scout has moved (a direction can be sea); returns the page time of the move
  async function stepScout() {
    const s0 = (await st()).units.find((u) => u.kind === 1);
    for (const code of DIRS) {
      await page.keyboard.press(code);
      const s1 = (await st()).units.find((u) => u.kind === 1);
      if (s1.x !== s0.x || s1.y !== s0.y) return Date.now();
    }
    return 0;
  }
  const waitTurn = async (t, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if ((await st()).turn >= t) return Date.now(); await sleep(25); } return 0; };
  try {
    // ---------- button, default on, four languages ----------
    await start(7919, false, true);
    need(await page.locator("#autoEndBtn").count() === 1, "no #autoEndBtn");
    for (const code of ["en", "de", "es", "fr"]) {
      await page.evaluate((c) => { lang = c; applyLang(); refreshButtons(); }, code);
      const tx = (await page.textContent("#autoEndBtn")).trim();
      need(tx === BTN[code][0], "button on " + code + ": " + tx);
    }
    await page.evaluate(() => { lang = "en"; applyLang(); refreshButtons(); });
    need(await page.getAttribute("#autoEndBtn", "aria-pressed") === "true", "aria-pressed not true by default");
    let r = await f9();
    need(r && r.setting === "on" && r.count === 0 && r.delay_ms >= 400 && r.delay_ms <= 600, "F9 at start " + JSON.stringify(r));

    // ---------- default: the last move ends the turn by itself after the delay, no pop-up ----------
    let s = await st();
    need(s.turn === 1 && s.units.length === 1 && s.units[0].moves === 1, "start " + JSON.stringify(s));
    await sleep(900);
    need((await st()).turn === 1, "the turn ended with no order given");
    const tMove = await stepScout();
    need(tMove > 0, "the scout could not move");
    s = await st();
    need(s.turn === 1 && s.units[0].moves === 0, "right after the last move: " + JSON.stringify([s.turn, s.units[0].moves]));
    need(await page.evaluate(() => !document.querySelector("dialog[open]") && document.getElementById("moveNote").hidden), "a dialog or note is showing after the move");
    const tEnd = await waitTurn(2, 3000);
    need(tEnd > 0, "the turn did not end by itself");
    need(tEnd - tMove >= 330 && tEnd - tMove <= 1500, "delay " + (tEnd - tMove) + " ms is not about half a second");
    s = await st();
    need(s.last && s.last[0] === 1 && s.last[4] === 0 && s.last[1] === 0, "last action is not the ordinary end turn " + JSON.stringify(s.last));
    need(s.units[0].moves === s.units[0].max && s.turn === 2, "scout has no moves again in turn 2 " + JSON.stringify(s.units));
    need(await page.evaluate(() => document.querySelectorAll("dialog[open]").length === 0 && document.getElementById("moveNote").hidden && document.getElementById("rulesPanel").hidden), "a pop-up came up between turns");
    r = await f9();
    need(r.count === 1 && r.setting === "on" && r.last && r.last.turn === 1, "F9 after auto end " + JSON.stringify(r));
    need(await page.evaluate(() => turnSummaries[turnSummaries.length - 1].by) === "auto-end", "turn summary is not marked auto-end");
    // no order -> no auto end; the manual button still ends the turn
    await sleep(1200);
    need((await st()).turn === 2, "turn 2 ended with no order");
    await page.click("#endTurnBtn");
    await page.waitForFunction(() => acPlay().turn === 3, null, { timeout: 5000 });
    r = await f9();
    need(r.count === 1, "manual end counted as automatic " + JSON.stringify(r));

    // ---------- not while a drag is held ----------
    { const sc = (await st()).units[0];
      const [cx, cy] = await page.evaluate(([x, y]) => { const [sx, sy] = acMap().tileScreen(x, y); const b = mapCanvas.getBoundingClientRect(); return [b.left + sx, b.top + sy]; }, [sc.x, sc.y]);
      const t0 = await stepScout(); need(t0 > 0, "no step before the drag");
      const sc2 = (await st()).units[0];
      const [px, py] = await page.evaluate(([x, y]) => { const [sx, sy] = acMap().tileScreen(x, y); const b = mapCanvas.getBoundingClientRect(); return [b.left + sx, b.top + sy]; }, [sc2.x, sc2.y]);
      void cx; void cy;
      await page.mouse.move(px, py); await page.mouse.down(); await page.mouse.move(px + 60, py, { steps: 4 });
      need(await page.evaluate(() => !!acMap().drag), "no drag started");
      await sleep(1300);
      need((await st()).turn === 3, "the turn ended while a drag was held");
      await page.mouse.move(px, py, { steps: 3 }); await page.mouse.up();
      need(await waitTurn(4, 3500) > 0, "the turn did not end after the drag was released");
    }

    // ---------- not while a refusal note shows ----------
    { const t0 = await stepScout(); need(t0 > 0, "no step before the refusal");
      await page.keyboard.press("Numpad6");   // no moves left: refused, a note shows
      need(await page.evaluate(() => !document.getElementById("moveNote").hidden), "no refusal note");
      await sleep(1000);
      need((await st()).turn === 4, "the turn ended while the refusal note was showing");
      await page.waitForFunction(() => document.getElementById("moveNote").hidden, null, { timeout: 5000 });
      need(await waitTurn(5, 3500) > 0, "the turn did not end after the note went away");
    }

    // ---------- not while a panel (the rules window) is open ----------
    { const t0 = await stepScout(); need(t0 > 0, "no step before the panel");
      await page.evaluate(() => document.getElementById("rulesBtn").click());
      need(await page.evaluate(() => !document.getElementById("rulesPanel").hidden), "the rules panel did not open");
      await sleep(1300);
      need((await st()).turn === 5, "the turn ended while a panel was open");
      await page.evaluate(() => document.getElementById("rulesClose").click());
      need(await waitTurn(6, 3500) > 0, "the turn did not end after the panel was closed");
    }

    // ---------- setting off, remembered after a reload ----------
    await page.click("#autoEndBtn");
    need(await page.evaluate(() => localStorage.getItem("ac.autoend")) === "off", "setting not stored");
    need((await page.textContent("#autoEndBtn")).trim() === BTN.en[1] && await page.getAttribute("#autoEndBtn", "aria-pressed") === "false", "button after switching off");
    { const t0 = await stepScout(); need(t0 > 0, "no step with the setting off");
      await sleep(1400);
      s = await st(); need(s.turn === 6 && s.units[0].moves === 0, "turn ended with the setting off " + JSON.stringify([s.turn, s.units[0].moves]));
      r = await f9(); need(r.setting === "off", "F9 setting off " + JSON.stringify(r));
      await page.click("#endTurnBtn");
      await page.waitForFunction(() => acPlay().turn === 7, null, { timeout: 5000 });
    }
    await start(7919, false, false);
    need(await page.getAttribute("#autoEndBtn", "aria-pressed") === "false", "setting forgotten after a reload");
    await page.click("#autoEndBtn");
    need(await page.evaluate(() => localStorage.getItem("ac.autoend")) !== "off", "switching on did not clear the setting");

    // ---------- Autoplay running: it ends the turns, the automatic end stays out of it ----------
    await start(7919, false, true);
    await page.click("#autoBtn");
    await page.waitForFunction(() => acPlay().turn >= 3, null, { timeout: 20000 });
    await page.click("#autoBtn");
    r = await f9();
    need(r.count === 0, "automatic end counted while Autoplay ran " + JSON.stringify(r));
    need(await page.evaluate(() => turnSummaries.every((x) => x.by === "autoplay")), "a turn was not ended by autoplay");

    // ---------- by hand start: the pod keeps the turn open until it is used ----------
    await start(7919, true, true);
    { s = await st();
      const sc = s.units.find((u) => u.kind === 1), pod = s.units.find((u) => u.kind === 0);
      await page.evaluate((id) => { selUnit = id; }, sc.id);
      const t0 = await stepScout(); need(t0 > 0, "no scout step in the by-hand start");
      await sleep(1300);
      s = await st(); need(s.turn === 1 && s.units.some((u) => u.kind === 0 && u.moves === 1), "the turn ended with the pod unused " + JSON.stringify(s.units));
      await page.evaluate((id) => { selUnit = id; foundBase(); }, pod.id);
      need(await waitTurn(2, 3500) > 0, "the turn did not end after the last unit (the pod) was used");
    }
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} auto end turn: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} auto end turn: ok (${checks} checks: button and 4 languages, ends after the last move by itself with the delay, ordinary end-turn action, no end without an order, manual button, held drag, refusal note, open panel, setting off and remembered, Autoplay untouched, pod keeps the turn open, F9 record)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
