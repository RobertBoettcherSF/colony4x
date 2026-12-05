// v0.26.5 browser check (dev only) of buying (our own rule: energy finishes a build, 2 per missing production
// point, never a settler pod): no button for a pod, a button with the price for a scout, the energy paid, the scout
// done at the end of the turn, the side's tally (ac_war field 14), 4 languages, and the AI buys too.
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
    await page.goto(base + "?mapseed=7919&menudelay=20&autocap=3");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { speedIx = 2; refreshButtons(); });
    await page.click("#autoBtn");
    await page.waitForFunction(() => ada.ac_landed && ada.ac_landed() && !autoOn && !autoTimer && ada.ac_turn() === 3, null, { timeout: 60000 });
    const id = await page.evaluate(() => listBases().find((b) => b.faction === ada.ac_player_slot()).id);
    const pod = await page.evaluate((id) => { const bi = baseIndexById(id); act(6, id, 0, 0, "test"); openBaseView(id); renderBaseView(); return { price: ada.ac_base(bi, 19), btn: !!document.getElementById("buyBtn"), r: act(7, id, 0, 0, "test") }; }, id);
    need(pod.price === -1 && !pod.btn && pod.r !== 0, "a pod cannot be bought: " + JSON.stringify(pod));
    await page.click('#baseBuild button[data-kind="1"]');
    const before = await page.evaluate((id) => { const bi = baseIndexById(id), b = baseInfo(bi), btn = document.getElementById("buyBtn"); return { price: b.buy, cost: b.cost, prod: b.prod, energy: ada.ac_stock(ada.ac_player_slot(), 0), text: btn ? btn.textContent : "", dis: btn ? btn.disabled : null, readout: (document.getElementById("buyEnergy") || {}).textContent, kn: kindName(1) }; }, id);
    need(before.readout === `Your energy: ${before.energy}`, "energy readout: " + before.readout);
    need(before.price === 2 * (before.cost - before.prod) && before.price > 0, "price is 2 per missing point: " + JSON.stringify(before));
    need(before.text === `Buy ${before.kn} now: ${before.price} energy` && before.dis === (before.energy < before.price), "button: " + JSON.stringify(before));
    let after = null;
    if (before.energy >= before.price) {
      await page.click("#buyBtn");
      after = await page.evaluate((id) => { const bi = baseIndexById(id), me = ada.ac_player_slot(); return { energy: ada.ac_stock(me, 0), prod: ada.ac_base(bi, 7), cost: ada.ac_base(bi, 12), btn: !!document.getElementById("buyBtn"), paid: document.getElementById("baseBuy").textContent, readout: document.getElementById("buyEnergy").textContent, tally: ada.ac_war(me, 14), again: act(7, id, 0, 0, "test") }; }, id);
      need(after.energy === before.energy - before.price && after.prod === after.cost && !after.btn && /Paid/.test(after.paid) && after.readout === `Your energy: ${after.energy}` && after.tally === 1 && after.again !== 0, "after buying: " + JSON.stringify(after));
      const done = await page.evaluate((id) => { act(1, 0, 0, 0, "player"); return turnNotes.some((n) => n.key === "note_built" && n.base === id && /Scout/.test(t(n.key, n.vars))); }, id);
      need(done, "no 'finished: Scout' note after the bought turn");
    } else need(false, "too little energy at turn 3 to test a buy: " + JSON.stringify(before));
    const langs = await page.evaluate(() => ["de", "es", "fr", "en"].map((c) => { lang = c; applyLang(); return t("base_buy", { a: "X", b: 4 }); }));
    need(langs[0].includes("kaufen") && langs[1].startsWith("Comprar") && langs[2].startsWith("Acheter") && langs[3] === "Buy X now: 4 energy", "languages " + langs.join("|"));
    // Autoplay plays your side with the AI's rule, so it buys for you too (act 4 is what each Auto turn runs)
    const ai = await page.evaluate(() => { const me = ada.ac_player_slot(), mine0 = ada.ac_war(me, 14); while (ada.ac_turn() < 80) { act(4, 0, 0, 0, "test"); act(1, 0, 0, 0, "test"); } let n = 0; for (let s = 0; s < ada.ac_faction_count(); s++) n += ada.ac_war(s, 14); return { all: n, mine: ada.ac_war(me, 14) - mine0 }; });
    need(ai.all >= 5 && ai.mine >= 2, "buying by turn 80 (all sides / yours under Autoplay): " + JSON.stringify(ai));
    got = `seed 7919 turn 3: scout bought for ${before.price} energy (of ${before.energy}); all sides bought ${ai.all} builds by turn 80, Autoplay ${ai.mine} for you`;
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} buy: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} buy: ok (${checks} checks: no pod buying, energy readout, price, button, paid, done next turn, tally, 4 languages, AI and Autoplay buy)\n  ${name} ${got}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
