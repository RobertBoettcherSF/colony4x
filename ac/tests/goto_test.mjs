// v0.30.1 browser check (dev only) for go-to orders (MOV-09): G then a tile, or a click on a tile more than one step away, sends the selected unit
// along the core's safe walk, one ordinary move per step; with the automatic end of turn on the unit arrives with no further input, the order
// ends on arrival, when a rival is near, or with no way; a move by hand or H (sentry) ends it; the text is in en, de, es and fr; F9 custom.goto
// counts orders given, arrived and interrupted. Built-in data only. usage: node tests/goto_test.mjs [webkit|firefox|chromium ...]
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
  const f9 = () => page.evaluate(() => acReport("", "goto").custom.goto);
  let sid = 0;
  const scout = async () => (await st()).units.find((u) => (sid ? u.id === sid : u.kind === 1));
  // a unit built meanwhile would wait for orders and keep the turn open: park everything but the walker on sentry
  const park = () => page.evaluate((id) => { for (const u of waitingUnits()) if (u.id !== id) toggleHold(u.id); }, sid);
  // a land tile that the core says is n steps away for that unit (scan order), as the page sees it
  const target = (id, lo, hi, rev) => page.evaluate(([id, lo, hi, rev]) => {
    const u = unitById(id), w = mapData.w;
    for (let dy = -16; dy <= 16; dy++) for (let dx = -32; dx <= 32; dx++) {
      const x = (((u.x + (rev ? -dx : dx)) % w) + w) % w, y = u.y + (rev ? -dy : dy); if (y < 0 || y >= mapData.rows) continue;
      const n = ada.ac_goto(id, x, y, 0); if (n >= lo && n <= hi) return { x, y, n };
    }
    return null;
  }, [id, lo, hi, !!rev]);
  const sea = (id) => page.evaluate((id) => {
    const u = unitById(id), w = mapData.w;
    for (let dy = -8; dy <= 8; dy++) for (let dx = -16; dx <= 16; dx++) {
      const x = (((u.x + dx) % w) + w) % w, y = u.y + dy; if (y < 0 || y >= mapData.rows) continue;
      if (ada.ac_terrain(x, y) < 0 && ada.ac_goto(id, x, y, 0) === -1) return { x, y };
    }
    return null;
  }, id);
  const clickTile = (x, y) => page.evaluate(([x, y]) => { handleMapClick(ada.ac_map_index(x, y)); }, [x, y]);
  const waitFor = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await sleep(100); } return false; };
  try {
    // ---------- the text, four languages ----------
    await start(4242, false, true);
    for (const code of ["en", "de", "es", "fr"]) {
      const tx = await page.evaluate((c) => { lang = c; applyLang(); const k = ["goto_pick", "goto_none", "on_goto", "units_waiting", "units_waiting_none", "note_goto_arrived", "note_goto_rival", "note_goto_blocked", "note_goto_none", "note_woke"]; return k.map((q) => t(q, { a: "A", b: "B" })); }, code);
      need(tx.every((s) => s && s.length > 3 && !/^(goto_|on_goto|units_|note_)/.test(s)), "text missing in " + code + ": " + JSON.stringify(tx));
    }
    await page.evaluate(() => { lang = "en"; applyLang(); });
    // ---------- G, then a tile: the scout walks there by itself (auto end of turn on) ----------
    let s = await scout();
    need(!!s && s.moves > 0, "no scout");
    sid = s.id;
    const tg = await target(s.id, 7, 10);
    need(!!tg, "no target 7 to 10 steps away");
    let r = await f9();
    need(r && r.given === 0 && r.arrived === 0 && r.goto_orders.length === 0, "F9 at start " + JSON.stringify(r));
    await page.keyboard.press("g");
    need(await page.evaluate(() => gotoArmed === true), "G did not arm the pick");
    await clickTile(tg.x, tg.y);
    r = await f9();
    need(r.given === 1 && r.goto_orders.length + r.arrived === 1, "order not given " + JSON.stringify(r));
    need(await page.evaluate(() => gotoArmed === false), "the pick stayed armed");
    const t0 = (await st()).turn;
    need(await waitFor(async () => { await park(); const q = await scout(); return q && q.x === tg.x && q.y === tg.y; }, 40000), "the scout did not reach the target with no further input");
    r = await f9();
    need(r.arrived === 1 && r.interrupted === 0 && r.goto_orders.length === 0, "F9 after arrival " + JSON.stringify(r));
    const s2 = await st();
    need(s2.turn > t0 || tg.n <= 3, "no turn passed on the way (" + t0 + " to " + s2.turn + ")");
    const srcs = await page.evaluate(() => inputMoves.map((m) => m.source));
    need(srcs.length >= tg.n && srcs.every((q) => q === "goto"), "moves not all by the order: " + JSON.stringify(srcs));
    need(await page.evaluate(() => turnNotes.some((n) => n.key === "note_goto_arrived")), "no arrival note");
    // ---------- a far tile clicked with no G: also an order; the hold flag ends it ----------
    await page.evaluate(() => localStorage.setItem("ac.autoend", "off"));
    s = await scout();
    const tg2 = await target(s.id, 6, 12, true);
    need(!!tg2, "no second target");
    await page.evaluate((id) => { selUnit = id; }, s.id);
    await clickTile(tg2.x, tg2.y);
    r = await f9();
    need(r.given === 2 && r.goto_orders.length === 1 && r.goto_orders[0].unit === sid && r.goto_orders[0].goal[0] === tg2.x, "far click gave no order " + JSON.stringify(r));
    need((await page.evaluate(() => unitOrderText(unitById(selUnit)))).includes("(" + tg2.x + ", " + tg2.y + ")"), "the unit panel does not say where it goes");
    // with the automatic end off the end-turn button advances the walk
    const pos0 = await scout(), turn0 = (await st()).turn;
    await page.click("#endTurnBtn");
    await sleep(300);
    const pos1 = await scout();
    need((await st()).turn === turn0 + 1 && (pos1.x !== pos0.x || pos1.y !== pos0.y || (await f9()).arrived === 2), "the walk did not go on with End Turn " + JSON.stringify([pos0, pos1, turn0, (await st()).turn, await f9()]));
    await page.evaluate((id) => { selUnit = id; toggleHold(id); }, s.id);
    r = await f9();
    need(r.goto_orders.length === 0 && r.sentries.includes(s.id), "H did not end the order " + JSON.stringify(r));
    await page.evaluate((id) => { toggleHold(id); }, s.id);
    // ---------- no way: sea ----------
    const sp = await sea(s.id);
    need(!!sp, "no sea tile");
    await page.evaluate((id) => { selUnit = id; }, s.id);
    const g0 = (await f9()).given;
    await clickTile(sp.x, sp.y);
    r = await f9();
    need(r.given === g0 && r.refused === 1 && r.goto_orders.length === 0, "a sea tile was ordered " + JSON.stringify(r));
    // ---------- a rival next to the unit stops the order ----------
    await page.evaluate((id) => { selUnit = id; }, s.id);
    const tg3 = await target(s.id, 5, 12, true);
    await clickTile(tg3.x, tg3.y);
    need((await f9()).goto_orders.length === 1, "third order not given");
    await page.evaluate(() => { window.__zone = inZone; inZone = () => true; gotoOrders.get(selUnit).calm = true; });
    await page.click("#endTurnBtn");
    await sleep(300);
    r = await f9();
    need(r.goto_orders.length === 0 && r.interrupted === 1 && r.last && r.last.why === "rival", "a rival did not stop the order " + JSON.stringify(r));
    need(await page.evaluate(() => turnNotes.some((n) => n.key === "note_goto_rival")), "no rival note");
    await page.evaluate(() => { inZone = window.__zone; });
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} go-to: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} go-to: ok (${checks} checks: text in 4 languages, G then a tile and the scout arrives with no input, ordinary moves only, far click, End Turn walks on, H ends it, sea refused, a rival stops it, F9 record)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
