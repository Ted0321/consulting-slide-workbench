# Quality gates

## Gate 1: Schema

- Prompt version is supported.
- Blueprint version is supported.
- New work emits Slide Blueprint v2.
- Required semantic roles and evidence fields are present.

## Gate 2: Native package

- PPTX opens as a valid package.
- Text and simple graphics remain native editable objects.
- No full-slide raster fallback.
- Required font family is preserved.

## Gate 3: Geometry and structure

- no clipping
- no off-slide objects
- no material overlap
- no connector/label collision
- sufficient source utilization
- sufficient explanatory-region utilization
- clear text hierarchy
- structured peer content

## Gate 4: Repair

Repair may adjust drawing parameters within the existing semantic contract. It must not silently rewrite the source meaning.

## Gate 5: PowerPoint

Desktop PowerPoint is the final display authority on Windows. Generator previews are diagnostic.

The bundled renderer opens the input, saves a copy inside an owned output directory, reopens that copy, and exports each slide as PNG. It never overwrites the input presentation.

Record one of:

- `passed`
- `failed`
- `not performed`

Never convert `not performed` into `passed`.

## Optional Golden regression

Golden regression runs only after a candidate build exists. It is not required for normal generation and must not influence Recipe or layout selection.

- matching registered Recipe: evaluate the candidate against applicable structural baselines
- no matching Recipe: record `not-applicable`
- multiple applicable baselines: use the registry comparison policy; the public Starter registry defaults to `any-applicable-baseline`

`not-applicable` is not a failure. Golden assets remain outside the authoring context.
