import {
  C,
  addChevron,
  addDownArrow,
  addHorizontalArrow,
  addSectionHeading,
  addShape,
  addTextShape,
  bulletLines,
} from "./primitives.mjs";

function list(value) {
  return Array.isArray(value) ? value : [];
}

function tone(index) {
  return [C.navy, C.deepBlue, C.blue, C.deepBlue, C.navy][index % 5];
}

export function renderRiskConvergence(slide, model) {
  const groups = list(model.groups);
  const rowCount = Math.max(1, groups.reduce((sum, group) => sum + list(group.items).length, 0));
  const x = 54;
  const y = 246;
  const cols = [172, 300, 518];
  const matrixW = cols.reduce((sum, value) => sum + value, 0);
  const headerH = 54;
  const rowH = 620 / rowCount;

  addShape(slide, { name: "risk-matrix-zone-frame", x, y, w: matrixW, h: 674, fill: C.white, line: C.line, lineWidth: 1.1 });
  ["リスク領域\n（分析上の分類）", "開示リスク", "主な変化・失敗メカニズム"].forEach((text, index) => {
    addShape(slide, {
      name: `risk-matrix-header-${index + 1}`,
      x: x + cols.slice(0, index).reduce((sum, value) => sum + value, 0),
      y,
      w: cols[index],
      h: headerH,
      fill: index === 0 ? C.navy : C.deepBlue,
      line: C.white,
      text,
      fontSize: index === 0 ? 16 : 17,
      color: C.white,
      bold: true,
      align: "center",
      insets: { top: 6, right: 7, bottom: 6, left: 7 },
    });
  });

  let cursor = 0;
  const centers = [];
  groups.forEach((group, groupIndex) => {
    const items = list(group.items);
    const groupY = y + headerH + cursor * rowH;
    const groupH = Math.max(rowH, items.length * rowH);
    const fill = ["#E2F0F7", "#D7EBF5", "#EAF4F9", "#E4EFF6", "#DDECF5"][groupIndex % 5];
    addShape(slide, {
      name: `risk-domain-${groupIndex + 1}`,
      x,
      y: groupY,
      w: cols[0],
      h: groupH,
      fill,
      line: C.white,
      text: group.label,
      fontSize: items.length === 1 ? 17 : 19,
      color: C.navy,
      bold: true,
      align: "center",
      insets: { top: 8, right: 8, bottom: 8, left: 8 },
    });
    items.forEach((item, itemIndex) => {
      const rowY = groupY + itemIndex * rowH;
      addShape(slide, {
        name: `risk-title-${item.id || `${groupIndex + 1}-${itemIndex + 1}`}`,
        x: x + cols[0],
        y: rowY,
        w: cols[1],
        h: rowH,
        fill: C.white,
        line: C.lightLine,
        text: item.title,
        fontSize: rowCount > 8 ? 14 : 16,
        color: C.ink,
        bold: true,
        insets: { top: 7, right: 10, bottom: 7, left: 12 },
      });
      addShape(slide, {
        name: `risk-mechanism-${item.id || `${groupIndex + 1}-${itemIndex + 1}`}`,
        x: x + cols[0] + cols[1],
        y: rowY,
        w: cols[2],
        h: rowH,
        fill: (cursor + itemIndex) % 2 === 0 ? C.faintBlue : C.white,
        line: C.lightLine,
        text: item.mechanism,
        fontSize: rowCount > 8 ? 13 : 14,
        color: C.ink,
        insets: { top: 8, right: 12, bottom: 8, left: 12 },
      });
    });
    centers.push(groupY + groupH / 2);
    cursor += Math.max(1, items.length);
  });

  const capabilityX = 1090;
  const capabilityW = 296;
  addShape(slide, {
    name: "capability-zone-header",
    x: capabilityX,
    y,
    w: capabilityW,
    h: headerH,
    fill: C.deepBlue,
    line: C.deepBlue,
    text: "損なわれる対応能力",
    fontSize: 18,
    color: C.white,
    bold: true,
    align: "center",
  });
  cursor = 0;
  groups.forEach((group, index) => {
    const itemCount = Math.max(1, list(group.items).length);
    const groupY = y + headerH + cursor * rowH;
    const groupH = itemCount * rowH;
    addHorizontalArrow(slide, {
      name: `domain-to-capability-${index + 1}`,
      x: x + matrixW + 10,
      y: groupY + groupH / 2 - 9,
      w: capabilityX - (x + matrixW) - 20,
    });
    addShape(slide, {
      name: `capability-${index + 1}`,
      x: capabilityX,
      y: groupY + 8,
      w: capabilityW,
      h: Math.max(44, groupH - 16),
      fill: index === 1 ? C.paleBlue : C.white,
      line: index === 1 ? C.deepBlue : C.midBlue,
      lineWidth: index === 1 ? 1.5 : 1.1,
      text: group.capability,
      fontSize: itemCount === 1 ? 16 : 18,
      color: C.navy,
      bold: true,
      align: "center",
      insets: { top: 7, right: 8, bottom: 7, left: 8 },
    });
    cursor += itemCount;
  });

  const busX = 1430;
  addTextShape(slide, { name: "aggregation-label", x: 1392, y: y + 4, w: 80, h: 42, text: "共通経路へ\n集約", fontSize: 13, color: C.muted, bold: true, align: "center" });
  addShape(slide, { name: "aggregation-bus", x: busX, y: centers[0], w: 4, h: centers.at(-1) - centers[0], fill: C.deepBlue, line: C.deepBlue });
  centers.forEach((center, index) => {
    addShape(slide, { name: `capability-bus-line-${index + 1}`, x: 1386, y: center - 2, w: busX - 1386, h: 4, fill: C.deepBlue, line: C.deepBlue });
    addShape(slide, { geometry: "ellipse", name: `bus-node-${index + 1}`, x: busX - 5, y: center - 5, w: 14, h: 14, fill: C.white, line: C.deepBlue, lineWidth: 2 });
  });

  const impactX = 1490;
  const impactW = 378;
  const impacts = model.impacts || {};
  addShape(slide, { name: "impact-zone-header", x: impactX, y, w: impactW, h: headerH, fill: C.navy, line: C.navy, text: "共通する事業・財務への波及", fontSize: 18, color: C.white, bold: true, align: "center" });
  addHorizontalArrow(slide, { name: "bus-to-impact", x: busX + 8, y: 403, w: impactX - busX - 18, color: C.deepBlue });
  const direct = impacts.direct || {};
  addShape(slide, {
    name: "impact-direct",
    x: impactX,
    y: 316,
    w: impactW,
    h: 232,
    fill: C.faintBlue,
    line: C.deepBlue,
    lineWidth: 1.3,
    text: [direct.title, bulletLines(direct.bullets)].filter(Boolean).join("\n\n"),
    fontSize: 16,
    color: C.ink,
    bold: true,
    insets: { top: 16, right: 16, bottom: 14, left: 18 },
  });
  addDownArrow(slide, { name: "impact-arrow-1", x: 1668, y: 555, h: 42, color: C.deepBlue });
  const downstream = impacts.downstream || {};
  addShape(slide, {
    name: "impact-downstream",
    x: impactX,
    y: 604,
    w: impactW,
    h: 150,
    fill: C.paleRed,
    line: C.red,
    lineWidth: 1.2,
    text: [downstream.title, bulletLines(downstream.bullets)].filter(Boolean).join("\n\n"),
    fontSize: 16,
    color: C.ink,
    bold: true,
    insets: { top: 14, right: 16, bottom: 12, left: 18 },
  });
  addDownArrow(slide, { name: "impact-arrow-2", x: 1668, y: 762, h: 38, color: C.red });
  const terminal = impacts.terminal || {};
  addShape(slide, {
    name: "impact-terminal",
    x: impactX,
    y: 807,
    w: impactW,
    h: 113,
    fill: C.red,
    line: C.red,
    text: [terminal.title, ...list(terminal.lines)].filter(Boolean).join("\n"),
    fontSize: 18,
    color: C.white,
    bold: true,
    align: "center",
    insets: { top: 12, right: 14, bottom: 10, left: 14 },
  });
}

