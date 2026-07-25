import test from "node:test";
import assert from "node:assert/strict";
import {
  layoutVariantSignature,
  resolveLayoutVariant,
  variantsForRecipe,
} from "./lib/layout-variants.mjs";
import {
  compareLayoutFingerprints,
  createLayoutFingerprint,
} from "./lib/layout-fingerprint.mjs";
import { scoreSpatialFit } from "./lib/spatial-fit.mjs";

test("returns three spatial variants for all spatially adaptive recipes", () => {
  assert.deepEqual(
    variantsForRecipe("evidence-band-with-operating-levers"),
    ["stacked", "convergent", "left-to-right"],
  );
  assert.deepEqual(
    variantsForRecipe("roadmap-with-execution-lanes"),
    ["stacked", "matrix", "vertical-spine"],
  );
  assert.deepEqual(
    variantsForRecipe("small-multiple-dashboard-with-insights"),
    ["insight-rail", "chart-grid", "hero-plus-support"],
  );
  assert.deepEqual(
    variantsForRecipe("layered-architecture-with-learning-loop"),
    ["layered", "hub-and-spoke", "left-to-right"],
  );
  assert.deepEqual(
    variantsForRecipe("comparison-matrix-with-decision"),
    ["decision-rail", "criteria-bands", "option-scorecards"],
  );
  assert.deepEqual(
    variantsForRecipe("process-flow-with-governance"),
    ["governance-rail", "swimlane", "stage-gates"],
  );
});

test("defaults to stacked and rejects an unsupported variant", () => {
  assert.equal(
    resolveLayoutVariant({ composition: {} }, "evidence-band-with-operating-levers"),
    "stacked",
  );
  assert.throws(
    () => resolveLayoutVariant({ composition: { layoutVariant: "matrix" } }, "evidence-band-with-operating-levers"),
    /Unsupported layout variant/u,
  );
});

test("layout fingerprints distinguish declared and rendered topology", () => {
  const stackedLayout = {
    slide: { frame: { width: 1920, height: 1080 } },
    elements: [
      { name: "compound-metric-1", bbox: [50, 300, 500, 100] },
      { name: "compound-lever-1", bbox: [50, 520, 500, 200] },
      { name: "compound-governance-1", bbox: [50, 830, 500, 80] },
    ],
  };
  const horizontalLayout = {
    slide: { frame: { width: 1920, height: 1080 } },
    elements: [
      { name: "compound-metric-1", bbox: [50, 360, 350, 180] },
      { name: "compound-lever-1", bbox: [650, 360, 650, 180] },
      { name: "compound-governance-1", bbox: [1450, 360, 400, 180] },
    ],
  };
  const left = createLayoutFingerprint(stackedLayout, {
    signature: layoutVariantSignature("evidence-band-with-operating-levers", "stacked"),
  });
  const right = createLayoutFingerprint(horizontalLayout, {
    signature: layoutVariantSignature("evidence-band-with-operating-levers", "left-to-right"),
  });
  const comparison = compareLayoutFingerprints(left, right);
  assert.ok(comparison.similarity < 0.82);
  assert.ok(comparison.actualSimilarity < 1);
});

test("spatial fit prefers convergence when a target drives multiple responses", () => {
  const slide = {
    composition: {
      recipe: "evidence-band-with-operating-levers",
      components: [
        { kind: "metric-band", data: { metrics: [{ semanticRole: "baseline" }, { semanticRole: "target" }] } },
        { kind: "policy-levers", data: { items: [
          { actions: ["a", "b", "c", "d"] },
          { actions: ["a", "b", "c", "d"] },
          { actions: ["a", "b", "c", "d"] },
        ] } },
        { kind: "governance-loop", data: { stages: [{}, {}, {}] } },
      ],
    },
  };
  assert.ok(scoreSpatialFit(slide, "convergent").score > scoreSpatialFit(slide, "stacked").score);
});

