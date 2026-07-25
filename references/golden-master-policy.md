# Golden Master policy

Golden Masters are regression baselines, not runtime templates.

## Runtime boundary

- The builder must generate from the semantic blueprint and reusable component grammar.
- A Golden Master PPTX, PNG, layout JSON, or source script must never be imported, cloned, traced, or read during normal generation.
- Golden assets may be read only by QA and benchmark commands after a candidate deck has been generated.

## What a Golden Master stores

- the relationship archetype and compound composition
- minimum information-retention and native-object thresholds
- required semantic object families
- an approved preview for human visual comparison
- an approved PPTX and layout export for regression inspection

It does not store topic-specific coordinates as a selectable template.

## When to add one

Add a Golden Master only when at least one condition is true:

1. a new relationship archetype is introduced;
2. an existing compound recipe fails on a materially different source;
3. a recurring visual failure cannot be covered by the current QA rules.

Do not add one merely because the company, industry, or color palette changes.

## Generalization rule

First extract the reusable grammar, then register the approved artifact. The runtime selects and combines components from source relationships; it does not select a Golden Master by visual similarity.

