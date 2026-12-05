#!/usr/bin/env node
// Clean-room check (v0.22.0): fails if a banned name appears anywhere in the
// public tree (tracked and untracked files, text and file names; .git and
// ac/obj are skipped). Colony4X is original work and must not carry names,
// text or links of other games.
//
// The list of banned terms is stored encoded below, so that this file does
// not trip its own check. Each line is a case-insensitive regular
// expression. To add a term: decode, append a line, encode again, or run
//   node tools/check_clean.mjs --add "term"
// which prints the new encoded block.
//
// Usage: node tools/check_clean.mjs [--sources] [ROOT]   (ROOT defaults to the repo)
// --sources skips the generated ac/index.html (run-tests.sh uses it, because
// the page is rebuilt afterwards; build.sh scans everything after embedding).
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ENCODED = [
  "YWxwaGEgY2VudGF1cmkKc21hYwpzaWQgbWVpZXIKbWVpZXIncwpjcm9zc2ZpcmUKZmlyYXhp",
  "cwphcG9seXRvbgpwbGFuZXRmYWxsCmNvbW1saW5rCm1pbmR3b3JtCm1pbmQgd29ybQp6YWto",
  "YXJvdgpkZWlyZHJlCm1pcmlhbQpzYW50aWFnbwpzaGVuZy1qaQpcYnlhbmdcYgpcYmxhbFxi",
  "Cm1vcmdhbgpcYmRvbWFpXGIKcHJhdmluCnByb2tob3IKY29yYXpvbgpha2kgemV0YQpqdWRh",
  "YQpjaGEgZGF3bgpzcGFydGFuIGZlZGVyYXRpb24KZ2FpYW4KcGVhY2VrZWVwaW5nIGZvcmNl",
  "cwpodW1hbiBoaXZlCmRhdGEgYW5nZWxzCmJlbGlldmVycwp1bml2ZXJzaXR5IG9mIHBsYW5l",
  "dApjeWJlcm5ldGljIGNvbnNjaW91c25lc3MKZnJlZSBkcm9uZXMKbmF1dGlsdXMgcGlyYXRl",
  "cwptYW5pZm9sZCBjYXVsCmNhcmV0YWtlcnMKdXN1cnBlcnMKc2NvdXQgcGF0cm9sCmNvbG9u",
  "eSBwb2QKbWlzc2lvbiB5ZWFyCnN1cHBseSBjcmF3bGVyCnByb2JlIHRlYW0Kc2VhIGZvcm1l",
  "cgppc2xlIG9mIHRoZSBkZWVwCmxvY3VzdHMgb2YgY2hpcm9uCmJhdHRsZSBvZ3JlCnNwb3Jl",
  "IGxhdW5jaGVyCmhvdmVydGFuawpuZWVkbGVqZXQKZ3JhdnNoaXAKc2VhbHVyawp0YWNoeW9u",
  "CmdlbmVqYWNrCm5hbm9ob3NwaXRhbApicm9vZCBwaXQKcHJlc3N1cmUgZG9tZQpodW50ZXIt",
  "c2Vla2VyCnRlbGVwYXRoaWMgbWF0cml4CmJ1bGsgbWF0dGVyCnZvaWNlIG9mIHBsYW5ldAp0",
  "ZW1wbGUgb2YgcGxhbmV0Cmh1bWFuIGdlbm9tZQp1bml2ZXJzYWwgdHJhbnNsYXRvcgpjaXRp",
  "emVucycgZGVmZW5zZQplbXBhdGggZ3VpbGQKY2xpbmljYWwgaW1tb3J0YWxpdHkKc2luZ3Vs",
  "YXJpdHkgaW5kdWN0b3IKY3lib3JnIGZhY3RvcnkKZHJlYW0gdHdpc3RlcgpuZXVyYWwgYW1w",
  "bGlmaWVyCm5lc3N1cwptYXJpdGltZSBjb250cm9sCnZpcnR1YWwgd29ybGQKY2xvdWRiYXNl",
  "CnBsYW5ldGFyeSB0cmFuc2l0CnNlbGYtYXdhcmUgbWFjaGluZQp0aGVvcnkgb2YgZXZlcnl0",
  "aGluZwphc2NlbnQgdG8gdHJhbnNjZW5kZW5jZQpoYWIgY29tcGxleApoYWIgZG9tZQpuZXR3",
  "b3JrIG5vZGUKcmVjeWNsaW5nIHRhbmsKcGxhbmV0YXJ5IGNvdW5jaWwKY2VudGF1cmkKY2hp",
  "cm9uCnhlbm9mdW5ndXMKY2l2aWxpemF0aW9uCm1hc3RlciBvZiBvcmlvbgpmcmVlY2l2Cm9w",
  "ZW5jaXYKc3RlbGxhcmlzCmlyb24gbWFuCnRpbWUgd2FycApiZWxsIGN1cnZlCmxvb2sgZmly",
  "c3QKYmxpbmQgcmVzZWFyY2gKaW50ZW5zZSByaXZhbHJ5CmRvIG9yIGRpZQp0ZWNoIHN0YWdu",
  "YXRpb24Kc3BvaWxzIG9mIHdhcgp1bml0eSBzY2F0dGVyCnRyYW5zY2VuZGVudCB0aG91Z2h0",
  "cwpwbGFuZXQgYnVzdGVyCnNlY3JldHMgb2YgdGhlIGh1bWFuIGJyYWluCnZlbmRldHRhCnNl",
  "ZXRoaW5nCmZ1dHVyZSBzb2NpZXR5CnN1cHJlbWUgZWxlY3Rpb24KY29ybmVyIHRoZSBlbmVy",
  "Z3kgbWFya2V0CmhhYiBibG9jawpwbGFuZXQgcGVhcmw="
].join("");

