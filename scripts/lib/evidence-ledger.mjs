const UNIT_KINDS = new Set(["fact", "synthesis", "implication", "caveat", "unknown"]);
const IMPORTANCE = new Set(["critical", "major", "minor"]);
const RELATION_TYPES = new Set([
  "comparison",
  "chronology",
  "process",
  "causality",
  "decomposition",
  "containment",
  "convergence",
  "feedback",
  "numeric-bridge",
]);
const EXPLICIT_ONLY_RELATIONS = new Set(["chronology", "causality"]);

function pushRequiredText(value, path, errors) {
  if (typeof value !== "string" || !value.trim()) {
    errors.push({ code: "REQUIRED_TEXT", path });
  }
}

function duplicateIds(items = []) {
  const seen = new Set();
  const duplicates = new Set();
  for (const item of items) {
    if (seen.has(item?.id)) duplicates.add(item?.id);
    seen.add(item?.id);
  }
  return [...duplicates].filter(Boolean);
}

function validateReferences(ids, knownIds, path, errors) {
  for (const id of ids || []) {
    if (!knownIds.has(id)) {
      errors.push({ code: "UNKNOWN_EVIDENCE_REFERENCE", path, value: id });
    }
  }
}

function closureForEvidenceIds(ids, unitById) {
  const result = new Set();
  const queue = [...(ids || [])];
  while (queue.length > 0) {
    const id = queue.shift();
    if (result.has(id)) continue;
    result.add(id);
    for (const supportId of unitById.get(id)?.supports || []) queue.push(supportId);
  }
  return result;
}

