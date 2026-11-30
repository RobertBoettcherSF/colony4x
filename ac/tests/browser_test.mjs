// Browser check (dev only): WebKit (GTK MiniBrowser), Firefox, Chromium.
// Needs playwright-core on NODE_PATH. Uses a SYNTHETIC zip: made-up files
// with SMAC-like names and invented content; no SMAC data anywhere.
// usage: node tests/browser_test.mjs [webkit|firefox|chromium ...]
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const pw = await import("playwright-core");
const ac = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(path.join(ac, "obj"), { recursive: true });
const zipPath = path.join(ac, "obj", "synthetic-smac.zip");
execFileSync("python3", ["-c", `
import zipfile
top = "Sid Meier's Alpha Centauri/"
with zipfile.ZipFile(${JSON.stringify(zipPath)}, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr(top + "AlphaX.TXT", open(${JSON.stringify(path.join(ac, "tests/fixtures/sample-alphax.txt"))}, "rb").read())
    z.writestr(top + "TERRANX.EXE", b"MZ synthetic stand-in")
    z.writestr(top + "Units.pcx", b"\\x0a\\x05" + bytes(200))
    z.writestr(top + "fx/beep.wav", b"RIFF synthetic")
    z.writestr(top + "movies/skip.wve", b"not cached")
`]);
const MIME = process.env.MIME || "text/html";
const server = createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/" || u.pathname === "/index.html") { res.writeHead(200, { "content-type": MIME }); res.end(readFileSync(path.join(ac, "index.html"))); return; }
  if (u.pathname === "/version.txt") { res.writeHead(200, { "content-type": "text/plain" }); res.end(readFileSync(path.join(ac, "version.txt"))); return; }
  res.writeHead(404); res.end();
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}/`;
const stamp = readFileSync(path.join(ac, "version.txt"), "utf8").trim();
const lastHash = (f) => readFileSync(path.join(ac, "obj", f), "utf8").trim().split("\n").pop().replace(/.*hash=/, "");
const sampleHash = lastHash("native-sample.txt"), builtinHash = lastHash("native-builtin.txt");
const exe = { webkit: process.env.PW_WEBKIT, firefox: process.env.PW_FIREFOX, chromium: process.env.PW_CHROMIUM };
const names = process.argv.slice(2).length ? process.argv.slice(2) : ["webkit", "firefox", "chromium"];
let failed = 0;
for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  for (const noDS of [false, true]) {
    const label = name + (noDS ? " (built-in inflater)" : "");
    const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", (e) => errs.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error" && !/raw\.githubusercontent|Failed to load resource|ERR_|NS_ERROR|network/i.test(m.text())) errs.push(m.text()); });
    if (noDS) await page.addInitScript(() => { delete window.DecompressionStream; });
    try {
      await page.goto(base);
      await page.waitForFunction(() => document.getElementById("engineCheck") !== null && typeof window.acReport === "function");
      const shown = await page.textContent("#stamp");
      if (shown !== stamp) throw new Error("stamp " + shown + " != version.txt " + stamp);
      await page.setInputFiles("#zipInput", zipPath);
      await page.waitForFunction(() => /Alien Crossfire found/.test(document.getElementById("verdict").textContent), null, { timeout: 15000 });
      const facts = await page.textContent("#zipFacts");
      if (!/14 sections/.test(facts)) throw new Error("alphax sections not read: " + facts);
      if (!/cached/.test(facts) || /cachedno/.test(facts)) throw new Error("not cached: " + facts);
      const deflate = (facts.match(/deflate(.+?)from cache/) || [])[1];
      await page.reload();
      await page.waitForFunction(() => /re-read ok/.test(document.getElementById("zipFacts").textContent), null, { timeout: 15000 });
      await page.click("#continueBtn");
      await page.waitForFunction(() => !document.getElementById("game").hidden);
      const rs = await page.textContent("#rulesSummary");
      if (!rs.includes("alphax.txt") || !rs.includes("32 rows") || !rs.includes("3 warnings") || !rs.includes(sampleHash)) throw new Error("rules summary (file): " + rs);
      await page.click("#rulesBtn"); await page.click('#rulesTabs button[data-sec="technology"]');
      if (await page.getAttribute("#rulesPanel", "data-rows") !== "3") throw new Error("technology tab rows");
      if (await page.locator("#rulesWarn .warn").count() !== 3) throw new Error("warning list");
      const cell = await page.textContent("#rulesTable tbody tr:nth-child(2) td:nth-child(2)");
      if (cell !== "Beta Study") throw new Error("name from file: " + cell);
      await page.click("#endTurnBtn");
      const turn = await page.textContent("#turn");
      if (turn !== "2") throw new Error("turn after End turn = " + turn);
      const eng = await page.textContent("#engineCheck");
      if (!/^ok/.test(eng)) throw new Error("engine check: " + eng);
      await page.click("#backBtn"); await page.click("#cleanBtn");
      await page.waitForFunction(() => !document.getElementById("game").hidden);
      const rc = await page.textContent("#rulesSummary");
      if (!rc.includes("built-in") || !rc.includes("445 rows") || !rc.includes("0 warnings") || !rc.includes(builtinHash)) throw new Error("rules summary (built-in): " + rc);
      const named = await page.evaluate(() => Object.keys(ORIGINAL).map((k) => [k, ORIGINAL[k].length, rulesInfo.tables[k].length]));
      for (const [k, n, rows] of named) if (n !== rows) throw new Error(`original names for ${k}: ${n} names, ${rows} rows`);
      await page.goto(base + "?autoplay=1&seed=42");
      await page.waitForFunction(() => +document.getElementById("turn").textContent >= 4, null, { timeout: 15000 });
      await page.keyboard.press("F9");
      await page.fill("#expected", "browser test");
      const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#reportGo")]);
      const rep = JSON.parse(readFileSync(await dl.path(), "utf8"));
      for (const k of ["schema", "schema_version", "stamp", "seeds", "test_key", "expected", "action_log", "state_hash", "events", "events_dropped", "errors", "environment", "custom"])
        if (!(k in rep)) throw new Error("report missing " + k);
      if (rep.schema !== "poncelet-report" || rep.schema_version !== "v1" || rep.stamp !== stamp || !rep.custom.col_feedback || rep.custom.assets.verdict !== "ac_found") throw new Error("report header/custom wrong");
      if (rep.custom.host_log[0].kind !== "open") throw new Error("host log does not start at page open");
      const rr = rep.custom.rules;
      if (!rr || rr.source !== "file" || rr.hash !== sampleHash || rr.tables.technology.length !== 3 || rr.warnings.length !== 3 || rr.warnings[0].line !== 43) throw new Error("report rules");
      if (!rr.tables.facilities.every((row) => row.every(Number.isInteger))) throw new Error("report rules not integers");
      if (errs.length) throw new Error("page errors: " + errs.join(" | "));
      console.log(`${label}: ok (deflate ${deflate}, autoplay to turn ${rep.custom.col_feedback.turn}, report ${rep.action_log.length} actions)`);
    } catch (e) { failed++; console.error(`${label}: FAIL ${e.message}`); }
    await ctx.close();
  }
  { // file:// open, original-name mode, End turn
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    try {
      await page.goto("file://" + path.join(ac, "index.html"));
      await page.waitForFunction(() => typeof window.acReport === "function");
      await page.click("#cleanBtn"); await page.waitForFunction(() => !document.getElementById("game").hidden); await page.click("#endTurnBtn");
      if (await page.textContent("#turn") !== "2") throw new Error("turn");
      console.log(`${name} file://: ok`);
    } catch (e) { failed++; console.error(`${name} file://: FAIL ${e.message}`); }
    await ctx.close();
  }
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
