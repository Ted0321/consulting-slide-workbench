import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const CLAIM_STATUS = new Set(["supported", "partially-supported", "unsupported", "not-verifiable"]);
const CLAIM_SEVERITY = new Set(["critical", "major", "minor"]);
const SCORE_KEYS = ["sourceFidelity", "inferenceDiscipline", "caveatIntegrity"];

function digest(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

function normalizeText(value) {
  return String(value || "").replace(/\s+/gu, " ").trim();
}

function hasSpecificEvidence(value) {
  return /(?:\d|%|％|年|月|日|億|兆|万|人|件|Scope|PDRN|ABF|CO2|CN)/u.test(value);
}

function pushClaim(claims, seen, { text, pathName, severity, claimType }) {
  const normalized = normalizeText(text);
  if (!normalized || normalized.length < 2 || seen.has(normalized)) return;
  seen.add(normalized);
  claims.push({
    claimId: `CL-${String(claims.length + 1).padStart(3, "0")}`,
    text: normalized,
    path: pathName,
    severity,
    claimType,
  });
}

function walkData(value, pathName, claims, seen) {
  if (typeof value === "string") {
    const severity = hasSpecificEvidence(value) ? "major" : "minor";
    pushClaim(claims, seen, {
      text: value,
      pathName,
      severity,
      claimType: hasSpecificEvidence(value) ? "fact-or-specific-synthesis" : "synthesis",
    });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkData(item, `${pathName}[${index}]`, claims, seen));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      walkData(item, `${pathName}.${key}`, claims, seen);
    }
  }
}

export function extractEvidenceClaims(slide) {
  const claims = [];
  const seen = new Set();
  pushClaim(claims, seen, {
    text: slide.lead,
    pathName: "lead",
    severity: "critical",
    claimType: "main-message",
  });
  if (slide.leadSupport) {
    pushClaim(claims, seen, {
      text: slide.leadSupport,
      pathName: "leadSupport",
      severity: "major",
      claimType: "supporting-message",
    });
  }
  for (const [index, component] of (slide.composition?.components || []).entries()) {
    walkData(component.data, `composition.components[${index}].data`, claims, seen);
  }
  return claims;
}

export async function createEvidenceJudgePacket(candidateSet, { baseDir = process.cwd() } = {}) {
  const cases = [];
  const mappings = [];
  for (const [caseIndex, testCase] of candidateSet.cases.entries()) {
    if (!testCase.source?.path) {
      throw new Error(`Evidence Judge requires cases[${caseIndex}].source.path`);
    }
    const sourcePath = path.resolve(baseDir, testCase.source.path);
    const sourceText = await fs.readFile(sourcePath, "utf8");
    const sourceDigest = digest(sourceText);
    const candidates = testCase.candidates.map((candidate, candidateIndex) => {
      const blindId = `CASE-${String(caseIndex + 1).padStart(2, "0")}-C${candidateIndex + 1}`;
      mappings.push({ caseId: testCase.id, blindId, candidateId: candidate.id });
      return {
        blindId,
        claims: extractEvidenceClaims(candidate.slide),
      };
    });
    cases.push({
      caseId: testCase.id,
      source: {
        label: testCase.source.label,
        digest: sourceDigest,
        text: sourceText,
      },
      candidates,
    });
  }
  const packetCore = {
    schemaVersion: "consulting-slide-evidence-packet/v1",
    cases,
  };
  const packet = {
    ...packetCore,
    packetDigest: digest(JSON.stringify(packetCore)),
    instructions: [
      "Judge only whether each claim is supported by the supplied source.",
      "Do not reward layout, writing style, brand familiarity, or apparent business plausibility.",
      "Use unsupported when the source contradicts or does not establish the claim.",
      "Use not-verifiable when the source excerpt is insufficient.",
      "A synthesis may be supported only when every material link is grounded in the source.",
      "Return JSON only and follow consulting-slide-evidence-verdict/v1.",
    ],
  };
  const mapping = {
    schemaVersion: "consulting-slide-evidence-map/v1",
    packetDigest: packet.packetDigest,
    mappings,
  };
  return { packet, mapping };
}

function evidenceScore(candidateVerdict) {
  return SCORE_KEYS.reduce((sum, key) => sum + Number(candidateVerdict.scores?.[key] || 0), 0) / SCORE_KEYS.length;
}

