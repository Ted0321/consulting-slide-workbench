import path from "node:path";
import { parseArgs, readJson, writeJson } from "./lib/runtime.mjs";
import { variantsForRecipe } from "./lib/layout-variants.mjs";

const supportedPatterns = new Set(["risk-convergence", "roadmap", "process-flow", "system-map", "evidence-composite"]);
const supportedCompoundRecipes = new Set([
  "evidence-bridge-with-drivers",
  "roadmap-with-execution-lanes",
  "small-multiple-dashboard-with-insights",
  "layered-architecture-with-learning-loop",
  "comparison-matrix-with-decision",
  "evidence-band-with-operating-levers",
  "process-flow-with-governance",
  "capability-map-with-economics",
]);
const compoundRecipeRequirements = {
  "evidence-bridge-with-drivers": ["waterfall", "driver-explanation"],
  "roadmap-with-execution-lanes": ["milestone-roadmap", "execution-lanes"],
  "small-multiple-dashboard-with-insights": ["bar-trend", "line-trend", "diverging-bars", "insight-stack"],
  "layered-architecture-with-learning-loop": ["value-band", "system-core", "foundation-band", "learning-loop"],
  "comparison-matrix-with-decision": ["comparison-matrix", "decision-summary"],
  "evidence-band-with-operating-levers": ["metric-band", "policy-levers", "governance-loop"],
  "process-flow-with-governance": ["process-flow", "governance-loop", "decision-summary"],
  "capability-map-with-economics": ["capability-tree", "economics-band", "decision-summary"],
};
const metricSemanticRoles = new Set(["baseline", "intermediate", "target", "context"]);
const recipeSemanticLayerRequirements = {
  "evidence-band-with-operating-levers": {
    "metric-band": new Set(["evidence", "state", "target"]),
    "policy-levers": new Set(["response"]),
    "governance-loop": new Set(["governance", "mechanism"]),
  },
  "roadmap-with-execution-lanes": {
    "milestone-roadmap": new Set(["state", "target"]),
    "execution-lanes": new Set(["response", "mechanism", "governance"]),
  },
};

function requireText(value, pathName, errors) {
  if (typeof value !== "string" || !value.trim()) errors.push({ code: "REQUIRED_TEXT", path: pathName });
}

function validatePattern(slide, errors, warnings, index) {
  const base = `deck.slides[${index}]`;
  const content = slide.content || {};
  if (!supportedPatterns.has(slide.pattern)) {
    errors.push({ code: "UNSUPPORTED_PATTERN", path: `${base}.pattern`, value: slide.pattern });
    return;
  }
  if (slide.pattern === "risk-convergence") {
    if (!Array.isArray(content.groups) || content.groups.length < 2) errors.push({ code: "RISK_GROUPS_REQUIRED", path: `${base}.content.groups` });
    const itemCount = (content.groups || []).reduce((sum, group) => sum + (Array.isArray(group.items) ? group.items.length : 0), 0);
    if (itemCount < 3) errors.push({ code: "RISK_ITEMS_REQUIRED", path: `${base}.content.groups[].items` });
    if (itemCount > 10) warnings.push({ code: "RISK_DENSITY_HIGH", path: `${base}.content.groups`, value: itemCount });
    for (const [groupIndex, group] of (content.groups || []).entries()) {
      requireText(group.label, `${base}.content.groups[${groupIndex}].label`, errors);
      requireText(group.capability, `${base}.content.groups[${groupIndex}].capability`, errors);
    }
    if (!content.impacts?.direct || !content.impacts?.downstream || !content.impacts?.terminal) errors.push({ code: "RISK_IMPACTS_REQUIRED", path: `${base}.content.impacts` });
  }
  if (slide.pattern === "roadmap" && (!Array.isArray(content.milestones) || content.milestones.length < 2)) errors.push({ code: "ROADMAP_MILESTONES_REQUIRED", path: `${base}.content.milestones` });
  if (slide.pattern === "process-flow" && (!Array.isArray(content.stages) || content.stages.length < 2)) errors.push({ code: "PROCESS_STAGES_REQUIRED", path: `${base}.content.stages` });
  if (slide.pattern === "system-map" && (!Array.isArray(content.layers) || content.layers.length < 1)) errors.push({ code: "SYSTEM_LAYERS_REQUIRED", path: `${base}.content.layers` });
  if (slide.pattern === "evidence-composite") {
    const chart = content.chart || {};
    if (!Array.isArray(chart.values) || chart.values.length < 2) errors.push({ code: "CHART_VALUES_REQUIRED", path: `${base}.content.chart.values` });
    if (chart.type === "waterfall" && chart.values.some((value) => !Number.isFinite(Number(value)))) errors.push({ code: "CHART_NUMERIC_VALUES_REQUIRED", path: `${base}.content.chart.values` });
  }
}

