// v0.24.0 browser check (dev only) for moving units: every numpad direction (Num Lock on and off), a drag
// and drop, a refused drag, a refused numpad step, and click-to-move still working. WebKit (GTK MiniBrowser),
// Firefox, Chromium, one after the other. Built-in data only (no zip, nothing private). Starts with "found the first base by hand" on (v0.24.1), so the pod waits as these checks expect.
// usage: node tests/moves_browser_test.mjs [webkit|firefox|chromium ...]
//   C4X_SHOTS=/some/private/dir  also saves a shot of a drag in progress and of a refused move
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const pw = await import("playwright-core");
const ac = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shots = process.env.C4X_SHOTS || "";
if (shots) mkdirSync(shots, { recursive: true });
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
// Written out here, not read from the page: key, the step it must make, the key Num Lock off sends, the opposite key
const KEYS = [["Numpad8", 0, -2, "ArrowUp", "Numpad2"], ["Numpad9", 1, -1, "PageUp", "Numpad1"], ["Numpad6", 2, 0, "ArrowRight", "Numpad4"], ["Numpad3", 1, 1, "PageDown", "Numpad7"],
  ["Numpad2", 0, 2, "ArrowDown", "Numpad8"], ["Numpad1", -1, 1, "End", "Numpad9"], ["Numpad4", -2, 0, "ArrowLeft", "Numpad6"], ["Numpad7", -1, -1, "Home", "Numpad3"]];
const OFF = Object.fromEntries(KEYS.map((k) => [k[0], k[3]])), STEP = Object.fromEntries(KEYS.map((k) => [k[0], [k[1], k[2]]]));
const WORDS = { en: ["Not land: cannot go there", "Too far: one tile per move", "No moves left this turn"], de: ["Kein Land: dorthin geht es nicht", "Zu weit: ein Feld pro Zug", "Keine Bewegung mehr in dieser Runde"],
  es: ["No es tierra: no se puede ir", "Demasiado lejos: una casilla por movimiento", "Sin movimientos este turno"], fr: ["Pas de terre : impossible d'y aller", "Trop loin : une case par mouvement", "Plus de mouvement ce tour"] };
