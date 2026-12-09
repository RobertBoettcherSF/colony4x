// v0.28.1 browser check (dev only) of M1's definition of done: a 300-turn Auto game ends on a result screen (the term ends with turn 300), on
// 3 seeds, with a reason (and a winner only for a conquest, v0.29.9), and the finished game saves and loads back to the same state hash. Prints the winner and why per seed.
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
const WHY = { 1: "unified (one colony holds every base left)", 2: "end of term, best score", 3: "no colony left" };
let failed = 0;
for (const name of names) {
  let checks = 0;
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const errs = [], bad = [], lines = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  try {
    for (const sd of [7919, 1, 4242]) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.setItem("ac.autoend", "off"); } catch (e) { /* no storage */ } });
      const p = await ctx.newPage();
      p.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
      await p.goto(`${base}?seed=${sd}&mapseed=${sd}&menudelay=20`);
      await p.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
      await p.evaluate(() => { speedIx = 2; refreshButtons(); });
      await p.click("#autoBtn");
      await p.waitForFunction(() => ada.ac_landed && ada.ac_landed() && ada.ac_over() === 1 && autoRun && autoRun.done, null, { timeout: 600000 });
      const r = await p.evaluate(() => {
        const rows = Array.from(document.querySelectorAll("#endTable tr.side")).map((tr) => tr.textContent);
        return { turn: ada.ac_turn(), year: ada.ac_year(), why: autoRun.stop_reason, open: document.getElementById("endDlg").open, title: document.getElementById("endTitle").textContent, cls: document.getElementById("endTitle").className,
          reason: ada.ac_end(0), winner: ada.ac_end(1), me: ada.ac_player_slot(), scores: Array.from({ length: ada.ac_faction_count() }, (_, s) => ada.ac_score(s, 0)), rows: rows.length, hash: hex(ada.ac_hash()), autoOn, timer: !!autoTimer };
      });
      need(r.open && r.why === "over" && !r.autoOn && !r.timer && r.turn === 300 && r.year === 300 && (r.reason === 1 ? r.winner >= 0 : r.reason === 2 && r.winner === -1) && r.rows === r.scores.length, `seed ${sd}: no result screen: ${JSON.stringify(r)}`);
      // the finished game saves and loads back to the same hash
      const rt = await p.evaluate(async () => { for (let k = 0; k < 400 && (saveBusy || autosaveTimer); k++) await new Promise((r) => setTimeout(r, 25)); /* an autosave of the last turn may still be packing */ const ok = await saveNow("manual"); const h = hex(ada.ac_hash()); const okLoad = await saveLoadSlot("manual"); return { ok, okLoad, last: lastLoad, errs: errors.slice(-2), h, h2: hex(ada.ac_hash()), over: ada.ac_over(), winner: ada.ac_end(1), r: act(1, 0, 0, 0, "player") }; });
      need(rt.ok && rt.okLoad && rt.h === rt.h2 && rt.over === 1 && rt.winner === r.winner && rt.r === 16, `seed ${sd}: save/load of the finished game: ${JSON.stringify(rt)}`);
      lines.push(`seed ${sd}: turn ${r.turn} (year ${r.year}), ${r.cls === "win" ? "YOU WON" : r.cls === "none" ? "no winner" : "you lost"}: winner slot ${r.winner}${r.winner === r.me ? " (you)" : ""}, ${WHY[r.reason]}, scores ${r.scores.join("/")}, hash ${r.hash}, save/load ok`);
      await ctx.close();
    }
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} m1: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} m1: ok (${checks} checks: 300-turn Auto games end on a result screen on 3 seeds, save/load of the end)\n  ${lines.join("\n  ")}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
