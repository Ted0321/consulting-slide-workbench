import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runPipeline } from "./run-pipeline.mjs";
import { parseArgs, readJson, writeJson } from "./lib/runtime.mjs";
import {
  layoutVariantSignature,
  variantsForRecipe,
} from "./lib/layout-variants.mjs";
import {
  compareLayoutFingerprints,
  createLayoutFingerprint,
} from "./lib/layout-fingerprint.mjs";
import { scoreSpatialFit } from "./lib/spatial-fit.mjs";
import { validateBlueprint } from "./validate-blueprint.mjs";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function withVariant(blueprint, variant, { suffix = "" } = {}) {
  const next = clone(blueprint);
  for (const slide of next.deck.slides) {
    slide.composition.layoutVariant = variant;
    slide.layoutDecision = {
      ...slide.layoutDecision,
      selected: variant,
    };
    if (suffix) {
      slide.id = `${slide.id}-${suffix}`;
      slide.pageMarker = `${slide.pageMarker || slide.id}-${suffix}`;
    }
  }
  return next;
}

async function evaluateVariant({
  blueprint,
  variant,
  outDir,
  basename,
  reuseExisting = false,
  qualityFloor = 95,
}) {
  const variantDir = path.join(outDir, "variants", variant);
  const blueprintPath = path.join(variantDir, "blueprint.json");
  await writeJson(blueprintPath, withVariant(blueprint, variant));
  let summary;
  if (reuseExisting) {
    try {
      summary = await readJson(path.join(variantDir, "pipeline-summary.json"));
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }
  if (!summary) {
    summary = await runPipeline({
      blueprintPath,
      outDir: variantDir,
      basename: `${basename}-${variant}`,
      enableRepair: true,
      enablePowerPoint: false,
    });
  }
  const layout = await readJson(path.join(variantDir, "slide-01.layout.json"));
  const signature = layoutVariantSignature(blueprint.deck.slides[0].composition.recipe, variant);
  const fingerprint = createLayoutFingerprint(layout, { signature });
  await writeJson(path.join(variantDir, "layout-fingerprint.json"), fingerprint);
  const proof = await readJson(path.join(variantDir, "proof-pack.json"));
  const spatialFit = scoreSpatialFit(blueprint.deck.slides[0], variant);
  const combinedScore = Number((Number(summary.quality?.total || 0) * 0.70 + spatialFit.score * 0.30).toFixed(1));
  return {
    variant,
    eligible:
      summary.qa === "passed"
      && summary.quality?.passed === true
      && Number(summary.quality?.total || 0) >= qualityFloor,
    artifactScore: Number(summary.quality?.total || 0),
    densityScore: Number(proof.structureDensity?.score || 0),
    spatialFit,
    combinedScore,
    signature,
    fingerprint,
    summary,
    preview: path.join(variantDir, "slide-01.png"),
  };
}

export async function runLayoutVariantPipeline({
  blueprintPath,
  outDir,
  basename = "consulting-slide-layout-variants",
  variants = null,
  similarityThreshold = 0.82,
  enablePowerPoint = false,
  reuseExisting = false,
  qualityFloor = 95,
  slideIndex = null,
}) {
  const sourceBlueprint = await readJson(blueprintPath);
  const validation = validateBlueprint(sourceBlueprint);
  if (!validation.summary.passed) {
    throw new Error(`Blueprint validation failed: ${JSON.stringify(validation.errors)}`);
  }
  let blueprint = sourceBlueprint;
  if (sourceBlueprint.deck.slides.length !== 1) {
    const requestedIndex = Number(slideIndex);
    if (!Number.isInteger(requestedIndex) || requestedIndex < 1 || requestedIndex > sourceBlueprint.deck.slides.length) {
      throw new Error(`Layout variant comparison requires --slide-index 1-${sourceBlueprint.deck.slides.length} for a multi-slide blueprint`);
    }
    blueprint = clone(sourceBlueprint);
    blueprint.deck.slides = [clone(sourceBlueprint.deck.slides[requestedIndex - 1])];
  }
  const recipe = blueprint.deck.slides[0].composition.recipe;
  const selectedVariants = variants || variantsForRecipe(recipe);
  if (selectedVariants.length !== 3) {
    throw new Error(`Exactly three spatial variants are required for ${recipe}`);
  }
  await fs.mkdir(outDir, { recursive: true });
  const evaluations = [];
  for (const variant of selectedVariants) {
    if (!variantsForRecipe(recipe).includes(variant)) {
      throw new Error(`Unsupported layout variant for ${recipe}: ${variant}`);
    }
    evaluations.push(await evaluateVariant({
      blueprint,
      variant,
      outDir,
      basename,
      reuseExisting,
      qualityFloor,
    }));
  }

  const comparisons = [];
  for (let left = 0; left < evaluations.length; left += 1) {
    for (let right = left + 1; right < evaluations.length; right += 1) {
      comparisons.push({
        left: evaluations[left].variant,
        right: evaluations[right].variant,
        ...compareLayoutFingerprints(evaluations[left].fingerprint, evaluations[right].fingerprint),
      });
    }
  }
  const warnings = comparisons
    .filter((item) => item.similarity >= similarityThreshold)
    .map((item) => ({
      code: "LAYOUT_VARIANTS_TOO_SIMILAR",
      left: item.left,
      right: item.right,
      similarity: item.similarity,
      threshold: similarityThreshold,
    }));
  const ranked = evaluations
    .filter((item) => item.eligible)
    .sort((left, right) => right.combinedScore - left.combinedScore || right.densityScore - left.densityScore);
  if (!ranked.length) throw new Error(`No eligible layout variant for ${recipe}`);

  const selected = ranked[0];
  const selectedDir = path.join(outDir, "selected");
  const selectedBlueprintPath = path.join(selectedDir, "selected.blueprint.json");
  await writeJson(selectedBlueprintPath, withVariant(blueprint, selected.variant));
  const finalSummary = await runPipeline({
    blueprintPath: selectedBlueprintPath,
    outDir: selectedDir,
    basename,
    enableRepair: true,
    enablePowerPoint,
  });

  const comparisonBlueprint = clone(blueprint);
  comparisonBlueprint.deck.deckLabel = `${blueprint.deck.deckLabel} / SPATIAL VARIANT COMPARISON`;
  comparisonBlueprint.deck.slides = selectedVariants.flatMap((variant, index) => {
    const variantBlueprint = withVariant(blueprint, variant, { suffix: `V${index + 1}` });
    return variantBlueprint.deck.slides;
  });
  const comparisonDir = path.join(outDir, "comparison");
  const comparisonBlueprintPath = path.join(comparisonDir, "comparison.blueprint.json");
  await writeJson(comparisonBlueprintPath, comparisonBlueprint);
  const comparisonSummary = await runPipeline({
    blueprintPath: comparisonBlueprintPath,
    outDir: comparisonDir,
    basename: `${basename}-comparison`,
    enableRepair: true,
    enablePowerPoint: false,
  });

  const report = {
    schema: "consulting-slide-layout-variant-run/v1",
    generatedAt: new Date().toISOString(),
    sourceBlueprint: path.resolve(blueprintPath),
    recipe,
    similarityThreshold,
    qualityFloor,
    evaluations,
    comparisons,
    warnings,
    selected: {
      variant: selected.variant,
      artifactScore: selected.artifactScore,
      densityScore: selected.densityScore,
      spatialFit: selected.spatialFit,
      combinedScore: selected.combinedScore,
    },
    finalSummary,
    comparisonSummary,
    passed:
      evaluations.every((item) => item.eligible)
      && warnings.length === 0
      && finalSummary.qa === "passed"
      && finalSummary.quality?.passed === true
      && comparisonSummary.qa === "passed"
      && comparisonSummary.quality?.passed === true,
  };
  await writeJson(path.join(outDir, "layout-variant-report.json"), report);
  return report;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.blueprint || !args.outdir) {
    throw new Error("Usage: run-layout-variant-pipeline.mjs --blueprint <blueprint.json> --outdir <directory> [--slide-index 1] [--basename name] [--variants stacked,convergent,left-to-right] [--similarity-threshold 0.82] [--quality-floor 95] [--powerpoint] [--reuse]");
  }
  const report = await runLayoutVariantPipeline({
    blueprintPath: path.resolve(String(args.blueprint)),
    outDir: path.resolve(String(args.outdir)),
    basename: String(args.basename || "consulting-slide-layout-variants"),
    variants: args.variants ? String(args.variants).split(",").map((item) => item.trim()).filter(Boolean) : null,
    similarityThreshold: Number(args["similarity-threshold"] || 0.82),
    enablePowerPoint: Boolean(args.powerpoint),
    reuseExisting: Boolean(args.reuse),
    qualityFloor: Number(args["quality-floor"] || 95),
    slideIndex: args["slide-index"] == null ? null : Number(args["slide-index"]),
  });
  process.stdout.write(`${JSON.stringify({
    passed: report.passed,
    recipe: report.recipe,
    selected: report.selected,
    comparisons: report.comparisons,
    warnings: report.warnings,
  }, null, 2)}\n`);
  if (!report.passed) process.exitCode = 2;
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
