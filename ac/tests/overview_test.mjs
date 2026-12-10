// v0.30.1 browser check (dev only) for the base overview (F4, menu HQ > Base Overview): one table of the player's bases (name, size, what it
// builds and the turns left, food balance, mood), sortable by column, a click on a row shows that base on the map, Esc closes it; the row count
// and the sizes equal the core's at turns 1, 30 and 80 of a seeded game; the text is complete in en, de, es and fr; nothing is cut off at
// 1024x576 (the window scrolls). Built-in data only. usage: node tests/overview_test.mjs [webkit|firefox|chromium ...]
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
  const rowsNow = () => page.evaluate(() => Array.from(document.querySelectorAll("#ovTable tr.ovrow")).map((r) => ({ id: +r.dataset.base, size: +r.children[1].textContent, name: r.children[0].textContent, cells: Array.from(r.children).map((c) => c.textContent) })));
  const coreBases = () => page.evaluate(() => { const me = ada.ac_player_slot(), out = []; for (let bi = 1; bi <= ada.ac_base_count(); bi++) if (ada.ac_base(bi, 1) === me) out.push({ id: ada.ac_base(bi, 0), size: ada.ac_base(bi, 5), x: ada.ac_base(bi, 2), y: ada.ac_base(bi, 3) }); return out; });
  const playTo = (turn) => page.evaluate((turn) => { while (ada.ac_turn() < turn && !ada.ac_over()) { ada.ac_act(4, 0, 0, 0); ada.ac_act(1, 0, 0, 0); } refresh(); return ada.ac_turn(); }, turn);
  async function openOv() { await page.locator("#mapCanvas").focus(); await page.keyboard.press("F4"); await page.waitForFunction(() => document.getElementById("ovDlg") && document.getElementById("ovDlg").open, null, { timeout: 3000 }); }
  try {
    await start(4242, false, true);
    // ---------- F4 opens it; the rows are the player's bases at turns 1, 30 and 80 ----------
    for (const turn of [1, 30, 80]) {
      if (turn > 1) await playTo(turn);
      await openOv();
      const rows = await rowsNow(), bases = await coreBases();
      need(rows.length === bases.length && rows.length >= 1, "turn " + turn + ": " + rows.length + " rows for " + bases.length + " bases");
      need(rows.every((r) => { const b = bases.find((q) => q.id === r.id); return b && b.size === r.size; }), "turn " + turn + ": a size differs from the core " + JSON.stringify([rows.map((r) => [r.id, r.size]), bases]));
      need(rows.every((r) => r.cells.every((c) => c.length > 0)), "turn " + turn + ": an empty cell " + JSON.stringify(rows[0]));
      if (turn === 80) {
        need(rows.length >= 3, "too few bases at turn 80 to test sorting: " + rows.length);
        // sorting by size: a click on the heading, again for the other way
        await page.click('#ovTable th button[data-key="size"]');
        let sz = (await rowsNow()).map((r) => r.size);
        need(sz.every((v, i) => i === 0 || sz[i - 1] <= v) || sz.every((v, i) => i === 0 || sz[i - 1] >= v), "not sorted by size " + sz);
        await page.click('#ovTable th button[data-key="size"]');
        const sz2 = (await rowsNow()).map((r) => r.size);
        need(JSON.stringify(sz2) === JSON.stringify([...sz].reverse()) || sz2.every((v, i) => i === 0 || sz2[i - 1] >= v), "second click did not reverse " + sz + " / " + sz2);
        await page.click('#ovTable th button[data-key="name"]');
        const nm = (await rowsNow()).map((r) => r.name);
        need(JSON.stringify(nm) === JSON.stringify([...nm].sort((a, b) => a.localeCompare(b))) || JSON.stringify(nm) === JSON.stringify([...nm].sort((a, b) => b.localeCompare(a))), "not sorted by name " + nm);
        // a click on a row shows that base on the map and closes the window
        const rs = await rowsNow(), pick = rs[rs.length - 1], b = (await coreBases()).find((q) => q.id === pick.id);
        await page.evaluate(() => { camX = 0; camY = 0; drawMap(); });
        await page.click('#ovTable tr.ovrow[data-base="' + pick.id + '"]');
        need(await page.evaluate(() => !document.getElementById("ovDlg").open), "a click on a row left the window open");
        const vis = await page.evaluate(([x, y]) => { const [vw, vh] = viewSize(), w = tileW(), h = tileH(), sx = (x * w) / 2 - camX, sy = (y * h) / 2 - camY; return sx > 0 && sx < vw && sy > 0 && sy < vh; }, [b.x, b.y]);
        need(vis, "the clicked base is not on the screen");
        continue;
      }
      await page.keyboard.press("Escape");
      need(await page.evaluate(() => !document.getElementById("ovDlg").open), "Esc did not close the window at turn " + turn);
    }
    // ---------- the menu entry, four languages ----------
    for (const code of ["en", "de", "es", "fr"]) {
      await page.evaluate((c) => { lang = c; applyLang(); }, code);
      const tx = await page.evaluate(() => ["ov_title", "ov_base", "ov_size", "ov_build", "ov_turns", "ov_food", "ov_unrest", "ov_none", "ov_calm", "ov_restless", "ov_riot", "ov_hint"].map((k) => t(k, { a: 2 })));
      need(tx.every((s) => s && s.length > 1 && !/^ov_/.test(s)), "text missing in " + code + " " + JSON.stringify(tx));
      await page.evaluate(() => openOverview());
      const head = await page.evaluate(() => [document.getElementById("ovTitle").textContent, Array.from(document.querySelectorAll("#ovTable th")).map((x) => x.textContent.replace(/[▲▼ ]/g, ""))]);
      need(head[0] === tx[0] && head[1].length === 6 && head[1].every((x) => x.length > 0), "heading in " + code + " " + JSON.stringify(head));
      await page.keyboard.press("Escape");
    }
    await page.evaluate(() => { lang = "en"; applyLang(); });
    // ---------- the menu entry works; small screen: the window fits and scrolls ----------
    need(await page.evaluate(() => { const r = menuEntry("hq.bases"); return !!r && !!r[2]; }), "the menu entry is not built");
    await page.setViewportSize({ width: 1024, height: 576 });
    await page.evaluate(() => openOverview());
    const fit = await page.evaluate(() => { const d = document.getElementById("ovDlg"), r = d.getBoundingClientRect(), c = document.getElementById("ovClose").getBoundingClientRect(); return { top: r.top, bottom: r.bottom, right: r.right, h: window.innerHeight, w: window.innerWidth, scroll: d.scrollHeight > d.clientHeight, over: getComputedStyle(d).overflowY, close: c.height > 0 }; });
    need(fit.top >= 0 && fit.bottom <= fit.h && fit.right <= fit.w && (fit.scroll ? fit.over === "auto" : true) && fit.close, "the window does not fit 1024x576 " + JSON.stringify(fit));
    await page.keyboard.press("Escape");
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} overview: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} overview: ok (${checks} checks: F4 opens it, one row per base of yours at turns 1, 30 and 80 with the core's sizes, sort by column, a click shows the base and closes it, Esc closes, menu entry, 4 languages, fits 1024x576)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
