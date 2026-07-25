import assert from "node:assert/strict";
import test from "node:test";
import {
  validateCandidateEvidenceTrace,
  validateEvidenceLedger,
} from "./lib/evidence-ledger.mjs";

function ledgerFixture() {
  return {
    schemaVersion: "consulting-slide-evidence-ledger/v1",
    deckLabel: "LEDGER TEST",
    cases: [{
      id: "case-1",
      source: {
        label: "Source: test",
        text: "売上高は100億円から120億円へ増加した。販売数量の増加が寄与した。ただし、為替影響は開示されていない。",
      },
      evidenceUnits: [
        {
          id: "EV-001",
          kind: "fact",
          statement: "売上高は100億円から120億円へ増加した",
          quote: "売上高は100億円から120億円へ増加した",
          importance: "critical",
          exactValues: ["100億円", "120億円"],
          eligibleRelations: ["comparison", "numeric-bridge"],
        },
        {
          id: "EV-002",
          kind: "fact",
          statement: "販売数量の増加が寄与した",
          quote: "販売数量の増加が寄与した",
          importance: "major",
          eligibleRelations: ["causality"],
        },
        {
          id: "EV-003",
          kind: "caveat",
          statement: "為替影響は開示されていない",
          quote: "為替影響は開示されていない",
          importance: "major",
        },
        {
          id: "EV-004",
          kind: "implication",
          statement: "成長の持続性は数量要因の継続性に左右される",
          importance: "critical",
          supports: ["EV-001", "EV-002"],
        },
      ],
      argumentMap: {
        decisionQuestion: "売上成長の要因と持続性をどう評価するか",
        topic: "売上成長と主要因",
        leadClaim: "売上高は増加し、販売数量が主要因として寄与した",
        leadEvidenceIds: ["EV-001", "EV-002"],
        caveatEvidenceIds: ["EV-003"],
        relationships: [{
          id: "REL-001",
          type: "causality",
          statement: "販売数量の増加が売上増加へ寄与した",
          fromEvidenceIds: ["EV-002"],
          toEvidenceIds: ["EV-001"],
          evidenceIds: ["EV-002"],
          basis: "explicit",
        }],
      },
    }],
  };
}

function candidateSetFixture() {
  const components = [
    { id: "chart", kind: "bar-trend", role: "primary", data: {} },
    { id: "insights", kind: "insight-stack", role: "secondary", data: {} },
  ];
  const slide = {
    id: "S-01",
    topicTitle: "売上成長と主要因",
    lead: "売上高は100億円から120億円へ増加し、販売数量が寄与した",
    source: { label: "Source: test" },
    composition: {
      recipe: "small-multiple-dashboard-with-insights",
      components,
      integration: { mode: "shared-markers", readingOrder: ["chart", "insights"] },
    },
    layoutDecision: {
      candidates: ["dashboard", "full-width", "stacked"],
      selected: "dashboard",
      rationale: "test",
    },
    contentCoverage: { sourceFacts: 3, usedFacts: 3, omittedFacts: [] },
    evidenceTrace: {
      leadEvidenceIds: ["EV-001", "EV-002"],
      componentEvidence: [
        { componentId: "chart", evidenceIds: ["EV-001"] },
        { componentId: "insights", evidenceIds: ["EV-002", "EV-004"] },
      ],
      caveatEvidenceIds: ["EV-003"],
      omittedEvidence: [],
    },
  };
  const signatures = [
    ["dashboard", "top-down", "chart", "small-multiples", "split", "markers"],
    ["evidence", "left-right", "axis", "bar", "horizontal", "axis"],
    ["insight", "center-out", "lead", "annotations", "integrated", "proximity"],
  ];
  return {
    schemaVersion: "consulting-slide-candidate-set/v1",
    deckLabel: "LEDGER TEST",
    cases: [{
      id: "case-1",
      source: { label: "Source: test" },
      candidates: signatures.map((signature, index) => ({
        id: `candidate-${index + 1}`,
        relationship: "comparison and driver",
        blueprintVersion: "consulting-slide-blueprint/v2",
        semanticScore: {
          sourceFidelity: 18,
          relationshipFit: 18,
          messageSupport: 18,
          densityPotential: 18,
          editability: 18,
        },
        layoutSignature: {
          topology: signature[0],
          readingPath: signature[1],
          dominantAnchor: signature[2],
          dominantVisual: signature[3],
          zoneStructure: signature[4],
          mappingMethod: signature[5],
        },
        slide: structuredClone(slide),
      })),
    }],
  };
}

test("accepts an evidence ledger grounded in exact source quotes", () => {
  const report = validateEvidenceLedger(ledgerFixture());
  assert.equal(report.summary.passed, true);
  assert.equal(report.summary.errors, 0);
});

test("rejects a fact quote that does not occur in the source", () => {
  const ledger = ledgerFixture();
  ledger.cases[0].evidenceUnits[0].quote = "存在しない引用";
  const report = validateEvidenceLedger(ledger);
  assert.equal(report.summary.passed, false);
  assert.ok(report.errors.some((issue) => issue.code === "SOURCE_QUOTE_NOT_FOUND"));
});

test("rejects inferred causality before candidate generation", () => {
  const ledger = ledgerFixture();
  ledger.cases[0].argumentMap.relationships[0].basis = "derived";
  const report = validateEvidenceLedger(ledger);
  assert.equal(report.summary.passed, false);
  assert.ok(report.errors.some((issue) => issue.code === "RELATION_REQUIRES_EXPLICIT_EVIDENCE"));
});

test("accepts candidates that trace the lead and every primary component", () => {
  const report = validateCandidateEvidenceTrace(candidateSetFixture(), ledgerFixture());
  assert.equal(report.summary.passed, true);
});

test("blocks a candidate that silently drops critical evidence", () => {
  const candidateSet = candidateSetFixture();
  for (const candidate of candidateSet.cases[0].candidates) {
    candidate.slide.evidenceTrace.componentEvidence[1].evidenceIds = ["EV-002"];
  }
  const report = validateCandidateEvidenceTrace(candidateSet, ledgerFixture());
  assert.equal(report.summary.passed, false);
  assert.ok(report.errors.some((issue) => issue.code === "CRITICAL_EVIDENCE_UNACCOUNTED"));
});