export function validateBlueprint(blueprint) {
  const errors = [];
  const warnings = [];
  const version = blueprint?.schemaVersion;
  if (!["consulting-slide-blueprint/v1", "consulting-slide-blueprint/v2"].includes(version)) errors.push({ code: "SCHEMA_VERSION", path: "schemaVersion", value: version });
  const slides = blueprint?.deck?.slides;
  if (!Array.isArray(slides) || slides.length === 0) errors.push({ code: "SLIDES_REQUIRED", path: "deck.slides" });
  for (const [index, slide] of (slides || []).entries()) {
    const base = `deck.slides[${index}]`;
    requireText(slide.id, `${base}.id`, errors);
    requireText(slide.topicTitle, `${base}.topicTitle`, errors);
    requireText(slide.lead, `${base}.lead`, errors);
    requireText(slide.source?.label, `${base}.source.label`, errors);
    if ([...String(slide.topicTitle || "")].length > 34) warnings.push({ code: "TITLE_LONG", path: `${base}.topicTitle`, value: slide.topicTitle });
    if ([...String(slide.lead || "")].length > 105) warnings.push({ code: "LEAD_LONG", path: `${base}.lead` });
    if (!slide.layoutDecision || !Array.isArray(slide.layoutDecision.candidates) || slide.layoutDecision.candidates.length < 2) warnings.push({ code: "LAYOUT_COMPARISON_MISSING", path: `${base}.layoutDecision` });
    if (version === "consulting-slide-blueprint/v1") {
      validatePattern(slide, errors, warnings, index);
    } else {
      const recipe = slide.composition?.recipe;
      if (!supportedCompoundRecipes.has(recipe)) errors.push({ code: "UNSUPPORTED_COMPOUND_RECIPE", path: `${base}.composition.recipe`, value: recipe });
      const layoutVariant = slide.composition?.layoutVariant;
      const supportedVariants = variantsForRecipe(recipe);
      if (layoutVariant && supportedVariants.length > 0 && !supportedVariants.includes(layoutVariant)) {
        errors.push({
          code: "UNSUPPORTED_LAYOUT_VARIANT",
          path: `${base}.composition.layoutVariant`,
          value: layoutVariant,
          expected: supportedVariants,
        });
      }
      const components = slide.composition?.components;
      if (!Array.isArray(components) || components.length < 2) {
        errors.push({ code: "COMPOUND_COMPONENTS_REQUIRED", path: `${base}.composition.components` });
      } else {
        const kinds = new Set(components.map((item) => item.kind));
        for (const kind of compoundRecipeRequirements[recipe] || []) {
          if (!kinds.has(kind)) errors.push({ code: "COMPOUND_COMPONENT_MISSING", path: `${base}.composition.components`, value: kind });
        }
        const semanticRequirements = recipeSemanticLayerRequirements[recipe];
        if (semanticRequirements) {
          const relevantComponents = components.filter((item) => semanticRequirements[item.kind]);
          const taggedComponents = relevantComponents.filter((item) => item.semanticLayer);
          if (taggedComponents.length > 0 && taggedComponents.length !== relevantComponents.length) {
            errors.push({
              code: "SEMANTIC_LAYER_INCOMPLETE",
              path: `${base}.composition.components`,
              tagged: taggedComponents.map((item) => item.kind),
              required: relevantComponents.map((item) => item.kind),
            });
          }
          for (const [componentIndex, item] of components.entries()) {
            const allowedLayers = semanticRequirements[item.kind];
            if (allowedLayers && item.semanticLayer && !allowedLayers.has(item.semanticLayer)) {
              errors.push({
                code: "COMPONENT_SEMANTIC_LAYER_MISMATCH",
                path: `${base}.composition.components[${componentIndex}].semanticLayer`,
                value: item.semanticLayer,
                expected: [...allowedLayers],
              });
            }
            if (item.kind === "metric-band") {
              const metrics = item.data?.metrics || [];
              const taggedMetrics = metrics.filter((metric) => metric.semanticRole);
              if (taggedMetrics.length > 0 && taggedMetrics.length !== metrics.length) {
                errors.push({
                  code: "METRIC_SEMANTIC_ROLE_INCOMPLETE",
                  path: `${base}.composition.components[${componentIndex}].data.metrics`,
                });
              }
              for (const [metricIndex, metric] of metrics.entries()) {
                if (metric.semanticRole && !metricSemanticRoles.has(metric.semanticRole)) {
                  errors.push({
                    code: "METRIC_BAND_RESPONSE_ITEM",
                    path: `${base}.composition.components[${componentIndex}].data.metrics[${metricIndex}].semanticRole`,
                    value: metric.semanticRole,
                    expected: [...metricSemanticRoles],
                  });
                }
              }
            }
          }
        }
      }
      if ((slide.layoutDecision?.candidates || []).length !== 3) errors.push({ code: "THREE_LAYOUTS_REQUIRED", path: `${base}.layoutDecision.candidates` });
      const coverage = slide.contentCoverage || {};
      if (!Number.isInteger(coverage.sourceFacts) || !Number.isInteger(coverage.usedFacts) || coverage.usedFacts > coverage.sourceFacts) errors.push({ code: "CONTENT_COVERAGE_INVALID", path: `${base}.contentCoverage` });
      if (coverage.sourceFacts && coverage.usedFacts / coverage.sourceFacts < 0.75) warnings.push({ code: "CONTENT_RETENTION_LOW", path: `${base}.contentCoverage`, value: coverage.usedFacts / coverage.sourceFacts });
    }
  }
  return { schema: "consulting-slide-blueprint-validation/v1", summary: { slides: slides?.length || 0, errors: errors.length, warnings: warnings.length, passed: errors.length === 0 }, errors, warnings };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.blueprint) throw new Error("Usage: validate-blueprint.mjs --blueprint <blueprint.json> [--out <report.json>] [--strict]");
  const blueprint = await readJson(args.blueprint);
  const report = validateBlueprint(blueprint);
  if (args.out) await writeJson(path.resolve(String(args.out)), report);
  process.stdout.write(`${JSON.stringify(report.summary, null, 2)}\n`);
  if (report.summary.errors > 0 || (args.strict && report.summary.warnings > 0)) process.exitCode = 2;
}

if (path.resolve(process.argv[1] || "") === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(?:[A-Za-z]:)/u, (value) => value.slice(1)))) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

export default validateBlueprint;
