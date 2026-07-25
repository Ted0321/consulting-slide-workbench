# Consulting Slide Pro system architecture

## Public interface

Treat `public-interface-v1.json` as the canonical, machine-readable compatibility contract. It fixes the current Prompt and Schema versions, versions accepted only for compatibility, default emitted versions, responsibility boundaries, and the guarantees of Conditions A, B, and C.

Keep Prompt, Schema, and renderer changes separate:

- Prompt A decides evidence-grounded meaning and semantic structure.
- Slide Blueprint carries source-grounded semantics and component roles without drawing values.
- The renderer owns coordinates, fonts, colors, design tokens, and native PowerPoint construction.

An additive change may remain within the current schema version only when every previously valid document remains valid with unchanged meaning. A breaking change requires a new schema version, validator support, migration notes, and regression evidence.

## Canonical flow

`raw source -> Evidence Ledger and argument map -> Prompt A v3.3 -> 3 relationship candidates -> blind Evidence Judge -> semantic/evidence/artifact ranking -> selected relationship Blueprint v2 -> 3 spatial variants -> layout fingerprint and content-to-space ranking -> selected spatial Blueprint v2 -> compound recipe builder -> geometry and structure-density QA -> Golden Master regression -> optional redesign/repair -> PowerPoint round-trip -> Proof Pack`

Each layer has one responsibility.

1. **Evidence Ledger and argument map** preserve atomic facts, exact quotes, caveats, unknowns, and source-backed relationships before layout selection. The ledger is required by the stable generation gate.
2. **Prompt A v3.3** decides the message, relationship type, and three materially different candidate structures from the source-grounded ledger. It must not decide pixel coordinates.
3. **Relationship candidate set** stores three one-slide Blueprint v2 candidates, semantic scores, relationship signatures, layout signatures, and evidence traces. Pairwise relationship signatures must represent materially different argument hypotheses.
4. **Blind Evidence Judge** gives a second model only source text and anonymized claims. It cannot see candidate IDs, layout scores, Golden Masters, or the prior discussion. Critical unsupported claims disqualify the candidate.
5. **Native candidate builds** render every candidate. Artifact scoring includes structure density: source utilization, explanatory-region utilization, text hierarchy, and list structure. Without Evidence Judge, ranking uses semantic 70% and artifact 30%. With Evidence Judge, ranking uses semantic 45%, evidence 25%, and artifact 30%. A high semantic score cannot override an evidence or artifact failure.
6. **Spatial variant stage** holds the selected relationship and evidence fixed, renders three materially different spatial arrangements, fingerprints the actual object positions, and ranks eligible variants by artifact quality and content-to-space fit.
7. **Slide Blueprint v2** stores the selected semantic structure, exact evidence, content coverage, reusable components, integration mode, selected layout variant, and an optional evidence trace. It does not store pixel coordinates.
8. **Compound recipe builder** converts a valid blueprint into native editable PowerPoint objects using a fixed frame and reusable component grammar. It does not read Golden Master assets.
9. **Geometry, structure-density, and layout-diversity QA** detect relationship-label surfaces, line/label collisions, container-edge collisions, underfilled explanatory regions, low source utilization, flat hierarchy, unstructured peer content, and repeated spatial topology.
10. **Adaptive redesign** replaces the weakest selected candidate or spatial variant with the next eligible option when the combined deck fails. Limit redesign to three attempts.
11. **Golden Master regression** detects thinning, missing component families, and architecture drift. Golden assets are comparison baselines, not runtime templates.
12. **PowerPoint round-trip** is the display authority for Windows PowerPoint. Generator previews are diagnostic, not final proof.

## Conditions

- **Condition A / prompt only:** Prompt A v3.3 and a general presentation runtime. This is the distribution baseline and may vary by model or runtime.
- **Condition B / deterministic generation:** Condition A plus candidate comparison, Slide Blueprint v2, and the compound recipe builder.
- **Condition C / verified package:** Condition B plus independent Evidence Judge, geometry QA, automatic redesign/repair, package inspection, PowerPoint round-trip, and the Proof Pack.

Do not call a prompt-only result Condition B or C. Do not claim a PowerPoint round-trip unless it was actually performed.

## Portability boundary

The prompt and blueprint contract work in any model that can read Markdown and JSON. Native PPTX generation requires a runtime that can execute the bundled JavaScript and access `@oai/artifact-tool`. PowerPoint round-trip validation additionally requires Windows desktop PowerPoint.
