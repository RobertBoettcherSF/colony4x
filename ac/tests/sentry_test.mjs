// v0.30.1 browser check (dev only) for the sentry and the units-waiting counter (MOV-11): H (or the Sentry entry) puts the selected unit on
// sentry: the turn no longer waits for it, so the automatic end of turn goes on; the console says how many units wait for an order, and
// "." (or Tab) selects the next one that waits, each once; a sentry wakes, with a note, when a rival comes next to it (the page's zone check
// is stood in for here); F9 custom.goto counts sentries and wake-ups. Built-in data only. usage: node tests/sentry_test.mjs [webkit|firefox|chromium ...]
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
  const f9 = () => page.evaluate(() => acReport("", "sentry").custom.goto);
  const waitFor = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await sleep(100); } return false; };
  const waitingNow = () => page.evaluate(() => waitingUnits().map((u) => u.id));
  try {
    await start(4242, false, true);
    let s = (await st()).units.find((u) => u.kind === 1);
    need(!!s, "no scout");
    const sid = s.id;
    need((await f9()).waiting === 1, "the counter should be 1 at the start " + JSON.stringify(await f9()));
    need((await page.textContent("#conNotesHead")).includes("1 waiting for orders"), "console does not say 1 waiting: " + (await page.textContent("#conNotesHead")));
    // ---------- H: the sentry does not hold the turn; the automatic end goes on ----------
    await page.evaluate((id) => { selUnit = id; }, sid);
    await page.keyboard.press("h");
    let r = await f9();
    need(r.sentries.includes(sid) && r.waiting === 0, "H did not put the scout on sentry " + JSON.stringify(r));
    need((await page.textContent("#conNotesHead")).includes("no unit is waiting"), "console does not say none waits");
    need(await waitFor(async () => (await st()).turn >= 2, 4000), "the turn did not end by itself with the only unit on sentry");
    // ---------- the counter is the real number; a new unit waits and holds the turn ----------
    for (let k = 0; k < 40 && (await waitingNow()).length === 0; k++) { await page.click("#endTurnBtn"); await sleep(120); }   // End Turn by hand until the base finishes a unit
    need((await waitingNow()).length >= 1, "no new unit appeared in 40 turns");
    let w = await waitingNow();
    const real = await page.evaluate(() => { const p = acPlay(); return p.units.filter((u) => u.alive && u.faction === p.player && u.moves > 0 && !unitHold.has(u.id) && !(u.kind === 10 && u.job > 0)).map((u) => u.id); });
    need(JSON.stringify(w) === JSON.stringify(real), "counter differs from the units with a move left: " + JSON.stringify([w, real]));
    need((await page.textContent("#conNotesHead")).includes(w.length + " waiting for orders"), "console count wrong: " + (await page.textContent("#conNotesHead")));
    const t1 = (await st()).turn;
    await sleep(1500);
    need((await st()).turn === t1, "the turn ended with a unit waiting");
    // ---------- Next Unit: wake the scout so two wait, then . visits each once ----------
    await page.evaluate((id) => { selUnit = id; toggleHold(id); }, sid);
    w = await waitingNow();
    need(w.length >= 2 && w.includes(sid), "two units should wait now " + JSON.stringify(w));
    await page.evaluate((id) => { selUnit = id; }, w[0]);
    const seen = [];
    for (let k = 0; k < w.length; k++) { await page.keyboard.press("."); seen.push(await page.evaluate(() => selUnit)); }
    need(new Set(seen).size === w.length && seen.every((q) => w.includes(q)), "Next Unit did not visit each waiting unit once: " + JSON.stringify([w, seen]));
    need(seen[seen.length - 1] === w[0], "Next Unit does not go round: " + JSON.stringify([w, seen]));
    await page.locator("#mapCanvas").focus();
    await page.keyboard.press("Tab");
    need((await page.evaluate(() => selUnit)) === seen[0], "Tab did not do the same as .");
    // ---------- a sentry wakes when a rival comes next to it ----------
    await page.evaluate((id) => { window.__zone = inZone; window.__z = new Set(); inZone = (q) => window.__z.has(q); selUnit = id; if (!unitHold.has(id)) toggleHold(id); }, sid);
    need((await f9()).sentries.includes(sid), "scout not on sentry for the wake test");
    const woke0 = (await f9()).woke;
    await page.evaluate((id) => { window.__z.add(id); }, sid);
    await page.evaluate(() => { sentryTick(); refresh(); });
    r = await f9();
    need(r.woke === woke0 + 1 && !r.sentries.includes(sid), "the sentry did not wake " + JSON.stringify(r));
    need(await page.evaluate(() => turnNotes.some((n) => n.key === "note_woke")), "no wake-up note");
    need((await page.evaluate(() => waitingUnits().some((u) => u.id === window.__z.values().next().value))), "the woken unit does not count as waiting");
    // a rival already there when the sentry is set does not wake it at once, only after it left and came back
    await page.evaluate((id) => { selUnit = id; toggleHold(id); sentryTick(); }, sid);
    need((await f9()).sentries.includes(sid), "a rival already next to it woke the sentry at once");
    await page.evaluate((id) => { window.__z.delete(id); sentryTick(); window.__z.add(id); sentryTick(); }, sid);
    need(!(await f9()).sentries.includes(sid), "the sentry did not wake when the rival came back");
    await page.evaluate(() => { inZone = window.__zone; });
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} sentry: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} sentry: ok (${checks} checks: H puts a unit on sentry and the turn ends by itself, the counter equals the units with a move left, a waiting unit holds the turn, . and Tab visit each waiting unit once, a rival next to a sentry wakes it with a note, F9 record)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
