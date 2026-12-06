// v0.28.9 browser check (dev only) for base names: every side names its bases from its own list (our own words in the built-in data, the
// #BASES and #WATERBASES parts of a faction file in zip mode), the number of a base past the end of the list is appended, and the name is
// the same on the map label, in the base view, in the event lines (noteBaseName) and in F9 (custom.base_names). Built-in data only.
// usage: node tests/base_names_test.mjs [webkit|firefox|chromium ...]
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


const SAMPLE = "#TESTERS\r\nOrder of the Test Bench, The Prober, Testers, X, 2, Quill, F, 1, 0, 1, 0, 1,\r\n  TECH, Ecology\r\n\r\n#BASES\r\n; a comment\r\nFirst Bench\r\nSecond Bench\r\n#END\r\n\r\n#WATERBASES\r\nTide Bench\r\n#END\r\n\r\n#BLURB\r\nA line.\r\n";
let failed = 0, checks = 0;
for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.foundhand"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  let achieved = "";
  try {
    await page.goto(base + "?mapseed=7919");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    // the pure part: a list of names, the number of the base, the number appended past the end of the list
    const pure = await page.evaluate((txt) => {
      const own = OWN_BASE_NAMES, f = readFactionFile(new TextEncoder().encode(txt), "sample.txt");
      return { lists: own.length, sizes: own.map((l) => l.length), unique: own.every((l) => new Set(l).size === l.length), a: [1, 2, 3, 4, 5].map((i) => baseLabelFrom(["Aa", "Bb"], i)), b: baseLabelFrom(own[0], 1), c: baseLabelFrom(own[0], own[0].length + 1),
        first: own[0][0], file: f.bases, empty: baseLabelFrom([], 7) };
    }, SAMPLE);
    need(pure.lists === 14 && pure.sizes.every((n) => n >= 16) && pure.unique, "own lists: " + JSON.stringify([pure.lists, pure.sizes, pure.unique]));
    need(JSON.stringify(pure.a) === JSON.stringify(["Aa", "Bb", "Aa 2", "Bb 2", "Aa 3"]), "the number appended: " + pure.a.join("|"));
    need(pure.b === pure.first && pure.c === pure.first + " 2", "own list ends: " + pure.b + " / " + pure.c);
    need(JSON.stringify(pure.file) === JSON.stringify(["First Bench", "Second Bench", "Tide Bench"]), "names read from a faction file: " + JSON.stringify(pure.file));
    need(pure.empty === "7", "no list: " + pure.empty);
    // a game: Auto plays every side for 120 turns; every base has a name from its side's list
    await page.evaluate(() => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.facnames"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); renderFlow(); });
    await page.click('#menuItems button[data-item="1"]');
    await page.waitForFunction((s) => ada.ac_flow_screen() === s, 10, { timeout: 15000 });
    await page.click("#pfOk");
    await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 20000 });
    await page.evaluate(() => { for (let n = 0; n < 120 && ada.ac_over() === 0; n++) { ada.ac_act(4, 0, 0, 0); ada.ac_act(1, 0, 0, 0); } });
    const s = await page.evaluate(() => {
      const bases = listBases().map((b, k) => ({ id: b.id, side: b.faction, kind: factionKind(b.faction), idx: b.name, label: b.label, note: noteBaseName(k + 1) }));
      const me = ada.ac_player_slot(), mine = bases.find((b) => b.side === me);
      openBaseView(mine.id);
      const head = document.getElementById("baseHead").textContent;
      const own = OWN_BASE_NAMES.map((l) => l.slice());
      const f9 = acReport("", "names").custom.base_names;
      return { bases, head, own, f9, mine, files: typeof baseNamesOf === "function" };
    });
    need(s.bases.length >= 20, "bases in the game: " + s.bases.length);
    const expect = (b) => { const l = s.own[b.kind], n = l.length; return b.idx <= n ? l[b.idx - 1] : l[(b.idx - 1) % n] + " " + (Math.floor((b.idx - 1) / n) + 1); };
    need(s.bases.every((b) => b.label === expect(b) && b.note === b.label), "a base is not named from its side's list: " + JSON.stringify(s.bases.filter((b) => b.label !== expect(b) || b.note !== b.label).slice(0, 3)));
    need(s.bases.every((b) => !/^(Red|Blue|The) /.test(b.label) && !/^\d+$/.test(b.label)), "an old style name is left");
    const bySide = {};
    for (const b of s.bases) (bySide[b.side] = bySide[b.side] || []).push(b.label);
    need(Object.values(bySide).every((l) => new Set(l).size === l.length), "a side has two bases of one name");
    const firsts = Object.keys(bySide).map((k) => s.bases.find((b) => b.side === +k && b.idx === 1)).filter(Boolean);
    need(new Set(firsts.map((b) => b.label)).size === firsts.length && firsts.length >= 3, "sides do not name their first base from their own lists: " + firsts.map((b) => b.label).join(", "));
    need(s.head.startsWith(s.mine.label + " "), "base view heading: " + s.head + " (" + s.mine.label + ")");
    need(s.f9 && s.f9.source === "own" && s.f9.bases.length === s.bases.length && s.f9.bases.every((q, i) => q.id === s.bases[i].id && q.side === s.bases[i].side && q.name === s.bases[i].label), "F9 custom.base_names: " + JSON.stringify(s.f9 && s.f9.bases.slice(0, 2)));
    const longest = Math.max(...Object.values(bySide).map((l) => l.length));
    achieved = ` ${s.bases.length} bases, ${Object.keys(bySide).length} sides, most bases of one side ${longest}; mine ${s.mine.label}`;
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} base names: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} base names: ok (${checks} checks: own lists, number appended, file lists, map/event/base view names agree, F9)\n  ${name}${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
