// v0.29.0 browser check (dev only) for the research-complete panel: when the player's side learns an advance a panel names it and what it
// unlocks and offers "Choose next" (opens the Research window) and "Pick for me"; with Auto-pick on it names the advance chosen instead; it
// plays a sound (in zip mode the matching tech voice from the cached files if there is one, else our own generated chime) under the sound
// setting and the retrigger rule; F9 has custom.research.completed and audio.plays. Built-in data only. usage: node tests/research_done_test.mjs [webkit|firefox|chromium ...]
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



const TXT = { en: "Research complete", de: "Forschung abgeschlossen", es: "Investigación completada", fr: "Recherche terminée" };
let failed = 0, checks = 0;
for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); localStorage.removeItem("ac.respick"); localStorage.removeItem("ac.foundhand"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  let achieved = "";
  const known = () => page.evaluate(() => researchInfo().player.known.slice());
  const learnNext = () => page.evaluate(() => { const k0 = researchInfo().player.known.slice(); for (let i = 0; i < 160 && researchInfo().player.known.length === k0.length; i++) act(1, 0, 0, 0, "test"); const k1 = researchInfo().player.known.slice(); return { known: k1, got: k1.find((k) => !k0.includes(k)) }; });
  const panel = () => page.evaluate(() => { const q = (id) => document.getElementById(id); const p = q("resDone");
    return p ? { shown: !p.hidden, name: q("resDoneName").textContent, gives: q("resDoneGives").textContent, next: q("resDoneNext").textContent, nextHidden: q("resDoneNext").hidden, choose: !q("resDoneChoose").hidden, pick: !q("resDonePick").hidden, title: q("resDoneTitle").textContent } : null; });
  try {
    await page.goto(base + "?mapseed=7919");
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    // the pure parts: the tech voice file of an advance (mp3 first, wav too), none when the file is missing
    const pure = await page.evaluate(() => {
      const idx = [{ key: "voices/tech6.mp3" }, { key: "fx/tech kit a2.wav" }, { key: "voices/tech2.wav" }, { key: "voices/tech2.mp3" }];
      return { map: ADV_VOICE.slice(), a: (techVoiceFrom(idx, 0) || {}).key || null, b: (techVoiceFrom(idx, 1) || {}).key || null, c: (techVoiceFrom(idx, 2) || {}).key || null, none: techVoiceFrom([], 0) };
    });
    need(pure.map.length === 12 && pure.map.every((n) => Number.isInteger(n) && n >= 0 && n < 100) && new Set(pure.map).size === 12, "the voice numbers: " + JSON.stringify(pure.map));
    need(pure.a === "voices/tech" + pure.map[0] + ".mp3" || pure.map[0] !== 6, "voice file of advance 0: " + pure.a);
    need(pure.map[0] === 6 ? pure.a === "voices/tech6.mp3" && pure.b === "voices/tech2.mp3" && pure.c === null : true, "voice files: " + JSON.stringify(pure));
    need(pure.none === null, "no index, no voice");
    await page.evaluate(() => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.facnames"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); renderFlow(); });
    await page.click('#menuItems button[data-item="1"]');
    await page.waitForFunction((s) => ada.ac_flow_screen() === s, 10, { timeout: 15000 });
    await page.click("#pfOk");
    await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 20000 });
    await page.evaluate(() => { soundOn = true; });
    need((await panel()).shown === false, "the panel is shown before anything is learned");
    need(await page.evaluate(() => +getComputedStyle(document.getElementById("basePanel")).zIndex > +getComputedStyle(document.getElementById("resDone")).zIndex), "the base view lies over the research panel (its buttons must stay clickable)");
    // 1. learn an advance: the panel names it and what it unlocks, offers the two buttons, a sound played
    await page.evaluate(() => act(5, -1, 0, 0, "test"));
    const k1 = await learnNext();
    const p1 = await panel(), want1 = await page.evaluate((k) => ({ name: advName(k), gives: t(ADV_GIVES[k]) }), k1.got);
    need(p1 && p1.shown && p1.name === want1.name && p1.gives.includes(want1.gives) && p1.choose && p1.pick && p1.nextHidden, "the panel after the first advance: " + JSON.stringify(p1) + " want " + JSON.stringify(want1));
    const plays1 = await page.evaluate(() => audioLog.plays.filter((p) => p.kind === "research"));
    need(plays1.length === 1 && plays1[0].ok === true && plays1[0].file === null, "the sound of the first advance: " + JSON.stringify(plays1));
    // Pick for me: the AI's pick is sent, the panel closes
    const before = await page.evaluate(() => ({ me: resPicksMe }));
    await page.click("#resDonePick");
    const a1 = await page.evaluate(() => ({ cur: researchInfo().player.current, me: resPicksMe, open: document.getElementById("resDlg").open }));
    need(a1.cur >= 0 && a1.me === before.me + 1 && !a1.open && (await panel()).shown === false, "Pick for me: " + JSON.stringify(a1));
    // 2. the next one: Choose next opens the Research window
    await page.waitForTimeout(300);   // the same sound is not played again within 0.25 s
    const k2 = await learnNext();
    need(k2.known.length === k1.known.length + 1 && (await panel()).shown && (await panel()).name !== p1.name, "the second panel: " + JSON.stringify(await panel()));
    await page.click("#resDoneChoose");
    need(await page.evaluate(() => document.getElementById("resDlg").open) && (await panel()).shown === false, "Choose next did not open the Research window");
    await page.click("#resClose");
    await page.evaluate(() => act(5, -1, 0, 0, "test"));
    // 3. Auto-pick on: the panel names the next one, no buttons to choose with
    await page.evaluate(() => localStorage.setItem("ac.respick", "on"));
    await page.waitForTimeout(300);
    const k3 = await learnNext();
    const p3 = await panel(), cur3 = await page.evaluate(() => advName(researchInfo().player.current));
    need(k3.known.length === k2.known.length + 1 && p3.shown && !p3.choose && !p3.pick && !p3.nextHidden && p3.next.includes(cur3), "the panel with Auto-pick: " + JSON.stringify(p3) + " next " + cur3);
    await page.click("#resDoneClose");
    need((await panel()).shown === false, "the panel does not close");
    await page.evaluate(() => localStorage.removeItem("ac.respick"));
    // 4. the sound rules: the same sound again within 0.25 s is skipped, a sound under 'sound off' is logged and silent
    await page.waitForTimeout(400);
    const r4 = await page.evaluate(async () => { const n0 = audioLog.plays.length; await playResearchDone(3); await playResearchDone(3); soundOn = false; await playResearchDone(3); soundOn = true;
      return audioLog.plays.slice(n0).filter((p) => p.why === "research 3").map((p) => ({ kind: p.kind, ok: p.ok, error: p.error || "", why: p.why })); });
    need(r4.length === 3 && r4[0].ok === true && r4[1].ok === false && /retrigger/.test(r4[1].error) && r4[2].ok === false && /sound off/.test(r4[2].error), "sound rules: " + JSON.stringify(r4));
    // 5. F9
    const f9 = await page.evaluate(() => { const r = acReport("", "research").custom; return { done: r.research.completed, plays: r.audio.plays.filter((p) => p.kind === "research").length, known: r.research.player.known }; });
    need(Array.isArray(f9.done) && f9.done.length === 3 && f9.done.every((d, i) => d.adv === [k1.got, k2.got, k3.got][i] && d.turn > 0 && typeof d.name === "string" && d.sound === "chime"), "F9 custom.research.completed: " + JSON.stringify(f9.done));
    need(f9.plays >= 1, "F9 audio.plays has no research sound");
    // 6. four languages
    const seen = new Set();
    for (const code of ["en", "de", "es", "fr"]) {
      const s = await page.evaluate((c) => { lang = c; applyLang(); return [t("resdone_title"), t("resdone_gives", { a: "Zed" }), t("resdone_next", { a: "Zed" }), t("resdone_choose"), t("resdone_pick")]; }, code);
      need(s[0] === TXT[code] && s[1].includes("Zed") && s[2].includes("Zed") && s.every((x) => x && !x.includes("{")), code + ": " + JSON.stringify(s));
      seen.add(s[3]);
    }
    need(seen.size === 4, "the four languages differ");
    achieved = ` learned ${[k1.got, k2.got, k3.got].join(",")}`;
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} research done: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} research done: ok (${checks} checks: panel, unlocks, Choose next, Pick for me, Auto-pick, sound and its rules, tech voice file, F9, 4 languages)\n  ${name}${achieved}`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
