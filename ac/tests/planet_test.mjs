// v0.25.4 browser check (dev only) for planet events (our own rules): about one turn in ten an ore seam (+8
// production), a spore bloom (half the stored food lost) or a sky glow (+5 study) happens at one base; the event log
// and the Auto log name it in four languages, and F9 has custom.planet.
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
const WORDS = { en: /Ore seam|Spore bloom|Sky glow/, de: /Erzader|Sporenblüte|Himmelsleuchten/, es: /Veta de mineral|Floración de esporas|Resplandor celeste/, fr: /Filon de minerai|Floraison de spores|Lueur céleste/ };
const SEED = +(process.env.PLANET_SEED || 7919);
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
    await page.goto(base + "?mapseed=" + SEED + "&menudelay=20&autocap=3");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 3, null, { timeout: 60000 });
    // an Auto run of up to 80 turns (driven here, one turn per step) until two planet events have happened
    const run = await page.evaluate(() => {
      autoRun = null; beginAutoRun(); const t0 = ada.ac_turn();
      while (ada.ac_turn() < 80 && planetCount[0] + planetCount[1] + planetCount[2] < 2) { act(4, 0, 0, 0, "autoplay"); act(1, 0, 0, 0, "autoplay"); }
      const ev = eventLines.filter((e) => e.kind === 14);
      return { turn: ada.ac_turn(), inRun: ev.filter((e) => e.turn >= t0).length, turns: ev.map((e) => e.turn), counts: planetCount.slice(), ev: ev.map((e) => [e.a, e.b, e.key]), bases: ada.ac_base_count(), auto: autoRun.events.filter((e) => /^auto_ev_planet[0-2]$/.test(e.key)).map(autoEventText), log: document.getElementById("log").textContent };
    });
    const total = run.counts[0] + run.counts[1] + run.counts[2];
    need(total >= 2 && run.turn < 80, "fewer than two planet events by turn 80: " + JSON.stringify({ ...run, log: undefined }));
    need(new Set(run.turns).size === run.turns.length, "more than one planet event a turn: " + JSON.stringify(run.turns));
    need(run.ev.length === total && run.ev.every(([k, b, key]) => k >= 0 && k <= 2 && b >= 1 && b <= run.bases && key === "planet" + k), "event lines: " + JSON.stringify(run.ev));
    need(WORDS.en.test(run.log), "the event log does not name a planet event");
    need(run.auto.length >= 1 && run.auto.length === run.inRun && run.auto.every((l) => /ore seam|spore bloom|sky glow/.test(l)), "the Auto log: " + JSON.stringify(run.auto));
    for (const code of ["de", "es", "fr", "en"]) {
      const txt = await page.evaluate((x) => { lang = x; applyLang(); refresh(); return document.getElementById("log").textContent; }, code);
      need(WORDS[code].test(txt), code + ": the event log has no planet line in this language");
    }
    const f9 = await page.evaluate(() => acReport("", "planet").custom.planet);
    need(run.counts[1] === 0, "a spore bloom happened (v0.27.6: the backlash replaced it): " + JSON.stringify(run.counts));
    need(f9 && f9.seam === run.counts[0] && f9.bloom === run.counts[1] && f9.glow === run.counts[2], "F9 custom.planet " + JSON.stringify(f9));
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = `seed ${SEED}: ${total} planet events by turn ${run.turn} (seam ${run.counts[0]}, bloom ${run.counts[1]}, glow ${run.counts[2]})`;
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} planet: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} planet: ok (${checks} checks: two events by turn 80, at most one a turn, event lines, event log, Auto log, 4 languages, F9)\n  ${name} ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
