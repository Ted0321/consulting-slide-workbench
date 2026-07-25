import assert from "node:assert/strict";
import test from "node:test";
import {
  shouldRetryWithFallback,
  validateCandidateSet,
} from "./run-adaptive-pipeline.mjs";

function makeSlide(id) {
  return {
    id,
    eyebrow: "TEST",
    pageMarker: id,
    topicTitle: "候補比較テスト",
    lead: "候補比較と検証の動作を確認する",
    source: { label: "Source: test fixture" },
    composition: {
      recipe: "process-flow-with-governance",
      components: [
        { id: `${id}-process`, kind: "process-flow", role: "primary", data: {} },
        { id: `${id}-governance`, kind: "governance-loop", role: "secondary", data: {} },
        { id: `${id}-decision`, kind: "decision-summary", role: "supporting", data: {} },
      ],
      integration: { mode: "phase-alignment", readingOrder: ["process", "governance", "decision"] },
    },
    layoutDecision: {
      candidates: ["process", "comparison", "evidence"],
      selected: "process",
      rationale: "test",
    },
    contentCoverage: { sourceFacts: 3, usedFacts: 3, omittedFacts: [] },
  };
}

function fixture() {
  const signatures = [
    {
      topology: "flow",
      readingPath: "left-right",
      dominantAnchor: "axis",
      dominantVisual: "chevrons",
      zoneStructure: "horizontal",
      mappingMethod: "phase",
    },
    {
      topology: "matrix",
      readingPath: "top-down",
      dominantAnchor: "criteria",
      dominantVisual: "table",
      zoneStructure: "two-column",
      mappingMethod: "comparison",
    },
    {
      topology: "tree",
      readingPath: "center-out",
      dominantAnchor: "core",
      dominantVisual: "branches",
      zoneStructure: "radial",
      mappingMethod: "capability",
    },
  ];
  const relationshipSignatures = [
    {
      primaryRelation: "process",
      argumentEntry: "stage",
      argumentExit: "action",
      supportingRelation: "governance",
      evidenceStrategy: "operational",
    },
    {
      primaryRelation: "comparison",
      argumentEntry: "option",
      argumentExit: "decision",
      supportingRelation: "comparison",
      evidenceStrategy: "mixed",
    },
    {
      primaryRelation: "decomposition",
      argumentEntry: "capability",
      argumentExit: "economics",
      supportingRelation: "convergence",
      evidenceStrategy: "classification",
    },
  ];
  return {
    schemaVersion: "consulting-slide-candidate-set/v1",
    deckLabel: "TEST",
    cases: [{
      id: "test-case",
      source: { label: "Source: test fixture" },
      candidates: signatures.map((layoutSignature, index) => ({
        id: `candidate-${index + 1}`,
        relationship: `relationship-${index + 1}`,
        blueprintVersion: "consulting-slide-blueprint/v2",
        semanticScore: {
          sourceFidelity: 18,
          relationshipFit: 18,
          messageSupport: 18,
          densityPotential: 18,
          editability: 18,
        },
        layoutSignature,
        relationshipSignature: relationshipSignatures[index],
        slide: makeSlide(`T-${index + 1}`),
      })),
    }],
  };
}

test("accepts a case with three materially different candidates", () => {
  const candidateSet = fixture();
  const report = validateCandidateSet(candidateSet);
  assert.equal(report.summary.cases, 1);
  assert.equal(report.summary.errors, 0);
  assert.equal(report.summary.passed, true);
});

test("rejects cosmetic variants with identical layout signatures", () => {
  const candidateSet = fixture();
  candidateSet.cases = [candidateSet.cases[0]];
  candidateSet.cases[0].candidates[1].layoutSignature = {
    ...candidateSet.cases[0].candidates[0].layoutSignature,
  };
  const report = validateCandidateSet(candidateSet);
  assert.equal(report.summary.passed, false);
  assert.ok(report.errors.some((issue) => issue.code === "CANDIDATES_NOT_MATERIALLY_DIFFERENT"));
});

test("rejects semantic scores outside the 0 to 20 range", () => {
  const candidateSet = fixture();
  candidateSet.cases = [candidateSet.cases[0]];
  candidateSet.cases[0].candidates[0].semanticScore.editability = 21;
  const report = validateCandidateSet(candidateSet);
  assert.equal(report.summary.passed, false);
  assert.ok(report.errors.some((issue) => issue.code === "SEMANTIC_SCORE_INVALID"));
});

test("accepts candidates with materially different argument hypotheses", () => {
  const report = validateCandidateSet(fixture(), { requireRelationshipDiversity: true });
  assert.equal(report.summary.passed, true);
});

test("rejects spatially different candidates built on the same argument hypothesis", () => {
  const candidateSet = fixture();
  candidateSet.cases[0].candidates[1].relationshipSignature = {
    ...candidateSet.cases[0].candidates[0].relationshipSignature,
  };
  const report = validateCandidateSet(candidateSet, { requireRelationshipDiversity: true });
  assert.equal(report.summary.passed, false);
  assert.ok(report.errors.some((issue) => issue.code === "CANDIDATE_ARGUMENTS_NOT_MATERIALLY_DIFFERENT"));
});

test("keeps legacy candidate sets compatible when the relationship gate is disabled", () => {
  const candidateSet = fixture();
  for (const candidate of candidateSet.cases[0].candidates) delete candidate.relationshipSignature;
  const report = validateCandidateSet(candidateSet);
  assert.equal(report.summary.passed, true);
});

test("does not replace a valid structure when only PowerPoint desktop is unavailable", () => {
  assert.equal(shouldRetryWithFallback({
    qa: "passed",
    quality: { passed: true },
    powerPointRoundTrip: "failed",
  }), false);
});

test("replaces a candidate when artifact QA fails", () => {
  assert.equal(shouldRetryWithFallback({
    qa: "failed",
    quality: { passed: false },
    powerPointRoundTrip: "not-performed",
  }), true);
});
