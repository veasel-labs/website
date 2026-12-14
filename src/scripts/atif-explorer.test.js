import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import {
  combinations,
  computePassAtK,
  computePassPowK,
} from "./eval-metrics.js";

const explorerSource = await readFile(
  new URL("../components/AtifExplorer.astro", import.meta.url),
  "utf8",
);
const evalsSource = await readFile(
  new URL("../pages/evals.astro", import.meta.url),
  "utf8",
);

describe("eval-metrics combinatorial helpers", () => {
  it("computes combinations accurately", () => {
    assert.equal(combinations(5, 0), 1);
    assert.equal(combinations(5, 2), 10);
    assert.equal(combinations(10, 3), 120);
    assert.equal(combinations(3, 5), 0);
  });

  it("computes unbiased pass@k and strict pass^k consistently with veasel eval score", () => {
    // 4 passing out of 5 trials with k=3:
    // pass@3 = 1 - C(1, 3)/C(5, 3) = 1.0
    // pass^3 = (4/5)^3 = 0.512
    assert.equal(computePassAtK(5, 4, 3), 1);
    assert.ok(Math.abs(computePassPowK(5, 4, 3) - 0.512) < 1e-12);

    // 9 passing out of 10 trials with k=3:
    // pass@3 = 1 - C(1, 3)/C(10, 3) = 1.0
    // pass^3 = (9/10)^3 = 0.729
    assert.equal(computePassAtK(10, 9, 3), 1);
    assert.ok(Math.abs(computePassPowK(10, 9, 3) - 0.729) < 1e-12);

    // 2 passing out of 5 trials with k=2:
    // pass@2 = 1 - C(3, 2)/C(5, 2) = 1 - 3/10 = 0.7
    // pass^2 = (2/5)^2 = 0.16
    assert.ok(Math.abs(computePassAtK(5, 2, 2) - 0.7) < 1e-12);
    assert.ok(Math.abs(computePassPowK(5, 2, 2) - 0.16) < 1e-12);
  });
});

describe("AtifExplorer component and evals.astro integration", () => {
  it("wires AtifExplorer to the real sanitized ATIF-v1.8 JSON samples", () => {
    assert.match(explorerSource, /atif-smoke-0\.131\.0-next\.0\.json/);
    assert.match(explorerSource, /atif-smoke-0\.131\.0-next\.0\.meta\.json/);
    assert.match(explorerSource, /role="listbox"/);
    assert.match(explorerSource, /role="option"/);
    assert.match(explorerSource, /data-atif-sample/);
    assert.match(explorerSource, /data-atif-filter/);
    assert.match(explorerSource, /data-eval-calc/);
    assert.match(explorerSource, /computePassAtK/);
    assert.match(explorerSource, /computePassPowK/);
    assert.match(evalsSource, /<AtifExplorer basePath=\{basePath\} \/>/);
  });
});
