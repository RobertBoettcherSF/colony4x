// v0.27.2 browser check (dev only): the size-limit trait. The page reads a faction file's base-size rule (11) as the
// cut (a number above 0, else 0); with a cut of 3 on the player's side its bases hold 4 (11 with a ring, no bound with
// terraces) while the others keep 7 (14), the base view says "Size limit 4" in 4 languages, and over 300 Auto turns on
// three seeds no base passes its limit. Built-in data only.
// usage: node tests/cut_test.mjs [webkit|firefox|chromium ...]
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
    for (const seed of [7919, 1, 4242]) {
      const [ctx, page] = await newGame(seed, false);
      const r = await page.evaluate(() => {
        const me = ada.ac_player_slot();
        const cutOf = [sizeCutOf(null), sizeCutOf({ rules: [] }), sizeCutOf({ rules: [{ code: 11, param: 3 }] }), sizeCutOf({ rules: [{ code: 9, param: 3 }, { code: 11, param: -3 }] }), sizeCutOf({ rules: [{ code: 11, param: 2 }] })];
        const before = ada.ac_size_cut(me);
        ada.ac_size_cut_set(me, sizeCutOf({ rules: [{ code: 11, param: 3 }] }));
        let bad = 0, maxMine = 0, maxOther = 0, rings = 0, limits = new Set(), out = null;
        while (ada.ac_turn() < 300) {
          autoStep();
          const n = ada.ac_base_count();
          for (let i = 1; i <= n; i++) {
            const size = ada.ac_base(i, 5), lim = ada.ac_base(i, 20), f = ada.ac_base(i, 16), mine = ada.ac_base(i, 1) === me;
            const want = (f & 8) ? 127 : (f & 4) ? (mine ? 11 : 14) : (mine ? 4 : 7);
            if (lim !== want || size > lim) bad++;
            if (mine) { maxMine = Math.max(maxMine, size); limits.add(lim); rings += (f >> 2) & 1; } else maxOther = Math.max(maxOther, size);
          }
          if (!out) {   // the first base of the player's side, before it has a ring: its view in 4 languages
            for (let i = 1; i <= n && !out; i++) if (ada.ac_base(i, 1) === me && !(ada.ac_base(i, 16) & 12)) {
              out = {}; openBaseView(ada.ac_base(i, 0));
              for (const c of ["en", "de", "es", "fr"]) { lang = c; applyLang(); renderBaseView(); out[c] = document.getElementById("baseRows").textContent; }
              lang = "en"; applyLang(); renderBaseView();
            }
          }
          if (!autoRun || autoRun.done) break;
        }
        // v0.27.3: a negative value is a bonus: a base without a facility then holds 7 + 3
        ada.ac_size_cut_set(me, -3);
        const neg = []; for (let i = 1; i <= ada.ac_base_count(); i++) if (ada.ac_base(i, 1) === me && !(ada.ac_base(i, 16) & 12)) neg.push(ada.ac_base(i, 20));
        const negBound = ada.ac_size_cut(me), negClamp = (ada.ac_size_cut_set(me, -99), ada.ac_size_cut(me));
        ada.ac_size_cut_set(me, 3);
        return { neg, negBound, negClamp, turn: ada.ac_turn(), cutOf, before, bad, maxMine, maxOther, rings, limits: [...limits], out: out || {}, haveBase: !!out };
      });
      need(r.turn >= 300, `seed ${seed}: turn ${r.turn}`);
      need(JSON.stringify(r.cutOf) === "[0,0,3,-3,2]", `seed ${seed}: sizeCutOf ${JSON.stringify(r.cutOf)}`);
      need(r.negBound === -3 && r.negClamp === -6 && (r.neg.length === 0 || r.neg.every((l) => l === 10)), `seed ${seed}: a negative value (bonus) ${JSON.stringify([r.neg, r.negBound, r.negClamp])}`);
      need(r.before === 0, `seed ${seed}: built-in default for the first faction ${r.before}`);
      need(r.bad === 0, `seed ${seed}: ${r.bad} base-turns off the limit rule`);
      need(r.limits.includes(4) && r.limits.includes(11), `seed ${seed}: limits ${JSON.stringify(r.limits)}`);
      need(r.maxMine >= 5 && r.rings >= 1, `seed ${seed}: the player's side never grew past 4 (max ${r.maxMine}, rings ${r.rings})`);
      need(r.haveBase, `seed ${seed}: no base view`);
      if (r.haveBase) for (const c of ["en", "de", "es", "fr"]) need(r.out[c] && r.out[c].includes(WORD[c] + " 4"), `seed ${seed}: base view ${c}: ${(r.out[c] || "").slice(0, 160)}`);
      console.log(`  ${name} seed ${seed}: 300 turns, player max ${r.maxMine} (ring base-turns ${r.rings}), others max ${r.maxOther}`);
      await ctx.close();
    }
    need(errs.length === 0, "page errors " + JSON.stringify(errs));
  } catch (e) { bad.push("exception: " + String(e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} cut: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} cut: ok (${checks} checks: the faction-file cut read, a cut of 3 gives 4 / 11 / no bound, the base view says it in 4 languages, 300 Auto turns on 3 seeds)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
