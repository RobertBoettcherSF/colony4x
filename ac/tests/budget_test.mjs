// v0.28.3 browser check (dev only): the energy budget and mood. The Budget button opens a window with the side's coin, mood and study shares
// (steps of 10 under the cap, a plus or minus per share, a refused step says why), the core holds what the window shows, the console strip and the
// base view carry the numbers, Auto plays 120 turns at the hardest level on three seeds with the shares always in steps of 10 under the cap and
// riots under a quarter of the base-turns, the F9 report has the budget block, and every word exists in 4 languages.
// usage: node tests/budget_test.mjs [webkit|firefox|chromium ...]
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
let failed = 0, checks = 0;

for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const bad = [], errs = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  async function newGame(seed, level) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.foundhand"); } catch (e) {} });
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
  const shares = (page) => page.evaluate(() => { const me = ada.ac_player_slot(); return [ada.ac_stock(me, 5), ada.ac_stock(me, 6), ada.ac_stock(me, 7), ada.ac_stock(me, 8)]; });
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  try {
    // ---------- the window and its buttons ----------
    {
      const [ctx, page] = await newGame(7919, 5);
      need(await page.locator("#budgetBtn").isVisible(), "the Budget button is not shown");
      need(same(await shares(page), [50, 0, 50, 60]), "start shares " + (await shares(page)));
      await page.click("#budgetBtn");
      need(await page.evaluate(() => document.getElementById("budgetDlg").open), "the budget window did not open");
      const txt = () => page.evaluate(() => ["budCoinV", "budMoodV", "budStudyV"].map((i) => document.getElementById(i).textContent.replace(/\D+/g, "")).join("/"));
      need((await txt()) === "50/0/50", "window shows " + (await txt()));
      await page.click("#budMoodUp"); await page.click("#budMoodUp");
      need(same(await shares(page), [50, 20, 30, 60]) && (await txt()) === "50/20/30", "two mood steps " + (await shares(page)) + " window " + (await txt()));
      for (let i = 0; i < 4; i++) await page.click("#budMoodUp");   // study runs out after three, the fourth takes from coin
      need(same(await shares(page), [40, 60, 0, 60]), "mood to the cap " + (await shares(page)));
      const before = await shares(page);
      await page.click("#budMoodUp");
      const note = await page.evaluate(() => ({ t: document.getElementById("budNote").textContent, k: document.getElementById("budNote").dataset.key }));
      need(same(await shares(page), before) && note.k === "bud_cap" && note.t.length > 5 && /60/.test(note.t), "a step past the cap: " + JSON.stringify(note));
      await page.click("#budStudyUp");
      need(same(await shares(page), [30, 60, 10, 60]), "study step " + (await shares(page)));
      await page.click("#budMoodDn");
      need(same(await shares(page), [30, 50, 20, 60]), "mood down " + (await shares(page)));
      const sh = await shares(page);
      need(sh[0] + sh[1] + sh[2] === 100 && sh.slice(0, 3).every((v) => v % 10 === 0 && v <= sh[3]), "shares out of rules " + sh);
      // the strip and the info line show the numbers
      const info = await page.evaluate(() => document.getElementById("budInfo").textContent);
      need(/\d/.test(info) && info.length > 10, "info line " + info);
      await page.keyboard.press("Escape");
      need(await page.evaluate(() => !document.getElementById("budgetDlg").open), "Escape did not close the budget window");
      const me = await page.evaluate(() => ada.ac_stock(ada.ac_player_slot(), 1) + "/" + ada.ac_stock(ada.ac_player_slot(), 2));
      const strip = await page.evaluate(() => document.getElementById("conPsych").textContent + "|" + document.getElementById("conEcon").title);
      need(strip.length > 0, "strip " + strip + " " + me);
      await ctx.close();
    }
    // ---------- Auto plays at the hardest level: rules hold, riots stay under a quarter, F9, base view, words ----------
    for (const seed of [7919, 1, 4242]) {
      const [ctx, page] = await newGame(seed, 5);
      const r = await page.evaluate(() => {
        const out = { bad: 0, shown: [], bt: 0, riots: 0, moodTurns: 0, maxMood: 0 };
        const me = ada.ac_player_slot();
        const turns = 120;
        while (ada.ac_turn() < turns && !ada.ac_over()) {
          autoStep();
          const c = ada.ac_stock(me, 5), m = ada.ac_stock(me, 6), s = ada.ac_stock(me, 7), cap = ada.ac_stock(me, 8);
          if (c + m + s !== 100 || c % 10 || m % 10 || s % 10 || c > cap || m > cap || s > cap) { out.bad++; if (out.shown.length < 3) out.shown.push(c + "/" + m + "/" + s + " cap " + cap); }
          if (m > 0) out.moodTurns++;
          out.maxMood = Math.max(out.maxMood, m);
          for (let b = 1; b <= ada.ac_base_count(); b++) if (ada.ac_base(b, 1) === me) { out.bt++; out.riots += ada.ac_base(b, 23); }
        }
        out.turn = ada.ac_turn();
        autoRun = null;
        const rep = acReport();
        out.f9 = rep.custom && rep.custom.budget ? JSON.stringify(rep.custom.budget) : "";
        const mine = listBases().filter((b) => b.faction === me);
        out.mine = mine.length;
        openBaseView(mine[0].id);
        out.rows = document.getElementById("baseRows").textContent;
        closeBaseView();
        out.words = {};
        for (const c of ["en", "de", "es", "fr"]) {
          lang = c; applyLang();
          out.words[c] = { title: t("budget_title"), btn: t("budget_btn"), coin: t("bud_coin"), mood: t("bud_mood"), study: t("bud_study"), cap: t("bud_cap", { a: 60 }),
            info: t("bud_info", { a: 1, b: 2, c: 3, d: 4 }), base: t("base_mood", { a: 1, b: 2, c: 3 }), close: t("bud_close") };
        }
        lang = "en"; applyLang(); refresh();
        return out;
      });
      const tag = `seed ${seed} level 5`;
      need(r.turn >= 100 && r.mine >= 1, `${tag}: turn ${r.turn} bases ${r.mine}`);
      need(r.bad === 0, `${tag}: ${r.bad} turns with shares out of the rules ${r.shown.join(" ")}`);
      need(r.riots * 4 < r.bt, `${tag}: ${r.riots} riots in ${r.bt} base-turns`);
      need(/"coin":\d+,"mood":\d+,"study":\d+,"cap":\d+/.test(r.f9), `${tag}: F9 budget block ${r.f9}`);
      need(/Mood energy \d+/.test(r.rows), `${tag}: base view lacks the mood line: ${r.rows.slice(0, 200)}`);
      for (const c of ["en", "de", "es", "fr"]) {
        const w = r.words[c], all = w ? Object.values(w) : [];
        need(w && all.every((x) => typeof x === "string" && x.length > 0 && !/\{[a-f]\}/.test(x)), `${tag}: ${c} words ${JSON.stringify(w)}`);
        need(w && w.title !== "budget_title" && w.btn !== "budget_btn" && w.cap !== "bud_cap" && w.base !== "base_mood" && w.info !== "bud_info", `${tag}: ${c} keys shown raw`);
      }
      need(r.words.de.title !== r.words.en.title && r.words.es.title !== r.words.en.title && r.words.fr.title !== r.words.en.title, `${tag}: titles do not differ by language`);
      console.log(`  ${name} ${tag}: turn ${r.turn}, ${r.mine} bases, riots ${r.riots} in ${r.bt} base-turns, mood raised on ${r.moodTurns} turns (peak ${r.maxMood} %)`);
      await ctx.close();
    }
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  await browser.close();
  if (errs.length) bad.push("page errors: " + errs.slice(0, 3).join(" | "));
  if (bad.length) { failed++; console.log(`${name} budget: FAIL ${bad.slice(0, 6).join("; ")}`); }
  else console.log(`${name} budget: ok (${checks} checks: window and steps under the cap, refusal note, strip, Auto at level 5 on 3 seeds with the shares in the rules and riots under a quarter, F9 block, base view line, words in 4 languages)`);
}
server.close();
process.exit(failed ? 1 : 0);