export function validateEvidenceVerdicts(packet, verdicts) {
  const errors = [];
  if (verdicts?.schemaVersion !== "consulting-slide-evidence-verdict/v1") {
    errors.push({ code: "VERDICT_SCHEMA_VERSION", path: "schemaVersion" });
  }
  if (verdicts?.packetDigest !== packet.packetDigest) {
    errors.push({ code: "PACKET_DIGEST_MISMATCH", path: "packetDigest" });
  }
  if (
    verdicts?.judge?.independentContext !== true ||
    !normalizeText(verdicts?.judge?.provider) ||
    !normalizeText(verdicts?.judge?.model)
  ) {
    errors.push({ code: "INDEPENDENT_JUDGE_METADATA_REQUIRED", path: "judge" });
  }
  const caseVerdicts = new Map((verdicts?.cases || []).map((item) => [item.caseId, item]));
  for (const packetCase of packet.cases) {
    const caseVerdict = caseVerdicts.get(packetCase.caseId);
    if (!caseVerdict) {
      errors.push({ code: "CASE_VERDICT_MISSING", path: `cases.${packetCase.caseId}` });
      continue;
    }
    const candidateVerdicts = new Map((caseVerdict.candidates || []).map((item) => [item.blindId, item]));
    for (const packetCandidate of packetCase.candidates) {
      const candidateVerdict = candidateVerdicts.get(packetCandidate.blindId);
      if (!candidateVerdict) {
        errors.push({ code: "CANDIDATE_VERDICT_MISSING", path: `cases.${packetCase.caseId}.${packetCandidate.blindId}` });
        continue;
      }
      for (const key of SCORE_KEYS) {
        const value = Number(candidateVerdict.scores?.[key]);
        if (!Number.isFinite(value) || value < 0 || value > 100) {
          errors.push({ code: "EVIDENCE_SCORE_INVALID", path: `${packetCandidate.blindId}.scores.${key}`, value });
        }
      }
      const claimVerdicts = new Map((candidateVerdict.claims || []).map((item) => [item.claimId, item]));
      for (const claim of packetCandidate.claims.filter((item) => item.severity !== "minor")) {
        const claimVerdict = claimVerdicts.get(claim.claimId);
        if (!claimVerdict) {
          errors.push({ code: "CLAIM_VERDICT_MISSING", path: `${packetCandidate.blindId}.${claim.claimId}` });
          continue;
        }
        if (!CLAIM_STATUS.has(claimVerdict.status)) {
          errors.push({ code: "CLAIM_STATUS_INVALID", path: `${packetCandidate.blindId}.${claim.claimId}.status` });
        }
        if (!CLAIM_SEVERITY.has(claimVerdict.severity) || claimVerdict.severity !== claim.severity) {
          errors.push({ code: "CLAIM_SEVERITY_INVALID", path: `${packetCandidate.blindId}.${claim.claimId}.severity` });
        }
        if (["supported", "partially-supported"].includes(claimVerdict.status) && !normalizeText(claimVerdict.sourceQuote)) {
          errors.push({ code: "SUPPORTED_QUOTE_REQUIRED", path: `${packetCandidate.blindId}.${claim.claimId}.sourceQuote` });
        } else if (
          ["supported", "partially-supported"].includes(claimVerdict.status) &&
          !normalizeText(packetCase.source.text).includes(normalizeText(claimVerdict.sourceQuote))
        ) {
          errors.push({ code: "SOURCE_QUOTE_NOT_FOUND", path: `${packetCandidate.blindId}.${claim.claimId}.sourceQuote` });
        }
      }
    }
  }
  return {
    schema: "consulting-slide-evidence-verdict-validation/v1",
    summary: { errors: errors.length, passed: errors.length === 0 },
    errors,
  };
}

export function evidenceGateForCandidate({ packet, mapping, verdicts, caseId, candidateId, minimumScore = 85 }) {
  const mapEntry = mapping.mappings.find((item) => item.caseId === caseId && item.candidateId === candidateId);
  if (!mapEntry) throw new Error(`Evidence mapping not found for ${caseId}/${candidateId}`);
  const packetCase = packet.cases.find((item) => item.caseId === caseId);
  const packetCandidate = packetCase?.candidates.find((item) => item.blindId === mapEntry.blindId);
  const caseVerdict = verdicts.cases.find((item) => item.caseId === caseId);
  const candidateVerdict = caseVerdict?.candidates.find((item) => item.blindId === mapEntry.blindId);
  if (!packetCandidate || !candidateVerdict) throw new Error(`Evidence verdict not found for ${caseId}/${candidateId}`);
  const verdictByClaim = new Map(candidateVerdict.claims.map((item) => [item.claimId, item]));
  const criticalFailures = packetCandidate.claims
    .filter((claim) => claim.severity === "critical")
    .filter((claim) => {
      const status = verdictByClaim.get(claim.claimId)?.status;
      return status === "unsupported" || status === "not-verifiable" || !status;
    })
    .map((claim) => claim.claimId);
  const score = Number(evidenceScore(candidateVerdict).toFixed(1));
  return {
    blindId: mapEntry.blindId,
    score,
    eligible: candidateVerdict.eligible !== false && criticalFailures.length === 0 && score >= minimumScore,
    criticalFailures,
    blockers: candidateVerdict.blockers || [],
  };
}