export function renderRoadmap(slide, model) {
  const milestones = list(model.milestones).slice(0, 5);
  addSectionHeading(slide, { name: "roadmap-heading", x: 54, y: 242, w: 1812, text: model.contextLabel || "時間軸と到達点" });
  const gap = 18;
  const x = 62;
  const totalW = 1796;
  const stepW = (totalW - gap * (milestones.length - 1)) / Math.max(1, milestones.length);
  milestones.forEach((milestone, index) => {
    const stepX = x + index * (stepW + gap);
    addChevron(slide, {
      name: `roadmap-milestone-${index + 1}`,
      x: stepX,
      y: 302,
      w: stepW,
      h: 82,
      fill: tone(index),
      line: tone(index),
      text: `${milestone.period}｜${milestone.title}`,
      fontSize: 19,
      color: C.white,
      bold: true,
      align: "center",
      insets: { top: 8, right: 18, bottom: 8, left: 12 },
    });
    addTextShape(slide, { name: `roadmap-detail-title-${index + 1}`, x: stepX + 8, y: 404, w: stepW - 16, h: 31, text: milestone.detailTitle || milestone.title, fontSize: 17, color: C.navy, bold: true });
    addTextShape(slide, { name: `roadmap-detail-${index + 1}`, x: stepX + 8, y: 444, w: stepW - 20, h: 148, text: bulletLines(milestone.details), fontSize: 14, color: C.ink, valign: "top" });
    if (index < milestones.length - 1) addShape(slide, { name: `roadmap-detail-divider-${index + 1}`, x: stepX + stepW + gap / 2, y: 400, w: 1, h: 192, fill: C.lightLine, line: C.lightLine });
  });
  addSectionHeading(slide, { name: "roadmap-lanes-heading", x: 54, y: 616, w: 1812, text: model.lanesTitle || "時間軸を実行へ接続する管理設計" });
  const lanes = list(model.lanes).slice(0, 3);
  lanes.forEach((lane, laneIndex) => {
    const laneY = 672 + laneIndex * 82;
    addShape(slide, { name: `roadmap-lane-label-${laneIndex + 1}`, x: 62, y: laneY, w: 220, h: 65, fill: tone(laneIndex), line: tone(laneIndex), text: `${laneIndex + 1}  ${lane.label}`, fontSize: 16, color: C.white, bold: true, align: "center" });
    const stages = list(lane.stages).slice(0, 4);
    const stageGap = 14;
    const stageW = (1560 - stageGap * (stages.length - 1)) / Math.max(1, stages.length);
    stages.forEach((stage, stageIndex) => {
      addChevron(slide, {
        name: `roadmap-lane-${laneIndex + 1}-stage-${stageIndex + 1}`,
        x: 300 + stageIndex * (stageW + stageGap),
        y: laneY,
        w: stageW,
        h: 65,
        fill: laneIndex === 1 && stageIndex === stages.length - 1 ? C.deepBlue : (laneIndex === 2 ? C.panel : C.paleBlue),
        line: laneIndex === 1 ? C.midBlue : "none",
        text: typeof stage === "string" ? stage : stage.title,
        fontSize: 15,
        color: laneIndex === 1 && stageIndex === stages.length - 1 ? C.white : C.navy,
        bold: true,
        align: "center",
        insets: { top: 6, right: 16, bottom: 6, left: 10 },
      });
    });
  });
}

