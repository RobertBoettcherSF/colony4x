// v0.25.9 browser check (dev only) of the standings (since v0.28.1 the core's score: citizens + 2 per advance + 3 per project + commerce + the win bonus): one row per side in the Comms window, best first, your row marked, the score matching the core's numbers,
// a leader line in the Auto summary, 4 languages, and F9 custom.standings.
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
  let got = "";
  try {
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=60");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 3; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && autoRun && autoRun.done, null, { timeout: 180000 });
    const sumTxt = await page.evaluate(() => document.getElementById("autoSummary").textContent);
    need(/Leader: .+ with \d+ points|You lead with \d+ points/.test(sumTxt), "no leader line in the Auto summary: " + sumTxt.slice(0, 300));
    const r = await page.evaluate(() => {
      const rows = acReport().custom.standings, me = ada.ac_player_slot(), all = listBases();
      const check = rows.map((x) => { const own = all.filter((b) => b.faction === x.slot); const pop = own.reduce((n, b) => n + ada.ac_base(b.id, 5), 0);
        let techs = 0; const bits = ada.ac_research(x.slot, 0); for (let k = 0; k < 31; k++) if ((bits >> k) & 1) techs++;
        return x.bases === own.length && x.pop === pop && x.techs === techs && x.won === ada.ac_war(x.slot, 0) && x.score === pop + 2 * techs + 3 * ada.ac_score(x.slot, 3) + ada.ac_score(x.slot, 4) + ada.ac_score(x.slot, 5) && x.score === ada.ac_score(x.slot, 0); });
      return { rows, sides: ada.ac_faction_count(), me, ok: check.every(Boolean) };
    });
    need(r.rows.length === r.sides, "rows " + r.rows.length + " for " + r.sides + " sides");
    need(r.ok, "a score does not match the core's numbers " + JSON.stringify(r.rows));
    need(r.rows.every((x, i) => i === 0 || r.rows[i - 1].score >= x.score), "not sorted best first");
    need(r.rows.filter((x) => x.you).length === 1 && r.rows.find((x) => x.you).slot === r.me, "your row is not marked once");
    need(r.rows.every((x, i) => x.rank === i + 1), "ranks are not 1..n");
    await page.evaluate(() => { document.getElementById("commsBtn").click(); });
    const tb = await page.evaluate(() => { const t = document.getElementById("standTable"); return { rows: t.querySelectorAll("tr").length, you: t.querySelectorAll("tr.you").length, head: t.querySelector("tr").textContent, cap: t.querySelector("caption") ? t.querySelector("caption").textContent : "" }; });
    need(tb.rows === r.sides + 1 && tb.you === 1, "Comms table rows " + JSON.stringify(tb));
    need(/Score/.test(tb.head) && /citizens/.test(tb.cap), "table head or rule missing " + JSON.stringify(tb));
    for (const [code, word] of [["de", "Punkte"], ["es", "Puntos"], ["fr", "Score"], ["en", "Score"]]) {
      const h = await page.evaluate((c) => { lang = c; applyLang(); renderComms(); return document.getElementById("standTable").querySelector("tr").textContent; }, code);
      need(h.includes(word), code + " head " + h);
    }
    await page.evaluate(() => { document.getElementById("commsClose").click(); });
    const top = r.rows[0];
    got = `top ${top.rank}. slot ${top.slot} score ${top.score} (pop ${top.pop}, adv ${top.techs}, won ${top.won}); you rank ${r.rows.find((x) => x.you).rank} of ${r.sides} at turn 60`;
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} standings: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} standings: ok (${checks} checks: one row per side, score from the core, best first, your row, Comms table, leader line, 4 languages, F9)\n  ${name} ${got}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
