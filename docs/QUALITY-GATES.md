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

Record one of:

- `passed`
- `failed`
- `not performed`

Never convert `not performed` into `passed`.

