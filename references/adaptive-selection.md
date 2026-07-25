# Adaptive candidate selection

## Purpose

Do not select a layout from prose alone. Generate three materially different native PowerPoint candidates, inspect each artifact, and select the strongest eligible result.

## Candidate contract

Each case contains exactly three candidates. Every candidate contains:

- one valid Slide Blueprint v2 slide;
- a semantic score from 0 to 20 for source fidelity, relationship fit, message support, density potential, and editability;
- a layout signature covering topology, reading path, dominant anchor, dominant visual, zone structure, and mapping method;
- a relationship signature covering the primary relation, argument entry, argument exit, supporting relation, and evidence strategy;
- a short statement of the relationship the slide is intended to express.

At least three layout-signature dimensions must differ between every pair. Merely moving the same chart from left to right does not qualify as a different candidate.

When the relationship-diversity gate is active, at least two relationship-signature dimensions must differ between every pair, and at least one of `primaryRelation`, `argumentEntry`, or `argumentExit` must differ. Different layouts built on the same argument hypothesis do not count as three independent candidates.

## Selection

1. Validate the candidate set.
2. When supplied, validate the Evidence Ledger and every candidate's evidence trace. Exclude missing, unknown, or unaccounted critical evidence before rendering.
3. Render all three candidates as native editable PPTX.
4. Run geometry, structure-density, and package QA on every candidate.
5. When supplied, validate independent Evidence Judge verdicts and exclude candidates with unsupported critical claims or an evidence score below 85.
6. Exclude candidates with failed QA or a quality score below the current floor.
7. Rank remaining candidates using 70% semantic and 30% artifact scores, or 45% semantic, 25% independent evidence, and 30% artifact scores when Evidence Judge is active.
8. Build the combined deck from the highest-ranked candidate in each case.
9. If the combined deck fails, replace the weakest selected candidate with the next eligible candidate and rebuild.
10. Stop after three attempts and report the unresolved failure if no eligible combination passes.

## Command

```powershell
node .\library\skills\consulting-slide-pro\scripts\run-adaptive-pipeline.mjs `
  --candidates <candidate-set.json> `
  --evidence-ledger <evidence-ledger.json> `
  --require-evidence-ledger `
  --require-relationship-diversity `
  --outdir <output-directory> `
  --basename <artifact-name> `
  --powerpoint
```

Candidate builds are cached. A cached result below the 95-point candidate floor is regenerated automatically.
