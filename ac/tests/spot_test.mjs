// v0.26.2 browser check (dev only) of the Auto spotlight (our own): a raid or a base changing hands on a tile you
// have seen draws the Auto view there, a ring marks it for 3 turns and the Auto panel names it; F9
// custom.autoplay.spot/spots, 4 languages.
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
    // v0.29.1: the first seed of these with a raid or a take on a seen tile (the games shift with every change of the machine sides)
    let h1 = null, s1 = null;
    for (const sd of [4242, 3, 2, 4, 5, 7]) {
    await page.goto(base + "?mapseed=" + sd + "&menudelay=20&autocap=300");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = SPEEDS.length - 1; refreshButtons(); });
    await page.click("#autoBtn");
    // read everything in the same tick the condition holds (Auto keeps running and moves the view on)
    h1 = await page.waitForFunction(() => { if (!(typeof spotOn === "function" && spotOn() && !document.getElementById("autoSpot").hidden && spotsDrawn >= 1)) return autoRun && autoRun.done ? { none: true } : null; const sp = autoRun.spot; return { sp, turn: ada.ac_turn(), text: document.getElementById("autoSpot").textContent, seen: fogAt(ada_index(sp.x, sp.y)) !== 0, drawn: spotsDrawn, running: !autoRun.done, names: Array.from({ length: ada.ac_faction_count() }, (_, k) => sideName(k)) }; }, null, { timeout: 240000, polling: 20 });
    s1 = await h1.jsonValue();
    if (!s1.none) break;
    }
    need(["auto_ev_raid", "auto_ev_taken"].includes(s1.sp.key) && s1.seen, "spot kind / seen tile: " + JSON.stringify(s1));
    need(/^Spotlight: .+ (raided a base of|took a base from) /.test(s1.text), "panel line: " + s1.text);
    need(s1.sp.slot !== s1.sp.other && s1.text.includes(s1.names[s1.sp.slot]) && s1.text.includes(s1.names[s1.sp.other]), "panel line names both sides: " + s1.text);
    need(s1.drawn >= 1 && s1.turn - s1.sp.turn <= 3, "ring: " + JSON.stringify(s1));
    await page.waitForFunction(() => autoRun && autoRun.done, null, { timeout: 300000 });
    const s2 = await page.evaluate(() => { const r = acReport().custom.autoplay; return { spot: r.spot, spots: r.spots, turn: ada.ac_turn() }; });
    need(s2.spots >= 1 && s2.spot && typeof s2.spot.x === "number", "F9 spot " + JSON.stringify(s2));
    const langs = await page.evaluate(() => ["de", "es", "fr", "en"].map((c) => { lang = c; applyLang(); return t("auto_spot", { a: "x" }); }));
    need(langs.join("|") === "Im Blick: x|En foco: x|Projecteur : x|Spotlight: x", "languages " + langs.join("|"));
    // gone after 3 turns, and nothing in a manual game
    const off = await page.evaluate(() => { autoRun.spot.turn = ada.ac_turn() - 4; paint(); renderAutoPanel(); return { on: spotOn(), drawn: spotsDrawn }; });
    need(!off.on && off.drawn === 0, "ring after 3 turns: " + JSON.stringify(off));
    got = `seed 7919: first spotlight at turn ${s1.turn} (${s1.sp.key}, "${s1.text}"); ${s2.spots} spotlights in ${s2.turn} turns`;
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} spot: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} spot: ok (${checks} checks: spotlight on a seen raid or take, panel line, ring for 3 turns, F9, 4 languages)\n  ${name} ${got}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
