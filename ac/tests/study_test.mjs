// v0.28.5 browser check (dev only) for the study panel (the Research window): it shows the study now, the points of its cost as a bar, the turns
// left (from the core, which takes the study share of the budget), the study share and the cost scale (level, map size, faction); 'Pick for me'
// takes the AI's pick when nothing is chosen and is off when a study is under way; all of it in 4 languages; F9 custom.research has turns and scale.
// Built-in data only (no zip).
// WebKit (GTK MiniBrowser), Firefox, Chromium, one after the other.
// usage: node tests/research_test.mjs [webkit|firefox|chromium ...]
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
// Written out here, not read from the page: the panel's words in each language
const WORDS = { en: { turns: "Turns left", pick: "Pick for me", share: "Study share" }, de: { turns: "Runden bis zum Ziel", pick: "Für mich wählen", share: "Forschungsanteil" },
  es: { turns: "Turnos restantes", pick: "Elegir por mí", share: "Parte de estudio" }, fr: { turns: "Tours restants", pick: "Choisir pour moi", share: "Part d'étude" } };
let failed = 0;
for (const name of names) {
  let checks = 0;
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.respick"); localStorage.setItem("ac.autoend", "off"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  const res = () => page.evaluate(() => acPlay().research);
  const panel = () => page.evaluate(() => ({
    open: document.getElementById("resDlg").open,
    now: (document.getElementById("studyNow") || {}).textContent || "", turns: (document.getElementById("studyTurns") || {}).textContent || "",
    share: (document.getElementById("studyShare") || {}).textContent || "", cost: (document.getElementById("studyCost") || {}).textContent || "",
    bar: document.getElementById("studyBar") ? { tag: document.getElementById("studyBar").tagName, value: +document.getElementById("studyBar").value, max: +document.getElementById("studyBar").max } : null,
    pick: document.getElementById("resPickMe") ? { text: document.getElementById("resPickMe").textContent, disabled: document.getElementById("resPickMe").disabled } : null,
    buttons: Array.from(document.querySelectorAll("#resList button")).map((b) => +b.dataset.adv),
  }));
  let achieved = "";
  try {
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=30");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 30, null, { timeout: 60000 });
    await page.evaluate(() => { act(10, 50, 0, 0, "test"); });   // coin 50, mood 0, study 50
    let r = await res();
    const p0 = r.player;
    need(p0.study_pct === 50, "the budget order was not taken: " + p0.study_pct);
    need(Number.isInteger(p0.turns) && Number.isInteger(p0.scale) && Number.isInteger(p0.rating) && Number.isInteger(p0.study_pct), "research info lacks turns, scale, rating or study share: " + JSON.stringify(p0));
    need(p0.current >= 0 && p0.turns === Math.max(1, Math.ceil((p0.cost - p0.points) / p0.labs)), "turns left is not (cost - points) / points a turn: " + JSON.stringify([p0.cost, p0.points, p0.labs, p0.turns]));
    // the panel
    await page.click("#researchBtn");
    let w = await panel();
    need(w.open && w.bar && w.bar.tag === "PROGRESS" && w.bar.max === p0.cost && w.bar.value === p0.points, "progress bar: " + JSON.stringify(w.bar) + " cost " + p0.cost + " points " + p0.points);
    need(w.now.includes(r.list[p0.current].name), "the panel does not name the study: " + w.now);
    need(w.turns.includes(WORDS.en.turns) && w.turns.includes(String(p0.turns)), "turns left in the panel: " + w.turns);
    need(w.share.includes(p0.study_pct + "%") && w.share.includes(String(p0.labs)), "study share in the panel: " + w.share + " " + p0.study_pct + " " + p0.labs);
    need(w.cost.includes(String(p0.cost)) && w.cost.includes(p0.scale + "%"), "cost and scale in the panel: " + w.cost + " " + p0.cost + " " + p0.scale);
    need(w.pick && w.pick.text === WORDS.en.pick && w.pick.disabled === true, "pick for me while a study is under way: " + JSON.stringify(w.pick));
    // a bigger study share: more points a turn, fewer turns left; the panel follows
    const before = p0.turns;
    await page.evaluate(() => { act(10, 20, 20, 0, "test"); });
    r = await res();
    w = await panel();
    need(r.player.study_pct === 60 && r.player.labs > p0.labs && r.player.turns <= before, "a bigger study share did not speed up the study: " + JSON.stringify([r.player.study_pct, p0.labs, r.player.labs, before, r.player.turns]));
    need(w.turns.includes(String(r.player.turns)) && w.share.includes("60%") && w.bar.value === r.player.points, "the panel did not follow the budget: " + w.turns + " / " + w.share);
    // the cost grows with the advances known and carries the scale (map, faction study rating, discovery rate)
    // v0.30.0: 30 .. 400 -> 5 .. 100: the level is in the base figure now and the scale holds our lab size (18 %): map size 2 and study
    // ratings 0 and +2 give 15 to 17
    need(r.sides.every((s) => s.scale >= 5 && s.scale <= 100), "cost scale out of range: " + JSON.stringify(r.sides.map((s) => s.scale)));
    // four languages
    for (const code of ["de", "es", "fr", "en"]) {
      await page.evaluate((c) => { lang = c; applyLang(); renderResearch(); }, code);
      const x = await panel();
      need(x.turns.includes(WORDS[code].turns) && x.share.includes(WORDS[code].share) && x.pick && x.pick.text === WORDS[code].pick, code + ": panel words: " + JSON.stringify([x.turns, x.share, x.pick]));
    }
    await page.click("#resClose");
    // learn it, then nothing is chosen: the bar is empty of a study, turns are not promised, and 'Pick for me' is on
    const known0 = r.player.known.length;
    for (let i = 0; i < 120 && (await res()).player.known.length === known0; i++) await page.evaluate(() => act(1, 0, 0, 0, "test"));
    r = await res();
    need(r.player.known.length === known0 + 1 && r.player.current === -1 && r.player.turns === -1, "learned, nothing chosen, no turns promised: " + JSON.stringify(r.player));
    await page.click("#researchBtn");
    w = await panel();
    need(w.pick && w.pick.disabled === false && w.buttons.length >= 1, "pick for me is not on with nothing chosen: " + JSON.stringify(w.pick) + " " + w.buttons);
    need(w.turns.includes(WORDS.en.turns) && !/\d/.test(w.turns), "turns left promised with nothing chosen: " + w.turns);
    await page.click("#resPickMe");
    r = await res();
    w = await panel();
    need(r.player.current >= 0 && r.list[r.player.current].k === r.player.current && r.picks_me === 1, "pick for me chose nothing: " + JSON.stringify([r.player.current, r.picks_me]));
    need(w.pick.disabled === true && w.now.includes(r.list[r.player.current].name) && w.turns.includes(String(r.player.turns)), "the panel did not show the pick: " + JSON.stringify(w));
    // a pick by hand is still possible, and a pick for the same advance as before is not sent twice
    const other = w.buttons.find((k) => k !== r.player.current);
    if (other !== undefined) { await page.click(`#resList button[data-adv="${other}"]`); need((await res()).player.current === other, "a click on an open advance did not take"); }
    await page.click("#resClose");
    // F9
    const f9 = await page.evaluate(() => acReport("", "study").custom.research);
    need(f9 && Number.isInteger(f9.player.turns) && Number.isInteger(f9.player.scale) && f9.player.study_pct === 60 && f9.picks_me === 1 && f9.sides.every((s) => Number.isInteger(s.scale)), "F9 custom.research " + JSON.stringify(f9 && { t: f9.player.turns, s: f9.player.scale, p: f9.player.study_pct, m: f9.picks_me }));
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = `at turn 30 you studied ${r.list[p0.current].name} (${p0.points}/${p0.cost}, ${p0.turns} turns left at ${p0.study_pct} % study, cost scale ${p0.scale} %)`;
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} study: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} study: ok (${checks} checks: turns left from the core, progress bar, study share and cost scale in the panel, follows the budget, pick for me, 4 languages, F9)\n  ${name} ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
