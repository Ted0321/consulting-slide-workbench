export const DEFAULT_LAYOUT_VARIANT = {
  "evidence-band-with-operating-levers": "stacked",
  "roadmap-with-execution-lanes": "stacked",
  "small-multiple-dashboard-with-insights": "insight-rail",
  "layered-architecture-with-learning-loop": "layered",
  "comparison-matrix-with-decision": "decision-rail",
  "process-flow-with-governance": "governance-rail",
};

export const LAYOUT_VARIANTS = {
  "evidence-band-with-operating-levers": {
    stacked: {
      topology: "three-horizontal-bands",
      readingPath: "top-to-bottom",
      dominantAnchor: "metric-band",
      dominantVisual: "parallel-policy-columns",
      zoneStructure: "evidence-over-response-over-governance",
      mappingMethod: "vertical-layer-mapping",
    },
    convergent: {
      topology: "target-centered-convergence",
      readingPath: "evidence-to-hub-to-response",
      dominantAnchor: "central-target-hub",
      dominantVisual: "converging-response-fan",
      zoneStructure: "evidence-top-response-bottom-governance-right",
      mappingMethod: "hub-and-spoke",
    },
    "left-to-right": {
      topology: "three-stage-horizontal-chain",
      readingPath: "left-to-right",
      dominantAnchor: "response-column",
      dominantVisual: "evidence-response-governance-chain",
      zoneStructure: "evidence-left-response-center-governance-right",
      mappingMethod: "horizontal-stage-mapping",
    },
  },
  "roadmap-with-execution-lanes": {
    stacked: {
      topology: "timeline-over-execution-lanes",
      readingPath: "left-to-right-then-down",
      dominantAnchor: "horizontal-milestone-roadmap",
      dominantVisual: "chevron-timeline",
      zoneStructure: "milestones-top-management-bottom",
      mappingMethod: "phase-alignment",
    },
    matrix: {
      topology: "time-by-management-matrix",
      readingPath: "columns-then-rows",
      dominantAnchor: "phase-grid",
      dominantVisual: "milestone-control-matrix",
      zoneStructure: "time-columns-management-rows",
      mappingMethod: "matrix-axis-alignment",
    },
    "vertical-spine": {
      topology: "vertical-milestone-spine-with-control-panel",
      readingPath: "top-to-bottom-then-right",
      dominantAnchor: "vertical-time-spine",
      dominantVisual: "stepped-milestone-spine",
      zoneStructure: "timeline-left-execution-right",
      mappingMethod: "spine-to-control-mapping",
    },
  },
  "small-multiple-dashboard-with-insights": {
    "insight-rail": {
      topology: "chart-cluster-with-right-insight-rail",
      readingPath: "hero-chart-to-supporting-charts-to-insights",
      dominantAnchor: "upper-left-primary-chart",
      dominantVisual: "asymmetric-small-multiple-dashboard",
      zoneStructure: "charts-left-insights-right",
      mappingMethod: "shared-number-markers",
    },
    "chart-grid": {
      topology: "two-by-two-analytical-grid",
      readingPath: "row-major-grid",
      dominantAnchor: "balanced-chart-matrix",
      dominantVisual: "three-charts-plus-insight-quadrant",
      zoneStructure: "four-balanced-quadrants",
      mappingMethod: "quadrant-comparison",
    },
    "hero-plus-support": {
      topology: "hero-chart-over-supporting-analyses",
      readingPath: "hero-first-then-supporting-band",
      dominantAnchor: "full-width-primary-chart",
      dominantVisual: "hero-chart-with-secondary-band",
      zoneStructure: "hero-left-insights-right-supporting-bottom",
      mappingMethod: "dominant-evidence-with-cross-checks",
    },
  },
  "layered-architecture-with-learning-loop": {
    layered: {
      topology: "four-horizontal-architecture-layers",
      readingPath: "top-to-bottom",
      dominantAnchor: "central-system-layer",
      dominantVisual: "stacked-value-engine-foundation-loop",
      zoneStructure: "value-over-engine-over-foundation-over-learning",
      mappingMethod: "vertical-layer-flow",
    },
    "hub-and-spoke": {
      topology: "central-engine-with-input-output-spokes",
      readingPath: "value-to-inputs-to-core-to-outputs-to-feedback",
      dominantAnchor: "central-system-hub",
      dominantVisual: "hub-and-spoke-architecture",
      zoneStructure: "values-top-core-center-foundations-and-loop-bottom",
      mappingMethod: "core-centered-connection",
    },
    "left-to-right": {
      topology: "four-stage-architecture-chain",
      readingPath: "left-to-right",
      dominantAnchor: "system-engine-column",
      dominantVisual: "value-engine-foundation-learning-chain",
      zoneStructure: "value-left-engine-center-foundation-right-learning-far-right",
      mappingMethod: "horizontal-layer-translation",
    },
  },
  "comparison-matrix-with-decision": {
    "decision-rail": {
      topology: "comparison-matrix-with-right-decision-rail",
      readingPath: "criteria-to-options-then-decision",
      dominantAnchor: "criteria-matrix",
      dominantVisual: "matrix-and-decision-rail",
      zoneStructure: "comparison-left-decision-right",
      mappingMethod: "shared-evaluation-axis",
    },
    "criteria-bands": {
      topology: "full-width-criteria-bands-with-bottom-convergence",
      readingPath: "top-to-bottom-criteria-then-decision",
      dominantAnchor: "horizontal-criteria-bands",
      dominantVisual: "banded-option-comparison",
      zoneStructure: "criteria-bands-top-decision-bottom",
      mappingMethod: "row-band-convergence",
    },
    "option-scorecards": {
      topology: "decision-ribbon-over-option-scorecards",
      readingPath: "decision-first-then-option-columns",
      dominantAnchor: "decision-ribbon",
      dominantVisual: "parallel-option-scorecards",
      zoneStructure: "decision-top-options-bottom",
      mappingMethod: "option-centered-decomposition",
    },
  },
  "process-flow-with-governance": {
    "governance-rail": {
      topology: "horizontal-process-over-governance-and-decision",
      readingPath: "left-to-right-then-down",
      dominantAnchor: "horizontal-process-flow",
      dominantVisual: "process-chevron-chain",
      zoneStructure: "process-top-governance-left-decision-right",
      mappingMethod: "phase-alignment-with-control-rail",
    },
    swimlane: {
      topology: "three-semantic-swimlanes",
      readingPath: "process-lane-then-governance-then-decision",
      dominantAnchor: "process-swimlane",
      dominantVisual: "stage-columns-across-semantic-lanes",
      zoneStructure: "process-governance-decision-rows",
      mappingMethod: "semantic-lane-alignment",
    },
    "stage-gates": {
      topology: "vertical-stage-spine-with-gate-panel",
      readingPath: "top-to-bottom-then-right",
      dominantAnchor: "vertical-stage-spine",
      dominantVisual: "stage-gate-progression",
      zoneStructure: "stages-left-gates-right-governance-bottom",
      mappingMethod: "stage-to-gate-control",
    },
  },
};

export function variantsForRecipe(recipe) {
  return Object.keys(LAYOUT_VARIANTS[recipe] || {});
}

export function resolveLayoutVariant(spec, recipe) {
  const requested = spec?.composition?.layoutVariant;
  const fallback = DEFAULT_LAYOUT_VARIANT[recipe] || "stacked";
  const selected = requested || fallback;
  if (!LAYOUT_VARIANTS[recipe]?.[selected]) {
    throw new Error(`Unsupported layout variant for ${recipe}: ${selected}`);
  }
  return selected;
}

export function layoutVariantSignature(recipe, variant) {
  return LAYOUT_VARIANTS[recipe]?.[variant] || null;
}
