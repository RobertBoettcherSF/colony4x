// v0.26.1 browser check (dev only) that bases change hands (our own rule): a rover takes an undefended rival base
// of size 1-2 that was raided in the last 10 turns. On one of three seeds a base is taken by turn 300; the event log, the Auto
// log text, turn notes (you took / was taken), the Comms line, F9 conflict.taken and 4 languages are checked.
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
  let got = "";
  try {
    // v0.26.5: buying changed the games; the first seed (of three) with a take by turn 300 is used
    let r = null, sd = 0;
    for (sd of [1, 7919, 4242, 3, 2, 4, 5]) {   // v0.29.1: four more seeds, the games shifted again (seeds 1 and 4242 now run without a raid)
    await page.goto(base + "?mapseed=" + sd + "&menudelay=20&autocap=3");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 3, null, { timeout: 60000 });
    r = await page.evaluate(() => {
      const taken = () => { let n = 0; for (let s = 0; s < ada.ac_faction_count(); s++) n += ada.ac_war(s, 13); return n; };
      let ev = null;
      while (ada.ac_turn() < 300 && taken() === 0) { act(4, 0, 0, 0, "test"); act(1, 0, 0, 0, "test"); }
      ev = eventLines.filter((e) => e.kind === 15).pop() || null;
      refresh(); const text = document.getElementById("log").textContent;
      return { turn: ada.ac_turn(), taken: taken(), ev, logHas: /took base/.test(text), owner: ev ? ada.ac_base(ev.b, 1) : -1 };
    });
    if (r.taken >= 1) break;
    }
    need(r.taken >= 1 && r.turn < 300, "no base taken by turn 300 on seeds 1, 7919, 4242, 3, 2, 4, 5: " + JSON.stringify(r));
    need(r.logHas, "the event log has no 'took base' line");
    need(r.ev && r.ev.a !== r.owner && r.owner >= 0, "event 15 (a = old side, base now of another side): " + JSON.stringify(r.ev));
    // texts: Auto log line, the event log line, notes both ways, 4 languages
    const tx = await page.evaluate((ev) => {
      const me = ada.ac_player_slot(), mine = listBases().find((b) => b.faction === me);
      const line = autoEventText({ turn: 9, key: "auto_ev_taken", slot: ada.ac_base(ev.b, 1), other: ev.a, b: ev.b });
      const took = noteFor(9, 15, (me + 1) % ada.ac_faction_count(), mine.id);
      const other = listBases().find((b) => b.faction !== me);
      const lost = noteFor(9, 15, me, other.id);
      const none = noteFor(9, 15, (me + 1) % ada.ac_faction_count(), other.id);
      const out = { line, took: took && t(took.key, took.vars), tookBase: took && took.base === mine.id, lost: lost && t(lost.key, lost.vars), none };
      out.langs = ["de", "es", "fr", "en"].map((c) => { lang = c; applyLang(); return t("auto_ev_taken", { a: "A", b: "B" }); });
      return out;
    }, r.ev);
    need(/took a base from/.test(tx.line), "Auto log text: " + tx.line);
    need(/^You took .+ from /.test(tx.took || "") && tx.tookBase, "note when you take a base: " + JSON.stringify(tx));
    need(/ was taken by /.test(tx.lost || ""), "note when yours is taken: " + tx.lost);
    need(tx.none === null, "a take between two other sides makes no note");
    need(tx.langs[0].includes("nimmt") && tx.langs[1].includes("tomó") && tx.langs[2].includes("prend") && tx.langs[3].includes("took"), "languages " + JSON.stringify(tx.langs));
    const f9 = await page.evaluate(() => { const c = acReport().custom.conflict; return { me: c.taken, all: c.all.map((x) => x.taken) }; });
    need(typeof f9.me === "number" && f9.all.reduce((a, b) => a + b, 0) === r.taken, "F9 conflict.taken " + JSON.stringify(f9));
    const cm = await page.evaluate(() => { document.getElementById("commsBtn").click(); const s = document.getElementById("commsList").textContent; document.getElementById("commsClose").click(); return s; });
    need(f9.me === 0 ? !/you took/i.test(cm) : /Rival bases you took: [1-9]/.test(cm), "Comms line: " + cm);
    got = `seed ${sd}: first base taken by turn ${r.turn} (side ${r.ev.a} lost base ${r.ev.b} to side ${r.owner}); takes ${JSON.stringify(f9.all)}`;
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} taken: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} taken: ok (${checks} checks: a base taken by turn 300, event, Auto log, notes both ways, 4 languages, F9, Comms)\n  ${name} ${got}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
