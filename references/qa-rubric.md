# QA rubric

Score the final slide out of 100 after all hard gates pass.

## Hard gates

- No fabricated figure, entity, date, relationship, probability, or priority.
- No missing central message or supporting evidence.
- No clipped text, unintended overlap, off-slide object, or negative-size object.
- No full-slide raster or avoidable text-in-image.
- Noto Sans JP throughout.
- No avoidable TextBox layered over a background shape.
- Fixed deck-wide frame is unchanged between slides.
- Source and analytical synthesis are distinguishable.
- When the Evidence Ledger gate is active, the lead and every primary or secondary component trace to known evidence, and every critical unit is used or explicitly omitted with a reason.
- No unnecessary rounded rectangles, decorative cards, gradients, or shadows.
- The title is a concise topic label; the lead contains the implication; no duplicate bottom `So What` band is present.
- Structure density is at least 85: large explanatory regions are either source-backed and hierarchically structured or intentionally reduced and rebalanced.
- Parallel rows contain comparable semantic layers. Targets and their response measures are separated and explicitly connected.
- Variable-length text uses an explicit role-bounded font size selected before export; PowerPoint auto-shrink is not used as a layout repair.
- The selected relationship was tested against three materially different spatial variants when the recipe supports them; repeated topology at or above the similarity threshold is repaired or disclosed.
- Multi-slide decks are checked for consecutive slides with materially similar spatial topology; `REPEATED_LAYOUT_SEQUENCE` requires redesign or an explicit direct-comparison rationale.

Any hard-gate failure blocks delivery until repaired or disclosed as a user-approved exception.

## Weighted score

| Dimension | Weight | Full-score standard |
|---|---:|---|
| Source fidelity and evidence | 20 | Figures, units, periods, entities, caveats, and sources are exact |
| Message and hierarchy | 20 | Topic title is concise; lead states the implication; type scale exposes parent-child structure |
| Structural fit | 20 | Selected pattern and layout preserve the true relationships without forcing a template |
| Density and readability | 15 | Evidence, explanation, and whitespace are balanced; large regions show hierarchy and structured detail; no empty, flattened, or overloaded zone |
| Visual restraint | 15 | One blue family, restrained red, limited borders, consistent alignment, and clean lists |
| Editability and verification | 10 | Native objects, direct shape text, semantic names, render QA, and package inspection |

Target 85 or higher for distribution. A score below 85 requires another repair pass or a clear limitation note.

## Scope of the score

The score evaluates one generated artifact. It is not a universal guarantee for unseen topics, models, PowerPoint versions, or runtimes. Record the source type and validation environment with benchmark results.
