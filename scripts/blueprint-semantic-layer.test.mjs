import test from "node:test";
import assert from "node:assert/strict";
import { validateBlueprint } from "./validate-blueprint.mjs";

function makeBlueprint(metricRole = "target") {
  return {
    schemaVersion: "consulting-slide-blueprint/v2",
    deck: {
      deckLabel: "Semantic layer test",
      slides: [{
        id: "S-01",
        topicTitle: "需要と対応策",
        lead: "需要目標に対し対応策を別レイヤーで示す",
        source: { label: "test" },
        composition: {
          recipe: "evidence-band-with-operating-levers",
          components: [
            {
              id: "metrics",
              kind: "metric-band",
              role: "primary",
              semanticLayer: "evidence",
              data: {
                metrics: [
                  { value: "100", label: "現在", semanticRole: "baseline" },
                  { value: "150", label: "目標", semanticRole: metricRole },
                ],
              },
            },
            {
              id: "levers",
              kind: "policy-levers",
              role: "secondary",
              semanticLayer: "response",
              data: {},
            },
            {
              id: "governance",
              kind: "governance-loop",
              role: "supporting",
              semanticLayer: "governance",
              data: {},
            },
          ],
          integration: { mode: "shared-markers", readingOrder: ["metrics", "levers", "governance"] },
        },
        layoutDecision: {
          candidates: ["evidence-to-response", "target-led", "governance-led"],
          selected: "evidence-to-response",
          rationale: "目標と対応策を分離する",
        },
        contentCoverage: { sourceFacts: 2, usedFacts: 2, omittedFacts: [] },
      }],
    },
  };
}

test("accepts comparable metrics separated from response measures", () => {
  const report = validateBlueprint(makeBlueprint());
  assert.equal(report.summary.errors, 0);
});

test("rejects a response item placed in the parallel metric band", () => {
  const report = validateBlueprint(makeBlueprint("response"));
  assert.ok(report.errors.some((item) => item.code === "METRIC_BAND_RESPONSE_ITEM"));
});

function makeRoadmapBlueprint(executionLayer = "response") {
  return {
    schemaVersion: "consulting-slide-blueprint/v2",
    deck: {
      deckLabel: "Climate transition semantic test",
      slides: [{
        id: "S-02",
        topicTitle: "カーボンニュートラル移行計画",
        lead: "2050年の到達目標に向け、削減施策と経営管理を別レイヤーで接続する",
        source: { label: "test" },
        composition: {
          recipe: "roadmap-with-execution-lanes",
          components: [
            {
              id: "targets",
              kind: "milestone-roadmap",
              role: "primary",
              semanticLayer: "target",
              data: {},
            },
            {
              id: "measures",
              kind: "execution-lanes",
              role: "secondary",
              semanticLayer: executionLayer,
              data: {},
            },
          ],
          integration: { mode: "phase-alignment", readingOrder: ["targets", "measures"] },
        },
        layoutDecision: {
          candidates: ["roadmap-and-lanes", "target-led", "governance-led"],
          selected: "roadmap-and-lanes",
          rationale: "目標と施策を上下に分離して接続する",
        },
        contentCoverage: { sourceFacts: 2, usedFacts: 2, omittedFacts: [] },
      }],
    },
  };
}

test("accepts climate targets separated from execution measures", () => {
  const report = validateBlueprint(makeRoadmapBlueprint());
  assert.equal(report.summary.errors, 0);
});

test("rejects execution measures mislabeled as a target layer", () => {
  const report = validateBlueprint(makeRoadmapBlueprint("target"));
  assert.ok(report.errors.some((item) => item.code === "COMPONENT_SEMANTIC_LAYER_MISMATCH"));
});

test("rejects partial semantic tagging in a target-to-response recipe", () => {
  const blueprint = makeRoadmapBlueprint();
  delete blueprint.deck.slides[0].composition.components[1].semanticLayer;
  const report = validateBlueprint(blueprint);
  assert.ok(report.errors.some((item) => item.code === "SEMANTIC_LAYER_INCOMPLETE"));
});
