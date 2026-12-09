// v0.27.3 browser check (dev only): faithful growth. Every base's growth store need is (size + 1) x 10, its food a turn is
// what its worked tiles give (and its facility and advance add) less 2 for each citizen, and it can be below 0 (shown
// with its sign); over 150 Auto turns on three seeds the figures hold for every base each turn; a starving base's note
// and log line exist in 4 languages.
// usage: node tests/food_test.mjs [webkit|firefox|chromium ...]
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
    for (const seed of [7919, 1, 4242]) {
      const [ctx, page] = await newGame(seed, false);
      const r = await page.evaluate(() => {
        let bad = 0, neg = 0, starved = 0, maxSize = 0, rateSum = 0, n0 = 0, shown = [];
        const me = ada.ac_player_slot();
        while (ada.ac_turn() < 150) {
          autoStep();
          for (let e = 1; e <= ada.ac_event_count(); e++) if (ada.ac_event(e, 1) === 22) starved++;
          for (let i = 1; i <= ada.ac_base_count(); i++) {
            const q = baseInfo(i), ci = ada_index(q.x, q.y);
            // v0.30.0: a field-worked centre tile gives its +1 too (the core's centre is the tile's yield now; with workers on the centre
            // tile this was never seen before, seed 7919 at the new pace)
            const cv = ada.ac_map_yield(ci, 0);
            let n = Math.max(1, ada.ac_farmed(ci) === 1 ? Math.min(9, cv) + 1 : cv);
            for (const w of q.worked) if (w.tile !== ci) n += w.yields[0];
            const kn = ada.ac_research(q.faction, 0);
            const want = n - 2 * q.size + ((kn >> 5) & 1) + ((q.facs & 1) ? 2 : 0);
            if (bad < 3 && (q.food_rate !== want || q.grow_at !== 10 * (q.size + 1))) shown.push(JSON.stringify({ r: q.food_rate, want, size: q.size, grow: q.grow_at, n, kn, facs: q.facs, w: q.worked.map((w) => w.yields[0]), c: ada.ac_map_yield(ci, 0) }));
            if (q.food_rate !== want || q.grow_at !== 10 * (q.size + 1) || q.size < 1 || q.food < 0) bad++;
            if (q.food_rate < 0) neg++;
            if (q.faction === me) { maxSize = Math.max(maxSize, q.size); rateSum += q.food_rate; n0++; }
          }
        }
        autoRun = null;   // notes are not made during an Auto run
        const mine = listBases().find((b) => b.faction === me);
        const out = {};
        for (const c of ["en", "de", "es", "fr"]) {
          lang = c; applyLang();
          const note = noteFor(ada.ac_turn(), 22, mine.id, 2), log = t("starved", { a: mine.id, b: 2 }), food = t("base_food", { a: 5, b: 20, c: "-2" });
          out[c] = { key: note && note.key, text: note && t(note.key, note.vars), log, food };
        }
        lang = "en"; applyLang();
        return { shown, turn: ada.ac_turn(), bad, neg, starved, maxSize, bases: ada.ac_base_count(), out, n0 };
      });
      need(r.turn >= 150, `seed ${seed}: turn ${r.turn}`);
      need(r.bad === 0, `seed ${seed}: ${r.bad} base-turns off the growth figures ${r.shown.join(" ")}`);
      need(r.n0 > 0 && r.bases >= 3, `seed ${seed}: bases ${r.bases}`);
      for (const c of ["en", "de", "es", "fr"]) {
        const o = r.out[c];
        need(o && o.key === "note_starved" && /\b2\b/.test(o.text) && !/\{[ab]\}/.test(o.text), `seed ${seed}: ${c} starving note ${JSON.stringify(o)}`);
        need(o && /\b2\b/.test(o.log) && !/\{[ab]\}/.test(o.log) && o.log !== "starved", `seed ${seed}: ${c} starving log ${JSON.stringify(o && o.log)}`);
        need(o && o.food.includes("-2") && !o.food.includes("+-"), `seed ${seed}: ${c} food text ${JSON.stringify(o && o.food)}`);
      }
      console.log(`  ${name} seed ${seed}: 150 turns, ${r.bases} bases, my largest ${r.maxSize}, base-turns with food below 0: ${r.neg}, starving events ${r.starved}`);
      await ctx.close();
    }
    need(errs.length === 0, "page errors " + JSON.stringify(errs));
  } catch (e) { bad.push("exception: " + String(e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} food: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} food: ok (${checks} checks: store need and food a turn on every base each turn, the sign shown, the starving note and log in 4 languages)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
