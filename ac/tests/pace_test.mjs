// v0.25.5 browser check (dev only) for the late-game pace (our own rule): a settler pod costs 32 plus 3 times the
// square of each base its side has beyond 3, so an Auto game runs to the 300-turn cap without filling the map; Auto
// stops there by itself, every turn ends, and a base view shows the price and how often the base was raided.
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
const SEED = +(process.env.PACE_SEED || 7919);
let failed = 0;
for (const name of names) {
  let checks = 0;
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.setItem("ac.autoend", "off"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  let achieved = "";
  try {
    // the base view of an own base building a pod shows the rising price and the rule (v0.29.1: checked at turn 60, while the term runs:
    // after the end of the term no action is taken, so a base's build can no longer be set, and the machine brain may be building anything then)
    await page.goto(base + "?mapseed=" + SEED + "&menudelay=20&autocap=60");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 60, null, { timeout: 60000 });
    const bv = await page.evaluate(() => {
      const me = ada.ac_player_slot(), own = listBases().filter((b) => b.faction === me);
      const b = own[0]; act(6, b.id, 0, 0, "test"); openBaseView(b.id); renderBaseView();
      const info = baseInfo(baseIndexById(b.id)), n = own.length;
      return { cost: info.cost, want: 32 + 3 * Math.max(0, n - 3) ** 2, rows: document.getElementById("baseRows").textContent, hitsShown: own.some((q) => ada.ac_base(baseIndexById(q.id), 17) > 0) };
    });
    need(bv.cost === bv.want && bv.rows.includes("/" + bv.want + " ") && /costs more for each base beyond 3/.test(bv.rows), "base view price: " + JSON.stringify(bv));
    // no autocap: Auto runs to the page's own 300-turn cap at the fastest speed
    await page.goto(base + "?mapseed=" + SEED + "&menudelay=20");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    const t0 = Date.now();
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && autoRun && autoRun.done, null, { timeout: 420000, polling: 500 });
    const secs = ((Date.now() - t0) / 1000).toFixed(0);
    const r = await page.evaluate(() => {
      const me = ada.ac_player_slot(), bases = listBases(), own = bases.filter((b) => b.faction === me);
      let raids = 0, taken = 0; for (let s = 0; s < ada.ac_faction_count(); s++) { raids += ada.ac_war(s, 2); taken += ada.ac_war(s, 13); }
      let hits = 0, maxHits = 0; for (let b = 1; b <= ada.ac_base_count(); b++) { const h = ada.ac_base(b, 17); hits += h; maxHits = Math.max(maxHits, h); }
      const ends = turnSummaries.filter((x) => x.by === "autoplay");
      return { turn: ada.ac_turn(), reason: autoRun.stop_reason, on: autoOn, timer: !!autoTimer, bases: ada.ac_base_count(), own: own.length, units: ada.ac_unit_count(), raids, taken, hits, maxHits,
        worst: Math.max(...ends.map((x) => x.ms)), ends: ends.length, refused: refusedCount, summary: document.getElementById("autoSummary").textContent };
    });
    need(r.turn === 300 && r.reason === "over" && !r.on && !r.timer, "Auto did not stop by itself at the cap: " + JSON.stringify(r));
    need(/term has ended/.test(r.summary), "the Auto summary does not say the term has ended: " + r.summary);
    need(r.bases <= 80 && r.bases >= 30 && r.units < 256, "base or unit count off the pace: " + JSON.stringify(r));
    need((r.taken ? r.hits <= r.raids : r.hits === r.raids) && r.maxHits <= 6, "raids per base: " + JSON.stringify(r));
    need(r.worst < 1500, "a turn took " + r.worst + " ms");
    // one more press of Auto at the cap does nothing harmful: it stops at once, the turn stays
    await page.click("#endClose");
    await page.click("#autoBtn");
    await page.waitForTimeout(600);
    const again = await page.evaluate(() => ({ turn: ada.ac_turn(), on: autoOn, timer: !!autoTimer }));
    need(again.turn === 300 && !again.on && !again.timer, "Auto at the cap: " + JSON.stringify(again));
    const raided = await page.evaluate(() => { const b = listBases().find((q) => ada.ac_base(baseIndexById(q.id), 17) > 0); if (!b) return null; openBaseView(b.id); renderBaseView(); return { hits: ada.ac_base(baseIndexById(b.id), 17), rows: document.getElementById("baseRows").textContent }; });
    need(!raided || raided.rows.includes("Raided " + raided.hits + " times") && raided.rows.includes(10 * raided.hits + " turns"), "raided base view: " + JSON.stringify(raided));
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = `seed ${SEED}: Auto to turn ${r.turn} in ${secs} s, bases ${r.bases} (yours ${r.own}), units ${r.units}, raids ${r.raids} (most on one base ${r.maxHits}), bases taken ${r.taken}, slowest turn ${r.worst} ms`;
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} pace: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} pace: ok (${checks} checks: Auto stops at the end of the term (turn 300), summary, bases and units below the caps, raids per base, turn time, Auto at the cap, pod price, raided base)\n  ${name} ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
