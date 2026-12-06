// v0.27.5 browser check (dev only): upkeep and unit support. Over Auto turns on three seeds at the default level 2 and the hardest level 5 every
// base keeps its figures (units it supports and its free count from its side's rating, the cost of the rest, its facilities' upkeep, the side's
// upkeep the sum of its bases', the production net of the support), the facilities sold and units disbanded are counted by the game and by the
// events, the base view shows the supports, the upkeep and the energy balance, the F9 report carries the upkeep block, and the disband and sold
// notes, log lines and the base view's lines exist in 4 languages.
// usage: node tests/upkeep_test.mjs [webkit|firefox|chromium ...]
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
  const ada_sides = 2;
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  async function newGame(seed, hand, level) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript((h) => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); if (h) localStorage.setItem("ac.foundhand", "1"); else localStorage.removeItem("ac.foundhand"); } catch (e) { /* no storage */ } }, hand);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    await page.goto(base + "?mapseed=" + seed);
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate((lv) => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); ada.ac_setup_set(6, lv); renderFlow(); }, level);
    await page.click('#menuItems button[data-item="1"]');
    await page.waitForFunction(() => ada.ac_flow_screen() === 10, null, { timeout: 15000 });
    await page.click("#pfOk");
    await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 20000 });
    return [ctx, page];
  }
  try {
    for (const seed of [7919, 1, 4242]) {
      for (const level of [2, 5]) {
        const [ctx, page] = await newGame(seed, false, level);
        const r = await page.evaluate((level) => {
          const out = { bad: 0, shown: [], disbEv: 0, soldEv: 0, bt: 0, supported: 0, over: 0, upkeepMax: 0, balMin: 1e9 };
          const me = ada.ac_player_slot(), n = ada.ac_faction_count();
          const turns = level === 2 ? 120 : 100;
          const drain0 = drainEvents;
          drainEvents = function () { for (let e = 1; e <= ada.ac_event_count(); e++) { const k = ada.ac_event(e, 1); if (k === 25) out.disbEv++; else if (k === 26) out.soldEv++; } return drain0(); };
          const FU = { 3: 1, 4: 1, 8: 1, 6: 2, 7: 4, 9: 2, 11: 1, 12: 2, 13: 1, 14: 1 };   // v0.28.6: the wave facilities
          const note = (m) => { out.bad++; if (out.shown.length < 3) out.shown.push(m); };
          while (ada.ac_turn() < turns) {
            autoStep();
            const sideUp = new Array(n).fill(0);
            for (let i = 1; i <= ada.ac_base_count(); i++) {
              const q = baseInfo(i), rating = ada.ac_support(q.faction);
              out.bt++;
              const free = rating <= -3 ? 0 : rating <= -1 ? 1 : rating === 0 ? 2 : rating === 1 ? 3 : rating === 2 ? 4 : Math.max(4, q.size);
              const price = rating <= -4 ? 2 : 1;
              if (q.free !== free) note("free " + q.free + " want " + free + " rating " + rating);
              if (q.support_cost !== Math.max(0, q.supports - free) * price) note("cost " + q.support_cost + " supports " + q.supports + " free " + free);
              let up = 0; for (const k of [3, 4, 6, 7, 8, 9, 11, 12, 13, 14]) if (q.facs & FAC_BIT[k]) up += FU[k];
              if (q.upkeep !== up) note("upkeep " + q.upkeep + " want " + up);
              if (q.prod_rate < 0) note("prod rate " + q.prod_rate);
              sideUp[q.faction] += up;
              if (q.faction === me) { out.supported += q.supports; out.over += Math.max(0, q.supports - q.free); }
            }
            for (let s = 0; s < n; s++) if (ada.ac_stock(s, 4) !== sideUp[s]) note("side " + s + " upkeep " + ada.ac_stock(s, 4) + " want " + sideUp[s]);
            // every supported unit's home is a base of its own side
            out.upkeepMax = Math.max(out.upkeepMax, ada.ac_stock(me, 4));
          }
          drainEvents = drain0;
          out.turn = ada.ac_turn();
          let sold = 0, disb = 0; for (let s = 0; s < n; s++) { sold += ada.ac_war(s, 17); disb += ada.ac_war(s, 18); }
          out.sold = sold; out.disb = disb;
          out.report = JSON.stringify(acReport());
          out.reportHas = /"upkeep":\{"support_rating_by_side":\[/.test(out.report) && /"facilities_sold_by_side":\[/.test(out.report);
          // every living unit's home is 0 or a base of its own side
          out.homeBad = 0;
          for (let i = 1; i <= ada.ac_unit_count(); i++) {
            if (ada.ac_unit(i, 7) !== 1) continue;
            const h = ada.ac_unit(i, 11);
            if (h === 0) continue;
            const bi = baseIndexById(h);
            if (!bi || ada.ac_base(bi, 1) !== ada.ac_unit(i, 1)) out.homeBad++;
          }
          autoRun = null;
          const mine = listBases().filter((b) => b.faction === me);
          out.mine = mine.length;
          const pick = mine[0];
          openBaseView(pick.id);
          const rows = document.getElementById("baseRows").textContent;
          out.rowsSupport = /Supports \d+ units/.test(rows) && /Upkeep: \d+ energy/.test(rows) && /Energy: \d+ in reserve/.test(rows);
          closeBaseView();
          // the log lines and notes for the two events, from synthetic events on the first base
          const base = baseIndexById(pick.id) ? pick.id : 1;
          out.words = {};
          for (const c of ["en", "de", "es", "fr"]) {
            lang = c; applyLang();
            eventLines.push({ turn: ada.ac_turn(), kind: 25, a: base, b: 1, key: "disband" }, { turn: ada.ac_turn(), kind: 26, a: base, b: 4, key: "sold" });
            refresh();
            const log = document.getElementById("log").textContent.split("\n");
            const nd = noteFor(ada.ac_turn(), 25, base, 2), ns = noteFor(ada.ac_turn(), 26, base, 3);
            out.words[c] = { ld: log[1], ls: log[0], nd: nd && t(nd.key, nd.vars), ns: ns && t(ns.key, ns.vars), ad: t("auto_ev_disband", { a: "X" }), as: t("auto_ev_sold", { a: "X" }),
              sup: t("base_supports", { a: 1, b: 2, c: 3 }), upk: t("base_upkeep", { a: 4 }), bal: t("side_balance", { a: 1, b: 2, c: 3 }) };
            eventLines.pop(); eventLines.pop();
          }
          lang = "en"; applyLang(); refresh();
          return out;
        }, level);
        const tag = `seed ${seed} level ${level}`;
        need(r.turn >= (level === 2 ? 120 : 100) && r.mine >= 1, `${tag}: turn ${r.turn} bases ${r.mine}`);
        need(r.bad === 0, `${tag}: ${r.bad} base-turns off the upkeep figures ${r.shown.join(" ")}`);
        need(r.soldEv === r.sold && r.disbEv === r.disb, `${tag}: events sold ${r.soldEv} disbanded ${r.disbEv} against the counts ${r.sold} and ${r.disb}`);
        need(r.homeBad === 0, `${tag}: ${r.homeBad} units homed to a base of another side`);
        if (level === 2) need(r.upkeepMax > 0, `${tag}: the facilities never cost anything`);   // at level 5 none stands by turn 100
        need(r.reportHas, `${tag}: F9 upkeep block missing`);
        need(r.rowsSupport, `${tag}: base view lines missing`);
        for (const c of ["en", "de", "es", "fr"]) {
          const w = r.words[c];
          const all = w ? Object.values(w) : [];
          need(w && all.every((x) => typeof x === "string" && x.length > 0 && !/\{[a-f]\}/.test(x)), `${tag}: ${c} words ${JSON.stringify(w)}`);
          need(w && w.ld !== "disband" && w.ls !== "sold" && w.nd !== "note_disband" && w.ns !== "note_sold" && w.sup !== "base_supports" && w.upk !== "base_upkeep" && w.bal !== "side_balance", `${tag}: ${c} keys shown raw ${JSON.stringify(w)}`);
        }
        const en = r.words.en;
        need(en && /disbands/.test(en.ld) && /sells/.test(en.ls) && r.words.de.sup !== en.sup && r.words.es.sup !== en.sup && r.words.fr.sup !== en.sup, `${tag}: words differ by language`);
        console.log(`  ${name} ${tag}: turn ${r.turn}, ${r.mine} of my bases, ${r.supported} units supported (${r.over} past the free count), peak upkeep ${r.upkeepMax}, sold ${r.sold}, disbanded ${r.disb}`);
        await ctx.close();
      }
    }
    need(errs.length === 0, "page errors " + JSON.stringify(errs));
  } catch (e) { bad.push("exception: " + String(e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} upkeep: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} upkeep: ok (${checks} checks: support and upkeep figures on every base each turn, the side's upkeep, sold and disbanded counts match the events, homes, base view lines, F9 block, words in 4 languages)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
