// v0.28.0 browser check (dev only) for save and load: an autosave to localStorage after every turn, the Save button (a manual slot), the Load
// dialog (both slots, a file), a download and an upload of the save file, play that goes on exactly as in a game that never saved, a cut,
// changed, older or foreign file refused with the game unchanged, four languages, F9 custom.save.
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
const WORDS = { en: ["Save", "Load"], de: ["Speichern", "Laden"], es: ["Guardar", "Cargar"], fr: ["Enregistrer", "Charger"] };
const tmp = mkdtempSync(path.join(tmpdir(), "ac4x-save-"));
let failed = 0;
for (const name of names) {
  let checks = 0;
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const mk = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
    await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.notes"); } catch (e) { /* no storage */ } });
    return ctx;
  };
  const errs = [];
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  let achieved = "";
  try {
    const ctx = await mk();
    const page = await ctx.newPage();
    page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=3");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    // the Load button works from the menu; Save waits for a landing
    need(await page.evaluate(() => !!document.getElementById("saveBtn") && !!document.getElementById("loadBtn") && document.getElementById("saveBtn").disabled && !document.getElementById("loadBtn").disabled), "Save/Load buttons missing, or Save is enabled before landing");
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 3, null, { timeout: 60000 });
    need(await page.evaluate(() => !document.getElementById("saveBtn").disabled), "Save is disabled in a landed game");
    // an autosave follows the end of a turn
    const t0 = await page.evaluate(() => { act(1, 0, 0, 0, "player"); return ada.ac_turn(); });
    await page.waitForFunction((tn) => { const s = localStorage.getItem("ac.autosave"); return !!s && JSON.parse(s).turn === tn; }, t0, { timeout: 20000 });
    const auto = await page.evaluate(() => { const w = JSON.parse(localStorage.getItem("ac.autosave")); return { format: w.format, v: w.v, hash: w.hash, comp: w.comp, size: localStorage.getItem("ac.autosave").length, now: hex(ada.ac_hash()) }; });
    need(auto.format === "ac4x-save" && auto.v === 1 && auto.hash === auto.now, "autosave content: " + JSON.stringify(auto));
    // v0.28.7: Continue from the autosave of this build: a new page in the same browser opens the Load dialog, takes the autosave slot, lands on the
    // saved turn with the saved hash, and plays on exactly as the game that never reloaded (the save layout may change between builds; this build's saves load)
    await page.waitForFunction(() => !saveBusy && !autosaveTimer, null, { timeout: 20000 });
    const cur = await page.evaluate(() => ({ turn: ada.ac_turn(), hash: hex(ada.ac_hash()), slot: JSON.parse(localStorage.getItem("ac.autosave")) }));
    need(cur.slot.turn === cur.turn && cur.slot.hash === cur.hash, "the autosave is not the current turn: " + JSON.stringify([cur.turn, cur.hash, cur.slot.turn, cur.slot.hash]));
    const p3 = await ctx.newPage();
    p3.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    await p3.goto(base + "?mapseed=7919&menudelay=20");
    await p3.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await p3.click("#loadBtn");
    await p3.waitForFunction(() => document.getElementById("loadDlg").open && !!document.querySelector('#loadList button[data-slot="auto"]'));
    await p3.click('#loadList button[data-slot="auto"]');
    await p3.waitForFunction((c) => ada.ac_landed() && ada.ac_turn() === c.turn && hex(ada.ac_hash()) === c.hash, cur, { timeout: 30000 });
    const cont3 = await p3.evaluate(() => { for (let i = 0; i < 5; i++) act(1, 0, 0, 0, "player"); return hex(ada.ac_hash()); });
    const cont1 = await page.evaluate(() => { for (let i = 0; i < 5; i++) act(1, 0, 0, 0, "player"); return hex(ada.ac_hash()); });
    need(cont3 === cont1, "play after Continue from the autosave differs from the game that never reloaded: " + cont3 + " vs " + cont1);
    await p3.close();
    await page.waitForFunction(() => !saveBusy && !autosaveTimer, null, { timeout: 20000 });
    // play on, a note, then Save (manual slot)
    const A = await page.evaluate(() => {
      for (let i = 0; i < 14; i++) act(1, 0, 0, 0, "player");
      turnNotes.push({ turn: ada.ac_turn(), key: "note_cleansed", vars: {}, cat: "info" }); renderNotes();
      return { turn: ada.ac_turn(), hash: hex(ada.ac_hash()), notes: turnNotes.map((n) => n.key), events: eventLines.length, seed };
    });
    await page.click("#saveBtn");
    await page.waitForFunction((a) => { const s = localStorage.getItem("ac.save.manual"); return !!s && JSON.parse(s).turn === a.turn; }, A, { timeout: 20000 });
    need(await page.evaluate((a) => JSON.parse(localStorage.getItem("ac.save.manual")).hash === a.hash && /\S/.test(document.getElementById("saveMsg").textContent), A), "manual slot hash or no message after Save");
    // the game that never saved goes on 10 turns
    const after = await page.evaluate(() => { for (let i = 0; i < 10; i++) act(1, 0, 0, 0, "player"); return hex(ada.ac_hash()); });
    // Load the manual slot from the dialog
    await page.click("#loadBtn");
    await page.waitForFunction(() => document.getElementById("loadDlg").open && document.querySelectorAll("#loadList button").length >= 2);
    need(await page.evaluate(() => !!document.querySelector('#loadList button[data-slot="manual"]') && !!document.querySelector('#loadList button[data-slot="auto"]')), "the dialog does not list both slots");
    await page.click('#loadList button[data-slot="manual"]');
    await page.waitForFunction((a) => ada.ac_turn() === a.turn && hex(ada.ac_hash()) === a.hash, A, { timeout: 30000 });
    await page.waitForFunction(() => !document.getElementById("loadDlg").open, null, { timeout: 10000 });
    const back = await page.evaluate(() => ({ notes: turnNotes.map((n) => n.key), events: eventLines.length, seed, msg: document.getElementById("saveMsg").textContent, shown: !document.getElementById("game").hidden }));
    need(JSON.stringify(back.notes) === JSON.stringify(A.notes) && back.events === A.events && back.seed === A.seed && back.shown, "state after Load: " + JSON.stringify(back) + " want " + JSON.stringify(A));
    const again = await page.evaluate(() => { for (let i = 0; i < 10; i++) act(1, 0, 0, 0, "player"); return hex(ada.ac_hash()); });
    need(again === after, "play after Load differs from the game that never saved: " + again + " vs " + after);
    // download the save file of the state at A (load A again first, so the file holds A)
    await page.evaluate(async () => { await saveLoadSlot("manual"); });
    await page.waitForFunction((a) => hex(ada.ac_hash()) === a.hash, A, { timeout: 30000 });
    await page.click("#loadBtn");
    await page.waitForFunction(() => document.getElementById("loadDlg").open);
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }), page.click("#saveDownload")]);
    const file = path.join(tmp, name + "-save.json");
    await dl.saveAs(file);
    const w = JSON.parse(readFileSync(file, "utf8"));
    need(w.format === "ac4x-save" && w.turn === A.turn && w.hash === A.hash && /\.json$/.test(dl.suggestedFilename()), "download file: " + JSON.stringify({ f: w.format, t: w.turn, h: w.hash, n: dl.suggestedFilename() }));
    await page.evaluate(() => document.getElementById("loadDlg").close());
    // a second browser context: upload the file from the menu, then play on
    const ctx2 = await mk();
    const p2 = await ctx2.newPage();
    p2.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    await p2.goto(base + "?mapseed=7919&menudelay=20");
    await p2.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await p2.click("#loadBtn");
    await p2.waitForFunction(() => document.getElementById("loadDlg").open);
    need(await p2.evaluate(() => document.querySelectorAll("#loadList button").length === 0), "a fresh browser lists slots");
    await p2.setInputFiles("#loadFile", file);
    await p2.waitForFunction((a) => ada.ac_landed() && ada.ac_turn() === a.turn && hex(ada.ac_hash()) === a.hash, A, { timeout: 30000 });
    need(await p2.evaluate(() => !document.getElementById("game").hidden && document.getElementById("title").hidden && !document.getElementById("loadDlg").open), "after the upload the game is not on screen");
    const up = await p2.evaluate(() => { for (let i = 0; i < 10; i++) act(1, 0, 0, 0, "player"); return hex(ada.ac_hash()); });
    need(up === after, "play after an upload differs from the game that never saved: " + up + " vs " + after);
    // refusals: the game stays as it is, a message says why
    const H2 = await p2.evaluate(() => hex(ada.ac_hash()));
    const mod = async (fn) => p2.evaluate(async ([wr, src]) => { const f = new Function("raw", "w", "b64", src); const raw = await saveUnwrap(wr); const o = f(raw, wr, saveB64); return Object.assign({}, wr, { comp: "none", core: saveB64(o || raw), core_len: (o || raw).length }); }, [w, fn]);
    const cases = [
      ["not json", Buffer.from("hello, this is not a save"), /./],
      ["older wrapper", Buffer.from(JSON.stringify(Object.assign({}, w, { v: 0 }))), /version/i],
      ["cut core", Buffer.from(JSON.stringify(Object.assign({}, w, { core: w.core.slice(0, (w.core.length >> 1) & ~3) }))), /./],
      ["changed core", Buffer.from(JSON.stringify(Object.assign({}, w, { core: w.core.slice(0, 200) + (w.core[200] === "A" ? "B" : "A") + w.core.slice(201) }))), /./],
      ["older core version", Buffer.from(JSON.stringify(await mod("raw[8] = 0;"))), /version/i],
      ["damaged core", Buffer.from(JSON.stringify(await mod("raw[5000] ^= 1;"))), /damaged|changed|checksum/i],
      ["foreign core", Buffer.from(JSON.stringify(await mod("raw[0] = 88;"))), /not a save|not one of|this game/i],
    ];
    for (const [what, buf, re] of cases) {
      await p2.click("#loadBtn");
      await p2.waitForFunction(() => document.getElementById("loadDlg").open);
      await p2.evaluate(() => { document.getElementById("loadMsg").textContent = ""; });
      await p2.setInputFiles("#loadFile", { name: "x.json", mimeType: "application/json", buffer: buf });
      await p2.waitForFunction(() => /\S/.test(document.getElementById("loadMsg").textContent), null, { timeout: 20000 });
      const r = await p2.evaluate(() => ({ h: hex(ada.ac_hash()), turn: ada.ac_turn(), msg: document.getElementById("loadMsg").textContent, open: document.getElementById("loadDlg").open }));
      need(r.h === H2 && r.open && re.test(r.msg), `${what}: hash ${r.h} want ${H2}, dialog ${r.open}, message "${r.msg}"`);
      await p2.evaluate(() => document.getElementById("loadDlg").close());
    }
    // four languages
    for (const code of ["de", "es", "fr", "en"]) {
      const r = await p2.evaluate((c) => { lang = c; applyLang(); return [document.getElementById("saveBtn").textContent, document.getElementById("loadBtn").textContent]; }, code);
      need(r[0] === WORDS[code][0] && r[1] === WORDS[code][1], code + ": button words " + JSON.stringify(r));
    }
    const f9 = await p2.evaluate(() => acReport("", "save").custom.save);
    need(f9 && f9.version === 1 && f9.autosave && f9.autosave.turn > 0 && f9.last_good_load && f9.last_good_load.ok === true && f9.last_load && f9.last_load.ok === false, "F9 custom.save: " + JSON.stringify(f9));
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = `autosave ${auto.size} chars (${auto.comp}), turn ${A.turn} hash ${A.hash}`;
    await ctx2.close();
    await ctx.close();
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} save: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} save: ok (${checks} checks: autosave each turn, Save, Load dialog, download and upload, play goes on as in the game that never saved, 7 refusals leave the game unchanged, 4 languages, F9; ${achieved})`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
