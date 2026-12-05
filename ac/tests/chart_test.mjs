// v0.26.3 browser check (dev only) of the Auto chart (our own): after a run the summary draws one line per side of
// its bases over the run; the per-turn side counts match the core; caption in 4 languages; F9.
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
    await page.evaluate(() => { speedIx = SPEEDS.length - 1; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => autoRun && autoRun.done && document.getElementById("autoChart"), null, { timeout: 180000 });
    const r = await page.evaluate(() => {
      const cv = document.getElementById("autoChart"), d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      let ink = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) ink++;
      const last = autoRun.per_turn[autoRun.per_turn.length - 1], now = sideBaseCounts();
      const cap = document.querySelector("#autoSummary .chartCap").textContent, rep = acReport().custom.autoplay;
      return { lines: chartLines, sides: ada.ac_faction_count(), ink, last: last.sides, now, total: ada.ac_base_count(), cap, f9: rep.chart_lines, pts: autoRun.per_turn.length, shown: cv.getBoundingClientRect().width };
    });
    need(r.lines === r.sides && r.f9 === r.lines, "chart lines " + JSON.stringify(r));
    need(r.ink > 200 && r.shown >= 200, "chart not drawn: " + JSON.stringify(r));
    need(JSON.stringify(r.last) === JSON.stringify(r.now) && r.now.reduce((a, b) => a + b, 0) === r.total, "side counts vs core " + JSON.stringify(r));
    need(/^Bases per side over \d+ turns/.test(r.cap), "caption " + r.cap);
    const langs = await page.evaluate(() => ["de", "es", "fr", "en"].map((c) => { lang = c; applyLang(); return t("auto_chart", { a: 5 }); }));
    need(langs[0].startsWith("Basen") && langs[1].startsWith("Bases por") && langs[2].startsWith("Bases par") && langs[3].startsWith("Bases per"), "languages " + langs.join("|"));
    got = `seed 7919, ${r.pts} turns: ${r.lines} lines, bases per side now ${JSON.stringify(r.now)}`;
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} chart: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} chart: ok (${checks} checks: one line per side, drawn, counts match the core, caption, 4 languages, F9)\n  ${name} ${got}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
