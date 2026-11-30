// Prints the oracle lines from Colony4X v0.9 game.js (repo root), in the
// same format as `ac_check oracle`. game.js is the reference, not ported.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const G = createRequire(import.meta.url)(path.join(here, "..", "..", "game.js"));
// game.js keeps rand/ri private; they are reproduced here verbatim from
// game.js line 165-166 and checked against G.hash below.
function rand(S){let t=(S.rs=(S.rs+0x6D2B79F5)|0);t=Math.imul(t^(t>>>15),1|t);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;}
function ri(S,n){return Math.floor(rand(S)*n);}
const seeds = [1, 7919, -5, 2147483647, 0];
const out = [];
for (const s of seeds) {
  let S = { rs: s | 0 };
  for (let i = 1; i <= 10000; i++) out.push(`R ${s} ${i} ${rand(S) * 4294967296}`);
  S = { rs: s | 0 };
  for (let i = 1; i <= 10000; i++) { const n = 1 + (i * 37) % 1009; out.push(`B ${s} ${i} ${n} ${ri(S, n)}`); }
  S = { rs: s | 0, units: [], cities: [], factions: [], dip: null };
  for (let i = 1; i <= 10000; i++) { rand(S); out.push(`H ${s} ${i} ${G.hash(S)}`); }
}
process.stdout.write(out.join("\n") + "\n");
