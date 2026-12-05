// v0.26.6 browser check (dev only) of ruins (our own): up to 10 ruins on the landing land, grey stones where seen,
// the first unit on them searches them (energy, study or a scout), event log, Auto log, your note, F9
// custom.ruins (left + found = placed), 4 languages.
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
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.notes"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  let got = "";
  try {
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=3");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 3, null, { timeout: 60000 });
    const r0 = await page.evaluate(() => { const c = acReport().custom.ruins; return { c, placed: c.left + c.found.reduce((a, b) => a + b, 0), off: ada.ac_ruin(-1), end: ada.ac_ruin(mapData.n) }; });
    need(r0.placed >= 1 && r0.placed <= 10 && r0.off === -1 && r0.end === -1, "ruins placed: " + JSON.stringify(r0));
    const seen = await page.evaluate(() => {
      const find = () => { for (let i = 0; i < mapData.n; i++) if (ada.ac_ruin(i) === 1 && fogAt(i) !== 0) return i; return -1; };
      let i = find(); while (i < 0 && ada.ac_turn() < 60) { act(4, 0, 0, 0, "test"); act(1, 0, 0, 0, "test"); i = find(); }
      if (i < 0) return { turn: ada.ac_turn() };
      centreOn(mapData.x[i], mapData.y[i]); paint(); return { turn: ada.ac_turn(), tile: i, drawn: ruinsDrawn };
    });
    need(seen.tile >= 0 && seen.drawn >= 1, "no stones drawn on seen ruins: " + JSON.stringify(seen));
    const f = await page.evaluate(() => {
      const me = ada.ac_player_slot(); let note = null;
      while (ada.ac_turn() < 200 && ada.ac_war(me, 15) === 0) { act(4, 0, 0, 0, "test"); act(1, 0, 0, 0, "test"); }
      note = turnNotes.find((n) => /^note_ruins/.test(n.key)) || null;
      refresh(); const log = document.getElementById("log").textContent;
      const c = acReport().custom.ruins;
      return { turn: ada.ac_turn(), mine: ada.ac_war(me, 15), note: note && t(note.key, note.vars), logHas: /searched ruins/.test(log), placed: c.left + c.found.reduce((a, b) => a + b, 0) };
    });
    need(f.mine >= 1, "your side searched no ruins by turn 200: " + JSON.stringify(f));
    need(f.logHas, "no 'searched ruins' line in the event log");
    need(f.placed === r0.placed, "left + found changed: " + f.placed + " vs " + r0.placed);
    const tx = await page.evaluate(() => ({ auto: autoEventText({ turn: 5, key: "auto_ev_ruins2", slot: 0, other: -1, b: 2 }), note: noteFor(5, 16, ada.ac_player_slot(), 0), other: noteFor(5, 16, (ada.ac_player_slot() + 1) % ada.ac_faction_count(), 0),
      langs: ["de", "es", "fr", "en"].map((c) => { lang = c; applyLang(); return t("note_ruins0"); }) }));
    need(/found a scout in ruins/.test(tx.auto), "Auto log text " + tx.auto);
    need(tx.note && tx.note.key === "note_ruins0" && tx.other === null, "notes: yours only " + JSON.stringify([tx.note, tx.other]));
    need(tx.langs[0].includes("Ruinen") && tx.langs[1].includes("Ruinas") && tx.langs[2].includes("Ruines") && tx.langs[3] === "Ruins searched: +25 energy", "languages " + tx.langs.join("|"));
    got = `seed 7919: ${r0.placed} ruins; first seen turn ${seen.turn}; your side searched ${f.mine} by turn ${f.turn}${f.note ? " (" + f.note + ")" : ""}`;
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} ruins: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} ruins: ok (${checks} checks: placed, stones drawn, searched, event log, left + found, Auto log, notes, 4 languages, F9)\n  ${name} ${got}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
