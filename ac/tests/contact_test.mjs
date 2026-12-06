// v0.25.6 browser check (dev only) that the sides find each other (our own rule): every side lands on the largest
// land mass when it has room, so on each of three seeds some pair of sides has met by turn 180 under Auto (v0.28.2; it was 120 before rocky land cost 2 moves), the event
// log says so, and the turn and pairs are reported.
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
const SEEDS = [7919, 1, 4242];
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
  const got = [];
  try {
    for (const sd of SEEDS) {
      await page.goto(base + "?mapseed=" + sd + "&menudelay=20&autocap=3");
      await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
      await page.evaluate(() => { speedIx = 2; refreshButtons(); });
      await page.click("#autoBtn");
      await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 3, null, { timeout: 60000 });
      const r = await page.evaluate(() => {
        const pairs = () => { let n = 0; for (let s = 0; s < ada.ac_faction_count(); s++) for (let s2 = s + 1; s2 < ada.ac_faction_count(); s2++) if ((ada.ac_war(s, 3) >> s2) & 1) n++; return n; };
        while (ada.ac_turn() < 180 && pairs() === 0) { act(4, 0, 0, 0, "test"); act(1, 0, 0, 0, "test"); }
        return { turn: ada.ac_turn(), pairs: pairs(), sides: ada.ac_faction_count(), met: eventLines.some((e) => e.kind === 9) };
      });
      need(r.pairs >= 1 && r.turn < 180, `seed ${sd}: no contact by turn 180 ` + JSON.stringify(r));
      need(r.met, `seed ${sd}: the event log has no meeting`);
      got.push(`seed ${sd} contact turn ${r.turn} (${r.sides} sides)`);
    }
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} contact: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} contact: ok (${checks} checks: contact by turn 180 on three seeds (120 before v0.28.2: rocky ground slows rovers), meeting in the event log)\n  ${name} ${got.join("; ")}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
