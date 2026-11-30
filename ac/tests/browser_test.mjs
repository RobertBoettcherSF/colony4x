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
# A made-up 1024x768 8-bit PCX (invented stripes and palette) for the
# decoder and the art switch; no SMAC art.
w, h = 1024, 768
hdr = bytearray(128); hdr[0:4] = bytes([10, 5, 1, 8]); hdr[8:10] = (w - 1).to_bytes(2, "little"); hdr[10:12] = (h - 1).to_bytes(2, "little")
hdr[65] = 1; hdr[66:68] = w.to_bytes(2, "little")
body = bytearray()
for y in range(h):
    row = [255 if (x % 57 == 0 or y % 57 == 0) else ((x // 57) * 7 + (y // 57) * 3) % 250 for x in range(w)]
    i = 0
    while i < w:
        n = 1
        while i + n < w and n < 63 and row[i + n] == row[i]: n += 1
        if n > 1 or row[i] >= 0xC0: body += bytes([0xC0 | n, row[i]])
        else: body.append(row[i])
        i += n
pal = bytes([12]) + bytes(((k * 37) % 256, (k * 91) % 256, (k * 53) % 256)[j] for k in range(256) for j in range(3))
pcx = bytes(hdr) + bytes(body) + pal
top = "Sid Meier's Alpha Centauri/"
with zipfile.ZipFile(${JSON.stringify(zipPath)}, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr(top + "AlphaX.TXT", open(${JSON.stringify(path.join(ac, "tests/fixtures/sample-alphax.txt"))}, "rb").read())
    z.writestr(top + "TERRANX.EXE", b"MZ synthetic stand-in")
    z.writestr(top + "Units.pcx", b"\\x0a\\x05" + bytes(200))
    z.writestr(top + "texture.pcx", pcx)
    z.writestr(top + "maps/xplanet.MP", open(${JSON.stringify(path.join(ac, "tests/fixtures/sample-map.mp"))}, "rb").read())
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
const mapLines = readFileSync(path.join(ac, "obj", "native-map.txt"), "utf8").split("\n");
const fileLine = readFileSync(path.join(ac, "obj", "native-mapfile.txt"), "utf8").split("\n")[0];
const fileHash = fileLine.replace(/.*hash=(\w+).*/, "$1"), filePlaces = +fileLine.replace(/.*places=(\d+).*/, "$1");
const mapHash = (seed, size) => (mapLines.find((l) => l.startsWith(`M ${seed} ${size} 1111 `)) || "").replace(/.*hash=(\w+).*/, "$1");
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
      if (await page.isHidden("#mapCard") || !(await page.getAttribute("#mapCard", "data-hash"))) throw new Error("no map in AC mode");
      if (await page.isHidden("#artBtn")) throw new Error("texture.pcx not decoded (no art switch)");
      if (!(await page.evaluate(() => hostLog.some((e) => e.kind === "art" && /texture\.pcx 1024x768/.test(e.msg))))) throw new Error("art log");
      await page.click("#artBtn");
      if (!/drawn|gezeichnet/.test(await page.textContent("#artBtn"))) throw new Error("art switch");
      // Your own planet map (the made-up fixture here): same hash as native.
      const opts = await page.$$eval("#mapSize option", (o) => o.map((x) => x.value));
      if (!opts.includes("f:maps/xplanet.mp")) throw new Error("no planet map option: " + opts.join(","));
      await page.selectOption("#mapSize", "f:maps/xplanet.mp"); await page.click("#newMapBtn");
      await page.waitForFunction((h) => document.getElementById("mapCard").dataset.hash === h, fileHash, { timeout: 5000 }).catch(() => {});
      const fi = await page.evaluate(() => acMap().info);
      if (fi.hash !== fileHash || fi.file !== "maps/xplanet.mp" || fi.places.length !== filePlaces || fi.warnings.length !== 6) throw new Error("map file " + JSON.stringify([fi.hash, fileHash, fi.places.length, fi.warnings.length]));
      if (!fi.places.some((p) => p.name === "Ember Peak" && p.kind === "volcano")) throw new Error("place names from the file");
      if (!(await page.isDisabled("#mapSeed"))) throw new Error("seed input should be off for a map file");
      await page.click("#labelsBtn"); await page.click("#labelsBtn");
      await page.click("#endTurnBtn");
      const turn = await page.textContent("#turn");
      if (turn !== "2") throw new Error("turn after End turn = " + turn);
      const eng = await page.textContent("#engineCheck");
      if (!/^ok/.test(eng)) throw new Error("engine check: " + eng);
      await page.click("#backBtn"); await page.click("#cleanBtn");
      await page.waitForFunction(() => !document.getElementById("game").hidden);
      const rc = await page.textContent("#rulesSummary");
      if (!rc.includes("built-in") || !rc.includes("445 rows") || !rc.includes("0 warnings") || !rc.includes(builtinHash)) throw new Error("rules summary (built-in): " + rc);
      // Map: the page's hash equals the native generator for the same seed and size.
      const h0 = await page.getAttribute("#mapCard", "data-hash");
      if (h0 !== mapHash(7919, 2)) throw new Error(`map hash ${h0} != native ${mapHash(7919, 2)}`);
      await page.fill("#mapSeed", "1"); await page.selectOption("#mapSize", "0"); await page.click("#newMapBtn");
      const h1 = await page.getAttribute("#mapCard", "data-hash");
      if (h1 !== mapHash(1, 0)) throw new Error(`new map hash ${h1} != native ${mapHash(1, 0)}`);
      await page.locator("#mapCanvas").scrollIntoViewIfNeeded();
      const box = await page.locator("#mapCanvas").boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      const tile = await page.getAttribute("#tileInfo", "data-tile");
      const want = await page.evaluate(([x, y]) => acMap().pickAt(x, y), [box.width / 2, box.height / 2]);
      if (!tile || +tile.split(":")[0] !== want || want < 0) throw new Error(`tile click ${tile} (want ${want})`);
      const cam0 = await page.evaluate(() => acMap().cam[0]);
      await page.mouse.move(box.x + 100, box.y + 100); await page.mouse.down(); await page.mouse.move(box.x + 30, box.y + 90, { steps: 4 }); await page.mouse.up();
      if (await page.evaluate(() => acMap().cam[0]) === cam0) throw new Error("drag did not scroll");
      await page.click("#zoomIn");
      const gp = await page.evaluate(() => acMap().info.places);
      if (gp.length < 12 || !gp.some((p) => p.kind === "volcano") || !gp.some((p) => p.kind === "sea")) throw new Error("generated places " + gp.length);
      if (await page.locator("#mapSize option[value^='f:']").count() !== 0) throw new Error("map files offered in clean mode");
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
      const mp = rep.custom.map, shownHash = await page.getAttribute("#mapCard", "data-hash");
      if (!mp || mp.hash !== shownHash || mp.seed !== 7919 || mp.tiles !== (mp.width / 2) * mp.rows || mp.art !== "smac") throw new Error("report map " + JSON.stringify(mp && [mp.hash, shownHash, mp.art]));
      const c = mp.counts;
      if (c.trench + c.ocean + c.shelf + c.low + c.m1000 + c.m2000 + c.m3000 !== mp.tiles || c.arid + c.moist + c.rainy !== c.low + c.m1000 + c.m2000 + c.m3000) throw new Error("report map counts");
      if (!rep.custom.summary[2].includes(" map=" + mp.size + ":7919:" + mp.hash)) throw new Error("summary map");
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
      if (await page.getAttribute("#mapCard", "data-hash") !== mapHash(7919, 2)) throw new Error("file:// map hash");
      console.log(`${name} file://: ok`);
    } catch (e) { failed++; console.error(`${name} file://: FAIL ${e.message}`); }
    await ctx.close();
  }
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
