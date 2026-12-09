// v0.28.7 browser check (dev only) for the help a weak start gets: a side whose start site is poor lands with extra settler pods (1 or 2),
// the page shows it (the player's note, a log line for every helped side, four languages) and F9 has custom.start_help. Started by hand
// (the pods wait where they landed) on four seeds. Built-in data only. usage: node tests/help_test.mjs [webkit|firefox|chromium ...]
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

const SEEDS = [13, 18, 24, 25];   // v0.29.6: was [1, 4, 6, 7919]; the roomier starts leave no weak start on those (0 helped sides), these four give 2 pods of help each
const SC = { LANDING: 10, GAME: 11 };
const TXT = { en: ["Weak start site: you begin with 1 extra settler pod", "began with 2 extra settler pods (weak start site)"], de: ["Schwacher Startplatz: Du beginnst mit 1 zusätzlichen Siedlerkapsel", "begann mit 2 zusätzlichen Siedlerkapseln"],
  es: ["Lugar de inicio débil: empiezas con 1 cápsula de colonos extra", "empezó con 2 cápsulas de colonos extra"], fr: ["Site de départ faible : vous commencez avec 1 capsule de colons en plus", "a commencé avec 2 capsules de colons en plus"] };
let failed = 0, checks = 0;
for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  let helpedTotal = 0, achieved = "";
  try {
    for (const seed of SEEDS) {
      await page.goto(base + "?mapseed=" + seed);
      await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
      await page.evaluate(() => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.facnames"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); renderFlow(); });
      await page.click('#menuItems button[data-item="1"]');
      await page.waitForFunction((s) => ada.ac_flow_screen() === s, SC.LANDING, { timeout: 15000 });
      if (!(await page.isChecked("#pfHand"))) await page.click("#pfHand");
      await page.click("#pfOk");
      await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 20000 });
      const s = await page.evaluate(() => {
        const n = ada.ac_faction_count(), pods = [], rate = [], help = [];
        for (let k = 0; k < n; k++) { rate.push(ada.ac_stock(k, 13)); help.push(ada.ac_stock(k, 14)); pods.push(0); }
        for (let i = 1; i <= ada.ac_unit_count(); i++) if (ada.ac_unit(i, 7) === 1 && ada.ac_unit(i, 2) === 0) pods[ada.ac_unit(i, 1)]++;
        const f9 = acReport("", "start").custom.start_help;
        return { n, pods, rate, help, f9, me: ada.ac_player_slot(), log: document.getElementById("log").textContent, kinds: eventLines.map((e) => e.kind + ":" + e.a + ":" + e.b), notes: turnNotes.map((q) => q.key) };
      });
      const best = Math.max(...s.rate);
      for (let k = 0; k < s.n; k++) {
        need(s.rate[k] > 0, `seed ${seed} side ${k}: no rating`);
        need(s.pods[k] === 1 + s.help[k], `seed ${seed} side ${k}: ${s.pods[k]} pods with help ${s.help[k]}`);
        need(s.help[k] === (s.rate[k] * 20 < best * 11 ? 2 : s.rate[k] * 3 < best * 2 ? 1 : 0), `seed ${seed} side ${k}: help ${s.help[k]} does not follow the rating ${s.rate[k]} of ${best}`);
        if (s.help[k] > 0) helpedTotal++;
      }
      need(s.f9 && JSON.stringify(s.f9.help_by_side) === JSON.stringify(s.help) && JSON.stringify(s.f9.rating_by_side) === JSON.stringify(s.rate) && s.f9.helped === s.help.filter((h) => h > 0).length, `seed ${seed}: F9 start_help ${JSON.stringify(s.f9)}`);
      need(s.help.every((h, k) => h === 0 || s.kinds.includes(`39:${k}:${h}`)), `seed ${seed}: a helped side has no event 39 in the page's event lines: ${s.kinds.join(" ")}`);
      need(s.help.every((h) => h === 0) || /extra settler pod/.test(s.log), `seed ${seed}: the log does not name the help: ${s.log.slice(0, 200)}`);
      need(s.help[s.me] === 0 ? !s.notes.some((q) => /^note_helped/.test(q)) : s.notes.includes("note_helped" + s.help[s.me]), `seed ${seed}: the player's note (help ${s.help[s.me]}): ${s.notes.join(",")}`);
      achieved += ` seed ${seed}: help ${s.help.join("/")} pods ${s.pods.join("/")};`;
    }
    need(helpedTotal >= 3, "helped sides on the four seeds: " + helpedTotal);
    // the four languages (the strings in the page, with a side's name filled in)
    const seen = new Set();
    for (const code of ["en", "de", "es", "fr"]) {
      const t = await page.evaluate((c) => { lang = c; applyLang(); return [t("note_helped1"), t("helped2", { a: "Zed" }), t("auto_ev_helped2", { a: "Zed" })]; }, code);
      need(t[0] === TXT[code][0], code + " note: " + t[0]);
      need(t[1].includes("Zed") && t[1].includes("2") && !t[1].includes("{"), code + " log: " + t[1]);
      need(t[2].includes("Zed") && t[2].includes(TXT[code][1]), code + " auto line: " + t[2]);
      seen.add(t[0]);
    }
    need(seen.size === 4, "the four languages differ");
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} help: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} help: ok (${checks} checks: rating, pods = 1 + help, help follows the rating, F9 start_help, event 39, 4 languages)\n  ${name}${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
