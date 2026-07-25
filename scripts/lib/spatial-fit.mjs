function componentData(slide, kind) {
  return slide.composition.components.find((item) => item.kind === kind)?.data || {};
}

function averageLength(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + [...String(value || "")].length, 0) / values.length;
}

function bounded(value) {
  return Math.max(0, Math.min(100, value));
}

export function scoreSpatialFit(slide, variant) {
  const recipe = slide.composition.recipe;
  let score = 70;
  const reasons = [];
  if (recipe === "evidence-band-with-operating-levers") {
    const metrics = componentData(slide, "metric-band").metrics || [];
    const levers = componentData(slide, "policy-levers").items || [];
    const governance = componentData(slide, "governance-loop").stages || [];
    const actionCount = levers.reduce((sum, item) => sum + (item.actions?.length || 0), 0);
    const hasTarget = metrics.some((item) => item.semanticRole === "target");
    if (variant === "stacked") {
      if (metrics.length <= 3 && levers.length <= 3) {
        score += 8;
        reasons.push("three compact semantic layers fit a stacked reading path");
      }
      if (actionCount <= 9) {
        score += 7;
        reasons.push("response detail remains compact enough for parallel columns");
      }
    }
    if (variant === "convergent") {
      if (hasTarget) {
        score += 15;
        reasons.push("an explicit target can serve as the central decision anchor");
      }
      if (levers.length >= 3) {
        score += 8;
        reasons.push("multiple response levers can fan out from the target");
      }
      if (governance.length >= 2) {
        score += 5;
        reasons.push("governance can remain a separate control rail");
      }
    }
    if (variant === "left-to-right") {
      if (actionCount >= 9) {
        score += 12;
        reasons.push("dense response detail benefits from a wider central action column");
      }
      if (metrics.length >= 2 && governance.length >= 2) {
        score += 7;
        reasons.push("evidence, response, and governance form a readable stage chain");
      }
    }
  }
  if (recipe === "roadmap-with-execution-lanes") {
    const milestones = componentData(slide, "milestone-roadmap").milestones || [];
    const rows = componentData(slide, "execution-lanes").rows || [];
    const phaseMappedRows = rows.filter((row) => Array.isArray(row.steps) && row.steps.length === milestones.length);
    const milestoneDetailLength = averageLength(milestones.map((item) => item.detail));
    const laneDetailLength = averageLength(rows.map((row) => row.content || (row.steps || []).join(" ")));
    if (variant === "stacked") {
      if (milestones.length <= 3) {
        score += 8;
        reasons.push("the milestone count fits one horizontal roadmap");
      }
      if (rows.length <= 3) {
        score += 6;
        reasons.push("execution mechanics fit a compact lower lane stack");
      }
    }
    if (variant === "matrix") {
      if (phaseMappedRows.length > 0) {
        score += 16;
        reasons.push("at least one management row maps directly to every phase");
      }
      if (milestones.length === rows.length && milestones.length >= 3) {
        score += 8;
        reasons.push("time phases and management layers support a balanced matrix");
      }
    }
    if (variant === "vertical-spine") {
      if (milestoneDetailLength >= 45) {
        score += 10;
        reasons.push("long milestone explanations benefit from full-width detail panels");
      }
      if (laneDetailLength >= 45) {
        score += 8;
        reasons.push("dense management content benefits from a separate control panel");
      }
    }
  }
  if (recipe === "small-multiple-dashboard-with-insights") {
    const bars = componentData(slide, "bar-trend").values || [];
    const lineSeries = componentData(slide, "line-trend").series || [];
    const diverging = componentData(slide, "diverging-bars").positive || [];
    const insights = componentData(slide, "insight-stack").items || [];
    const factCount = insights.reduce((sum, item) => sum + (item.facts?.length || 0), 0);
    const comparableChartCount = [bars.length, lineSeries.length, diverging.length].filter((count) => count > 0).length;
    if (variant === "insight-rail") {
      if (insights.length >= 3) {
        score += 12;
        reasons.push("three or more conclusions benefit from a dedicated insight rail");
      }
      if (factCount >= 7) {
        score += 8;
        reasons.push("dense explanatory facts need sustained vertical reading space");
      }
    }
    if (variant === "chart-grid") {
      if (comparableChartCount === 3) {
        score += 12;
        reasons.push("three complete analytical views support a balanced grid");
      }
      if (factCount <= 8) {
        score += 7;
        reasons.push("compact conclusions can occupy one analytical quadrant");
      }
    }
    if (variant === "hero-plus-support") {
      if (bars.length >= 5) {
        score += 14;
        reasons.push("a long primary series merits a dominant hero chart");
      }
      if (insights.length >= 3 && comparableChartCount === 3) {
        score += 9;
        reasons.push("supporting charts and conclusions can cross-check the hero trend");
      }
    }
  }
  if (recipe === "layered-architecture-with-learning-loop") {
    const values = componentData(slide, "value-band").items || [];
    const core = componentData(slide, "system-core");
    const inputs = core.inputs || [];
    const outputs = core.outputs || [];
    const foundations = componentData(slide, "foundation-band").items || [];
    const stages = componentData(slide, "learning-loop").stages || [];
    if (variant === "layered") {
      if (values.length >= 3 && foundations.length >= 3 && stages.length >= 3) {
        score += 14;
        reasons.push("all four semantic layers have enough content for a stacked architecture");
      }
      if (averageLength(foundations.map((item) => `${item.title} ${item.body}`)) <= 35) {
        score += 6;
        reasons.push("compact foundation items fit a full-width support band");
      }
    }
    if (variant === "hub-and-spoke") {
      if (inputs.length >= 3 && outputs.length >= 3) {
        score += 16;
        reasons.push("multiple inputs and outputs justify a central system hub");
      }
      if ([...String(core.coreBody || "")].length >= 20) {
        score += 6;
        reasons.push("the system core contains enough meaning to act as the visual anchor");
      }
    }
    if (variant === "left-to-right") {
      if (foundations.length >= 4) {
        score += 10;
        reasons.push("a broad foundation set benefits from a dedicated stage column");
      }
      if (stages.length >= 3) {
        score += 9;
        reasons.push("the learning loop reads naturally as the final stage in a horizontal chain");
      }
      if (values.length >= 3) {
        score += 4;
        reasons.push("multiple value outcomes provide a clear starting column");
      }
    }
  }
  if (recipe === "comparison-matrix-with-decision") {
    const matrix = componentData(slide, "comparison-matrix");
    const decision = componentData(slide, "decision-summary");
    const columns = matrix.columns || [];
    const rows = matrix.rowLabels || [];
    const decisions = decision.items || [];
    const cellTexts = columns.flatMap((column) => column.rows || []).map((cell) => (
      typeof cell === "string" ? cell : `${cell?.headline || ""} ${cell?.detail || ""}`
    ));
    const averageCellLength = averageLength(cellTexts);
    const hasVerdicts = columns.filter((column) => column.verdict).length === columns.length;
    if (variant === "decision-rail") {
      if (rows.length >= 4 && decisions.length >= 3) {
        score += 14;
        reasons.push("a dense criteria matrix and several actions justify a persistent decision rail");
      }
      if (columns.length === 2) {
        score += 6;
        reasons.push("two options leave enough width for detailed matrix cells");
      }
    }
    if (variant === "criteria-bands") {
      if (rows.length >= 5) {
        score += 14;
        reasons.push("many evaluation axes benefit from full-width horizontal criteria bands");
      }
      if (averageCellLength >= 24) {
        score += 8;
        reasons.push("long cell explanations benefit from wider band cells");
      }
      if (decisions.length <= 3) {
        score += 4;
        reasons.push("a compact decision set can converge in the lower band");
      }
    }
    if (variant === "option-scorecards") {
      if (columns.length >= 2 && columns.length <= 3 && rows.length <= 4) {
        score += 14;
        reasons.push("two or three compact options support parallel scorecards");
      }
      if (hasVerdicts) {
        score += 9;
        reasons.push("each option has an explicit verdict that can anchor its scorecard");
      }
      if (decisions.length >= 2) {
        score += 4;
        reasons.push("the decision ribbon can summarize multiple management implications");
      }
    }
  }
  if (recipe === "process-flow-with-governance") {
    const process = componentData(slide, "process-flow");
    const governance = componentData(slide, "governance-loop");
    const decision = componentData(slide, "decision-summary");
    const stages = process.stages || [];
    const controls = governance.stages || [];
    const decisions = decision.items || [];
    const processDetailLength = averageLength(stages.map((stage) => (
      `${stage.detail || ""} ${(stage.outputs || []).join(" ")}`
    )));
    if (variant === "governance-rail") {
      if (stages.length <= 4 && controls.length <= 3) {
        score += 12;
        reasons.push("a compact process and control set fit the standard governance rail");
      }
      if (decisions.length >= 3) {
        score += 5;
        reasons.push("several decision criteria benefit from a dedicated right panel");
      }
    }
    if (variant === "swimlane") {
      if (stages.length >= 4 && controls.length >= 3) {
        score += 13;
        reasons.push("multiple stages and controls benefit from separate semantic lanes");
      }
      if (processDetailLength <= 55) {
        score += 7;
        reasons.push("compact stage detail remains readable across a full-width lane");
      }
      if (decisions.length === controls.length) {
        score += 5;
        reasons.push("decision and governance item counts support balanced parallel lanes");
      }
    }
    if (variant === "stage-gates") {
      if (processDetailLength >= 45) {
        score += 12;
        reasons.push("long stage explanations benefit from a vertical stage spine");
      }
      if (decisions.length >= 2 && decisions.length <= stages.length) {
        score += 9;
        reasons.push("explicit decision criteria can operate as visible gates alongside the stages");
      }
      if (governance.note) {
        score += 5;
        reasons.push("the governance note can close the loop in a dedicated lower control band");
      }
    }
  }
  return {
    score: bounded(score),
    reasons,
  };
}