test("spatial fit prefers a matrix when execution steps map to every milestone", () => {
  const slide = {
    composition: {
      recipe: "roadmap-with-execution-lanes",
      components: [
        { kind: "milestone-roadmap", data: { milestones: [{ detail: "a" }, { detail: "b" }, { detail: "c" }] } },
        { kind: "execution-lanes", data: { rows: [
          { content: "scope" },
          { steps: ["set", "execute", "manage"] },
          { content: "govern" },
        ] } },
      ],
    },
  };
  assert.ok(scoreSpatialFit(slide, "matrix").score > scoreSpatialFit(slide, "stacked").score);
});

test("spatial fit prefers a hero dashboard for a long primary series", () => {
  const slide = {
    composition: {
      recipe: "small-multiple-dashboard-with-insights",
      components: [
        { kind: "bar-trend", data: { values: [1, 2, 3, 4, 5] } },
        { kind: "line-trend", data: { series: [{ values: [1, 2, 3] }] } },
        { kind: "diverging-bars", data: { positive: [1, 2, 3, 4, 5] } },
        { kind: "insight-stack", data: { items: [
          { facts: ["a", "b"] },
          { facts: ["c", "d"] },
          { facts: ["e", "f"] },
        ] } },
      ],
    },
  };
  assert.ok(scoreSpatialFit(slide, "hero-plus-support").score > scoreSpatialFit(slide, "chart-grid").score);
});

test("spatial fit prefers a hub when architecture has multiple inputs and outputs", () => {
  const slide = {
    composition: {
      recipe: "layered-architecture-with-learning-loop",
      components: [
        { kind: "value-band", data: { items: [{}, {}, {}] } },
        { kind: "system-core", data: { inputs: [{}, {}, {}], outputs: ["a", "b", "c"], coreBody: "central engine coordinates value delivery" } },
        { kind: "foundation-band", data: { items: [{ title: "a" }, { title: "b" }, { title: "c" }] } },
        { kind: "learning-loop", data: { stages: [{}, {}, {}] } },
      ],
    },
  };
  assert.ok(scoreSpatialFit(slide, "hub-and-spoke").score > scoreSpatialFit(slide, "layered").score);
});

test("spatial fit prefers option scorecards for compact options with explicit verdicts", () => {
  const slide = {
    composition: {
      recipe: "comparison-matrix-with-decision",
      components: [
        { kind: "comparison-matrix", data: {
          rowLabels: ["value", "risk", "speed", "economics"],
          columns: [
            { title: "A", verdict: "lead", rows: ["a", "b", "c", "d"] },
            { title: "B", verdict: "selective", rows: ["a", "b", "c", "d"] },
            { title: "C", verdict: "later", rows: ["a", "b", "c", "d"] },
          ],
        } },
        { kind: "decision-summary", data: { items: [{}, {}, {}] } },
      ],
    },
  };
  assert.ok(
    scoreSpatialFit(slide, "option-scorecards").score
      > scoreSpatialFit(slide, "decision-rail").score,
  );
});

test("spatial fit prefers stage gates for detailed process stages and explicit gates", () => {
  const slide = {
    composition: {
      recipe: "process-flow-with-governance",
      components: [
        { kind: "process-flow", data: { stages: [
          { detail: "define the operational problem and evidence", outputs: ["scope", "baseline"] },
          { detail: "separate automation from accountable human judgment", outputs: ["roles", "exceptions"] },
          { detail: "validate the smallest useful service with customers", outputs: ["offer", "price"] },
          { detail: "return observed failures to the operating standard", outputs: ["log", "revision"] },
        ] } },
        { kind: "governance-loop", data: { stages: [{}, {}, {}], note: "review and update" } },
        { kind: "decision-summary", data: { items: [{}, {}, {}] } },
      ],
    },
  };
  assert.ok(
    scoreSpatialFit(slide, "stage-gates").score
      > scoreSpatialFit(slide, "governance-rail").score,
  );
});
