// v0.28.4 browser check (dev only): workers and roads. Auto plays the player's side until it owns a worker; selecting the worker shows a work bar
// (road, plot, stone cut, clearing, Timber Belt, Beacon Mast, stop) whose buttons give the core's orders, a refused order says why, the base view offers
// the worker as a build, the roads the core laid are the roads the map holds, Auto plays 150 turns on three seeds with workers built, used and never
// idle, the F9 report has the workers block, and every word exists in 4 languages.
// usage: node tests/workers_test.mjs [webkit|firefox|chromium ...]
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
let failed = 0, checks = 0;

for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const bad = [], errs = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  async function newGame(seed, level) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.foundhand"); } catch (e) {} });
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
  const TASKS = [["wkRoad", 1], ["wkField", 2], ["wkMine", 3], ["wkClear", 4], ["wkTimber", 5], ["wkMast", 6]];
  try {
    for (const seed of [7919, 1, 4242]) {
      const [ctx, page] = await newGame(seed, 2);
      // ---------- Auto until the player's side owns a worker, then the work bar ----------
      const r = await page.evaluate(() => {
        const me = ada.ac_player_slot();
        const out = { turn: 0, id: 0 };
        const mine = () => { for (let i = 1; i <= ada.ac_unit_count(); i++) if (ada.ac_unit(i, 7) === 1 && ada.ac_unit(i, 1) === me && ada.ac_unit(i, 2) === 10) return ada.ac_unit(i, 0); return 0; };
        const open = (id) => id > 0 && [1, 2, 3, 4, 5, 6].some((k) => ada.ac_work_ok(id, k) === 1);   // a new worker stands on its base, where no job is open: Auto walks it off first
        while (ada.ac_turn() < 150 && !ada.ac_over() && !open(mine())) autoStep();
        autoRun = null;
        out.turn = ada.ac_turn(); out.id = mine();
        return out;
      });
      const tag = `seed ${seed}`;
      need(r.id > 0, `${tag}: no worker by turn ${r.turn}`);
      if (r.id > 0) {
        const w = await page.evaluate((id) => {
          selUnit = id; refresh();
          const bar = document.getElementById("workBar");
          const o = { shown: !!bar && !bar.hidden && bar.offsetParent !== null, ids: [] };
          for (const i of ["wkRoad", "wkField", "wkMine", "wkClear", "wkTimber", "wkMast", "wkStop"]) o.ids.push(!!document.getElementById(i));
          const un = () => { for (let i = 1; i <= ada.ac_unit_count(); i++) if (ada.ac_unit(i, 0) === id) return [ada.ac_unit(i, 13), ada.ac_unit(i, 14)]; return [-1, -1]; };
          o.okTasks = [1, 2, 3, 4, 5, 6].filter((k) => ada.ac_work_ok(id, k) === 1);
          o.turns = [1, 2, 3, 4, 5, 6].map((k) => ada.ac_work_turns(k)).join("/");
          o.name = document.getElementById("workBar").textContent;
          o.tileLine = typeof tileLabel === "function" ? tileLabel(ada_index(ada.ac_unit(1, 3), ada.ac_unit(1, 4))).length > 0 : true;
          return o;
        }, r.id);
        need(w.shown, `${tag}: the work bar is not shown for a worker`);
        need(w.ids.every(Boolean), `${tag}: missing work buttons ${w.ids}`);
        need(w.turns === "2/3/4/3/4/6", `${tag}: work turns ${w.turns}`);
        need(w.okTasks.length >= 1, `${tag}: no task is open on the worker's tile`);
        // stop first, then give a legal order by its button, then a refused one, then stop
        await page.click("#wkStop");
        const none = await page.evaluate((id) => { for (let i = 1; i <= ada.ac_unit_count(); i++) if (ada.ac_unit(i, 0) === id) return ada.ac_unit(i, 13); return -1; }, r.id);
        need(none === 0, `${tag}: Stop left task ${none}`);
        const pick = TASKS.find(([, k]) => w.okTasks.includes(k));
        if (pick) {
          await page.click("#" + pick[0]);
          const got = await page.evaluate((id) => { for (let i = 1; i <= ada.ac_unit_count(); i++) if (ada.ac_unit(i, 0) === id) return [ada.ac_unit(i, 13), ada.ac_unit(i, 14), document.getElementById("wkInfo").textContent]; return [-1, -1, ""]; }, r.id);
          need(got[0] === pick[1] && got[1] > 0 && /\d/.test(got[2]), `${tag}: button ${pick[0]} gave task ${got[0]} left ${got[1]} info "${got[2]}"`);
        }
        const bad = TASKS.find(([, k]) => !w.okTasks.includes(k));
        if (bad) {
          await page.click("#wkStop");
          await page.click("#" + bad[0]);
          const note = await page.evaluate(() => ({ t: document.getElementById("wkNote").textContent, k: document.getElementById("wkNote").dataset.key }));
          need(note.k === "wk_cant" && note.t.length > 5, `${tag}: refused order note ${JSON.stringify(note)}`);
        }
        await page.click("#wkStop");
        // the base view offers the worker as a build
        const bv = await page.evaluate(() => {
          const me = ada.ac_player_slot();
          const mine = listBases().filter((b) => b.faction === me);
          openBaseView(mine[0].id);
          const has = !!document.querySelector('#baseBuild button[data-kind="10"]');
          closeBaseView();
          return has;
        });
        need(bv, `${tag}: the base view has no worker build`);
      }
      // ---------- Auto to turn 150: workers built and used, none idle, the roads the core laid are on the map ----------
      const f = await page.evaluate(() => {
        const out = { idleMax: 0, built: 0, tasks: 0, roads: 0, mapRoads: 0, alive: 0 };
        while (ada.ac_turn() < 150 && !ada.ac_over()) {
          autoStep();
          for (let i = 1; i <= ada.ac_unit_count(); i++) if (ada.ac_unit(i, 7) === 1 && ada.ac_unit(i, 2) === 10) out.idleMax = Math.max(out.idleMax, ada.ac_unit(i, 15));
        }
        autoRun = null;
        out.turn = ada.ac_turn();
        const sides = ada.ac_faction_count();
        for (let s = 0; s < sides; s++) { out.alive += ada.ac_stock(s, 9); out.built += ada.ac_stock(s, 10); out.tasks += ada.ac_stock(s, 11); out.roads += ada.ac_stock(s, 12); }
        for (let i = 0; i < mapData.n; i++) if (ada.ac_terrain(mapData.x[i], mapData.y[i]) > 0 && (ada.ac_terrain(mapData.x[i], mapData.y[i]) & 4) !== 0) out.mapRoads++;
        const rep = acReport();
        out.f9 = rep.custom && rep.custom.workers ? JSON.stringify(rep.custom.workers) : "";
        out.words = {};
        for (const c of ["en", "de", "es", "fr"]) {
          lang = c; applyLang();
          out.words[c] = { unit: t("unit_worker"), title: t("wk_title"), road: t("wk_road"), field: t("wk_field"), mine: t("wk_mine"), clear: t("wk_clear"), timber: t("wk_timber"),
            mast: t("wk_mast"), stop: t("wk_stop"), cant: t("wk_cant"), info: t("wk_info", { a: t("wk_road"), b: 2 }), worked: t("note_worked", { a: t("wk_road") }), stood: t("note_stood", { a: 1 }),
            tr: t("tile_road"), tt: t("tile_timber"), tm: t("tile_mast"), ev1: t("auto_ev_worked", { a: t("wk_road") }), ev2: t("auto_ev_stood") };
        }
        lang = "en"; applyLang(); refresh();
        return out;
      });
      need(f.turn >= 140, `${tag}: stopped at turn ${f.turn}`);
      need(f.built >= 1 && f.tasks >= 1, `${tag}: built ${f.built} tasks ${f.tasks}`);
      // v0.29.4 (TFM-24): a kept worker (Workers_Keep) is no longer stood down after a few idle turns; it waits while no job lies
      // within its 16-step walk, so a short wait is allowed; a long one still fails.
      need(f.idleMax <= 12, `${tag}: a worker sat idle for ${f.idleMax} turns`);
      need(f.mapRoads === f.roads, `${tag}: the map holds ${f.mapRoads} road tiles, the core laid ${f.roads}`);
      need(/"workers":\d+,"built":\d+,"tasks":\d+,"roads":\d+/.test(f.f9), `${tag}: F9 workers block ${f.f9}`);
      for (const c of ["en", "de", "es", "fr"]) {
        const w = f.words[c], all = w ? Object.values(w) : [];
        need(w && all.every((x) => typeof x === "string" && x.length > 0 && !/\{[a-f]\}/.test(x)), `${tag}: ${c} words ${JSON.stringify(w)}`);
        need(w && w.unit !== "unit_worker" && w.title !== "wk_title" && w.cant !== "wk_cant" && w.info !== "wk_info" && w.worked !== "note_worked", `${tag}: ${c} keys shown raw`);
      }
      need(f.words.de.title !== f.words.en.title && f.words.es.title !== f.words.en.title && f.words.fr.title !== f.words.en.title, `${tag}: titles do not differ by language`);
      console.log(`  ${name} ${tag}: turn ${f.turn}, workers built ${f.built} (alive ${f.alive}), ${f.tasks} jobs done, ${f.roads} road tiles, idle at most ${f.idleMax}`);
      await ctx.close();
    }
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  await browser.close();
  if (errs.length) bad.push("page errors: " + errs.slice(0, 3).join(" | "));
  if (bad.length) { failed++; console.log(`${name} workers: FAIL ${bad.slice(0, 6).join("; ")}`); }
  else console.log(`${name} workers: ok (${checks} checks: work bar and its buttons, stop, refused order note, worker build in the base view, roads on the map = roads laid, Auto on 3 seeds with workers built, used and never idle long (12 turns at most), F9 block, words in 4 languages)`);
}
server.close();
process.exit(failed ? 1 : 0);
