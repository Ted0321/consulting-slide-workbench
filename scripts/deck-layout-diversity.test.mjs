import test from "node:test";
import assert from "node:assert/strict";
import { inspectDeckLayoutDiversity } from "./lib/deck-layout-diversity.mjs";

function fingerprint(orientation, occupancy, signature) {
  return {
    orientation,
    occupancy,
    roles: {
      evidence: { x: orientation === "horizontal" ? 0.25 : 0.5, y: 0.35, count: 2 },
      insight: { x: orientation === "horizontal" ? 0.78 : 0.5, y: 0.72, count: 2 },
    },
    signature,
  };
}

test("flags consecutive slides that repeat the same spatial topology", () => {
  const repeated = fingerprint(
    "horizontal",
    [2, 2, 0, 1, 2, 2, 0, 1, 0, 0, 0, 0],
    {
      topology: "charts-left-insights-right",
      readingPath: "left-to-right",
      dominantAnchor: "left-chart",
      dominantVisual: "dashboard",
      zoneStructure: "left-right",
      mappingMethod: "shared-markers",
    },
  );
  const result = inspectDeckLayoutDiversity([
    { slide: 1, id: "S1", recipe: "dashboard", variant: "rail", fingerprint: repeated },
    { slide: 2, id: "S2", recipe: "dashboard", variant: "rail", fingerprint: repeated },
    { slide: 3, id: "S3", recipe: "dashboard", variant: "rail", fingerprint: repeated },
  ]);
  assert.equal(result.passed, false);
  assert.equal(result.warnings[0].code, "REPEATED_LAYOUT_SEQUENCE");
  assert.equal(result.warnings[0].length, 3);
});

test("passes a deck with materially different consecutive layouts", () => {
  const result = inspectDeckLayoutDiversity([
    {
      slide: 1,
      id: "S1",
      recipe: "dashboard",
      variant: "rail",
      fingerprint: fingerprint("horizontal", [3, 2, 0, 1, 3, 2, 0, 1, 0, 0, 0, 0], {
        topology: "rail",
        readingPath: "left-to-right",
        dominantAnchor: "left",
        dominantVisual: "dashboard",
        zoneStructure: "left-right",
        mappingMethod: "markers",
      }),
    },
    {
      slide: 2,
      id: "S2",
      recipe: "architecture",
      variant: "layered",
      fingerprint: fingerprint("vertical", [1, 1, 1, 1, 0, 0, 0, 0, 2, 2, 2, 2], {
        topology: "layers",
        readingPath: "top-to-bottom",
        dominantAnchor: "center",
        dominantVisual: "architecture",
        zoneStructure: "bands",
        mappingMethod: "layer-flow",
      }),
    },
  ]);
  assert.equal(result.passed, true);
  assert.equal(result.warnings.length, 0);
});

test("compares legacy recipes without a declared layout signature", () => {
  const left = fingerprint("horizontal", [2, 2, 1, 0, 2, 2, 1, 0, 0, 0, 0, 0], null);
  const right = fingerprint("vertical", [1, 0, 0, 0, 1, 0, 0, 0, 2, 2, 2, 2], null);
  const result = inspectDeckLayoutDiversity([
    { slide: 1, id: "S1", recipe: "legacy-a", variant: null, fingerprint: left },
    { slide: 2, id: "S2", recipe: "legacy-b", variant: null, fingerprint: right },
  ]);
  assert.equal(result.comparisons.length, 1);
  assert.equal(result.passed, true);
});
