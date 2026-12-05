// v0.27.0 browser check (dev only): a base cannot stand on a standing stone. The refusal (result code 13) has a
// short note in 4 languages; over 300 Auto turns on three seeds no base ever stands on a stone tile and no side
// starts on one. Built-in data only.
// usage: node tests/stone_test.mjs [webkit|firefox|chromium ...]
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
const CLOSE = { en: "Too close: a base needs one empty tile around it", de: "Zu nah: um eine Basis muss ein Feld frei bleiben",
  es: "Demasiado cerca: una base necesita una casilla libre alrededor", fr: "Trop près : une base a besoin d'une case libre autour" };
let failed = 0, checks = 0;

for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const bad = [], errs = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  async function newGame(seed, hand) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript((h) => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); if (h) localStorage.setItem("ac.foundhand", "1"); else localStorage.removeItem("ac.foundhand"); } catch (e) { /* no storage */ } }, hand);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    await page.goto(base + "?mapseed=" + seed);
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); renderFlow(); });
    await page.click('#menuItems button[data-item="1"]');
    await page.waitForFunction(() => ada.ac_flow_screen() === 10, null, { timeout: 15000 });
    await page.click("#pfOk");
    await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 20000 });
    return [ctx, page];
  }
  try {
    const WORD = { en: "standing stone", de: "Standstein", es: "piedra erguida", fr: "pierre dressée" };
    for (const seed of [7919, 1, 4242]) {
      const [ctx, page] = await newGame(seed, false);
      const r = await page.evaluate(() => {
        const n = ada.ac_map_tiles(), stone = new Set();
        for (let i = 0; i < n; i++) if (ada.ac_map_tile(i, 6) & 4) stone.add(ada.ac_map_tile(i, 0) + "," + ada.ac_map_tile(i, 1));
        const texts = {}; for (const c of ["en", "de", "es", "fr"]) { lang = c; texts[c] = t(moveRefusalKey(13, 0, 0)); } lang = "en";
        let onStone = 0, startOnStone = listUnits().filter((u) => stone.has(u.x + "," + u.y)).length, bases = 0;
        while (ada.ac_turn() < 300) {
          autoStep();
          for (const b of listBases()) if (stone.has(b.x + "," + b.y)) onStone++;
          if (!autoRun || autoRun.done) break;
        }
        bases = listBases().length;
        return { turn: ada.ac_turn(), stones: stone.size, onStone, startOnStone, bases, texts, key: moveRefusalKey(13, 0, 0) };
      });
      need(r.turn >= 300, `seed ${seed}: turn ${r.turn}`);
      need(r.stones > 0, `seed ${seed}: the map has no standing stones`);
      need(r.onStone === 0 && r.startOnStone === 0, `seed ${seed}: base-turns on a stone ${r.onStone}, units starting on one ${r.startOnStone}`);
      need(r.key === "mv_stone", `seed ${seed}: refusal key ${r.key}`);
      for (const c of ["en", "de", "es", "fr"]) need(r.texts[c] && r.texts[c].toLowerCase().includes(WORD[c].toLowerCase()), `seed ${seed}: note ${c}: ${r.texts[c]}`);
      console.log(`  ${name} seed ${seed}: 300 turns, ${r.stones} stones on the map, ${r.bases} bases, none on a stone`);
      await ctx.close();
    }
    need(errs.length === 0, "page errors " + JSON.stringify(errs));
  } catch (e) { bad.push("exception: " + String(e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} stone: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} stone: ok (${checks} checks: no base or start on a standing stone over 300 Auto turns on 3 seeds, refusal note in 4 languages)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
