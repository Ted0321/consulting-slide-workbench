# Architecture

## Responsibility boundary

```text
Raw source
  ↓
Prompt A v3.3
  ↓
Slide Blueprint v2
  ↓
Native PPTX renderer
  ↓
Geometry and structure QA
  ↓
Optional repair
  ↓
Optional PowerPoint round-trip
```

### Prompt

Prompt A decides the message, evidence-grounded relationship, and candidate semantic structures. It does not decide coordinates, font sizes, colors, or drawing instructions.

### Schema and Blueprint

Slide Blueprint carries semantic structure, component roles, source-grounded content, evidence trace, and the selected layout variant. It does not carry pixel coordinates or design tokens.

### Renderer and QA

The renderer owns coordinates, fonts, colors, design tokens, native shapes, connectors, and drawing behavior. QA inspects geometry, structure density, package structure, editability, and optional PowerPoint fidelity.

## Verification conditions

- Condition A: Prompt-only usage.
- Condition B: Deterministic Blueprint-to-PPTX generation.
- Condition C: Condition B plus independent evidence review, QA, repair, package inspection, PowerPoint round-trip, and Proof Pack.

Do not claim Condition C when PowerPoint round-trip or other required gates were not performed.

The machine-readable contract is [public-interface-v1.json](../references/public-interface-v1.json). The detailed canonical flow is in [system-architecture.md](../references/system-architecture.md).

