// v0.28.6 browser check (dev only) for the first wave of facilities: Signal Craft lets a base build a Trade Exchange, Foundry Work a Forge, Light
// Frames a Bulwark and Grid Logic a Drill Yard, once each. The base view offers them in the build queue, names them, shows what each gives (energy,
// production, defence, veterans) from the core's numbers, in 4 languages; the built event and the Bulwark note exist; F9 custom.facilities counts them.
// Built-in data only (no zip).
// usage: node tests/wave_test.mjs [webkit|firefox|chromium ...]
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
const NAME = { 11: { en: "Trade Exchange", de: "Handelsbörse", es: "Lonja comercial", fr: "Bourse marchande" }, 12: { en: "Forge", de: "Schmiede", es: "Fragua", fr: "Forge" },
  13: { en: "Bulwark", de: "Bollwerk", es: "Baluarte", fr: "Rempart" }, 14: { en: "Drill Yard", de: "Drillhof", es: "Patio de instrucción", fr: "Cour d'exercice" } };
const LINE = { en: ["Trade Exchange: +", " energy a turn", "Forge: +", " production a turn", "Bulwark: defenders twice as strong", "Drill Yard: armed units built here start as veterans"],
  de: ["Handelsbörse: +", " Energie pro Runde", "Schmiede: +", " Produktion pro Runde", "Bollwerk: Verteidiger doppelt so stark", "Drillhof: hier gebaute bewaffnete Einheiten beginnen als Veteranen"],
  es: ["Lonja comercial: +", " de energía por turno", "Fragua: +", " de producción por turno", "Baluarte: defensores el doble de fuertes", "Patio de instrucción: las unidades armadas construidas aquí empiezan como veteranas"],
  fr: ["Bourse marchande : +", " énergie par tour", "Forge : +", " production par tour", "Rempart : défenseurs deux fois plus forts", "Cour d'exercice : les unités armées construites ici débutent vétérans"] };
