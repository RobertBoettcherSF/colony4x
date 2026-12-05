// v0.26.7 browser check (dev only) for the base spacing rule: a new base needs one empty tile around it.
// A pod next to a base: the found is refused with a short note at the pod (4 languages), the base count is
// unchanged and the pod stays; two tiles away it founds. Then Auto plays 300 turns on three seeds and no two
// bases (any side, captured ones too) are ever on neighbouring tiles. Built-in data only (nothing private).
// usage: node tests/spacing_test.mjs [webkit|firefox|chromium ...]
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
// Written out here, not read from the page
const CLOSE = { en: "Too close: a base needs one empty tile around it", de: "Zu nah: um eine Basis muss ein Feld frei bleiben",
  es: "Demasiado cerca: una base necesita una casilla libre alrededor", fr: "Trop près : une base a besoin d'une case libre autour" };
let failed = 0, checks = 0;
for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const bad = [], errs = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  async function newGame(seed, hand) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript((h) => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); if (h) localStorage.setItem("ac.foundhand", "1"); else localStorage.removeItem("ac.foundhand"); } catch (e) { /* no storage */ } }, hand);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    await page.goto(base + "?mapseed=" + seed);
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); renderFlow(); });
    await page.click('#menuItems button[data-item="1"]');
    await page.waitForFunction(() => ada.ac_flow_screen() === 10, null, { timeout: 15000 });
    await page.click("#pfOk");
    await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 20000 });
    return [ctx, page];
  }
  try {
    // ---------- a pod next to a base ----------
    let [ctx, page] = await newGame(7919, true);
    const r1 = await page.evaluate(async () => {
      const me = ada.ac_player_slot(), nbases = () => listBases().length;
      foundBase();                                           // the first base, on the start tile
      const b = listBases().find((x) => x.faction === me);
      act(6, b.id, 0);                                       // keep the pod as its build
      let pod = null;
      for (let i = 0; i < 150 && !pod; i++) { act(1); pod = listUnits().find((u) => u.alive && u.kind === 0 && u.faction === me); }
      if (!pod) return { err: "no pod after 150 turns" };
      const D = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      let moved = false;
      for (const [dx, dy] of D) { if (act(2, pod.id, b.x + dx, b.y + dy) === 0) { moved = true; break; } }
      if (!moved) return { err: "the pod cannot step off the base" };
      selUnit = pod.id;
      const before = nbases();
      foundBase();
      const key = moveNote && moveNote.key, text = moveNote && moveNote.text, shown = !document.getElementById("moveNote").hidden;
      const after = nbases(), alive = !!listUnits().find((u) => u.id === pod.id && u.alive);
      const texts = {}; for (const c of ["en", "de", "es", "fr"]) { lang = c; texts[c] = t("mv_close"); } lang = "en";
      return { before, after, alive, key, text, shown, texts, pod: pod.id, bx: b.x, by: b.y };
    });
    need(!r1.err, r1.err);
    need(r1.before === r1.after && r1.alive, "found next to a base: bases " + r1.before + " -> " + r1.after + ", pod alive " + r1.alive);
    need(r1.key === "mv_close" && r1.text === CLOSE.en && r1.shown, "note " + JSON.stringify([r1.key, r1.text, r1.shown]));
    for (const c of ["en", "de", "es", "fr"]) need(r1.texts && r1.texts[c] === CLOSE[c], "note text " + c + ": " + (r1.texts && r1.texts[c]));
    // two tiles away
    const r2 = await page.evaluate(() => {
      const me = ada.ac_player_slot(), b = listBases().find((x) => x.faction === me), pod = listUnits().find((u) => u.alive && u.kind === 0 && u.faction === me);
      act(1);   // moves again
      const p = listUnits().find((u) => u.alive && u.kind === 0 && u.faction === me);
      const D = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [1, -1], [-1, 1], [-1, -1]], w = mapData.w;
      const dist = (x1, y1, x2, y2) => { let dx = Math.abs((((x1 - x2) % w) + w) % w); if (dx > w - dx) dx = w - dx; return Math.floor((dx + Math.abs(y1 - y2)) / 2); };
      let moved = false;
      for (const [dx, dy] of D) { if (dist(p.x + dx, p.y + dy, b.x, b.y) === 2 && act(2, p.id, p.x + dx, p.y + dy) === 0) { moved = true; break; } }
      if (!moved) return { err: "no step to two tiles away" };
      selUnit = p.id;
      const before = listBases().length; foundBase();
      return { before, after: listBases().length, noteKey: moveNote && moveNote.key };
    });
    need(!r2.err, r2.err);
    need(r2.after === r2.before + 1, "two tiles away: bases " + r2.before + " -> " + r2.after);
    await ctx.close();
    // ---------- 300 turns of Auto: no two bases ever neighbours ----------
    for (const seed of [7919, 1, 4242]) {
      [ctx, page] = await newGame(seed, false);
      const r = await page.evaluate(() => {
        const w = mapData.w, dist = (x1, y1, x2, y2) => { let dx = Math.abs((((x1 - x2) % w) + w) % w); if (dx > w - dx) dx = w - dx; return Math.floor((dx + Math.abs(y1 - y2)) / 2); };
        let worst = 99, at = 0, maxBases = 0;
        while (ada.ac_turn() < 300) {
          autoStep();
          const bs = listBases(); maxBases = Math.max(maxBases, bs.length);
          for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const d = dist(bs[i].x, bs[i].y, bs[j].x, bs[j].y); if (d < worst) { worst = d; at = ada.ac_turn(); } }
          if (!autoRun || autoRun.done) break;
        }
        return { turn: ada.ac_turn(), worst, at, bases: maxBases, taken: autoRun ? (autoRun.counts.all_auto_ev_taken || 0) : 0 };
      });
      need(r.turn >= 300 && r.worst >= 2, `seed ${seed}: turn ${r.turn}, closest pair of bases ${r.worst} (turn ${r.at})`);
      console.log(`  ${name} seed ${seed}: 300 turns, closest two bases ${r.worst} apart, up to ${r.bases} bases, ${r.taken} taken`);
      await ctx.close();
    }
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} spacing: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} spacing: ok (${checks} checks: a found next to a base is refused with a note in 4 languages and the pod stays, two tiles away founds, 300 Auto turns on 3 seeds keep every pair of bases 2+ apart)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
