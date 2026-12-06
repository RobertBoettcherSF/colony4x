// v0.27.7 browser check (dev only): wild life. Over Auto turns on three seeds at levels 2 and 5, the creatures the page reads match the game (each
// stands on a growth tile of its own kind, never on a base, at most the cap), the woken, driven-off, lost and hurt events match the war counts,
// the glow seeds paid add up, some creature woke on every run, the map draws a visible one, the tile label names it, the F9 report carries the
// wild block, the refusal key for a pod exists, and the words exist in 4 languages.
// usage: node tests/wild_test.mjs [webkit|firefox|chromium ...]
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
  async function newGame(seed, level) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.foundhand"); } catch (e) { /* no storage */ } });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    await page.goto(base + "?mapseed=" + seed);
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate((lv) => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); ada.ac_setup_set(6, lv); renderFlow(); }, level);
    await page.click('#menuItems button[data-item="1"]');
    await page.waitForFunction(() => ada.ac_flow_screen() === 10, null, { timeout: 15000 });
    await page.click("#pfOk");
    await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 20000 });
    return [ctx, page];
  }
  try {
    for (const seed of [7919, 1, 4242]) {
      for (const level of [2, 5]) {
        const long = (seed === 1 && level === 2) || (seed === 4242 && level === 5);
        const [ctx, page] = await newGame(seed, level);
        const r = await page.evaluate(({ level, long }) => {
          const out = { bad: 0, shown: [], maxAlive: 0, seen: 0, drawn: 0, label: null, odds: null };
          const n = ada.ac_faction_count();
          const turns = long ? 300 : 120;
          const drain0 = drainEvents;
          let evWild = 0, evLost = 0, evWon = 0, evBase = 0, glow = 0;
          drainEvents = function () { for (let e = 1; e <= ada.ac_event_count(); e++) { const k = ada.ac_event(e, 1); if (k === 30) evWild++; else if (k === 31) { evLost++; glow += ada.ac_event(e, 3); } else if (k === 32) evWon++; else if (k === 33 || (k === 38 && ada.ac_event(e, 3) === 1)) evBase++; /* v0.28.7: a strike a Bulwark takes is event 38 (b = 1), not 33 (stale since v0.28.6) */ } return drain0(); };
          const note = (m) => { out.bad++; if (out.shown.length < 3) out.shown.push(m); };
          while (ada.ac_turn() < turns && !ada.ac_over()) {
            autoStep();
            const list = beastList();
            if (list.length !== ada.ac_wild(0)) note("list " + list.length + " alive " + ada.ac_wild(0));
            if (list.length > ada.ac_wild(2)) note("alive " + list.length + " over the cap " + ada.ac_wild(2));
            out.maxAlive = Math.max(out.maxAlive, list.length);
            for (const b of list) {
              const i = ada_index(b.x, b.y);
              if (i < 0 || ada.ac_growth(i) !== 1) note("beast " + b.id + " off growth at " + b.x + "," + b.y);
              else if (b.sea !== (mapData.level[i] < 0)) note("beast " + b.id + " sea flag " + b.sea + " on level " + mapData.level[i]);
              if (b.level < 0 || b.level > 6) note("level " + b.level);
              if (listBases().some((bb) => bb.x === b.x && bb.y === b.y)) note("beast " + b.id + " on a base");
            }
            if (out.seen === 0 && list.some((b) => fogAt(ada_index(b.x, b.y)) === 2)) {
              out.seen = 1;
              const b = list.find((q) => fogAt(ada_index(q.x, q.y)) === 2);
              centreOn(b.x, b.y); paint(); out.drawn = beastsDrawn;
              mapSel = ada_index(b.x, b.y); showTile(); out.label = document.getElementById("tileInfo").textContent; out.name = beastName(b);
              mapSel = -1;
            }
          }
          drainEvents = drain0;
          out.turn = ada.ac_turn();
          let wd = 0, wl = 0, wh = 0, wg = 0; for (let s = 0; s < n; s++) { wd += ada.ac_war(s, 23); wl += ada.ac_war(s, 24); wh += ada.ac_war(s, 25); wg += ada.ac_war(s, 26); }
          Object.assign(out, { wd, wl, wh, wg, evWild, evLost, evWon, evBase, glow, woken: ada.ac_wild(1), life: ada.ac_wild(3), pct: ada.ac_wild(4) });
          out.report = JSON.stringify(acReport());
          out.reportHas = /"wild":\{"alive":/.test(out.report) && /"driven_off_by_side":\[/.test(out.report) && /"beasts":\[/.test(out.report);
          out.rep = wildReport();
          out.refusal = moveRefusalKey(15, 3, 20);
          out.words = {};
          const base = (listBases().find((bb) => bb.faction === ada.ac_player_slot()) || { id: 1 }).id;
          for (const c of ["en", "de", "es", "fr"]) {
            lang = c; applyLang();
            eventLines.push({ turn: ada.ac_turn(), kind: 30, a: 3, b: 5, key: "wild" }, { turn: ada.ac_turn(), kind: 31, a: 0, b: 40, key: "beast_lost" }, { turn: ada.ac_turn(), kind: 32, a: 0, b: 1, key: "beast_won" }, { turn: ada.ac_turn(), kind: 33, a: base, b: 2, key: "beast_base" });
            refresh();
            const log = document.getElementById("log").textContent.split("\n");
            out.words[c] = { lw: log[0], ll: log[1], lwon: log[2], lb: log[3], nl: t("note_beast_lost", { a: "X", b: 40 }), nw: t("note_beast_won", { a: "X", b: "Y" }), nb: t("note_beast_base", { a: "X", b: 2 }),
              aw: t("auto_ev_wild", { b: 3 }), al: t("auto_ev_beast_lost", { a: "X", b: 40 }), awon: t("auto_ev_beast_won", { a: "X", b: "Y" }), ab: t("auto_ev_beast_base", { a: "X", b: 2 }),
              mv: t(out.refusal), tb: t("tile_beast", { a: "N", b: 2, c: 50 }), mk: t("unit_mk", { a: 2 }), n0: t("beast_n0"), n2: t("beast_n2"), s1: t("beast_s1") };
            eventLines.pop(); eventLines.pop(); eventLines.pop(); eventLines.pop();
          }
          lang = "en"; applyLang(); refresh();
          return out;
        }, { level, long });
        const tag = `seed ${seed} level ${level}`;
        need(r.turn >= (long ? (level === 5 ? 240 : 300) : 120), /* v0.28.1: level 5 retires at year 120 */ `${tag}: turn ${r.turn}`);
        need(r.bad === 0, `${tag}: ${r.bad} turns off the figures ${r.shown.join(" | ")}`);
        need(r.evWild === r.woken && r.evLost === r.wd && r.evWon === r.wl && r.evBase === r.wh, `${tag}: events ${r.evWild}/${r.evLost}/${r.evWon}/${r.evBase} against the counts ${r.woken}/${r.wd}/${r.wl}/${r.wh}`);
        need(r.glow === r.wg, `${tag}: glow seeds ${r.glow} against ${r.wg}`);
        need(r.woken >= 1, `${tag}: no creature woke by turn ${r.turn}`);
        need(r.reportHas && r.rep && r.rep.alive === r.rep.beasts.length && r.rep.woken === r.woken, `${tag}: F9 wild block missing`);
        need(r.refusal === "mv_beast", `${tag}: refusal key ${r.refusal}`);
        need(r.pct >= 17 && r.pct <= 70 && r.life === 1, `${tag}: wake chance ${r.pct} life ${r.life}`);
        if (r.seen) need(r.drawn >= 1 && r.label && r.label.includes(r.name), `${tag}: drawn ${r.drawn} label "${r.label}" name ${r.name}`);
        for (const c of ["en", "de", "es", "fr"]) {
          const w = r.words[c];
          const all = w ? Object.values(w) : [];
          need(w && all.every((x) => typeof x === "string" && x.length > 0 && !/\{[a-f]\}/.test(x)), `${tag}: ${c} words ${JSON.stringify(w)}`);
          need(w && !/^(wild|beast_|note_beast|auto_ev_|mv_beast|tile_beast|unit_mk)/.test(w.nl + "|" + w.nw) && w.mv !== "mv_beast" && w.tb !== "tile_beast" && w.mk !== "unit_mk" && w.n0 !== "beast_n0", `${tag}: ${c} keys shown raw ${JSON.stringify(w)}`);
        }
        const en = r.words.en;
        need(en && /wild creature/i.test(en.lw) && r.words.de.n0 !== en.n0 && r.words.es.n0 !== en.n0 && r.words.fr.n0 !== en.n0 && r.words.de.mv !== en.mv && r.words.fr.mk !== en.mk, `${tag}: words differ by language`);
        console.log(`  ${name} ${tag}: turn ${r.turn}, woken ${r.woken}, most alive at once ${r.maxAlive}, driven off ${r.wd}, units lost ${r.wl}, bases hurt ${r.wh}, glow ${r.wg}, wake chance ${r.pct} %${r.seen ? ", drawn " + r.drawn : ""}`);
        await ctx.close();
      }
    }
    need(errs.length === 0, "page errors " + JSON.stringify(errs));
  } catch (e) { bad.push("exception: " + String(e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} wild: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} wild: ok (${checks} checks: creatures on their own growth and never on a base, within the cap, events match the war counts, glow seeds add up, something woke each run, map drawing and tile label, F9 block, pod refusal key, words in 4 languages)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
