import { compareLayoutFingerprints } from "./layout-fingerprint.mjs";

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

export function inspectDeckLayoutDiversity(
  slides,
  { similarityThreshold = 0.82, maxConsecutiveRepeats = 1 } = {},
) {
  const comparisons = [];
  for (let index = 0; index < slides.length - 1; index += 1) {
    const left = slides[index];
    const right = slides[index + 1];
    comparisons.push({
      leftSlide: left.slide,
      rightSlide: right.slide,
      leftId: left.id,
      rightId: right.id,
      leftRecipe: left.recipe,
      rightRecipe: right.recipe,
      leftVariant: left.variant,
      rightVariant: right.variant,
      ...compareLayoutFingerprints(left.fingerprint, right.fingerprint),
    });
  }

  const runs = [];
  let current = null;
  for (const comparison of comparisons) {
    if (comparison.similarity >= similarityThreshold) {
      if (current && current.toSlide === comparison.leftSlide) {
        current.toSlide = comparison.rightSlide;
        current.slideIds.push(comparison.rightId);
        current.similarities.push(comparison.similarity);
      } else {
        current = {
          fromSlide: comparison.leftSlide,
          toSlide: comparison.rightSlide,
          slideIds: [comparison.leftId, comparison.rightId],
          similarities: [comparison.similarity],
        };
        runs.push(current);
      }
    } else {
      current = null;
    }
  }

  const repeatedRuns = runs
    .map((run) => ({
      fromSlide: run.fromSlide,
      toSlide: run.toSlide,
      length: run.toSlide - run.fromSlide + 1,
      slideIds: run.slideIds,
      averageSimilarity: Number(average(run.similarities).toFixed(3)),
      minimumSimilarity: Number(Math.min(...run.similarities).toFixed(3)),
    }))
    .filter((run) => run.length > maxConsecutiveRepeats);

  const warnings = repeatedRuns.map((run) => ({
    code: "REPEATED_LAYOUT_SEQUENCE",
    message: `Slides ${run.fromSlide}-${run.toSlide} repeat a materially similar spatial topology`,
    ...run,
    threshold: similarityThreshold,
  }));

  return {
    schema: "consulting-slide-deck-layout-diversity/v1",
    similarityThreshold,
    maxConsecutiveRepeats,
    slideCount: slides.length,
    comparisons,
    repeatedRuns,
    warnings,
    passed: warnings.length === 0,
  };
}