export function renderProcessFlow(slide, model) {
  const stages = list(model.stages).slice(0, 5);
  addSectionHeading(slide, { name: "process-heading", x: 54, y: 242, w: 1812, text: model.sectionTitle || "業務の流れと判断ポイント" });
  const sideW = list(model.insights).length ? 390 : 0;
  const flowW = 1790 - sideW - (sideW ? 36 : 0);
  const stageGap = 24;
  const stageW = (flowW - stageGap * (stages.length - 1)) / Math.max(1, stages.length);
  const stageBodyH = stages.length >= 4 ? 235 : 300;
  stages.forEach((stage, index) => {
    const stageX = 62 + index * (stageW + stageGap);
    addChevron(slide, { name: `process-stage-head-${index + 1}`, x: stageX, y: 310, w: stageW, h: 74, fill: tone(index), line: tone(index), text: `${index + 1}  ${stage.title}`, fontSize: 18, color: C.white, bold: true, align: "center" });
    addShape(slide, { name: `process-stage-body-${index + 1}`, x: stageX, y: 402, w: stageW, h: stageBodyH, fill: index % 2 === 0 ? C.faintBlue : C.white, line: C.lightLine, text: [stage.subtitle, bulletLines(stage.bullets)].filter(Boolean).join("\n\n"), fontSize: 15, color: C.ink, bold: Boolean(stage.subtitle), valign: "top", insets: { top: 16, right: 14, bottom: 14, left: 16 } });
  });
  if (list(model.inputs).length || list(model.outputs).length) {
    const railY = 402 + stageBodyH + 28;
    const railGap = 48;
    const railW = (flowW - railGap) / 2;
    addShape(slide, {
      name: "process-input-rail",
      x: 62,
      y: railY,
      w: railW,
      h: 160,
      fill: C.panel,
      line: "none",
      text: ["成立条件・投入資産", bulletLines(model.inputs)].filter(Boolean).join("\n\n"),
      fontSize: 15,
      color: C.navy,
      bold: true,
      valign: "top",
      insets: { top: 17, right: 18, bottom: 14, left: 20 },
    });
    addHorizontalArrow(slide, {
      name: "process-evidence-connection",
      x: 62 + railW + 8,
      y: railY + 69,
      w: railGap - 16,
      color: C.deepBlue,
      h: 16,
    });
    addShape(slide, {
      name: "process-output-rail",
      x: 62 + railW + railGap,
      y: railY,
      w: railW,
      h: 160,
      fill: C.faintBlue,
      line: C.lightLine,
      text: ["実証で得る出力・判断", bulletLines(model.outputs)].filter(Boolean).join("\n\n"),
      fontSize: 15,
      color: C.navy,
      bold: true,
      valign: "top",
      insets: { top: 17, right: 18, bottom: 14, left: 20 },
    });
  }
  if (sideW) {
    const sx = 62 + flowW + 36;
    addShape(slide, { name: "process-insight-zone-header", x: sx, y: 310, w: sideW, h: 54, fill: C.navy, line: C.navy, text: "判断に必要な論点", fontSize: 18, color: C.white, bold: true, align: "center" });
    list(model.insights).slice(0, 4).forEach((insight, index) => {
      addTextShape(slide, { name: `process-insight-${index + 1}`, x: sx + 10, y: 390 + index * 128, w: sideW - 20, h: 112, text: `${index + 1}  ${insight.title}\n${bulletLines(insight.bullets)}`, fontSize: index === 0 ? 16 : 15, color: C.ink, bold: true, valign: "top" });
      if (index < 3) addShape(slide, { name: `process-insight-divider-${index + 1}`, x: sx, y: 504 + index * 128, w: sideW, h: 1, fill: C.line, line: C.line });
    });
  }
}

