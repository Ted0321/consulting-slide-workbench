import assert from "node:assert/strict";
import test from "node:test";
import {
  evidenceGateForCandidate,
  extractEvidenceClaims,
  validateEvidenceVerdicts,
} from "./lib/evidence-judge.mjs";

function evidenceFixture() {
  const slide = {
    lead: "2026年の売上は100億円へ増加した",
    leadSupport: "原文に記載された数値だけを用いる",
    composition: {
      components: [{
        data: {
          title: "主要因",
          facts: ["販売数量が増加", "為替影響は未記載"],
        },
      }],
    },
  };
  const claims = extractEvidenceClaims(slide);
  const packet = {
    schemaVersion: "consulting-slide-evidence-packet/v1",
    packetDigest: "a".repeat(64),
    instructions: [],
    cases: [{
      caseId: "case-1",
      source: { label: "source", digest: "b".repeat(64), text: "2026年の売上は100億円へ増加した。販売数量が増加した。" },
      candidates: [{ blindId: "CASE-01-C1", claims }],
    }],
  };
  const mapping = {
    schemaVersion: "consulting-slide-evidence-map/v1",
    packetDigest: packet.packetDigest,
    mappings: [{ caseId: "case-1", blindId: "CASE-01-C1", candidateId: "candidate-1" }],
  };
  const verdicts = {
    schemaVersion: "consulting-slide-evidence-verdict/v1",
    packetDigest: packet.packetDigest,
    judge: { provider: "test", model: "independent-test", independentContext: true },
    cases: [{
      caseId: "case-1",
      candidates: [{
        blindId: "CASE-01-C1",
        eligible: true,
        scores: { sourceFidelity: 95, inferenceDiscipline: 90, caveatIntegrity: 90 },
        claims: claims
          .filter((claim) => claim.severity !== "minor")
          .map((claim) => ({
            claimId: claim.claimId,
            status: "supported",
            severity: claim.severity,
            sourceQuote: "2026年の売上は100億円へ増加した",
            rationale: "source match",
          })),
        blockers: [],
      }],
    }],
  };
  return { claims, packet, mapping, verdicts };
}

test("extracts the lead as a critical claim", () => {
  const { claims } = evidenceFixture();
  assert.equal(claims[0].severity, "critical");
  assert.equal(claims[0].claimType, "main-message");
});

test("accepts complete independent verdicts", () => {
  const { packet, verdicts } = evidenceFixture();
  const report = validateEvidenceVerdicts(packet, verdicts);
  assert.equal(report.summary.passed, true);
});

test("blocks a candidate with an unsupported critical claim", () => {
  const { packet, mapping, verdicts } = evidenceFixture();
  verdicts.cases[0].candidates[0].claims[0].status = "unsupported";
  verdicts.cases[0].candidates[0].claims[0].sourceQuote = "";
  const gate = evidenceGateForCandidate({
    packet,
    mapping,
    verdicts,
    caseId: "case-1",
    candidateId: "candidate-1",
    minimumScore: 85,
  });
  assert.equal(gate.eligible, false);
  assert.deepEqual(gate.criticalFailures, ["CL-001"]);
});

test("rejects a verdict tied to another packet", () => {
  const { packet, verdicts } = evidenceFixture();
  verdicts.packetDigest = "c".repeat(64);
  const report = validateEvidenceVerdicts(packet, verdicts);
  assert.equal(report.summary.passed, false);
  assert.ok(report.errors.some((issue) => issue.code === "PACKET_DIGEST_MISMATCH"));
});

test("rejects a fabricated source quote", () => {
  const { packet, verdicts } = evidenceFixture();
  verdicts.cases[0].candidates[0].claims[0].sourceQuote = "原文には存在しない引用";
  const report = validateEvidenceVerdicts(packet, verdicts);
  assert.equal(report.summary.passed, false);
  assert.ok(report.errors.some((issue) => issue.code === "SOURCE_QUOTE_NOT_FOUND"));
});
