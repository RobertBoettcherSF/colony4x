// v0.26.4 browser check (dev only) of veterans (our own rule: a unit that won a fight is one stronger): on seed
// 4242 one of your units becomes a veteran; ac_unit field 8, the gold chevron, the unit text, 4 languages, F9.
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
    await page.goto(base + "?mapseed=4242&menudelay=20&autocap=3");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 3, null, { timeout: 60000 });
    const r0 = await page.evaluate(() => ({ none: listUnits().every((u) => !u.vet), off: ada.ac_unit(0, 8), past: ada.ac_unit(ada.ac_unit_count() + 1, 8) }));
    need(r0.none && r0.off === 0 && r0.past === 0, "no veterans at the start; field 8 off range is 0: " + JSON.stringify(r0));
    const r = await page.evaluate(() => {
      const me = ada.ac_player_slot();
      while (ada.ac_turn() < 200 && !listUnits().some((u) => u.alive && u.vet && u.faction === me)) { act(4, 0, 0, 0, "test"); act(1, 0, 0, 0, "test"); }
      const v = listUnits().find((u) => u.alive && u.vet && u.faction === me);
      if (!v) return { turn: ada.ac_turn() };
      centreOn(v.x, v.y); selUnit = v.id; paint(); refresh();
      const won = ada.ac_war(me, 0) + ada.ac_war(me, 23);   // v0.27.7: a creature driven off also makes a veteran
      return { turn: ada.ac_turn(), v, drawn: vetsDrawn, text: document.getElementById("unitText").textContent, won, f9: (acReport().units || acReport().custom.units || null) };
    });
    need(r.v, "no veteran of yours by turn 200: " + JSON.stringify(r));
    need(r.v && r.drawn >= 1, "no chevron drawn: " + JSON.stringify(r));
    need(r.v && r.text.includes("Veteran: +1 strength"), "unit text: " + (r.text || ""));
    need(r.won >= 1, "a veteran but no fight won: " + r.won);
    const langs = await page.evaluate(() => ["de", "es", "fr", "en"].map((c) => { lang = c; applyLang(); return t("unit_vet"); }));
    need(langs[0].startsWith("Veteran:") && langs[1].startsWith("Veterana") && langs[2].startsWith("Vétéran") && langs[3].startsWith("Veteran: +1"), "languages " + langs.join("|"));
    got = r.v ? `seed 4242: your ${["pod", "scout", "rover"][r.v.kind] || r.v.kind} ${r.v.id} is a veteran by turn ${r.turn} (fights won ${r.won})` : "";
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} vets: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} vets: ok (${checks} checks: none at the start, a veteran of yours, chevron, unit text, 4 languages)\n  ${name} ${got}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
