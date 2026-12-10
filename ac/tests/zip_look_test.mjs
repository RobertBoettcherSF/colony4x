// v0.24.5-v0.24.8 browser check (dev only) for the zip-mode map look: with a data zip the map is one lifted surface (each
// tile's corners at the height of the ground there, every half tile lit by its own slope) and the shore cells of
// texture.pcx lie along every coast on the land side; growth tiles take the sheet's growth cell that matches their
// growth neighbours (v0.24.6); bases show the faction file's picture for their size (v0.24.7); on a wide window
// the console's M/I column sits at the right edge of the second status panel (v0.24.8); with the built-in art the map keeps its raised diamonds.
// v0.29.7: the faction grid is the expansion-file layout (a wider framed label box right of it, an emblem top right); the
// emblem must never be drawn, and an in-page check reads three invented layouts (no grid: none, the base keeps our cluster).
// Uses a SYNTHETIC zip only: tools/make_synth_art.py writes made-up sheets in the expected layout (bright yellow
// invented sand in the shore cells); no third-party bytes. WebKit (GTK MiniBrowser), Firefox, Chromium.
// usage: node tests/zip_look_test.mjs [webkit|firefox|chromium ...]
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const pw = await import("playwright-core");
const ac = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(path.join(ac, "obj"), { recursive: true });
const zipPath = path.join(ac, "obj", "synthetic-look.zip");
const seaZipPath = path.join(ac, "obj", "synthetic-sea.zip");   // v0.30.2: the same zip, its faction file made a sea people (the aquatic rule)
execFileSync("python3", ["-c", `
import sys, zipfile
sys.path.insert(0, ${JSON.stringify(path.join(ac, "tools"))})
import make_synth_art
top = "Game Data Folder/"
import io
buf = io.BytesIO()
with zipfile.ZipFile(buf, "w") as t:
    make_synth_art.add_to_zip(t, top)
with zipfile.ZipFile(${JSON.stringify(zipPath)}, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr(top + "AlphaX.TXT", open(${JSON.stringify(path.join(ac, "tests/fixtures/sample-rules.txt"))}, "rb").read())
    z.writestr(top + "TERRANX.EXE", b"MZ synthetic stand-in")
    z.writestr(top + "FIRSTONE.TXT", open(${JSON.stringify(path.join(ac, "tests/fixtures/sample-faction.txt"))}, "rb").read())
    # no base sheet here: bases come from the faction file's framed grid (v0.24.7)
    with zipfile.ZipFile(buf) as t:
        for n in t.namelist():
            if n not in (top + "bases.pcx", top + "firstone.pcx"):
                z.writestr(n, t.read(n))
    # v0.29.7: the grid in the expansion-file layout (a wider framed label box right of it, an emblem top right)
    z.writestr(top + "firstone.pcx", make_synth_art.faction_pcx_framed_label())
# v0.30.2: the same zip with the faction file's rule line ending in the aquatic rule
src = open(${JSON.stringify(path.join(ac, "tests/fixtures/sample-faction.txt"))}, "rb").read().decode()
assert "FACILITY, 8, UNIT" in src
sea_src = src.replace("FACILITY, 8, UNIT", "FACILITY, 8, AQUATIC, 0, UNIT")
with zipfile.ZipFile(${JSON.stringify(zipPath)}) as a, zipfile.ZipFile(${JSON.stringify(seaZipPath)}, "w", zipfile.ZIP_DEFLATED) as b:
    for n in a.namelist():
        b.writestr(n, sea_src.encode() if n.endswith("FIRSTONE.TXT") else a.read(n))
`]);
// v0.29.7: fourteen invented faction files (seven plain grids, seven with the expansion-style label box) and one
// without a grid, for the in-page land and sea check (base64)
const fx = JSON.parse(execFileSync("python3", ["-c", `
import sys, json, base64
sys.path.insert(0, ${JSON.stringify(path.join(ac, "tools"))})
import make_synth_art as m
print(json.dumps({k: base64.b64encode(v).decode() for k, v in m.faction_set().items()}))
`], { maxBuffer: 64 << 20 }).toString());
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
// the shore cells of the synthetic sheet (columns 13-16 of row 0: x = 1 + 57c, y = 1)
const SHORE_X = [742, 799, 856, 913];
let failed = 0;
async function start(page, zip, zipFile = zipPath) {
  await page.goto(base + "?mapseed=" + 1 /* v0.29.6: was 7919, whose new landing shows almost no shore on screen (21 sand px) */);
  await page.waitForFunction(() => typeof ada !== "undefined" && ada && document.querySelectorAll("#menuItems button").length === 7, null, { timeout: 30000 });
  if (zip) {
    await page.setInputFiles("#zipInput", zipFile);
    await page.waitForFunction(() => !importing && zipIndex, null, { timeout: 60000 });
  }
  await page.click('#menuItems button[data-item="1"]');
  await page.waitForFunction(() => ada.ac_flow_screen() === 10, null, { timeout: 30000 });
  await page.click("#pfOk");
  await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden, null, { timeout: 60000 });
  await page.waitForTimeout(600);
  return page.evaluate(() => { paint(); const c = document.getElementById("mapCanvas"), g = c.getContext("2d"), px = g.getImageData(0, 0, c.width, c.height).data;
    let sand = 0; for (let k = 0; k < px.length; k += 4) if (px[k] > 225 && px[k + 1] > 150 && px[k + 1] < 235 && px[k + 2] < 60) sand++;
    // seams: a near-black pixel with drawn ground 3 px to its left and right (or above and below)
    const W = c.width, H = c.height, lum = (x, y) => { const k = (y * W + x) * 4; return px[k] + px[k + 1] + px[k + 2]; };
    let drawn = 0, seam = 0;
    for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { const v = lum(x, y); if (v >= 18) { drawn++; continue; }
      if ((lum(x - 3, y) > 200 && lum(x + 3, y) > 200) || (lum(x, y - 3) > 200 && lum(x, y + 3) > 200)) { seam++; if (seam % 40 === 0) (window.__seams = window.__seams || []).push([x, y]); } }
    const dark = drawn ? seam / drawn : 1;
    // growth: which cell (and turn) each growth tile on land took, by its growth neighbours
    const gr = { tiles: 0, picks: 0, dense: [], lone: [], facing: 0, facing_ok: 0, used: 0 };
    if (typeof fungusPick === "function" && typeof fungusArt !== "undefined" && fungusArt) {
      const d = mapData, used = new Set();
      for (let i = 0; i < d.level.length; i++) {
        if (!(d.feat[i] & F_FUNGUS) || d.level[i] < 0) continue;
        gr.tiles++;
        const p = fungusPick(i); if (!p) continue;
        gr.picks++; used.add(p.cell + "." + p.rot);
        const cell = fungusArt.land.cells[p.cell], cov = (s) => cell.side[(s - p.rot + 4) % 4];   // coverage on the tile's side s after the turn
        if (p.n8 === 8) gr.dense.push(cell.all); else if (p.n8 === 0) gr.lone.push(cell.all);
        const sides = p.want.reduce((a, b) => a + b, 0);
        if (sides === 1) { const s = p.want.indexOf(1); gr.facing++; if (cov(s) + 0.05 >= cov((s + 2) % 4)) gr.facing_ok++; }
      }
      gr.used = used.size;
    }
    // bases: which picture each drawn base took, and its colour on screen (columns 160-163 of the invented grid)
    const bl = acPlay().base_look || {}, me = ada.ac_player_slot(), mine = listBases().filter((b) => b.faction === me);
    const colour = (rgb) => { let n = 0; for (let k = 0; k < px.length; k += 4) if (Math.abs(px[k] - rgb[0]) + Math.abs(px[k + 1] - rgb[1]) + Math.abs(px[k + 2] - rgb[2]) < 6) n++; return n; };
    const art = spriteArt.bases[factionKind(me)], bs = { look: mine.map((b) => bl[b.id] || null), sizes: mine.map((b) => b.size),
      grades: art && art.grades ? { rows: art.grades.rows, cols: art.grades.cols } : null, steps: typeof baseGrade === "function" ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((z) => baseGrade(z, 4)) : null,
      px: [[230, 40, 40], [40, 230, 40], [40, 40, 230], [230, 230, 140]].map(colour), emblem: colour([250, 200, 0]) };
    // console (v0.24.8): on a wide window M/I sit at the right edge of the second status panel, and the
    // stretched rail between the bar's centre and right pieces does not cover them
    const ca = typeof consoleArt !== "undefined" && consoleArt ? consoleArt : {}, pn = (n) => (ca.panels || []).find((q) => q.panel === n);
    const gap = (ca.pieces || []).find((q) => q.piece === "right gap"), mb = document.getElementById("conM").getBoundingClientRect(), cb = document.getElementById("conArt").getBoundingClientRect();
    const con = { s2: pn("status 2") || null, mi: pn("M/I") || null, gap: gap ? [gap.dest_x, gap.dest_w] : null, m: Math.round(mb.left - cb.left) };
    return { look: acPlay().look, mode: artMode, sand, dark, picks: texPicks.coast || null, at: window.__seams, gr, bs, con }; });
}
for (const name of names) {
  let checks = 0;
  const bad = [];
  const need = (ok, what) => { checks++; if (!ok) bad.push(what); };
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const errs = [];
  try {
    for (const zip of [false, true, "sea"]) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); } catch (e) { /* no storage */ } });
      const page = await ctx.newPage();
      page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
      if (zip === "sea") {
        // v0.30.2: a sea people (the aquatic rule in the faction file) starts on the water: sea pods and a sea scout, no land unit, the
        // first base founded at once from the sea pod stands on the sea; F9's base list names the start; a game without the rule has none
        await page.goto(base + "?mapseed=1");
        await page.waitForFunction(() => typeof ada !== "undefined" && ada && document.querySelectorAll("#menuItems button").length === 7, null, { timeout: 30000 });
        await page.setInputFiles("#zipInput", seaZipPath);
        await page.waitForFunction(() => !importing && zipIndex, null, { timeout: 60000 });
        await page.click('#menuItems button[data-item="1"]');
        await page.waitForFunction(() => ada.ac_flow_screen() === 10, null, { timeout: 30000 });
        await page.click("#pfOk");
        await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden, null, { timeout: 60000 });
        await page.waitForTimeout(600);
        const sr = await page.evaluate(() => {
          const me = ada.ac_player_slot(), mine = listBases().filter((b) => b.faction === me), us = listUnits().filter((u) => u.alive && u.faction === me);
          const rep = baseListReport(), st = (rep.sea_start || []).find((q) => q.side === me) || null;
          const row = mine.length ? ada.ac_base(1, 42) : -1;
          const first = listBases().find((b) => b.faction === me);
          return { bases: mine.length, sea_base: first ? ada.ac_base(first.id, 42) : -1, kinds: us.map((u) => u.kind).sort((a, b) => a - b), start: st, names: [kindName(15), kindName(16)],
                   scouts: rep.sea_scouts_by_side ? rep.sea_scouts_by_side[me] : -1, row };
        });
        console.log(`${name}: sea start ${JSON.stringify(sr)}`);
        need(sr.bases === 1 && sr.sea_base === 1, "sea: the first base is not on the sea " + JSON.stringify(sr));
        need(sr.kinds.length >= 1 && sr.kinds.includes(16) && !sr.kinds.includes(0) && !sr.kinds.includes(1), "sea: the start units are not sea units " + JSON.stringify(sr.kinds));
        need(sr.start && sr.start.result === 0 && sr.start.x >= 0, "sea: F9 has no sea start for the side " + JSON.stringify(sr.start));
        need(sr.scouts === 1, "sea: F9 counts " + sr.scouts + " sea scouts, want 1");
        need(sr.names[0] === "Sea Pod" && sr.names[1] === "Sea Scout", "sea: unit names " + JSON.stringify(sr.names));
        await ctx.close();
        continue;
      }
      const r = await start(page, zip);
      if (process.env.LOOK_SHOT) await page.screenshot({ path: process.env.LOOK_SHOT + "-" + name + (zip ? "-zip" : "-builtin") + ".png" });
      const tag = zip ? "zip" : "built-in";
      need(r.look && (await page.evaluate(() => baseListReport().sea_start.length)) === 0, tag + ": a side started at sea without the aquatic rule");
      need(r.look && typeof r.look === "object", tag + ": acPlay().look missing");
      if (!r.look) { await ctx.close(); continue; }
      if (!zip) {
        need(r.mode !== "zip", "built-in: art mode is " + r.mode);
        need(r.look.relief === "raised diamonds", "built-in: relief is " + r.look.relief);
        need(r.look.tris === 0 && r.look.coast_edges === 0 && r.look.coast_corners === 0, "built-in: surface or shore pieces drawn " + JSON.stringify(r.look));
        need(r.sand === 0, "built-in: synthetic sand on screen (" + r.sand + " px)");
        need(r.bs.look.every((x) => x === null) && r.bs.px.every((n) => n === 0), "built-in: graded base pictures " + JSON.stringify(r.bs));
      } else {
        need(r.mode === "zip", "zip: art mode is " + r.mode);
        need(r.look.relief === "surface", "zip: relief is " + r.look.relief);
        need(r.look.tris > 40, "zip: only " + r.look.tris + " surface triangles");
        need(r.look.coast_edges > 0, "zip: no shore sides drawn " + JSON.stringify(r.look));
        const picks = Object.values(r.picks || {});
        need(picks.length > 0, "zip: no shore cell picked");
        need(picks.every((p) => SHORE_X.includes(p.rect[0]) && p.rect[1] === 1 && /checked \(overlay\)/.test(p.why)), "zip: shore cells " + JSON.stringify(picks));
        need(r.sand > 200, "zip: synthetic sand not on screen (" + r.sand + " px)");
        need(r.dark < 0.002, "zip: seams in the surface (" + (r.dark * 100).toFixed(2) + "% of drawn pixels, e.g. " + JSON.stringify(r.at) + ")");
        const g = r.look.growth || {}, gr = r.gr, avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
        need(g.source === "sheet cells by neighbours" && g.land_cells === 15, "zip: growth cells " + JSON.stringify(g));
        need(gr.tiles > 0 && gr.picks === gr.tiles, "zip: growth tiles " + gr.picks + " picked of " + gr.tiles);
        need(gr.used >= 4, "zip: only " + gr.used + " growth cells and turns in use");
        need(!gr.dense.length || !gr.lone.length || avg(gr.dense) > avg(gr.lone) + 0.2, "zip: growth inside a field is not denser than a lone patch " + JSON.stringify([avg(gr.dense), avg(gr.lone)]));
        need(gr.dense.length + gr.lone.length > 0, "zip: no growth tile inside a field or alone");
        need(gr.facing === 0 || gr.facing_ok === gr.facing, "zip: rim growth faces away from its field (" + gr.facing_ok + " of " + gr.facing + ")");
        console.log(`${name}: growth ${gr.tiles} tiles, ${gr.used} cells and turns, dense ${avg(gr.dense).toFixed(2)} (${gr.dense.length}), lone ${avg(gr.lone).toFixed(2)} (${gr.lone.length}), facing ${gr.facing_ok}/${gr.facing}`);
        const cn = r.con;
        need(cn.s2 && cn.mi && cn.gap, "zip: console panels or rail gap missing " + JSON.stringify(cn));
        if (cn.s2 && cn.mi && cn.gap) {
          const s2r = cn.s2.x + cn.s2.w;
          need(cn.mi.x >= s2r && cn.mi.x - s2r <= 8, "zip: M/I not at the right edge of the second status panel " + JSON.stringify(cn));
          need(cn.gap[0] >= cn.mi.x + cn.mi.w && cn.gap[0] >= s2r, "zip: the stretched rail covers the status panel or M/I " + JSON.stringify(cn));
          need(cn.m >= cn.mi.x - 2 && cn.m <= cn.mi.x + cn.mi.w, "zip: the M button is not in the M/I column " + JSON.stringify(cn));
        }
        const bs = r.bs;
        need(bs.grades && bs.grades.rows >= 4 && bs.grades.cols === 4, "zip: base grid " + JSON.stringify(bs.grades));
        need(bs.emblem === 0, "zip: the faction emblem is drawn on the map (" + bs.emblem + " px)");
        // v0.29.7: the page's base art for each of the fourteen invented faction files: 4 columns, the land row's
        // pictures by size in the land colours and the sea row's in the sea colours, never the emblem; a file without
        // a grid gives none (the base keeps our building cluster)
        const gq = await page.evaluate((fx) => Object.fromEntries(Object.entries(fx).map(([k, b64]) => {
          if (typeof baseArtFrom !== "function") return [k, "no baseArtFrom"];
          const a = baseArtFrom(decodePcx(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))), k + ".pcx");
          if (!a) return [k, null];
          const mid = (im) => { const d = im.getContext("2d").getImageData(im.width >> 1, im.height >> 1, 1, 1).data; return [d[0], d[1], d[2]].join(","); };
          const row = (set) => set.map((c) => c.pic.w + "x" + c.pic.h + "@" + mid(c.image));
          return [k, { cols: a.grades.cols, has_sea: a.grades.has_sea, land: row(a.grades.land), sea: row(a.grades.sea) }];
        })), fx);
        const LAND = ["230,40,40", "40,230,40", "40,40,230", "230,230,140"], SEA = ["200,90,20", "20,200,90", "90,20,200", "200,200,200"];
        for (const k of Object.keys(gq).filter((n) => n !== "nogrid")) {
          const q = gq[k], f = +k.slice(-1), want = (cs) => [0, 1, 2, 3].map((c) => (24 + 16 * c + 2 * f) + "x" + (18 + 12 * c + f) + "@" + cs[c]).join();
          need(q && q.cols === 4 && q.has_sea && q.land.join() === want(LAND) && q.sea.join() === want(SEA), "zip: faction " + k + " land and sea pictures " + JSON.stringify(q));
        }
        need(Object.keys(gq).length === 15, "zip: " + Object.keys(gq).length + " invented faction files read, want 15");
        need(gq.nogrid === null, "zip: a file without a base grid gave base art " + JSON.stringify(gq.nogrid));
        // the drawn base on a sea tile: the sea row's size-1 picture, no land picture, no emblem
        const sea = await page.evaluate(() => {
          const me = ada.ac_player_slot(), b = listBases().find((q) => q.faction === me), i = ada_index(b.x, b.y), was = mapData.level[i];
          mapData.level[i] = -1; paint();
          const c = document.getElementById("mapCanvas"), px = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
          const colour = (rgb) => { let n = 0; for (let k = 0; k < px.length; k += 4) if (Math.abs(px[k] - rgb[0]) + Math.abs(px[k + 1] - rgb[1]) + Math.abs(px[k + 2] - rgb[2]) < 6) n++; return n; };
          const look = (acPlay().base_look || {})[b.id] || null;
          mapData.level[i] = was; paint();
          return { look, sea1: colour([200, 90, 20]), land1: colour([230, 40, 40]), emblem: colour([250, 200, 0]) };
        });
        need(sea.look && sea.look.sea && sea.look.step === 0 && sea.sea1 > 30 && sea.land1 === 0 && sea.emblem === 0, "zip: a base at sea does not show the sea row's picture " + JSON.stringify(sea));
        console.log(`${name}: sea base ${JSON.stringify(sea)}`);
        console.log(`${name}: base grids ${JSON.stringify(gq)}`);
        need(JSON.stringify(bs.steps) === JSON.stringify([0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3]), "zip: base size steps " + JSON.stringify(bs.steps));
        need(bs.look.length === 1 && bs.look[0] && bs.look[0].step === 0 && bs.look[0].size === 1 && !bs.look[0].sea, "zip: first base picture " + JSON.stringify(bs));
        need(bs.px[0] > 30 && bs.px[1] + bs.px[2] + bs.px[3] === 0, "zip: the size-1 picture is not the one on screen " + JSON.stringify(bs.px));
        console.log(`${name}: bases ${JSON.stringify(bs.look)}, on screen ${JSON.stringify(bs.px)}`);
        console.log(`${name}: zip look ${JSON.stringify(r.look.tris)} triangles, ${r.look.coast_edges} shore sides, ${r.look.coast_corners} shore corners, ${r.sand} sand px, ${(r.dark * 100).toFixed(2)}% seams`);
      }
      await ctx.close();
    }
    need(errs.length === 0, "page errors: " + errs.join(" | "));
  } catch (e) { bad.push("exception: " + (e && e.message ? e.message.split("\n")[0] : e)); }
  await browser.close();
  if (bad.length) { failed++; console.log(`${name}: FAIL (${bad.length} of ${checks} checks)\n  - ` + bad.join("\n  - ")); }
  else console.log(`${name}: ok (${checks} checks)`);
}
server.close();
process.exit(failed ? 1 : 0);
