// v0.25.8 browser check (dev only) for field works (our own rule): after Soil Lore a base can spend 20 production to
// improve one tile it works (+1 nutrients, once a tile); the base view offers it, the tile shows furrows and its
// higher yield, a turn note names it, and the AI does it too in long games.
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
const NAME = { en: "Field Works", de: "Feldarbeiten", es: "Obras de campo", fr: "Travaux des champs" };
let failed = 0;
for (const name of names) {
  let checks = 0;
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.notes"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  const kinds = () => page.evaluate(() => Array.from(document.querySelectorAll("#baseBuild button")).map((b) => +b.dataset.kind));
  let achieved = "";
  try {
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=2&pace=10");   // v0.29.6: was autocap=3; the first advance now completes on turn 3
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    // v0.30.0: the first advance costs 1 or 2 labs now and Auto learns Soil Lore at the end of turn 1; a discovery rate of 10 per cent
    // (?pace=10, the rate the page sets at the landing when the rules give none) keeps it unknown on turn 2, so the base view can be seen before it
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 2, null, { timeout: 60000 });
    const id = await page.evaluate(() => listBases().find((b) => b.faction === ada.ac_player_slot()).id);
    const before = await page.evaluate((id) => { openBaseView(id); return { known: ada.ac_research(ada.ac_player_slot(), 0) & 1, works: baseInfo(baseIndexById(id)).works, r: act(6, id, 5, 0, "test") }; }, id);
    need(!before.known && before.works === -1 && before.r !== 0 && !(await kinds()).includes(5), "field works before Soil Lore: " + JSON.stringify(before));
    await page.evaluate(() => ada.ac_pace_set(100));   // v0.30.0: back to the standard rate for the rest
    // learn Soil Lore
    const learned = await page.evaluate(() => { act(5, 0, 0, 0, "test"); while (ada.ac_turn() < 60 && !(ada.ac_research(ada.ac_player_slot(), 0) & 1)) act(1, 0, 0, 0, "player"); return { turn: ada.ac_turn(), known: ada.ac_research(ada.ac_player_slot(), 0) & 1, gives: researchInfo().list.find((a) => a.k === 0).gives }; });
    need(learned.known && /field works/.test(learned.gives || ""), "Soil Lore: " + JSON.stringify(learned));
    const w = await page.evaluate((id) => { openBaseView(id); renderBaseView(); return baseInfo(baseIndexById(id)).works; }, id);
    need(w >= 0 && (await kinds()).includes(5), "field works not offered after Soil Lore: " + w);
    await page.click('#baseBuild button[data-kind="5"]');
    const chosen = await page.evaluate((id) => { const b = baseInfo(baseIndexById(id)); return { build: b.build, cost: b.cost, rows: document.getElementById("baseRows").textContent }; }, id);
    need(chosen.build === 5 && chosen.cost === 20 && chosen.rows.includes("Field Works") && chosen.rows.includes("+1 nutrients"), "chosen: " + JSON.stringify(chosen));
    const done = await page.evaluate(([id, w]) => {
      const n0 = ada.ac_map_yield(w, 0); let noted = false;
      while (ada.ac_turn() < 120 && ada.ac_farmed(w) !== 1) { act(1, 0, 0, 0, "player"); if (turnNotes.some((n) => n.key === "note_built" && /Field Works/.test(t(n.key, n.vars)))) noted = true; }
      const x = mapData.x[w], y = mapData.y[w]; centreOn(x, y); openBaseView(id); renderBaseView(); paint();
      return { turn: ada.ac_turn(), farmed: ada.ac_farmed(w), map: n0, now: tileYield(w, 0), noted, furrows: farmsDrawn, rows: document.getElementById("baseRows").textContent, next: baseInfo(baseIndexById(id)).works };
    }, [id, w]);
    need(done.farmed === 1 && done.now === Math.min(9, done.map) + 1, "tile not improved: " + JSON.stringify(done));
    need(done.noted, "no turn note for the finished field works");
    need(done.furrows >= 1, "no furrows drawn on the improved tile");
    need(/Improved tiles worked: [1-9]/.test(done.rows) && done.next !== w, "base view after the works: " + JSON.stringify(done));
    for (const code of ["de", "es", "fr", "en"]) {
      const txt = await page.evaluate((x) => { lang = x; applyLang(); return kindName(5); }, code);
      need(txt === NAME[code], code + ": " + txt);
    }
    // the AI improves tiles in a long Auto game
    const ai = await page.evaluate(() => { while (ada.ac_turn() < 200) { act(4, 0, 0, 0, "test"); act(1, 0, 0, 0, "test"); } let n = 0; for (let i = 0; i < mapData.n; i++) if (ada.ac_farmed(i) === 1) n++; return n; });
    need(ai >= 5, "few improved tiles by turn 200: " + ai);
    // v0.26.0 mine works: after Deep Survey an improved tile can be mined once (+1 minerals), only on improved tiles
    // v0.29.6: Float Craft (the sea advance) sits fourth in the AI's study order, so Deep Survey comes about 40 turns later: play on to turn 260 (was 200)
    await page.evaluate(() => { while (ada.ac_turn() < 260) { act(4, 0, 0, 0, "test"); act(1, 0, 0, 0, "test"); } });
    const mine = await page.evaluate(() => {
      // v0.30.0: a Timber Belt planted before the works lifts the tile's minerals to 1 first (the core does it once, when planted)
      const tbm = (i) => { const tb = ada.ac_terrain(mapData.x[i], mapData.y[i]), y = ada.ac_map_yield(i, 1); return tb > 0 && (tb & 8) ? Math.max(1, y) : y; };
      let n = 0, bad = 0, first = -1, yok = true;   // v0.27.6: blight halves a tile, so a blighted tile is not checked for the +1; v0.27.7: the mine mark is checked on the first mined tile that has been seen
      for (let i = 0; i < mapData.n; i++) if (ada.ac_mined(i) === 1) { n++; if (ada.ac_farmed(i) !== 1) bad++; if (first < 0 && fogAt(i) !== 0) first = i; if (ada.ac_blight(i) !== 1 && tileYield(i, 1) !== Math.min(9, tbm(i)) + 1) yok = false; }
      if (first >= 0) { centreOn(mapData.x[first], mapData.y[first]); paint(); }
      const gives = researchInfo().list.find((a) => a.k === 8).gives;
      return { n, bad, yok, marks: minesDrawn, gives, off: ada.ac_mined(-1), offEnd: ada.ac_mined(mapData.n) };
    });
    need(mine.n >= 1 && mine.bad === 0 && mine.yok, "mine works by turn 260: " + JSON.stringify(mine));
    need(mine.marks >= 1, "no shaft mark drawn on a mined tile");
    need(/\+1 minerals/.test(mine.gives || "") && mine.off === -1 && mine.offEnd === -1, "Deep Survey gives / ac_mined off the map: " + JSON.stringify(mine));
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = `Soil Lore at turn ${learned.turn}, tile ${w} improved by turn ${done.turn} (nutrients ${done.map} -> ${done.now}); ${ai} improved tiles and ${mine.n} mined by turn 260`;
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} works: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} works: ok (${checks} checks: refused before Soil Lore, offered after, cost 20, tile improved, turn note, furrows, base view, 4 languages, AI works, mine works)\n  ${name} ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