export function renderSystemMap(slide, model) {
  addSectionHeading(slide, { name: "system-heading", x: 54, y: 242, w: 1812, text: model.sectionTitle || "システム境界と連携構造" });
  const leftActors = list(model.leftActors).slice(0, 4);
  const layers = list(model.layers).slice(0, 5);
  const rightSystems = list(model.rightSystems).slice(0, 4);
  addShape(slide, { name: "system-left-zone-frame", x: 62, y: 304, w: 370, h: 600, fill: C.panel, line: C.lightLine });
  addTextShape(slide, { name: "system-left-zone-title", x: 80, y: 318, w: 330, h: 35, text: model.leftTitle || "利用者・業務", fontSize: 19, color: C.navy, bold: true });
  leftActors.forEach((actor, index) => addShape(slide, { name: `system-left-actor-${index + 1}`, x: 88, y: 374 + index * 126, w: 318, h: 104, fill: C.white, line: C.line, text: [actor.title, bulletLines(actor.details)].filter(Boolean).join("\n"), fontSize: 15, color: C.ink, bold: true, insets: { top: 12, right: 12, bottom: 10, left: 14 } }));

  addShape(slide, { name: "system-center-zone-frame", x: 500, y: 304, w: 890, h: 600, fill: C.faintBlue, line: C.midBlue, lineWidth: 1.4 });
  addTextShape(slide, { name: "system-center-title", x: 526, y: 318, w: 840, h: 35, text: model.centerTitle || "中核システム", fontSize: 20, color: C.navy, bold: true });
  const layerH = Math.min(92, 500 / Math.max(1, layers.length));
  layers.forEach((layer, index) => addShape(slide, { name: `system-layer-${index + 1}`, x: 560, y: 378 + index * (layerH + 12), w: 770, h: layerH, fill: index === 0 ? C.paleBlue : C.white, line: index === 0 ? C.deepBlue : C.lightLine, lineWidth: index === 0 ? 1.5 : 1, text: [layer.title, list(layer.details).join(" ／ ")].filter(Boolean).join("\n"), fontSize: index === 0 ? 18 : 16, color: C.ink, bold: true, align: "center" }));

  addShape(slide, { name: "system-right-zone-frame", x: 1458, y: 304, w: 410, h: 600, fill: C.panel, line: C.lightLine });
  addTextShape(slide, { name: "system-right-zone-title", x: 1478, y: 318, w: 370, h: 35, text: model.rightTitle || "外部連携", fontSize: 19, color: C.navy, bold: true });
  rightSystems.forEach((system, index) => addShape(slide, { name: `system-right-system-${index + 1}`, x: 1490, y: 374 + index * 126, w: 346, h: 104, fill: C.white, line: C.line, text: [system.title, bulletLines(system.details)].filter(Boolean).join("\n"), fontSize: 15, color: C.ink, bold: true, insets: { top: 12, right: 12, bottom: 10, left: 14 } }));
  [438, 690].forEach((cy, index) => {
    addHorizontalArrow(slide, { name: `system-left-connection-${index + 1}`, x: 434, y: cy, w: 56, color: C.deepBlue });
    addHorizontalArrow(slide, { name: `system-right-connection-${index + 1}`, x: 1392, y: cy, w: 56, color: C.deepBlue });
  });
}

