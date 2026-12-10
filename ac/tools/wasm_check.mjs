// Prints the same lines as `ac_check game|oracle|builtin|rules FILE|map|mapfile FILE|flow|faction FILE|factions|intro|play|start`,
// through the wasm build.
// build.sh compares them byte for byte with the native output.
import { readFileSync } from "node:fs";

// v0.26.7: no two bases on neighbouring tiles (any sides, captured ones too); the x axis wraps
function spacedCheck(x, turn) {
  const w = x.ac_map_width(), n = x.ac_base_count(), bx = [], by = [];
  for (let b = 1; b <= n; b++) { bx.push(x.ac_base(b, 2)); by.push(x.ac_base(b, 3)); }
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    let dx = Math.abs(((bx[a] - bx[b]) % w + w) % w); if (dx > w - dx) dx = w - dx;
    if (Math.floor((dx + Math.abs(by[a] - by[b])) / 2) < 2) throw new Error("bases " + (a + 1) + " and " + (b + 1) + " are neighbours at turn " + turn);
  }
  // v0.26.9: no base past its size limit (a Sky Dome, facility bit 8, lifts it)
  for (let b = 1; b <= n; b++) if (!(x.ac_base(b, 16) & 8) && x.ac_base(b, 5) > x.ac_base(b, 20)) throw new Error("base " + b + " is past its size limit at turn " + turn);
}

