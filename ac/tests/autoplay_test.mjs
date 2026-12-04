// v0.24.4 browser check (dev only) for Auto: load the page, press Auto (it walks the menus with their default
// choices into a new game) and watch it play. The player's own side is played by the same AI as the rival sides;
// a turn and year counter and a short event log update as it plays; pressing Auto again stops it and shows a
// summary; F9 has the run as custom.autoplay; a turn cap stops it by itself. WebKit (GTK MiniBrowser), Firefox,
// Chromium, one after the other. Built-in data only (no zip, nothing private).
// usage: node tests/autoplay_test.mjs [webkit|firefox|chromium ...]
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
const N = 50;
// Written out here, not read from the page: one word of the summary's first line in each language
const WORD = { en: "turns", de: "Runden", es: "turnos", fr: "tours" };
let failed = 0;
for (const name of names) {
  let checks = 0;
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.foundhand"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  const state = () => page.evaluate(() => { const p = acPlay(), me = p.player;
    const bases = Array.from({ length: ada.ac_base_count() }, (_, i) => ({ f: ada.ac_base(i + 1, 1), size: ada.ac_base(i + 1, 5) }));
    return { turn: p.turn, year: p.year, auto: autoOn, landed: p.landed, me, all_bases: bases.length, mine: bases.filter((b) => b.f === me).length, pop: bases.filter((b) => b.f === me).reduce((a, b) => a + b.size, 0),
      max_size: Math.max(0, ...bases.filter((b) => b.f === me).map((b) => b.size)), units: p.units.filter((u) => u.alive && u.faction === me).map((u) => [u.id, u.x, u.y]), fog: p.fog ? p.fog.player : 0,
      counter: (document.getElementById("autoTurn") || {}).textContent || "", panel: !!document.getElementById("autoPanel") && !document.getElementById("autoPanel").hidden,
      log: Array.from(document.querySelectorAll("#autoLog li")).map((l) => l.textContent), summary: document.getElementById("autoSummary") && !document.getElementById("autoSummary").hidden ? document.getElementById("autoSummary").textContent : "" }; });
  let achieved = "";
  try {
    // ---------- Robert's way: open the page, fastest speed, press Auto ----------
    await page.goto(base + "?mapseed=7919&menudelay=20");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });   // the speed button sits in the debug card; fastest = 30 ms a turn
    need(await page.evaluate(() => speedIx) === 2, "speed is not the fastest");
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && ada.ac_flow_screen() === 11, null, { timeout: 30000 });
    const s0 = await page.evaluate(() => { const p = acPlay(), me = p.player; return { turn: p.turn, units: p.units.filter((u) => u.alive && u.faction === me).map((u) => [u.id, u.x, u.y]), fog: p.fog ? p.fog.player : 0 }; });
    await page.waitForFunction(() => ada.ac_turn() >= 12, null, { timeout: 30000 });
    const s1 = await state();
    need(s1.panel && s1.counter.includes(String(s1.turn)) && s1.counter.includes(String(s1.year)), "turn/year counter while playing: " + JSON.stringify([s1.counter, s1.turn, s1.year]));
    await page.waitForFunction((n) => ada.ac_turn() >= n + 1, N, { timeout: 60000 });
    const s2pre = await state();
    need(s2pre.counter !== s1.counter && s2pre.counter.includes(String(s2pre.turn)), "the counter did not update: " + JSON.stringify([s1.counter, s2pre.counter]));
    await page.click("#autoBtn");   // Robert presses Auto again
    const s2 = await state();
    await page.waitForTimeout(400);
    const s3 = await state();
    need(!s3.auto && s3.turn === s2.turn, "Auto did not stop: " + JSON.stringify([s2.turn, s3.turn, s3.auto]));
    need(s2.turn > s0.turn + N - 1, "turns played " + (s2.turn - s0.turn));
    need(s2.mine > 1 || s2.max_size > 1, "no second base and no base grew: " + JSON.stringify([s2.mine, s2.max_size]));
    const moved = s2.units.some(([id, x, y]) => { const was = s0.units.find((u) => u[0] === id); return !was || was[1] !== x || was[2] !== y; });
    need(moved && s2.fog > s0.fog, "units did not move / explore: " + JSON.stringify([s0.units, s2.units, s0.fog, s2.fog]));
    need(s3.log.length >= 1 && s3.log.length <= 6, "event log lines " + JSON.stringify(s3.log));

    need(s3.summary.includes(String(s2.mine)) && s3.summary.includes(String(s2.pop)) && s3.summary.includes(String(s2.units.length)), "summary numbers (bases, population, units): " + JSON.stringify([s3.summary, s2.mine, s2.pop, s2.units.length]));
    // F9 (the run starts with the first Auto step in the game, which can be a turn before the test first looks)
    const ap = await page.evaluate(() => acReport("", "autoplay").custom.autoplay);
    need(/\d/.test(s3.summary) && ap && s3.summary.includes(String(ap.turns)) && s3.summary.includes(WORD.en), "summary after stop: " + s3.summary);
    need(ap && ap.turns === s2.turn - ap.started_turn && Array.isArray(ap.per_turn) && ap.per_turn.length === ap.turns && ap.per_turn.every((r) => r.turn > 0 && "bases" in r && "units" in r && "pop" in r)
      && Array.isArray(ap.events) && ap.events.length > 0 && ap.stop_reason === "user" && ap.summary && ap.summary.bases === s2.mine, "F9 custom.autoplay " + JSON.stringify(ap && { turns: ap.turns, n: ap.per_turn && ap.per_turn.length, ev: ap.events && ap.events.length, why: ap.stop_reason, sum: ap.summary }));
    // four languages: the summary and the log follow the language
    for (const code of ["de", "es", "fr", "en"]) {
      await page.evaluate((c) => { lang = c; applyLang(); }, code);
      const sx = await state();
      need(sx.summary.includes(WORD[code]) && sx.log.length === s3.log.length && sx.log.every((l) => l.length > 3), code + ": summary/log not in this language: " + sx.summary + " | " + sx.log[0]);
    }
    const ev = ap.counts || {};
    need(Object.keys(ev).length > 0, "F9 counts " + JSON.stringify(ev));
    await page.screenshot({ path: path.join(process.env.AUTO_SHOT_DIR || "/tmp", "autoplay-" + name + ".png") });
    achieved = `${ap.turns} turns: ${s2.mine} bases (all sides ${s2.all_bases}), population ${s2.pop}, ${s2.units.length} units, explored ${s2.fog} tiles (from ${s0.fog}), event counts (mine_ = your side, all_ = every side) ${JSON.stringify(ev)}`;

    // ---------- the turn cap stops Auto by itself ----------
    await page.goto(base + "?mapseed=1&menudelay=20&autocap=8");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });   // the speed button sits in the debug card; fastest = 30 ms a turn
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && document.getElementById("autoSummary") && !document.getElementById("autoSummary").hidden, null, { timeout: 30000 });
    const c1 = await state(), apc = await page.evaluate(() => acReport("", "autoplay").custom.autoplay);
    need(c1.turn === 8 && apc.stop_reason === "cap" && apc.turns === 7, "cap: " + JSON.stringify([c1.turn, apc.stop_reason, apc.turns]));
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} autoplay: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} autoplay: ok (${checks} checks: press Auto from the title at the fastest speed, the AI plays your side, counter and log update, stop by pressing Auto, summary in 4 languages, F9 custom.autoplay, turn cap)\n  ${name} Auto achieved in ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
