// v0.30.1 browser check (dev only) for the rank and years-left line in the console ("Rank 1 of 4 · 187 years left", equals the standings and
// the core's term), and for the one help page (Help > Basic Ideas: what go-to, sentry, waiting units, F4 and the end-of-turn mean). Four
// languages, F9 custom.rank. Built-in data only. usage: node tests/rank_test.mjs [webkit|firefox|chromium ...]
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
const SC = { LANDING: 10, GAME: 11 };
const DIRS = ["Numpad6", "Numpad4", "Numpad8", "Numpad2", "Numpad9", "Numpad3", "Numpad1", "Numpad7"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0, checks = 0;
for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  async function start(seed, hand, clearSettings) {
    await page.goto(base + "?mapseed=" + seed);
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(([hand, clr]) => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.facnames"); if (clr) localStorage.removeItem("ac.autoend"); if (hand) localStorage.setItem("ac.foundhand", "1"); else localStorage.removeItem("ac.foundhand"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); renderFlow(); }, [hand, clearSettings]);
    await page.click('#menuItems button[data-item="1"]');
    await page.waitForFunction((s) => ada.ac_flow_screen() === s, SC.LANDING, { timeout: 15000 });
    await page.click("#pfOk");
    await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 20000 });
    await page.locator("#mapCanvas").focus();
  }
  const st = () => page.evaluate(() => { const p = acPlay(); return { turn: p.turn, actions: ada.ac_log_count(), units: p.units.filter((u) => u.alive && u.faction === p.player), bases: p.bases.filter((b) => b.faction === p.player).length,
    last: ada.ac_log_count() ? [1, 2, 3, 4, 5].map((f) => ada.ac_log(ada.ac_log_count(), f)) : null }; });
  const line = () => page.evaluate(() => document.getElementById("rankLine") ? document.getElementById("rankLine").textContent : null);
  try {
    await start(4242, false, true);
    const exp = await page.evaluate(() => { const r = standings(), me = r.find((x) => x.you); return { rank: me.rank, of: r.length, left: Math.max(0, ada.ac_term_year() - ada.ac_year()) }; });
    let l = await line();
    need(l !== null && l.includes(String(exp.rank)) && l.includes(String(exp.of)) && l.includes(String(exp.left)), "rank line " + JSON.stringify(l) + " vs " + JSON.stringify(exp));
    need(exp.left >= 100 && exp.of >= 2, "expected term/sides " + JSON.stringify(exp));
    await page.evaluate(() => { for (let i = 0; i < 20; i++) { ada.ac_act(4, 0, 0, 0); ada.ac_act(1, 0, 0, 0); } refresh(); });
    const exp2 = await page.evaluate(() => ({ left: ada.ac_term_year() - ada.ac_year() }));
    l = await line();
    need(exp2.left === exp.left - 20 && l.includes(String(exp2.left)), "years left did not fall by 20: " + l + " " + JSON.stringify(exp2));
    // the last year and after the term: words, no negative number
    const ends = await page.evaluate(() => { const out = []; for (const left of [1, 0]) { ada.ac_term_set(ada.ac_year() + left); refresh(); out.push(document.getElementById("rankLine").textContent); } return out; });
    need(ends.every((s) => s.length > 3 && !/-\d/.test(s)) && ends[0] !== ends[1], "end of term texts " + JSON.stringify(ends));
    await page.evaluate(() => ada.ac_term_set(ada.ac_retire_year()));
    // four languages
    const seen = new Set();
    for (const code of ["en", "de", "es", "fr"]) {
      await page.evaluate((c) => { lang = c; applyLang(); refresh(); }, code);
      const s = await line(); seen.add(s);
      need(s && !/rank_line/.test(s) && /\d/.test(s), "rank line in " + code + " " + s);
      // help page
      await page.evaluate(() => menuRun("help", menuEntry("help.basics")));
      const h = await page.evaluate(() => { const d = document.getElementById("hlpDlg"); return d && d.open ? { title: document.getElementById("hlpTitle").textContent, ps: Array.from(document.querySelectorAll("#hlpBody p")).map((p) => p.textContent) } : null; });
      need(h && h.title.length > 3 && h.ps.length >= 5 && h.ps.every((p) => p.length > 20 && !/^help_/.test(p)), "help page in " + code + " " + JSON.stringify(h));
      need(h && h.ps.join(" ").includes("F4") && h.ps.join(" ").includes("G") && h.ps.join(" ").includes("H"), "help page names the keys in " + code);
      await page.keyboard.press("Escape");
      need(await page.evaluate(() => !document.getElementById("hlpDlg").open), "Esc did not close the help page in " + code);
    }
    need(seen.size === 4, "the rank line is the same in two languages " + [...seen].join(" | "));
    await page.evaluate(() => { lang = "en"; applyLang(); refresh(); });
    // small screen
    await page.setViewportSize({ width: 1024, height: 576 });
    await page.evaluate(() => menuRun("help", menuEntry("help.basics")));
    const fit = await page.evaluate(() => { const r = document.getElementById("hlpDlg").getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth; });
    need(fit, "the help page does not fit 1024x576");
    await page.keyboard.press("Escape");
    const rep = await page.evaluate(() => typeof rankReport === "function" ? rankReport() : null);
    need(rep && rep.rank >= 1 && rep.of >= 2 && rep.years_left >= 0 && typeof rep.text === "string", "F9 custom.rank " + JSON.stringify(rep));
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} rank: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} rank: ok (${checks} checks: rank line equals the standings and the term, falls with the years, end-of-term words, help page in 4 languages with the keys, fits 1024x576, F9 report)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
