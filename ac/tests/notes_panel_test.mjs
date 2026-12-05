// v0.27.9 browser check (dev only) for the console's notes panel: the panel that stayed empty in the console now shows
// the player's notes of the turn (riots, starvation, blight, creature attacks, builds done, growth, contact, base full
// and sprawl warnings), each a button that centres the map on its base; an empty turn says so; four languages; the
// Notes switch; the zip console puts the panel in the empty black panel under END TURN; F9 reports it.
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const pw = await import("playwright-core");
const ac = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(path.join(ac, "obj"), { recursive: true });
const zipPath = path.join(ac, "obj", "synthetic-notes.zip");
execFileSync("python3", ["-c", `
import sys, zipfile, io
sys.path.insert(0, ${JSON.stringify(path.join(ac, "tools"))})
import make_synth_art
top = "Game Data Folder/"
buf = io.BytesIO()
with zipfile.ZipFile(buf, "w") as t:
    make_synth_art.add_to_zip(t, top)
with zipfile.ZipFile(${JSON.stringify(zipPath)}, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr(top + "AlphaX.TXT", open(${JSON.stringify(path.join(ac, "tests/fixtures/sample-rules.txt"))}, "rb").read())
    z.writestr(top + "TERRANX.EXE", b"MZ synthetic stand-in")
    z.writestr(top + "FIRSTONE.TXT", open(${JSON.stringify(path.join(ac, "tests/fixtures/sample-faction.txt"))}, "rb").read())
    with zipfile.ZipFile(buf) as t:
        for n in t.namelist():
            if n not in (top + "bases.pcx", top + "firstone.pcx"):
                z.writestr(n, t.read(n))
    z.writestr(top + "firstone.pcx", make_synth_art.faction_pcx_graded())
`]);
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
// the event kinds a note is made for, with the category each belongs to, and a word of each language's own text
const KINDS = [[22, "bad"], [23, "bad"], [27, "bad"], [33, "bad"], [26, "bad"], [7, "good"], [8, "good"], [21, "warn"], [9, "info"], [29, "good"]];
const HEAD = { en: "News", de: "Neuigkeiten", es: "Novedades", fr: "Nouvelles" };
const NONE = { en: "Nothing to report", de: "Nichts zu melden", es: "Nada que contar", fr: "Rien à signaler" };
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
    // the panel exists in the console, shows a head and says so when the turn had no news
    const first = await page.evaluate(() => {
      const p = document.getElementById("conNotes"); if (!p) return { missing: true };
      const r = p.getBoundingClientRect(), c = document.getElementById("console").getBoundingClientRect(), st = document.getElementById("conStats").getBoundingClientRect(), tw = document.getElementById("conTurnWrap").getBoundingClientRect();
      turnNotes = []; renderNotes();
      return { inCon: document.getElementById("console").contains(p), vis: !p.hidden && r.width > 80 && r.height > 40, inside: r.left >= c.left && r.right <= c.right && r.top >= c.top - 1 && r.bottom <= c.bottom + 1,
        clear: r.left >= st.right - 1 && r.right <= tw.left + 1, head: document.getElementById("conNotesHead").textContent, none: p.querySelector(".conNotesNone") ? p.querySelector(".conNotesNone").textContent : "", btns: p.querySelectorAll("button").length };
    });
    need(!first.missing, "no #conNotes panel in the console");
    if (!first.missing) {
      need(first.inCon && first.vis && first.inside, "panel not shown inside the console: " + JSON.stringify(first));
      need(first.clear, "panel overlaps the status or the End turn box: " + JSON.stringify(first));
      need(first.head.includes(HEAD.en) && first.none === NONE.en && first.btns === 0, "empty turn: " + JSON.stringify(first));
    }
    // a played run fills it with the real notes of a turn; the next turn replaces them
    const run = await page.evaluate(() => {
      const seen = {}; let shownMax = 0, gone = true, last = [];
      while (ada.ac_turn() < 60 && !(seen.note_grew && seen.note_built)) {
        act(1, 0, 0, 0, "player");
        const p = document.getElementById("conNotes"); if (!p) return { missing: true };
        const keys = Array.from(p.querySelectorAll("button")).map((b) => b.dataset.key);
        shownMax = Math.max(shownMax, keys.length);
        for (const k of keys) seen[k] = ada.ac_turn();
        if (keys.length !== turnNotes.length) gone = false;
        last = keys;
      }
      return { turn: ada.ac_turn(), seen, shownMax, gone, last };
    });
    need(!run.missing && run.seen.note_grew && run.seen.note_built, "real grew/built notes never reached the panel by turn 60: " + JSON.stringify(run));
    need(run.shownMax >= 1 && run.gone, "the panel does not list every note of the turn: " + JSON.stringify(run));
    // every kind the brief names makes a note with a category, and a click centres on its base
    const kinds = await page.evaluate((KINDS) => {
      const me = ada.ac_player_slot(), mine = listBases().find((b) => b.faction === me), other = me === 0 ? 1 : 0, out = [];
      const tile = (() => { for (let i = 0; i < mapData.n; i++) return i; return 0; })();
      for (const [kind] of KINDS) {
        const a = kind === 9 ? me : kind === 29 ? me : mine.id, b = kind === 9 ? other : kind === 29 ? tile : kind === 7 || kind === 26 || kind === 21 ? 1 : 3;
        const n = noteFor(ada.ac_turn(), kind, a, b);
        out.push({ kind, key: n && n.key, cat: n && n.cat, centre: !!(n && (n.base || n.tx !== undefined)), text: n && t(n.key, n.vars) });
      }
      const s1 = sprawlNoteFor(ada.ac_turn(), 2), s0 = sprawlNoteFor(ada.ac_turn(), 0);
      out.push({ kind: "sprawl", key: s1 && s1.key, cat: s1 && s1.cat, centre: !!(s1 && s1.base), text: s1 && t(s1.key, s1.vars), none: s0 });
      return out;
    }, KINDS);
    for (const k of kinds) {
      need(k.key && k.cat && k.centre && k.text && !/\{[a-z]\}/.test(k.text), "kind " + k.kind + " makes no usable note: " + JSON.stringify(k));
      if (k.kind === "sprawl") need(k.none === null, "sprawl warning when there is no excess");
      else { const want = KINDS.find((q) => q[0] === k.kind); need(k.cat === want[1], "kind " + k.kind + " category " + k.cat + ", wanted " + want[1]); }
    }
    // all of them in the panel at once: a scrollable list that stays inside the box, each button centres the map
    const click = await page.evaluate((KINDS) => {
      const me = ada.ac_player_slot(), mine = listBases().find((b) => b.faction === me), other = me === 0 ? 1 : 0;
      turnNotes = [];
      for (const [kind] of KINDS) { const n = noteFor(ada.ac_turn(), kind, kind === 9 || kind === 29 ? me : mine.id, kind === 9 ? other : kind === 29 ? 0 : 3); if (n) turnNotes.push(n); }
      renderNotes();
      const p = document.getElementById("conNotes"), list = document.getElementById("conNotesList"), pr = p.getBoundingClientRect(), lr = list.getBoundingClientRect();
      const btns = Array.from(list.querySelectorAll("button")), res = [];
      for (const b of btns) {
        const n = turnNotes.find((q) => q.key === b.dataset.key); if (!n || !n.base) continue;
        camX = 0; camY = 0; clampCam(); b.click();
        const bi = baseIndexById(n.base); centreOn(ada.ac_base(bi, 2), ada.ac_base(bi, 3)); const want = [camX, camY]; camX = 0; camY = 0; clampCam(); b.click();
        res.push([b.dataset.key, want[0] === camX && want[1] === camY]);
      }
      return { count: btns.length, cats: btns.map((b) => b.dataset.cat), inside: lr.bottom <= pr.bottom + 1 && lr.right <= pr.right + 1, scrolls: list.scrollHeight >= list.clientHeight, res };
    }, KINDS);
    need(click.count >= KINDS.length - 1 && click.cats.every((c) => ["bad", "good", "warn", "info"].includes(c)), "panel with every kind: " + JSON.stringify(click));
    need(click.inside, "the list leaves the panel: " + JSON.stringify(click));
    need(click.res.length >= 5 && click.res.every((r) => r[1]), "a button did not centre on its base: " + JSON.stringify(click.res));
    // four languages: head, empty text, and every note in the language
    for (const code of ["de", "es", "fr", "en"]) {
      const r = await page.evaluate(({ code, KINDS }) => {
        lang = code; applyLang();
        const me = ada.ac_player_slot(), mine = listBases().find((b) => b.faction === me), other = me === 0 ? 1 : 0;
        turnNotes = []; renderNotes(); const none = document.getElementById("conNotes").textContent;
        for (const [kind] of KINDS) { const n = noteFor(ada.ac_turn(), kind, kind === 9 || kind === 29 ? me : mine.id, kind === 9 ? other : kind === 29 ? 0 : 3); if (n) turnNotes.push(n); }
        const s = sprawlNoteFor(ada.ac_turn(), 2); if (s) { s.cat = "warn"; turnNotes.push(s); } renderNotes();
        const texts = Array.from(document.querySelectorAll("#conNotesList button")).map((b) => b.textContent);
        return { none, head: document.getElementById("conNotesHead").textContent, texts };
      }, { code, KINDS });
      need(r.head.includes(HEAD[code]) && r.none.includes(NONE[code]), code + ": head or empty text " + JSON.stringify({ head: r.head, none: r.none }));
      need(r.texts.length >= KINDS.length && r.texts.every((x) => x && !/\{[a-z]\}|^note_/.test(x)), code + ": notes " + JSON.stringify(r.texts));
      if (code !== "en") { const en = await page.evaluate(() => { lang = "en"; applyLang(); return t("note_met", { a: "X", b: "Y" }); }); const loc = await page.evaluate((c) => { lang = c; applyLang(); return t("note_met", { a: "X", b: "Y" }); }, code); need(en !== loc, code + ": contact note not translated"); }
    }
    // the switch hides the panel, F9 reports it
    await page.click("#notesBtn");
    const off = await page.evaluate(() => ({ hidden: document.getElementById("conNotes").hidden, f9: acReport("", "notes").custom.notes }));
    need(off.hidden && off.f9.on === false && off.f9.panel && off.f9.panel.visible === false, "Notes off: " + JSON.stringify(off));
    await page.click("#notesBtn");
    const on = await page.evaluate(() => ({ hidden: document.getElementById("conNotes").hidden, f9: acReport("", "notes").custom.notes }));
    need(!on.hidden && on.f9.panel && on.f9.panel.visible === true && on.f9.panel.count === on.f9.list.length, "Notes on again: " + JSON.stringify(on));
    need(errs.length === 0, "page errors " + errs.join("; "));
    // the zip console: the panel sits in the black panel under END TURN, clear of the button, the year box, the status panel and the unit strip
    const page2 = await ctx.newPage();
    page2.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    await page2.goto(base + "?mapseed=7919");
    await page2.waitForFunction(() => typeof ada !== "undefined" && ada && document.querySelectorAll("#menuItems button").length === 7, null, { timeout: 30000 });
    await page2.setInputFiles("#zipInput", zipPath);
    await page2.waitForFunction(() => !importing && zipIndex, null, { timeout: 60000 });
    await page2.click('#menuItems button[data-item="1"]');
    await page2.waitForFunction(() => ada.ac_flow_screen() === 10, null, { timeout: 30000 });
    await page2.click("#pfOk");
    await page2.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden, null, { timeout: 60000 });
    await page2.waitForTimeout(600);
    const art = await page2.evaluate(() => {
      const con = document.getElementById("console"), p = document.getElementById("conNotes"); if (!p) return { missing: true };
      turnNotes = []; renderNotes();
      const r = p.getBoundingClientRect(), box = (id) => document.getElementById(id).getBoundingClientRect();
      const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      return { art: con.classList.contains("ac-art"), vis: !p.hidden && r.width > 60 && r.height > 40, over: ["conStats", "conUnit", "conTile", "conMI", "endTurnBtn", "conRightBottom", "conStack"].filter((id) => hit(r, box(id))), text: p.textContent };
    });
    need(!art.missing && art.art && art.vis, "zip console: panel not shown " + JSON.stringify(art));
    need(!art.missing && art.over.length === 0, "zip console: the panel overlaps " + JSON.stringify(art.over));
    await page2.close();
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = "real notes seen " + Object.keys(run.seen || {}).join(", ") + "; shown at most " + run.shownMax;
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} notes panel: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} notes panel: ok (${checks} checks: panel in the console, empty text, real notes, ten kinds with categories, buttons centre, 4 languages, switch, F9, zip console)\n  ${name} ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