const KINDS = [11, 12, 13, 14], ADV = { 11: 1, 12: 7, 13: 4, 14: 6 }, COST = { 11: 40, 12: 60, 13: 40, 14: 50 }, BIT = { 11: 64, 12: 128, 13: 256, 14: 512 };
let failed = 0;
for (const name of names) {
  let checks = 0;
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.respick"); localStorage.removeItem("ac.foundhand"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  const view = () => page.evaluate(() => ({ v: acPlay().base_view, kinds: Array.from(document.querySelectorAll("#baseBuild button")).map((b) => +b.dataset.kind), rows: document.getElementById("baseRows").textContent }));
  let achieved = "";
  try {
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=3&pace=400");   // v0.30.0: four times the standard discovery rate: at the standard one the advances come at turn 86, when the base pays most of its production in unit support (the Forge had 32 of 60 after 200 turns)
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 3, null, { timeout: 60000 });
    const id = await page.evaluate(() => { const b = listBases().find((q) => q.faction === ada.ac_player_slot()); openBaseView(b.id); return b.id; });
    let s = await view();
    need(KINDS.every((k) => !s.kinds.includes(k)), "wave facilities offered before their advances: " + JSON.stringify(s.kinds));
    for (const k of KINDS) need(await page.evaluate(([b, kk]) => act(6, b, kk, 0, "test"), [id, k]) !== 0, "facility " + k + " taken before its advance");
    // study the four advances (and what they need), with most of the budget on study; the player's base builds what it is told
    const turns = await page.evaluate(() => {
      let n = 0; act(10, 40, 0, 0, "test");
      for (const a of [0, 1, 3, 4, 6, 7]) { if ((ada.ac_research(ada.ac_player_slot(), 0) >> a) & 1) continue; act(5, a, 0, 0, "test"); while (!((ada.ac_research(ada.ac_player_slot(), 0) >> a) & 1) && n < 900) { act(1, 0, 0, 0, "test"); n++; } }
      return n;
    });
    need(turns < 900, "the four advances were not learned in 900 turns");
    await page.evaluate((b) => { refresh(); openBaseView(b); }, id);
    s = await view();
    const facs0 = s.v.facs;
    need(KINDS.every((k) => s.kinds.includes(k) === !(facs0 & BIT[k])), "queue offers the wrong wave facilities: " + JSON.stringify([s.kinds, facs0]));
    const built = [];
    for (const k of KINDS) {
      s = await view();
      if (s.v.facs & BIT[k]) { built.push(k); continue; }
      await page.click(`#baseBuild button[data-kind="${k}"]`);
      s = await view();
      need(s.v.build === k && s.v.cost === COST[k] && s.v.chosen, `the choice of ${k}: ` + JSON.stringify([s.v.build, s.v.cost, s.v.chosen]));
      await page.evaluate(([b, kk]) => { let n = 0; while (!(baseInfo(baseIndexById(b)).facs & ({ 11: 64, 12: 128, 13: 256, 14: 512 })[kk]) && n < 200) { act(1, 0, 0, 0, "test"); n++; } }, [id, k]);
      s = await view();
      need((s.v.facs & BIT[k]) && !s.kinds.includes(k) && !s.v.chosen, `${k} not built once: ` + JSON.stringify([s.v.facs, s.kinds, s.v.chosen]));
      need(await page.evaluate(([b, kk]) => act(6, b, kk, 0, "test"), [id, k]) !== 0, `a second ${k} was taken`);
      need(await page.evaluate((kk) => eventLines.some((e) => e.kind === 7 && e.b === kk), k), `no built event for ${k}`);
    }
    s = await view();
    need(KINDS.every((k) => (s.v.facs & BIT[k]) !== 0), "not all four built: " + s.v.facs);
    need(s.v.trade > 0 && s.v.forge > 0, "the core's Exchange or Forge numbers are 0: " + JSON.stringify([s.v.trade, s.v.forge]));
    for (const code of ["de", "es", "fr", "en"]) {
      await page.evaluate((c) => { lang = c; applyLang(); }, code);
      const r = (await view()).rows, L = LINE[code];
      need(KINDS.every((k) => r.includes(NAME[k][code])), `${code}: a facility name is missing: ${r}`);
      need(r.includes(L[0] + s.v.trade + L[1]) && r.includes(L[2] + s.v.forge + L[3]), `${code}: the Exchange or Forge line does not carry the core's numbers (${s.v.trade}, ${s.v.forge}): ${r}`);
      need(r.includes(L[4]) && r.includes(L[5]), `${code}: the Bulwark or Drill Yard line is missing`);
    }
    const words = await page.evaluate(() => { const out = {}; for (const c of ["en", "de", "es", "fr"]) { lang = c; applyLang(); out[c] = [t("note_walled", { a: "X" }), t("auto_ev_walled", { a: "X" }), t("auto_ev_built11", { a: "X" }), t("auto_ev_built14", { a: "X" }), t("adv_gives1"), t("adv_gives6")]; } lang = "en"; applyLang(); return out; });
    for (const c of ["en", "de", "es", "fr"]) need(words[c].every((w) => typeof w === "string" && w.length > 0 && !/^(note_|auto_ev_|adv_gives)/.test(w) && !/\{[a-f]\}/.test(w)), `${c}: words ${JSON.stringify(words[c])}`);
    need(["de", "es", "fr"].every((c) => words[c][0] !== words.en[0] && words[c][4] !== words.en[4]), "wave words do not differ by language");
    const f9 = await page.evaluate(() => { const mine = ada.ac_player_slot(); const bs = listBases().filter((q) => q.faction === mine).map((q) => baseInfo(baseIndexById(q.id))); const c = acReport("", "wave").custom.facilities;
      return { c, mine, ex: bs.filter((q) => q.facs & 64).length, fg: bs.filter((q) => q.facs & 128).length, bw: bs.filter((q) => q.facs & 256).length, dr: bs.filter((q) => q.facs & 512).length, tg: bs.reduce((a, q) => a + q.trade, 0), fgain: bs.reduce((a, q) => a + q.forge, 0) }; });
    need(f9.c && f9.c.exchanges[f9.mine] === f9.ex && f9.c.forges[f9.mine] === f9.fg && f9.c.bulwarks[f9.mine] === f9.bw && f9.c.drills[f9.mine] === f9.dr && f9.ex >= 1 && f9.fg >= 1 && f9.bw >= 1 && f9.dr >= 1, "F9 custom.facilities counts " + JSON.stringify(f9));
    need(f9.c && f9.c.trade_gain === f9.tg && f9.c.forge_gain === f9.fgain && f9.tg > 0, "F9 gains " + JSON.stringify(f9));
    need(errs.length === 0, "page errors " + errs.join("; "));
    achieved = `four advances after ${turns} turns, built by hand: ${KINDS.filter((k) => !built.includes(k)).join("/") || "none"}; the base gets +${s.v.trade} energy and +${s.v.forge} production`;
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} wave: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} wave: ok (${checks} checks: not before the advance, offered after, chosen with the cost, built once, event, numbers from the core in 4 languages, words, F9)\n  ${name} ${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
