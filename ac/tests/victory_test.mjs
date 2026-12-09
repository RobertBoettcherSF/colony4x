// v0.28.1 browser check (dev only) for victory and end of term: the game ends on the last turn of the retire year, a win or loss screen shows the
// final standings (the core's scores), Auto stops on it, nothing is accepted afterwards, the words are neutral in 4 languages, and a save carries the end.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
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
const PREVAILED = { en: /prevailed/, de: /durchgesetzt/, es: /impuso/, fr: /emporté/ };
const VIOLENT = /kill|destroy|slaughter|crush|defeat|death|dead|annihil|massacre|eradicat|töten|zerstör|vernicht|besieg|matar|destru|aniquil|derrot|tuer|détrui|anéant|vaincu/i;
const tmp = mkdtempSync(path.join(tmpdir(), "ac4x-victory-"));
let failed = 0;
for (const name of names) {
  let checks = 0;
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const mk = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
    await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.notes"); } catch (e) { /* no storage */ } });
    return ctx;
  };
  const errs = [], bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  let achieved = "";
  try {
    const ctx = await mk();
    const page = await ctx.newPage();
    page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=3");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 3, null, { timeout: 60000 });
    // the game's retire year is the setup's
    const term = await page.evaluate(() => ({ term: ada.ac_term_year(), retire: setupInfo.retire_year, over: ada.ac_over() }));
    need(term.term === term.retire && term.over === 0 && term.term >= 100, "the game's term is not the setup's retire year: " + JSON.stringify(term));
    // a short term (8 years = 8 turns since v0.28.8): End Turn until the term ends
    const run = await page.evaluate(() => {
      ada.ac_term_set(8);
      let n = 0, seenOver = -1;
      while (ada.ac_over() === 0 && n++ < 40) { act(1, 0, 0, 0, "player"); if (ada.ac_over() === 0) seenOver = ada.ac_turn(); }
      const rows = []; for (let s = 0; s < ada.ac_faction_count(); s++) rows.push([s, ada.ac_score(s, 0), ada.ac_score(s, 5)]);
      return { turn: ada.ac_turn(), over: ada.ac_over(), reason: ada.ac_end(0), winner: ada.ac_end(1), endTurn: ada.ac_end(2), term: ada.ac_end(3), me: ada.ac_player_slot(), rows, lastRunning: seenOver };
    });
    need(run.over === 1 && run.turn === 8 && run.endTurn === 8 && run.reason === 2 && run.lastRunning === 8, "the term did not end on turn 8: " + JSON.stringify(run));
    await page.waitForFunction(() => document.getElementById("endDlg") && document.getElementById("endDlg").open, null, { timeout: 10000 });
    const scr = await page.evaluate(() => ({ title: document.getElementById("endTitle").textContent, cls: document.getElementById("endTitle").className, reason: document.getElementById("endReason").textContent,
      rows: Array.from(document.querySelectorAll("#endTable tr.side")).map((tr) => ({ slot: +tr.dataset.slot, score: +tr.querySelector("td.score").textContent, you: tr.classList.contains("you"), text: tr.textContent })), me: ada.ac_player_slot(), name: sideName(ada.ac_end(1)) }));
    // v0.29.9: the retire year ends the term and crowns nobody (no win switch is met); the standings and scores still show
    const iWon = false;
    need(run.winner === -1 && run.rows.every((r) => r[2] === 0), "the term end crowned a side: " + JSON.stringify(run));
    need(/No colony prevailed/.test(scr.title) && /none/.test(scr.cls) && !/prevailed/.test(scr.title.replace("No colony prevailed", "")), "title at the term end: " + JSON.stringify({ title: scr.title, cls: scr.cls }));
    need(/colony year 8/.test(scr.reason) && /no colony won/i.test(scr.reason) && !/decides/i.test(scr.reason), "reason text: " + scr.reason);
    need(scr.rows.length === run.rows.length && scr.rows.every((r) => run.rows.find((x) => x[0] === r.slot)[1] === r.score) && scr.rows.filter((r) => r.you).length === 1, "final standings do not match the core's scores: " + JSON.stringify({ scr: scr.rows.map((r) => [r.slot, r.score]), core: run.rows }));
    need(scr.rows.every((r, i) => i === 0 || scr.rows[i - 1].score >= r.score) && !/★/.test(scr.rows.map((r) => r.text).join("")), "standings not best first, or a side is marked as the winner");
    need(!VIOLENT.test(scr.title + " " + scr.reason), "violent words: " + scr.title + " / " + scr.reason);
    // nothing is accepted any more
    const after = await page.evaluate(() => { const h = ada.ac_hash(), t0 = ada.ac_turn(); const r = act(1, 0, 0, 0, "player"); return { r, turn: ada.ac_turn(), over: ada.ac_over(), same: ada.ac_turn() === t0 }; });
    need(after.r === 16 && after.turn === 8 && after.over === 1, "End Turn after the end: " + JSON.stringify(after));
    // four languages, and the words stay neutral
    for (const code of ["de", "es", "fr", "en"]) {
      const r = await page.evaluate((c) => { lang = c; applyLang(); const out = [];
        for (const [reason, winner] of [[1, ada.ac_player_slot()], [1, 1], [2, -1], [3, -1]]) out.push(endWords(reason, winner));
        return { title: document.getElementById("endTitle").textContent, words: out, head: document.getElementById("endHead").textContent, close: document.getElementById("endClose").textContent }; }, code);
      const all = r.words.map((w) => w.title + " " + w.reason).join(" ");
      need(r.words.slice(0, 2).every((w) => PREVAILED[code].test(w.title)) && r.words.slice(2).every((w) => /none/.test(w.cls)) && r.words[2].title !== r.words[0].title && r.words[2].reason !== r.words[3].reason && /\d/.test(r.words[2].reason) && !/\{[a-f]\}|^end_|undefined/.test(all + r.head + r.close) && !VIOLENT.test(all) && r.head.length > 3, code + ": end words " + JSON.stringify(r));
    }
    // Close keeps the finished game on screen; Save carries the end
    await page.click("#endClose");
    need(await page.evaluate(() => !document.getElementById("endDlg").open && ada.ac_over() === 1), "Close did not close the end screen");
    await page.click("#saveBtn");
    await page.waitForFunction(() => !!localStorage.getItem("ac.save.manual"), null, { timeout: 20000 });
    const saved = await page.evaluate(() => { const w = JSON.parse(localStorage.getItem("ac.save.manual")); return { hash: w.hash, turn: w.turn, text: localStorage.getItem("ac.save.manual") }; });
    const endHash = await page.evaluate(() => hex(ada.ac_hash()));
    need(saved.turn === 8 && saved.hash === endHash, "manual save of the end: " + saved.turn + " " + saved.hash + " vs " + endHash);
    const file = path.join(tmp, name + "-end.json"); writeFileSync(file, saved.text);
    // a fresh browser loads the finished game: the same end, the end screen, nothing accepted
    const ctx2 = await mk(); const p2 = await ctx2.newPage();
    p2.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    await p2.goto(base + "?mapseed=7919&menudelay=20");
    await p2.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await p2.click("#loadBtn");
    await p2.waitForFunction(() => document.getElementById("loadDlg").open);
    await p2.setInputFiles("#loadFile", file);
    await p2.waitForFunction(() => ada.ac_landed() && ada.ac_over() === 1, null, { timeout: 30000 });
    await p2.waitForFunction(() => document.getElementById("endDlg").open, null, { timeout: 10000 });
    const loaded = await p2.evaluate(() => ({ hash: hex(ada.ac_hash()), winner: ada.ac_end(1), reason: ada.ac_end(0), turn: ada.ac_turn(), term: ada.ac_term_year(), r: act(1, 0, 0, 0, "player"),
      title: document.getElementById("endTitle").textContent, scores: Array.from({ length: ada.ac_faction_count() }, (_, s) => ada.ac_score(s, 0)) }));
    need(loaded.hash === endHash && loaded.winner === run.winner && loaded.reason === 2 && loaded.turn === 8 && loaded.term === 8 && loaded.r === 16 && JSON.stringify(loaded.scores) === JSON.stringify(run.rows.map((x) => x[1])),
      "the loaded finished game: " + JSON.stringify(loaded) + " want winner " + run.winner + " hash " + endHash);
    need(/No colony prevailed/.test(loaded.title), "end screen after load: " + loaded.title);
    const f9 = await p2.evaluate(() => acReport("", "end").custom.end);
    need(f9 && f9.over === true && f9.winner === run.winner && f9.reason === 2 && f9.turn === 8 && Array.isArray(f9.scores) && f9.scores.length === run.rows.length, "F9 custom.end: " + JSON.stringify(f9));
    await ctx2.close();
    // Auto stops on the end screen: a new game with a short term
    const ctx3 = await mk(); const p3 = await ctx3.newPage();
    p3.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    await p3.goto(base + "?mapseed=4242&menudelay=20");
    await p3.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await p3.evaluate(() => { speedIx = 2; refreshButtons(); window.__term = true; });
    await p3.click("#autoBtn");
    await p3.waitForFunction(() => ada.ac_landed && ada.ac_landed() && autoRun, null, { timeout: 60000 });
    await p3.evaluate(() => ada.ac_term_set(10));
    await p3.waitForFunction(() => ada.ac_over() === 1 && autoRun && autoRun.done, null, { timeout: 120000 });
    const au = await p3.evaluate(() => ({ turn: ada.ac_turn(), on: autoOn, timer: !!autoTimer, why: autoRun.stop_reason, open: document.getElementById("endDlg").open, sum: document.getElementById("autoSummary").textContent, reason: ada.ac_end(0) }));
    need(au.turn === 10 && !au.on && !au.timer && au.why === "over" && au.open && /term has ended/i.test(au.sum), "Auto did not stop on the end: " + JSON.stringify(au));
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = `term 8: winner slot ${run.winner} (${iWon ? "you" : "rival"}), reason ${run.reason}, scores ${run.rows.map((r) => r[1]).join("/")}; Auto stopped at turn ${au.turn}`;
    await ctx3.close();
    await ctx.close();
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} victory: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} victory: ok (${checks} checks: term from setup, ends on the last turn, win or loss screen with the core's scores, nothing accepted after, 4 languages and neutral words, Close, save carries the end, Auto stops, F9; ${achieved})`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
