# Design system

## Fixed frame

- Canvas: 16:9, 1920 x 1080 design units.
- Header band: y=0..116.
- Lead zone: y=126..215.
- Body zone: y=238..925.
- Footer divider: y=977.
- Source note: y=994..1027.
- Page marker stays at the same header anchor on every slide.

The title names the topic in one concise line. The lead states the conclusion or implication in one or two lines. The body proves the lead. The footer contains only source, scope, assumptions, and verification labels. Do not add a bottom `So What` band.

## Typography

- Typeface: Noto Sans JP only.
- Topic title: 32-36 pt, bold.
- Lead: 19-22 pt, bold.
- Section heading: 17-20 pt, bold.
- Primary item: 15-18 pt, bold.
- Explanation: 13-15 pt.
- Source and notes: 10-12 pt.

Hierarchy must be visible through size, weight, position, and whitespace. Do not use color as the only hierarchy signal. Never reduce central body text below 13 pt merely to make it fit.

Use explicit content-aware font sizing for variable-length native shape text. Estimate wrapping from the text, box width, box height, and insets, then choose the largest size inside the role-specific range that still fits. Short text may grow to the role ceiling; longer text may step down to the role floor. Do not use PowerPoint `autoFit` shrink, do not cross the hierarchy ceiling of the text role, and do not reduce central body text below 13 pt.

## Palette

- Navy: `#12385B`
- Deep blue: `#185A8D`
- Blue: `#267FB5`
- Mid blue: `#69A9CF`
- Pale blue: `#DCEEF7`
- Faint blue: `#F1F7FA`
- Ink: `#172235`
- Muted: `#5F7085`
- Structural line: `#A8B8C7`
- Light line: `#D6E0E8`
- Red accent: `#D9485F`
- Pale red: `#FBE9EC`

Use one blue family, white, and gray. Red is reserved for a true exception, negative result, or selected contrast and should normally occupy less than 10% of the page.

## Shape rules

- Use square-corner rectangles by default. Rounded rectangles, capsules, decorative cards, gradients, shadows, 3D, and pictograms are prohibited unless the source or user explicitly requires them.
- Put text directly in its owning rectangle or semantic shape. Do not stack a TextBox over a background shape.
- A border must express a boundary, selected state, or grouping. Do not outline every text group.
- Relationship labels use no fill and no line unless a documented knockout is required.
- Genuine stages and milestones use flat-tail, right-pointing chevrons.
- Use shared buses, alignment rails, or matrix axes when many elements converge. Do not create a pile of unrelated cards.

## Density

The body should normally contain a primary explanatory structure plus evidence, mechanism, or impact. A chart or matrix alone is incomplete when the source contains an explanation of why it matters. Whitespace should separate hierarchy, not compensate for missing content.

- A large explanatory region should normally contain at least two visible text levels and enough source-backed detail to use roughly half of its inner height.
- Repeated sibling details should use parallel bullets, short labels, or a shared comparison axis.
- Do not stretch a short label across a large panel.
- When source-backed detail is available, recover it before increasing margins or decorative whitespace.
- When no further evidence exists, reduce or rebalance the panel instead of adding filler.
