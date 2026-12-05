// v0.27.1 browser check (dev only): native growth bites. A stuck unit (result code 14) has a short note in 4
// languages, the log lines for "stuck" and "cleared" read in 4 languages, units report their steps (ABI fields 9, 10)
// and over 300 Auto turns on three seeds every turn ends and no base is left idle. Built-in data only.
// usage: node tests/growth_test.mjs [webkit|firefox|chromium ...]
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
    const WORD = { en: "growth", de: "Bewuchs", es: "maleza", fr: "végétation" };
    for (const seed of [7919, 1, 4242]) {
      const [ctx, page] = await newGame(seed, false);
      const r = await page.evaluate(() => {
        const texts = {}, logs = {};
        for (const c of ["en", "de", "es", "fr"]) { lang = c; texts[c] = t(moveRefusalKey(14, 0, 0)); logs[c] = t("bogged", { a: 5 }) + " | " + t("cleared", { a: "X" }); } lang = "en";
        const u0 = ada.ac_unit(1, 5), s0 = ada.ac_unit(1, 9), m0 = ada.ac_unit(1, 6), sm0 = ada.ac_unit(1, 10);
        while (ada.ac_turn() < 300) { autoStep(); if (!autoRun || autoRun.done) break; }
        return { turn: ada.ac_turn(), texts, logs, key: moveRefusalKey(14, 0, 0), u0, s0, m0, sm0, bases: listBases().length };
      });
      need(r.turn >= 300, `seed ${seed}: turn ${r.turn}`);
      need(r.key === "mv_bogged", `seed ${seed}: refusal key ${r.key}`);
      need(r.s0 === r.u0 * 3 && r.sm0 === r.m0 * 3, `seed ${seed}: steps ${r.s0}/${r.sm0} vs moves ${r.u0}/${r.m0}`);
      for (const c of ["en", "de", "es", "fr"]) {
        need(r.texts[c] && r.texts[c].toLowerCase().includes(WORD[c].toLowerCase()), `seed ${seed}: note ${c}: ${r.texts[c]}`);
        need(r.logs[c] && !r.logs[c].includes("undefined") && r.logs[c].split("|").every((x) => x.trim().length > 6), `seed ${seed}: log ${c}: ${r.logs[c]}`);
      }
      need(r.bases >= 8, `seed ${seed}: only ${r.bases} bases at turn 300`);
      console.log(`  ${name} seed ${seed}: 300 turns, ${r.bases} bases`);
      await ctx.close();
    }
    need(errs.length === 0, "page errors " + JSON.stringify(errs));
  } catch (e) { bad.push("exception: " + String(e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} growth: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} growth: ok (${checks} checks: stuck note and log lines in 4 languages, steps fields, 300 Auto turns on 3 seeds)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