let failed = 0;
for (const name of names) {
  const browser = await pw[name].launch(exe[name] ? { executablePath: exe[name] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("ac.intro", "off"); localStorage.setItem("ac.foundhand", "1"); localStorage.setItem("ac.autoend", "off"); localStorage.removeItem("ac.lang"); } catch (e) { /* no storage */ } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!pageNoise.test(String(e))) errs.push(String(e)); });
  const bad = [];
  const need = (ok, what) => { if (!ok) bad.push(what); };
  const SC = { TITLE: 0, LANDING: 10, GAME: 11 };
  async function start(seed) {
    await page.goto(base + "?mapseed=" + seed);
    await page.waitForFunction(() => typeof window.acReport === "function" && ada && document.querySelectorAll("#menuItems button").length === 7);
    await page.evaluate(() => { localStorage.removeItem("ac.setup"); localStorage.removeItem("ac.player"); localStorage.removeItem("ac.facnames"); ada.ac_flow_reset(0); ada.ac_flow_reset(1); renderFlow(); });
    await page.click('#menuItems button[data-item="1"]');
    await page.waitForFunction((s) => ada.ac_flow_screen() === s, SC.LANDING, { timeout: 15000 });
    await page.click("#pfOk");
    await page.waitForFunction(() => !entering && ada.ac_flow_screen() === 11 && !document.getElementById("game").hidden && document.getElementById("mapCard").dataset.hash, null, { timeout: 20000 });
    await page.locator("#mapCanvas").focus();
  }
  const mine = () => page.evaluate(() => { const p = acPlay(); return { turn: p.turn, sel: p.sel, hash: p.hash, actions: ada.ac_log_count(), units: p.units.filter((u) => u.alive && u.faction === p.player).map((u) => ({ id: u.id, kind: u.kind, x: u.x, y: u.y, moves: u.moves })) }; });
  const unit = async (id) => (await mine()).units.find((u) => u.id === id);
  const cam = () => page.evaluate(() => acMap().cam.join(","));
  const endTurn = async () => { const t0 = (await mine()).turn; await page.click("#endTurnBtn"); await page.waitForFunction((t) => acPlay().turn === t + 1, t0, { timeout: 8000 }); };
  const centreOf = async (x, y) => { const [sx, sy] = await page.evaluate(([x, y]) => acMap().tileScreen(x, y), [x, y]); const r = await page.evaluate(() => { const b = mapCanvas.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; }); return [r.x + sx, r.y + sy]; };
  const note = () => page.evaluate(() => { const e = document.getElementById("moveNote"); return e.hidden ? null : { text: e.textContent, key: e.dataset.key, left: e.style.left, top: e.style.top }; });
  const moves = () => page.evaluate(() => acReport("", "moves").custom.input_moves);
  const lastMove = async () => { const m = await moves(); return m.moves[m.moves.length - 1]; };
  // v0.28.3 (test only): the note hides itself about 2.3 s after it shows; the wait is 10 s and a timeout names which call it was
  let noteCalls = 0;
  const noteGone = async () => {
    const n = ++noteCalls;
    try { await page.waitForFunction(() => document.getElementById("moveNote").hidden, null, { timeout: 10000 }); }
    catch (e) { throw new Error("noteGone call " + n + " timed out after 10 s (the move note stayed shown): " + String(e).split("\n")[0]); }
  };
  const pressOff = (code) => page.evaluate(([code, key]) => { const t = document.activeElement || document.body; return !t.dispatchEvent(new KeyboardEvent("keydown", { code, key, bubbles: true, cancelable: true })); }, [code, OFF[code]]);   // true: the page called preventDefault
  // v0.24.3: after a move the next unit with moves is selected by itself; these tests steer one unit, so they select it again
  const pick = (id) => page.evaluate((id) => { selUnit = id; }, id);
  async function dragTo(from, to, hold) {
    const [fx, fy] = await centreOf(...from), [tx, ty] = await centreOf(...to);
    await page.mouse.move(fx, fy); await page.mouse.down(); await page.mouse.move((fx + tx) / 2, (fy + ty) / 2, { steps: 6 }); await page.mouse.move(tx, ty, { steps: 6 });
    if (hold) await hold(); await page.mouse.up();
  }
  let seedA = 0, seedB = 0;
  try {
    // ---------- open land around the scout (v0.25.6: landings moved, so the first seed of a list that has it) ----------
    const landAround = (u) => page.evaluate((u) => [[0, -2], [1, -1], [2, 0], [1, 1], [0, 2], [-1, 1], [-2, 0], [-1, -1]].map(([dx, dy]) => { const i = ada_index(u.x + dx, u.y + dy); return i >= 0 && mapData.level[i] >= 0 && ada.ac_growth(i) !== 1 && ada.ac_terrain(mapData.x[i], mapData.y[i]) === 0; }), u);   // v0.29.6: and plain ground, no growth, rock, river or road (the new landings are not on such ground by luck: a step must cost one move)
    let s;
    for (const sd of [7919, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]) {   // v0.29.6: more seeds to try, the new landings are rarely on plain ground all round
      await start(sd); s = await mine();
      if ((await landAround(s.units.find((u) => u.kind === 1))).every(Boolean)) { seedA = sd; break; }
    }
    const pod0 = s.units.find((u) => u.kind === 0), sc0 = s.units.find((u) => u.kind === 1);
    need(pod0 && sc0 && pod0.moves === 1 && sc0.moves === 1, "start units " + JSON.stringify(s.units));
    const around = await page.evaluate((u) => [[0, -2], [1, -1], [2, 0], [1, 1], [0, 2], [-1, 1], [-2, 0], [-1, -1]].map(([dx, dy]) => { const i = ada_index(u.x + dx, u.y + dy); return i >= 0 && mapData.level[i] >= 0 && ada.ac_growth(i) !== 1 && ada.ac_terrain(mapData.x[i], mapData.y[i]) === 0; }), sc0);
    need(around.every(Boolean), "the scout is not surrounded by land: " + JSON.stringify(around));
    // select the scout by a real click on its tile
    let [cx, cy] = await centreOf(sc0.x, sc0.y);
    await page.mouse.click(cx, cy);
    need((await mine()).sel === sc0.id, "click did not select the scout");
    // --- every numpad direction: out with the real key (Num Lock on), back with the opposite key as Num Lock off sends it
    let n = 0;
    for (const [code, dx, dy, , back] of KEYS) {
      const u0 = await unit(sc0.id); await pick(sc0.id);
      await page.keyboard.press(code);
      const u1 = await unit(sc0.id);
      need(u1 && u1.x === u0.x + dx && u1.y === u0.y + dy && u1.moves === 0, `${code} (Num Lock on): ${JSON.stringify(u0)} -> ${JSON.stringify(u1)}, want step ${dx},${dy}`);
      if (n === 0) {   // a second order in the same turn: the page says there are no moves left and moves nothing
        await pick(sc0.id); await page.keyboard.press("Numpad8"); const u1b = await unit(sc0.id), nt = await note(), lm = await lastMove();
        need(u1b.x === u1.x && u1b.y === u1.y, "a second numpad step in the same turn moved the unit");
        need(nt && nt.key === "mv_no_moves" && nt.text === WORDS.en[2], "no-moves note " + JSON.stringify(nt));
        need(lm && lm.source === "numpad" && lm.ok === false && lm.action === null && lm.reason === "mv_no_moves", "no-moves entry " + JSON.stringify(lm));
      }
      await endTurn();
      await pick(sc0.id); const prevented = await pressOff(back);   // Num Lock off: the key arrives as ArrowDown, End, ...
      const u2 = await unit(sc0.id);
      need(prevented, `${back} (Num Lock off, key ${OFF[back]}) was not taken by the page`);
      need(u2.x === u0.x && u2.y === u0.y, `${back} (Num Lock off): ${JSON.stringify(u1)} -> ${JSON.stringify(u2)}, want back at ${u0.x},${u0.y}`);
      await endTurn(); n++;
    }
    need((await unit(pod0.id)).x === pod0.x, "the pod moved without being selected");
    const hist = await moves();
    need(hist.by_source.numpad >= 17 && hist.moves.filter((m) => m.source === "numpad" && m.ok).length === 16, "numpad history " + JSON.stringify(hist.by_source) + " ok=" + hist.moves.filter((m) => m.source === "numpad" && m.ok).length);
    // each logged move points at its entry in the action log
    const rep = await page.evaluate(() => { const r = acReport("", "moves"); return { log: r.action_log, mv: r.custom.input_moves.moves, summary: r.custom.summary.join("\n") }; });
    for (const m of rep.mv.filter((m) => m.action)) { const a = rep.log[m.action - 1]; if (!a || a.code !== 2 || a.a !== m.unit || a.b !== m.to[0] || a.c !== m.to[1] || a.result !== m.result) { bad.push("action log entry for " + JSON.stringify(m) + " is " + JSON.stringify(a)); break; } }
    need(/MOVES click=\d+ drag=\d+ numpad=\d+ refused=\d+/.test(rep.summary), "F9 summary has no MOVES line");

    // --- numpad 5, other keys, and typing in a field do nothing
    const a0 = (await mine()).actions;
    await page.keyboard.press("Numpad5"); await page.keyboard.press("Digit8");
    need((await mine()).actions === a0, "Numpad5 or the digit row acted");
    await page.evaluate(() => { const i = document.createElement("input"); i.id = "tmpField"; document.body.appendChild(i); i.focus(); });
    await page.keyboard.press("Numpad6");
    need((await mine()).actions === a0, "a numpad key typed into a field moved a unit");
    await page.evaluate(() => { document.getElementById("tmpField").remove(); document.getElementById("mapCanvas").focus(); });

    // --- drag and drop: the scout is at its first place again, turn has its move
    await noteGone();   // the note of the second numpad order above
    let u = await unit(sc0.id);
    const camBefore = await cam();
    await dragTo([u.x, u.y], [u.x + 2, u.y], async () => {
      const dg = await page.evaluate(() => acMap().drag), want = await page.evaluate(([x, y]) => ada_index(x, y), [u.x + 2, u.y]);
      need(dg && dg.id === sc0.id && dg.tile === want && dg.refusal === null, "drag in progress " + JSON.stringify(dg) + " want tile " + want);
      need(await cam() === camBefore, "the map panned while a unit was dragged");
      if (shots && name === "chromium") await page.screenshot({ path: path.join(shots, "drag-in-progress.png") });
    });
    let u2 = await unit(sc0.id);
    need(u2.x === u.x + 2 && u2.y === u.y && u2.moves === 0, "drag moved the scout " + JSON.stringify(u) + " -> " + JSON.stringify(u2));
    let lm = await lastMove();
    need(lm && lm.source === "drag" && lm.ok && lm.action > 0, "drag history " + JSON.stringify(lm));
    { const dgs = await page.evaluate(() => acMap().drag), nts = await note(); need(dgs === null && !nts, "drag state or a note stayed after a good drop: " + JSON.stringify([dgs, nts])); }
    // a second drag in the same turn: no moves left
    const a1 = (await mine()).actions;
    await dragTo([u2.x, u2.y], [u2.x + 2, u2.y]);
    const nt2 = await note(); lm = await lastMove();
    need(nt2 && nt2.text === WORDS.en[2], "no-moves note after a drag " + JSON.stringify(nt2));
    need((await unit(sc0.id)).x === u2.x && (await mine()).actions === a1, "a drag without moves left changed something");
    need(lm.source === "drag" && !lm.ok && lm.action === null, "no-moves drag history " + JSON.stringify(lm));
    await noteGone();
    await endTurn();

    // --- release on its own tile does nothing; dragging empty ground pans the map as before
    await noteGone();
    const a2 = (await mine()).actions, h2 = (await mine()).hash, m2 = (await moves()).count;
    {
      const [fx, fy] = await centreOf(u2.x, u2.y);
      await page.mouse.move(fx, fy); await page.mouse.down(); await page.mouse.move(fx + 40, fy + 10, { steps: 5 }); await page.mouse.move(fx, fy, { steps: 5 }); await page.mouse.up();
    }
    need((await mine()).actions === a2 && (await mine()).hash === h2 && (await moves()).count === m2 && !(await note()), "a release on the unit's own tile did something");
    const camP = await cam();
    { const [ux, uy] = await centreOf(u2.x, u2.y), ex = ux - 300, ey = uy - 120;   // empty ground, far from every unit
      await page.mouse.move(ex, ey); await page.mouse.down(); await page.mouse.move(ex - 60, ey - 20, { steps: 5 }); await page.mouse.up(); }
    need(await cam() !== camP, "dragging empty ground did not pan the map");
    need((await unit(sc0.id)).x === u2.x && (await mine()).actions === a2, "panning moved a unit");
    await page.evaluate(([x, y]) => centreOn(x, y), [u2.x, u2.y]);

    // --- a refused drag: two tiles away. Nothing moves (no partial move), the reason shows at the unit, the game logged the refusal
    const a3 = (await mine()).actions, before = await unit(sc0.id);
    let predicted = null;
    await dragTo([before.x, before.y], [before.x + 4, before.y], async () => { predicted = await page.evaluate(() => acMap().drag); if (shots && name === "chromium") await page.screenshot({ path: path.join(shots, "drag-refused-preview.png") }); });
    need(predicted && predicted.refusal === "mv_far", "drag preview of a far tile " + JSON.stringify(predicted));
    const after = await unit(sc0.id), nt3 = await note();
    need(after.x === before.x && after.y === before.y && after.moves === 1, "a refused drag moved or spent the unit " + JSON.stringify(after));
    need(nt3 && nt3.text === WORDS.en[1] && nt3.key === "mv_far", "refused drag note " + JSON.stringify(nt3));
    if (shots && name === "chromium") await page.screenshot({ path: path.join(shots, "move-refused-note.png") });
    lm = await lastMove();
    need(lm && lm.source === "drag" && !lm.ok && lm.result === 7 && lm.action === a3 + 1, "refused drag history " + JSON.stringify(lm));
    need((await mine()).actions === a3 + 1, "the refusal was not logged by the game");
    await noteGone();

    // --- click-to-move still works (select, then click the next tile)
    const nbs = await page.evaluate((q) => [[0, -2], [1, -1], [2, 0], [1, 1], [0, 2], [-1, 1], [-2, 0], [-1, -1]].filter(([dx, dy]) => { const i = ada_index(q.x + dx, q.y + dy); return i >= 0 && mapData.level[i] >= 0 && !(mapData.feat[i] & 2); }), before);
    need(nbs.length > 0, "no land next to the scout for the click test");
    const [ddx, ddy] = nbs[0];
    [cx, cy] = await centreOf(before.x, before.y); await page.mouse.click(cx, cy);
    [cx, cy] = await centreOf(before.x + ddx, before.y + ddy); await page.mouse.click(cx, cy);
    const moved = await unit(sc0.id); lm = await lastMove();
    need(moved.x === before.x + ddx && moved.y === before.y + ddy && moved.moves === 0, "click-to-move " + JSON.stringify(moved));
    need(lm && lm.source === "click" && lm.ok, "click history " + JSON.stringify(lm));
    await endTurn();
    // click far away: since v0.30.1 a far land tile is a go-to order, so the unit takes its first step now (one tile toward the goal) and the history says "goto"
    await page.evaluate(([x, y]) => centreOn(x, y), [moved.x, moved.y]);   // the walk may end near the edge of the view (v0.27.1)
    [cx, cy] = await centreOf(moved.x, moved.y); await page.mouse.click(cx, cy);
    const a4 = (await mine()).actions; [cx, cy] = await centreOf(moved.x + 6, moved.y); await page.mouse.click(cx, cy);
    const farU = await unit(sc0.id); lm = await lastMove();
    need(farU.x === moved.x + 2 && farU.y === moved.y && lm.source === "goto" && lm.result === 0 && (await mine()).actions === a4 + 1, "far click " + JSON.stringify(lm));
    await noteGone();
    need(errs.length === 0, "page errors " + errs.join("; "));

    // ---------- the scout has sea to its N, NE and E (v0.25.6: the first seed of a list that has it) ----------
    const seaOf = (q) => page.evaluate((q) => ["N", "NE", "E"].map((_, k) => { const [dx, dy] = [[0, -2], [1, -1], [2, 0]][k]; const i = ada_index(q.x + dx, q.y + dy); return i >= 0 && mapData.level[i] < 0; }), q);
    let sc2, seaN;
    for (const sd of [91, 93, 159, 2, 43, 65, 81]) {   // found by a search over seeds 2-500 with v0.25.6 landings
      await start(sd); s = await mine(); sc2 = s.units.find((q) => q.kind === 1); seaN = await seaOf(sc2);
      if (seaN.every(Boolean)) { seedB = sd; break; }
    }
    need(seaN.every(Boolean), "sea seed: no sea north-east of the scout " + JSON.stringify(seaN));
    [cx, cy] = await centreOf(sc2.x, sc2.y); await page.mouse.click(cx, cy);
    need((await mine()).sel === sc2.id, "sea seed: scout not selected");
    // a refused step, with Num Lock off (arrives as ArrowUp): refused by the game, nothing moves, the view does not pan
    const c2 = await cam(), a5 = (await mine()).actions;
    const taken = await pressOff("Numpad8");
    const u5 = await unit(sc2.id), nt5 = await note(); lm = await lastMove();
    need(taken, "ArrowUp from the numpad was not taken by the page");
    need(u5.x === sc2.x && u5.y === sc2.y && u5.moves === 1, "a refused numpad step moved the unit " + JSON.stringify(u5));
    need(await cam() === c2, "a refused numpad step (arrow key) panned the view");
    need(nt5 && nt5.key === "mv_sea" && nt5.text === WORDS.en[0], "sea note " + JSON.stringify(nt5));
    need((await mine()).actions === a5 + 1 && lm.source === "numpad" && lm.result === 8 && !lm.ok && lm.action === a5 + 1, "sea history " + JSON.stringify(lm));
    // the note is at the unit
    { const [ux, uy] = await centreOf(sc2.x, sc2.y); const nb = await page.locator("#moveNote").boundingBox();
      need(nb && Math.abs(nb.x + nb.width / 2 - ux) < nb.width / 2 + 40 && nb.y < uy && uy - (nb.y + nb.height) < 120, "the note is not at the unit: note " + JSON.stringify(nb) + " unit " + ux + "," + uy); }
    if (shots && name === "chromium") await page.screenshot({ path: path.join(shots, "numpad-refused-sea.png") });
    // the same words in de, es, fr
    for (const lg of ["de", "es", "fr", "en"]) {
      await page.evaluate((l) => document.querySelector(`#flags button[data-lang="${l}"]`).click(), lg);
      await page.locator("#mapCanvas").focus();
      await page.keyboard.press("Numpad9");   // NE is sea too
      const nl = await note();
      need(nl && nl.text === WORDS[lg][0], lg + " sea note " + JSON.stringify(nl));
      await page.keyboard.press("Numpad6");
      const nf = await note(); need(nf && nf.text === WORDS[lg][0], lg + " sea note (E) " + JSON.stringify(nf));
    }
    // a refused drag into the sea: predicted red, refused by the game
    await noteGone();
    const a6 = (await mine()).actions; let pr = null;
    await dragTo([sc2.x, sc2.y], [sc2.x + 2, sc2.y], async () => { pr = await page.evaluate(() => acMap().drag); if (shots && name === "chromium") await page.screenshot({ path: path.join(shots, "drag-into-sea-preview.png") }); });
    need(pr && pr.refusal === "mv_sea", "drag into the sea preview " + JSON.stringify(pr));
    lm = await lastMove(); const nd = await note();
    need(lm && lm.source === "drag" && lm.result === 8 && (await mine()).actions === a6 + 1 && (await unit(sc2.id)).x === sc2.x, "sea drag " + JSON.stringify(lm));
    need(nd && nd.key === "mv_sea", "sea drag note " + JSON.stringify(nd));
    // Escape puts a dragged unit back without a move
    const a7 = (await mine()).actions;
    { const [fx, fy] = await centreOf(sc2.x, sc2.y), [tx, ty] = await centreOf(sc2.x - 2, sc2.y);
      await page.mouse.move(fx, fy); await page.mouse.down(); await page.mouse.move(tx, ty, { steps: 6 });
      need(await page.evaluate(() => !!acMap().drag), "no drag before Escape");
      await page.keyboard.press("Escape");
      need(await page.evaluate(() => acMap().drag) === null, "Escape did not cancel the drag");
      await page.mouse.move(tx - 20, ty, { steps: 3 }); await page.mouse.up(); }
    need((await mine()).actions === a7 && (await unit(sc2.id)).x === sc2.x && await page.evaluate(() => ada.ac_flow_screen()) === SC.GAME, "Escape drag left a trace or left the screen");
    need(errs.length === 0, "page errors " + errs.join("; "));
  } catch (e) { bad.push("exception: " + String(e.message || e).split("\n")[0]); }
  if (bad.length) { failed++; console.error(`${name} moves: FAIL\n  ${bad.join("\n  ")}`); }
  else console.log(`${name} moves: ok (8 numpad keys on and off Num Lock, drag with preview, no-moves, own-tile release, empty-ground pan, refused drag (far, sea), refused numpad step, Escape, click-to-move, F9 history with sources, notes in en/de/es/fr; land seed ${seedA}, sea seed ${seedB})`);
  await browser.close();
}
server.close();
process.exit(failed ? 1 : 0);