function renderBarChart(slide, chart, x, y, w, h) {
  const values = list(chart.values).map(Number);
  const categories = list(chart.categories);
  const max = Math.max(1, ...values.map((value) => Math.abs(value)));
  addTextShape(slide, { name: "evidence-chart-title", x, y, w, h: 34, text: chart.title, fontSize: 19, color: C.navy, bold: true });
  addShape(slide, { name: "evidence-chart-axis", x: x + 42, y: y + h - 55, w: w - 62, h: 2, fill: C.line, line: C.line });
  const barGap = 22;
  const barW = (w - 120 - barGap * Math.max(0, values.length - 1)) / Math.max(1, values.length);
  values.forEach((value, index) => {
    const barH = Math.max(8, Math.abs(value) / max * (h - 145));
    const bx = x + 62 + index * (barW + barGap);
    const by = y + h - 55 - barH;
    addShape(slide, { name: `evidence-bar-${index + 1}`, x: bx, y: by, w: barW, h: barH, fill: index === values.length - 1 ? C.deepBlue : C.midBlue, line: "none", text: String(value), fontSize: 14, color: C.white, bold: true, align: "center" });
    addTextShape(slide, { name: `evidence-bar-label-${index + 1}`, x: bx - 8, y: y + h - 45, w: barW + 16, h: 40, text: categories[index] || String(index + 1), fontSize: 13, color: C.ink, bold: index === values.length - 1, align: "center" });
  });
}

