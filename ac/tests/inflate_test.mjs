// The page's built-in inflater (used when DecompressionStream is missing)
// against Node's zlib: stored, fixed and dynamic blocks, plus CRC-32.
import { readFileSync } from "node:fs";
import zlib from "node:zlib";
const page = readFileSync(new URL("../web/template.html", import.meta.url), "utf8");
const a = page.indexOf("function inflateJS"), b = page.indexOf("async function readEntry");
const { inflateJS, crc32 } = new Function(page.slice(a, b) + "; return { inflateJS, crc32 };")();
let seed = 7919; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) >>> 16) & 255;
const cases = [];
const text = Buffer.from("#TECHNOLOGY\n" + "Centauri Ecology, Ecology, 1, 0, None, None, 000000000\n".repeat(400));
const noise = Buffer.from(Array.from({ length: 70000 }, rnd));
for (const level of [0, 1, 6, 9]) for (const [name, buf] of [["text", text], ["noise", noise], ["empty", Buffer.alloc(0)], ["one", Buffer.from("x")]])
  cases.push([name + "/L" + level, buf, zlib.deflateRawSync(buf, { level })]);
cases.push(["fixed", text, zlib.deflateRawSync(text, { strategy: zlib.constants.Z_FIXED })]);
let fail = 0;
for (const [name, raw, packed] of cases) {
  const got = Buffer.from(inflateJS(new Uint8Array(packed)));
  if (!got.equals(raw)) { console.error("inflate mismatch " + name); fail++; }
}
if (crc32(new Uint8Array(text)) !== zlib.crc32(text)) { console.error("crc32 mismatch"); fail++; }
if (fail) process.exit(1);
console.log("inflate ok: " + cases.length + " cases match zlib, crc32 ok");