const decode = () => Buffer.from(ENCODED, "base64").toString("utf8").split("\n").filter(Boolean);
if (process.argv[2] === "--add") {
  const all = decode().concat(process.argv.slice(3));
  const b = Buffer.from(all.join("\n")).toString("base64");
  console.log(b.match(/.{1,72}/g).map((s) => '  "' + s + '"').join(",\n"));
  process.exit(0);
}
const terms = decode().map((t) => ({ t, re: new RegExp(t, "i") }));
const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const sourcesOnly = process.argv.includes("--sources");
const root = resolve(args[0] || join(here, "..", ".."));

function listFiles() {
  try {
    const out = execFileSync("git", ["-C", root, "ls-files", "-z", "--cached", "--others", "--exclude-standard"], { maxBuffer: 1 << 28 });
    return out.toString("utf8").split("\0").filter(Boolean);
  } catch (e) {
    const acc = [];
    const walk = (d) => {
      for (const n of readdirSync(d)) {
        if (n === ".git") continue;
        const p = join(d, n);
        if (statSync(p).isDirectory()) walk(p); else acc.push(relative(root, p));
      }
    };
    walk(root);
    return acc;
  }
}

const hits = [];
let scanned = 0;
for (const f of listFiles()) {
  if (f.startsWith(".git/") || f.startsWith("ac/obj/") || f.includes("/obj/")) continue;
  if (sourcesOnly && f === "ac/index.html") continue;
  for (const { t, re } of terms) if (re.test(f)) hits.push([f, 0, t.length > 0 ? "file name" : ""]);
  let buf;
  try { buf = readFileSync(join(root, f)); } catch (e) { continue; }
  if (buf.includes(0)) continue;   // binary
  scanned++;
  const lines = buf.toString("latin1").split("\n");
  for (let i = 0; i < lines.length; i++) {
    // The wasm payload of the generated page is one long base64 run; random
    // letters in it can spell a short term, so runs of 2000+ base64 characters are skipped.
    const text = lines[i].length > 2000 ? lines[i].replace(/[A-Za-z0-9+\/=]{2000,}/g, "") : lines[i];
    for (const { re } of terms) if (re.test(text)) { hits.push([f, i + 1, "banned term"]); break; }
  }
}
if (hits.length) {
  const per = new Map();
  for (const [f] of hits) per.set(f, (per.get(f) || 0) + 1);
  console.error("clean-room check FAILED: " + hits.length + " hits in " + per.size + " files");
  for (const [f, n] of [...per].sort((a, b) => b[1] - a[1])) console.error("  " + n + "  " + f);
  if (process.env.CLEAN_VERBOSE) for (const [f, l] of hits.slice(0, 400)) console.error("  " + f + ":" + l);
  process.exit(1);
}
console.log("clean-room check ok: " + terms.length + " terms, " + scanned + " text files scanned, no hits");
