import fs from "node:fs/promises";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runPipeline } from "./run-pipeline.mjs";
import { parseArgs, readJson, writeJson } from "./lib/runtime.mjs";
import { validateBlueprint } from "./validate-blueprint.mjs";
import { evidenceGateForCandidate, validateEvidenceVerdicts } from "./lib/evidence-judge.mjs";
import {
  validateCandidateEvidenceTrace,
  validateEvidenceLedger,
} from "./lib/evidence-ledger.mjs";

const SCORE_KEYS = ["sourceFidelity", "relationshipFit", "messageSupport", "densityPotential", "editability"];
const SIGNATURE_KEYS = ["topology", "readingPath", "dominantAnchor", "dominantVisual", "zoneStructure", "mappingMethod"];
const RELATIONSHIP_SIGNATURE_KEYS = ["primaryRelation", "argumentEntry", "argumentExit", "supportingRelation", "evidenceStrategy"];
const RELATIONSHIP_CORE_KEYS = ["primaryRelation", "argumentEntry", "argumentExit"];
const RENDERER_REVISION = "compound-renderers/2026-07-23.2";

function semanticTotal(candidate) {
  return SCORE_KEYS.reduce((sum, key) => sum + Number(candidate.semanticScore?.[key] || 0), 0);
}

function signatureDistance(left, right) {
  return SIGNATURE_KEYS.reduce(
    (count, key) => count + (String(left.layoutSignature?.[key] || "") !== String(right.layoutSignature?.[key] || "") ? 1 : 0),
    0,
  );
}

function relationshipSignatureDistance(left, right, keys = RELATIONSHIP_SIGNATURE_KEYS) {
  return keys.reduce(
    (count, key) => count + (String(left.relationshipSignature?.[key] || "") !== String(right.relationshipSignature?.[key] || "") ? 1 : 0),
    0,
  );
}

export function validateCandidateSet(candidateSet, { requireRelationshipDiversity = false } = {}) {
  const errors = [];
  const warnings = [];
  if (candidateSet?.schemaVersion !== "consulting-slide-candidate-set/v1") {
    errors.push({ code: "SCHEMA_VERSION", path: "schemaVersion" });
  }
  if (!Array.isArray(candidateSet?.cases) || candidateSet.cases.length === 0) {
    errors.push({ code: "CASES_REQUIRED", path: "cases" });
  }
  for (const [caseIndex, testCase] of (candidateSet?.cases || []).entries()) {
    const base = `cases[${caseIndex}]`;
    if (!testCase.id || !testCase.source?.label) errors.push({ code: "CASE_ID_SOURCE_REQUIRED", path: base });
    if (!Array.isArray(testCase.candidates) || testCase.candidates.length !== 3) {
      errors.push({ code: "THREE_CANDIDATES_REQUIRED", path: `${base}.candidates` });
      continue;
    }
    const ids = new Set();
    for (const [candidateIndex, candidate] of testCase.candidates.entries()) {
      const candidateBase = `${base}.candidates[${candidateIndex}]`;
      if (!candidate.id || ids.has(candidate.id)) errors.push({ code: "CANDIDATE_ID_INVALID", path: `${candidateBase}.id` });
      ids.add(candidate.id);
      for (const key of SCORE_KEYS) {
        const value = Number(candidate.semanticScore?.[key]);
        if (!Number.isFinite(value) || value < 0 || value > 20) {
          errors.push({ code: "SEMANTIC_SCORE_INVALID", path: `${candidateBase}.semanticScore.${key}`, value });
        }
      }
      const total = semanticTotal(candidate);
      if (total < 70) warnings.push({ code: "SEMANTIC_SCORE_LOW", path: candidateBase, value: total });
      for (const key of SIGNATURE_KEYS) {
        if (!String(candidate.layoutSignature?.[key] || "").trim()) {
          errors.push({ code: "LAYOUT_SIGNATURE_REQUIRED", path: `${candidateBase}.layoutSignature.${key}` });
        }
      }
      if (requireRelationshipDiversity) {
        for (const key of RELATIONSHIP_SIGNATURE_KEYS) {
          if (!String(candidate.relationshipSignature?.[key] || "").trim()) {
            errors.push({ code: "RELATIONSHIP_SIGNATURE_REQUIRED", path: `${candidateBase}.relationshipSignature.${key}` });
          }
        }
      }
      const blueprint = {
        schemaVersion: candidate.blueprintVersion || "consulting-slide-blueprint/v2",
        deck: {
          deckLabel: candidateSet.deckLabel,
          slides: [candidate.slide],
        },
      };
      const report = validateBlueprint(blueprint);
      for (const issue of report.errors) {
        errors.push({ ...issue, path: `${candidateBase}.slide.${issue.path}` });
      }
    }
    for (let left = 0; left < testCase.candidates.length; left += 1) {
      for (let right = left + 1; right < testCase.candidates.length; right += 1) {
        const distance = signatureDistance(testCase.candidates[left], testCase.candidates[right]);
        if (distance < 3) {
          errors.push({
            code: "CANDIDATES_NOT_MATERIALLY_DIFFERENT",
            path: `${base}.candidates`,
            value: { left: testCase.candidates[left].id, right: testCase.candidates[right].id, distance },
          });
        }
        if (requireRelationshipDiversity) {
          const relationshipDistance = relationshipSignatureDistance(
            testCase.candidates[left],
            testCase.candidates[right],
          );
          const coreDistance = relationshipSignatureDistance(
            testCase.candidates[left],
            testCase.candidates[right],
            RELATIONSHIP_CORE_KEYS,
          );
          if (relationshipDistance < 2 || coreDistance < 1) {
            errors.push({
              code: "CANDIDATE_ARGUMENTS_NOT_MATERIALLY_DIFFERENT",
              path: `${base}.candidates`,
              value: {
                left: testCase.candidates[left].id,
                right: testCase.candidates[right].id,
                relationshipDistance,
                coreDistance,
              },
            });
          }
        }
      }
    }
  }
  return {
    schema: "consulting-slide-candidate-validation/v1",
    summary: {
      cases: candidateSet?.cases?.length || 0,
      errors: errors.length,
      warnings: warnings.length,
      passed: errors.length === 0,
    },
    errors,
    warnings,
  };
}

