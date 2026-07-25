# Customization

## Safe customization order

1. Change brand colors and design tokens.
2. Re-run unit tests and one synthetic smoke.
3. Change fonts only after verifying installation and fallback behavior.
4. Add one recipe or component family at a time.
5. Add organization-specific QA rules after the base rules remain green.
6. Run PowerPoint round-trip on representative slides.

## Keep stable during environment setup

- Prompt A v3.3 semantics
- Slide Blueprint v2 semantics
- recipe selection
- layout selection
- text-fit calculation
- base design system
- QA thresholds

Environment setup and product redesign should be separate changes. This keeps regressions attributable.

## Private material

Do not commit organization-specific source documents, branded templates, internal benchmarks, or Golden Masters to a public repository. Keep them in a separate private benchmark location.

