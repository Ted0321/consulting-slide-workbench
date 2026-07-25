# Output contract

## Default deliverables

1. One fully editable `.pptx` file.
2. One PNG preview per slide or one montage when multiple slides are produced.
3. A Proof Pack of no more than five lines.
4. A machine-readable pipeline summary when the full package is used.

Do not deliver the internal evidence ledger, layout candidate scores, or hidden reasoning unless the user explicitly asks for them.

## PPTX requirements

- 16:9 canvas.
- Noto Sans JP only.
- Native editable objects for all text, simple graphics, tables, charts, and connectors.
- No full-slide raster image and no text baked into images.
- No separate text box layered over a background shape. Store the text in that shape.
- Fixed header, lead, body, and footer anchors across the deck.
- Source note and page marker in the fixed footer frame.
- Semantic object names where the runtime supports them.

## Proof Pack

Use at most five lines:

1. slide count, native shape count, raster count
2. font and text-box-over-shape count
3. structure-density score and warnings
4. clipping, overlap, off-slide, and connector-collision counts
5. checks performed, including PowerPoint desktop round-trip status and material limitations

The bundled pipeline also writes `proof-pack.json`. The Markdown Proof Pack remains limited to five lines.

## Failure behavior

If PPTX generation is unavailable, do not substitute an image and call it editable. Report the unavailable capability. A slide blueprint may be delivered only when the user accepts that fallback.

If PowerPoint desktop validation is unavailable, deliver the rendered and package-inspected PPTX with the round-trip status marked `not performed`.