async function evaluateCandidate({ candidateSet, testCase, candidate, workspace, evidenceContext }) {
  const candidateDir = path.join(workspace, "candidates", testCase.id, candidate.id);
  const blueprintPath = path.join(candidateDir, "blueprint.json");
  const cachedSummaryPath = path.join(candidateDir, "pipeline-summary.json");
  const cacheMetaPath = path.join(candidateDir, "candidate-cache.json");
  const fingerprint = crypto
    .createHash("sha256")
    .update(JSON.stringify({ revision: RENDERER_REVISION, candidate }))
    .digest("hex");
  const blueprint = {
    schemaVersion: candidate.blueprintVersion || "consulting-slide-blueprint/v2",
    deck: { deckLabel: candidateSet.deckLabel, slides: [candidate.slide] },
  };
  await writeJson(blueprintPath, blueprint);
  let summary;
  try {
    const cacheMeta = await readJson(cacheMetaPath);
    if (cacheMeta.fingerprint !== fingerprint) {
      const stale = new Error("Candidate input or renderer revision changed");
      stale.code = "STALE_CANDIDATE_CACHE";
      throw stale;
    }
    summary = await readJson(cachedSummaryPath);
    if (Number(summary?.quality?.total || 0) < 95) {
      const stale = new Error("Cached candidate is below the current quality floor");
      stale.code = "STALE_QUALITY_CACHE";
      throw stale;
    }
  } catch (error) {
    if (!["ENOENT", "STALE_QUALITY_CACHE", "STALE_CANDIDATE_CACHE"].includes(error?.code)) throw error;
    summary = await runPipeline({
      blueprintPath,
      outDir: candidateDir,
      basename: `${testCase.id}-${candidate.id}`,
      enableRepair: true,
      enablePowerPoint: false,
    });
    await writeJson(cacheMetaPath, { schema: "consulting-slide-candidate-cache/v1", fingerprint, rendererRevision: RENDERER_REVISION });
  }
  const semantic = semanticTotal(candidate);
  const artifact = Number(summary.quality?.total || 0);
  const evidence = evidenceContext
    ? evidenceGateForCandidate({
        packet: evidenceContext.packet,
        mapping: evidenceContext.mapping,
        verdicts: evidenceContext.verdicts,
        caseId: testCase.id,
        candidateId: candidate.id,
        minimumScore: evidenceContext.minimumScore,
      })
    : null;
  const eligible = summary.qa === "passed" && summary.quality?.passed === true && (!evidence || evidence.eligible);
  const combinedScore = evidence
    ? semantic * 0.45 + artifact * 0.30 + evidence.score * 0.25
    : semantic * 0.70 + artifact * 0.30;
  return {
    id: candidate.id,
    relationship: candidate.relationship,
    semanticScore: semantic,
    artifactScore: artifact,
    evidence,
    combinedScore: Number(combinedScore.toFixed(1)),
    eligible,
    layoutSignature: candidate.layoutSignature,
    summary,
    slide: candidate.slide,
  };
}

