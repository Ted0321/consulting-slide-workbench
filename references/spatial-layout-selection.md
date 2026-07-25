# Spatial layout selection

## Purpose

Separate the semantic argument from its spatial arrangement. A relationship recipe defines what the slide means. A layout variant defines where the same evidence, target, response, mechanism, and governance layers appear.

Do not treat three different argument hypotheses as three spatial layouts. Use two stages:

1. compare relationship and compound-recipe candidates;
2. keep the strongest relationship fixed and compare three materially different spatial variants.

## Implemented variants

### `evidence-band-with-operating-levers`

- `stacked`: evidence above responses above governance
- `convergent`: evidence and an explicit target feed a central hub, then multiple response levers; governance stays on a separate control rail
- `left-to-right`: evidence, response portfolio, and governance form three horizontal stages

### `roadmap-with-execution-lanes`

- `stacked`: milestone roadmap over execution lanes
- `matrix`: time phases become columns and management layers become rows
- `vertical-spine`: milestones run top to bottom with detail panels and a separate execution-control panel

### `small-multiple-dashboard-with-insights`

- `insight-rail`: analytical charts on the left with a persistent conclusion rail on the right
- `chart-grid`: three charts and the insight summary occupy a balanced two-by-two grid
- `hero-plus-support`: the primary series becomes a hero chart with supporting analyses below

### `layered-architecture-with-learning-loop`

- `layered`: value, engine, foundation, and learning are stacked as horizontal semantic layers
- `hub-and-spoke`: inputs and outputs connect through a central engine, with foundations and learning below
- `left-to-right`: value, engine, foundation, and learning form a four-stage horizontal chain

### `comparison-matrix-with-decision`

- `decision-rail`: the criteria matrix stays primary and decisions converge in a persistent right rail
- `criteria-bands`: evaluation axes become full-width horizontal bands and decisions converge below
- `option-scorecards`: the decision is stated first and each option is decomposed in a vertical scorecard

### `process-flow-with-governance`

- `governance-rail`: a horizontal process sits above separate governance and decision regions
- `swimlane`: process, governance, and decision content occupy distinct full-width semantic lanes
- `stage-gates`: stages form a vertical spine, decision gates occupy a parallel panel, and governance closes the loop below

## Selection

Render and inspect all three variants. Exclude any artifact that fails PPTX, geometry, density, package QA, or the current candidate quality floor (95 by default). Rank the remaining variants with:

- artifact quality: 70%
- content-to-space fit: 30%

Content-to-space fit rewards, for example:

- a convergent layout when one explicit target requires multiple response levers;
- a left-to-right layout when dense response details need a wide central action stage;
- a matrix when execution steps map directly to every milestone;
- a vertical spine when milestone and management explanations are long.

The selector writes an actual layout fingerprint from rendered object positions and compares every pair. A similarity at or above the configured threshold produces `LAYOUT_VARIANTS_TOO_SIMILAR`.

## Command

```powershell
node .\library\skills\consulting-slide-pro\scripts\run-layout-variant-pipeline.mjs `
  --blueprint <one-slide-blueprint.json> `
  --outdir <output-directory> `
  --basename <artifact-name>
```

The command writes three candidate PPTX files and PNGs, a three-slide comparison deck, the selected PPTX, layout fingerprints, pairwise similarity results, and a machine-readable report.

## Deck-level repetition gate

Every native build writes `<basename>.layout-diversity.json`. The analyzer compares each slide with the immediately following slide using actual object occupancy, semantic-role centroids, orientation, and the declared layout signature. Consecutive slides at or above the similarity threshold are reported as `REPEATED_LAYOUT_SEQUENCE`.

The gate is diagnostic and does not silently rewrite a slide. When repetition is not required for a direct comparison, select a different eligible spatial variant and regenerate the deck.
