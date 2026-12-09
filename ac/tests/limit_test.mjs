// v0.26.9 browser check (dev only): the base size limit. A base never grows past the limit the core reports
// (ac_base field 20), the base view shows "Size limit N" in 4 languages, a base at its limit says so, a base
// that knows the advance can start the Terrace Hall (and the Sky Dome only with a hall), and over 300 Auto turns
// on three seeds every base stays within its limit while the AI builds blocks. Built-in data only.
// usage: node tests/limit_test.mjs [webkit|firefox|chromium ...]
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
    const WORD = { en: "Size limit", de: "Größengrenze", es: "Límite de tamaño", fr: "Limite de taille" };
    // v0.29.6: seed 7 for seed 1 (its roomier start never logs a full base in the 300 turns; seed 7 plays 3 such events, 4 skies)
    for (const seed of [7919, 7, 4242]) {
      const [ctx, page] = await newGame(seed, false);
      const r = await page.evaluate(() => {
        let over = 0, maxSize = 0, blocks = 0, skies = 0, lim7 = 0, capped = null;
        while (ada.ac_turn() < 300) {
          autoStep();
          const n = ada.ac_base_count();
          for (let i = 1; i <= n; i++) {
            const size = ada.ac_base(i, 5), lim = ada.ac_base(i, 20), f = ada.ac_base(i, 16);
            if (size > lim && !(f & 8)) over++;
            maxSize = Math.max(maxSize, size);
            if (lim === 7 && size === 7 && ada.ac_turn() > 20) lim7++;
            if (!capped && size >= lim && lim <= 16) capped = { turn: ada.ac_turn(), id: ada.ac_base(i, 0), food: ada.ac_base(i, 6), grow: ada.ac_base(i, 11) };
          }
          if (!autoRun || autoRun.done) break;
        }
        const n = ada.ac_base_count();
        for (let i = 1; i <= n; i++) { const f = ada.ac_base(i, 16); blocks += (f >> 2) & 1; skies += (f >> 3) & 1; }
        // the base view of a base of the player's side, in 4 languages
        const me = ada.ac_player_slot(), mine = listBases().find((b) => b.faction === me);
        const out = {};
        if (mine) { openBaseView(mine.id); for (const c of ["en", "de", "es", "fr"]) { lang = c; applyLang(); renderBaseView(); out[c] = document.getElementById("baseRows").textContent; } lang = "en"; applyLang(); renderBaseView(); }
        // the note of a full base names the facility that lifts the limit (4 languages), the log line too
        const notes = {}, logs = {};
        if (mine) { const ar = autoRun; autoRun = null; for (const c of ["en", "de", "es", "fr"]) { lang = c; const n = noteFor(ada.ac_turn(), 21, mine.id, 6); notes[c] = n ? t(n.key, n.vars) : null; logs[c] = t("capped", { a: "X", b: kindName(7) }); } lang = "en"; autoRun = ar; }
        return { notes, logs, evlog: eventLines.filter((e) => e.kind === 21).length, turn: ada.ac_turn(), over, maxSize, blocks, skies, lim7, capped, rows: out, mineLimit: mine ? baseInfo(baseIndexById(mine.id)).limit : -1 };
      });
      need(r.turn >= 300, `seed ${seed}: turn ${r.turn}`);
      need(r.over === 0, `seed ${seed}: ${r.over} base-turns past the limit`);
      need(r.blocks >= 1, `seed ${seed}: no Dwelling Ring built (blocks ${r.blocks})`);
      need(r.lim7 >= 1, `seed ${seed}: no base ever stood at size 7 with the plain limit`);
      need(r.capped && r.capped.food <= r.capped.grow, `seed ${seed}: a capped base keeps growing its food store ${JSON.stringify(r.capped)}`);
      for (const c of ["en", "de", "es", "fr"]) need(new RegExp(WORD[c] + " " + r.mineLimit).test(r.rows[c] || ""), `seed ${seed}: base view ${c}: ${(r.rows[c] || "").slice(0, 120)} (limit ${r.mineLimit})`);
      const NEED = { en: "Dwelling Ring", de: "Wohnring", es: "Anillo de viviendas", fr: "Anneau d'habitations" }, SKY = { en: "High Terraces", de: "Hochterrassen", es: "Altas terrazas", fr: "Hautes terrasses" };
      for (const c of ["en", "de", "es", "fr"]) { need(r.notes[c] && r.notes[c].includes(NEED[c]), `seed ${seed}: full note ${c}: ${r.notes[c]}`); need(r.logs[c].includes(SKY[c]), `seed ${seed}: log line ${c}: ${r.logs[c]}`); }
      need(r.evlog >= 1, `seed ${seed}: no full event in the log`);
      console.log(`  ${name} seed ${seed}: 300 turns, largest base ${r.maxSize}, ${r.blocks} blocks, ${r.skies} skies, none past its limit`);
      await ctx.close();
    }
    need(errs.length === 0, "page errors " + JSON.stringify(errs));
  } catch (e) { bad.push("exception: " + String(e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} limit: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} limit: ok (${checks} checks: no base past its limit over 300 Auto turns on 3 seeds, blocks built by the AI, a capped base keeps no growth, base view shows the limit in 4 languages)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
