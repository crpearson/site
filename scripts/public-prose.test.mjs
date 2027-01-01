// Checks the public prose filter: internal session ids are hidden, model numbers are not.
import assert from "node:assert/strict";
import { plainNote, publicProse } from "../lib/format.ts";

assert.equal(publicProse("Chargery S1500, usually set to 28 V"), "Chargery S1500, usually set to 28 V");
assert.equal(publicProse("spreads (S263/S358/S413), same shape as S386"), "spreads, same shape as an undated night");
assert.equal(publicProse("same shape as S071"), "same shape as an undated night");
assert.equal(
  publicProse("morning SD cleared (floor 3479→3654, imb 191→50)"),
  "morning self-discharge cleared (floor 3479 to 3654, imbalance 191 to 50)",
);
assert.equal(
  publicProse("one cell drops 0.05 V or more more than its other cells"),
  "one cell drops at least 0.05 V more than its other cells",
);
assert.equal(plainNote("average IR 2.883 mOhm"), "average IR 2.883 mΩ");

console.log("public prose checks passed");
