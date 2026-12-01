// Box only: checks that none of the page's original names equals a name
// in a real alphax.txt (case-insensitive). Reads the file locally and
// prints only counts. Usage: node tools/check_names.mjs ALPHAX DUMP
// (DUMP = `ac_check rules ALPHAX` output, for the name offsets).
// Optional FACDIR: a folder of real faction .txt files; the words of their
// first lines are added (our ideologies and leaders must differ too).
import { readFileSync, readdirSync } from "node:fs";
const [ax, dump, facDir] = process.argv.slice(2);
const bytes = readFileSync(ax), dec = new TextDecoder("windows-1252");
const theirs = new Set();
for (const l of readFileSync(dump, "utf8").split("\n")) {
  const p = l.split(" ");
  if (p[0] === "L" && +p[5] > 0) theirs.add(dec.decode(bytes.subarray(+p[4], +p[4] + +p[5])).trim().toLowerCase());
}
if (facDir) for (const f of readdirSync(facDir).filter((x) => /\.txt$/i.test(x))) {
  const lines = dec.decode(readFileSync(facDir + "/" + f)).split(/\r?\n/);
  const at = lines.findIndex((l) => /^#/.test(l) && !/^#(BLURB|DATALINKS)/i.test(l.trim()));
  const head = lines.slice(at + 1).find((l) => l.trim() && !l.trim().startsWith(";")) || "";
  for (const w of head.split(",")) if (w.trim().length > 2) theirs.add(w.trim().toLowerCase());
}
const html = readFileSync(new URL("../web/template.html", import.meta.url), "utf8");
const block = html.slice(html.indexOf("const slots ="), html.indexOf("const KIND_NUM"));
const [ORIGINAL, ORIGINAL_FAC] = new Function(block + "; return [ORIGINAL, ORIGINAL_FAC];")();
let n = 0, clash = 0;
const lists = Object.values(ORIGINAL).concat([ORIGINAL_FAC.map((f) => f.desc), ORIGINAL_FAC.map((f) => f.leader), ORIGINAL_FAC.flatMap((f) => f.leader.split(" "))]);
for (const list of lists) for (const name of list) { n++; if (theirs.has(name.toLowerCase())) { clash++; console.error("same as the original game: " + name); } }
console.log(`names ${clash ? "CLASH" : "ok"}: ${n} original names, ${clash} equal to a name in the file`);
process.exit(clash ? 1 : 0);
