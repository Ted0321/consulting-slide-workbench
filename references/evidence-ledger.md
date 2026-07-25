# Evidence Ledger and argument map

## Purpose

Create a machine-checkable evidence ledger before generating layout candidates. The ledger prevents early summarization from silently dropping important facts and prevents unsupported causal, chronological, or containment relationships from entering the slide blueprint.

The ledger is an authoring intermediate. Do not show it on the slide and do not deliver it unless the user explicitly asks for it.

## Canonical flow

`raw selected source -> evidence units -> argument map -> three candidate blueprints -> native candidate builds`

The raw source remains authoritative. The ledger does not replace the source.

## Evidence units

Split the selected source section into atomic units:

- `fact`: explicitly stated and directly quotable
- `synthesis`: a source-grounded grouping or summary supported by other units
- `implication`: a decision implication supported by other units
- `caveat`: qualification, exclusion, scope boundary, non-exhaustiveness, or judgment date
- `unknown`: a question the source cannot answer

Every fact and caveat requires an exact source quote. Every synthesis and implication requires one or more `supports` references. Preserve exact figures, units, entities, periods, and dates in `exactValues` and `entities`.

## Argument map

The map defines:

- the reader's decision question
- a concise topic
- the candidate lead claim
- the evidence units that support the lead
- caveats and unknowns that materially constrain interpretation
- explicit or derived relationships between evidence units

Chronology and causality must be marked `explicit`. Do not convert proximity in prose into a causal or temporal relationship. Comparison and numeric bridges may be `derived` when every operand is source-backed.

## Candidate trace

When the full package uses an Evidence Ledger, each Slide Blueprint v2 slide must include:

- `leadEvidenceIds`
- `componentEvidence`, linking each primary and secondary component to evidence
- `caveatEvidenceIds`
- `omittedEvidence`, with a reason for every omitted critical unit

The adaptive pipeline blocks unknown evidence references, unsupported component mappings, missing lead evidence, and unaccounted critical evidence before rendering candidates.

## Validation

```powershell
node .\library\skills\consulting-slide-pro\scripts\validate-evidence-ledger.mjs `
  --ledger <evidence-ledger.json> `
  --out <validation-report.json>
```

Use the ledger gate in the adaptive pipeline:

```powershell
node .\library\skills\consulting-slide-pro\scripts\run-adaptive-pipeline.mjs `
  --candidates <candidate-set.json> `
  --evidence-ledger <evidence-ledger.json> `
  --require-evidence-ledger `
  --outdir <output-directory>
```

This gate verifies traceability. The independent Evidence Judge remains responsible for adversarial claim review in Condition C.
