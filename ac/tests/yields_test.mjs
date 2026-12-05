// v0.25.0 browser check (dev only) for yields: a base's food, production and study come from the tiles it works
// (the core's ac_base fields 9-14); a click on your own base opens the base view with them and outlines the worked
// tiles; the Yields switch (or Y) shows every tile's figures, off by default and remembered; F9 has custom.yields.
// Built-in data only (no zip).
// WebKit (GTK MiniBrowser), Firefox, Chromium, one after the other.
// usage: node tests/yields_test.mjs [webkit|firefox|chromium ...]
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
// Written out here, not read from the page: the switch's word in each language
const WORD = { en: "Yields", de: "Erträge", es: "Rendimientos", fr: "Rendements" };
let failed = 0;
for (const name of names) {
  let checks = 0;
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem("t.init")) { sessionStorage.setItem("t.init", "1"); localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.yields"); localStorage.setItem("ac.autoend", "off"); } } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  let achieved = "";
  const intoGame = async (cap) => {
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=" + cap);
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction((c) => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === c, cap, { timeout: 60000 });
  };
  // where a tile is on the screen, as the page draws it
  const tileXY = (x, y) => page.evaluate(([x, y]) => { const r = mapCanvas.getBoundingClientRect(), w = tileW(), h = tileH(), i = ada_index(x, y);
    let sx = (x * w) / 2 - camX; sx = ((sx % worldW()) + worldW()) % worldW(); return [r.left + sx, r.top + (y * h) / 2 - camY - tileLift(i, h)]; }, [x, y]);
  try {
    await intoGame(12);
    const off = await page.evaluate(() => ({ txt: document.getElementById("yieldsBtn").textContent, y: acPlay().yields }));
    need(off.txt.includes("off") && !off.y.on && off.y.drawn === 0, "Yields are not off by default: " + JSON.stringify(off));
    // the core: every base's food a turn worked out here from the tiles it works and the map's own yields
    const core = await page.evaluate(() => { const out = []; for (let i = 1; i <= ada.ac_base_count(); i++) { const q = baseInfo(i);
      const [cx, cy] = [q.x, q.y], ci = ada_index(cx, cy); let n = Math.max(1, ada.ac_map_yield(ci, 0)), m = Math.max(1, ada.ac_map_yield(ci, 1)), e = Math.max(1, ada.ac_map_yield(ci, 2));
      for (const w of q.worked) if (w.tile !== ci) { n += w.yields[0]; m += w.yields[1]; e += w.yields[2]; }
      const kn = ada.ac_research(q.faction, 0);
      out.push({ id: q.id, size: q.size, n: q.worked.length, want: [n - 2 * q.size + ((kn >> 5) & 1) + ((q.facs & 1) ? 2 : 0), m + ((kn >> 7) & 1), e], got: [q.food_rate, q.prod_rate, q.labs_rate], grow: q.grow_at, cost: q.cost }); } return out; });
    need(core.length >= 2 && core.every((b) => b.want.join() === b.got.join() && b.n === 1 + Math.min(b.size, 8) && b.grow === 10 * (b.size + 1) && b.cost >= 10), "base rates from yields: " + JSON.stringify([core.length, core.filter((b) => b.want.join() !== b.got.join() || b.n !== 1 + Math.min(b.size, 8) || b.grow !== 10 * (b.size + 1)).slice(0, 3)]));
    // a click on your own base opens the base view (twice when your unit stands on it)
    const mine = await page.evaluate(() => { const b = listBases().find((q) => q.faction === ada.ac_player_slot()); centreOn(b.x, b.y); paint(); return b; });
    let [px, py] = await tileXY(mine.x, mine.y);
    await page.mouse.click(px, py);
    if (!(await page.evaluate(() => acPlay().base_view))) await page.mouse.click(px, py);
    await page.evaluate(() => paint());   // the outlines are counted when the map is painted (Firefox paints later)
    const bv = await page.evaluate(() => ({ v: acPlay().base_view, panel: !document.getElementById("basePanel").hidden, text: document.getElementById("basePanel").textContent, drawn: acPlay().yields.drawn }));
    need(bv.v && bv.v.id === mine.id && bv.panel, "the base view did not open: " + JSON.stringify(bv.v));
    need(bv.v && bv.text.includes(bv.v.food + "/" + bv.v.grow_at) && bv.text.includes((bv.v.food_rate > 0 ? "+" : "") + bv.v.food_rate) && bv.text.includes(bv.v.prod + "/" + bv.v.cost) && bv.text.includes("+" + bv.v.labs_rate) && bv.text.includes(String(bv.v.worked.length)), "the base view text: " + bv.text);
    need(bv.v && bv.drawn >= bv.v.worked.length, "worked tiles not drawn: " + bv.drawn);
    await page.keyboard.press("Escape");
    need(await page.evaluate(() => document.getElementById("basePanel").hidden && !acPlay().base_view), "Escape did not close the base view");
    // the Yields switch: Y, remembered over a reload, figures on many tiles; off again
    await page.focus("#mapCanvas");
    await page.keyboard.press("y");
    await page.evaluate(() => paint());
    const on = await page.evaluate(() => ({ y: acPlay().yields, ls: localStorage.getItem("ac.yields"), txt: document.getElementById("yieldsBtn").textContent }));
    need(on.y.on && on.ls === "on" && on.y.drawn > 20 && on.txt.includes("on"), "Y did not show yields: " + JSON.stringify(on));
    for (const code of ["de", "es", "fr", "en"]) {
      await page.evaluate((c) => { lang = c; applyLang(); }, code);
      need((await page.evaluate(() => document.getElementById("yieldsBtn").textContent)).includes(WORD[code]), code + ": the switch is not in this language");
    }
    const f9 = await page.evaluate(() => acReport("", "yields").custom.yields);
    need(f9 && f9.on === true && f9.bases.length >= 1 && f9.bases.every((b) => Number.isInteger(b.food) && Number.isInteger(b.store) && b.grow_at === 10 * (b.size + 1) && b.tiles >= 2), "F9 custom.yields " + JSON.stringify(f9 && f9.bases.slice(0, 2)));
    await intoGame(3);
    const again = await page.evaluate(() => { paint(); return acPlay().yields; });
    need(again.on && again.drawn > 20, "the switch was not remembered: " + JSON.stringify(again));
    await page.click("#yieldsBtn");
    await page.evaluate(() => paint());
    need(await page.evaluate(() => !acPlay().yields.on && acPlay().yields.drawn === 0 && localStorage.getItem("ac.yields") === null), "the switch did not turn off");
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = `${core.length} bases at turn 12, food/production/study a turn ${core.slice(0, 4).map((b) => b.got.join("/")).join(", ")}; yields drawn on ${on.y.drawn} tiles`;
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} yields: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} yields: ok (${checks} checks: off by default, base rates from the worked tiles, base view by click with its figures and outlines, Escape, Y switch, 4 languages, F9 custom.yields, remembered, off again)\n  ${name} ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