const [file, mode, textFile] = process.argv.slice(2);
const { instance } = await WebAssembly.instantiate(readFileSync(file), {
  env: { ac_host_crash: (a, line) => { throw new Error("Ada crash at line " + line); } },
});
const x = instance.exports;
if (x.ac_ready() !== 1 || x.ac_abi_version() !== 12) { console.error("engine did not start"); process.exit(1); }
const seeds = [1, 7919, -5, 2147483647, 0];
const out = [];
const hex = (v) => (v >>> 0).toString(16);
// v0.27.7: wild life so far: creatures woken / driven off by units / units lost / times a base was hurt (all sides)
const rankStr = (x) => { const sc = []; for (let s = 0; s < x.ac_faction_count(); s++) sc[s] = 2 * x.ac_research(s, 4) + 3 * x.ac_war(s, 0); for (let b = 1; b <= x.ac_base_count(); b++) sc[x.ac_base(b, 1)] += x.ac_base(b, 5); let rank = 1; for (let s = 1; s < sc.length; s++) if (sc[s] > sc[0]) rank++; let jo = 0, st = 0, es = 0; for (let s = 0; s < x.ac_faction_count(); s++) { jo += x.ac_war(s, 27); st += x.ac_war(s, 28); es += x.ac_war(s, 29); } let idle = 0; for (let u = 1; u <= x.ac_unit_count(); u++) if (x.ac_unit(u, 7) === 1 && x.ac_unit(u, 2) === 0 && x.ac_unit(u, 12) >= 12) idle++; return ` idle=${idle} pods=${jo}/${st}/${es} rank=${rank}/${sc[0]}`; };
const wildStr = (x) => { let d = 0, l = 0, h = 0; for (let s = 0; s < x.ac_faction_count(); s++) { d += x.ac_war(s, 23); l += x.ac_war(s, 24); h += x.ac_war(s, 25); } return ` wild=${x.ac_wild(1)}/${d}/${l}/${h} alive=${x.ac_wild(0)}` + rankStr(x); };
if (mode === "oracle") {
  for (const s of seeds) {
    x.ac_check_rng_fill(s, 10000, 0);
    for (let i = 1; i <= 10000; i++) out.push(`R ${s} ${i} ${x.ac_check_value(i) >>> 0}`);
    // B: n changes every draw, so apply ri's integer form to the Ada raw
    // stream here; the fixed-n Ada Below path is checked further down.
    const bs = [];
    x.ac_check_rng_fill(s, 10000, 0);
    for (let i = 1; i <= 10000; i++) {
      const n = 1 + (i * 37) % 1009;
      const raw = BigInt(x.ac_check_value(i) >>> 0);
      bs.push(`B ${s} ${i} ${n} ${Number((raw * BigInt(n)) >> 32n)}`);
    }
    out.push(...bs);
    // H: state after i draws is the running sum of the mulberry32 increment.
    let rs = s | 0;
    for (let i = 1; i <= 10000; i++) { rs = (rs + 0x6D2B79F5) | 0; out.push(`H ${s} ${i} ${hex(x.ac_check_colony_hash(rs))}`); }
  }
  // Fixed-n path through the Ada Below: must agree with the raw formula.
  for (const n of [1, 6, 1000, 1048576]) {
    x.ac_check_rng_fill(7919, 10000, n);
    const b = Array.from({ length: 10000 }, (_, k) => x.ac_check_value(k + 1) >>> 0);
    x.ac_check_rng_fill(7919, 10000, 0);
    for (let i = 1; i <= 10000; i++) {
      const want = Number((BigInt(x.ac_check_value(i) >>> 0) * BigInt(n)) >> 32n);
      if (b[i - 1] !== want) { console.error(`Below mismatch n=${n} i=${i}`); process.exit(1); }
    }
  }
} else if (mode === "flow") {
  // Same scripts as ac_check flow: caps, reset (0 fresh, 1 keep), steps
  // (item, -1 Auto's default, -2 Back), -9 ends a script.
  const script = [0, 0, -1, -1, -1, -1, -1, -1, -1, -1, -1, -9,
    0, 0, 0, 0, 2, 0, 2, 12, 0, 18, 5, -2, 2, 11, 19, 0, -2, -2, -1, -9,
    0, 1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -9,
    4, 1, 0, 0, 2, 0, 1, 0, 0, -9,
    0, 1, 1, 0, -9,
    7, 0, 0, 1, 4, 0, 2, 2, 0, 5, 1, 0, 0, -9,
    3, 0, 0, 3, -2, 2, 3, 1, 2, 0, 0, -2, 0, 0, -9,
    0, 0, 2, 3, 4, 5, 1, -2, 6, 9, 0, 2, 4, 0, 5, 0, -2, -2, -2, -2, -2, -9,
    7, 0, 0, 1, 4, 0, 2, 2, 0, 5, 1, 0, 0, -9,
    0, 1, 1, 0, -9,
    3, 0, 0, 3, -1, -1, -1, -1, -9,
    0, 1, 1, 0, -9,
    0, 0, 0, 0, 2, 5, 2, 0, 2, 4, 3, 9, 14, 19, 0, 0, -9,
    0, 1, 1, 0, -9,
    0, 1, 0, 0, -1, -1, 0, 9, -3, 3, 10, 4, 4, 5, -3, 0, 10, 3, -4, 12345, 0, -2, 1, -9,
    0, 1, 1, 0, -9,
    0, 1, 0, 0, -1, -1, 0, 12, 2, 4, -2, -9,
    0, 1, 0, 0, -1, -1, 0, 9, 0, 2, 1, 0, 2, 2, -2, 0, 0, -2, 2, 0, 0, -9,
    0, 1, 1, 0, -9];
  x.ac_flow_reset(0);
  let p = 0;
  while (p + 1 < script.length) {
    const c = script[p]; x.ac_flow_reset(script[p + 1]); p += 2;
    while (p < script.length && script[p] !== -9) {
      const step = script[p], before = x.ac_flow_screen();
      if (step === -3) { x.ac_flow_swap(script[p + 1], script[p + 2]); out.push(`X swap slot=${script[p + 1]} faction=${script[p + 2]} setup=${hex(x.ac_setup_hash())}`); p += 3; continue; }
      if (step === -4) { x.ac_flow_seed(script[p + 1]); out.push(`X seed=${script[p + 1]}`); p += 2; continue; }
      let mask = 0; for (let i = 19; i >= 0; i--) mask = mask * 2 + (x.ac_flow_open(c, i) === 1 ? 1 : 0);
      let pick, r;
      if (step === -2) { x.ac_flow_back(); pick = -2; r = 0; } else { pick = step === -1 ? x.ac_flow_default(c) : step; r = x.ac_flow_choose(c, pick); }
      out.push(`S caps=${c} scr=${before} open=${mask} item=${pick} res=${r} next=${x.ac_flow_screen()} quick=${x.ac_flow_quick()} setup=${hex(x.ac_setup_hash())} snd=${x.ac_flow_sound(before, pick, r)}`);
      p++;
    }
    const g = (k) => x.ac_setup_get(k);
    out.push(`E game_rules=${g(9)} effective=${x.ac_setup_effective_rules()} faction=${g(8)} lineup=${[10, 11, 12, 13, 14, 15, 16].map(g).join(",")} renamed=${g(17)} random=${x.ac_flow_flag(0)} info=${x.ac_flow_flag(1)} valid=${x.ac_setup_valid(7)} gender=${g(18)} own_name=${g(19)}`);
    p++;
  }
  x.ac_new(1);
  for (const t of [1, 2, 100, 401]) {
    while (x.ac_turn() < t) x.ac_act(1, 0, 0, 0);
    out.push(`Y turn=${t} year=${x.ac_year()}`);
  }
  for (let d = 0; d <= 5; d++) { x.ac_setup_set(6, d); out.push(`Y difficulty=${d} retire=${x.ac_retire_year()}`); }
} else if (mode === "intro") {
  // Same lines as ac_check intro: the attractor at fixed step counts, its largest swing, the cues.
  const marks = [1, 10, 100, 1000, 5000, 20000, 50000, 70000, 77000];
  const times = [0, 1000, 4999, 5000, 6250, 7500, 15000, 18000, 25000, 26250, 27500, 134000, 134600, 176000, 196000, 196600, 199600];
  const pos = () => [x.ac_intro_pos(0), x.ac_intro_pos(1), x.ac_intro_pos(2)];
  x.ac_intro_reset();
  const cap = x.ac_intro_target(199600);
  out.push(`I cap=${cap} start=${pos().join(",")}`);
  let mx = 0, my = 0, mz = 0, mk = 0, last = 0;
  // The start (1000,1000,1000) is not read by the host before the first step; ac_intro_pos is the state, so read it after reset.
  for (let n = 1; n <= cap; n++) {
    x.ac_intro_step();
    const [px, py, pz] = pos();
    mx = Math.max(mx, Math.abs(px)); my = Math.max(my, Math.abs(py)); mz = Math.max(mz, Math.abs(pz));
    if (mk < marks.length && n === marks[mk]) { out.push(`P step=${n} x=${px} y=${py} z=${pz}`); mk++; }
    last = n;
  }
  out.push(`M steps=${last} max=${mx},${my},${mz} guard=ok`);
  for (const t of times) {
    out.push(`T t=${t} steps=${x.ac_intro_target(t)} spin=${x.ac_intro_spin(t)} draw=${x.ac_intro_alpha(0, t)} presents=${x.ac_intro_alpha(1, t)} title=${x.ac_intro_alpha(2, t)} pulse=${x.ac_intro_alpha(3, t)}`);
  }
  out.push(`T t=past steps=${x.ac_intro_target(10000000)} draw=${x.ac_intro_alpha(0, 10000000)}`);
  if (x.ac_intro_done() !== cap || x.ac_intro_step() !== cap) { console.error("intro step cap"); process.exit(1); }
  if (x.ac_intro_time(0) !== 199600 || x.ac_intro_time(1) !== 196000 || x.ac_intro_time(2) !== 134000 || x.ac_intro_time(3) !== 176000 || x.ac_intro_time(4) !== -1) { console.error("intro times"); process.exit(1); }
  if (x.ac_intro_alpha(9, 5000) !== 0 || x.ac_intro_pos(7) !== 0) { console.error("intro bad arguments"); process.exit(1); }
} else if (mode === "map") {
  x.ac_rules_builtin();
  const line = (s, z, o, e, l, c) => {
    const res = x.ac_map_new(s, z, o, e, l, c);
    const h = x.ac_map_hash() >>> 0;
    if (x.ac_map_new(s, z, o, e, l, c) !== res || (x.ac_map_hash() >>> 0) !== h) throw new Error("map not repeatable");
    const counts = [];
    for (let k = 0; k < x.ac_map_classes(); k++) counts.push(x.ac_map_count(k));
    let t = `M ${s} ${z} ${o}${e}${l}${c} result=${res} w=${x.ac_map_width()} rows=${x.ac_map_rows()} tiles=${x.ac_map_tiles()} hash=${hex(h)} counts=${counts.join(",")}`;
    if (x.ac_map_tiles() > 0) {
      let y = 0;
      for (let i = 0; i < x.ac_map_tiles(); i++) for (let k = 0; k < 3; k++) y += x.ac_map_yield(i, k);
      // Index and coordinates must agree both ways.
      for (let i = 0; i < x.ac_map_tiles(); i += 7) if (x.ac_map_index(x.ac_map_tile(i, 0), x.ac_map_tile(i, 1)) !== i) throw new Error("index/xy mismatch");
      t += ` yields=${y} places=${x.ac_map_labels()}`;
    }
    out.push(t);
  };
  for (const s of [1, 7919, -5, 2147483647]) for (let z = 0; z <= 4; z++) line(s, z, 1, 1, 1, 1);
  for (let o = 0; o <= 2; o++) { line(42, 2, o, 2 - o, o, 1); line(42, 2, 1, 1, o, o); }
  line(42, 9, 1, 1, 1, 1);
  line(42, 2, 3, 1, 1, 1);
  for (const s of [1, 7919, -5, 2147483647]) {
    if (x.ac_map_new(s, 2, 1, 1, 1, 1) !== 0) throw new Error("map refused");
    const before = x.ac_map_count(20), n = x.ac_map_drop_pods();
    if (n !== before) throw new Error("drop pods count");
    out.push(`D ${s} 2 removed=${n} pods=${x.ac_map_count(20)} hash=${hex(x.ac_map_hash())}`);
  }
} else if (mode === "mapfile") {
  x.ac_rules_builtin();
  const bytes = readFileSync(textFile);
  const n = Math.min(bytes.length, x.ac_map_file_capacity());
  new Uint8Array(x.memory.buffer, x.ac_map_file_buffer(), n).set(bytes.subarray(0, n));
  const res = x.ac_map_load(n);
  const h = x.ac_map_hash() >>> 0;
  if (x.ac_map_load(n) !== res || (x.ac_map_hash() >>> 0) !== h) throw new Error("map file not repeatable");
  const counts = [];
  for (let k = 0; k < x.ac_map_classes(); k++) counts.push(x.ac_map_count(k));
  let y = 0;
  for (let i = 0; i < x.ac_map_tiles(); i++) for (let k = 0; k < 3; k++) y += x.ac_map_yield(i, k);
  out.push(`F result=${res} w=${x.ac_map_width()} rows=${x.ac_map_rows()} tiles=${x.ac_map_tiles()} seed=${x.ac_map_seed()} hash=${hex(h)} counts=${counts.join(",")} yields=${y} places=${x.ac_map_labels()} warnings=${x.ac_map_warn_count()} dropped=${x.ac_map_warn_dropped()}`);
  for (let i = 0; i < x.ac_map_labels(); i++) out.push(`P ${i} ${[0, 1, 2, 3, 4].map((f) => x.ac_map_label(i, f)).join(" ")}`);
  for (let i = 0; i < x.ac_map_warn_count(); i++) out.push(`W ${[0, 1, 2].map((f) => x.ac_map_warn(i, f)).join(" ")}`);
} else if (mode === "faction" || mode === "factions") {
  const dump = () => {
    const found = [0, 1, 2, 3, 4, 5].map((p) => x.ac_faction_found(p)).join("");
    out.push(`F found=${found} lines=${[0, 1, 2, 3, 4, 5].map((p) => x.ac_faction_lines(p)).join(",")} rules=${x.ac_faction_rules()} warnings=${x.ac_faction_warn_count()} dropped=${x.ac_faction_warn_dropped()} hash=${hex(x.ac_faction_hash())}`);
    out.push("V " + [0, 1, 2, 3, 4, 5, 6, 7].map((v) => x.ac_faction_value(v)).join(" "));
    for (let p = 0; p < 6; p++) for (let i = 0; i < x.ac_faction_lines(p); i++) out.push(`L ${p} ${i} ${x.ac_faction_line(p, i, 0)} ${x.ac_faction_line(p, i, 1)}`);
    for (let l = 0; l < 8; l++) for (let k = 0; k < x.ac_faction_fields(l); k++) out.push(`D ${l} ${k} ${x.ac_faction_field(l, k, 0)} ${x.ac_faction_field(l, k, 1)}`);
    for (let i = 0; i < x.ac_faction_rules(); i++) out.push(`R ${i} ${[0, 1, 2, 3, 4, 5, 6].map((w) => x.ac_faction_rule(i, w)).join(" ")}`);
    for (let i = 0; i < x.ac_faction_warn_count(); i++) out.push(`W ${[0, 1, 2].map((f) => x.ac_faction_warn(i, f)).join(" ")}`);
  };
  if (mode === "factions") {
    for (let id = 0; id < 14; id++) { if (x.ac_faction_builtin(id) !== 0) throw new Error("builtin faction refused"); out.push(`B ${id}`); dump(); }
  } else {
    const bytes = readFileSync(textFile);
    const n = Math.min(bytes.length, x.ac_text_capacity());
    new Uint8Array(x.memory.buffer, x.ac_text_buffer(), n).set(bytes.subarray(0, n));
    x.ac_faction_parse(n);
    dump();
  }
} else if (mode === "builtin" || mode === "rules") {
  if (mode === "builtin") x.ac_rules_builtin();
  else {
    const bytes = readFileSync(textFile);
    const n = Math.min(bytes.length, x.ac_text_capacity());
    new Uint8Array(x.memory.buffer, x.ac_text_buffer(), n).set(bytes.subarray(0, n));
    x.ac_rules_parse(bytes.length);
  }
  for (let s = 1; s <= x.ac_rules_sections(); s++) {
    out.push(`S ${s} rows=${x.ac_rules_rows(s)} declared=${x.ac_rules_declared(s)} hash=${hex(x.ac_rules_section_hash(s))}`);
    for (let r = 0; r < x.ac_rules_rows(s); r++) {
      const v = [];
      for (let c = 0; c < x.ac_rules_cols(s); c++) v.push(x.ac_rules_value(s, r, c));
      out.push(`R ${s} ${r} ${v.join(" ")}`);
      out.push(`L ${s} ${r} ${x.ac_rules_line(s, r)} ${x.ac_rules_name_off(s, r)} ${x.ac_rules_name_len(s, r)}`);
    }
  }
  for (let i = 0; i < x.ac_rules_warn_count(); i++) out.push(`W ${[0, 1, 2, 3].map((f) => x.ac_rules_warn(i, f)).join(" ")}`);
  out.push(`T source=${x.ac_rules_source()} warnings=${x.ac_rules_warn_count()} dropped=${x.ac_rules_warn_dropped()} hash=${hex(x.ac_rules_hash())}`);

} else if (mode === "play") {
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  if (x.ac_map_new(7919, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
  if (x.ac_start(7919, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
  if (x.ac_land_set(0, 0) !== 0 || x.ac_land_set(1, 1) !== 0) throw new Error("land set");
  if (x.ac_land(0, 2) !== 0) throw new Error("land " + x.ac_land(0, 2));
  if (x.ac_unit_count() !== 4) throw new Error("units " + x.ac_unit_count());
  let pod = 0, scout = 0;
  for (let i = 1; i <= x.ac_unit_count(); i++) {
    if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 7) === 1) {
      if (x.ac_unit(i, 2) === 0) pod = x.ac_unit(i, 0);
      if (x.ac_unit(i, 2) === 1) scout = x.ac_unit(i, 0);
    }
  }
  const mx = x.ac_unit(scout, 3), my = x.ac_unit(scout, 4);
  const DX = [2, -2, 0, 0, 1, 1, -1, -1], DY = [0, 0, 2, -2, 1, -1, 1, -1];
  let r = 1;
  for (let k = 0; k < 8; k++) { r = x.ac_act(2, scout, mx + DX[k], my + DY[k]); if (r === 0) break; }
  if (r !== 0) throw new Error("scout move refused");
  if (x.ac_act(3, pod, 0, 0) !== 0) throw new Error("found refused");
  if (x.ac_base_count() !== 1) throw new Error("bases after found");
  if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn");
  if (x.ac_turn() !== 2 || x.ac_base_count() !== 2) throw new Error("after AI turn");
  const log = [];
  for (let i = 1; i <= x.ac_log_count(); i++) log.push([1, 2, 3, 4, 5].map((f) => x.ac_log(i, f)));
  if (!(x.ac_fog_count(0) > 0) || !(x.ac_fog_count(1) > 0)) throw new Error("fog");
  const line = `P seed=7919 size=2 factions=2 units=${x.ac_unit_count()} bases=${x.ac_base_count()} turn=${x.ac_turn()} actions=${x.ac_log_count()} energy=${x.ac_stock(0, 0)} fog=${x.ac_fog_count(0)} hash=${hex(x.ac_hash())}`;
  const h = x.ac_hash() >>> 0;
  x.ac_start(7919, x.ac_game_rules());
  if (x.ac_land_set(0, 0) !== 0 || x.ac_land_set(1, 1) !== 0 || x.ac_land(0, 2) !== 0) throw new Error("replay land");
  for (const [c, a, b, cc, rr] of log) if (x.ac_act(c, a, b, cc) !== rr) throw new Error("replay result differs");
  out.push(line + ((x.ac_hash() >>> 0) === h ? " replay=ok" : " replay=FAIL"));
} else if (mode === "start") {
  // v0.24.1: the same lines as `ac_check start`: found the player's first base from the pod right after landing
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  for (const sd of [7919, 1, 4242, -5, 99991]) for (const cnt of [2, 3]) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < cnt; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, cnt) !== 0) throw new Error("land");
    let pod = 0, scout = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0) { if (x.ac_unit(i, 2) === 0) pod = x.ac_unit(i, 0); else scout = x.ac_unit(i, 0); }
    if (!pod || !scout || x.ac_base_count() !== 0 || x.ac_log_count() !== 0) throw new Error("before found");
    const px = x.ac_unit(pod, 3), py = x.ac_unit(pod, 4);
    if (x.ac_act(3, pod, 0, 0) !== 0) throw new Error("found refused");
    if (x.ac_base_count() !== 1 || x.ac_log_count() !== 1 || x.ac_base(1, 2) !== px || x.ac_base(1, 3) !== py || x.ac_base(1, 1) !== 0) throw new Error("base");
    let alive = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 7) === 1) { alive++; if (x.ac_unit(i, 0) !== scout || x.ac_unit(i, 5) !== x.ac_unit(i, 6) || x.ac_unit(i, 5) < 1) throw new Error("scout"); }
    if (alive !== 1) throw new Error("units left " + alive);
    if (x.ac_act(3, pod, 0, 0) !== 5 || x.ac_base_count() !== 1) throw new Error("second found");
    if (x.ac_act(1, 0, 0, 0) !== 0 || x.ac_base_count() !== cnt) throw new Error("end turn");
    const log = [];
    for (let i = 1; i <= x.ac_log_count(); i++) log.push([1, 2, 3, 4, 5].map((f) => x.ac_log(i, f)));
    const line = `S seed=${sd} factions=${cnt} pod=${px},${py} units=${x.ac_unit_count()} bases=${x.ac_base_count()} actions=${x.ac_log_count()} fog=${x.ac_fog_count(0)} hash=${hex(x.ac_hash())}`;
    const h = x.ac_hash() >>> 0;
    x.ac_start(sd, x.ac_game_rules());
    for (let k = 0; k < cnt; k++) x.ac_land_set(k, k);
    if (x.ac_land(0, cnt) !== 0) throw new Error("replay land");
    for (const [c, a, b, cc, rr] of log) if (x.ac_act(c, a, b, cc) !== rr) throw new Error("replay result differs");
    out.push(line + ((x.ac_hash() >>> 0) === h ? " replay=ok" : " replay=FAIL"));
  }
} else if (mode === "seastart") {
  // v0.30.2: the same W lines as `ac_check seastart`: 4 sides (lineup 0..3), side 2 a sea side (the sea advance, ac_sea_start), played 80 turns
  // by the machines; the sea pod's start tile, the hash, the side's bases and its sea bases
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  for (let sd = 1; sd <= 6; sd++) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < 4; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, 4) !== 0) throw new Error("land");
    x.ac_sea_lore(2);
    const res = x.ac_sea_start(2);
    let px = -1, py = -1;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 2 && x.ac_unit(i, 2) === 15) { px = x.ac_unit(i, 3); py = x.ac_unit(i, 4); break; }
    while (x.ac_turn() < 80 && x.ac_over() === 0) { x.ac_act(4, 0, 0, 0); x.ac_act(1, 0, 0, 0); }
    let bn = 0, sea = 0;
    for (let b = 1; b <= x.ac_base_count(); b++) if (x.ac_base(b, 1) === 2) { bn++; sea += x.ac_base(b, 42); }
    out.push(`W seed=${sd} result=${res} pod=${px},${py} turn=${x.ac_turn()} bases=${bn} sea=${sea} hash=${hex(x.ac_hash())}`);
  }
} else if (mode === "save") {
  // v0.28.0: the same V lines as `ac_check save`: one game saved at turns 1, 51, 150 and 300, loaded back into the same engine,
  // refused when cut or changed, and played on 10 turns against what the game that never loaded did (the hash after the first 10)
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  if (x.ac_save_capacity() < 1500000 || x.ac_save_version() !== 1) throw new Error("save capacity or version");
  const step = () => { if (x.ac_act(4, 0, 0, 0) !== 0) throw new Error("auto side refused (V)"); if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn refused (V)"); };
  let big = 0;
  for (const sd of [7919, 1, 4242]) for (const level of [2, 5]) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < 3; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, 3) !== 0) throw new Error("land");
    if (x.ac_difficulty_set(level) !== 0 || x.ac_term_set(400) !== 0) throw new Error("difficulty");   // v0.28.1: these runs play on past turn 300 (v0.28.8: a year is a turn)
    let pod = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 2) === 0) pod = x.ac_unit(i, 0);
    if (x.ac_act(3, pod, 0, 0) !== 0) throw new Error("found");
    for (const mark of [1, 51, 150, 300]) {
      while (x.ac_turn() < mark) step();
      const h = x.ac_hash() >>> 0, turn = x.ac_turn();
      const len = x.ac_save();
      if (len < 1000 || len > x.ac_save_capacity()) throw new Error("save length " + len);
      big = Math.max(big, len);
      const at = x.ac_save_buffer();
      const blob = new Uint8Array(x.memory.buffer, at, len), keep = blob.slice();
      const put = () => new Uint8Array(x.memory.buffer, at, len).set(keep);
      if (x.ac_save_check(len) !== 0) throw new Error("check refused a good blob");
      // refusals: the game stays as it is
      const refuse = (want, what, n = len) => {
        if (x.ac_save_check(n) !== want || x.ac_load(n) !== want || (x.ac_hash() >>> 0) !== h) throw new Error("refusal " + what);
        put();
      };
      blob[64 + 1000] ^= 0x40; refuse(24, "changed byte");
      refuse(20, "cut", len - 10); refuse(20, "stub", 20); refuse(20, "nothing", 0);
      blob[0]++; refuse(21, "magic");
      blob[8] = 0; refuse(22, "older version");
      blob[8] = 2; refuse(22, "newer version");
      blob[12]++; refuse(23, "layout");
      // the loaded game is the saved one: advance, load, advance again
      for (let t = 0; t < 10; t++) step();
      const after = x.ac_hash() >>> 0;
      put();
      if (x.ac_load(len) !== 0 || (x.ac_hash() >>> 0) !== h || x.ac_turn() !== turn) throw new Error("load did not give the saved game");
      for (let t = 0; t < 10; t++) step();
      if ((x.ac_hash() >>> 0) !== after) throw new Error("play differs after a load");
      out.push(`V seed=${sd} level=${level} turn=${mark} hash=${hex(h)} after=${hex(after)} load=ok`);
    }
  }
  console.error("save blob: largest " + big + " bytes of " + x.ac_save_capacity());
} else if (mode === "legacysave") {
  // v0.29.6 (one-way): the same L line as `ac_check legacysave FILE`: the blob written by v0.29.3 is refused by its layout
  const raw = readFileSync(textFile), len = raw.length;
  if (len > x.ac_save_capacity()) throw new Error("legacy blob too long");
  new Uint8Array(x.memory.buffer, x.ac_save_buffer(), len).set(raw);
  const code = x.ac_save_check(len);
  if (code !== 23) throw new Error("an old save is not refused by its layout: " + code);
  out.push(`L old=v0.29.3 refused code=${code} bytes=${len}`);
} else if (mode === "victory") {
  // v0.28.1: the same T lines as `ac_check victory`: a 20-year term, Auto plays every side until the game is over; the end is the last turn of
  // the term, nobody wins (v0.29.9), every action is refused afterwards, and the finished game survives a save and a load
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  if (x.ac_term_set(0) === 0 || x.ac_term_set(1001) === 0 || x.ac_term_set(20) !== 0 || x.ac_term_year() !== 20) throw new Error("term set");
  for (const sd of [7919, 1, 4242]) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < 3; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, 3) !== 0) throw new Error("land");
    if (x.ac_term_set(20) !== 0 || x.ac_over() !== 0 || x.ac_end(1) !== -1) throw new Error("fresh game is over");
    let pod = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 2) === 0) pod = x.ac_unit(i, 0);
    if (x.ac_act(3, pod, 0, 0) !== 0) throw new Error("found");
    let n = 0;
    while (x.ac_over() === 0) {
      if (x.ac_turn() > 20 || ++n > 20) throw new Error("the term did not end");
      if (x.ac_act(4, 0, 0, 0) !== 0) throw new Error("auto side refused (T)");
      if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn refused (T)");
    }
    if (x.ac_turn() !== 20 || x.ac_end(0) !== 2 || x.ac_end(2) !== 20 || x.ac_end(3) !== 20 || x.ac_end(4) !== 1) throw new Error("the end: " + [0, 1, 2, 3, 4].map((f) => x.ac_end(f)));
    const w = x.ac_end(1), sc = [0, 1, 2].map((s) => x.ac_score(s, 0)), hEnd = x.ac_hash() >>> 0;
    let best = 0;
    for (let s = 0; s < 3; s++) {
      const bonus = x.ac_score(s, 5);
      if (sc[s] !== x.ac_score(s, 1) + 2 * x.ac_score(s, 2) + 3 * x.ac_score(s, 3) + x.ac_score(s, 4) + bonus) throw new Error("score parts");
      if (bonus !== 0) throw new Error("win bonus without a winner");
      best = Math.max(best, sc[s] - bonus);
    }
    if (w !== -1 || best <= 0) throw new Error("the term end crowned a side: " + w);
    if (x.ac_score(3, 0) !== -1 || x.ac_score(0, 8) !== -1) throw new Error("score bounds");
    for (const c of [1, 4, 2, 3, 5, 6]) if (x.ac_act(c, 1, 0, 0) !== 16) throw new Error("an action was accepted after the end: " + c);
    if (x.ac_turn() !== 20 || x.ac_over() !== 1) throw new Error("the end moved");
    const hSaved = x.ac_hash() >>> 0, len = x.ac_save();
    if (x.ac_save_check(len) !== 0 || x.ac_load(len) !== 0) throw new Error("save of the end");
    if (x.ac_over() !== 1 || x.ac_end(1) !== w || x.ac_end(0) !== 2 || x.ac_end(3) !== 20 || x.ac_turn() !== 20 || sc[0] !== x.ac_score(0, 0)) throw new Error("end state lost in a save");
    if ((x.ac_hash() >>> 0) !== hSaved || x.ac_act(1, 0, 0, 0) !== 16) throw new Error("a loaded finished game differs or went on");
    out.push(`T seed=${sd} term=20 turn=${x.ac_turn()} reason=${x.ac_end(0)} winner=${w} scores=${sc.join("/")} bases=${[0, 1, 2].map((s) => x.ac_score(s, 6)).join("/")} hash=${hex(hEnd)}`);
  }
} else if (mode === "terrain") {
  // v0.28.2: the same Z lines as `ac_check terrain` (the T lines need test hooks and are native only): Auto plays every side for 150 turns on
  // 3 seeds; no step of the AI is refused by a zone of control, no settler pod is 12 turns old, and some unit stood in a zone
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  let total = 0;
  for (const sd of [7919, 1, 4242]) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < 3; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, 3) !== 0) throw new Error("land");
    let pod = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 2) === 0) pod = x.ac_unit(i, 0);
    if (x.ac_act(3, pod, 0, 0) !== 0) throw new Error("found");
    let zoned = 0, maxAge = 0;
    for (let t = 1; t <= 150; t++) {
      if (x.ac_act(4, 0, 0, 0) !== 0) throw new Error("auto side refused (Z)");
      if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn refused (Z)");
      for (let i = 1; i <= x.ac_unit_count(); i++) {
        if (x.ac_unit(i, 7) !== 1) continue;
        if (x.ac_in_zone(x.ac_unit(i, 0)) === 1) zoned++;
        if (x.ac_unit(i, 2) === 0) maxAge = Math.max(maxAge, x.ac_unit(i, 12));
      }
    }
    const stops = x.ac_zone_stops();
    if (stops !== 0) throw new Error("the AI tried a step a zone refuses");
    if (maxAge >= 12) throw new Error("a settler pod waited 12 turns");
    total += zoned;
    out.push(`Z seed=${sd} turns=150 stops=${stops} oldest_pod_lt12=yes zoned=${zoned} hash=${hex(x.ac_hash())}`);
  }
  if (total === 0) throw new Error("no unit stood in a zone");
} else if (mode === "goto") {
  // v0.30.1: the same P lines as `ac_check goto` (the J lines walk with test hooks and are native only): the plan of the player's scout to the
  // first land tile 8 to 14 steps away in scan order, as ac_goto answers it, and the count of tiles in the window that are not land
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  for (const sd of [7919, 1, 4242]) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < 3; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, 3) !== 0) throw new Error("land");
    let scout = -1;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 2) === 1) scout = x.ac_unit(i, 0);
    if (scout < 0) throw new Error("no scout");
    let sx = -1, sy = -1;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 0) === scout) { sx = x.ac_unit(i, 3); sy = x.ac_unit(i, 4); }
    const w = x.ac_map_width(), rows = x.ac_map_rows();
    let tx = -1, ty = -1, seaNone = 0;
    for (let dy = -16; dy <= 16; dy++) for (let dx = -32; dx <= 32; dx++) {
      if (sy + dy < 0 || sy + dy >= rows) continue;
      const cx = (((sx + dx) % w) + w) % w, cy = sy + dy, st = x.ac_goto(scout, cx, cy, 0);
      if (st >= 8 && st <= 14 && tx < 0) { tx = cx; ty = cy; }
      if (st < 0 && x.ac_terrain(cx, cy) < 0) seaNone++;
    }
    if (tx < 0) throw new Error("no target");
    out.push(`P seed=${sd} scout=${scout} target=${tx},${ty} steps=${x.ac_goto(scout, tx, ty, 0)} first=${x.ac_goto(scout, tx, ty, 1)},${x.ac_goto(scout, tx, ty, 2)} sea_none=${seaNone} hash=${hex(x.ac_hash())}`);
  }
} else if (mode === "budget") {
  // v0.28.3: the same K and L lines as `ac_check budget`: the refusals of Act_Budget, a base's split, then Auto plays every side for 150 turns
  // at level 5 on 3 seeds; the shares stay in steps of 10 under the cap and the side's riots stay under a quarter of its base-turns
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  for (const sd of [7919, 1, 4242]) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < 3; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, 3) !== 0) throw new Error("land");
    let pod = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 2) === 0) pod = x.ac_unit(i, 0);
    if (x.ac_act(3, pod, 0, 0) !== 0) throw new Error("found");
    if (x.ac_difficulty_set(5) !== 0) throw new Error("difficulty");
    const codes = [[45, 0], [70, 0], [40, 20], [20, 60], [10, 10], [60, 0]].map(([c, m]) => x.ac_act(10, c, m, 0));
    if (x.ac_stock(0, 5) !== 60 || x.ac_stock(0, 6) !== 0 || x.ac_stock(0, 7) !== 40) throw new Error("budget after the orders");
    if (x.ac_act(10, 40, 20, 0) !== 0) throw new Error("budget 40/20");
    out.push(`K seed=${sd} codes=${codes.join("/")} base1=${x.ac_base(1, 33)}/${x.ac_base(1, 34)}/${x.ac_base(1, 35)}/${x.ac_base(1, 36)} income=${x.ac_stock(0, 1)} mood=${x.ac_stock(0, 2)} labs=${x.ac_stock(0, 3)}`);
    let riots = 0, bt = 0, moodTurns = 0, maxMood = 0;
    for (let t = 1; t <= 150; t++) {
      if (x.ac_act(4, 0, 0, 0) !== 0) throw new Error("auto side refused (K)");
      if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn refused (K)");
      for (let b = 1; b <= x.ac_base_count(); b++) if (x.ac_base(b, 1) === 0) { bt++; riots += x.ac_base(b, 23); }
      const c = x.ac_stock(0, 5), m = x.ac_stock(0, 6), st = x.ac_stock(0, 7), cap = x.ac_stock(0, 8);
      if (m > 0) moodTurns++;
      maxMood = Math.max(maxMood, m);
      if (c + m + st !== 100 || c > cap || m > cap || st > cap || c % 10 || m % 10) throw new Error("budget out of its rules");
    }
    out.push(`L seed=${sd} level=5 turns=150 budget=${x.ac_stock(0, 5)}/${x.ac_stock(0, 6)}/${x.ac_stock(0, 7)} mood_turns=${moodTurns} max_mood=${maxMood} riots=${riots} bt=${bt} hash=${hex(x.ac_hash())}`);
    if (riots * 4 >= bt) throw new Error("a quarter of the base-turns or more were riots");
  }
} else if (mode === "workers") {
  // v0.28.4: the same W lines as `ac_check workers` (the T and B lines need test hooks and are native only): Auto plays every side for 150 turns
  // on 3 seeds; workers are built and used, none waits idle, and some road is laid
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  let allRoads = 0, allBuilt = 0, allTasks = 0;
  for (const sd of [7919, 1, 4242]) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < 3; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, 3) !== 0) throw new Error("land");
    let pod = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 2) === 0) pod = x.ac_unit(i, 0);
    if (x.ac_act(3, pod, 0, 0) !== 0) throw new Error("found");
    let idleMax = 0;
    for (let t = 1; t <= 150; t++) {
      if (x.ac_act(4, 0, 0, 0) !== 0) throw new Error("auto side refused (W)");
      if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn refused (W)");
      for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 7) === 1 && x.ac_unit(i, 2) === 10) idleMax = Math.max(idleMax, x.ac_unit(i, 15));
    }
    let line = `W seed=${sd} turns=150 idle_max=${idleMax}`, built = 0, tasks = 0, roads = 0;
    for (let s = 0; s < 3; s++) {
      line += ` s${s}=${x.ac_stock(s, 10)}/${x.ac_stock(s, 9)}/${x.ac_stock(s, 11)}/${x.ac_stock(s, 12)}`;
      built += x.ac_stock(s, 10); tasks += x.ac_stock(s, 11); roads += x.ac_stock(s, 12);
    }
    out.push(`${line} hash=${hex(x.ac_hash())}`);
    // v0.29.4: a worker the side keeps may wait (the native W lines check it against Workers_Keep)
    if (x.ac_stock(0, 10) < 1) throw new Error("the player's side built no worker");
    if (tasks < 1) throw new Error("no worker did any work");
    allBuilt += built; allTasks += tasks; allRoads += roads;
  }
  if (allRoads < 1) throw new Error("no road was laid in three games");
  if (allBuilt < 3 || allTasks < 3) throw new Error("too few workers or tasks");
} else if (mode === "seeds") {
  // v0.29.4: the same Q lines as `ac_check seeds`: the map, start and behaviour seeds each move only their own part
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  const play = (ms, ss, gs, setStart) => {
    if (x.ac_map_new(ms, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    const mh = x.ac_map_hash() >>> 0;
    if (x.ac_start(gs, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    if (x.ac_start_seed() !== gs) throw new Error("the start seed is not the game seed by default");
    if (setStart && x.ac_set_start_seed(ss) !== 0) throw new Error("set start seed");
    for (let k = 0; k < 3; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, 3) !== 0) throw new Error("land");
    const land = [];
    for (let i = 1; i <= Math.min(6, x.ac_unit_count()); i++) land.push(x.ac_unit(i, 3), x.ac_unit(i, 4));
    let pod = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 2) === 0) pod = x.ac_unit(i, 0);
    if (x.ac_act(3, pod, 0, 0) !== 0) throw new Error("found");
    for (let t = 1; t <= 40; t++) { if (x.ac_act(4, 0, 0, 0) !== 0 || x.ac_act(1, 0, 0, 0) !== 0) throw new Error("turn refused (Q)"); }
    return { land, mh, h: x.ac_hash() >>> 0 };
  };
  let moved = 0;
  for (const t of [7919, 11, 4242]) {
    const a = play(t, t + 1, t + 2, true), b = play(t, t + 1, t + 2, true), c = play(t, t + 1, t + 3, true), d = play(t, t + 5, t + 2, true);
    if (a.h !== b.h || a.land.join() !== b.land.join()) throw new Error("the same three seeds gave another game");
    if (c.mh !== a.mh || c.land.join() !== a.land.join() || c.h === a.h) throw new Error("behaviour seed");
    if (d.mh !== a.mh) throw new Error("start seed changed the map");
    if (d.land.join() !== a.land.join()) moved++;
    const e = play(t, t + 2, t + 2, false), f = play(t, t + 2, t + 2, true);
    if (e.h !== f.h || e.land.join() !== f.land.join()) throw new Error("a start seed equal to the game seed is not the default");
    out.push(`Q seeds=${t}/${t + 1}/${t + 2} map=${hex(a.mh)} land=${a.land[0]},${a.land[1]} same=ok behaviour=${hex(c.h)} start=${d.land[0]},${d.land[1]} hash=${hex(a.h)}`);
  }
  if (moved < 2) throw new Error("another start seed did not move the landing");
} else if (mode === "research") {
  // v0.28.5: the same C and P lines as `ac_check research` (the K, M and R lines need test hooks and are native only): the cost of the first
  // advance by level and side, then Auto plays every side for 300 turns on 3 seeds (advances per side at turns 100, 200 and 300)
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  const open = (sd) => {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < 3; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, 3) !== 0) throw new Error("land");
    let pod = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 2) === 0) pod = x.ac_unit(i, 0);
    if (x.ac_act(3, pod, 0, 0) !== 0) throw new Error("found");
  };
  for (let level = 0; level <= 5; level++) {
    open(7919);
    if (x.ac_difficulty_set(level) !== 0) throw new Error("difficulty");
    out.push(`C seed=7919 level=${level} cost=${[0, 1, 2].map((s) => x.ac_research(s, 3)).join("/")}`);
  }
  for (const sd of [7919, 1, 4242]) {
    open(sd);
    let idle = 0, line = `P seed=${sd} `;
    for (let t = 1; t <= 300; t++) {
      if (x.ac_over() !== 0) throw new Error("the game ended early");
      if (x.ac_act(4, 0, 0, 0) !== 0) throw new Error("auto side refused (P)");
      for (let s = 0; s < 3; s++) if (t > 1 && x.ac_research(s, 4) < 12 && x.ac_research(s, 1) < 0) idle++;   // Auto has picked for the player, the other sides pick at the end of the first turn and the turn they learn
      if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn refused (P)");
      if (t % 100 === 0) line += `t${t}=${[0, 1, 2].map((s) => x.ac_research(s, 4)).join("/")} `;
    }
    if (x.ac_over() !== 1 || x.ac_turn() !== 300) throw new Error("the game did not reach its end");
    out.push(`${line}over=${x.ac_turn()} idle=${idle} hash=${hex(x.ac_hash())}`);
  }
} else if (mode === "facilities") {
  // v0.28.6: the same F lines as `ac_check facilities` (the effect checks need test hooks and are native only): Auto plays every side for 300
  // turns on 3 seeds; per side the bases and the wave facilities (Trade Exchange 64, Forge 128, Bulwark 256, Drill Yard 512) at turns 100, 200, 300
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  for (const sd of [7919, 1, 4242]) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < 3; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, 3) !== 0) throw new Error("land");
    let pod = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 2) === 0) pod = x.ac_unit(i, 0);
    if (x.ac_act(3, pod, 0, 0) !== 0) throw new Error("found");
    for (let t = 1; t <= 300; t++) {
      if (x.ac_act(4, 0, 0, 0) !== 0) throw new Error("auto side refused (F)");
      if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn refused (F)");
      if (t % 100 !== 0) continue;
      const bases = [0, 0, 0], fac = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let b = 1; b <= x.ac_base_count(); b++) {
        const s = x.ac_base(b, 1), f = x.ac_base(b, 16);
        bases[s]++;
        for (let k = 0; k < 4; k++) fac[k][s] += (f >> (6 + k)) & 1;
      }
      out.push(`F seed=${sd} t=${t} bases=${bases.join("/")} ex=${fac[0].join("/")} fg=${fac[1].join("/")} bw=${fac[2].join("/")} dr=${fac[3].join("/")}`);
    }
  }
} else if (mode === "help") {
  // v0.28.7: the same H lines as `ac_check help`: 40 seeds at 2 and at 3 sides, landed with no player acting; per side the site rating (stock 13),
  // the help level (stock 14) and the settler pods it landed with
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  for (const count of [2, 3]) for (let sd = 1; sd <= 40; sd++) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < 3; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, count) !== 0) throw new Error("land");
    const rate = [], help = [], pods = [];
    for (let s = 0; s < count; s++) {
      rate.push(x.ac_stock(s, 13)); help.push(x.ac_stock(s, 14));
      let n = 0;
      for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === s && x.ac_unit(i, 2) === 0 && x.ac_unit(i, 7) === 1) n++;
      pods.push(n);
    }
    out.push(`H count=${count} seed=${sd} rate=${rate.join("/")} help=${help.join("/")} pods=${pods.join("/")}`);
  }
} else if (mode === "brain") {
  // v0.29.1: the same K lines as `ac_check brain`: three Auto games of 120 turns; every ten turns the pick of every base and the study pick of
  // every side are read through ac_brain and folded into one number (the fitness checks run natively; the lines pin the picks)
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  for (const sd of [7919, 1, 4242]) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < 3; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, 3) !== 0) throw new Error("land");
    let pod = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 2) === 0) { pod = x.ac_unit(i, 0); break; }
    if (x.ac_act(3, pod, 0, 0) !== 0) throw new Error("found");
    let h = 0, cks = 0, picks = 0;
    for (let t = 1; t <= 120; t++) {
      x.ac_act(4, 0, 0, 0);
      x.ac_act(1, 0, 0, 0);
      if (t % 10 === 0) {
        cks++;
        for (let b = 1; b <= x.ac_base_count(); b++) { h = (h * 31 + x.ac_brain(0, b, 0) + 7) % 1000003; picks++; }
        for (let s = 0; s < 3; s++) { const a = x.ac_brain(1, s, 0); if (a >= 0) h = (h * 31 + a + 3) % 1000003; }
      }
    }
    out.push(`K seed=${sd} checks=${cks} picks=${picks} hash=${h}`);
  }
} else if (mode === "economy" || mode === "unrest") {
  // v0.27.2: the same lines as `ac_check economy`: Auto plays the economy faction (kind 5) against kinds 0 and 1.
  // v0.27.4: at the default level (E lines); `unrest` plays levels 2 and 5 (U lines) and every line counts riots
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  for (const [level, tag] of (mode === "economy" ? [[2, "E"]] : [[2, "U"], [5, "U"]])) for (const sd of [7919, 1, 4242]) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (const [k, kind] of [[0, 5], [1, 0], [2, 1]]) if (x.ac_land_set(k, kind) !== 0) throw new Error("land set");
    if (x.ac_land(0, 3) !== 0) throw new Error("land");
    if (x.ac_size_cut(0) !== 3 || x.ac_size_cut(1) !== 0 || x.ac_size_cut(2) !== 0) throw new Error("size cut " + x.ac_size_cut(0));
    if (x.ac_difficulty_set(level) !== 0 || x.ac_difficulty() !== level) throw new Error("difficulty");
    let starvedMine = 0, starvedAll = 0, btMine = 0, btAll = 0, facBuilt = 0, polMax = 0;
    for (const stop of [51, 111, 300]) {
      while (x.ac_turn() < stop) {
        if (x.ac_act(4, 0, 0, 0) !== 0) throw new Error("auto side refused (E)");
        if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn refused (E)");
        for (let b = 1; b <= x.ac_base_count(); b++) { btAll++; if (x.ac_base(b, 1) === 0) btMine++; polMax = Math.max(polMax, x.ac_base(b, 31)); }
        for (let e = 1; e <= x.ac_event_count(); e++) {
          if (x.ac_event(e, 1) === 7 && [3, 4, 6, 7, 8, 9].includes(x.ac_event(e, 3))) facBuilt++;   // v0.27.5: facilities built, any side
          if (x.ac_event(e, 1) !== 22) continue;
          starvedAll++;
          for (let b = 1; b <= x.ac_base_count(); b++) if (x.ac_base(b, 0) === x.ac_event(e, 2) && x.ac_base(b, 1) === 0) starvedMine++;
        }
        if (x.ac_events_dropped() !== 0) throw new Error("events dropped (E)");
        x.ac_events_clear();
      }
      let mineN = 0, mineMax = 0, otherMax = 0, rings = 0, tops = 0, pop = 0, halls = 0, specs = 0, marshes = 0;
      for (let b = 1; b <= x.ac_base_count(); b++) {
        const f = x.ac_base(b, 16), z = x.ac_base(b, 5), l = x.ac_base(b, 20), mine = x.ac_base(b, 1) === 0;
        halls += (f >> 4) & 1; specs += x.ac_base(b, 24); marshes += (f >> 5) & 1; polMax = Math.max(polMax, x.ac_base(b, 31));
        const want = (f & 8) ? 127 : (f & 4) ? (mine ? 11 : 14) : (mine ? 4 : 7);
        if (l !== want || (z > l && x.ac_war(x.ac_base(b, 1), 17) < 1)) throw new Error("size limit rule: base " + b + " size " + z + " limit " + l);
        if (mine) { mineN++; mineMax = Math.max(mineMax, z); pop += z; rings += (f >> 2) & 1; tops += (f >> 3) & 1; } else otherMax = Math.max(otherMax, z);
      }
      const warAll = (f) => x.ac_war(0, f) + x.ac_war(1, f) + x.ac_war(2, f);
      let blightNow = 0; for (let t = 0; t < x.ac_map_tiles(); t++) blightNow += x.ac_blight(t);
      const riotMine = x.ac_war(0, 16), riotAll = riotMine + x.ac_war(1, 16) + x.ac_war(2, 16);
      out.push(`${tag}${tag === "U" ? " level=" + level : ""} seed=${sd} turn=${x.ac_turn()} bases=${x.ac_base_count()} mine=${mineN} maxsize=${mineMax} rings=${rings} terraces=${tops} pop=${pop} others_max=${otherMax} starved=${starvedMine} starved_all=${starvedAll} riots=${riotMine} bt=${btMine} riots_all=${riotAll} bt_all=${btAll} halls=${halls} specs=${specs} limit=${x.ac_sprawl_limit()} excess=${x.ac_sprawl_excess(0)} support=${x.ac_support(0)} energy=${x.ac_stock(0, 0)} income=${x.ac_stock(0, 1)} upkeep=${x.ac_stock(0, 4)} sold=${x.ac_war(0, 17)} sold_all=${x.ac_war(0, 17) + x.ac_war(1, 17) + x.ac_war(2, 17)} disb=${x.ac_war(0, 18)} disb_all=${x.ac_war(0, 18) + x.ac_war(1, 18) + x.ac_war(2, 18)} facs_built=${facBuilt} polluted=${warAll(19)} backlashes=${warAll(20)} spread=${warAll(22)} cleansed=${warAll(21)} blight=${blightNow} marshes=${marshes} pmax=${polMax} anger=${x.ac_anger()} due=${x.ac_beasts_due()}${rankStr(x)} woken=${x.ac_wild(1)} alive=${x.ac_wild(0)} driven=${warAll(23)} lost_to=${warAll(24)} hurt=${warAll(25)} glow=${warAll(26)} hash=${hex(x.ac_hash() >>> 0)}`);
    }
  }
} else if (mode === "auto") {
  // v0.24.4: the same lines as `ac_check auto`: the AI plays the player's side (code 4) and the turn ends, 50 turns
  if (x.ac_rules_builtin() !== 0) throw new Error("builtin");
  for (const sd of [7919, 1, 4242]) {
    if (x.ac_map_new(sd, 2, 1, 1, 1, 1) !== 0) throw new Error("map");
    if (x.ac_start(sd, x.ac_rules_standard_bits()) !== 0) throw new Error("start");
    for (let k = 0; k < 3; k++) if (x.ac_land_set(k, k) !== 0) throw new Error("land set");
    if (x.ac_land(0, 3) !== 0) throw new Error("land");
    let pod = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 2) === 0) pod = x.ac_unit(i, 0);
    if (x.ac_act(3, pod, 0, 0) !== 0) throw new Error("found");
    // v0.24.9 research: the same refused and accepted picks as ac_check
    // v0.30.0: the first advance costs 12 points scaled by map size, the faction study rating (+2: 90 %) and our lab size (18 %), here 1
    for (const a of [2, 10, -2]) if (x.ac_act(5, a, 0, 0) === 0) throw new Error("research " + a + " taken");
    if (x.ac_research(0, 1) !== -1 || x.ac_act(5, 1, 0, 0) !== 0 || x.ac_research(0, 1) !== 1 || x.ac_research(0, 3) !== 1) throw new Error("research pick 1");
    if (x.ac_act(5, -1, 0, 0) !== 0 || x.ac_research(0, 1) !== 0 || x.ac_advance(1, 2) !== 1 || x.ac_advance(4, 2) !== 0) throw new Error("research AI pick");
    x.ac_events_clear();
    let built = 0, grew = 0, met = 0;
    for (let t = 1; t <= 50; t++) {
      if (x.ac_act(4, 0, 0, 0) !== 0) throw new Error("auto side refused: " + x.ac_act(4, 0, 0, 0));
      if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn");
      for (let e = 1; e <= x.ac_event_count(); e++) { const k = x.ac_event(e, 1); if (k === 7) built++; else if (k === 8) grew++; else if (k === 9) met++; }
      x.ac_events_clear();
    }
    let mine = 0, pop = 0, units = 0;
    let food = 0, facs = 0;
    for (let i = 1; i <= x.ac_base_count(); i++) { const f = x.ac_base(i, 16); facs += (f & 1) + ((f >> 1) & 1); }
    for (let i = 1; i <= x.ac_base_count(); i++) if (x.ac_base(i, 1) === 0) { mine++; pop += x.ac_base(i, 5); food += x.ac_base(i, 9); }
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 1) === 0 && x.ac_unit(i, 7) === 1) units++;
    let rovers = 0;
    for (let i = 1; i <= x.ac_unit_count(); i++) if (x.ac_unit(i, 2) === 2) { rovers++; if (x.ac_unit(i, 6) !== 2) throw new Error("rover moves"); }
    const log = [];
    for (let i = 1; i <= x.ac_log_count(); i++) log.push([1, 2, 3, 4, 5].map((f) => x.ac_log(i, f)));
    const line = `A seed=${sd} turn=${x.ac_turn()} bases=${x.ac_base_count()} mine=${mine} pop=${pop} units=${units} built=${built} grew=${grew} met=${met} fog=${x.ac_fog_count(0)} techs=${x.ac_research(0, 4)}/${x.ac_research(1, 4)} rovers=${rovers} food=${food} facs=${facs} energy=${x.ac_stock(0, 0)} actions=${x.ac_log_count()}${wildStr(x)} hash=${hex(x.ac_hash())}`;
    const h = x.ac_hash() >>> 0;
    x.ac_start(sd, x.ac_game_rules());
    for (let k = 0; k < 3; k++) x.ac_land_set(k, k);
    if (x.ac_land(0, 3) !== 0) throw new Error("replay land");
    for (const [c, a, b, cc, rr] of log) if (x.ac_act(c, a, b, cc) !== rr) throw new Error("replay result differs");
    out.push(line + ((x.ac_hash() >>> 0) === h ? " replay=ok" : " replay=FAIL"));
    // v0.25.3: 60 more turns of Auto, as ac_check (the W line); v0.25.4 counts planet events
    let planets = 0;
    for (let t = 1; t <= 60; t++) {
      if (x.ac_act(4, 0, 0, 0) !== 0) throw new Error("auto side refused late");
      if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn late");
      spacedCheck(x, x.ac_turn());
      x.ac_events_clear();
    }
    let won = 0, lost = 0, raided = 0;
    for (let s = 0; s < 3; s++) { planets += x.ac_war(s, 12); won += x.ac_war(s, 0); lost += x.ac_war(s, 1); raided += x.ac_war(s, 2); }
    if (won !== lost) throw new Error("won and lost differ");
    let pairs = 0; for (let s = 0; s < 3; s++) for (let s2 = s + 1; s2 < 3; s2++) if ((x.ac_war(s, 3) >> s2) & 1) pairs++;
    if (pairs < 1) throw new Error("no contact by turn 111");
    out.push(`W seed=${sd} turn=${x.ac_turn()} bases=${x.ac_base_count()} met=${x.ac_war(0, 3)} pairs=${pairs} fights=${won} raids=${raided} planet=${planets} won0=${x.ac_war(0, 0)} lost0=${x.ac_war(0, 1)}${wildStr(x)} hash=${hex(x.ac_hash())}`);
    // v0.25.5: Auto on to turns 200 and 300, as ac_check (the L lines)
    for (const stop of [200, 300]) {
      while (x.ac_turn() < stop) {
        if (x.ac_act(4, 0, 0, 0) !== 0) throw new Error("auto side refused (L)");
        if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn refused (L)");
        spacedCheck(x, x.ac_turn());
        x.ac_events_clear();
      }
      let w = 0, r = 0, pl = 0, mx = 0, hs = 0, mine = 0;
      for (let s = 0; s < 3; s++) { w += x.ac_war(s, 0); r += x.ac_war(s, 2); pl += x.ac_war(s, 12); }
      for (let b = 1; b <= x.ac_base_count(); b++) { const h = x.ac_base(b, 17); mx = Math.max(mx, h); hs += h; if (x.ac_base(b, 1) === 0) mine++; }
      let vets = 0; for (let u = 1; u <= x.ac_unit_count(); u++) if (x.ac_unit(u, 7) === 1 && x.ac_unit(u, 8) === 1) vets++;   // v0.26.4
      let bought = 0; for (let s = 0; s < x.ac_faction_count(); s++) bought += x.ac_war(s, 14);   // v0.26.5
      if (bought < 1) throw new Error("nothing bought");
      let ruins = 0; for (let s = 0; s < x.ac_faction_count(); s++) ruins += x.ac_war(s, 15);   // v0.26.6
      if (ruins < 2 || ruins > 10) throw new Error("ruins " + ruins);
      let terr = 0, domes = 0, popsum = 0, maxpop = 0; for (let b = 1; b <= x.ac_base_count(); b++) { const f = x.ac_base(b, 16), z = x.ac_base(b, 5); terr += (f >> 2) & 1; domes += (f >> 3) & 1; popsum += z; maxpop = Math.max(maxpop, z); }   // v0.26.9
      let pods = 0; for (let u = 1; u <= x.ac_unit_count(); u++) if (x.ac_unit(u, 7) === 1 && x.ac_unit(u, 2) === 0) pods++;   // v0.26.7
      let taken = 0; for (let s = 0; s < x.ac_faction_count(); s++) taken += x.ac_war(s, 13);   // v0.26.1
      if (hs > r || (taken === 0 && hs !== r) || mx > 6) throw new Error("raids per base");   // a taken base starts with no hits
      if (taken > 20) throw new Error("taken " + taken);   // v0.27.6: rarely; the lower bound went with the run's RNG draws (native: Taken <= 20)
      let works = 0, mined = 0; for (let t = 0; x.ac_farmed(t) >= 0; t++) { works += x.ac_farmed(t); mined += x.ac_mined(t); }
      out.push(`L seed=${sd} turn=${x.ac_turn()} bases=${x.ac_base_count()} mine=${mine} units=${x.ac_unit_count()} fights=${w} raids=${r} maxhits=${mx} planet=${pl} works=${works} mined=${mined} taken=${taken} vets=${vets} bought=${bought} ruins=${ruins} pods=${pods} blocks=${terr} skies=${domes} popsum=${popsum} maxpop=${maxpop}${wildStr(x)} hash=${hex(x.ac_hash())}`);
    }
  }
} else {
  const runs = seeds.map((s) => [s, x.ac_rules_standard_bits()]).concat([[7919, 0], [7919, 2 ** x.ac_rules_option_count() - 1]]);
  for (const [s, bits] of runs) {
    if (x.ac_start(s, bits) !== 0) throw new Error("start refused");
    for (let t = 0; t < 25; t++) if (x.ac_act(1, 0, 0, 0) !== 0) throw new Error("end turn refused");
    if (x.ac_act(99, 0, 0, 0) !== 1 || x.ac_act(1, 1, 0, 0) !== 2) throw new Error("refusal codes");
    const log = [];
    for (let i = 1; i <= x.ac_log_count(); i++) log.push([1, 2, 3, 4, 5].map((f) => x.ac_log(i, f)));
    const line = `G ${s} turn=${x.ac_turn()} actions=${x.ac_log_count()} events=${x.ac_event_count()} dropped=${x.ac_events_dropped()} rules=${x.ac_game_rules()} hash=${hex(x.ac_hash())}`;
    const h = x.ac_hash() >>> 0;
    x.ac_start(s, x.ac_game_rules());
    for (const [c, a, b, cc, r] of log) if (x.ac_act(c, a, b, cc) !== r) throw new Error("replay result differs");
    out.push(line + ((x.ac_hash() >>> 0) === h ? " replay=ok" : " replay=FAIL"));
  }
}
process.stdout.write(out.join("\n") + "\n");
