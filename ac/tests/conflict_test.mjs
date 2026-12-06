// v0.25.3 browser check (dev only) for contact and conflict (our own rules): sides that met keep a truce of 10 turns,
// then scouts and rovers fight rival units and raid undefended bases; the Comms button lists the sides met and each
// truce; the event log and the Auto summary report fights and raids; F9 has custom.conflict.
// Built-in data only (no zip).
// WebKit (GTK MiniBrowser), Firefox, Chromium, one after the other.
// usage: node tests/conflict_test.mjs [webkit|firefox|chromium ...]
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
const TITLE = { en: "Comms", de: "Funk", es: "Radio", fr: "Radio" };
const SEED = +(process.env.CONFLICT_SEED || 7919);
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
  const comms = () => page.evaluate(() => Array.from(document.querySelectorAll("#commsList li")).map((l) => l.textContent));
  let achieved = "";
  try {
    await page.goto(base + "?mapseed=" + SEED + "&menudelay=20&autocap=3");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 3, null, { timeout: 60000 });
    need(await page.evaluate(() => !document.getElementById("commsBtn").disabled), "Comms is still disabled");
    await page.evaluate(() => document.getElementById("commsBtn").click());
    let c = await comms();
    need(c.length >= 2 && c[0].includes("No other side met") && /won 0, lost 0; raids 0/.test(c[c.length - 1]), "Comms at the start: " + JSON.stringify(c));
    for (const code of ["de", "es", "fr", "en"]) {
      await page.evaluate((x) => { lang = x; applyLang(); }, code);
      need((await page.evaluate(() => document.querySelector("#commsDlg h3").textContent)) === TITLE[code], code + ": the Comms title");
    }
    await page.click("#commsClose");
    // the AI plays every side until the first fight anywhere (at most turn 230; 170 before v0.28.2, when rocky land started to slow rovers); each turn the truces must agree with the rule
    const run = await page.evaluate(() => {
      const fights = () => { let n = 0; for (let s = 0; s < ada.ac_faction_count(); s++) n += ada.ac_war(s, 0); return n; };
      let truceBad = 0, firstMet = 0;
      while (ada.ac_turn() < 230 && fights() === 0) {
        act(4, 0, 0, 0, "test"); act(1, 0, 0, 0, "test");
        const me = ada.ac_player_slot();
        for (let s = 0; s < ada.ac_faction_count(); s++) { if (s === me) continue; const tr = ada.ac_war(me, 4 + s); const met = (ada.ac_war(me, 3) >> s) & 1; if ((met === 1) !== (tr >= 0) || tr > 10) truceBad++; if (met && !firstMet) firstMet = ada.ac_turn(); }
      }
      let won = 0, lost = 0, raids = 0; for (let s = 0; s < ada.ac_faction_count(); s++) { won += ada.ac_war(s, 0); lost += ada.ac_war(s, 1); raids += ada.ac_war(s, 2); }
      return { turn: ada.ac_turn(), won, lost, raids, truceBad, firstMet, log: document.getElementById("log").textContent, ev: eventLines.some((e) => e.kind === 11 && e.key === "fight") };
    });
    need(run.won >= 1 && run.won === run.lost, "no fight by turn 230 (or tallies disagree): " + JSON.stringify({ ...run, log: undefined }));
    need(run.truceBad === 0 && run.firstMet > 0 && run.turn >= run.firstMet + 10, "truce rule: " + JSON.stringify({ ...run, log: undefined }));
    need(run.ev && /attacked/.test(run.log), "the event log has no fight line");
    await page.evaluate(() => document.getElementById("commsBtn").click());
    c = await comms();
    need(c.some((l) => l.includes("truce over")), "Comms does not show the truce as over: " + JSON.stringify(c));
    await page.click("#commsClose");
    // an Auto summary reports the tallies
    const sum = await page.evaluate(() => { beginAutoRun(); autoStep(); endAutoRun("user"); return document.getElementById("autoSummary").textContent; });
    need(/Fights won \d+, lost \d+; raids \d+/.test(sum), "the Auto summary has no fight line: " + sum);
    const f9 = await page.evaluate(() => acReport("", "conflict").custom.conflict);
    need(f9 && f9.all.length >= 2 && f9.all.reduce((n, x) => n + x.won, 0) === f9.all.reduce((n, x) => n + x.lost, 0) && f9.sides.some((x) => x.truce === 0), "F9 custom.conflict " + JSON.stringify(f9));
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = `seed ${SEED}: first contact turn ${run.firstMet}, first fight by turn ${run.turn} (fights ${run.won}, raids ${run.raids})`;
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} conflict: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} conflict: ok (${checks} checks: Comms enabled, no contact at the start, 4 languages, truce rule each turn, first fight, event log, truce over in Comms, Auto summary, F9)\n  ${name} ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