export function validateEvidenceLedger(ledger) {
  const errors = [];
  const warnings = [];
  if (ledger?.schemaVersion !== "consulting-slide-evidence-ledger/v1") {
    errors.push({ code: "SCHEMA_VERSION", path: "schemaVersion", value: ledger?.schemaVersion });
  }
  if (!String(ledger?.deckLabel || "").trim()) {
    errors.push({ code: "DECK_LABEL_REQUIRED", path: "deckLabel" });
  }
  if (!Array.isArray(ledger?.cases) || ledger.cases.length === 0) {
    errors.push({ code: "CASES_REQUIRED", path: "cases" });
  }
  for (const duplicate of duplicateIds(ledger?.cases)) {
    errors.push({ code: "DUPLICATE_CASE_ID", path: "cases", value: duplicate });
  }

  for (const [caseIndex, item] of (ledger?.cases || []).entries()) {
    const base = `cases[${caseIndex}]`;
    pushRequiredText(item?.id, `${base}.id`, errors);
    pushRequiredText(item?.source?.label, `${base}.source.label`, errors);
    pushRequiredText(item?.source?.text, `${base}.source.text`, errors);
    if (!Array.isArray(item?.evidenceUnits) || item.evidenceUnits.length === 0) {
      errors.push({ code: "EVIDENCE_UNITS_REQUIRED", path: `${base}.evidenceUnits` });
      continue;
    }

    for (const duplicate of duplicateIds(item.evidenceUnits)) {
      errors.push({ code: "DUPLICATE_EVIDENCE_ID", path: `${base}.evidenceUnits`, value: duplicate });
    }
    const unitById = new Map(item.evidenceUnits.map((unit) => [unit.id, unit]));
    const knownIds = new Set(unitById.keys());
    for (const [unitIndex, unit] of item.evidenceUnits.entries()) {
      const unitBase = `${base}.evidenceUnits[${unitIndex}]`;
      pushRequiredText(unit.id, `${unitBase}.id`, errors);
      pushRequiredText(unit.statement, `${unitBase}.statement`, errors);
      if (!UNIT_KINDS.has(unit.kind)) {
        errors.push({ code: "EVIDENCE_KIND_INVALID", path: `${unitBase}.kind`, value: unit.kind });
      }
      if (!IMPORTANCE.has(unit.importance)) {
        errors.push({ code: "EVIDENCE_IMPORTANCE_INVALID", path: `${unitBase}.importance`, value: unit.importance });
      }
      if (["fact", "caveat"].includes(unit.kind)) {
        pushRequiredText(unit.quote, `${unitBase}.quote`, errors);
        if (unit.quote && !String(item.source.text || "").includes(unit.quote)) {
          errors.push({ code: "SOURCE_QUOTE_NOT_FOUND", path: `${unitBase}.quote`, value: unit.quote });
        }
      }
      if (["synthesis", "implication"].includes(unit.kind) && (!Array.isArray(unit.supports) || unit.supports.length === 0)) {
        errors.push({ code: "SYNTHESIS_SUPPORT_REQUIRED", path: `${unitBase}.supports` });
      }
      validateReferences(unit.supports, knownIds, `${unitBase}.supports`, errors);
      for (const value of unit.exactValues || []) {
        const searchSpace = `${unit.quote || ""}\n${item.source.text || ""}`;
        if (!searchSpace.includes(value)) {
          errors.push({ code: "EXACT_VALUE_NOT_FOUND", path: `${unitBase}.exactValues`, value });
        }
      }
      for (const relation of unit.eligibleRelations || []) {
        if (!RELATION_TYPES.has(relation)) {
          errors.push({ code: "RELATION_TYPE_INVALID", path: `${unitBase}.eligibleRelations`, value: relation });
        }
      }
    }

    const argumentMap = item.argumentMap || {};
    pushRequiredText(argumentMap.decisionQuestion, `${base}.argumentMap.decisionQuestion`, errors);
    pushRequiredText(argumentMap.topic, `${base}.argumentMap.topic`, errors);
    pushRequiredText(argumentMap.leadClaim, `${base}.argumentMap.leadClaim`, errors);
    if (!Array.isArray(argumentMap.leadEvidenceIds) || argumentMap.leadEvidenceIds.length === 0) {
      errors.push({ code: "LEAD_EVIDENCE_REQUIRED", path: `${base}.argumentMap.leadEvidenceIds` });
    }
    validateReferences(argumentMap.leadEvidenceIds, knownIds, `${base}.argumentMap.leadEvidenceIds`, errors);
    validateReferences(argumentMap.caveatEvidenceIds, knownIds, `${base}.argumentMap.caveatEvidenceIds`, errors);
    validateReferences(argumentMap.unknownEvidenceIds, knownIds, `${base}.argumentMap.unknownEvidenceIds`, errors);

    for (const [relationIndex, relation] of (argumentMap.relationships || []).entries()) {
      const relationBase = `${base}.argumentMap.relationships[${relationIndex}]`;
      pushRequiredText(relation.id, `${relationBase}.id`, errors);
      pushRequiredText(relation.statement, `${relationBase}.statement`, errors);
      if (!RELATION_TYPES.has(relation.type)) {
        errors.push({ code: "RELATION_TYPE_INVALID", path: `${relationBase}.type`, value: relation.type });
      }
      validateReferences(relation.fromEvidenceIds, knownIds, `${relationBase}.fromEvidenceIds`, errors);
      validateReferences(relation.toEvidenceIds, knownIds, `${relationBase}.toEvidenceIds`, errors);
      validateReferences(relation.evidenceIds, knownIds, `${relationBase}.evidenceIds`, errors);
      if (!["explicit", "derived"].includes(relation.basis)) {
        errors.push({ code: "RELATION_BASIS_INVALID", path: `${relationBase}.basis`, value: relation.basis });
      }
      if (EXPLICIT_ONLY_RELATIONS.has(relation.type) && relation.basis !== "explicit") {
        errors.push({ code: "RELATION_REQUIRES_EXPLICIT_EVIDENCE", path: relationBase, value: relation.type });
      }
      if (!Array.isArray(relation.evidenceIds) || relation.evidenceIds.length === 0) {
        errors.push({ code: "RELATION_EVIDENCE_REQUIRED", path: `${relationBase}.evidenceIds` });
      }
    }

    const leadClosure = closureForEvidenceIds(argumentMap.leadEvidenceIds, unitById);
    const leadHasFact = [...leadClosure].some((id) => ["fact", "caveat"].includes(unitById.get(id)?.kind));
    if (!leadHasFact) {
      errors.push({ code: "LEAD_NOT_GROUNDED_IN_FACT", path: `${base}.argumentMap.leadEvidenceIds` });
    }
    const caveats = item.evidenceUnits.filter((unit) => unit.kind === "caveat" && unit.importance !== "minor");
    const mappedCaveats = new Set(argumentMap.caveatEvidenceIds || []);
    for (const caveat of caveats) {
      if (!mappedCaveats.has(caveat.id)) {
        warnings.push({ code: "MATERIAL_CAVEAT_NOT_MAPPED", path: `${base}.argumentMap.caveatEvidenceIds`, value: caveat.id });
      }
    }
  }

  return {
    schema: "consulting-slide-evidence-ledger-validation/v1",
    summary: {
      cases: ledger?.cases?.length || 0,
      errors: errors.length,
      warnings: warnings.length,
      passed: errors.length === 0,
    },
    errors,
    warnings,
  };
}

