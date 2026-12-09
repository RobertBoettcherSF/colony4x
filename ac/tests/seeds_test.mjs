// v0.29.4 browser check (dev only, written before the page): three seeds and Replay this report (SAV-03, SAV-04). The landing screen
// shows a map, a start and a behaviour seed, random unless a link or a replay sets them, with a dice button; the game uses them (the map
// from the map seed, the landing from the start seed, everything after from the behaviour seed); F9 carries all three; Replay this
// report starts the same setup with the report's seeds, plays its action log and lands on the report's state hash; the Game menu has
// a Replay a report entry (ours). Built-in data only.
// usage: node tests/seeds_test.mjs [webkit|firefox|chromium ...]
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
async function toLanding(page) {
  await page.evaluate(() => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.facnames"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); renderFlow(); });
  await page.click('#menuItems button[data-item="1"]');
  await page.waitForFunction((s) => ada.ac_flow_screen() === s, 10, { timeout: 15000 });
}
const seedsShown = (page) => page.evaluate(() => ["seedMap", "seedStart", "seedBehave"].map((id) => { const e = document.getElementById(id); return e && !e.closest("[hidden]") ? e.value : null; }));
for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.foundhand"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  let achieved = "";
  try {
    // 1: no link seeds: three random seeds on the landing screen, a dice button that draws new ones
    await page.goto(base);
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await toLanding(page);
    const a = await seedsShown(page);
    need(a.every((v) => v !== null && /^-?\d+$/.test(v)), "three seed fields on the landing screen: " + JSON.stringify(a));
    await page.click("#seedDice");
    const b = await seedsShown(page);
    need(b.every((v) => v !== null && /^-?\d+$/.test(v)) && JSON.stringify(a) !== JSON.stringify(b), "the dice drew no new seeds: " + JSON.stringify([a, b]));
    // 2: typed seeds are the game's: map, start and behaviour; F9 carries them
    await page.fill("#seedMap", "11"); await page.fill("#seedStart", "22"); await page.fill("#seedBehave", "33");
    await page.click("#pfOk");
    await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 20000 });
    const g = await page.evaluate(() => ({ seed: ada.ac_seed(), start: ada.ac_start_seed(), map: ada.ac_map_seed() }));
    need(g.seed === 33 && g.start === 22 && g.map === 11, "the game did not take the typed seeds: " + JSON.stringify(g));
    await page.evaluate(() => { for (let n = 0; n < 15 && ada.ac_over() === 0; n++) { ada.ac_act(4, 0, 0, 0); ada.ac_act(1, 0, 0, 0); } refresh(); });
    const rep = await page.evaluate(() => acReport("", "seeds"));
    need(rep.seeds && rep.seeds.map === 11 && rep.seeds.start === 22 && rep.seeds.behaviour === 33, "F9 seeds: " + JSON.stringify(rep.seeds));
    need(/seeds=11\/22\/33/.test(rep.custom.summary[2] || ""), "F9 summary line has no seeds=map/start/behaviour: " + (rep.custom.summary[2] || "").slice(0, 120));
    // 3: Replay this report: a fresh page, the report in, the same turn and state hash out
    await page.goto(base);
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    const r = await page.evaluate(async (rp) => { const res = await replayReport(rp); return { res, hash: ada.ac_hash() >>> 0, turn: ada.ac_turn(), seed: ada.ac_seed(), start: ada.ac_start_seed(), map: ada.ac_map_seed() }; }, rep);
    need(r.res && r.res.ok === true, "replay did not finish: " + JSON.stringify(r.res));
    need(r.seed === 33 && r.start === 22 && r.map === 11, "replay seeds: " + JSON.stringify(r));
    const repTurn = +((/ turn=(\d+)/.exec(rep.custom.summary[2] || "") || [])[1]);
    need(((r.hash >>> 0).toString(16)) === rep.state_hash && r.turn === repTurn, "replay hash or turn differs: " + JSON.stringify([r.hash.toString(16), rep.state_hash, r.turn, repTurn]));
    const menu = await page.evaluate(() => { const m = acMenus(); const e = Object.values(m.rows).flat().find((x) => x.id === "replayrep"); return { built: !!(e && e.built) }; });
    need(menu.built === true, "no Replay a report entry in the Game menu");
    achieved = ` seeds 11/22/33, replay to turn ${r.turn} hash ${rep.state_hash}`;
    // 4: v0.30.0: with a planet map file set up, the map seed is greyed out and says where the terrain comes from (no zip is needed:
    // the page only asks whether the data zip has the map file, so a stand-in index is enough)
    await page.goto(base);
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await toLanding(page);
    const NOTE = { en: "from your planet map", de: "aus deiner Planetenkarte", es: "de tu mapa del planeta", fr: "de votre carte de la planète" };
    const seedState = () => page.evaluate(() => ({ off: document.getElementById("seedMap").disabled, note: document.getElementById("seedMapNote").hidden ? "" : document.getElementById("seedMapNote").textContent,
      others: ["seedStart", "seedBehave"].map((id) => document.getElementById(id).disabled), value: document.getElementById("seedMap").value }));
    const withSetup = (m, files) => page.evaluate(([m, files]) => { zipIndex = files.map((k) => ({ key: k })); zipInfo = { verdict: "ok" }; useZipNames = true; ada.ac_setup_set(0, m); renderFlow(); return curMode(); }, [m, files]);
    need((await seedState()).off === false && (await seedState()).note === "", "random map without a zip: the map seed is greyed out " + JSON.stringify(await seedState()));
    need(await withSetup(2, ["planet.mp"]) === "ac", "the stand-in zip is not in use");
    let ss = await seedState();
    need(ss.off === true && ss.note === NOTE.en && ss.others.every((x) => x === false) && /^-?\d+$/.test(ss.value), "standard planet map file: " + JSON.stringify(ss));
    for (const c of ["de", "es", "fr", "en"]) { await page.evaluate((c) => { lang = c; applyLang(); }, c); ss = await seedState(); need(ss.note === NOTE[c], c + ": note " + JSON.stringify(ss)); }
    await withSetup(3, ["x/planetx.mp"]); ss = await seedState();
    need(ss.off === true && ss.note === NOTE.en, "huge planet map file: " + JSON.stringify(ss));
    await withSetup(3, ["planet.mp"]); ss = await seedState();   // the huge map has no file in this zip: a random map, the seed counts
    need(ss.off === false && ss.note === "", "huge planet without its file: " + JSON.stringify(ss));
    await withSetup(0, ["planet.mp", "planetx.mp"]); ss = await seedState();
    need(ss.off === false && ss.note === "", "random map with files in the zip: " + JSON.stringify(ss));
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} seeds: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} seeds: ok (${checks} checks: three seed fields, dice, typed seeds used, F9 seeds, replay to the same hash, menu entry, map seed greyed out for a planet map file in 4 languages)\n  ${name}${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
