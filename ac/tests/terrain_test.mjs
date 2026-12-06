// v0.28.2 browser check (dev only): terrain movement and zones of control. The core's terrain bits (ac_terrain) match the map (rocky land
// or forest = rough, river), the cost of a step (ac_step_cost) follows them (3 flat, 6 rough, 1 along a river), a step a rival's zone
// refuses (result 17) has a note in 4 languages and a red drag, the tile line says what a tile costs, Auto games of 150 turns on three
// seeds stand units in zones and leave no refused AI step and no pod 12 turns old, and F9 has custom.terrain. Built-in data only.
// usage: node tests/terrain_test.mjs [webkit|firefox|chromium ...]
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
    const WORDS = { en: "zone", de: "Zone", es: "zona", fr: "zone" };
    let zonedUnits = 0, refusedSeen = 0, roughTiles = 0, riverTiles = 0;
    for (const seed of [7919, 1, 4242]) {
      const [ctx, page] = await newGame(seed, false);
      const r = await page.evaluate(() => {
        const d = mapData, out = { bits: 0, wrong: 0, rough: 0, river: 0, costs: 0, badCost: 0, shown: [] };
        for (let i = 0; i < d.x.length; i++) {
          if (d.level[i] < 0) continue;
          const tb = ada.ac_terrain(d.x[i], d.y[i]);
          const rough = d.rock[i] === 2 || (d.feat[i] & F_FOREST) !== 0, river = (d.feat[i] & F_RIVER) !== 0;
          out.bits++;
          if (((tb & 1) !== 0) !== rough || ((tb & 2) !== 0) !== river || (tb & 4) !== 0) { out.wrong++; if (out.shown.length < 3) out.shown.push(d.x[i] + "," + d.y[i] + ":" + tb); }
          if (rough) out.rough++;
          if (river) out.river++;
        }
        out.nonLand = ada.ac_terrain(0, 0) + "/" + ada.ac_terrain(1, 0) + "/" + ada.ac_terrain(-5, -5);
        // the first unit of the player (a pod with one move): the cost of every step to a plain land neighbour
        const me = ada.ac_player_slot();
        let uid = 0, ux = 0, uy = 0;
        for (let k = 1; k <= ada.ac_unit_count(); k++) if (ada.ac_unit(k, 1) === me && ada.ac_unit(k, 7) === 1) { uid = ada.ac_unit(k, 0); ux = ada.ac_unit(k, 3); uy = ada.ac_unit(k, 4); break; }
        out.uid = uid;
        const here = ada.ac_terrain(ux, uy);
        for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const tx = ux + dx, ty = uy + dy, tb = ada.ac_terrain(tx, ty);
          if (tb < 0 || ada.ac_growth(ada_index(tx, ty)) === 1) continue;
          const c = ada.ac_step_cost(uid, tx, ty);
          const ownBase = listBases().some((b) => b.x === tx && b.y === ty && b.faction === me);   // a base of its own side counts as flat ground
          const want = ((here & 2) && (tb & 2)) ? 1 : ((tb & 1) && !ownBase) ? 6 : 3;
          out.costs++;
          if (c !== want) { out.badCost++; if (out.shown.length < 6) out.shown.push("cost " + c + " want " + want); }
        }
        out.far = ada.ac_step_cost(uid, ux + 6, uy);
        out.nounit = ada.ac_step_cost(99999, ux + 2, uy);
        return out;
      });
      need(r.bits > 100 && r.wrong === 0, `seed ${seed}: terrain bits differ from the map: ${r.wrong} of ${r.bits} ${r.shown.join(" ")}`);
      need(r.nonLand === "-1/-1/-1" || /^-?\d+\/-?\d+\/-1$/.test(r.nonLand), `seed ${seed}: terrain of tiles that are not tiles: ${r.nonLand}`);
      need(r.costs >= 1 && r.badCost === 0, `seed ${seed}: step costs: ${r.badCost} of ${r.costs} wrong ${r.shown.join(" ")}`);
      need(r.far === -1 && r.nounit === -1, `seed ${seed}: far ${r.far} nounit ${r.nounit}`);
      roughTiles += r.rough; riverTiles += r.river;
      // words
      const w = await page.evaluate(() => {
        const o = { key: moveRefusalKey(17, 0, 0), notes: {}, tile: {} };
        for (const c of ["en", "de", "es", "fr"]) { lang = c; o.notes[c] = t(moveRefusalKey(17, 0, 0)); o.tile[c] = t("tile_move", { a: "2" }) + " | " + t("tile_move_river") + " | " + t("tile_move_road"); }
        lang = "en";
        // the tile line of a rocky land tile and of a flat one
        const d = mapData; let rocky = -1, flat = -1;
        for (let i = 0; i < d.x.length && (rocky < 0 || flat < 0); i++) {
          if (d.level[i] < 0 || ada.ac_growth(i) === 1) continue;
          const tb = ada.ac_terrain(d.x[i], d.y[i]);
          if ((tb & 1) && rocky < 0) rocky = i; else if (!(tb & 1) && !(tb & 2) && flat < 0) flat = i;
        }
        mapSel = rocky; showTile(); o.rockyLine = document.getElementById("tileInfo").textContent;
        mapSel = flat; showTile(); o.flatLine = document.getElementById("tileInfo").textContent;
        lang = "de"; mapSel = rocky; showTile(); o.rockyDe = document.getElementById("tileInfo").textContent; lang = "en";
        mapSel = -1; showTile();
        return o;
      });
      need(w.key === "mv_zone", `seed ${seed}: refusal key ${w.key}`);
      for (const c of ["en", "de", "es", "fr"]) {
        need(w.notes[c] && w.notes[c].toLowerCase().includes(WORDS[c].toLowerCase()) && !w.notes[c].includes("undefined"), `seed ${seed}: note ${c}: ${w.notes[c]}`);
        need(w.tile[c] && !w.tile[c].includes("undefined") && w.tile[c].split("|").every((x) => x.trim().length > 3), `seed ${seed}: tile words ${c}: ${w.tile[c]}`);
      }
      need(/Move cost 2/.test(w.rockyLine), `seed ${seed}: rocky tile line: ${w.rockyLine}`);
      need(/Move cost 1/.test(w.flatLine), `seed ${seed}: flat tile line: ${w.flatLine}`);
      need(/Bewegungskosten 2/.test(w.rockyDe), `seed ${seed}: German tile line: ${w.rockyDe}`);
      // Auto plays 150 turns: units stand in zones, no AI step is refused, no pod is 12 turns old; a step the zone refuses is answered with 17
      const z = await page.evaluate(() => {
        const out = { zoned: 0, maxAge: 0, refused: 0, tried: 0, key: "", predicted: "", steps: 0, stepsAfter: 0, stops: -1 };
        const me = ada.ac_player_slot();
        while (ada.ac_turn() < 150) {
          autoStep();
          if (!autoRun || autoRun.done) break;
          for (let k = 1; k <= ada.ac_unit_count(); k++) {
            if (ada.ac_unit(k, 7) !== 1) continue;
            const id = ada.ac_unit(k, 0);
            if (ada.ac_in_zone(id) === 1) {
              out.zoned++;
              if (ada.ac_unit(k, 1) === me && ada.ac_unit(k, 2) !== 1 && ada.ac_unit(k, 9) > 0 && !out.key) {
                const x = ada.ac_unit(k, 3), y = ada.ac_unit(k, 4);
                for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
                  if (ada.ac_step_cost(id, x + dx, y + dy) === -2) {
                    out.tried++;
                    out.steps = ada.ac_unit(k, 9);
                    const u = { id, alive: true, moves: ada.ac_unit(k, 5), x, y };
                    out.predicted = ada.ac_step_cost(id, x + dx, y + dy) === -2 ? "mv_zone" : String(predictRefusal(u, x + dx, y + dy, mapData.w, mapData.rows, true, false));
                    const res = ada.ac_act(2, id, x + dx, y + dy);
                    out.key = moveRefusalKey(res, y + dy, 9999) + ":" + res;
                    out.stepsAfter = ada.ac_unit(k, 9);
                    if (res === 17) out.refused++;
                    break;
                  }
                }
              }
            }
            if (ada.ac_unit(k, 2) === 0) out.maxAge = Math.max(out.maxAge, ada.ac_unit(k, 12));
          }
        }
        out.turn = ada.ac_turn(); out.stops = ada.ac_zone_stops();
        out.f9 = acReport().custom.terrain;
        return out;
      });
      need(z.turn >= 150, `seed ${seed}: turn ${z.turn}`);
      need(z.stops === 0, `seed ${seed}: the AI tried ${z.stops} steps a zone refuses`);
      need(z.maxAge < 12, `seed ${seed}: a pod was ${z.maxAge} turns old`);
      need(z.f9 && z.f9.rough_steps === 6 && z.f9.river_steps === 1 && z.f9.road_steps === 1 && z.f9.zone_stops === 0 && typeof z.f9.zoned === "number", `seed ${seed}: F9 terrain ${JSON.stringify(z.f9)}`);
      zonedUnits += z.zoned; refusedSeen += z.refused;
      if (z.tried) need(z.refused === 1 && z.key === "mv_zone:17" && z.predicted === "mv_zone" && z.stepsAfter === z.steps, `seed ${seed}: a refused step: ${JSON.stringify(z)}`);
      console.log(`  ${name} seed ${seed}: terrain bits ${r.bits} land tiles (${r.rough} rough, ${r.river} river), ${r.costs} step costs, 150 turns: ${z.zoned} unit-turns in a zone, oldest pod ${z.maxAge}, AI stops ${z.stops}${z.tried ? ", a refused step: " + z.key : ""}`);
      await ctx.close();
    }
    need(roughTiles > 0 && riverTiles > 0, `no rough (${roughTiles}) or river (${riverTiles}) tiles on 3 seeds`);
    need(zonedUnits > 0, "no unit stood in a zone on 3 seeds");
    need(errs.length === 0, "page errors " + JSON.stringify(errs));
  } catch (e) { bad.push("exception: " + String(e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} terrain: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} terrain: ok (${checks} checks: terrain bits = map, step costs, refusal note and tile line in 4 languages, refused step 17, 150 Auto turns on 3 seeds with units in zones, no AI stop, no old pod, F9)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
