// v0.25.7 browser check (dev only) for turn notes: when one of your bases grows, finishes a build or is raided, or
// your side learns an advance, a note appears in the console's notes panel (v0.27.9; the map's top right before); a click centres on the base (or opens
// Research); the Notes switch hides them; none during an Auto run; four languages; F9 custom.notes.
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
const GREW = { en: "grew to size", de: "wächst auf Größe", es: "creció a tamaño", fr: "passe à la taille" };
let failed = 0;
for (const name of names) {
  let checks = 0;
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.notes"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  let achieved = "";
  try {
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=3");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 3, null, { timeout: 60000 });
    need(await page.evaluate(() => document.getElementById("notesBtn").textContent === "Notes: on"), "the Notes switch is not on by default");
    // play on by ending turns until a base has grown, a build is done and an advance is learned
    const run = await page.evaluate(() => {
      const seen = {}; let maxShown = 0, hiddenWhenEmpty = true;
      for (let k = 0; k < 10; k++) if (ada.ac_advance(k, 2) === 1) { act(5, k, 0, 0, "test"); break; }
      while (ada.ac_turn() < 60 && !(seen.note_grew && seen.note_built && seen.note_learned)) {
        act(1, 0, 0, 0, "player");
        if (ada.ac_research(ada.ac_player_slot(), 1) < 0) for (let k = 0; k < 10; k++) if (ada.ac_advance(k, 2) === 1) { act(5, k, 0, 0, "test"); break; }
        const box = document.getElementById("conNotesList");
        maxShown = Math.max(maxShown, box.querySelectorAll("button").length);
        if (!turnNotes.length && box.querySelectorAll("button").length) hiddenWhenEmpty = false;
        for (const n of turnNotes) if (!seen[n.key]) seen[n.key] = { turn: n.turn, text: t(n.key, n.vars), shown: box.textContent.includes(t(n.key, n.vars)) || turnNotes.length > 4 };
      }
      return { turn: ada.ac_turn(), seen, maxShown, hiddenWhenEmpty };
    });
    for (const k of ["note_grew", "note_built", "note_learned"]) need(run.seen[k] && run.seen[k].shown, k + " never shown by turn 60: " + JSON.stringify(run));
    need(run.maxShown >= 1 && run.maxShown <= 24 && run.hiddenWhenEmpty, "notes box size or empty state: " + JSON.stringify(run));
    // a base note centres on its base; a learned note opens Research
    const click = await page.evaluate(() => {
      if (!turnNotes.some((n) => n.base)) turnNotes.push(noteFor(ada.ac_turn(), 8, listBases().find((b) => b.faction === ada.ac_player_slot()).id, 2));
      renderNotes();
      const n = turnNotes.find((q) => q.base), i = turnNotes.indexOf(n);
      centreOn(n.x, n.y); const want = [camX, camY]; camX = 0; camY = 0; clampCam();
      document.querySelectorAll("#conNotesList button")[i].click();
      return { want, got: [camX, camY] };
    });
    need(click.want[0] === click.got[0] && click.want[1] === click.got[1], "a base note did not centre on the base: " + JSON.stringify(click));
    const opened = await page.evaluate(() => { turnNotes.push(noteFor(ada.ac_turn(), 10, ada.ac_player_slot(), 0)); renderNotes(); const b = Array.from(document.querySelectorAll("#conNotesList button")).find((x) => x.dataset.key === "note_learned"); b.click(); const o = document.getElementById("resDlg").open; document.getElementById("resDlg").close(); return o; });
    need(opened, "a learned note did not open Research");
    // a raid on your base makes a note naming the raider; rival bases make none
    const raid = await page.evaluate(() => {
      const me = ada.ac_player_slot(), mine = listBases().find((b) => b.faction === me), theirs = listBases().find((b) => b.faction !== me), other = me === 0 ? 1 : 0;
      const n = noteFor(ada.ac_turn(), 13, other, mine.id), none = theirs ? noteFor(ada.ac_turn(), 8, theirs.id, 3) : null;
      return { text: n && t(n.key, n.vars), side: sideName(other), none };
    });
    need(raid.text && raid.text.includes("was raided by " + raid.side) && raid.none === null, "raid note: " + JSON.stringify(raid));
    // four languages
    for (const code of ["de", "es", "fr", "en"]) {
      const txt = await page.evaluate((x) => { lang = x; applyLang(); turnNotes.push(noteFor(ada.ac_turn(), 8, listBases().find((b) => b.faction === ada.ac_player_slot()).id, 4)); renderNotes(); return document.getElementById("conNotesList").textContent; }, code);
      need(txt.includes(GREW[code]), code + ": no grew note in this language: " + txt);
    }
    // the switch hides them, F9 reports them
    await page.click("#notesBtn");
    const off = await page.evaluate(() => ({ hidden: document.getElementById("conNotes").hidden, btn: document.getElementById("notesBtn").textContent, f9: acReport("", "notes").custom.notes }));
    need(off.hidden && off.btn === "Notes: off" && off.f9.on === false && off.f9.list.length > 0, "Notes off: " + JSON.stringify({ ...off, f9: off.f9 && off.f9.on }));
    await page.click("#notesBtn");
    need(await page.evaluate(() => !document.getElementById("conNotes").hidden), "Notes on again but hidden");
    // none during an Auto run
    const auto = await page.evaluate(() => { autoRun = null; beginAutoRun(); for (let i = 0; i < 8; i++) { act(4, 0, 0, 0, "autoplay"); act(1, 0, 0, 0, "autoplay"); } refresh(); const r = { notes: turnNotes.length, hidden: !Array.from(document.querySelectorAll("#conNotesList button")).some((b) => b.dataset.key.startsWith("note_")) }; endAutoRun("user"); return r; });
    need(auto.notes === 0 && auto.hidden, "notes during an Auto run: " + JSON.stringify(auto));
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = "first notes: " + ["note_grew", "note_built", "note_learned"].map((k) => run.seen[k] ? `${run.seen[k].text} (T${run.seen[k].turn})` : k).join("; ");
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} notes: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} notes: ok (${checks} checks: on by default, grew/built/learned shown in the panel, base note centres, learned opens Research, raid note, 4 languages, switch, F9, none in Auto)\n  ${name} ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
