// v0.26.8 browser check (dev only): F9 does not stop Auto. Press Auto, open the report with F9 (and with the
// debug button where it opens the dialog), Auto keeps playing behind the dialog, the report says the run is
// still running with a live summary and the turn the dialog was opened at, downloading or cancelling leaves Auto
// on, a second F9 while it is open does no harm, and pressing Auto afterwards still stops it with reason "user".
// usage: node tests/report_auto_test.mjs [webkit|firefox|chromium ...]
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
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.foundhand"); } catch (e) {} });
  const page = await ctx.newPage();
  const errs = [], bad = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  const st = () => page.evaluate(() => ({ turn: ada.ac_turn(), auto: autoOn, timer: !!autoTimer, open: document.getElementById("reportDlg").open, done: !!(autoRun && autoRun.done) }));
  let achieved = "";
  try {
    await page.goto(base + "?mapseed=7919&menudelay=20");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 1; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && ada.ac_flow_screen() === 11 && ada.ac_turn() >= 6, null, { timeout: 30000 });
    await page.keyboard.press("F9");
    const s0 = await st();
    need(s0.open, "F9 did not open the dialog");
    need(s0.auto && s0.timer && !s0.done, "F9 stopped Auto: " + JSON.stringify(s0));
    await page.waitForFunction((n) => ada.ac_turn() >= n + 3, s0.turn, { timeout: 30000 });
    const s1 = await st();
    need(s1.open && s1.auto && s1.turn >= s0.turn + 3, "Auto did not keep playing behind the dialog: " + JSON.stringify([s0, s1]));
    await page.keyboard.press("F9");   // a second F9 while it is open
    need((await st()).open, "second F9 closed or broke the dialog");
    const rep = await page.evaluate(() => { const r = acReport("x", "t").custom; return { ap: r.autoplay, opened: r.report_opened_turn, turn: ada.ac_turn() }; });
    need(rep.ap && rep.ap.running === true && rep.ap.stop_reason === null && rep.ap.turns > 0, "report does not show a running run: " + JSON.stringify(rep.ap && [rep.ap.running, rep.ap.stop_reason, rep.ap.turns]));
    need(rep.ap && rep.ap.summary && rep.ap.summary.turn >= s1.turn && rep.ap.summary.bases >= 1, "running report has no live summary: " + JSON.stringify(rep.ap && rep.ap.summary));
    need(rep.opened === s0.turn, "report_opened_turn " + JSON.stringify([rep.opened, s0.turn]));
    const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#reportGo")]);
    need(/^colony4x-ac-report-.*-seed7919-t\d+\.json$/.test(dl.suggestedFilename()), "file name " + dl.suggestedFilename());
    const s2 = await st();
    need(!s2.open && s2.auto && s2.timer && !s2.done, "Auto not on after the download: " + JSON.stringify(s2));
    await page.waitForFunction((n) => ada.ac_turn() >= n + 2, s2.turn, { timeout: 30000 });
    // cancel, Escape
    await page.keyboard.press("F9"); await page.click("#reportCancel");
    const s3 = await st();
    need(!s3.open && s3.auto && s3.timer && !s3.done, "Auto not on after Cancel: " + JSON.stringify(s3));
    await page.keyboard.press("F9"); await page.keyboard.press("Escape");
    const s4 = await st();
    need(!s4.open && s4.auto && s4.timer && !s4.done, "Auto not on after Escape: " + JSON.stringify(s4));
    // Auto pressed afterwards still stops, with its reason
    await page.click("#autoBtn");
    const s5 = await st(), ap = await page.evaluate(() => acReport("x", "t").custom.autoplay);
    need(!s5.auto && !s5.timer && ap.stop_reason === "user" && ap.running === false && ap.summary, "stop afterwards " + JSON.stringify([s5, ap.stop_reason, ap.running]));
    // report from a stopped run, then Auto stays off
    await page.keyboard.press("F9"); await page.click("#reportCancel");
    need(!(await st()).auto, "closing the dialog turned Auto on after a stop");
    need(errs.length === 0, "page errors " + JSON.stringify(errs));
    achieved = `opened at turn ${s0.turn}, played on to ${s1.turn} behind the dialog`;
  } catch (e) { bad.push("exception: " + String(e).split("\n")[0]); }
  await browser.close();
  if (bad.length) { failed++; console.log(`${name} report/auto: FAIL\n  ` + bad.join("\n  ")); }
  else console.log(`${name} report/auto: ok (${checks} checks: F9 keeps Auto running, live summary and opened turn in the report, download/cancel/Escape leave Auto on, a second F9 is harmless, Auto still stops by itself afterwards)\n  ${name} ${achieved}`);
}
server.close();
process.exit(failed ? 1 : 0);
