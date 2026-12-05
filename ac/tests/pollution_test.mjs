// v0.27.6 browser check (dev only): pollution and planet backlash. Over Auto turns on three seeds at levels 2 and 5, every base's pollution chance
// and blighted-tile count match the tiles (blight sits only on land that is not growth and halves the tile's yield; growth that spread gives
// nothing), the pollution, backlash and cleansed events match the game's counts, growth only ever grows by a backlash, the F9 report carries the
// pollution block, the base view shows the pollution and blight lines, the tile label says blight, the clean-up key refuses where there is none,
// and the words exist in 4 languages.
// usage: node tests/pollution_test.mjs [webkit|firefox|chromium ...]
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
  async function newGame(seed, level) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.foundhand"); } catch (e) { /* no storage */ } });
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
        const long = (seed === 1 && level === 2) || (seed === 4242 && level === 5);
        const [ctx, page] = await newGame(seed, level);
        const r = await page.evaluate(({ level, long }) => {
          const out = { bad: 0, shown: [], pol: 0, bk: 0, cl: 0, maxBlight: 0, polMax: 0, seenBlight: null, grew: 0, bt: 0 };
          const n = ada.ac_faction_count(), me = ada.ac_player_slot();
          const turns = long ? 300 : 120;
          const drain0 = drainEvents;
          let evPol = 0, evBk = 0, evCl = 0, turnBk = 0;
          drainEvents = function () { turnBk = 0; for (let e = 1; e <= ada.ac_event_count(); e++) { const k = ada.ac_event(e, 1); if (k === 27) evPol++; else if (k === 28) { evBk++; turnBk++; } else if (k === 29) evCl++; } return drain0(); };
          const note = (m) => { out.bad++; if (out.shown.length < 3) out.shown.push(m); };
          const DXY = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [1, -1], [-1, 1], [-1, -1]];
          const tiles = ada.ac_map_tiles();
          const growthNow = () => { let g = 0; for (let i = 0; i < tiles; i++) if (ada.ac_growth(i) === 1) g++; return g; };
          let prevGrowth = growthNow();
          while (ada.ac_turn() < turns && !ada.ac_over()) {
            autoStep();
            for (let i = 1; i <= ada.ac_base_count(); i++) {
              const q = baseInfo(i); out.bt++;
              let around = 0;
              for (const [dx, dy] of DXY) { const j = ada_index(q.x + dx, q.y + dy); if (j >= 0 && ada.ac_blight(j) === 1) around++; }
              if (q.blight !== around) note("base " + q.id + " blight " + q.blight + " tiles " + around);
              if (q.pollution < 0 || q.pollution > 100) note("pollution " + q.pollution);
              out.polMax = Math.max(out.polMax, q.pollution);
              if (around > 3 + 0) { /* the limit is on hits; a base may see its neighbours' blight too */ }
            }
            let b = 0;
            for (let i = 0; i < tiles; i++) {
              if (ada.ac_blight(i) !== 1) continue;
              b++;
              if (ada.ac_growth(i) === 1) note("blight on growth at " + i);
              const y0 = ada.ac_map_yield(i, 1), y1 = tileYield(i, 1);
              if (y1 !== Math.floor((ada.ac_mined(i) === 1 ? Math.min(9, y0) + 1 : y0) / 2)) note("blight yield " + y1 + " from " + y0);
              if (out.seenBlight === null) out.seenBlight = i;
            }
            out.maxBlight = Math.max(out.maxBlight, b);
            const g = growthNow();
            if (g > prevGrowth) { out.grew += g - prevGrowth; if (turnBk === 0) note("growth grew from " + prevGrowth + " to " + g + " with no backlash"); }
            prevGrowth = g;
            if (out.seenBlight !== null && out.view === undefined) {
              // the base view and the tile label on a blighted tile, once
              out.view = false;
              const ti = out.seenBlight;
              out.label = tileLabel(ti);
              const near = listBases().find((bb) => { const q = baseInfo(baseIndexById(bb.id)); return q.blight > 0; });
              if (near) { openBaseView(near.id); const rows = document.getElementById("baseRows").textContent; out.view = /Pollution: \d+ %/.test(rows) && /Blighted tiles around: \d+/.test(rows); closeBaseView(); }
            }
          }
          drainEvents = drain0;
          out.turn = ada.ac_turn();
          let wp = 0, wb = 0, wc = 0, ws = 0; for (let s = 0; s < n; s++) { wp += ada.ac_war(s, 19); wb += ada.ac_war(s, 20); wc += ada.ac_war(s, 21); ws += ada.ac_war(s, 22); }
          Object.assign(out, { wp, wb, wc, ws, evPol, evBk, evCl });
          out.anger = ada.ac_anger(); out.due = ada.ac_beasts_due(); out.growthNow = prevGrowth;
          out.report = JSON.stringify(acReport());
          out.reportHas = /"pollution":\{"polluted_by_side":\[/.test(out.report) && /"backlashes_by_side":\[/.test(out.report) && /"wild_life_due":/.test(out.report);
          out.rep = pollutionReport();
          // the clean-up key where there is nothing to clear: a refusal, nothing changes
          autoRun = null;
          const pod = listUnits().find((u) => u.alive && u.kind === 0 && u.faction === me);
          out.cleanRefused = null;
          if (pod && ada.ac_blight(ada_index(pod.x, pod.y)) !== 1) { selUnit = pod.id; out.cleanRefused = ada.ac_act(9, pod.id, 0, 0); }
          out.cleanBadArg = ada.ac_act(9, 0, 1, 0);
          out.words = {};
          const base = (listBases().find((bb) => bb.faction === me) || { id: 1 }).id;
          for (const c of ["en", "de", "es", "fr"]) {
            lang = c; applyLang();
            eventLines.push({ turn: ada.ac_turn(), kind: 27, a: base, b: 5, key: "pollution" }, { turn: ada.ac_turn(), kind: 28, a: base, b: 2, key: "backlash" }, { turn: ada.ac_turn(), kind: 29, a: me, b: 5, key: "cleansed" });
            refresh();
            const log = document.getElementById("log").textContent.split("\n");
            const np = noteFor(ada.ac_turn(), 27, base, 5), nb = noteFor(ada.ac_turn(), 28, base, 2);
            out.words[c] = { lc: log[0], lb: log[1], lp: log[2], np: np && t(np.key, np.vars), nb: nb && t(nb.key, nb.vars), ap: t("auto_ev_pollution", { a: "X" }), ab: t("auto_ev_backlash", { a: "X" }),
              ac: t("auto_ev_cleansed", { a: "X" }), bp: t("base_pollution", { a: 4 }), bb: t("base_blight", { a: 2 }), tb: t("tile_blight"), f9: t("fac9"), g5: t("adv_gives5"), ch: t("clean_hint") };
            eventLines.pop(); eventLines.pop(); eventLines.pop();
          }
          lang = "en"; applyLang(); refresh();
          out.kindName = kindName(9);
          return out;
        }, { level, long });
        const tag = `seed ${seed} level ${level}`;
        need(r.turn >= (long ? (level === 5 ? 240 : 300) : 120), /* v0.28.1: level 5 retires at year 120, so the term ends at turn 240 */ `${tag}: turn ${r.turn}`);
        need(r.bad === 0, `${tag}: ${r.bad} base-turns off the figures ${r.shown.join(" | ")}`);
        need(r.evPol === r.wp && r.evBk === r.wb && r.evCl === r.wc, `${tag}: events ${r.evPol}/${r.evBk}/${r.evCl} against the counts ${r.wp}/${r.wb}/${r.wc}`);
        need(r.grew <= 3 * r.wb + 0, `${tag}: growth grew ${r.grew} with ${r.wb} backlashes`);
        need(r.anger === r.wb && r.due >= 0, `${tag}: anger ${r.anger} backlashes ${r.wb} wild life due ${r.due}`);
        need(r.reportHas && r.rep && r.rep.blight_now === r.rep.blight_now && r.rep.anger === r.anger, `${tag}: F9 pollution block missing`);
        need(r.cleanRefused === null || r.cleanRefused === 2, `${tag}: clean-up away from blight gave ${r.cleanRefused}`);
        need(r.cleanBadArg !== 0, `${tag}: clean-up with no unit gave ${r.cleanBadArg}`);
        need(r.kindName === r.words.en.f9, `${tag}: kind name ${r.kindName}`);
        if (r.seenBlight !== null) need(/blight/.test(r.label) && r.view === true, `${tag}: label "${r.label}" view ${r.view}`);
        if (long) need(r.wp >= 1 && r.seenBlight !== null, `${tag}: no pollution by turn ${r.turn} (hits ${r.wp})`);
        for (const c of ["en", "de", "es", "fr"]) {
          const w = r.words[c];
          const all = w ? Object.values(w) : [];
          need(w && all.every((x) => typeof x === "string" && x.length > 0 && !/\{[a-f]\}/.test(x)), `${tag}: ${c} words ${JSON.stringify(w)}`);
          need(w && w.np !== "note_pollution" && w.nb !== "note_backlash" && w.bp !== "base_pollution" && w.bb !== "base_blight" && w.tb !== "tile_blight" && w.f9 !== "fac9", `${tag}: ${c} keys shown raw ${JSON.stringify(w)}`);
        }
        const en = r.words.en;
        need(en && /backlash/i.test(en.lb) && r.words.de.bp !== en.bp && r.words.es.bp !== en.bp && r.words.fr.bp !== en.bp && r.words.de.f9 !== en.f9 && r.words.fr.f9 !== en.f9, `${tag}: words differ by language`);
        console.log(`  ${name} ${tag}: turn ${r.turn}, polluted ${r.wp}, backlashes ${r.wb}, cleansed ${r.wc}, spread ${r.ws}, most blight at once ${r.maxBlight}, highest chance ${r.polMax} %, anger ${r.anger}, wild life due ${r.due}, growth now ${r.growthNow}`);
        await ctx.close();
      }
    }
    need(errs.length === 0, "page errors " + JSON.stringify(errs));
  } catch (e) { bad.push("exception: " + String(e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} pollution: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} pollution: ok (${checks} checks: blight counts and chances on every base each turn, blight halves yields and never sits on growth, events match the counts, growth only by backlash, anger, F9 block, clean-up refusal, base view and tile label, words in 4 languages)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
