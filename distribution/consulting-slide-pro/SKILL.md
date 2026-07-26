---
name: consulting-slide-pro
description: Turn raw Japanese or English business source material, including prose, reports, filings, meeting notes, tables, and PDFs, into high-density, logically structured, fully editable PowerPoint slides. Use when the user wants Codex to identify the central message, compare materially different slide structures and layouts, generate native PPTX objects, inspect hierarchy and density, repair safe layout defects, or verify rendered and PowerPoint fidelity.
---

# Consulting Slide Pro

Create decision-useful slides from raw source material. Use Prompt A v3.3 for reasoning, Slide Blueprint v2 as the model/code boundary, and the bundled deterministic builder and QA pipeline for native PPTX delivery.

Resolve the directory containing this `SKILL.md` as `<skill-root>`. Invoke bundled scripts by absolute path from `<skill-root>`; do not assume a repository checkout path or a personal user directory.

Do not expose hidden scoring or chain-of-thought. Report the selected structure, material assumptions, executed checks, quality level, and remaining limitations.

## Select the mode

Use one of these modes:

- **Standard generation**: Continue from source to PPTX and normal QA without stopping for Blueprint approval.
- **Design confirmation**: Stop after presenting the central message, candidate structures, selected structure, and Slide Blueprint. Continue only after approval.
- **Revision**: Diagnose whether the requested change belongs to evidence, Blueprint, layout, renderer, or QA. Preserve the previous output and regenerate into a new owned directory.

Default to standard generation. Treat one to five slides as the normal v1 scope. Split larger decks into reviewable batches when needed to preserve quality.

## Read references progressively

Read these contracts completely for every task:

1. [system-architecture.md](references/system-architecture.md)
2. [public-interface-v1.json](references/public-interface-v1.json)
3. [prompt-a-v3.2.txt](references/prompt-a-v3.2.txt), then [prompt-a-v3.3.md](references/prompt-a-v3.3.md)
4. [output-contract.md](references/output-contract.md)

Read only the additional references needed:

- Evidence: [evidence-ledger.md](references/evidence-ledger.md)
- Blueprint and recipe selection: [pattern-router.md](references/pattern-router.md), [compound-structure-grammar.md](references/compound-structure-grammar.md), and [slide-blueprint-v2.schema.json](references/slide-blueprint-v2.schema.json)
- Candidate comparison: [prompt-a-v3.3-blueprint-overlay.md](references/prompt-a-v3.3-blueprint-overlay.md), [slide-candidate-set-v1.schema.json](references/slide-candidate-set-v1.schema.json), and [adaptive-selection.md](references/adaptive-selection.md)
- Spatial variants: [spatial-layout-selection.md](references/spatial-layout-selection.md)
- Rendering and repair: [design-system.md](references/design-system.md), [structure-density.md](references/structure-density.md), and [qa-rubric.md](references/qa-rubric.md)
- Level C evidence review: [evidence-judge.md](references/evidence-judge.md)
- Optional Golden regression: [golden-master-policy.md](references/golden-master-policy.md)

## Gate the input

Accept pasted text or attached source files. Preserve exact figures, units, entities, periods, qualifications, exclusions, dates, and source labels.

If the source is unavailable, request it. If evidence cannot support the requested slide count, reduce the count or mark the gap. Do not invent facts, causality, chronology, priority, probability, or containment.

Do not install software or fonts, overwrite existing files, publish externally, or incur cost without explicit approval.

## Run preflight

Before the first build in a new environment or output location, create a new dedicated output directory and run:

```powershell
node "<skill-root>\scripts\preflight.mjs" `
  --outdir <new-output-directory> `
  --out <preflight-report.json> `
  --probe-powerpoint
```

Node.js, Artifact Tool, and a new writable output directory are required for deterministic generation. Noto Sans JP is required for PowerPoint fidelity. PowerPoint is optional for normal generation.

If Artifact Tool is unavailable in Codex Desktop, use the workspace dependency discovery capability before selecting a porting path. Use the returned Node.js executable and Node modules location for the current process. Never guess or hard-code a personal cache path.

## Build evidence and candidates

Create and validate the Evidence Ledger before candidate generation. Trace the lead and every primary or secondary component to source evidence.

Compare two or three relationship hypotheses, select the strongest source-grounded relationship, then compare exactly three materially different spatial layouts. Do not count cosmetic rearrangements as different candidates.

Create a candidate set following `references/slide-candidate-set-v1.schema.json`. Create each candidate as Slide Blueprint v2 without coordinates, fonts, colors, or drawing instructions.

For design confirmation mode, stop here and present:

- central message
- candidate structures
- selected Recipe and layout
- selection rationale
- Slide Blueprint
- unresolved evidence gaps

## Validate and generate

Validate a selected Blueprint before rendering:

```powershell
node "<skill-root>\scripts\validate-blueprint.mjs" `
  --blueprint <blueprint.json> `
  --out <blueprint-validation.json>
```

Errors block generation. Review warnings before continuing.

Use the adaptive pipeline for normal delivery:

```powershell
node "<skill-root>\scripts\run-adaptive-pipeline.mjs" `
  --candidates <candidate-set.json> `
  --outdir <output-directory> `
  --basename <artifact-name> `
  --evidence-ledger <evidence-ledger.json> `
  --require-evidence-ledger `
  --require-relationship-diversity
```

Add `--powerpoint` only when an interactive Windows PowerPoint session is available and its use is authorized.

Use the single-Blueprint pipeline only for diagnosis, approved reproduction, or an already selected structure:

```powershell
node "<skill-root>\scripts\run-pipeline.mjs" `
  --blueprint <blueprint.json> `
  --outdir <output-directory> `
  --basename <artifact-name> `
  --repair
```

## Inspect and repair

Inspect generator PNGs at full size. When PowerPoint round-trip runs, treat its PNG as authoritative for text insets, vertical alignment, wrapping, and clipping.

Run no more than three repair passes. Apply automatic repair only to mechanically safe layout defects. Do not repair evidence or meaning failures by shrinking text or moving shapes.

Review geometry, structure density, package integrity, native editability, fonts, minimum text size, sources, connectors, and deck layout diversity. If a warning remains, report its reason and impact.

Golden assets are optional QA baselines only. Never read a Golden PPTX, PNG, layout JSON, or Blueprint during normal generation. If no applicable external Golden exists, record `not-applicable`.

## Report the quality level

- **Level A - Structure Verified**: Evidence and Blueprint gates passed.
- **Level B - Rendered Verified**: Level A plus native PPTX, package, geometry, structure, and rendered QA passed.
- **Level C - PowerPoint Verified**: Level B plus independent evidence review, required repairs, PowerPoint round-trip, and Proof Pack passed.

Do not claim a higher level when a required gate was not performed. PowerPoint detection alone is not a round-trip.

## Deliver

Deliver:

- final editable PPTX
- Slide Blueprint
- slide PNGs
- QA report
- selected Recipe and layout
- quality level
- passed, failed, not-applicable, and not-performed checks
- known limitations and next improvements

## Stop conditions

Stop and report the blocking artifact when:

- source material is unavailable
- a required preflight check fails
- Blueprint validation returns an error
- no candidate passes the hard gates
- three repair attempts fail
- the requested design requires an unsupported renderer or corporate template

Do not replace an unavailable native PPTX with a full-slide image or describe an unexecuted check as passed.