export function validateCandidateEvidenceTrace(candidateSet, ledger) {
  const errors = [];
  const warnings = [];
  const ledgerByCase = new Map((ledger?.cases || []).map((item) => [item.id, item]));
  for (const [caseIndex, item] of (candidateSet?.cases || []).entries()) {
    const base = `cases[${caseIndex}]`;
    const ledgerCase = ledgerByCase.get(item.id);
    if (!ledgerCase) {
      errors.push({ code: "LEDGER_CASE_MISSING", path: base, value: item.id });
      continue;
    }
    const unitById = new Map(ledgerCase.evidenceUnits.map((unit) => [unit.id, unit]));
    const knownIds = new Set(unitById.keys());
    for (const [candidateIndex, candidate] of (item.candidates || []).entries()) {
      const candidateBase = `${base}.candidates[${candidateIndex}].slide.evidenceTrace`;
      const trace = candidate.slide?.evidenceTrace;
      if (!trace) {
        errors.push({ code: "EVIDENCE_TRACE_REQUIRED", path: candidateBase });
        continue;
      }
      if (!Array.isArray(trace.leadEvidenceIds) || trace.leadEvidenceIds.length === 0) {
        errors.push({ code: "LEAD_EVIDENCE_REQUIRED", path: `${candidateBase}.leadEvidenceIds` });
      }
      validateReferences(trace.leadEvidenceIds, knownIds, `${candidateBase}.leadEvidenceIds`, errors);
      validateReferences(trace.caveatEvidenceIds, knownIds, `${candidateBase}.caveatEvidenceIds`, errors);

      const componentIds = new Set((candidate.slide?.composition?.components || []).map((component) => component.id));
      const mappedComponentIds = new Set();
      const usedIds = new Set(trace.leadEvidenceIds || []);
      for (const [mappingIndex, mapping] of (trace.componentEvidence || []).entries()) {
        const mappingBase = `${candidateBase}.componentEvidence[${mappingIndex}]`;
        if (!componentIds.has(mapping.componentId)) {
          errors.push({ code: "UNKNOWN_COMPONENT_REFERENCE", path: `${mappingBase}.componentId`, value: mapping.componentId });
        }
        mappedComponentIds.add(mapping.componentId);
        if (!Array.isArray(mapping.evidenceIds) || mapping.evidenceIds.length === 0) {
          errors.push({ code: "COMPONENT_EVIDENCE_REQUIRED", path: `${mappingBase}.evidenceIds` });
        }
        validateReferences(mapping.evidenceIds, knownIds, `${mappingBase}.evidenceIds`, errors);
        for (const id of mapping.evidenceIds || []) usedIds.add(id);
      }
      for (const component of candidate.slide?.composition?.components || []) {
        if (["primary", "secondary"].includes(component.role) && !mappedComponentIds.has(component.id)) {
          errors.push({ code: "COMPONENT_EVIDENCE_MAPPING_MISSING", path: candidateBase, value: component.id });
        }
      }
      for (const id of trace.caveatEvidenceIds || []) usedIds.add(id);
      const omittedIds = new Set();
      for (const [omittedIndex, omitted] of (trace.omittedEvidence || []).entries()) {
        const omittedBase = `${candidateBase}.omittedEvidence[${omittedIndex}]`;
        if (!knownIds.has(omitted.evidenceId)) {
          errors.push({ code: "UNKNOWN_EVIDENCE_REFERENCE", path: `${omittedBase}.evidenceId`, value: omitted.evidenceId });
        }
        pushRequiredText(omitted.reason, `${omittedBase}.reason`, errors);
        omittedIds.add(omitted.evidenceId);
      }
      for (const id of usedIds) {
        if (omittedIds.has(id)) {
          errors.push({ code: "EVIDENCE_USED_AND_OMITTED", path: candidateBase, value: id });
        }
      }
      const usedClosure = closureForEvidenceIds([...usedIds], unitById);
      for (const unit of ledgerCase.evidenceUnits) {
        if (unit.importance !== "critical") continue;
        if (!usedClosure.has(unit.id) && !omittedIds.has(unit.id)) {
          errors.push({ code: "CRITICAL_EVIDENCE_UNACCOUNTED", path: candidateBase, value: unit.id });
        }
        if (omittedIds.has(unit.id)) {
          warnings.push({ code: "CRITICAL_EVIDENCE_OMITTED", path: candidateBase, value: unit.id });
        }
      }
      const usedFactCount = [...usedClosure].filter((id) => ["fact", "caveat"].includes(unitById.get(id)?.kind)).length;
      if (Number.isInteger(candidate.slide?.contentCoverage?.usedFacts) && candidate.slide.contentCoverage.usedFacts !== usedFactCount) {
        warnings.push({
          code: "USED_FACT_COUNT_MISMATCH",
          path: `${base}.candidates[${candidateIndex}].slide.contentCoverage.usedFacts`,
          value: { declared: candidate.slide.contentCoverage.usedFacts, traced: usedFactCount },
        });
      }
    }
  }
  return {
    schema: "consulting-slide-candidate-evidence-trace-validation/v1",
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

export default validateEvidenceLedger;