function selectedBlueprint(candidateSet, rankedByCase, choiceIndexes) {
  return {
    schemaVersion: "consulting-slide-blueprint/v2",
    deck: {
      deckLabel: candidateSet.deckLabel,
      slides: rankedByCase.map((ranked, index) => ranked[choiceIndexes[index]].slide),
    },
  };
}

export function shouldRetryWithFallback(summary) {
  return summary?.qa !== "passed" || summary?.quality?.passed !== true;
}

export async function runAdaptivePipeline({
  candidateSetPath,
  outDir,
  basename = "consulting-slide-adaptive",
  enablePowerPoint = false,
  maxAttempts = 3,
  evidencePacketPath,
  evidenceMapPath,
  evidenceVerdictsPath,
  requireEvidenceJudge = false,
  evidenceMinimumScore = 85,
  evidenceLedgerPath,
  requireEvidenceLedger = false,
  requireRelationshipDiversity = false,
}) {
  const candidateSet = await readJson(candidateSetPath);
  const validation = validateCandidateSet(candidateSet, { requireRelationshipDiversity });
  await fs.mkdir(outDir, { recursive: true });
  await writeJson(path.join(outDir, "candidate-set-validation.json"), validation);
  if (!validation.summary.passed) {
    throw new Error(`Candidate set validation failed: ${JSON.stringify(validation.errors)}`);
  }
  let evidenceLedgerContext = null;
  if (evidenceLedgerPath) {
    const ledger = await readJson(evidenceLedgerPath);
    const ledgerValidation = validateEvidenceLedger(ledger);
    const traceValidation = validateCandidateEvidenceTrace(candidateSet, ledger);
    await writeJson(path.join(outDir, "evidence-ledger-validation.json"), ledgerValidation);
    await writeJson(path.join(outDir, "candidate-evidence-trace-validation.json"), traceValidation);
    if (!ledgerValidation.summary.passed) {
      throw new Error(`Evidence Ledger validation failed: ${JSON.stringify(ledgerValidation.errors)}`);
    }
    if (!traceValidation.summary.passed) {
      throw new Error(`Candidate evidence trace validation failed: ${JSON.stringify(traceValidation.errors)}`);
    }
    evidenceLedgerContext = {
      path: path.resolve(evidenceLedgerPath),
      cases: ledgerValidation.summary.cases,
      warnings: ledgerValidation.summary.warnings + traceValidation.summary.warnings,
    };
  } else if (requireEvidenceLedger) {
    throw new Error("Evidence Ledger is required but --evidence-ledger was not supplied");
  }
  let evidenceContext = null;
  const evidencePaths = [evidencePacketPath, evidenceMapPath, evidenceVerdictsPath];
  if (evidencePaths.some(Boolean) && !evidencePaths.every(Boolean)) {
    throw new Error("Evidence Judge requires --evidence-packet, --evidence-map, and --evidence-verdicts together");
  }
  if (evidencePaths.every(Boolean)) {
    const [packet, mapping, verdicts] = await Promise.all([
      readJson(evidencePacketPath),
      readJson(evidenceMapPath),
      readJson(evidenceVerdictsPath),
    ]);
    const evidenceValidation = validateEvidenceVerdicts(packet, verdicts);
    await writeJson(path.join(outDir, "evidence-verdict-validation.json"), evidenceValidation);
    if (!evidenceValidation.summary.passed) {
      throw new Error(`Evidence verdict validation failed: ${JSON.stringify(evidenceValidation.errors)}`);
    }
    if (mapping.packetDigest !== packet.packetDigest) {
      throw new Error("Evidence map packetDigest does not match the packet");
    }
    evidenceContext = { packet, mapping, verdicts, minimumScore: evidenceMinimumScore };
  } else if (requireEvidenceJudge) {
    throw new Error("Evidence Judge is required but no packet, map, and verdict files were supplied");
  }

  const evaluations = [];
  const rankedByCase = [];
  for (const testCase of candidateSet.cases) {
    const caseResults = [];
    for (const candidate of testCase.candidates) {
      caseResults.push(await evaluateCandidate({ candidateSet, testCase, candidate, workspace: outDir, evidenceContext }));
    }
    const ranked = caseResults
      .filter((item) => item.eligible)
      .sort((left, right) => right.combinedScore - left.combinedScore);
    if (ranked.length === 0) throw new Error(`No eligible candidate for ${testCase.id}`);
    evaluations.push({ id: testCase.id, source: testCase.source, candidates: caseResults });
    rankedByCase.push(ranked);
  }

  const choiceIndexes = rankedByCase.map(() => 0);
  const attempts = [];
  let finalSummary = null;
  let finalBlueprintPath = null;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const finalDir = path.join(outDir, `attempt-${attempt + 1}`);
    finalBlueprintPath = path.join(finalDir, "selected.blueprint.json");
    await writeJson(finalBlueprintPath, selectedBlueprint(candidateSet, rankedByCase, choiceIndexes));
    finalSummary = await runPipeline({
      blueprintPath: finalBlueprintPath,
      outDir: finalDir,
      basename,
      enableRepair: true,
      enablePowerPoint,
    });
    attempts.push({
      attempt: attempt + 1,
      choices: rankedByCase.map((ranked, index) => ranked[choiceIndexes[index]].id),
      summary: finalSummary,
    });
    const passed =
      finalSummary.qa === "passed" &&
      finalSummary.quality?.passed === true &&
      finalSummary.layoutDiversity?.passed !== false &&
      finalSummary.powerPointRoundTrip !== "failed";
    if (passed) break;
    if (!shouldRetryWithFallback(finalSummary)) break;
    const replaceable = rankedByCase
      .map((ranked, index) => ({
        index,
        current: ranked[choiceIndexes[index]],
        hasFallback: choiceIndexes[index] + 1 < ranked.length,
      }))
      .filter((item) => item.hasFallback)
      .sort((left, right) => left.current.artifactScore - right.current.artifactScore)[0];
    if (!replaceable) break;
    choiceIndexes[replaceable.index] += 1;
  }

  const passed =
    finalSummary?.qa === "passed" &&
    finalSummary?.quality?.passed === true &&
    finalSummary?.layoutDiversity?.passed !== false &&
    finalSummary?.powerPointRoundTrip !== "failed";
  const report = {
    schema: "consulting-slide-adaptive-run/v1",
    generatedAt: new Date().toISOString(),
    candidateSet: path.resolve(candidateSetPath),
    evidenceJudge: {
      required: requireEvidenceJudge,
      active: Boolean(evidenceContext),
      minimumScore: evidenceMinimumScore,
    },
    evidenceLedger: {
      required: requireEvidenceLedger,
      active: Boolean(evidenceLedgerContext),
      ...evidenceLedgerContext,
    },
    relationshipDiversity: {
      required: requireRelationshipDiversity,
      passed: validation.summary.passed,
    },
    selectionWeights: evidenceContext
      ? { semantic: 0.45, artifact: 0.30, evidence: 0.25 }
      : { semantic: 0.70, artifact: 0.30 },
    evaluations,
    attempts,
    selected: rankedByCase.map((ranked, index) => ({
      caseId: candidateSet.cases[index].id,
      candidateId: ranked[choiceIndexes[index]].id,
      relationship: ranked[choiceIndexes[index]].relationship,
      combinedScore: ranked[choiceIndexes[index]].combinedScore,
    })),
    finalBlueprint: finalBlueprintPath,
    finalSummary,
    passed,
  };
  await writeJson(path.join(outDir, "adaptive-run-report.json"), report);
  return report;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.candidates || !args.outdir) {
    throw new Error("Usage: run-adaptive-pipeline.mjs --candidates <candidate-set.json> --outdir <directory> [--basename name] [--powerpoint] [--max-attempts 3] [--evidence-ledger file --require-evidence-ledger] [--require-relationship-diversity] [--evidence-packet file --evidence-map file --evidence-verdicts file --require-evidence-judge]");
  }
  const report = await runAdaptivePipeline({
    candidateSetPath: path.resolve(String(args.candidates)),
    outDir: path.resolve(String(args.outdir)),
    basename: String(args.basename || "consulting-slide-adaptive"),
    enablePowerPoint: Boolean(args.powerpoint),
    maxAttempts: Number(args["max-attempts"] || 3),
    evidencePacketPath: args["evidence-packet"] ? path.resolve(String(args["evidence-packet"])) : undefined,
    evidenceMapPath: args["evidence-map"] ? path.resolve(String(args["evidence-map"])) : undefined,
    evidenceVerdictsPath: args["evidence-verdicts"] ? path.resolve(String(args["evidence-verdicts"])) : undefined,
    requireEvidenceJudge: Boolean(args["require-evidence-judge"]),
    evidenceMinimumScore: Number(args["evidence-minimum-score"] || 85),
    evidenceLedgerPath: args["evidence-ledger"] ? path.resolve(String(args["evidence-ledger"])) : undefined,
    requireEvidenceLedger: Boolean(args["require-evidence-ledger"]),
    requireRelationshipDiversity: Boolean(args["require-relationship-diversity"]),
  });
  process.stdout.write(`${JSON.stringify({ passed: report.passed, selected: report.selected, final: report.finalSummary }, null, 2)}\n`);
  if (!report.passed) process.exitCode = 2;
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