function renderWaterfall(slide, chart, x, y, w, h) {
  const values = list(chart.values).map(Number);
  const categories = list(chart.categories);
  const cumulative = [values[0] || 0];
  for (let index = 1; index < values.length; index += 1) cumulative.push(cumulative.at(-1) + values[index]);
  const endValue = Number.isFinite(Number(chart.endValue)) ? Number(chart.endValue) : cumulative.at(-1);
  const plotValues = [...cumulative, endValue];
  const max = Math.max(1, ...plotValues.map((value) => Math.abs(value))) * 1.15;
  addTextShape(slide, { name: "evidence-chart-title", x, y, w, h: 34, text: chart.title, fontSize: 19, color: C.navy, bold: true });
  const baseY = y + h - 70;
  addShape(slide, { name: "evidence-waterfall-axis", x: x + 35, y: baseY, w: w - 55, h: 2, fill: C.line, line: C.line });
  const count = values.length + 1;
  const gap = 16;
  const barW = (w - 100 - gap * (count - 1)) / count;
  let previous = 0;
  for (let index = 0; index < count; index += 1) {
    const isEnd = index === count - 1;
    const value = isEnd ? endValue : values[index];
    const from = index === 0 || isEnd ? 0 : previous;
    const to = index === 0 || isEnd ? value : previous + value;
    const topValue = Math.max(from, to);
    const bottomValue = Math.min(from, to);
    const topY = baseY - (topValue / max) * (h - 140);
    const bottomY = baseY - (bottomValue / max) * (h - 140);
    const bx = x + 50 + index * (barW + gap);
    const fill = index === 0 || isEnd ? C.navy : value >= 0 ? C.blue : C.red;
    const actualBarH = Math.abs(bottomY - topY);
    const valueText = `${value >= 0 && index > 0 && !isEnd ? "+" : ""}${value}`;
    addShape(slide, { name: `evidence-waterfall-bar-${index + 1}`, x: bx, y: Math.min(topY, bottomY), w: barW, h: Math.max(8, actualBarH), fill, line: "none", text: actualBarH >= 30 ? valueText : "", fontSize: 14, color: C.white, bold: true, align: "center" });
    if (actualBarH < 30) {
      addTextShape(slide, { name: `evidence-waterfall-value-${index + 1}`, x: bx - 4, y: value >= 0 ? Math.min(topY, bottomY) - 25 : Math.max(topY, bottomY) + 2, w: barW + 8, h: 22, text: valueText, fontSize: 13, color: fill, bold: true, align: "center" });
    }
    addTextShape(slide, { name: `evidence-waterfall-label-${index + 1}`, x: bx - 8, y: baseY + 10, w: barW + 16, h: 46, text: isEnd ? (chart.endLabel || "終了") : (categories[index] || String(index + 1)), fontSize: 13, color: C.ink, bold: isEnd, align: "center" });
    if (!isEnd) previous = to;
    if (index > 0 && !isEnd) addShape(slide, { name: `evidence-waterfall-bridge-${index}`, x: bx - gap, y: bottomY - 1, w: gap, h: 2, fill: C.line, line: C.line });
  }
}

export function renderEvidenceComposite(slide, model) {
  const insights = list(model.insights).slice(0, 4);
  const chart = model.chart || {};
  const chartX = 62;
  const chartY = 262;
  const chartW = insights.length ? 1210 : 1796;
  const chartH = 640;
  if (chart.type === "waterfall") renderWaterfall(slide, chart, chartX, chartY, chartW, chartH);
  else renderBarChart(slide, chart, chartX, chartY, chartW, chartH);
  if (!insights.length) return;
  const ix = 1322;
  addShape(slide, { name: "evidence-insight-zone-header", x: ix, y: 262, w: 546, h: 54, fill: C.navy, line: C.navy, text: model.insightsTitle || "主要な示唆と背景", fontSize: 19, color: C.white, bold: true, align: "center" });
  insights.forEach((insight, index) => {
    const iy = 342 + index * 138;
    addShape(slide, { name: `evidence-insight-marker-${index + 1}`, geometry: "ellipse", x: ix + 2, y: iy, w: 38, h: 38, fill: insight.accent ? C.red : C.deepBlue, line: "none", text: String(index + 1), fontSize: 15, color: C.white, bold: true, align: "center" });
    addTextShape(slide, { name: `evidence-insight-${index + 1}`, x: ix + 54, y: iy - 2, w: 480, h: 118, text: `${insight.title}\n${bulletLines(insight.bullets)}`, fontSize: 15, color: C.ink, bold: true, valign: "top" });
    if (index < insights.length - 1) addShape(slide, { name: `evidence-insight-divider-${index + 1}`, x: ix + 52, y: iy + 122, w: 482, h: 1, fill: C.line, line: C.line });
  });
}

export const renderers = {
  "risk-convergence": renderRiskConvergence,
  roadmap: renderRoadmap,
  "process-flow": renderProcessFlow,
  "system-map": renderSystemMap,
  "evidence-composite": renderEvidenceComposite,
};
