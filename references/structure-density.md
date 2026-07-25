# Structure density inspection

## Purpose

Detect slides that look superficially clean but leave large content regions underused, flatten parent-child relationships, or reduce rich source material to a sparse table or card grid.

Whitespace is not a defect by itself. It becomes a quality problem when:

- source-backed facts that support the lead were omitted while large content regions remain underfilled;
- a large explanatory region contains only a short label or one shallow sentence;
- sibling items are written as undifferentiated prose instead of a structured list;
- headings, primary claims, explanations, and evidence use nearly the same typographic level;
- a table or box grid lists items without showing mechanism, implication, or convergence.

Never invent information to fill space. When no additional source-backed detail exists, shrink or rebalance the region instead.

Content-aware font sizing may increase a short parent statement or structured list within its role-specific range, but it must not flatten the hierarchy by making explanations equal to section headings. Font growth is a density repair only after source-backed content and region size have been considered.

## Inspection model

The inspection combines four signals:

1. **Source utilization** — ratio of used source facts to available source facts.
2. **Content-region utilization** — estimated used text height versus the inner height allocated to explanatory content.
3. **Hierarchy** — visible separation among section heading, primary item, and explanation levels.
4. **List structure** — repeated sibling details use bullets, short labels, or another explicit peer structure instead of flattened prose.

The result is written to `structure-density.json` and incorporated into artifact quality scoring.

## Findings

- `UNDERFILLED_CONTENT_REGION`: a large explanatory region uses less than the expected share of its available height.
- `LOW_SOURCE_UTILIZATION`: source-backed facts were omitted while the slide still has unused explanatory capacity.
- `FLAT_TEXT_HIERARCHY`: the body lacks a visible parent-child type hierarchy.
- `PEER_CONTENT_NOT_STRUCTURED`: repeated sibling details are not expressed as a list or equivalent structure.
- `UNSTRUCTURED_LONG_TEXT`: a large content region contains long flat prose without internal structure.

Each finding must recommend one of two repairs:

- add omitted source-backed evidence using a heading, explanation, and structured bullets; or
- reduce or rebalance the allocated region when the source cannot support more detail.

## Gate

- A structure-density score of 85 or higher passes.
- Warnings reduce the artifact score even when the slide remains deliverable.
- A score below 85 blocks candidate selection until the content is enriched or the layout is rebalanced.
- The inspection does not replace full-size visual review.
