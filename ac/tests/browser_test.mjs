// Browser check (dev only): WebKit (GTK MiniBrowser), Firefox, Chromium.
// Needs playwright-core on NODE_PATH. Uses a SYNTHETIC zip: made-up files
// with layout-like names and invented content; no third-party data anywhere.
// usage: node tests/browser_test.mjs [webkit|firefox|chromium ...]
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const pw = await import("playwright-core");
const ac = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(path.join(ac, "obj"), { recursive: true });
const zipPath = path.join(ac, "obj", "synthetic-data.zip");
execFileSync("python3", ["-c", `
import zipfile
# A made-up 1024x768 8-bit PCX (invented stripes and palette) for the
# decoder and the art switch; no third-party art.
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
# A made-up faction atlas (FIRSTONE.PCX): transparent index 255 everywhere,
# two invented blocks where the portraits sit; no third-party art.
fw, fh = 448, 660
fhdr = bytearray(128); fhdr[0:4] = bytes([10, 5, 1, 8]); fhdr[8:10] = (fw - 1).to_bytes(2, "little"); fhdr[10:12] = (fh - 1).to_bytes(2, "little")
fhdr[65] = 1; fhdr[66:68] = fw.to_bytes(2, "little")
fbody = bytearray()
for y in range(fh):
    row = [((x * 3 + y) % 200) + 1 if 470 <= y < 560 and (80 <= x < 189 or 295 <= x < 431) else 255 for x in range(fw)]
    i = 0
    while i < fw:
        n = 1
        while i + n < fw and n < 63 and row[i + n] == row[i]: n += 1
        if n > 1 or row[i] >= 0xC0: fbody += bytes([0xC0 | n, row[i]])
        else: fbody.append(row[i])
        i += n
fpal = bytes([12]) + b"".join(bytes(((k * 29) % 256, (k * 67) % 256, (k * 41) % 256)) if k < 255 else bytes((255, 0, 255)) for k in range(256))
# Made-up WAVs: 0.2 s tones for voices and short clicks, and a 2 s "data"
# tone so the old select mapping is too long (v0.19.6 picks a short click).
import struct, math
def wav(freq, n=1600):
    pcm = b"".join(struct.pack("<h", int(8000 * math.sin(2 * math.pi * freq * k / 8000))) for k in range(n))
    return b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, 8000, 16000, 2, 16) + b"data" + struct.pack("<I", len(pcm)) + pcm
top = "Game Data Folder/"
with zipfile.ZipFile(${JSON.stringify(zipPath)}, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr(top + "AlphaX.TXT", open(${JSON.stringify(path.join(ac, "tests/fixtures/sample-rules.txt"))}, "rb").read())
    z.writestr(top + "TERRANX.EXE", b"MZ synthetic stand-in")
    # texture.pcx, Units.pcx, flags, console and ambience come from make_synth_art (invented files only).
    z.writestr(top + "maps/xplanet.MP", open(${JSON.stringify(path.join(ac, "tests/fixtures/sample-map.mp"))}, "rb").read())
    z.writestr(top + "fx/beep.wav", b"RIFF synthetic")
    z.writestr(top + "Script.txt", "; synthetic\\r\\n#RULES\\r\\n#caption Made-up\\r\\n#itemlist\\r\\n" + "".join(f"Made-up option {i + 1}\\r\\n" for i in range(18)) + "\\r\\n#END\\r\\n")
    z.writestr(top + "movies/skip.wve", b"not cached")
    z.writestr(top + "FIRSTONE.TXT", open(${JSON.stringify(path.join(ac, "tests/fixtures/sample-faction.txt"))}, "rb").read())
    # firstone.pcx (portraits + a 99x75 base square) is written by make_synth_art.
    z.writestr(top + "voices/FIRSTONE.wav", wav(330))
    z.writestr(top + "voices/secondone.mp3", b"not really an mp3")
    z.writestr(top + "voices/tech01.mp3", b"numbered: not cached")
    z.writestr(top + "fx/menuclick.wav", wav(880))
    z.writestr(top + "fx/ok.wav", wav(990))
    z.writestr(top + "fx/menu out.wav", wav(220))
    z.writestr(top + "fx/switch1.wav", wav(550))
    z.writestr(top + "fx/data.wav", wav(440, 16000))
    z.writestr(top + "voices/openingm.wav", wav(260))
    z.writestr(top + "voices/openingf.wav", wav(390))
    import sys
    sys.path.insert(0, ${JSON.stringify(path.join(ac, "tools"))})
    import make_synth_art
    make_synth_art.add_to_zip(z, top)
# v0.23.1: the same zip with a real-shaped interface.pcx (750x900 icon and
# swatch catalogue) and a real-shaped faction atlas; invented content only.
src = zipfile.ZipFile(${JSON.stringify(zipPath)})
with zipfile.ZipFile(${JSON.stringify(path.join(ac, "obj", "synthetic-realshape.zip"))}, "w", zipfile.ZIP_DEFLATED) as z2:
    for i in src.infolist():
        if i.filename not in (top + "interface.pcx", top + "firstone.pcx", top + "Units.pcx"): z2.writestr(i.filename, src.read(i.filename))
    make_synth_art.add_realshape(z2, top)
`]);
const realShapePath = path.join(ac, "obj", "synthetic-realshape.zip");
const MIME = process.env.MIME || "text/html";
const server = createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/" || u.pathname === "/index.html") { res.writeHead(200, { "content-type": MIME }); res.end(readFileSync(path.join(ac, "index.html"))); return; }
  if (u.pathname === "/version.txt") { res.writeHead(200, { "content-type": "text/plain" }); res.end(readFileSync(path.join(ac, "version.txt"))); return; }
  if (u.pathname.startsWith("/assets/music/") && /^[a-z0-9-]+\.mp3$/.test(u.pathname.slice(14))) {
    const body = readFileSync(path.join(ac, u.pathname.slice(1)));
    res.writeHead(200, { "content-type": "audio/mpeg", "accept-ranges": "bytes", "content-length": body.length, "access-control-allow-origin": "*" });
    if (req.method === "HEAD") { res.end(); return; }
    res.end(body); return;
  }
  res.writeHead(404); res.end();
}).listen(0);
// The intro splash would cover the menus in every other test; they start with it off (the intro tests set it on).
const newCtx = async (browser, o) => { const c = await browser.newContext(o); await c.addInitScript(() => { try { if (!localStorage.getItem("ac.intro")) localStorage.setItem("ac.intro", "off"); } catch (e) { /* no storage */ } }); return c; };
const base = `http://127.0.0.1:${server.address().port}/`;
const stamp = readFileSync(path.join(ac, "version.txt"), "utf8").trim();
const pageNoise = /raw\.githubusercontent|jsdelivr|Failed to load resource|ERR_|NS_ERROR|network|access control|Not allowed to request resource|loadMusic|assets\/music|Cannot load blob:/i;
const lastHash = (f) => readFileSync(path.join(ac, "obj", f), "utf8").trim().split("\n").pop().replace(/.*hash=/, "");
const sampleHash = lastHash("native-sample.txt"), builtinHash = lastHash("native-builtin.txt");
const mapLines = readFileSync(path.join(ac, "obj", "native-map.txt"), "utf8").split("\n");
const fileLine = readFileSync(path.join(ac, "obj", "native-mapfile.txt"), "utf8").split("\n")[0];
const fileHash = fileLine.replace(/.*hash=(\w+).*/, "$1"), filePlaces = +fileLine.replace(/.*places=(\d+).*/, "$1");
const gameLines = readFileSync(path.join(ac, "obj/native-game.txt"), "utf8").split("\n");
const gameHash = (seed, rules) => (gameLines.find((l) => l.startsWith(`G ${seed} `) && l.includes(` rules=${rules} `)) || "").replace(/.*hash=(\w+).*/, "$1");
const dropHash = (seed, size) => (mapLines.find((l) => l.startsWith(`D ${seed} ${size} `)) || "").replace(/.*hash=(\w+).*/, "$1");
const ruleState = (page) => page.$$eval("#ruleList button", (bs) => bs.map((b) => (b.getAttribute("aria-pressed") === "true" ? 1 : 0)).join(""));
const mapHash = (seed, size) => (mapLines.find((l) => l.startsWith(`M ${seed} ${size} 1111 `)) || "").replace(/.*hash=(\w+).*/, "$1");
const exe = { webkit: process.env.PW_WEBKIT, firefox: process.env.PW_FIREFOX, chromium: process.env.PW_CHROMIUM };
const names = process.argv.slice(2).length ? process.argv.slice(2) : ["webkit", "firefox", "chromium"];
const SCR = { TITLE: 0, MAP: 1, SIZE: 2, OCEAN: 3, EROSION: 4, LIFE: 5, CLOUDS: 6, DIFF: 7, RULES: 8, FACTIONS: 9, LANDING: 10, GAME: 11, CUSTOM_RULES: 12, NAME: 13 };
const screen = (page) => page.evaluate(() => ada.ac_flow_screen());
const atScreen = (page, s, timeout = 8000) => page.waitForFunction((x) => ada.ac_flow_screen() === x, s, { timeout });
async function pick(page, item, want) {   // click a menu item, check where it leads
  const at = await screen(page);
  if (at === SCR.FACTIONS) await page.locator(`#facWrap button[data-item="${item}"]`).last().click();
  else if (at === SCR.NAME) await page.click(`#nameWin button[data-item="${item}"]`);
  else await page.click(`#menuItems button[data-item="${item}"]`);
  // OK on Choose Your Factions leads to Enter Your Name (item 7); OK there to Landing.
  if (at === SCR.FACTIONS && item === 0 && want === SCR.LANDING) { await atScreen(page, SCR.NAME); await page.click("#playerOk"); }
  if (want !== undefined) await atScreen(page, want);
}
const openItems = (page) => page.$$eval("#menuItems button", (bs) => bs.map((b) => (b.disabled ? 0 : 1)).join(""));
const inGame = (page) => page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 15000 });
let failed = 0;
for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  for (const noDS of [false, true]) {
    const label = name + (noDS ? " (built-in inflater)" : "");
    const ctx = await newCtx(browser, { acceptDownloads: true, viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    page.on("console", (m) => { if (m.type() === "error" && !/raw\.githubusercontent|jsdelivr|Failed to load resource|ERR_|NS_ERROR|network|access control|Not allowed to request resource|loadMusic|assets\/music/i.test(m.text())) errs.push(m.text()); });
    if (noDS) await page.addInitScript(() => { delete window.DecompressionStream; });
    try {
      await page.goto(base);
      await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
      const shown = await page.textContent("#stamp");
      if (shown !== stamp) throw new Error("stamp " + shown + " != version.txt " + stamp);
      // Title screen: the seven items in order; Start, Quick Start, Resume Game, Credits and Exit open (v0.29.3).
      const titles = await page.$$eval("#menuItems button", (bs) => bs.map((b) => b.textContent));
      if (titles.join("|") !== "New Game|Quick Launch|Scenarios|Resume Game|Multiplayer|Credits|Leave") throw new Error("title items " + titles.join("|"));
      if (await openItems(page) !== "1101011") throw new Error("title open items (v0.29.3: Resume Game and Credits open) " + await openItems(page));
      if (!(await page.isVisible("#planet")) || !(await page.isVisible("#zipBox"))) throw new Error("title picture or zip box missing");
      const tb = await page.locator("#titleBlock").boundingBox(), vw = page.viewportSize().width;
      if (tb.x < 84 || tb.x + tb.width > vw) throw new Error("title block outside the screen " + JSON.stringify(tb));
      // Pick the zip; while it is being saved, Start/Quick stay locked and an early click does nothing.
      await page.evaluate(() => { window.__early = null; const iv = setInterval(() => { if (importing) { clearInterval(iv); choose(0, "early-test"); choose(1, "early-test");
        window.__early = { start: document.querySelector('#menuItems button[data-item="0"]').disabled, quick: document.querySelector('#menuItems button[data-item="1"]').disabled, screen: ada.ac_flow_screen(), facts: document.getElementById("zipFacts").textContent }; } }, 0); });
      await page.setInputFiles("#zipInput", zipPath);
      await page.waitForFunction(() => !importing && /Complete data set found/.test(document.getElementById("verdict").textContent), null, { timeout: 15000 });
      const early = await page.evaluate(() => window.__early);
      if (!early || !early.start || !early.quick || early.screen !== 0 || early.facts !== "") throw new Error("menu not locked during import: " + JSON.stringify(early));
      if (await page.inputValue("#zipInput") !== "") throw new Error("file input not reset after a pick");
      const facts = await page.textContent("#zipFacts");
      if (!/14 sections/.test(facts)) throw new Error("alphax sections not read: " + facts);
      if (!/cached/.test(facts) || /cachedno/.test(facts) || !/txt,pcx,wav,ttf,mp/.test(facts)) throw new Error("not cached: " + facts);
      if (!/maps\/xplanet\.mp/.test(facts)) throw new Error("planet map not seen: " + facts);
      const deflate = (facts.match(/deflate(.+?)from cache/) || [])[1];
      // Same file again: it must be read again (change event fires).
      await page.setInputFiles("#zipInput", zipPath);
      await page.waitForFunction(() => hostLog.filter((e) => e.kind === "zip" && /^picked /.test(e.msg)).length === 2 && !importing, null, { timeout: 15000 });
      // Forget clears everything; the same file can then be picked once more.
      await page.click("#forgetBtn");
      if (!/none picked/.test(await page.textContent("#zipStatus")) || await page.textContent("#zipFacts") !== "") throw new Error("forget left facts behind: " + JSON.stringify(await page.evaluate(() => hostLog.slice(-12).map((e) => e.kind + ":" + String(e.msg).slice(0, 80)))));
      await page.setInputFiles("#zipInput", zipPath);
      await page.waitForFunction(() => hostLog.filter((e) => e.kind === "zip" && /^picked /.test(e.msg)).length === 3 && !importing && zipIndex, null, { timeout: 15000 });
      // An old saved copy (no cache version, no map files) counts as stale.
      await page.evaluate(() => idbDo("zipdata", (st) => st.put({ index: [{ key: "alphax.txt", name: "alphax.txt", method: 0, crc: 0, csize: 1, usize: 1, off: 0 }], info: { verdict: "data_full", cached: true, cached_bytes: 1, cached_set: "txt,pcx,wav,ttf" } }, "zip")));
      await page.reload();
      await page.waitForFunction(() => ada && /older version/.test(document.getElementById("zipStatus").textContent), null, { timeout: 15000 });
      if (await page.evaluate(() => zipIndex !== null || flowCaps() !== 0)) throw new Error("stale cache was used");
      if (await page.evaluate(() => idbDo("zipdata", (st) => st.get("zip")))) throw new Error("stale cache not removed");
      await page.setInputFiles("#zipInput", zipPath);
      await page.waitForFunction(() => !importing && zipIndex, null, { timeout: 15000 });
      await page.reload();
      await page.waitForFunction(() => /re-read ok/.test(document.getElementById("zipFacts").textContent) && zipNames, null, { timeout: 15000 });
      // zip mode, walked by hand: the standard planet, level 3, current rules.
      await pick(page, 0, SCR.MAP);
      if (await openItems(page) !== "11100") throw new Error("map menu open items (planet only) " + await openItems(page));
      await pick(page, 2, SCR.DIFF);
      const diffs = await page.$$eval("#menuItems button", (bs) => bs.length);
      if (diffs !== 6) throw new Error("difficulty items " + diffs);
      await pick(page, 2, SCR.RULES);
      if (await openItems(page) !== "111") throw new Error("rules open items " + await openItems(page));
      await pick(page, 2, SCR.CUSTOM_RULES);   // zip mode: labels from your own script.txt
      if (!(await page.textContent("#ruleList button[data-item='17']")).includes("Made-up option 18")) throw new Error("script.txt labels " + await page.textContent("#ruleList button[data-item='17']"));
      await page.click("#menuBack"); await atScreen(page, SCR.RULES);
      await pick(page, 1, SCR.FACTIONS);
      // Choose Your Factions: seven portraits, seven slots, the made-up FIRSTONE file.
      // Item 8: the selected leader speaks as the screen opens.
      await page.waitForFunction(() => audioLog.requests.some((r) => r.what === "leader voice" && r.why === "screen opened"), null, { timeout: 8000 });
      await page.waitForFunction(() => audioLog.plays.some((p) => p.kind === "voice" && p.ok), null, { timeout: 8000 }).catch(async () => { throw new Error("voice on screen open " + JSON.stringify(await page.evaluate(() => [audioLog.requests, audioLog.plays]))); });
      if (!(await page.isVisible("#facWin")) || await page.isVisible("#menu")) throw new Error("faction window");
      if (await page.locator("#facPortraits button").count() !== 7 || await page.locator("#facList .frow").count() !== 7 || await page.locator("#facList select").first().locator("option").count() !== 14) throw new Error("faction window items");
      const slot0 = await page.textContent("#facList .frow:nth-child(1) button");
      if (slot0 !== "Order of the Test Bench (The Prober)") throw new Error("slot 0 label " + slot0);
      await page.waitForSelector('#facPortraits img[data-portrait="0"]', { timeout: 10000 }); await page.waitForSelector('#facBig img[data-portrait="0"]');
      if (await page.locator('#facPortraits canvas[data-emblem="1"]').count() !== 1) throw new Error("emblem for a faction without art");
      if (!/Every claim is a promise[\s\S]*-Warden Quill/.test(await page.textContent("#facQuote"))) throw new Error("quote " + await page.textContent("#facQuote"));
      if (!(await page.textContent("#facTitle")).includes("Warden Quill")) throw new Error("leader " + await page.textContent("#facTitle"));
      if (await page.textContent('#facButtons button[data-item="4"]') !== "Info") throw new Error("quote mode button");
      await page.click('#facButtons button[data-item="4"]');
      const prof = await page.$$eval("#facProfile div", (ls) => ls.map((l) => l.textContent));
      if (await page.isHidden("#facProfile") || !prof.includes("LEADER: Quill") || !prof.includes("TECH: Native Ecology") || !/FIRSTONE\.TXT/i.test(await page.textContent("#facNote"))) throw new Error("info " + JSON.stringify(prof));
      if (await page.textContent("#facProfile .key") !== "LEADER: " || await page.textContent('#facButtons button[data-item="4"]') !== "Quote") throw new Error("info keys / quote button");
      await page.click('#facButtons button[data-item="4"]');
      if (await page.isVisible("#facProfile")) throw new Error("info toggle");
      // v0.19.7: zip-mode quotes in a non-English UI carry an "Original: English" note.
      await page.click('#flags button[data-lang="de"]');
      if ((await page.textContent("#facNote")).trim() !== "Original: Englisch") throw new Error("de original note " + JSON.stringify(await page.textContent("#facNote")));
      await page.click('#flags button[data-lang="fr"]');
      if ((await page.textContent("#facNote")).trim() !== "Original : anglais") throw new Error("fr original note " + JSON.stringify(await page.textContent("#facNote")));
      await page.click('#flags button[data-lang="en"]');
      if ((await page.textContent("#facNote")).trim() !== "") throw new Error("en should have no original note " + JSON.stringify(await page.textContent("#facNote")));
      const lay0 = await page.evaluate(() => portraits[0] && portraits[0].boxes);
      if (!lay0 || !lay0.small || !lay0.big || lay0.small.x !== 80 || lay0.small.w !== 109 || lay0.big.x !== 295 || lay0.big.w !== 136 || lay0.small.y !== 470 || lay0.small.h !== 90)
        throw new Error("FIRSTONE crop " + JSON.stringify(lay0));
      // The faction's voice from the zip (voices/FIRSTONE.wav), menu click from fx/menuclick.wav.
      await page.click("#facList .frow:nth-child(1) button");
      await page.waitForFunction(() => audioLog.requests.some((r) => r.what === "leader voice" && r.why === "picked again"), null, { timeout: 8000 }).catch(async () => { throw new Error("voice on pick " + JSON.stringify(await page.evaluate(() => audioLog.requests))); });
      await page.waitForFunction(() => audioLog.plays.some((p) => p.kind === "voice" && p.ok), null, { timeout: 8000 });
      const au = await page.evaluate(() => [audioLog.matched_voices[0], audioLog.plays.filter((p) => p.kind === "voice").pop(), soundMap(), audioLog.requests.filter((r) => r.what === "leader voice").map((r) => r.why)]);
      if (!au[0] || !/voices\/FIRSTONE\.wav$/i.test(au[0].file) || !au[1].ok || !au[2] || !/fx\/menuclick\.wav$/.test(au[2].click.file)) throw new Error("audio " + JSON.stringify(au));
      // Item 8: one sound per event, chosen from the fx names; Info toggles, slots select.
      const sm = au[2];
      if (!/fx\/ok\.wav$/.test(sm.ok.file) || !/fx\/menu out\.wav$/.test(sm.cancel.file) || !/fx\/switch1\.wav$/.test(sm.toggle.file) || sm.open.file !== null || !/fx\/data\.wav$/.test(sm.select.file)) throw new Error("sound map " + JSON.stringify(sm));
      if (!au[3].includes("picked again")) throw new Error("voice on pick " + JSON.stringify(au[3]));
      const kinds = await page.evaluate(() => audioLog.plays.map((p) => p.kind + ":" + (p.file || p.tone)));
      if (!kinds.some((k) => /^toggle:.*switch1\.wav$/.test(k)) || !kinds.some((k) => /^select:.*menuclick\.wav$/.test(k))) throw new Error("event sounds " + JSON.stringify(kinds));
      // v0.19.6: faction change uses a measured short click, not the long "data" select file;
      // F9 records file, duration and whether it was cut; a new pick fades the previous voice.
      const clickInfo = await page.evaluate(() => {
        const sel = [...audioLog.plays].reverse().find((p) => p.kind === "select" && p.ok && !p.cut_why);
        return { sel, pick: audioLog.faction_click, faded: audioLog.plays.filter((p) => p.cut_why === "voice start"), starts: audioLog.requests.filter((r) => r.what === "leader voice" && r.event === "start") };
      });
      if (!clickInfo.sel || !/fx\/menuclick\.wav$/i.test(clickInfo.sel.file) || !(clickInfo.sel.seconds <= 0.5) || clickInfo.sel.cut
          || !clickInfo.pick || clickInfo.pick.file !== clickInfo.sel.file || clickInfo.pick.trim)
        throw new Error("faction click " + JSON.stringify(clickInfo));
      if (name === "chromium" && !clickInfo.faded.length) throw new Error("ui did not fade under voice " + JSON.stringify(clickInfo));
      await page.click("#facList .frow:nth-child(2) button");
      await page.click("#facList .frow:nth-child(3) button");
      await page.waitForFunction(() => audioLog.requests.filter((r) => r.what === "leader voice" && r.event === "stop").length >= 1, null, { timeout: 8000 }).catch(async () => { throw new Error("voice stop " + JSON.stringify(await page.evaluate(() => audioLog.requests))); });
      const rapid = await page.evaluate(() => ({
        starts: audioLog.requests.filter((r) => r.what === "leader voice" && r.event === "start").map((r) => r.faction),
        stops: audioLog.requests.filter((r) => r.what === "leader voice" && r.event === "stop"),
        superseded: audioLog.plays.filter((p) => p.kind === "voice" && p.error === "superseded").length,
        live: voicePlay ? voicePlay.file : null,
      }));
      if (!rapid.stops.length || rapid.starts[rapid.starts.length - 1] !== 2) throw new Error("rapid voice " + JSON.stringify(rapid));
      const trim = await page.evaluate(async () => {
        const saved = { index: zipIndex, map: audioLog.sound_map, pick: shortClick, fc: audioLog.faction_click };
        zipIndex = zipIndex.filter((e) => !/(^|\/)fx\//i.test(e.key) || /data\.wav$/i.test(e.key));
        audioLog.sound_map = null; shortClick = null; audioLog.faction_click = null;
        const c = await pickShortClick();
        await playFactionClick("trim-test");
        const play = audioLog.plays.filter((p) => p.why === "trim-test").pop();
        zipIndex = saved.index; audioLog.sound_map = saved.map; shortClick = saved.pick; audioLog.faction_click = saved.fc;
        return { c, play };
      });
      if (!trim.c || !/data\.wav$/i.test(trim.c.file) || trim.c.trim !== 0.4 || !trim.play || trim.play.cut !== true || trim.play.cut_at !== 0.4)
        throw new Error("trim " + JSON.stringify(trim));
      // Scan samples the current leader: put faction 0 back so FIRSTONE.wav is found.
      await page.click("#facList .frow:nth-child(1) button");
      await page.waitForFunction(() => ada.ac_setup_get(8) === 0, null, { timeout: 5000 });
      // Scan: per-check results, a JSON download, samples of each sound kind.
      // the scan takes 4-10 s alone; 20 s timed out twice in long chains (v0.26.3 WebKit, v0.26.4 Firefox), so 60 s and the time is logged
      const scanT0 = Date.now();
      const [sdl] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.evaluate(() => runScan({ sampleMs: 120, voiceMs: 150 }))]);
      console.log(`${name} scan download after ${Date.now() - scanT0} ms`);
      if (!/^colony4x-scan-v0\.\d+(?:\.\d+)*_b\d{8}-\d{4}_[0-9a-f]{7}\+?\.json$/.test(sdl.suggestedFilename())) throw new Error("scan file " + sdl.suggestedFilename());
      const sc = await page.evaluate(() => lastScan);
      const okOf = (cat, name) => (sc.checks.find((c) => c.category === cat && c.check === name) || {}).ok;
      for (const [c, n] of [["sound", "leader voice"], ["sound", "opening narration"], ["sound", "menu ok"], ["sound", "menu cancel"], ["sound", "menu toggle"], ["cache", "cache version"], ["setup", "lineup"], ["setup", "saved = current"], ["files", "rules"]])
        if (okOf(c, n) !== true) throw new Error("scan " + c + "/" + n + " " + JSON.stringify(sc.checks.filter((x) => x.category === c)));
      if (sc.checks.find((c) => c.check === "leader voice" && c.category === "files" && c.faction === 0).ok !== true || sc.sound_map.ok.file !== "fx/ok.wav" || !(sc.passed > 15)) throw new Error("scan details " + JSON.stringify(sc.failures));
      if (!(await page.textContent("#scanBtn")).startsWith("Scan: ")) throw new Error("scan button " + await page.textContent("#scanBtn"));
      // Item 9: music and loudness checks exist in every browser; where mp3 decodes (Chromium) they pass,
      // and every measured sound sits on the loudness target.
      for (const [c, n] of [["music", "intro zip path"], ["music", "menu assets path"], ["intro", "timeline (Ada)"], ["intro", "attractor (Ada)"], ["loudness", "equal loudness"]])
        if (!sc.checks.some((x) => x.category === c && x.check === n)) throw new Error("scan has no " + c + "/" + n);
      if (name === "chromium") for (const [c, n] of [["music", "intro assets path"], ["music", "menu assets path"], ["intro", "timeline (Ada)"], ["intro", "attractor (Ada)"], ["loudness", "equal loudness"]])
        if (okOf(c, n) !== true) throw new Error("scan " + c + "/" + n + " " + JSON.stringify(sc.checks.filter((x) => x.category === c)));
      const lv = await page.evaluate(() => loudnessReport());
      if (lv.items.length < 5 || lv.items.some((l) => !l.silent && !l.limited && Math.abs(l.out_lufs - (lv.target_lufs + l.trim_db)) > 0.3)) throw new Error("loudness " + JSON.stringify(lv.items));
      if (!(await page.evaluate(() => acReport("x", "t").custom.audio.loudness.items.length > 4))) throw new Error("F9 loudness list");
      await page.selectOption('#facList select[data-slot="3"]', "10");
      await page.click("#facList .frow:nth-child(2) button");
      const lu = await page.evaluate(() => [lineupNow().join(","), ada.ac_setup_get(8), JSON.parse(localStorage.getItem("ac.setup")).slot_3]);
      if (JSON.stringify(lu) !== '["0,1,2,10,4,5,6",1,10]') throw new Error("swap/select " + JSON.stringify(lu));
      // Customize Your Faction (Change Name): seven fields, Restore Defaults, Cancel, OK.
      await page.click('#facButtons button[data-item="5"]');
      if (!(await page.evaluate(() => custDlg.open))) throw new Error("customize dialog");
      const cbox = await page.locator("#custDlg").boundingBox(), vp = page.viewportSize();
      if (cbox.x + cbox.width < vp.width * 0.9 || cbox.y + cbox.height < vp.height * 0.85) throw new Error("customize dialog not bottom right " + JSON.stringify(cbox));
      await page.fill("#cfFormal", "Bench Club"); await page.click("#cfReset");
      if (await page.inputValue("#cfFormal") !== "Secondone") throw new Error("restore defaults " + await page.inputValue("#cfFormal"));
      await page.fill("#cfFormal", "Nope"); await page.click("#cfCancel");
      if (await page.evaluate(() => ada.ac_setup_get(17)) !== 0) throw new Error("cancel changed names");
      await page.click('#facButtons button[data-item="5"]');
      await page.fill("#cfFormal", "Bench Club"); await page.fill("#cfTitle", "Bench Chief"); await page.fill("#cfName", "Ada Q"); await page.fill("#cfNoun", "Benchers");
      await page.selectOption("#cfGender", "1"); await page.click("#cfOk");
      if (await page.textContent("#facList .frow:nth-child(2) button") !== "Bench Club" || await page.evaluate(() => ada.ac_setup_get(17)) !== 2) throw new Error("rename " + await page.textContent("#facList .frow:nth-child(2) button"));
      if (!(await page.textContent("#facTitle")).includes("Bench Chief Ada Q")) throw new Error("customized leader " + await page.textContent("#facTitle"));
      await page.click('#facModes button[data-item="3"]');
      if (await page.getAttribute('#facModes button[data-item="3"]', "aria-pressed") !== "true" || await page.textContent("#facTitle") !== "A random faction of these seven") throw new Error("random");
      await page.click('#facModes button[data-item="2"]');
      await page.keyboard.press("Escape"); await atScreen(page, SCR.RULES); await pick(page, 1, SCR.FACTIONS);
      await pick(page, 1, SCR.TITLE); await pick(page, 0, SCR.MAP); await pick(page, 2, SCR.DIFF); await pick(page, 2, SCR.RULES); await pick(page, 1, SCR.FACTIONS);
      if (await page.evaluate(() => lineupNow().join(",") + ":" + ada.ac_setup_get(8)) !== "0,1,2,10,4,5,6:1") throw new Error("lineup lost on Cancel/Back");
      // Enter Your Name: the customized gender, Change Gender, Cancel, a typed name.
      await pick(page, 0, SCR.NAME);
      if (await page.textContent("#playerLabel") !== "Name (Female):" || await page.inputValue("#playerName") !== "Ada Q") throw new Error("name screen " + await page.textContent("#playerLabel") + " " + await page.inputValue("#playerName"));
      const nbox = await page.locator("#nameWin").boundingBox();
      if (nbox.x + nbox.width < page.viewportSize().width * 0.9) throw new Error("name dialog not at the right");
      await pick(page, 2, SCR.NAME);
      if (await page.textContent("#playerLabel") !== "Name (Male):") throw new Error("change gender");
      await pick(page, 1, SCR.FACTIONS); await pick(page, 0, SCR.NAME);
      if (await page.textContent("#playerLabel") !== "Name (Female):") throw new Error("gender after cancel");
      await pick(page, 2, SCR.NAME); await page.fill("#playerName", "Robert");
      await pick(page, 0, SCR.LANDING);
      const pf = await page.textContent("#landing");
      if (!/LANDING!/.test(pf) || !/Colony Year 1/.test(pf) || !/standard planet/.test(pf) || !/Bench Club/.test(pf) || !/Bench Chief Robert/.test(pf)) throw new Error("landing text " + pf);
      await page.waitForFunction(() => audioLog.plays.some((p) => p.kind === "opening" && p.ok && /voices\/openingm\.wav$/.test(p.file)), null, { timeout: 8000 }).catch(async () => { throw new Error("opening " + JSON.stringify(await page.evaluate(() => [audioLog.requests, audioLog.opening]))); });
      await page.keyboard.press("Escape"); await atScreen(page, SCR.NAME);
      if (await page.inputValue("#playerName") !== "Robert") throw new Error("name kept on Back");
      await pick(page, 0, SCR.LANDING);
      await page.click("#pfOk");
      await inGame(page);
      if (await page.textContent("#year") !== "Year 1") throw new Error("year " + await page.textContent("#year"));
      const rs = await page.textContent("#rulesSummary");
      if (!rs.includes("alphax.txt") || !rs.includes("32 rows") || !rs.includes("3 warnings") || !rs.includes(sampleHash)) throw new Error("rules summary (file): " + rs);
      const fi = await page.evaluate(() => acMap().info);
      if (fi.hash !== fileHash || fi.file !== "maps/xplanet.mp" || fi.places.length !== filePlaces || fi.warnings.length !== 6) throw new Error("map file " + JSON.stringify([fi.hash, fileHash, fi.places.length, fi.warnings.length]));
      if (!fi.places.some((p) => p.name === "Ember Peak" && p.kind === "volcano")) throw new Error("place names from the file");
      if (!(await page.isDisabled("#mapSeed"))) throw new Error("seed input should be off for a map file");
      await page.click("#rulesBtn"); await page.click('#rulesTabs button[data-sec="technology"]');
      if (await page.getAttribute("#rulesPanel", "data-rows") !== "3") throw new Error("technology tab rows");
      if (await page.locator("#rulesWarn .warn").count() !== 3) throw new Error("warning list");
      const cell = await page.textContent("#rulesTable tbody tr:nth-child(2) td:nth-child(2)");
      if (cell !== "Beta Study") throw new Error("name from file: " + cell);
      if (await page.isHidden("#artBtn")) throw new Error("texture.pcx not decoded (no art switch)");
      if (!(await page.evaluate(() => hostLog.some((e) => e.kind === "art" && /texture\.pcx 1024x768/.test(e.msg))))) throw new Error("art log");
      await page.click("#artBtn");
      if (!/drawn|gezeichnet/.test(await page.textContent("#artBtn"))) throw new Error("art switch");
      await page.click("#labelsBtn"); await page.click("#labelsBtn");
      await page.click("#endTurnBtn");
      if (await page.textContent("#turn") !== "2" || await page.textContent("#year") !== "Year 2") throw new Error("turn/year after End turn")   /* v0.28.8: a year is a turn */;
      if (!/^ok/.test(await page.textContent("#engineCheck"))) throw new Error("engine check");
      if (await page.evaluate(() => [setupInfo.slot_3, setupInfo.faction, setupInfo.renamed, setupInfo.gender, setupInfo.own_name].join()) !== "10,1,2,0,1") throw new Error("setup factions " + await page.evaluate(() => JSON.stringify(setupInfo)));
      const fr7 = await page.evaluate(() => { const r = acReport("", "test").custom; return [r.factions.player_name, r.factions.player_leader, r.factions.gender, r.audio.inventory.total, r.audio.cached_voices.join(), r.audio.matched_voices[0].file]; });
      if (fr7[0] !== "Robert" || fr7[1] !== "Bench Chief Robert" || fr7[2] !== 0 || fr7[3] < 11 || /tech01/.test(fr7[4]) || !/secondone\.mp3/.test(fr7[4]) || !/FIRSTONE\.wav$/i.test(fr7[5])) throw new Error("report player/audio " + JSON.stringify(fr7));
      // Quick Start keeps the seven, the player's faction and the new names.
      await page.reload();
      await page.waitForFunction(() => ada && document.querySelectorAll("#menuItems button").length === 7 && zipNames);
      await pick(page, 1, SCR.LANDING);
      if (!/Bench Club/.test(await page.textContent("#landing")) || !/Bench Chief Robert/.test(await page.textContent("#landing"))) throw new Error("quick start names " + await page.textContent("#landing"));
      await page.click("#pfOk"); await inGame(page);
      if (await page.evaluate(() => [setupInfo.slot_3, setupInfo.faction, setupInfo.renamed, setupInfo.quick].join()) !== "10,1,2,true") throw new Error("quick start factions");
      // zip-mode random map: landmarks only, named from your planet maps.
      await page.click("#backBtn"); await atScreen(page, SCR.TITLE);
      await pick(page, 0, SCR.MAP); await pick(page, 0, SCR.SIZE); await pick(page, 2, SCR.DIFF); await pick(page, 0, SCR.RULES); await pick(page, 0, SCR.FACTIONS); await pick(page, 0, SCR.LANDING);
      await page.click("#pfOk"); await inGame(page);
      const sp = await page.evaluate(() => acMap().info.places);
      if (sp.length < 12 || sp.some((p) => p.kind === "sea" || p.kind === "land")) throw new Error("random map places " + JSON.stringify(sp.map((p) => p.kind)));
      if (!sp.some((p) => p.kind === "volcano" && p.name === "Ember Peak")) throw new Error("zip landmark name not from the map file");
      const rb = await page.textContent("#rulesSummary");
      if (!rb.includes("built-in") || !rb.includes(builtinHash)) throw new Error("standard rules = built-in numbers: " + rb);
      // Original names, Auto walks the menus by their defaults, then plays.
      await page.click("#backBtn"); await atScreen(page, SCR.TITLE);
      await page.click("#namesBtn");
      if (await page.evaluate(() => flowCaps()) !== 0) throw new Error("original names should hide the planet maps");
      await page.evaluate(() => { localStorage.removeItem("ac.setup"); restoreSetup(); renderFlow(); });
      await page.goto(base + "?menudelay=40&mapseed=7919");
      await page.waitForFunction(() => ada && document.querySelectorAll("#menuItems button").length === 7 && zipIndex);
      await page.click("#autoBtn");
      await inGame(page);
      await page.waitForFunction(() => +document.getElementById("turn").textContent >= 3, null, { timeout: 15000 });
      const walked = await page.evaluate(() => hostLog.filter((e) => e.kind === "flow" && /^auto /.test(e.msg)).map((e) => e.msg.replace(/^auto screen (\d+) item (\d+).*/, "$1:$2")).join(" "));
      if (walked !== "0:0 1:0 2:2 7:0 8:0 9:0 13:0 10:0") throw new Error("auto walk " + walked);
      await page.click("#autoBtn");
      const rc = await page.textContent("#rulesSummary");
      if (!rc.includes("built-in") || !rc.includes("216 rows") || !rc.includes("0 warnings") || !rc.includes(builtinHash)) throw new Error("rules summary (built-in): " + rc);
      const h0 = await page.getAttribute("#mapCard", "data-hash");
      if (h0 !== mapHash(7919, 2)) throw new Error(`map hash ${h0} != native ${mapHash(7919, 2)}`);
      const gp = await page.evaluate(() => acMap().info.places);
      if (gp.length !== 15 || gp.some((p) => p.kind === "sea" || p.kind === "land")) throw new Error("generated places " + gp.length);
      if (await page.locator("#mapSize option[value^='f:']").count() !== 0) throw new Error("map files offered in clean mode");
      const named = await page.evaluate(() => Object.keys(ORIGINAL).map((k) => [k, ORIGINAL[k].length, rulesInfo.tables[k].length]));
      for (const [k, n, rows] of named) if (n !== rows) throw new Error(`original names for ${k}: ${n} names, ${rows} rows`);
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
      // Customize: Back from a customize screen returns to the size screen.
      await page.click("#backBtn"); await atScreen(page, SCR.TITLE);
      await pick(page, 0, SCR.MAP); await pick(page, 1, SCR.SIZE);
      if (await page.$$eval("#menuItems button", (bs) => bs.map((b) => (b.disabled ? 0 : 1)).join("")) !== "111110") throw new Error("size items (custom size greyed)");
      await pick(page, 0, SCR.OCEAN); await page.click("#menuBack"); await atScreen(page, SCR.SIZE);
      await pick(page, 0, SCR.OCEAN); await pick(page, 2, SCR.EROSION); await pick(page, 0, SCR.LIFE); await pick(page, 2, SCR.CLOUDS); await pick(page, 0, SCR.DIFF);
      await pick(page, 5, SCR.RULES); await pick(page, 0, SCR.FACTIONS); await pick(page, 0, SCR.LANDING); await page.click("#pfOk"); await inGame(page);
      const cm = await page.evaluate(() => acMap().info);
      if (JSON.stringify(cm.settings) !== '{"ocean":2,"erosion":0,"life":2,"clouds":0}' || cm.size !== 0) throw new Error("customized map " + JSON.stringify([cm.settings, cm.size]));
      if (await page.evaluate(() => ada.ac_retire_year()) !== 240) throw new Error("retire year for level 6");
      // Quick Start repeats that setup and goes straight to Landing.
      await page.goto(base + "?mapseed=7919");
      await page.waitForFunction(() => ada && document.querySelectorAll("#menuItems button").length === 7 && zipIndex);
      await pick(page, 1, SCR.LANDING);
      await page.click("#pfOk"); await inGame(page);
      const q = await page.evaluate(() => [acMap().info.size, acMap().info.settings, setupInfo.difficulty, setupInfo.quick]);
      if (JSON.stringify(q) !== '[0,{"ocean":2,"erosion":0,"life":2,"clouds":0},5,true]') throw new Error("quick start " + JSON.stringify(q));
      // Customize Rules by hand (clean mode): toggles, Standard, Back, OK.
      await page.goto(base + "?mapseed=7919");
      await page.waitForFunction(() => ada && document.querySelectorAll("#menuItems button").length === 7 && zipIndex);
      await pick(page, 0, SCR.MAP); await pick(page, 0, SCR.SIZE); await pick(page, 2, SCR.DIFF); await pick(page, 0, SCR.RULES);
      if (await openItems(page) !== "101") throw new Error("rules open items (clean mode) " + await openItems(page));
      await pick(page, 2, SCR.CUSTOM_RULES);
      const STD = "111110000100000000";
      if (await ruleState(page) !== STD) throw new Error("custom rules start at standard " + await ruleState(page));
      if (await page.locator("#ruleList .tag:not(.dormant)").count() !== 1 || await page.getAttribute("#ruleList button[data-item='12']", "data-rule") !== "no_scatter") throw new Error("live tag");
      if ((await page.textContent("#ruleList button[data-item='12']")).indexOf("landing") < 0) throw new Error("rule label " + await page.textContent("#ruleList button[data-item='12']"));
      await page.click("#ruleList button[data-item='12']"); await page.click("#ruleList button[data-item='0']"); await page.click("#ruleList button[data-item='7']");
      if (await ruleState(page) !== "011110010100100000") throw new Error("toggles " + await ruleState(page));
      await pick(page, 18);
      if (await ruleState(page) !== STD) throw new Error("Standard did not reset " + await ruleState(page));
      await page.click("#ruleList button[data-item='12']"); await page.click("#ruleList button[data-item='0']");
      await page.click("#menuBack"); await atScreen(page, SCR.RULES);
      await pick(page, 2, SCR.CUSTOM_RULES);
      if (await ruleState(page) !== "011110000100100000") throw new Error("toggles lost on Back " + await ruleState(page));
      await pick(page, 19, SCR.FACTIONS);
      // Original names: the browser's speech reads our quote (voice logged, may be none here).
      await page.click("#facList .frow:nth-child(3) button");
      const tts = await page.evaluate(() => audioLog.tts);
      if (!tts || tts.wanted !== "male" || !("voice" in tts)) throw new Error("speech log " + JSON.stringify(tts));
      if (await page.locator('#facButtons button[data-item="4"]').textContent() !== "Info") throw new Error("info button");
      await page.click('#facButtons button[data-item="4"]');
      const cp = await page.$$eval("#facProfile div", (ls) => ls.map((l) => l.textContent));
      if (!cp[0].startsWith("LEADER: ") || !cp.some((l) => l.startsWith("ORIGIN: ")) || !cp.some((l) => l.startsWith("GOAL: ")) || !cp.includes("")) throw new Error("clean info " + JSON.stringify(cp));
      await page.click('#facButtons button[data-item="4"]');
      await pick(page, 0, SCR.LANDING);
      await page.waitForFunction(() => audioLog.requests.some((r) => r.what === "opening" && r.result === "speech") && audioLog.tts && audioLog.tts.what === "landing", null, { timeout: 5000 }).catch(async () => { throw new Error("clean opening " + JSON.stringify(await page.evaluate(() => [audioLog.requests, audioLog.tts]))); });
      const cs = await page.evaluate(() => runScan({ download: false, sampleMs: 60 }));
      if (cs.mode !== "clean" || !cs.checks.some((c) => c.category === "sound" && c.check === "speech") || !cs.checks.some((c) => c.check === "menu tones" && c.ok) || cs.sound_map.ok.tone !== 880) throw new Error("clean scan " + JSON.stringify(cs.checks));
      if (!/custom rules, 6 options on/.test(await page.textContent("#landing"))) throw new Error("landing options " + await page.textContent("#landing"));
      await page.click("#pfOk"); await inGame(page);
      const CUST = 543 ^ 1 ^ 4096;
      const cr = await page.evaluate(() => [ada.ac_game_rules(), ada.ac_map_count(20), document.getElementById("mapCard").dataset.hash]);
      if (cr[0] !== CUST || cr[1] !== 0 || cr[2] !== dropHash(7919, 2) || cr[2] === mapHash(7919, 2)) throw new Error("no scatter game " + JSON.stringify([cr, dropHash(7919, 2)]));
      const gh = await page.evaluate((r) => { ada.ac_start(7919, r); for (let i = 0; i < 25; i++) ada.ac_act(1, 0, 0, 0); ada.ac_act(99, 0, 0, 0); ada.ac_act(1, 1, 0, 0);
        const a = hex(ada.ac_hash()); ada.ac_start(7919, 543); for (let i = 0; i < 25; i++) ada.ac_act(1, 0, 0, 0); ada.ac_act(99, 0, 0, 0); ada.ac_act(1, 1, 0, 0); return [a, hex(ada.ac_hash()), ada.ac_start(1, 1 << 18)]; }, 262143);
      if (gh[0] !== gameHash(7919, 262143) || gh[1] !== gameHash(7919, 543) || gh[2] === 0) throw new Error("game hashes " + JSON.stringify([gh, gameHash(7919, 262143), gameHash(7919, 543)]));
      // Remembered: reload, Quick Start uses the same options; Auto walks Customize Rules by its defaults.
      await page.goto(base + "?mapseed=7919");
      await page.waitForFunction(() => ada && document.querySelectorAll("#menuItems button").length === 7 && zipIndex);
      if (await page.evaluate(() => JSON.parse(localStorage.getItem("ac.setup")).game_rules) !== CUST) throw new Error("rules not in localStorage");
      await pick(page, 1, SCR.LANDING); await page.click("#pfOk"); await inGame(page);
      if (JSON.stringify(await page.evaluate(() => [ada.ac_game_rules(), ada.ac_map_count(20), setupInfo.quick, setupInfo.effective_rules])) !== `[${CUST},0,true,${CUST}]`) throw new Error("quick start rules");
      await page.goto(base + "?menudelay=30&mapseed=7919");
      await page.waitForFunction(() => ada && document.querySelectorAll("#menuItems button").length === 7 && zipIndex);
      await page.click("#autoBtn"); await inGame(page); await page.click("#autoBtn");
      const walked2 = await page.evaluate(() => hostLog.filter((e) => e.kind === "flow" && /^auto /.test(e.msg)).map((e) => e.msg.replace(/^auto screen (\d+) item (\d+).*/, "$1:$2")).join(" "));
      if (!walked2.includes("8:2 12:19 9:0 13:0") || await page.evaluate(() => ada.ac_game_rules()) !== CUST) throw new Error("auto walk (custom) " + walked2);
      // Robert's picks (zip names): game options 1 and 14 only (16386). Saved at
      // once, and the F9 report on the faction screen shows them and the real mode.
      await page.evaluate(() => localStorage.setItem("ac.names", "zip"));
      await page.goto(base + "?mapseed=7919");
      await page.waitForFunction(() => ada && document.querySelectorAll("#menuItems button").length === 7 && zipNames);
      // (The standard planet: the made-up rules file has no world-builder rows for a random map.)
      await pick(page, 0, SCR.MAP); await pick(page, 2, SCR.DIFF); await pick(page, 2, SCR.RULES); await pick(page, 2, SCR.CUSTOM_RULES);
      if (await ruleState(page) !== "011110010100100000".replace(/./g, (c, i) => ((CUST >> i) & 1 ? "1" : "0"))) throw new Error("remembered toggles " + await ruleState(page));
      await pick(page, 18);
      for (const i of [0, 2, 4, 3, 9, 14]) await page.click(`#ruleList button[data-item='${i}']`);
      await pick(page, 19, SCR.FACTIONS);
      const rr6 = await page.evaluate(() => { const r = acReport("", "test"); return [r.custom.summary[2], r.custom.game_rules.bits, r.custom.game_rules.from, r.custom.setup.game_rules, r.custom.assets.mode, r.custom.factions.lineup.length, JSON.parse(localStorage.getItem("ac.setup")).game_rules]; });
      if (!rr6[0].includes("mode=ac ") || !rr6[0].includes(" game_rules=16386") || rr6[1] !== 16386 || rr6[2] !== "setup" || rr6[3] !== 16386 || rr6[4] !== "ac" || rr6[5] !== 7 || rr6[6] !== 16386) throw new Error("report on the faction screen " + JSON.stringify(rr6));
      await pick(page, 0, SCR.LANDING); await page.click("#pfOk"); await inGame(page);
      if (await page.evaluate(() => [ada.ac_game_rules(), acReport("", "test").custom.game_rules.bits, acReport("", "test").custom.summary[2].includes("mode=ac ")].join()) !== "16386,16386,true") throw new Error("game rules 16386");
      await page.goto(base + "?mapseed=7919");
      await page.waitForFunction(() => ada && document.querySelectorAll("#menuItems button").length === 7 && zipNames);
      await pick(page, 1, SCR.LANDING); await page.click("#pfOk"); await inGame(page);
      if (await page.evaluate(() => ada.ac_game_rules()) !== 16386) throw new Error("quick start 16386");
      // Autoplay + F9 report, zip names again.
      await page.evaluate(() => { localStorage.setItem("ac.names", "zip"); localStorage.removeItem("ac.setup"); });
      await page.goto(base + "?autoplay=1&seed=42&mapseed=7919&menudelay=30");
      await page.waitForFunction(() => ada && !document.getElementById("game").hidden && +document.getElementById("turn").textContent >= 4, null, { timeout: 20000 });
      await page.click("#debugBtn");
      await page.fill("#expected", "browser test");
      const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#reportGo")]);
      const rep = JSON.parse(readFileSync(await dl.path(), "utf8"));
      for (const k of ["schema", "schema_version", "stamp", "seeds", "test_key", "expected", "action_log", "state_hash", "events", "events_dropped", "errors", "environment", "custom"])
        if (!(k in rep)) throw new Error("report missing " + k);
      if (rep.schema !== "poncelet-report" || rep.schema_version !== "v1" || rep.stamp !== stamp || !rep.custom.col_feedback || rep.custom.assets.verdict !== "data_full") throw new Error("report header/custom wrong");
      if (rep.custom.host_log[0].kind !== "open") throw new Error("host log does not start at page open");
      const rr = rep.custom.rules;
      if (!rr || rr.source !== "builtin" || rr.hash !== builtinHash || rr.tables.technology.length !== 40) throw new Error("report rules " + JSON.stringify(rr && [rr.source, rr.hash]));
      const su = rep.custom.setup;
      if (!su || su.map !== 0 || su.size !== 2 || su.difficulty !== 0 || su.rules !== 0 || su.caps !== 5 || su.year < 2 || su.year !== rep.custom.col_feedback.turn) throw new Error("report setup " + JSON.stringify(su));
      const gr = rep.custom.game_rules;
      if (!gr || gr.bits !== 543 || gr.standard !== 543 || gr.on.length !== 6 || gr.live.join() !== "no_scatter" || gr.dormant.length !== 17 || su.game_rules !== 543 || su.effective_rules !== 543 || !rep.custom.summary[2].includes(" game_rules=543")) throw new Error("report game rules " + JSON.stringify([gr, su.game_rules]));
      const mp = rep.custom.map, shownHash = await page.getAttribute("#mapCard", "data-hash");
      if (!mp || mp.hash !== shownHash || mp.seed !== 7919 || mp.hash !== mapHash(7919, 2) || mp.tiles !== (mp.width / 2) * mp.rows || mp.art !== "zip") throw new Error("report map " + JSON.stringify(mp && [mp.hash, shownHash, mp.art]));
      if (!mp.places.some((p) => p.name === "Ember Peak")) throw new Error("report: zip landmark names");
      const c = mp.counts;
      if (c.trench + c.ocean + c.shelf + c.low + c.m1000 + c.m2000 + c.m3000 !== mp.tiles || c.arid + c.moist + c.rainy !== c.low + c.m1000 + c.m2000 + c.m3000) throw new Error("report map counts");
      if (!rep.custom.summary[2].includes(" map=" + mp.size + ":7919:" + mp.hash) || !rep.custom.summary[2].includes(" setup=0,2,1,1,1,1,0,0,0,543,0,1,2,3,4,5,6,0,1,0:")) throw new Error("summary " + rep.custom.summary[2]);
      if (!rr.tables.facilities.every((row) => row.every(Number.isInteger))) throw new Error("report rules not integers");
      if (!(await page.evaluate(() => autoOn))) throw new Error("auto not restored after the report");
      if (errs.length) throw new Error("page errors: " + errs.join(" | "));
      console.log(`${label}: ok (deflate ${deflate}, auto walk ${walked}, custom auto walk ${walked2}, autoplay to turn ${rep.custom.col_feedback.turn}, report ${rep.action_log.length} actions)`);
    } catch (e) { failed++; console.error(`${label}: FAIL ${e.message}`); if (process.env.TEST_STACK) console.error(e.stack, JSON.stringify(await page.evaluate(() => hostLog.slice(-15).map((x) => x.kind + ":" + String(x.msg).slice(0, 160))).catch(() => []), null, 1)); }
    await ctx.close();
  }
  { // The title stays clear of the faction panels and of Enter Your Name (item 7), at three widths.
    for (const vp of [{ width: 1920, height: 1080 }, { width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      const ctx = await newCtx(browser, { viewport: vp }); const page = await ctx.newPage();
      try {
        await page.goto(base + "?mapseed=7919");
        await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
        await pick(page, 0, SCR.MAP); await pick(page, 0, SCR.SIZE); await pick(page, 2, SCR.DIFF); await pick(page, 0, SCR.RULES); await pick(page, 0, SCR.FACTIONS);
        for (const scr of [SCR.FACTIONS, SCR.NAME]) {
          if (scr === SCR.NAME) { await page.click('#facButtons button[data-item="4"]'); await pick(page, 0, SCR.NAME); }
          await page.waitForTimeout(150);
          const o = await page.evaluate(() => {
            const r = (id) => document.getElementById(id).getBoundingClientRect(), tb = document.getElementById("titleBlock");
            const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
            const shown = getComputedStyle(tb).visibility !== "hidden", t = r("titleBlock");
            return { shown, fac: shown && hit(t, r("facWrap")), name: shown && !document.getElementById("nameWin").hidden && hit(t, r("nameWin")), onscreen: !shown || (t.bottom <= innerHeight && t.right <= innerWidth) };
          });
          if (o.fac || o.name || !o.onscreen) throw new Error("title overlaps " + JSON.stringify(o));
          if (vp.width >= 1280 && !o.shown) throw new Error("title hidden at " + vp.width);
        }
        console.log(`${name} title ${vp.width}x${vp.height}: ok`);
      } catch (e) { failed++; console.error(`${name} title ${vp.width}: FAIL ${e.message}`); }
      await ctx.close();
    }
  }
  { // Item 9: the intro splash, menu music, equal loudness. Audio assertions need mp3 decoding (Chromium).
    const chromium = name === "chromium";
    const mk = async (qs, init, vp) => {
      const ctx = await newCtx(browser, { viewport: vp || { width: 1000, height: 700 } }); const page = await ctx.newPage();
      page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push("intro page: " + e); });
      await page.addInitScript(init || (() => { localStorage.setItem("ac.intro", "on"); localStorage.setItem("ac.sound", "on"); }));
      await page.goto(base + qs); return [ctx, page];
    };
    const errs = [];
    try {
      // 1. Sound on: the splash covers the title, draws the attractor, a click skips it, the menu loop starts.
      let [ctx, page] = await mk("?mapseed=7919");
      await page.waitForFunction(() => typeof introSt !== "undefined" && ada && ["wait", "loading", "run"].includes(introSt.phase), null, { timeout: 15000 });
      if (!(await page.isVisible("#intro"))) throw new Error("splash not visible");
      if (!(await page.evaluate(() => document.getElementById("wrap").inert === true))) throw new Error("title not inert under the splash");
      if (await page.evaluate(() => introSt.phase) === "wait") {
        if (!/click or press a key/i.test(await page.textContent("#introMsg"))) throw new Error("click prompt " + await page.textContent("#introMsg"));
        await page.click("#intro");
      }
      await page.waitForFunction(() => introSt.phase === "run", null, { timeout: 20000 });
      const audioInfo = await page.evaluate(() => introSt.info.audio);
      if (chromium && !/^playing assets/.test(audioInfo)) throw new Error("intro audio " + audioInfo);
      await page.waitForFunction(() => ada.ac_intro_done() > 400, null, { timeout: 12000 });
      const lit = await page.evaluate(() => { const cv = document.getElementById("introCanvas"), d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 60) n++; return n; });
      if (lit < 40) throw new Error("the attractor is not drawn: " + lit + " lit samples");
      if (+(await page.evaluate(() => document.getElementById("introPresents").style.opacity)) !== 0) throw new Error("presents shown too early");
      if (!(await page.evaluate(() => document.getElementById("introBtn").textContent === "Intro: on" && document.getElementById("soundBtn").textContent === "Sound: on"))) throw new Error("side buttons");
      await page.click("#intro");   // skip
      await page.waitForFunction(() => introSt.phase === "done", null, { timeout: 5000 });
      if (await page.isVisible("#intro")) throw new Error("splash still visible after skip");
      if (await page.evaluate(() => document.getElementById("wrap").inert)) throw new Error("title still inert after the splash");
      if (!(await page.evaluate(() => introSt.info.skipped === true && /^skipped/.test(introSt.info.ended)))) throw new Error("skip not recorded");
      if (chromium) {
        await page.waitForFunction(() => musicSt.menu, null, { timeout: 8000 });
        const mr = await page.evaluate(() => musicReport());
        const m = mr.in_use.menu;
        if (!m || !(m.bytes > 1000000)) throw new Error("menu bytes " + JSON.stringify(m));
        if (!m || m.source !== "assets" || Math.abs(m.seconds - 158.4) > 0.3 || !(m.loop_end > 158.0 && m.loop_end <= m.seconds + 0.01) || !(m.loop_start > 0.05 && m.loop_start < 0.25)) throw new Error("menu loop " + JSON.stringify(mr));
        const cands = await page.evaluate(() => ({ pin: pinCommit(), intro: musicCandidates("intro"), used: music.assets.intro && { host: music.assets.intro.host, url: music.assets.intro.url } }));
        if (!cands.pin || cands.intro[0].kind !== "relative" || cands.intro[0].url !== "assets/music/intro.mp3"
            || !cands.intro.some((c) => c.kind === "jsdelivr" && c.url.includes(cands.pin) && c.url.includes("/ac/assets/music/intro.mp3"))
            || !cands.intro.some((c) => c.kind === "github-raw" && c.url.includes(cands.pin)))
          throw new Error("music candidates " + JSON.stringify(cands));
        if (cands.used && cands.used.host && cands.used.host !== "relative") throw new Error("local test should use the relative path " + JSON.stringify(cands.used));
        if (await page.evaluate(() => { const l = musicSt.menu.src; return !(l.loop && l.loopEnd > l.loopStart && l.loopEnd < l.buffer.duration + 0.01); })) throw new Error("menu loop is not a gapless buffer loop");
        // Equal loudness: both tracks levelled to the target (or held by the peak ceiling), reported by F9.
        const lv = await page.evaluate(() => loudnessReport().items.filter((l) => /^music\//.test(l.id)));
        if (lv.length < 2 || lv.some((l) => !l.limited && Math.abs(l.out_lufs + 20) > 0.15)) throw new Error("music loudness " + JSON.stringify(lv));
        // Ducking: a voice ducks the music bus, and it comes back.
        await page.evaluate(() => { const tok = {}; window.__tok = tok; duck(tok, true); });
        await page.waitForTimeout(500);
        const dk = await page.evaluate(() => musicBus.gain.value);
        await page.evaluate(() => duck(window.__tok, false)); await page.waitForTimeout(1200);
        if (!(dk < 0.5) || !(await page.evaluate(() => musicBus.gain.value > 0.9))) throw new Error("ducking " + dk);
        // Landing: the loop fades out; Back to title: it returns.
        await pick(page, 1, SCR.LANDING);
        await page.waitForFunction(() => !musicSt.menu, null, { timeout: 4000 });
        await page.click("#pfOk"); await inGame(page);
        if (await page.evaluate(() => !!musicSt.menu)) throw new Error("menu music in the game");
        await page.click("#backBtn"); await atScreen(page, SCR.TITLE);
        await page.waitForFunction(() => musicSt.menu, null, { timeout: 8000 });
        // Sound off stops it.
        await page.click("#soundBtn");
        await page.waitForFunction(() => !musicSt.menu, null, { timeout: 3000 });
      }
      await ctx.close();
      // 2. Sound off: the splash runs silently (no music fetched) and is skippable with a key.
      [ctx, page] = await mk("?mapseed=7919", () => { localStorage.setItem("ac.intro", "on"); localStorage.setItem("ac.sound", "off"); });
      await page.waitForFunction(() => typeof introSt !== "undefined" && introSt.phase === "run", null, { timeout: 15000 });
      if (!/^off/.test(await page.evaluate(() => introSt.info.audio)) || await page.evaluate(() => !!music.intro)) throw new Error("sound-off splash loaded music");
      await page.waitForTimeout(700);
      if (await page.evaluate(() => ada.ac_intro_done()) < 50) throw new Error("silent splash does not run");
      await page.keyboard.press("Space");
      await page.waitForFunction(() => introSt.phase === "done", null, { timeout: 1000 });   // v0.22.2: straight to the title
      const sk = await page.evaluate(() => acReport("", "skip").custom.audio.intro.skip);
      if (!sk || !/keydown/.test(sk.how) || !/ /.test(sk.how) || sk.phase !== "run") throw new Error("Space skip not logged in F9 " + JSON.stringify(sk));
      if (!(await page.isVisible("#menuItems button"))) throw new Error("title not shown after skip");
      await ctx.close();
      // 2b. v0.22.2: Esc skips too, at once, and the intro audio stops (Chromium plays it).
      [ctx, page] = await mk("?mapseed=7919", () => { localStorage.setItem("ac.intro", "on"); localStorage.setItem("ac.sound", "on"); });
      await page.waitForFunction(() => typeof introSt !== "undefined" && ["wait", "loading", "run"].includes(introSt.phase), null, { timeout: 15000 });
      if (await page.evaluate(() => introSt.phase) === "wait") { await page.click("#intro"); }   // the first click starts it (sound), the next one skips
      await page.waitForFunction(() => introSt.phase === "run", null, { timeout: 20000 });
      const t0 = Date.now();
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => introSt.phase === "done", null, { timeout: 1000 });
      const esc = await page.evaluate(() => ({ skip: introSt.info.skip, src: !!introSt.src, ended: introSt.info.ended, hidden: document.getElementById("intro").hidden }));
      if (!esc.skip || !/Escape/.test(esc.skip.how) || esc.src || !esc.hidden || !/^skipped/.test(esc.ended)) throw new Error("Esc skip " + JSON.stringify(esc));
      if (chromium && !esc.skip.audio_stopped) throw new Error("Esc skip did not stop the intro audio " + JSON.stringify(esc));
      if (Date.now() - t0 > 1500) throw new Error("Esc skip slow");
      await ctx.close();
      const assertIntroLayout = async (page, label) => {
        // Catch the attractor up on this turn (a slow rAF loop can stall behind the clock in Firefox).
        const r = await page.evaluate(() => {
          const t = introClock(), target = ada.ac_intro_target(Math.round(t));
          while (ada.ac_intro_done() < target) {
            ada.ac_intro_step();
            const k = introPts.head; introPts.x[k] = ada.ac_intro_pos(0) / 1000; introPts.y[k] = ada.ac_intro_pos(1) / 1000; introPts.z[k] = ada.ac_intro_pos(2) / 1000;
            introPts.head = (k + 1) % INTRO_CAP; if (introPts.n < INTRO_CAP) introPts.n++;
          }
          introDraw(t);
          const cv = document.getElementById("introCanvas"), band = document.getElementById("introBand");
          const pr = document.getElementById("introPresents"), ti = document.getElementById("introTitle");
          const el = +pr.style.opacity > 0.2 ? pr : ti;
          const cbox = cv.getBoundingClientRect(), bbox = band.getBoundingClientRect(), tbox = el.getBoundingClientRect();
          const dpr = cv.width / Math.max(1, cv.clientWidth);
          const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
          const pad = 3;
          const x0 = Math.max(0, Math.floor((tbox.left - cbox.left) * dpr) + pad);
          const y0 = Math.max(0, Math.floor((tbox.top - cbox.top) * dpr) + pad);
          const x1 = Math.min(cv.width, Math.ceil((tbox.right - cbox.left) * dpr) - pad);
          const y1 = Math.min(cv.height, Math.ceil((tbox.bottom - cbox.top) * dpr) - pad);
          let bright = 0, litAbove = 0;
          const cut = Math.max(0, Math.floor((bbox.top - cbox.top) * dpr));
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * cv.width + x) * 4; if (d[i] + d[i + 1] + d[i + 2] > 90) bright++; }
          for (let y = 0; y < cut; y += 3) for (let x = 0; x < cv.width; x += 3) { const i = (y * cv.width + x) * 4; if (d[i + 1] > 60) litAbove++; }
          const msg = document.getElementById("introMsg"), mbox = msg.getBoundingClientRect();
          const name = document.querySelector("#introTitle .name");
          const range = document.createRange(); range.selectNodeContents(name);
          const ink = range.getBoundingClientRect();
          const hintOn = +msg.style.opacity > 0.2 && !!(msg.textContent || "").trim();
          return {
            bandTop: +(bbox.top - cbox.top).toFixed(1), textTop: +(tbox.top - cbox.top).toFixed(1), textBottom: +(tbox.bottom - cbox.top).toFixed(1),
            canvasH: +cbox.height.toFixed(1), canvasW: +cbox.width.toFixed(1), bright, litAbove, which: el.id,
            inkL: +(ink.left - cbox.left).toFixed(1), inkR: +(cbox.right - ink.right).toFixed(1), inkW: +ink.width.toFixed(1),
            hintOn, hintTop: +(mbox.top - cbox.top).toFixed(1), hintBottom: +(mbox.bottom - cbox.top).toFixed(1), gap: +(mbox.top - tbox.bottom).toFixed(1),
          };
        });
        if (!(r.bandTop > r.canvasH * 0.5)) throw new Error(label + " text band is not in the lower half " + JSON.stringify(r));
        if (!(r.textTop >= r.bandTop - 1) || !(r.textBottom < r.canvasH - 8)) throw new Error(label + " text not inside the band " + JSON.stringify(r));
        if (r.bright > 12) throw new Error(label + " attractor pixels in the text " + JSON.stringify(r));
        if (r.litAbove < 20) throw new Error(label + " attractor not drawn above the band " + JSON.stringify(r));
        if (r.which === "introTitle" && (r.inkL < 16 || r.inkR < 16)) throw new Error(label + " title too close to the column edge " + JSON.stringify(r));
        if (r.hintOn && r.gap < 8) throw new Error(label + " skip hint overlaps or crowds the title " + JSON.stringify(r));
      };
      // 2b. v0.19.2: after presents fades out there is a short gap, then the studio line (v0.22.1: logo + Carbon & Code) and COLONY4X
      // fades in in the main-menu title font and stays.
      // v0.26.7: the splash keeps music time (audio clock, or wall time when silent), so a loaded machine
      // that is slow to sample lands later on the timeline; that is the test, not the page. Each sample reads
      // the clock in the same tick as the opacities (drawn by the last frame, at most one frame earlier) and
      // must fall inside the window it checks; a late sample gets a fresh page (3 tries, each one logged).
      const introSample = async (seek, lo, hi, read, wait = 400) => {
        for (let k = 1; ; k++) {
          [ctx, page] = await mk("?introseek=" + seek + "&mapseed=7919");
          await page.waitForFunction(() => typeof introSt !== "undefined" && ["wait", "run"].includes(introSt.phase), null, { timeout: 30000 });
          if (await page.evaluate(() => introSt.phase) === "wait") await page.click("#intro");
          await page.waitForFunction(() => introSt.phase === "run", null, { timeout: 20000 });
          await page.waitForTimeout(wait);
          const r = await page.evaluate(read);
          if (r.t >= lo && r.t <= hi) return r;
          console.log(`  ${name} intro sample for ${seek} s came at ${r.t} ms, outside ${lo}..${hi} (try ${k}; machine slow)`);
          if (k === 3) throw new Error("intro sample at " + seek + " s late 3 times: " + JSON.stringify(r));
          await ctx.close();
        }
      };
      const at20 = await introSample(20, 18200, 25000, () => { const t = Math.round(introClock()); return {
        t,
        pr: +document.getElementById("introPresents").style.opacity,
        ti: +document.getElementById("introTitle").style.opacity,
        by: document.querySelector("#introTitle .by").textContent,
        logo: !!document.querySelector("#introTitle .by svg.logo"),
        name: document.querySelector("#introTitle .name").textContent,
        font: getComputedStyle(document.querySelector("#introTitle .name")).fontFamily,
        bySize: getComputedStyle(document.querySelector("#introTitle .by")).fontSize,
        nameSize: getComputedStyle(document.querySelector("#introTitle .name")).fontSize,
        aPr: ada.ac_intro_alpha(1, t),
        aTi: ada.ac_intro_alpha(2, t),
      }; });
      if (at20.pr !== 0 || at20.ti !== 0 || at20.aPr !== 0 || at20.aTi !== 0) throw new Error("gap at ~20s " + JSON.stringify(at20));
      if (at20.name !== "COLONY4X" || at20.by.trim() !== "CARBON & CODE" || !at20.logo || !/Georgia/i.test(at20.font)) throw new Error("title typography " + JSON.stringify(at20));
      await ctx.close();
      // COLONY4X fades in from 28.0 to 30.5 s; the last frame drew it at most ~250 ms before the clock read.
      const at30 = await introSample(30, 30000, 30450, () => { const t = Math.round(introClock()); return {
        t,
        pr: +document.getElementById("introPresents").style.opacity,
        ti: +document.getElementById("introTitle").style.opacity,
        aTi: ada.ac_intro_alpha(2, t),
        aEnd: ada.ac_intro_alpha(2, 199600),
        nm: +document.querySelector("#introTitle .name").style.opacity,
      }; }, 100);
      if (!(at30.nm > 0.3 && at30.nm < 1)) throw new Error("COLONY4X should follow the studio line by ~3 s (opacity at 30 s) " + JSON.stringify(at30));
      if (at30.pr !== 0 || at30.ti !== 1 || at30.aTi !== 1000 || at30.aEnd !== 1000) throw new Error("title should stay from 0:27.5 to the end " + JSON.stringify(at30));
      await assertIntroLayout(page, "desktop t=30s");
      await ctx.close();
      [ctx, page] = await mk("?introseek=33&mapseed=7919");
      await page.waitForFunction(() => typeof introSt !== "undefined" && ["wait", "run"].includes(introSt.phase), null, { timeout: 15000 });
      if (await page.evaluate(() => introSt.phase) === "wait") await page.click("#intro");
      await page.waitForFunction(() => introSt.phase === "run", null, { timeout: 20000 });
      await page.waitForFunction(() => { const m = document.getElementById("introMsg"); return +m.style.opacity >= 0.7 && /continue/i.test(m.textContent); }, null, { timeout: 8000 });
      const hint = await page.evaluate(() => ({ text: document.getElementById("introMsg").textContent, op: +document.getElementById("introMsg").style.opacity, pulse3: ada.ac_intro_alpha(3, 196000), pulseEnd: ada.ac_intro_alpha(3, 199600) }));
      if (hint.op < 0.7 || !/click or press a key to continue/i.test(hint.text)) throw new Error("continue hint " + JSON.stringify(hint));
      if (hint.pulse3 !== 1000 || hint.pulseEnd !== 0) throw new Error("3:16 pulse " + JSON.stringify(hint));
      await assertIntroLayout(page, "desktop t=33s");
      await ctx.close();
      [ctx, page] = await mk("?introseek=8&mapseed=7919");
      await page.waitForFunction(() => typeof introSt !== "undefined" && ["wait", "run"].includes(introSt.phase), null, { timeout: 15000 });
      if (await page.evaluate(() => introSt.phase) === "wait") await page.click("#intro");
      await page.waitForFunction(() => introSt.phase === "run" && +document.getElementById("introPresents").style.opacity === 1, null, { timeout: 20000 });
      const at8 = await page.evaluate(() => ({ pr: +document.getElementById("introPresents").style.opacity, ti: +document.getElementById("introTitle").style.opacity, aPr: ada.ac_intro_alpha(1, Math.round(introClock())) }));
      if (at8.pr !== 1 || at8.ti !== 0 || at8.aPr !== 1000) throw new Error("presents should be full at 0:08 " + JSON.stringify(at8));
      await assertIntroLayout(page, "desktop t=8s");
      await ctx.close();
      for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 740 }]) {
        [ctx, page] = await mk("?introseek=30&mapseed=7919", null, vp);
        await page.waitForFunction(() => typeof introSt !== "undefined" && ["wait", "run"].includes(introSt.phase), null, { timeout: 15000 });
        if (await page.evaluate(() => introSt.phase) === "wait") await page.click("#intro");
        await page.waitForFunction(() => introSt.phase === "run" && +document.getElementById("introTitle").style.opacity === 1, null, { timeout: 20000 });
        await assertIntroLayout(page, "phone " + vp.width + "x" + vp.height + " t=30s");
        await ctx.close();
      }
      // 3. Seek to 3:15 with sound: the splash ends by itself, the menu loop is queued for the crossfade.
      if (chromium) {
        [ctx, page] = await mk("?introseek=195&mapseed=7919");
        await page.waitForFunction(() => typeof introSt !== "undefined" && ["wait", "run"].includes(introSt.phase), null, { timeout: 15000 });
        if (await page.evaluate(() => introSt.phase) === "wait") await page.click("#intro");
        await page.waitForFunction(() => introSt.phase === "run", null, { timeout: 20000 });
        await page.waitForFunction(() => introSt.info.crossfade, null, { timeout: 5000 });
        await page.waitForFunction(() => introSt.phase === "done", null, { timeout: 12000 });
        if (!(await page.evaluate(() => introSt.info.ended === "music ended" && introSt.info.skipped === false)) ) throw new Error("natural end " + JSON.stringify(await page.evaluate(() => introSt.info)));
        if (!(await page.evaluate(() => !!musicSt.menu))) throw new Error("menu loop after the crossfade");
        await ctx.close();
      }
      // 4. Intro off (setting), ?intro=0 and autoplay: no splash.
      for (const qs of ["?intro=0", "?autoplay=1&seed=3&mapseed=7919&menudelay=30"]) {
        [ctx, page] = await mk(qs);
        await page.waitForFunction(() => typeof introSt !== "undefined" && ada, null, { timeout: 15000 });
        if (await page.evaluate(() => introSt.phase) !== "off" || await page.isVisible("#intro")) throw new Error("splash despite " + qs);
        await ctx.close();
      }
      [ctx, page] = await mk("?mapseed=7919", () => localStorage.setItem("ac.intro", "off"));
      await page.waitForFunction(() => typeof introSt !== "undefined" && ada && document.querySelectorAll("#menuItems button").length === 7);
      if (await page.evaluate(() => introSt.phase) !== "off" || await page.textContent("#introBtn") !== "Intro: off") throw new Error("intro setting off");
      await page.click("#introBtn");
      if (await page.textContent("#introBtn") !== "Intro: on" || await page.evaluate(() => localStorage.getItem("ac.intro")) !== "on") throw new Error("intro button");
      await ctx.close();
      if (errs.length) throw new Error("errors: " + errs.join(" | "));
      console.log(`${name} intro splash, menu music, loudness: ok${chromium ? "" : " (audio assertions need Chromium)"}`);
    } catch (e) { failed++; console.error(`${name} intro: FAIL ${e.message}`); }
  }
  { // v0.19.7: portrait crops from each atlas's own layout (synthetic; no third-party files).
    const ctx = await newCtx(browser, { viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    try {
      await page.goto(base + "?mapseed=7919&intro=0");
      await page.waitForFunction(() => typeof portraitBoxes === "function" && ada);
      const r = await page.evaluate(() => {
        const atlas = (w, h, rects) => {
          const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
          const g = cv.getContext("2d"); g.fillStyle = "rgb(255,0,255)"; g.fillRect(0, 0, w, h);
          for (const rec of rects) { g.fillStyle = "rgb(" + rec.r + "," + rec.g + "," + rec.b + ")"; g.fillRect(rec.x, rec.y, rec.w, rec.h); }
          return g.getImageData(0, 0, w, h);
        };
        const classic = portraitBoxes(atlas(448, 660, [
          { x: 80, y: 470, w: 109, h: 90, r: 20, g: 80, b: 20 },
          { x: 295, y: 470, w: 136, h: 90, r: 20, g: 40, b: 120 },
        ]));
        // AC-like: the left cell reaches past the old big-crop left edge (295), with a
        // 10 px gap; a fixed 295–431 window would keep a strip of the neighbour.
        const ac = portraitBoxes(atlas(500, 660, [
          { x: 80, y: 470, w: 230, h: 90, r: 200, g: 30, b: 30 },
          { x: 320, y: 470, w: 140, h: 120, r: 30, g: 30, b: 200 },
        ]));
        const bleed = ac.big && ac.big.x < 320;
        return { classic, ac, bleed };
      });
      if (!r.classic.small || r.classic.small.x !== 80 || r.classic.small.w !== 109 || r.classic.big.x !== 295 || r.classic.big.w !== 136)
        throw new Error("classic crop " + JSON.stringify(r.classic));
      if (!r.ac.small || r.ac.small.x !== 80 || r.ac.small.w !== 230 || !r.ac.big || r.ac.big.x !== 320 || r.ac.big.w !== 140 || r.bleed)
        throw new Error("AC-like crop " + JSON.stringify(r));
      console.log(`${name} portrait layout: ok`);
    } catch (e) { failed++; console.error(`${name} portrait layout: FAIL ${e.message}`); }
    await ctx.close();
  }
  { // v0.20.0: Quick Start from a fresh profile (clean, then zip) reaches the map; a turn can be completed.
    const runQuick = async (label, withZip) => {
      const ctx = await newCtx(browser, { viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      const errs = [];
      page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
      try {
        await page.goto(base + "?mapseed=7919");
        await page.waitForFunction(() => ada && document.querySelectorAll("#menuItems button").length === 7);
        await page.evaluate(() => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.facnames"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); renderFlow(); });
        if (withZip) {
          await page.setInputFiles("#zipInput", zipPath);
          await page.waitForFunction(() => !importing && zipIndex, null, { timeout: 15000 });
        }
        await pick(page, 1, SCR.LANDING);
        const q = await page.evaluate(() => ({ last: lastQuick, report: acReport("", "quick-start").custom.quick_start, errs: errors.slice(), mode: curMode(), screen: ada.ac_flow_screen() }));
        if (errs.length) throw new Error("page errors " + errs.join("; "));
        if (!q.last || !q.last.ok || q.screen !== SCR.LANDING || !q.report || !q.report.ok)
          throw new Error("quick start " + JSON.stringify(q));
        if (withZip ? q.last.mode !== "ac" : q.last.mode !== "clean") throw new Error("quick start mode " + JSON.stringify(q.last));
        if (q.errs && q.errs.length) throw new Error("engine errors " + JSON.stringify(q.errs));
        await page.click("#pfOk"); await inGame(page);
        const play = await page.evaluate(() => acPlay());
        // v0.24.3: the browser's own context menu (Save image / Copy image) must not come up on the map or the console
        const ctxm = await page.evaluate(() => ["mapCanvas", "console"].map((id) => { const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }); document.getElementById(id).dispatchEvent(ev); return ev.defaultPrevented; }));
        if (!ctxm.every(Boolean)) throw new Error("context menu not suppressed on the map and console " + JSON.stringify(ctxm));
        // v0.24.1: the first base founds itself from the settler pod; one scout is left, the other side still has its pod
        if (!play.landed || play.units.filter((u) => u.alive && u.kind === 0).length < 1)
          throw new Error("not on the map " + JSON.stringify(play));
        if (await page.isHidden("#console") || !/^1$/.test((await page.textContent("#conYear")).trim()))
          throw new Error("console " + await page.textContent("#console"));
        const mineU = play.units.filter((u) => u.alive && u.faction === play.player);
        // v0.28.7: a weak start site lands with extra settler pods (stock 14 = 1 or 2): they are still on the map, beside the one scout
        const extraPods = await page.evaluate(() => ada.ac_stock(ada.ac_player_slot(), 14));
        if (mineU.length !== 1 + extraPods || mineU.filter((u) => u.kind === 1).length !== 1 || mineU.filter((u) => u.kind === 0).length !== extraPods || play.bases.filter((b) => b.faction === play.player).length !== 1) throw new Error("start rules: auto-found " + JSON.stringify([mineU, play.bases]));
        const h1 = await page.evaluate(() => acPlay().hash);
        await page.click("#endTurnBtn");
        const after = await page.evaluate(() => acPlay());
        if (after.turn !== 2 || after.year !== 2 || !after.bases.length) throw new Error("turn not completed " + JSON.stringify(after));
        const replay = await page.evaluate(() => acReport("", "quick-start").custom.play);
        if (!replay || replay.turn !== 2) throw new Error("F9 play " + JSON.stringify(replay));
        const q2 = await page.evaluate(() => acReport("", "quick-start").custom.quick_start);
        if (!q2 || !q2.ok || q2.screen !== 11) throw new Error("quick start after landing " + JSON.stringify(q2));
        const look = await page.evaluate(() => {
          const play = acPlay();
          const row = document.querySelector("#play.playview #mapCard > .row");
          const cs = row ? getComputedStyle(row).display : "";
          const ut = document.getElementById("unitText") && document.getElementById("unitText").textContent;
          return { fog: play.fog, zoom: play.zoom, tools: play.tools, toolsDisplay: cs, console_art: play.console_art, unitText: ut, sprites: play.sprites, ambience: play.ambience, music: play.music };
        });
        if (!look.fog || !(look.fog.player > 0) || !(look.fog.player < look.fog.tiles))
          throw new Error("fog not hiding the map " + JSON.stringify(look.fog));
        if (!(look.zoom >= 1.4)) throw new Error("zoom too far out " + look.zoom);
        if (look.toolsDisplay !== "none") throw new Error("map tools still visible at desktop: " + look.toolsDisplay);
        if (!/Moves:?\s*\d/.test(look.unitText || "")) throw new Error("unit box grammar " + look.unitText);
        if (withZip && !look.console_art) throw new Error("zip console art not applied " + JSON.stringify(look));
        if (withZip && name === "chromium") {   // v0.22.1: sequenced ambience bed from the script's names, not one loop
          await page.waitForFunction(() => ambienceInfo && ambienceInfo.kind === "bed" && ambienceInfo.schedule && ambienceInfo.schedule.length >= 1, null, { timeout: 10000 });
          const amb = await page.evaluate(() => ({ kind: ambienceInfo.kind, source: ambienceInfo.source, sounds: ambienceInfo.sounds.map((s) => s.file), loops: audioLog.plays.filter((p) => p.loop).length }));
          if (!/ambience script/.test(amb.source) || amb.sounds.length < 2) throw new Error("ambience bed " + JSON.stringify(amb));
        }
        void h1;
        console.log(`${name} fresh Quick Start (${label}): ok (map, found, turn 2, fog ${look.fog.player}/${look.fog.tiles}, zoom ${look.zoom})`);
      } catch (e) { failed++; console.error(`${name} fresh Quick Start (${label}): FAIL ${e.message}`); }
      await ctx.close();
    };
    await runQuick("clean", false);
    await runQuick("zip", true);
  }
  { // v0.21.1: root PCX preferred over Color Blind / Alternative Art; console at native height.
    const ctx = await newCtx(browser, { viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    try {
      await page.goto(base + "?mapseed=7919");
      await page.waitForFunction(() => ada && document.querySelectorAll("#menuItems button").length === 7);
      await page.evaluate(() => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.facnames"); localStorage.removeItem("ac.artpack"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); renderFlow(); });
      await page.setInputFiles("#zipInput", zipPath);
      await page.waitForFunction(() => !importing && zipIndex, null, { timeout: 15000 });
      await pick(page, 1, SCR.LANDING);
      await page.click("#pfOk"); await inGame(page);
      if (errs.length) throw new Error("page errors " + errs.join("; "));
      for (const [w, h] of [[1280, 800], [1920, 1080], [2400, 1191]]) {
        await page.setViewportSize({ width: w, height: h });
        const info = await page.evaluate(() => { if (typeof paintConsoleArt === "function") paintConsoleArt(); return acPlay(); });
        if (info.art_pack !== "root") throw new Error("art pack " + info.art_pack + " at " + w + "x" + h);
        if (info.console_bar !== "console2.pcx") throw new Error("console bar " + info.console_bar + " at " + w + "x" + h + " " + JSON.stringify(info));
        if (!info.console_native || info.console_native.h !== 257 || info.console_native.w !== 1024)
          throw new Error("console native " + JSON.stringify(info.console_native));
        if (Math.abs((info.console_box && info.console_box.h) - 257) > 1)
          throw new Error("console css height " + JSON.stringify(info.console_box) + " at " + w + "x" + h);
        if (!(info.map_box && info.map_box.h > 257 * 1.5))
          throw new Error("map not filling the window " + JSON.stringify(info.map_box) + " console " + JSON.stringify(info.console_box) + " at " + w + "x" + h);
        if (/color blind|alternative/i.test(info.sprites || "") || /color blind|alternative/i.test(info.texture || ""))
          throw new Error("subfolder art used " + info.sprites + " / " + info.texture);
        if (info.interface_drawn) throw new Error("interface.pcx drawn whole");
      }
      // v0.22.1: sheet grid, key, guide and texture checks on the synthetic sheets.
      const art = await page.evaluate(async () => {
        const rep = artReport(), row0 = rep.unit_sheet_rows && rep.unit_sheet_rows[0];
        let keyPx = 0, opaque = 0, tmplPx = 0;
        if (row0 && row0.preview) {
          const im = new Image(); im.src = row0.preview; await im.decode();
          const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
          const d = g.getImageData(0, 0, c.width, c.height).data;
          for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 200) { opaque++; if (d[i] === 120 && d[i + 1] === 48 && d[i + 2] === 160) keyPx++; if ((d[i] < 8 && d[i + 1] < 8 && d[i + 2] < 8) || (d[i] === 152 && d[i + 1] === 24 && d[i + 2] === 228)) tmplPx++; } }
        }
        const panels = (rep.console && rep.console.panels) || [], con2 = document.getElementById("console").getBoundingClientRect();
        const box = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { l: Math.round(r.left - con2.left), t: Math.round(r.top - con2.top), r: Math.round(r.right - con2.left), b: Math.round(r.bottom - con2.top) }; };
        const look = { uName: !!document.querySelector("#unitText .uName"), uAdm: (document.querySelector("#unitText .uAdm") || {}).textContent, xy: document.getElementById("tileXY").textContent, xyShown: document.getElementById("tileXY").getBoundingClientRect().width > 0,
          stkCount: (document.querySelector("#conStack .stkCount") || {}).textContent, stk: document.querySelectorAll("#conStack .stk").length, sel: document.querySelectorAll("#conStack .stk.sel").length,
          turn: box("endTurnBtn"), turnWrap: box("conTurnWrap"), meta: box("conRightMeta"), emblem: box("facEmblem"), m: box("conM"), i: box("conI"), stats: box("conStats"), stack: box("conStack"), unit: box("conUnit"), tile: box("conTile"), W: Math.round(con2.width) };
        return { rep, row0, keyPx, opaque, tmplPx, panels, look, body: rep.console && rep.console.body, blend: rep.map && rep.map.blend };
      });
      const art2 = await page.evaluate(() => {
        const rep = artReport();
        const ocean = texCell(280, 136, "ocean", 0), oc = atlasSheet.sheet.cells.find((b) => b.x === ocean[0] && b.y === ocean[1]);
        const why = texPicks.ocean && texPicks.ocean.v0 ? texPicks.ocean.v0.why : "";
        const m = document.getElementById("menuGameBtn").getBoundingClientRect(), c = document.getElementById("commsBtn").getBoundingClientRect(), con = document.getElementById("console").getBoundingClientRect();
        return { units: rep.sheets["units.pcx"], flags: rep.sheets["flags.pcx"], sprites: rep.sprites.slice(0, 2), oceanWater: oc && oc.stats.water, oceanWhy: why,
          menuLeft: Math.round(m.left - con.left), commsRight: Math.round(con.right - c.right), menuTop: Math.round(m.top - con.top), conKey: rep.console && rep.console.key };
      });
      const us = art2.units;
      if (!us || !us.grid || us.grid.rows !== 3 || us.grid.cols !== 4 || us.key.index !== 7 || (us.guide ? us.guide.index !== 3 : !us.template) || us.separator.index !== 5)
        throw new Error("units sheet grid/key/guide " + JSON.stringify(us));
      // v0.22.2: the two-colour footprint template is found and removed; the pod and scout are our own drawings.
      if (!us.template || !us.template.colours.some((c) => c.rgb === "#000000") || !us.template.colours.some((c) => c.rgb === "#9818e4"))
        throw new Error("units sheet template " + JSON.stringify(us.template));
      // v0.23.0: zip art first. The first chassis row's leading fitting cells: scout r0 c0, pod r0 c1.
      const sc = art2.sprites[0], pd = art2.sprites[1];
      if (!sc || sc.role !== "unit scout" || sc.sheet !== "units.pcx" || sc.cell.row !== 0 || sc.cell.col !== 0 || !pd || pd.role !== "unit settler pod" || pd.sheet !== "units.pcx" || pd.cell.col !== 1)
        throw new Error("pod/scout picks " + JSON.stringify(art2.sprites.slice(0, 2)));
      const r0 = art.row0;
      if (!r0 || r0.cell.row !== 0 || r0.cell.col !== 0 || !r0.template || r0.rect.w >= 64 || r0.rect.h >= 40 || !art.rep.unit_sheet_rows[1] || art.rep.unit_sheet_rows[1].cell.row !== 1)
        throw new Error("unit sheet rows " + JSON.stringify(art.rep.unit_sheet_rows));
      if (art.keyPx || art.tmplPx || !art.opaque) throw new Error("row preview shows key/template pixels: key " + art.keyPx + ", template " + art.tmplPx + " (opaque " + art.opaque + ")");
      if (!art2.flags || !art2.flags.grid || art2.flags.grid.cells !== 14) throw new Error("flags grid " + JSON.stringify(art2.flags));
      if (!art2.oceanWater || !/failed/.test(art2.oceanWhy)) throw new Error("texture check did not reject the flat mask cell: " + art2.oceanWhy);
      if (art2.menuLeft > 30 || art2.commsRight > 30 || art2.menuTop > 20) throw new Error("MENU/COMMS not at the console edges " + JSON.stringify(art2));
      if (!art2.conKey || !art2.conKey.transparent) throw new Error("console key not logged");
      // v0.22.2: console inside — panels painted, boxes filled and placed as in the reference layout.
      const L = art.look, names = art.panels.map((x) => x.panel);
      for (const n of ["unit", "tile", "status", "M/I", "unit strip", "turn", "turn info", "emblem", "globe"]) if (!names.includes(n)) throw new Error("console panel missing " + n + " " + JSON.stringify(names));
      if (!art.body || !(art.body.columns > art.look.W * 0.9)) throw new Error("console body not painted " + JSON.stringify(art.body));
      if (!L.uName || !/^\(\d-\d-\d\)$/.test(L.uAdm || "") || !/^\(\d+ , \d+\)$/.test(L.xy) || !L.xyShown || L.stkCount !== String(L.stk) || L.stk < 1 || L.sel !== 1)
        throw new Error("unit box / tile / strip contents " + JSON.stringify(L));
      if (!(L.turn.t - L.turnWrap.t < 12) || !(L.turnWrap.b - L.meta.b < 12) || !(L.emblem.l > L.meta.l)) throw new Error("right panel order " + JSON.stringify(L));
      if (!(L.m.t < L.stats.t + 20) || !(L.i.b > L.stats.b - 20) || !(L.m.l > L.stats.r)) throw new Error("M/I placement " + JSON.stringify(L));
      if (!(L.stack.t > L.stats.b) || !(L.stack.l < L.tile.r) || !(L.unit.r < L.tile.l)) throw new Error("box layout " + JSON.stringify(L));
      if (!art.blend || !art.blend.on) throw new Error("edge blending off " + JSON.stringify(art.blend));
      // v0.23.0: texture cells without a full grid, rivers from the sheet, interface pieces, media_source.
      const v23 = await page.evaluate(() => {
        const rep = acReport("", "v0.23.0").custom, tx = rep.art.texture, ms = rep.media_source;
        const el = (n) => ms.elements.find((e) => e.element === n) || null;
        return { blocks: tx.sheet.blocks, grid: tx.sheet.grid, rivers: tx.rivers, mapRivers: rep.art.map.rivers, counts: ms.counts, n: ms.elements.length,
          body: el("console body"), turn: el("button endTurnBtn"), m: el("button conM"), frame: el("panel status frame"), inside: el("panel status inside"),
          base: el("bases"), scout: el("unit scout"), voice: el("end turn voice"), pcx: ms.art_files.pcx.length, prev: !!(ms.previews && ms.previews.interface && ms.previews.console_bar),
          own: ms.elements.filter((e) => e.source === "own").every((e) => e.detail), shelf: Object.values(tx.picks).map((v) => Object.values(v)[0].why).find((w) => /block/.test(w)) };
      });
      if (!v23.blocks || v23.grid || v23.blocks.cells < 100 || v23.blocks.blocks.length < 6) throw new Error("texture blocks " + JSON.stringify({ b: v23.blocks && { cells: v23.blocks.cells, n: v23.blocks.blocks.length }, g: v23.grid }));
      if (!v23.rivers || v23.rivers.matched !== 16 || v23.mapRivers.source !== "zip") throw new Error("rivers from the sheet " + JSON.stringify([v23.rivers, v23.mapRivers]));
      if (!/block \d+ r\d c\d/.test(v23.shelf || "")) throw new Error("texture pick does not name its block cell " + v23.shelf);
      for (const k of ["body", "turn", "frame", "base", "scout", "voice"]) if (!v23[k] || v23[k].source !== "zip") throw new Error("media_source " + k + " not from the zip " + JSON.stringify(v23[k]));
      if (!v23.m || v23.m.source !== "own") throw new Error("M must keep our letter (v0.23.1) " + JSON.stringify(v23.m));
      if (!v23.inside || v23.inside.source !== "own" || !v23.own || !(v23.counts.zip > v23.counts.own) || v23.pcx < 5 || !v23.prev) throw new Error("media_source counts/why " + JSON.stringify({ c: v23.counts, inside: v23.inside, own: v23.own, pcx: v23.pcx, prev: v23.prev }));
      // Hold: H puts the selected unit on hold (Zzz, "Hold" in the unit box); a move order wakes it.
      await page.evaluate(() => { document.body.focus(); });
      await page.keyboard.press("h");
      const hold = await page.evaluate(() => ({ on: unitHold.has(selUnit), stat: (document.querySelector("#unitText .uStat") || {}).textContent || "" }));
      if (!hold.on || !/Hold/.test(hold.stat)) throw new Error("hold " + JSON.stringify(hold));
      await page.keyboard.press("h");
      if (await page.evaluate(() => unitHold.has(selUnit))) throw new Error("hold did not toggle off");
      // End Turn plays the zip's turn voice at the loudness target (Chromium plays sound here).
      if (name === "chromium") {
        await page.click("#endTurnBtn");
        await page.waitForFunction(() => audioLog.plays.some((p) => p.kind === "turn voice"), null, { timeout: 5000 });
        const tv = await page.evaluate(() => ({ play: audioLog.plays.filter((p) => p.kind === "turn voice").pop(), info: acReport("", "tv").custom.audio.turn_voice }));
        if (!tv.play.ok || !/turn complete/.test(tv.info.file) || !tv.info.level || Math.abs(tv.info.level.out_lufs + 20) > 1) throw new Error("turn voice " + JSON.stringify(tv));
      }
      console.log(`${name} zip root-art / native console (1280, 1920, 2400), sheet grid + key + guide + template, texture check, console edges and panels, v0.23.0 zip media first (texture blocks, rivers, interface pieces, units, bases, hold, turn voice, media_source): ok`);
    } catch (e) { failed++; console.error(`${name} zip root-art / native console: FAIL ${e.message}`); }
    await ctx.close();
  }
  { // v0.23.1 regressions from a real zip: a map-file Quick Start shows the landing above the console;
    // map controls move, zoom and pick; a drag selects no console text; unverified interface.pcx
    // regions are not used; leader portraits are not the logo or the base view.
    const ctx = await newCtx(browser, { viewport: { width: 2400, height: 1191 } });
    // Robert's saved setup: map from a file (map 3), as his Quick Start used it. v0.24.1: started with "found the first base by hand"
    // on, so the scout is not the selected unit (a click would turn it to face a tried step and it would no longer draw the sheet picture) as these art checks expect
    const setup = { map: 3, size: 2, ocean: 1, erosion: 1, life: 1, clouds: 1, difficulty: 5, rules: 2, faction: 3, game_rules: 514, slot_0: 0, slot_1: 1, slot_2: 3, slot_3: 9, slot_4: 4, slot_5: 5, slot_6: 6, renamed: 0, gender: 1, own_name: 0 };
    await ctx.addInitScript((st) => { try { localStorage.setItem("ac.setup", st); localStorage.setItem("ac.foundhand", "1"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.facnames"); localStorage.removeItem("ac.artpack"); } catch (e) { /* no storage */ } }, JSON.stringify(setup));
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
    const bad = [];
    try {
      await page.goto(base + "?mapseed=7919");
      await page.waitForFunction(() => ada && document.querySelectorAll("#menuItems button").length === 7);
      await page.setInputFiles("#zipInput", realShapePath);
      await page.waitForFunction(() => !importing && zipIndex, null, { timeout: 15000 });
      // portraits from the real-shaped atlas: the two leader pictures, not the logo or the base view
      const por = await page.evaluate(async () => { portraits = {}; await loadPortraits(0); const p = portraits[0]; return p && { small: p.boxes.small, big: p.boxes.big, skipped: (p.boxes.skipped || []).map((k) => k.box.x) }; });
      if (!por || !por.small || !por.big || !por.skipped.includes(12) || !por.skipped.includes(501))
        bad.push("portraits " + JSON.stringify(por));
      if (por && !por.skipped.includes(444)) bad.push("v0.23.8 the 49x77 mark beside the big window must be skipped " + JSON.stringify(por));
      // v0.23.9: the cut follows the frames of the two windows and its edge pixels are the frame
      const px9 = await page.evaluate(async () => {
        resetPortraits(); const p = await loadPortraits(0); if (!p) return null;
        const look = async (url) => { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext("2d"); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
          const at = (x, y) => [d[(y * c.width + x) * 4], d[(y * c.width + x) * 4 + 1], d[(y * c.width + x) * 4 + 2], d[(y * c.width + x) * 4 + 3]].join(",");
          let l = new Set(), r = new Set(), t = 0, b = 0; for (let y = 0; y < c.height; y++) { l.add(at(0, y)); r.add(at(c.width - 1, y)); }
          for (let x = 0; x < c.width; x++) { if (/^(24,184,228|77,156,176),255$/.test(at(x, 0))) t++; if (/^(24,184,228|77,156,176),255$/.test(at(x, c.height - 1))) b++; }
          return { w: c.width, h: c.height, left: [...l].join("|"), right: [...r].join("|"), top: t, bottom: b }; };
        return { small: await look(p.small), big: await look(p.big), framed: !!p.boxes.framed, edges: JSON.stringify(p.boxes.edges) };
      });
      const e9 = (q, w, h) => q && q.w === w && q.h === h && q.left === "24,184,228,255" && /^(24,184,228|77,156,176),255$/.test(q.right) && q.top === w && q.bottom === w;
      if (!px9 || !px9.framed || !e9(px9.small, 98, 117) || !e9(px9.big, 133, 159)) bad.push("v0.23.9 portrait pixels " + JSON.stringify(px9));
      // v0.23.8: exact boxes and the loader's behaviour (shared load, no latch on early or failed reads,
      // stale results dropped after a new zip, root-pack fallback, latch after 3 failed tries with a reason)
      const rob = await page.evaluate(async () => {
        const o = {}, geo = (b) => b && [b.x, b.y, b.w, b.h].join(","), wait = (ms) => new Promise((r) => setTimeout(r, ms));
        resetPortraits(); const p = await loadPortraits(0); o.boxes = p && [geo(p.boxes.small), geo(p.boxes.big)].join(" ");
        resetPortraits(); const a1 = loadPortraits(0), b1 = loadPortraits(0); o.shared = a1 === b1; const [ra, rb] = await Promise.all([a1, b1]); o.sharedRes = !!ra && ra === rb;
        resetPortraits(); const sn = zipNames; zipNames = null; const early = await loadPortraits(0); zipNames = sn; o.early = early === null && portraits[0] === undefined; const later = await loadPortraits(0); o.later = !!(later && later.big);
        resetPortraits(); const orig = readEntry; let n = 0; readEntry = async (...a) => { if (n++ < 1) throw new Error("boom"); return orig(...a); };
        const first = await loadPortraits(0); o.firstFail = first === null && portraits[0] === undefined; await wait(700); readEntry = orig; o.retried = !!(portraits[0] && portraits[0].big);
        resetPortraits(); const st = loadPortraits(0); resetPortraits(); const sv = await st; o.stale = sv === undefined && portraits[0] === undefined;
        resetPortraits(); const sp = artPack, zi = zipIndex; artPack = "color-blind"; const own = await loadPortraits(0); o.ownPack = !!own && own.pack === "color-blind";   // the pack's own sheet is used when it has one
        resetPortraits(); zipIndex = zi.filter((e) => !(artPackOf(e.key) === "color-blind" && /firstone\.pcx$/i.test(e.key)));   // a pack without the sheet
        const fbNone = !findZipNamed("firstone.pcx", "color-blind"); const pf = await loadPortraits(0); zipIndex = zi; artPack = sp;
        o.fallback = fbNone && !!pf && /root pack used/.test(pf.pack) && geo(pf.boxes.big) === "303,456,133,159";
        resetPortraits(); readEntry = async () => { throw new Error("always"); }; await loadPortraits(0); await wait(1400); readEntry = orig;
        o.latch = portraits[0] === null && !!portraitState[0] && portraitState[0].final && /always/.test(portraitState[0].why) && portraitState[0].tries >= 3;
        resetPortraits(); const last = await loadPortraits(0); o.recovered = !!(last && last.big);
        return o;
      });
      if (rob.boxes !== "87,456,98,117 303,456,133,159") bad.push("v0.23.9 boxes " + JSON.stringify(rob));
      for (const k of ["shared", "sharedRes", "early", "later", "firstFail", "retried", "stale", "ownPack", "fallback", "latch", "recovered"]) if (!rob[k]) bad.push("v0.23.8 portrait loader " + k + " " + JSON.stringify(rob));
      await pick(page, 1, SCR.LANDING);
      await page.click("#pfOk"); await inGame(page);
      await page.waitForTimeout(300);
      const v = await page.evaluate(() => {
        const u = unitById(selUnit), r = mapCanvas.getBoundingClientRect(), vis = r.height - viewInsetBottom();
        const sy = (y, i) => (y * tileH()) / 2 - acMap().cam[1] - (i >= 0 ? tileLift(i, tileH()) : 0);
        const pod = u ? sy(u.y, ada_index(u.x, u.y)) : null;
        const cam0 = acMap().cam.slice();
        centreOn(10, mapData.rows - 1); const bottom = sy(mapData.rows - 1, -1);
        centreOn(10, 0); const topRow = sy(0, -1);
        const pts = [[0.5, 0.3], [0.2, 0.5], [0.8, 0.6]].map(([a, b]) => { const el = document.elementFromPoint(r.left + r.width * a, r.top + vis * b); return el && el.id; });
        camX = cam0[0]; camY = cam0[1]; clampCam(); paint();
        const ip = consoleArt && consoleArt.interface;
        const ms = acReport("", "v0.23.1").custom.media_source, el = (n) => (ms.elements.find((e) => e.element === n) || {}).source;
        return { file: mapInfo && mapInfo.file, pod, vis, h: tileH(), bottom, topRow, pts, inset: viewInsetBottom(),
          picks: ip ? Object.keys(ip.picks) : [], rejected: ip ? (ip.rejected || []).map((q) => q.role) : [],
          endArt: document.getElementById("endTurnBtn").dataset.art, mArt: document.getElementById("conM").dataset.art, body: el("console body"), turn: el("button endTurnBtn"), m: el("button conM") };
      });
      if (!v.file) bad.push("Quick Start did not use the map file " + JSON.stringify(v));
      if (!(v.inset > 200)) bad.push("zip console not over the map " + v.inset);
      if (v.pod === null || !(v.pod > 0 && v.pod < v.vis - v.h / 4)) bad.push("landing hidden (pod at y " + v.pod + ", visible map " + v.vis + ")");
      if (!(v.bottom < v.vis - v.h / 4)) bad.push("bottom row stays under the console (y " + v.bottom + ", visible " + v.vis + ")");
      if (!(v.topRow > 0)) bad.push("top row off screen " + v.topRow);
      if (v.pts.some((id) => id !== "mapCanvas")) bad.push("something covers the map " + JSON.stringify(v.pts));
      if (v.picks.length || !v.rejected.includes("metal") || !v.rejected.includes("button")) bad.push("unverified interface regions used " + JSON.stringify([v.picks, v.rejected]));
      if (!/^own/.test(v.endArt || "") || !/^own/.test(v.mArt || "") || v.body !== "own" || v.turn !== "own" || v.m !== "own") bad.push("console must keep our look " + JSON.stringify(v));
      // controls: drag pans (and selects no text even when it ends over the console), wheel zooms, click picks
      // v0.25.6: the press must start on empty ground (a press on one of your units drags the unit, not the map)
      const box = await page.evaluate(() => { const r = mapCanvas.getBoundingClientRect(), vis = r.height - viewInsetBottom(); let px = r.width / 2, py = vis * 0.4;
        for (const [fx, fy] of [[0.5, 0.4], [0.3, 0.4], [0.7, 0.4], [0.5, 0.25], [0.3, 0.25], [0.7, 0.25]]) if (!ownUnitAt(r.width * fx, vis * fy)) { px = r.width * fx; py = vis * fy; break; }
        return { x: r.left + px, y: r.top + py, con: document.getElementById("console").getBoundingClientRect().top + 60 }; });
      const cam1 = await page.evaluate(() => acMap().cam.slice());
      await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.mouse.move(box.x + 120, box.y - 90, { steps: 5 }); await page.mouse.move(box.x - 60, box.con, { steps: 5 }); await page.mouse.up();
      const ctl = await page.evaluate(() => ({ cam: acMap().cam.slice(), sel: String(window.getSelection ? window.getSelection() : "") }));
      if (ctl.cam[0] === cam1[0] && ctl.cam[1] === cam1[1]) bad.push("drag did not pan " + JSON.stringify([cam1, ctl.cam]));
      if (ctl.sel.trim()) bad.push("drag selected page text: " + JSON.stringify(ctl.sel.slice(0, 60)));
      const z0 = await page.evaluate(() => acMap().zoom);
      await page.mouse.move(box.x, box.y); await page.mouse.wheel(0, 200); await page.waitForTimeout(150);
      if (await page.evaluate(() => acMap().zoom) === z0) bad.push("wheel did not zoom");
      const want = await page.evaluate(([x, y]) => { const r = mapCanvas.getBoundingClientRect(); return pick(x - r.left, y - r.top); }, [box.x, box.y]);
      await page.mouse.click(box.x, box.y); await page.waitForTimeout(150);
      const got = await page.evaluate(() => acMap().sel);
      if (got !== want || got < 0) bad.push("click picked " + got + ", expected " + want);
      // v0.23.4 units: the scout is the confirmed three-part model composed from its frame-0 placement
      // (not stacked raw), the probe decoy with a part named infantry is not used, the pod stays ours even
      // with a capsule-named model in the zip, and the F9 gallery lists every model by family with a decode check
      await page.waitForFunction(() => { const sv = artReport().unit_survey; return sv && sv.models && sv.models.gallery && sv.models.gallery.done; }, null, { timeout: 30000 });
      const un = await page.evaluate(() => {
        const zc = zipUnitCell(1), ms = acReport("", "v0.23.5").custom.media_source, el = (n) => ms.elements.find((e) => e.element === n) || {};
        const sv = artReport().unit_survey || {}, im = zc && zc.image; const drew = [];
        const orig = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function (i) { if (im && i === im && arguments.length >= 5) drew.push([arguments[3], arguments[4]]); return orig.apply(this, arguments); };
        try { paint(); } finally { CanvasRenderingContext2D.prototype.drawImage = orig; }
        const g = sv.models && sv.models.gallery, rs = sv.models && sv.models.render_scout;
        return { pod: el("unit settler pod"), scout: el("unit scout"), zc: zc ? [zc.image.width, zc.image.height, !!zc.fit] : null, podZip: !!zipUnitCell(0), drew,
          stills: (sv.stills || []).map((x) => x.file.split("/").pop() + ":" + x.verdict), kinds: sv.kinds && sv.kinds.cvr, mapping: sv.models && sv.models.mapping,
          rs: rs && { ok: rs.ok, parts: rs.parts, way: rs.way, frame: rs.frame, touch: rs.touch, unique: rs.unique, box: rs.box_xyz, ways: (rs.ways || []).map((w) => [w.way, w.unique, !!w.preview, w.coherent, w.fits]), voxels: rs.voxels, stops: rs.stops, expected: rs.expected, skip: rs.decode && rs.decode.read_skip, flags: rs.decode && rs.decode.flags },
          verdict: sv.models && sv.models.verdict, units: (acReport("", "v0.23.5").custom.summary || []).find((l) => /^UNITS /.test(l)) || "",
          fam: g && Object.fromEntries(Object.entries(g.families).map(([k, v]) => [k, v.map((x) => [x.file, !!x.ok, !!x.preview, x.way])])), gdec: g && [g.decode_ok, g.decode_bad, g.rendered, g.failed_count, g.with_voxels, g.read_skip_files, g.failed.length],
          proof: sv.models && sv.models.proof && [sv.models.proof.file.split("/").pop(), sv.models.proof.ok, sv.models.proof.voxels, sv.models.proof.expected],
          mod: el("unit models (.cvr)") };
      });
      // v0.23.7 looks: 8 turns from the calmest joined frame evened to the target brightness; the unit
      // faces its last tried step (page only), its size follows the tile; the pod candidate is in F9 only;
      // the flag wears the slot colour with the stack count; the console strip shows the facing turn
      const lk = await page.evaluate(() => {
        const sv = artReport().unit_survey || {}, zc = zipUnitCell(1), fs = sv.models && sv.models.facings_scout, pc = sv.models && sv.models.pod_candidate;
        const u = listUnits().find((x) => x.alive && x.kind === 1 && x.faction === ada.ac_player_slot());
        unitFace.delete(u.id); unitSeen.set(u.id, [u.x, u.y]); const before = unitPicture(u, zc) === zc.facings[0];
        noteFacing(u, u.x - 1, u.y - 1); const upLeft = unitPicture(u, zc) === zc.facings[4];
        noteFacing(u, u.x, u.y + 2); const down = unitPicture(u, zc) === zc.facings[1];
        noteFacing(u, u.x + 2, u.y); const right = unitPicture(u, zc) === zc.facings[7];
        unitFace.delete(u.id);
        const drew = []; const orig = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function (i) { if (i === zc.facings[0] && arguments.length >= 5) drew.push(arguments[4]); return orig.apply(this, arguments); };
        try { paint(); } finally { CanvasRenderingContext2D.prototype.drawImage = orig; }
        return { n: zc.facings && zc.facings.length, distinct: zc.facings && new Set(zc.facings.map((c) => c.width + "x" + c.height)).size, fs: fs && [fs.frame, fs.calm_frame, fs.turns, fs.target, fs.mean_after, fs.previews.length],
          before, upLeft, down, right, drewH: drew[0], want: UNIT_LOOK[1].tile * tileW(),
          pc: pc && [pc.files.map((f) => f.split("/").pop()).join("+"), pc.parts, pc.confirmed, (pc.previews || []).length, pc.mean_after], col: playColor(0, 3), podFace: zipUnitCell(0) };
      });
      if (lk.n !== 8 || !lk.fs || lk.fs[0] !== 1 || lk.fs[1] !== 14 || lk.fs[2] !== 8 || lk.fs[5] !== 8 || !(Math.abs(lk.fs[4] - 145) <= 15)) bad.push("scout facings " + JSON.stringify(lk));
      if (!lk.before || !lk.upLeft || !lk.down || !lk.right) bad.push("facing from the last step " + JSON.stringify(lk));
      if (!(lk.drewH > 0) || Math.abs(lk.drewH - lk.want) > 1.5) bad.push("scout size on the tile " + JSON.stringify([lk.drewH, lk.want]));
      if (!lk.pc || lk.pc[0] !== "vgmt.cvr+vwntt.cvr" || lk.pc[1] !== 2 || lk.pc[2] !== false || lk.pc[3] !== 8 || lk.podFace) bad.push("pod candidate " + JSON.stringify(lk.pc));
      if (lk.col !== "#ffff00") bad.push("slot colour " + lk.col);
      if (!/tracks \+ hull candidate \(vgmt\.cvr \+ vwntt\.cvr\) is shown in F9 but not drawn/.test(un.pod.detail || "")) bad.push("pod why " + JSON.stringify(un.pod));
      if (!un.zc || !un.zc[2] || un.scout.source !== "zip" || !/vi\.cvr$/i.test(un.scout.file || "") || !/3 part\(s\)/.test(un.scout.detail || "") || !/no other model added/.test(un.scout.detail || "")) bad.push("scout not from the composed model " + JSON.stringify([un.scout, un.zc]));
      if (!un.drew.length) bad.push("the scout render was not drawn on the map");
      // v0.23.6: two of the three parts are flags 10 with every jump group closed by a stop that the group
      // counts and the header total does not (v0.23.5 refused the last group); drawn voxels equal the header
      // exactly; the legs only join the body in animation frame 1, so frame 1 is chosen and every part touches
      if (!un.rs || !un.rs.ok || un.rs.parts !== 3 || un.rs.way === "raw" || !(un.rs.unique >= 0.99) || !(un.rs.box[1] >= 26) || !(un.rs.stops > 0) || un.rs.voxels !== un.rs.expected
        || un.rs.skip !== 0 || !un.rs.flags.includes(10) || un.rs.frame !== 1 || un.rs.touch !== 1) bad.push("composition " + JSON.stringify(un.rs));
      if (!un.verdict || !/^MODEL: drawn from vi\.cvr \(3 parts/.test(un.verdict.scout) || !/^OURS: no model is confirmed/.test(un.verdict.pod) || !/^UNITS scout=MODEL/.test(un.units) || !/6 rendered, 0 failed to decode/.test(un.units)) bad.push("F9 verdict " + JSON.stringify([un.verdict, un.units]));
      const raw = un.rs && un.rs.ways.find((w) => w[0] === "raw");
      if (!raw || !(raw[1] < 0.8) || raw[3] || raw[4] || un.rs.ways.length !== 6 || !un.rs.ways.every((w) => w[2]) || !un.rs.ways.some((w) => w[4])) bad.push("placement ways " + JSON.stringify(un.rs && un.rs.ways));
      if (un.podZip || un.pod.source !== "own" || !/no model is confirmed as the settler pod/.test(un.pod.detail || "") || !un.mapping || un.mapping.pod.file !== null) bad.push("pod must stay ours " + JSON.stringify([un.pod, un.mapping]));
      if (!un.mapping || !/vi\.cvr$/.test(un.mapping.scout.file || "") || /vpt/.test(JSON.stringify(un.scout))) bad.push("decoy or mapping " + JSON.stringify(un.mapping));
      if (!un.stills.includes("unit_sm.pcx:full picture (a popup illustration, not a map sprite)")) bad.push("still verdicts " + JSON.stringify(un.stills));
      if (!un.fam || !un.fam["INFANTRY.MAX"] || !un.fam["PROBE.MAX"] || !un.fam["COLONY_CAPSULE.MAX"] || !Object.values(un.fam).flat().filter((x) => x[0] !== "infantry.cvr").every((x) => x[1] && x[2])
        || !un.gdec || un.gdec[0] !== 6 || un.gdec[1].length || un.gdec[2] !== 6 || un.gdec[3] !== 0 || un.gdec[4] !== 6 || JSON.stringify(un.gdec[5]) !== "[]" || un.gdec[6] !== 0 || !un.kinds || un.kinds[0] !== 7) bad.push("gallery " + JSON.stringify([un.fam, un.gdec, un.kinds]));
      if (!un.proof || un.proof[0] !== "acolpod.cvr" || !un.proof[1] || un.proof[2] !== un.proof[3] || un.mod.source !== "zip") bad.push("proof render " + JSON.stringify([un.proof, un.mod]));
      if (errs.length) bad.push("page errors " + errs.join("; "));
      if (bad.length) throw new Error(bad.join(" | "));
      console.log(`${name} v0.23.1 real-shaped zip (map-file Quick Start above the console, drag/wheel/click, no text selection, unverified interface regions unused, portraits not logo/base, v0.23.4 units: scout composed from the confirmed three-part model with flags-10 closing-stop parts at its joined animation frame, F9 UNITS verdict, probe decoy refused, pod stays ours, v0.23.7 8 facings from the last step, tile-sized scout, pod candidate in F9 only, slot colour, F9 gallery by family with decode check, popup picture and structure cell rejected, v0.23.8 portrait boxes exact with the 49x77 mark skipped, shared load, no latch on early or failed reads, stale drop, root-pack fallback, latch after 3 tries): ok`);
    } catch (e) { failed++; console.error(`${name} v0.23.1 real-shaped zip: FAIL ${(bad.length && !e.message.startsWith(bad[0]) ? bad.join(" | ") + " | " : "") + e.message}`); }
    await ctx.close();
  }
  { // file:// open, first Quick Start (defaults), End turn
    const ctx = await newCtx(browser); const page = await ctx.newPage();
    try {
      await page.goto("file://" + path.join(ac, "index.html") + "?mapseed=7919");
      await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
      await pick(page, 1, SCR.LANDING); await page.click("#pfOk"); await inGame(page);
      await page.click("#endTurnBtn");
      if (await page.textContent("#turn") !== "2") throw new Error("turn");
      if (await page.getAttribute("#mapCard", "data-hash") !== mapHash(7919, 2)) throw new Error("file:// map hash");
      const exit = await page.evaluate(() => new URL("../", location.href).href);
      if (!exit.endsWith("/colony4x-publish/") && !exit.endsWith("/")) throw new Error("exit target " + exit);
      console.log(`${name} file://: ok`);
    } catch (e) { failed++; console.error(`${name} file://: FAIL ${e.message}`); }
    await ctx.close();
  }
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
