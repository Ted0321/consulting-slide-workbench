# Prompt A v3.3 system overlay

Use this overlay only with the bundled generation system. Apply `prompt-a-v3.2.txt` and then `prompt-a-v3.3.md`, then return one valid `consulting-slide-candidate-set/v1` JSON object instead of drawing the slide yourself. Each requested slide is one case with exactly three `consulting-slide-blueprint/v2` candidates.

## Output rule

- Return JSON only.
- Return exactly three materially different candidates per case.
- Use a compound recipe from `compound-structure-grammar.md` for each candidate.
- Preserve exact figures, units, dates, entities, caveats, and source labels.
- Keep `topicTitle` concise and put the conclusion in `lead`.
- Include exactly three materially different relationship/compound candidates at the candidate-set stage.
- After selecting the strongest relationship, keep evidence and components fixed and compare the three supported spatial variants for that recipe.
- Add the five semantic subscores and six layout-signature fields required by `slide-candidate-set-v1.schema.json`.
- Add the five relationship-signature fields. The three candidates must differ in the argument hypothesis, not only in spatial layout.
- Include every component, its role, and the integration mode in `composition`.
- Assign `semanticLayer` to components when evidence, target, response, mechanism, governance, or impact layers coexist.
- A `metric-band` may contain comparable evidence, baseline, intermediate, target, or context metrics. Do not place a response portfolio or intervention count in the same parallel metric band.
- Put response measures in a separate downstream component and express the target-to-response relationship explicitly in the component title or integration.
- Include source fact counts, used fact counts, and explicitly omitted facts in `contentCoverage`.
- When an Evidence Ledger is supplied, include `evidenceTrace`: map the lead and every primary or secondary component to ledger evidence IDs, preserve material caveats, and give a reason for every omitted critical evidence unit.
- Allocate large explanatory regions only when the source can support a heading, a concise parent statement, and two to four parallel supporting bullets or equivalent evidence. Otherwise choose a smaller region.
- Do not flatten sibling details into a single sentence. Preserve parent-child hierarchy inside component payloads.
- Penalize a sparse table or card grid when a source-backed mechanism, implication, comparison axis, or convergence structure can be shown.
- Put no pixel coordinates, font sizes, colors, or low-level drawing commands in the blueprint.
- `composition.layoutVariant` may name a supported semantic spatial variant. It must not contain coordinates or topic-specific drawing instructions.
- Do not include a bottom implication band.
- Use `scopeNote` only when the note materially changes interpretation.

## Component payloads

Use `slide-blueprint-v2.schema.json` and `compound-structure-grammar.md` as the component contract. Do not use a Golden Master or private benchmark as a generation example, and never choose a structure by visual similarity.

- `waterfall` and `driver-explanation` compose an evidence bridge with drivers.
- `milestone-roadmap` and `execution-lanes` compose a roadmap with management mechanics.
- `bar-trend`, `line-trend`, `diverging-bars`, and `insight-stack` compose a multi-signal dashboard.
- `value-band`, `system-core`, `foundation-band`, and `learning-loop` compose a layered value-creation architecture.
- `comparison-matrix` and `decision-summary` compose an option comparison with explicit action.
- `metric-band`, `policy-levers`, and `governance-loop` compose an evidence-to-operating-levers structure.
- `process-flow`, `governance-loop`, and `decision-summary` compose a process with control and decision criteria.
- `capability-tree`, `economics-band`, and `decision-summary` compose a capability-to-economics map.
