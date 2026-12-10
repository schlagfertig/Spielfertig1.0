import { register } from "node:module";

register(new URL("./ext-loader.mjs", import.meta.url));

const { orderBands } = await import("../src/core.js");

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

const bands = [
  { id: "a", name: "Alpha" },
  { id: "b", name: "Beta" },
  { id: "c", name: "Gamma" },
  { id: "d", name: "Delta" },
];

const ordered = orderBands(bands, ["c", "gone", "a", "a"]);
assert(ordered.map(b => b.id).join(",") === "c,a,b,d", "stored order, then new bands, removed ids ignored");
assert(ordered[0] === bands[2] && ordered[2] === bands[1], "keeps the original band objects");

const numbered = orderBands([{ id: 1 }, { id: 2 }, { id: 3 }], ["2", 9, 1]);
assert(numbered.map(b => b.id).join(",") === "2,1,3", "string and number ids match, unknown ids drop");

assert(orderBands(bands, null).map(b => b.id).join(",") === "a,b,c,d", "missing order keeps the default order");
assert(orderBands(bands, []).map(b => b.id).join(",") === "a,b,c,d", "empty order keeps the default order");
assert(orderBands(null, ["a"]).length === 0, "no bands stays empty");
assert(orderBands([{ id: "a" }, { id: null }, { id: "b" }], ["b"]).map(b => b.id).join(",") === "b,a", "rows without an id are skipped");

if (failed) {
  console.error(failed + " assertion(s) failed");
  process.exit(1);
}
console.log("band order checks passed");
