// v0.27.8 browser check (dev only): idle settler pods. Over Auto turns on three seeds at levels 2 and 5, no pod is ever 12 turns old, the pods out
// stay few, the rejoin and stand-down events match the war counts, the creature cap sits under its top at turn 51, the F9 report carries the pods
// block, and the pod words (log, notes, Auto panel) exist in 4 languages.
// usage: node tests/pods_test.mjs [webkit|firefox|chromium ...]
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
          const out = { bad: 0, shown: [], maxOut: 0, oldest: 0, cap51: -1, alive51: -1, ev: 0, evStood: 0 };
          const n = ada.ac_faction_count();
          const turns = long ? 300 : 120;
          const drain0 = drainEvents;
          drainEvents = function () { for (let e = 1; e <= ada.ac_event_count(); e++) { if (ada.ac_event(e, 1) === 34) { out.ev++; if (ada.ac_event(e, 3) === 0) out.evStood++; } } return drain0(); };
          const note = (m) => { out.bad++; if (out.shown.length < 3) out.shown.push(m); };
          while (ada.ac_turn() < turns && !ada.ac_over()) {
            autoStep();
            const rep = podsReport();
            const total = rep.out_by_side.reduce((a, b) => a + b, 0);
            out.maxOut = Math.max(out.maxOut, total); out.oldest = Math.max(out.oldest, rep.oldest_age);
            if (rep.idle_by_side.some((x) => x > 0)) note("turn " + ada.ac_turn() + ": idle pods " + JSON.stringify(rep.idle_by_side));
            if (ada.ac_turn() === 51) { out.cap51 = ada.ac_wild(2); out.alive51 = ada.ac_wild(0); }
          }
          drainEvents = drain0;
          out.turn = ada.ac_turn();
          let joined = 0, stood = 0, esc = 0; for (let s = 0; s < n; s++) { joined += ada.ac_war(s, 27); stood += ada.ac_war(s, 28); esc += ada.ac_war(s, 29); }
          Object.assign(out, { joined, stood, esc });
          out.report = JSON.stringify(acReport());
          out.reportHas = /"pods":\{"out_by_side":\[/.test(out.report) && /"stood_down_by_side":\[/.test(out.report) && /"escort_steps_by_side":\[/.test(out.report);
          out.rep = podsReport();
          out.words = {};
          const base = (listBases().find((bb) => bb.faction === ada.ac_player_slot()) || { id: 1 }).id;
          for (const c of ["en", "de", "es", "fr"]) {
            lang = c; applyLang();
            eventLines.push({ turn: ada.ac_turn(), kind: 34, a: base, b: 3, key: "pod_join" }, { turn: ada.ac_turn(), kind: 34, a: base, b: 0, key: "pod_stood" });
            refresh();
            const log = document.getElementById("log").textContent.split("\n");
            out.words[c] = { lstood: log[0], ljoin: log[1], nj: t("note_pod_join", { a: "X", b: 3 }), ns: t("note_pod_stood", { a: "X", b: 0 }), aj: t("auto_ev_pod_join", { a: "X", b: 3 }), as: t("auto_ev_pod_stood", { a: "X", b: 0 }) };
            eventLines.pop(); eventLines.pop();
          }
          lang = "en"; applyLang(); refresh();
          return out;
        }, { level, long });
        const tag = `seed ${seed} level ${level}`;
        need(r.turn >= (long ? (level === 5 ? 240 : 300) : 120), /* v0.28.1: level 5 retires at year 120 */ `${tag}: turn ${r.turn}`);
        need(r.bad === 0, `${tag}: ${r.bad} turns with idle pods ${r.shown.join(" | ")}`);
        need(r.maxOut <= 12, `${tag}: ${r.maxOut} pods out at once`);
        need(r.ev === r.joined + r.stood && r.evStood === r.stood, `${tag}: events ${r.ev}/${r.evStood} against the counts ${r.joined}/${r.stood}`);
        need(r.cap51 >= 0 && r.cap51 <= 6 && r.alive51 <= r.cap51, `${tag}: creature cap ${r.cap51} with ${r.alive51} alive at turn 51`);
        need(r.reportHas && r.rep && r.rep.out_by_side.length === r.rep.joined_by_side.length, `${tag}: F9 pods block missing`);
        for (const c of ["en", "de", "es", "fr"]) {
          const w = r.words[c];
          const all = w ? Object.values(w) : [];
          need(w && all.every((x) => typeof x === "string" && x.length > 0 && !/\{[a-f]\}/.test(x)), `${tag}: ${c} words ${JSON.stringify(w)}`);
          need(w && !/^(pod_|note_pod|auto_ev_pod)/.test(all.join("|")), `${tag}: ${c} keys shown raw ${JSON.stringify(w)}`);
        }
        const en = r.words.en;
        need(en && /settler pod/i.test(en.ljoin) && r.words.de.nj !== en.nj && r.words.es.nj !== en.nj && r.words.fr.nj !== en.nj && r.words.de.as !== en.as, `${tag}: words differ by language`);
        console.log(`  ${name} ${tag}: turn ${r.turn}, most pods out at once ${r.maxOut}, oldest pod ${r.oldest} turns, joined ${r.joined}, stood down ${r.stood}, escort steps ${r.esc}, cap at 51 ${r.cap51} (${r.alive51} alive)`);
        await ctx.close();
      }
    }
    need(errs.length === 0, "page errors " + JSON.stringify(errs));
  } catch (e) { bad.push("exception: " + String(e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} pods: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} pods: ok (${checks} checks: no pod 12 turns old, few pods out, join and stand-down events match the war counts, creature cap under its top at turn 51, F9 pods block, words in 4 languages)`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
