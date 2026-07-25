import {
  addChevron,
  addDownArrow,
  addHorizontalArrow,
  addSectionHeading,
  addShape,
  addTextShape,
  bulletLines,
  C,
} from "./primitives.mjs";
import { resolveLayoutVariant } from "./layout-variants.mjs";

function component(spec, kind) {
  const value = spec.composition.components.find((item) => item.kind === kind);
  if (!value) throw new Error(`Compound component is missing: ${kind}`);
  return value.data;
}

function badge(slide, { name, x, y, value, fill }) {
  return addShape(slide, {
    geometry: "ellipse",
    name,
    x,
    y,
    w: 42,
    h: 42,
    fill,
    line: fill,
    text: value,
    fontSize: 16,
    color: C.white,
    bold: true,
    align: "center",
    insets: { top: 5, right: 5, bottom: 5, left: 5 },
  });
}

function divider(slide, name, x, y, w) {
  addShape(slide, { name, x, y, w, h: 1, fill: C.line, line: C.line });
}

function insightStack(slide, data, { x = 1280, y = 250, w = 588, h = 690 } = {}) {
  addSectionHeading(slide, { name: "compound-insight-heading", x, y, w, text: data.title });
  const itemH = Math.floor((h - 55) / data.items.length);
  data.items.forEach((item, index) => {
    const top = y + 58 + index * itemH;
    addTextShape(slide, {
      name: `compound-insight-${index + 1}-number`,
      x: x + 18,
      y: top + 4,
      w: 28,
      h: 30,
      text: String(index + 1),
      fontSize: 20,
      color: C.ink,
      bold: true,
    });
    addTextShape(slide, {
      name: `compound-insight-${index + 1}-title`,
      x: x + 54,
      y: top,
      w: w - 120,
      h: 40,
      text: item.title,
      fontSize: 22,
      color: C.ink,
      bold: true,
    });
    if (item.marker) {
      badge(slide, {
        name: `compound-insight-${index + 1}-badge`,
        x: x + w - 50,
        y: top - 3,
        value: item.marker,
        fill: item.accent === "red" ? C.red : C.deepBlue,
      });
    }
    addTextShape(slide, {
      name: `compound-insight-${index + 1}-facts`,
      x: x + 54,
      y: top + 48,
      w: w - 82,
      h: Math.min(76, Math.max(55, itemH - 105)),
      text: bulletLines(item.facts),
      fontSize: 15,
      color: C.ink,
      valign: "top",
    });
    if (item.interpretation) {
      addTextShape(slide, {
        name: `compound-insight-${index + 1}-interpretation`,
        x: x + 54,
        y: top + itemH - 56,
        w: w - 82,
        h: 42,
        text: item.interpretation,
        fontSize: 14,
        color: item.accent === "red" ? C.red : C.ink,
        bold: true,
        valign: "top",
      });
    }
    if (index < data.items.length - 1) divider(slide, `compound-insight-${index + 1}-divider`, x, top + itemH - 5, w);
  });
}

function renderWaterfall(slide, data) {
  const frame = { x: 54, y: 250, w: 1188, h: 690 };
  addSectionHeading(slide, { name: "compound-waterfall-heading", x: frame.x, y: frame.y, w: frame.w, text: data.title });
  const chart = { x: 90, baseline: 840, scale: 76, w: 1125 };
  const yValue = (value) => chart.baseline - value * chart.scale;
  const count = data.steps.length;
  const gap = chart.w / count;
  const barW = Math.min(104, gap * 0.58);
  const xs = data.steps.map((_, index) => chart.x + gap * index + (gap - barW) / 2);
  const totalsAfter = [];
  let cumulative = data.steps[0].value;
  totalsAfter.push(cumulative);
  for (const step of data.steps.slice(1, -1)) {
    cumulative += step.value;
    totalsAfter.push(cumulative);
  }
  for (const tick of data.ticks || [0, 2, 4, 6]) {
    const y = yValue(tick);
    addShape(slide, {
      name: `compound-waterfall-grid-${tick}`,
      x: chart.x,
      y,
      w: chart.w,
      h: tick === 0 ? 2 : 1,
      fill: tick === 0 ? C.line : C.lightLine,
      line: tick === 0 ? C.line : C.lightLine,
    });
    addTextShape(slide, {
      name: `compound-waterfall-y-${tick}`,
      x: 48,
      y: y - 12,
      w: 32,
      h: 24,
      text: String(tick),
      fontSize: 12,
      color: C.muted,
      align: "right",
    });
  }
  data.steps.forEach((step, index) => {
    const x = xs[index];
    if (step.type === "total") {
      const top = yValue(step.value);
      addShape(slide, {
        name: `compound-waterfall-${step.id}`,
        x,
        y: top,
        w: barW,
        h: chart.baseline - top,
        fill: index === 0 ? C.navy : C.deepBlue,
        line: index === 0 ? C.navy : C.deepBlue,
        text: step.value.toFixed(2),
        fontSize: 25,
        color: C.white,
        bold: true,
        align: "center",
        valign: "top",
        insets: { top: 13, right: 5, bottom: 5, left: 5 },
      });
    } else {
      const previous = totalsAfter[index - 1];
      const next = totalsAfter[index];
      const top = yValue(Math.max(previous, next));
      const bottom = yValue(Math.min(previous, next));
      const height = Math.max(8, bottom - top);
      const positive = step.value > 0;
      addShape(slide, {
        name: `compound-waterfall-${step.id}`,
        x,
        y: top,
        w: barW,
        h: height,
        fill: positive ? C.blue : C.red,
        line: positive ? C.blue : C.red,
        text: height >= 31 ? `${positive ? "+" : "△"}${Math.abs(step.value).toFixed(2)}` : "",
        fontSize: step.emphasis ? 19 : 15,
        color: C.white,
        bold: true,
        align: "center",
      });
      if (height < 31) {
        addTextShape(slide, {
          name: `compound-waterfall-value-${step.id}`,
          x: x - 5,
          y: bottom + 2,
          w: barW + 10,
          h: 24,
          text: `△${Math.abs(step.value).toFixed(2)}`,
          fontSize: 14,
          color: C.red,
          bold: true,
          align: "center",
        });
      }
    }
    addTextShape(slide, {
      name: `compound-waterfall-label-${step.id}`,
      x: x - 26,
      y: 858,
      w: barW + 52,
      h: 58,
      text: step.label,
      fontSize: index === 0 || index === count - 1 ? 14 : 13,
      color: index === 0 || index === count - 1 ? C.navy : C.ink,
      bold: true,
      align: "center",
    });
  });
  for (let index = 0; index < count - 1; index += 1) {
    const y = yValue(totalsAfter[Math.min(index, totalsAfter.length - 1)]);
    addShape(slide, {
      name: `compound-waterfall-connector-${index + 1}`,
      x: xs[index] + barW,
      y: y - 1,
      w: xs[index + 1] - xs[index] - barW,
      h: 2,
      fill: C.line,
      line: C.line,
    });
  }
  for (const marker of data.markers || []) {
    badge(slide, {
      name: `compound-waterfall-marker-${marker.value}`,
      x: xs[marker.stepIndex] + barW - 16,
      y: marker.y,
      value: marker.value,
      fill: marker.accent === "red" ? C.red : C.deepBlue,
    });
  }
}

export function renderEvidenceBridgeWithDrivers(slide, spec) {
  renderWaterfall(slide, component(spec, "waterfall"));
  insightStack(slide, component(spec, "driver-explanation"));
}

function renderRoadmapStacked(slide, spec) {
  const roadmap = component(spec, "milestone-roadmap");
  const lanes = component(spec, "execution-lanes");
  addSectionHeading(slide, { name: "compound-roadmap-heading", x: 64, y: 246, w: 1792, text: roadmap.title });
  const xs = [72, 646, 1260];
  const ws = [560, 600, 588];
  roadmap.milestones.forEach((item, index) => {
    addChevron(slide, {
      name: `compound-milestone-${index + 1}`,
      x: xs[index],
      y: 308,
      w: ws[index],
      h: 92,
      fill: [C.deepBlue, C.blue, C.navy][index],
      line: [C.deepBlue, C.blue, C.navy][index],
      text: item.label,
      fontSize: 23,
      color: C.white,
      bold: true,
      align: "center",
      insets: { top: 15, right: 46, bottom: 15, left: 46 },
    });
    const detailX = [82, 620, 1240][index];
    const detailW = [454, 540, 560][index];
    addTextShape(slide, {
      name: `compound-milestone-${index + 1}-title`,
      x: detailX,
      y: 424,
      w: detailW,
      h: 32,
      text: item.title,
      fontSize: 21,
      color: C.navy,
      bold: true,
    });
    addTextShape(slide, {
      name: `compound-milestone-${index + 1}-detail`,
      x: detailX,
      y: 466,
      w: detailW,
      h: 86,
      text: item.detail,
      fontSize: 17,
      fontFit: { minSize: 15, maxSize: 19 },
      color: C.ink,
      valign: "top",
    });
    if (index < 2) addShape(slide, { name: `compound-milestone-divider-${index + 1}`, x: [570, 1190][index], y: 424, w: 1, h: 152, fill: C.lightLine, line: C.lightLine });
  });
  addSectionHeading(slide, { name: "compound-lanes-heading", x: 64, y: 596, w: 1792, text: lanes.title });
  lanes.rows.forEach((row, rowIndex) => {
    const y = [654, 742, 840][rowIndex];
    const h = [74, 84, 80][rowIndex];
    addShape(slide, {
      name: `compound-lane-${rowIndex + 1}-label`,
      x: 72,
      y,
      w: 238,
      h,
      fill: [C.deepBlue, C.blue, C.navy][rowIndex],
      line: [C.deepBlue, C.blue, C.navy][rowIndex],
      text: row.label,
      fontSize: 19,
      color: C.white,
      bold: true,
      align: "center",
    });
    if (row.steps) {
      const stepXs = [338, 800, 1262];
      const stepWs = [450, 450, 538];
      row.steps.forEach((step, index) => addChevron(slide, {
        name: `compound-lane-${rowIndex + 1}-step-${index + 1}`,
        x: stepXs[index],
        y: y + 10,
        w: stepWs[index],
        h: 64,
        fill: [C.faintBlue, C.paleBlue, C.deepBlue][index],
        line: index === 2 ? C.deepBlue : C.midBlue,
        text: step,
        fontSize: 17,
        color: index === 2 ? C.white : C.navy,
        bold: true,
        align: "center",
        insets: { top: 10, right: 42, bottom: 10, left: 20 },
      }));
    } else {
      addShape(slide, {
        name: `compound-lane-${rowIndex + 1}-content`,
        x: 310,
        y,
        w: 1538,
        h,
        fill: rowIndex === 0 ? C.paleBlue : C.panel,
        line: "none",
        text: row.content,
        fontSize: rowIndex === 0 ? 17 : 16,
        fontFit: { minSize: 14, maxSize: rowIndex === 0 ? 19 : 18 },
        color: C.ink,
        bold: true,
        align: "center",
      });
    }
  });
}

function splitPhaseContent(value, count) {
  const parts = String(value || "")
    .split(/\s+(?:\||｜)\s+|\s{2,}/u)
    .map((item) => item.trim())
    .filter(Boolean);
  return parts.length === count ? parts : null;
}

function renderRoadmapMatrix(slide, spec) {
  const roadmap = component(spec, "milestone-roadmap");
  const lanes = component(spec, "execution-lanes");
  const labelX = 54;
  const labelW = 228;
  const gridX = 302;
  const gridW = 1566;
  const phaseGap = 12;
  const phaseW = (gridW - phaseGap * (roadmap.milestones.length - 1)) / roadmap.milestones.length;

  addSectionHeading(slide, { name: "compound-roadmap-heading", x: 54, y: 246, w: 1814, text: roadmap.title });
  addShape(slide, {
    name: "compound-roadmap-matrix-axis-label",
    x: labelX,
    y: 304,
    w: labelW,
    h: 72,
    fill: C.navy,
    line: "none",
    text: "時間軸",
    fontSize: 20,
    color: C.white,
    bold: true,
    align: "center",
  });
  roadmap.milestones.forEach((item, index) => {
    const x = gridX + index * (phaseW + phaseGap);
    addChevron(slide, {
      name: `compound-milestone-${index + 1}`,
      x,
      y: 304,
      w: phaseW,
      h: 72,
      fill: [C.deepBlue, C.blue, C.navy][index % 3],
      line: "none",
      text: item.label,
      fontSize: 20,
      fontFit: { minSize: 17, maxSize: 22 },
      color: C.white,
      bold: true,
      align: "center",
      insets: { top: 10, right: 38, bottom: 10, left: 24 },
    });
    addShape(slide, {
      name: `compound-milestone-${index + 1}-matrix-detail`,
      x,
      y: 392,
      w: phaseW,
      h: 132,
      fill: index === roadmap.milestones.length - 1 ? C.paleBlue : C.faintBlue,
      line: "none",
      text: `${item.title}\n${item.detail}`,
      fontSize: 17,
      fontFit: { minSize: 14, maxSize: 18 },
      color: C.ink,
      bold: false,
      valign: "top",
      insets: { top: 16, right: 18, bottom: 12, left: 18 },
    });
  });

  addSectionHeading(slide, { name: "compound-lanes-heading", x: 54, y: 550, w: 1814, text: lanes.title });
  const rowYs = [610, 708, 812];
  const rowHs = [78, 84, 88];
  lanes.rows.forEach((row, rowIndex) => {
    const y = rowYs[rowIndex] ?? 640 + rowIndex * 92;
    const h = rowHs[rowIndex] ?? 80;
    addShape(slide, {
      name: `compound-lane-${rowIndex + 1}-label`,
      x: labelX,
      y,
      w: labelW,
      h,
      fill: [C.deepBlue, C.blue, C.navy][rowIndex % 3],
      line: "none",
      text: row.label,
      fontSize: 18,
      color: C.white,
      bold: true,
      align: "center",
    });
    const phaseValues = row.steps || splitPhaseContent(row.content, roadmap.milestones.length);
    if (phaseValues) {
      phaseValues.forEach((value, index) => {
        addShape(slide, {
          name: `compound-lane-${rowIndex + 1}-phase-${index + 1}`,
          x: gridX + index * (phaseW + phaseGap),
          y,
          w: phaseW,
          h,
          fill: rowIndex === 1 && index === phaseValues.length - 1 ? C.deepBlue : index % 2 === 0 ? C.faintBlue : C.paleBlue,
          line: "none",
          text: value,
          fontSize: 16,
          fontFit: { minSize: 14, maxSize: 18 },
          color: rowIndex === 1 && index === phaseValues.length - 1 ? C.white : C.ink,
          bold: true,
          align: "center",
        });
      });
    } else {
      addShape(slide, {
        name: `compound-lane-${rowIndex + 1}-content`,
        x: gridX,
        y,
        w: gridW,
        h,
        fill: rowIndex === 0 ? C.paleBlue : C.panel,
        line: "none",
        text: row.content,
        fontSize: 16,
        fontFit: { minSize: 14, maxSize: 18 },
        color: C.ink,
        bold: true,
        align: "center",
      });
    }
  });
}

function renderRoadmapVerticalSpine(slide, spec) {
  const roadmap = component(spec, "milestone-roadmap");
  const lanes = component(spec, "execution-lanes");
  const milestoneYs = [304, 500, 696];

  addSectionHeading(slide, { name: "compound-roadmap-heading", x: 54, y: 246, w: 1138, text: roadmap.title });
  addSectionHeading(slide, { name: "compound-lanes-heading", x: 1230, y: 246, w: 638, text: lanes.title });
  addShape(slide, { name: "compound-roadmap-spine", x: 200, y: 336, w: 4, h: 448, fill: C.line, line: C.line });
  roadmap.milestones.forEach((item, index) => {
    const y = milestoneYs[index] ?? 304 + index * 196;
    addChevron(slide, {
      name: `compound-milestone-${index + 1}`,
      x: 54,
      y,
      w: 300,
      h: 82,
      fill: [C.deepBlue, C.blue, C.navy][index % 3],
      line: "none",
      text: item.label,
      fontSize: 18,
      fontFit: { minSize: 16, maxSize: 20 },
      color: C.white,
      bold: true,
      align: "center",
      insets: { top: 10, right: 34, bottom: 10, left: 20 },
    });
    addHorizontalArrow(slide, {
      name: `compound-milestone-${index + 1}-to-detail`,
      x: 366,
      y: y + 31,
      w: 42,
      h: 18,
      color: C.blue,
    });
    addShape(slide, {
      name: `compound-milestone-${index + 1}-vertical-detail`,
      x: 424,
      y: y - 2,
      w: 768,
      h: 152,
      fill: index === roadmap.milestones.length - 1 ? C.paleBlue : C.faintBlue,
      line: "none",
      text: `${item.title}\n${item.detail}`,
      fontSize: 17,
      fontFit: { minSize: 14, maxSize: 19 },
      color: C.ink,
      valign: "top",
      insets: { top: 15, right: 18, bottom: 12, left: 18 },
    });
  });
  lanes.rows.forEach((row, rowIndex) => {
    const y = [304, 514, 724][rowIndex] ?? 304 + rowIndex * 210;
    const h = [176, 176, 174][rowIndex] ?? 174;
    addShape(slide, {
      name: `compound-lane-${rowIndex + 1}-label`,
      x: 1230,
      y,
      w: 638,
      h: 46,
      fill: [C.deepBlue, C.blue, C.navy][rowIndex % 3],
      line: "none",
      text: row.label,
      fontSize: 18,
      color: C.white,
      bold: true,
      align: "center",
    });
    addShape(slide, {
      name: `compound-lane-${rowIndex + 1}-vertical-content`,
      x: 1230,
      y: y + 50,
      w: 638,
      h: h - 50,
      fill: rowIndex === 1 ? C.paleBlue : C.faintBlue,
      line: "none",
      text: row.steps ? bulletLines(row.steps) : row.content,
      fontSize: 16,
      fontFit: { minSize: 14, maxSize: 18 },
      color: C.ink,
      bold: rowIndex !== 1,
      valign: "top",
      insets: { top: 14, right: 18, bottom: 10, left: 18 },
    });
  });
}

export function renderRoadmapWithExecutionLanes(slide, spec) {
  const variant = resolveLayoutVariant(spec, "roadmap-with-execution-lanes");
  if (variant === "matrix") return renderRoadmapMatrix(slide, spec);
  if (variant === "vertical-spine") return renderRoadmapVerticalSpine(slide, spec);
  return renderRoadmapStacked(slide, spec);
}

function addBarTrend(slide, data) {
  addSectionHeading(slide, { name: "compound-dashboard-heading", x: 54, y: 252, w: 1188, text: data.sectionTitle });
  addTextShape(slide, { name: "compound-bar-title", x: 64, y: 306, w: 880, h: 38, text: data.title, fontSize: 26, color: C.ink, bold: true });
  addTextShape(slide, { name: "compound-bar-unit", x: 1010, y: 317, w: 210, h: 24, text: data.unit, fontSize: 12, color: C.muted, align: "right" });
  const plot = { x: 92, baseline: 548, w: 1100, h: 190, max: data.max };
  for (const tick of data.ticks) {
    const y = plot.baseline - (tick / plot.max) * plot.h;
    addShape(slide, { name: `compound-bar-grid-${tick}`, x: plot.x, y, w: plot.w, h: 1, fill: C.lightLine, line: C.lightLine });
    addTextShape(slide, { name: `compound-bar-y-${tick}`, x: 56, y: y - 10, w: 28, h: 20, text: String(tick), fontSize: 11, color: C.muted, align: "right" });
  }
  const gap = plot.w / data.values.length;
  const bw = 104;
  data.values.forEach((value, index) => {
    const x = plot.x + gap * index + (gap - bw) / 2;
    const h = (value / plot.max) * plot.h;
    addShape(slide, { name: `compound-bar-${index + 1}`, x, y: plot.baseline - h, w: bw, h, fill: index === data.values.length - 1 ? C.deepBlue : index === data.values.length - 2 ? C.blue : C.midBlue, line: "none" });
    addTextShape(slide, { name: `compound-bar-value-${index + 1}`, x: x - 8, y: plot.baseline - h - 28, w: bw + 16, h: 24, text: value.toFixed(2), fontSize: 14, color: C.ink, bold: true, align: "center" });
    addTextShape(slide, { name: `compound-bar-label-${index + 1}`, x: x - 8, y: plot.baseline + 8, w: bw + 16, h: 24, text: data.labels[index], fontSize: 13, color: C.ink, bold: index === data.values.length - 1, align: "center" });
  });
  badge(slide, { name: "compound-dashboard-marker-1", x: 1142, y: 338, value: "1", fill: C.deepBlue });
}

function addLineTrend(slide, data) {
  addTextShape(slide, { name: "compound-line-title", x: 54, y: 602, w: 520, h: 30, text: data.title, fontSize: 18, color: C.ink, bold: true });
  const plot = { x: 82, baseline: 807, w: 500, h: 137, max: data.max };
  for (const tick of data.ticks) {
    const y = plot.baseline - (tick / plot.max) * plot.h;
    addShape(slide, { name: `compound-line-grid-${tick}`, x: plot.x, y, w: plot.w, h: 1, fill: C.lightLine, line: C.lightLine });
  }
  const xs = data.labels.map((_, index) => plot.x + index * (plot.w / (data.labels.length - 1)));
  const yValue = (value) => plot.baseline - (value / plot.max) * plot.h;
  data.series.forEach((series, sIndex) => {
    const color = sIndex === 0 ? C.deepBlue : C.midBlue;
    for (let index = 0; index < series.values.length - 1; index += 1) {
      const x1 = xs[index];
      const y1 = yValue(series.values[index]);
      const x2 = xs[index + 1];
      const y2 = yValue(series.values[index + 1]);
      const left = Math.min(x1, x2);
      const top = Math.min(y1, y2);
      const line = slide.shapes.add({
        geometry: "line",
        name: `compound-line-${sIndex}-${index}`,
        position: {
          left,
          top,
          width: Math.abs(x2 - x1),
          height: Math.abs(y2 - y1),
          verticalFlip: y2 < y1,
        },
        fill: "none",
        line: { style: "solid", fill: color, width: 3 },
      });
    }
    series.values.forEach((value, index) => addShape(slide, { geometry: "ellipse", name: `compound-line-point-${sIndex}-${index}`, x: xs[index] - 6, y: yValue(value) - 6, w: 12, h: 12, fill: color, line: C.white, lineWidth: 2 }));
  });
  data.labels.forEach((label, index) => addTextShape(slide, { name: `compound-line-label-${index}`, x: xs[index] - 30, y: 812, w: 60, h: 22, text: label, fontSize: 11, color: C.muted, align: "center" }));
  addShape(slide, { name: "compound-line-summary", x: 82, y: 844, w: 500, h: 32, fill: C.faintBlue, line: "none", text: data.summary, fontSize: 12, color: C.ink, bold: true, align: "center" });
  badge(slide, { name: "compound-dashboard-marker-2", x: 344, y: 646, value: "2", fill: C.red });
}

function addDivergingBars(slide, data) {
  addShape(slide, { name: "compound-diverging-divider", x: 632, y: 602, w: 1, h: 307, fill: C.line, line: C.line });
  addTextShape(slide, { name: "compound-diverging-title", x: 650, y: 602, w: 540, h: 30, text: data.title, fontSize: 18, color: C.ink, bold: true });
  const baseline = 760;
  const xs = [700, 805, 910, 1015, 1120];
  addShape(slide, { name: "compound-diverging-baseline", x: 672, y: baseline, w: 540, h: 2, fill: C.line, line: C.line });
  data.positive.forEach((value, index) => {
    addShape(slide, { name: `compound-diverging-positive-${index}`, x: xs[index], y: baseline - value * data.scale, w: 34, h: value * data.scale, fill: index === 4 ? C.deepBlue : C.blue, line: "none" });
    addShape(slide, { name: `compound-diverging-negative-${index}`, x: xs[index] + 40, y: baseline, w: 34, h: Math.abs(data.negative[index]) * data.scale, fill: C.midBlue, line: "none" });
    addTextShape(slide, { name: `compound-diverging-label-${index}`, x: xs[index] - 2, y: 867, w: 80, h: 22, text: data.labels[index], fontSize: 11, color: C.muted, bold: index === 4, align: "center" });
  });
  addTextShape(slide, { name: "compound-diverging-highlight", x: 1085, y: 630, w: 105, h: 28, text: data.positive[4].toFixed(2), fontSize: 17, color: C.navy, bold: true, align: "center" });
  addTextShape(slide, { name: "compound-diverging-note", x: 660, y: 895, w: 570, h: 24, text: data.note, fontSize: 12, color: C.ink, bold: true, align: "center" });
  badge(slide, { name: "compound-dashboard-marker-3", x: 1165, y: 654, value: "3", fill: C.deepBlue });
}

function renderDashboardInsightRail(slide, spec) {
  addBarTrend(slide, component(spec, "bar-trend"));
  addLineTrend(slide, component(spec, "line-trend"));
  addDivergingBars(slide, component(spec, "diverging-bars"));
  insightStack(slide, component(spec, "insight-stack"));
}

function compactPanelHeading(slide, { name, x, y, w, title, unit = "" }) {
  addTextShape(slide, { name: `${name}-title`, x, y, w: w - 100, h: 34, text: title, fontSize: 26, fontFit: { minSize: 22, maxSize: 26 }, color: C.ink, bold: true });
  if (unit) addTextShape(slide, { name: `${name}-unit`, x: x + w - 96, y: y + 3, w: 96, h: 22, text: unit, fontSize: 11, color: C.muted, align: "right" });
  divider(slide, `${name}-heading-divider`, x, y + 34, w);
}

function compactBarChart(slide, data, frame, prefix) {
  compactPanelHeading(slide, { name: prefix, x: frame.x, y: frame.y, w: frame.w, title: data.title, unit: data.unit });
  const plot = { x: frame.x + 34, y: frame.y + 52, w: frame.w - 50, h: frame.h - 94 };
  const baseline = plot.y + plot.h;
  addShape(slide, { name: `${prefix}-baseline`, x: plot.x, y: baseline, w: plot.w, h: 2, fill: C.line, line: C.line });
  const gap = plot.w / data.values.length;
  const barW = Math.min(82, gap * 0.55);
  data.values.forEach((value, index) => {
    const h = Math.max(6, (value / data.max) * plot.h);
    const x = plot.x + gap * index + (gap - barW) / 2;
    addShape(slide, { name: `${prefix}-bar-${index + 1}`, x, y: baseline - h, w: barW, h, fill: index === data.values.length - 1 ? C.deepBlue : index === data.values.length - 2 ? C.blue : C.midBlue, line: "none" });
    addTextShape(slide, { name: `${prefix}-value-${index + 1}`, x: x - 8, y: baseline - h - 22, w: barW + 16, h: 20, text: Number(value).toFixed(2), fontSize: 12, color: C.ink, bold: true, align: "center" });
    addTextShape(slide, { name: `${prefix}-label-${index + 1}`, x: x - 8, y: baseline + 7, w: barW + 16, h: 20, text: data.labels[index], fontSize: 11, color: C.muted, bold: index === data.values.length - 1, align: "center" });
  });
}

function compactLineChart(slide, data, frame, prefix) {
  compactPanelHeading(slide, { name: prefix, x: frame.x, y: frame.y, w: frame.w, title: data.title });
  const plot = { x: frame.x + 34, y: frame.y + 56, w: frame.w - 54, h: frame.h - 108 };
  const baseline = plot.y + plot.h;
  const xs = data.labels.map((_, index) => plot.x + index * (plot.w / Math.max(1, data.labels.length - 1)));
  const yValue = (value) => baseline - (value / data.max) * plot.h;
  addShape(slide, { name: `${prefix}-baseline`, x: plot.x, y: baseline, w: plot.w, h: 2, fill: C.line, line: C.line });
  data.series.forEach((series, seriesIndex) => {
    const color = seriesIndex === 0 ? C.deepBlue : C.midBlue;
    for (let index = 0; index < series.values.length - 1; index += 1) {
      const x1 = xs[index];
      const y1 = yValue(series.values[index]);
      const x2 = xs[index + 1];
      const y2 = yValue(series.values[index + 1]);
      slide.shapes.add({
        geometry: "line",
        name: `${prefix}-series-${seriesIndex + 1}-${index + 1}`,
        position: { left: Math.min(x1, x2), top: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), verticalFlip: y2 < y1 },
        fill: "none",
        line: { style: "solid", fill: color, width: 3 },
      });
    }
    series.values.forEach((value, index) => addShape(slide, { geometry: "ellipse", name: `${prefix}-point-${seriesIndex + 1}-${index + 1}`, x: xs[index] - 5, y: yValue(value) - 5, w: 10, h: 10, fill: color, line: C.white, lineWidth: 2 }));
  });
  data.labels.forEach((label, index) => addTextShape(slide, { name: `${prefix}-label-${index + 1}`, x: xs[index] - 28, y: baseline + 6, w: 56, h: 18, text: label, fontSize: 10, color: C.muted, align: "center" }));
  addShape(slide, { name: `${prefix}-summary`, x: plot.x, y: frame.y + frame.h - 30, w: plot.w, h: 26, fill: C.faintBlue, line: "none", text: data.summary, fontSize: 11, color: C.ink, bold: true, align: "center" });
}

function compactDivergingChart(slide, data, frame, prefix) {
  compactPanelHeading(slide, { name: prefix, x: frame.x, y: frame.y, w: frame.w, title: data.title });
  const plotX = frame.x + 34;
  const plotW = frame.w - 54;
  const baseline = frame.y + Math.round(frame.h * 0.58);
  const maxAbs = Math.max(...data.positive.map(Math.abs), ...data.negative.map(Math.abs), 1);
  const scale = Math.min((baseline - frame.y - 62) / maxAbs, (frame.y + frame.h - baseline - 46) / maxAbs);
  const gap = plotW / data.labels.length;
  const barW = Math.min(34, gap * 0.28);
  addShape(slide, { name: `${prefix}-baseline`, x: plotX, y: baseline, w: plotW, h: 2, fill: C.line, line: C.line });
  data.positive.forEach((value, index) => {
    const x = plotX + gap * index + gap / 2 - barW - 2;
    addShape(slide, { name: `${prefix}-positive-${index + 1}`, x, y: baseline - value * scale, w: barW, h: value * scale, fill: index === data.labels.length - 1 ? C.deepBlue : C.blue, line: "none" });
    addShape(slide, { name: `${prefix}-negative-${index + 1}`, x: x + barW + 4, y: baseline, w: barW, h: Math.abs(data.negative[index]) * scale, fill: C.midBlue, line: "none" });
    addTextShape(slide, { name: `${prefix}-label-${index + 1}`, x: x - 8, y: frame.y + frame.h - 31, w: barW * 2 + 20, h: 18, text: data.labels[index], fontSize: 10, color: C.muted, bold: index === data.labels.length - 1, align: "center" });
  });
  addTextShape(slide, { name: `${prefix}-note`, x: plotX, y: frame.y + frame.h - 15, w: plotW, h: 18, text: data.note, fontSize: 10, color: C.ink, bold: true, align: "center" });
}

function compactInsights(slide, data, frame, prefix) {
  compactPanelHeading(slide, { name: prefix, x: frame.x, y: frame.y, w: frame.w, title: data.title });
  const itemH = Math.floor((frame.h - 46) / data.items.length);
  data.items.forEach((item, index) => {
    const y = frame.y + 44 + index * itemH;
    badge(slide, { name: `${prefix}-badge-${index + 1}`, x: frame.x + 4, y: y + 2, value: item.marker || String(index + 1), fill: item.accent === "red" ? C.red : C.deepBlue });
    addTextShape(slide, { name: `${prefix}-insight-${index + 1}`, x: frame.x + 58, y, w: frame.w - 62, h: itemH - 8, text: `${item.title}\n${bulletLines(item.facts)}\n${item.interpretation || ""}`, fontSize: 14, fontFit: { minSize: 12, maxSize: 16 }, color: C.ink, bold: false, valign: "top" });
    if (index < data.items.length - 1) divider(slide, `${prefix}-divider-${index + 1}`, frame.x, y + itemH - 3, frame.w);
  });
}

function renderDashboardChartGrid(slide, spec) {
  const bar = component(spec, "bar-trend");
  const line = component(spec, "line-trend");
  const diverging = component(spec, "diverging-bars");
  const insights = component(spec, "insight-stack");
  addSectionHeading(slide, { name: "compound-dashboard-heading", x: 54, y: 246, w: 1814, text: bar.sectionTitle });
  compactBarChart(slide, bar, { x: 54, y: 306, w: 875, h: 280 }, "compound-dashboard-grid-bar");
  compactLineChart(slide, line, { x: 963, y: 306, w: 905, h: 280 }, "compound-dashboard-grid-line");
  compactDivergingChart(slide, diverging, { x: 54, y: 620, w: 875, h: 296 }, "compound-dashboard-grid-diverging");
  compactInsights(slide, insights, { x: 963, y: 620, w: 905, h: 296 }, "compound-dashboard-grid-insights");
}

function renderDashboardHeroPlusSupport(slide, spec) {
  const bar = component(spec, "bar-trend");
  const line = component(spec, "line-trend");
  const diverging = component(spec, "diverging-bars");
  const insights = component(spec, "insight-stack");
  addSectionHeading(slide, { name: "compound-dashboard-heading", x: 54, y: 246, w: 1814, text: bar.sectionTitle });
  compactBarChart(slide, bar, { x: 54, y: 306, w: 1128, h: 344 }, "compound-dashboard-hero-bar");
  compactInsights(slide, insights, { x: 1220, y: 306, w: 648, h: 344 }, "compound-dashboard-hero-insights");
  compactLineChart(slide, line, { x: 54, y: 690, w: 550, h: 226 }, "compound-dashboard-support-line");
  compactDivergingChart(slide, diverging, { x: 638, y: 690, w: 544, h: 226 }, "compound-dashboard-support-diverging");
  addShape(slide, { name: "compound-dashboard-support-conclusion", x: 1220, y: 690, w: 648, h: 226, fill: C.faintBlue, line: "none", text: insights.items.map((item) => `${item.marker || "・"}  ${item.title}\n${item.interpretation || ""}`).join("\n\n"), fontSize: 16, fontFit: { minSize: 14, maxSize: 18 }, color: C.ink, bold: true, valign: "top", insets: { top: 18, right: 22, bottom: 14, left: 22 } });
}

export function renderSmallMultipleDashboardWithInsights(slide, spec) {
  const variant = resolveLayoutVariant(spec, "small-multiple-dashboard-with-insights");
  if (variant === "chart-grid") return renderDashboardChartGrid(slide, spec);
  if (variant === "hero-plus-support") return renderDashboardHeroPlusSupport(slide, spec);
  return renderDashboardInsightRail(slide, spec);
}

function renderArchitectureLayered(slide, spec) {
  const values = component(spec, "value-band");
  const core = component(spec, "system-core");
  const foundations = component(spec, "foundation-band");
  const loop = component(spec, "learning-loop");
  addSectionHeading(slide, { name: "compound-architecture-heading", x: 64, y: 246, w: 1792, text: core.sectionTitle });
  addShape(slide, { name: "compound-value-label", x: 72, y: 300, w: 220, h: 88, fill: C.navy, line: C.navy, text: values.label, fontSize: 20, color: C.white, bold: true, align: "center" });
  const valueXs = [310, 780, 1280];
  const valueWs = [470, 500, 568];
  values.items.forEach((item, index) => addShape(slide, {
    name: `compound-value-${index + 1}`, x: valueXs[index], y: 300, w: valueWs[index], h: 88,
    fill: index === 0 ? C.paleBlue : C.faintBlue, line: "none",
    text: [[{ run: item.title, textStyle: { bold: true, fontSize: "20px", color: C.navy } }], [{ run: item.body, textStyle: { fontSize: "16px", color: C.ink } }]],
    align: "center",
  }));
  addShape(slide, { name: "compound-engine-label", x: 72, y: 412, w: 220, h: 238, fill: C.deepBlue, line: C.deepBlue, text: core.label, fontSize: 20, color: C.white, bold: true, align: "center" });
  addTextShape(slide, { name: "compound-input-heading", x: 318, y: 412, w: 285, h: 28, text: core.inputTitle, fontSize: 20, color: C.navy, bold: true, align: "center" });
  const inputShapes = core.inputs.map((item, index) => addShape(slide, {
    name: `compound-input-${index + 1}`, x: 318, y: 448 + index * 66, w: 285, h: 58,
    fill: index === 1 ? C.paleBlue : C.faintBlue, line: "none", text: `${item.title}  ${item.detail}`, fontSize: 15, color: C.ink,
  }));
  const center = addShape(slide, {
    name: "compound-core", x: 675, y: 442, w: 430, h: 190, fill: C.navy, line: C.navy,
    text: [[{ run: core.coreTitle, textStyle: { bold: true, fontSize: "32px", color: C.white } }], [{ run: core.coreSubtitle, textStyle: { bold: true, fontSize: "16px", color: C.midBlue } }], [{ run: core.coreBody, textStyle: { fontSize: "18px", color: C.white } }]],
    fontSize: 18,
    color: C.white,
    bold: true,
    align: "center",
  });
  inputShapes.forEach((shape) => slide.shapes.connect(shape, center, { kind: "elbow", fromSide: "right", toSide: "left", line: { style: "solid", fill: C.line, width: 2 }, tail: { type: "triangle", width: "sm", length: "sm" } }));
  const output = addShape(slide, { name: "compound-output", x: 1175, y: 442, w: 673, h: 190, fill: C.faintBlue, line: "none", text: `${core.outputTitle}\n${bulletLines(core.outputs)}\n${core.outputFooter}`, fontSize: 16, color: C.ink, bold: false, valign: "top", insets: { top: 14, right: 18, bottom: 12, left: 22 } });
  slide.shapes.connect(center, output, { kind: "straight", fromSide: "right", toSide: "left", line: { style: "solid", fill: C.blue, width: 3 }, tail: { type: "triangle", width: "med", length: "med" } });
  addShape(slide, { name: "compound-foundation-label", x: 72, y: 668, w: 220, h: 78, fill: C.blue, line: C.blue, text: foundations.label, fontSize: 20, color: C.white, bold: true, align: "center" });
  const fx = [310, 680, 1070, 1440];
  const fw = [370, 390, 370, 408];
  foundations.items.forEach((item, index) => addShape(slide, { name: `compound-foundation-${index + 1}`, x: fx[index], y: 668, w: fw[index], h: 70, fill: index % 2 === 0 ? C.paleBlue : C.faintBlue, line: "none", text: `${item.title}\n${item.body}`, fontSize: 17, color: C.ink, bold: false, align: "center" }));
  addShape(slide, { name: "compound-loop-label", x: 72, y: 772, w: 220, h: 164, fill: C.navy, line: C.navy, text: loop.label, fontSize: 20, color: C.white, bold: true, align: "center" });
  const lx = [310, 798, 1286];
  const lw = [470, 470, 562];
  loop.stages.forEach((item, index) => {
    addChevron(slide, { name: `compound-loop-stage-${index + 1}`, x: lx[index], y: 772, w: lw[index], h: 70, fill: [C.deepBlue, C.blue, C.navy][index], line: [C.deepBlue, C.blue, C.navy][index], text: item.title, fontSize: 19, color: C.white, bold: true, align: "center" });
    addShape(slide, { name: `compound-loop-detail-${index + 1}`, x: lx[index], y: 852, w: lw[index], h: 70, fill: index === 2 ? C.paleBlue : C.faintBlue, line: "none", text: `${item.date}\n${item.detail}`, fontSize: 16, color: C.ink, align: "center" });
  });
}

function renderArchitectureHubAndSpoke(slide, spec) {
  const values = component(spec, "value-band");
  const core = component(spec, "system-core");
  const foundations = component(spec, "foundation-band");
  const loop = component(spec, "learning-loop");
  addSectionHeading(slide, { name: "compound-architecture-heading", x: 54, y: 246, w: 1814, text: core.sectionTitle });

  const valueGap = 12;
  const valueW = (1814 - valueGap * (values.items.length - 1)) / values.items.length;
  values.items.forEach((item, index) => addShape(slide, {
    name: `compound-value-${index + 1}`,
    x: 54 + index * (valueW + valueGap),
    y: 300,
    w: valueW,
    h: 86,
    fill: index === 0 ? C.paleBlue : C.faintBlue,
    line: "none",
    text: `${item.title}\n${item.body}`,
    fontSize: 17,
    fontFit: { minSize: 15, maxSize: 19 },
    color: C.ink,
    bold: false,
    align: "center",
  }));

  addTextShape(slide, { name: "compound-input-heading", x: 54, y: 416, w: 420, h: 30, text: core.inputTitle, fontSize: 20, color: C.navy, bold: true, align: "center" });
  const inputs = core.inputs.map((item, index) => addShape(slide, {
    name: `compound-input-${index + 1}`,
    x: 54,
    y: 458 + index * 78,
    w: 420,
    h: 66,
    fill: index === 1 ? C.paleBlue : C.faintBlue,
    line: "none",
    text: `${item.title}\n${item.detail}`,
    fontSize: 15,
    fontFit: { minSize: 13, maxSize: 17 },
    color: C.ink,
    align: "center",
  }));
  const center = addShape(slide, {
    name: "compound-core",
    x: 650,
    y: 458,
    w: 560,
    h: 222,
    fill: C.navy,
    line: C.navy,
    text: `${core.coreTitle}\n${core.coreSubtitle}\n${core.coreBody}`,
    fontSize: 20,
    fontFit: { minSize: 17, maxSize: 23 },
    color: C.white,
    bold: true,
    align: "center",
  });
  inputs.forEach((shape) => slide.shapes.connect(shape, center, { kind: "elbow", fromSide: "right", toSide: "left", line: { style: "solid", fill: C.line, width: 2 }, tail: { type: "triangle", width: "sm", length: "sm" } }));
  const output = addShape(slide, {
    name: "compound-output",
    x: 1380,
    y: 458,
    w: 488,
    h: 222,
    fill: C.faintBlue,
    line: "none",
    text: `${core.outputTitle}\n${bulletLines(core.outputs)}\n${core.outputFooter}`,
    fontSize: 15,
    fontFit: { minSize: 13, maxSize: 17 },
    color: C.ink,
    valign: "top",
    insets: { top: 18, right: 20, bottom: 14, left: 22 },
  });
  slide.shapes.connect(center, output, { kind: "straight", fromSide: "right", toSide: "left", line: { style: "solid", fill: C.blue, width: 3 }, tail: { type: "triangle", width: "med", length: "med" } });

  const foundationGap = 12;
  const foundationW = (1814 - foundationGap * (foundations.items.length - 1)) / foundations.items.length;
  foundations.items.forEach((item, index) => addShape(slide, {
    name: `compound-foundation-${index + 1}`,
    x: 54 + index * (foundationW + foundationGap),
    y: 714,
    w: foundationW,
    h: 82,
    fill: index % 2 === 0 ? C.paleBlue : C.faintBlue,
    line: "none",
    text: `${item.title}\n${item.body}`,
    fontSize: 14,
    fontFit: { minSize: 13, maxSize: 16 },
    color: C.ink,
    align: "center",
  }));
  const loopLabelW = 240;
  addShape(slide, { name: "compound-loop-label", x: 54, y: 826, w: loopLabelW, h: 90, fill: C.navy, line: "none", text: loop.label, fontSize: 18, color: C.white, bold: true, align: "center" });
  const loopGap = 12;
  const loopW = (1814 - loopLabelW - 24 - loopGap * (loop.stages.length - 1)) / loop.stages.length;
  loop.stages.forEach((item, index) => addChevron(slide, {
    name: `compound-loop-stage-${index + 1}`,
    x: 318 + index * (loopW + loopGap),
    y: 826,
    w: loopW,
    h: 90,
    fill: [C.deepBlue, C.blue, C.navy][index % 3],
    line: "none",
    text: `${item.title}\n${item.detail}`,
    fontSize: 15,
    fontFit: { minSize: 13, maxSize: 17 },
    color: C.white,
    bold: true,
    align: "center",
    insets: { top: 10, right: 34, bottom: 10, left: 18 },
  }));
}

function renderArchitectureLeftToRight(slide, spec) {
  const values = component(spec, "value-band");
  const core = component(spec, "system-core");
  const foundations = component(spec, "foundation-band");
  const loop = component(spec, "learning-loop");
  addSectionHeading(slide, { name: "compound-architecture-heading", x: 54, y: 246, w: 1814, text: core.sectionTitle });
  const columns = [
    { x: 54, w: 284, title: values.label, fill: C.deepBlue },
    { x: 386, w: 566, title: core.label, fill: C.navy },
    { x: 1000, w: 370, title: foundations.label, fill: C.blue },
    { x: 1418, w: 450, title: loop.label, fill: C.navy },
  ];
  columns.forEach((column, index) => {
    addShape(slide, { name: `compound-architecture-stage-${index + 1}`, x: column.x, y: 302, w: column.w, h: 58, fill: column.fill, line: "none", text: column.title, fontSize: 18, color: C.white, bold: true, align: "center" });
    if (index < columns.length - 1) addHorizontalArrow(slide, { name: `compound-architecture-stage-arrow-${index + 1}`, x: column.x + column.w + 8, y: 520, w: 34, h: 20, color: C.blue });
  });
  const valueH = 154;
  values.items.forEach((item, index) => addShape(slide, {
    name: `compound-value-${index + 1}`,
    x: columns[0].x,
    y: 382 + index * (valueH + 12),
    w: columns[0].w,
    h: valueH,
    fill: index === 0 ? C.paleBlue : C.faintBlue,
    line: "none",
    text: `${item.title}\n${item.body}`,
    fontSize: 16,
    fontFit: { minSize: 14, maxSize: 18 },
    color: C.ink,
    align: "center",
  }));
  addTextShape(slide, { name: "compound-input-heading", x: columns[1].x, y: 382, w: columns[1].w, h: 30, text: core.inputTitle, fontSize: 19, color: C.navy, bold: true, align: "center" });
  const inputW = (columns[1].w - 24) / core.inputs.length;
  core.inputs.forEach((item, index) => addShape(slide, {
    name: `compound-input-${index + 1}`,
    x: columns[1].x + index * (inputW + 12),
    y: 426,
    w: inputW,
    h: 112,
    fill: index === 1 ? C.paleBlue : C.faintBlue,
    line: "none",
    text: `${item.title}\n${item.detail}`,
    fontSize: 14,
    fontFit: { minSize: 12, maxSize: 16 },
    color: C.ink,
    align: "center",
  }));
  addShape(slide, {
    name: "compound-core",
    x: columns[1].x,
    y: 566,
    w: columns[1].w,
    h: 168,
    fill: C.navy,
    line: "none",
    text: `${core.coreTitle}\n${core.coreSubtitle}\n${core.coreBody}`,
    fontSize: 19,
    fontFit: { minSize: 16, maxSize: 22 },
    color: C.white,
    bold: true,
    align: "center",
  });
  addShape(slide, {
    name: "compound-output",
    x: columns[1].x,
    y: 756,
    w: columns[1].w,
    h: 138,
    fill: C.faintBlue,
    line: "none",
    text: `${core.outputTitle}\n${bulletLines(core.outputs)}`,
    fontSize: 16,
    fontFit: { minSize: 14, maxSize: 17 },
    color: C.ink,
    valign: "top",
    insets: { top: 14, right: 18, bottom: 12, left: 18 },
  });
  const foundationH = 105;
  foundations.items.forEach((item, index) => addShape(slide, {
    name: `compound-foundation-${index + 1}`,
    x: columns[2].x,
    y: 382 + index * 118,
    w: columns[2].w,
    h: foundationH,
    fill: index % 2 === 0 ? C.paleBlue : C.faintBlue,
    line: "none",
    text: `${item.title}\n${item.body}`,
    fontSize: 17,
    fontFit: { minSize: 15, maxSize: 18 },
    color: C.ink,
    align: "center",
  }));
  const loopH = 166;
  loop.stages.forEach((item, index) => addShape(slide, {
    name: `compound-loop-stage-${index + 1}`,
    x: columns[3].x,
    y: 382 + index * (loopH + 14),
    w: columns[3].w,
    h: loopH,
    fill: index === loop.stages.length - 1 ? C.paleBlue : C.faintBlue,
    line: "none",
    text: `${item.title}\n${item.date}\n${item.detail}`,
    fontSize: 15,
    fontFit: { minSize: 13, maxSize: 17 },
    color: C.ink,
    bold: index === loop.stages.length - 1,
    align: "center",
  }));
}

export function renderLayeredArchitectureWithLearningLoop(slide, spec) {
  const variant = resolveLayoutVariant(spec, "layered-architecture-with-learning-loop");
  if (variant === "hub-and-spoke") return renderArchitectureHubAndSpoke(slide, spec);
  if (variant === "left-to-right") return renderArchitectureLeftToRight(slide, spec);
  return renderArchitectureLayered(slide, spec);
}

function renderComparisonDecisionRail(slide, spec) {
  const matrix = component(spec, "comparison-matrix");
  const decision = component(spec, "decision-summary");
  const left = { x: 54, y: 246, w: 1165, h: 690 };
  const right = { x: 1260, y: 246, w: 608, h: 690 };
  addSectionHeading(slide, { name: "compound-comparison-heading", x: left.x, y: left.y, w: left.w, text: matrix.title });
  addSectionHeading(slide, { name: "compound-decision-heading", x: right.x, y: right.y, w: right.w, text: decision.title });

  const labelW = 225;
  const bodyX = left.x;
  const tableY = 304;
  const tableH = 590;
  const columnW = (left.w - labelW) / matrix.columns.length;
  const rowH = (tableH - 78) / matrix.rowLabels.length;
  addShape(slide, { name: "compound-comparison-corner", x: bodyX, y: tableY, w: labelW, h: 78, fill: C.navy, line: C.navy, text: matrix.axisLabel || "比較観点", fontSize: 17, color: C.white, bold: true, align: "center" });
  matrix.columns.forEach((column, columnIndex) => {
    const x = bodyX + labelW + columnIndex * columnW;
    addShape(slide, {
      name: `compound-comparison-column-${columnIndex + 1}`,
      x,
      y: tableY,
      w: columnW,
      h: 78,
      fill: columnIndex === 0 ? C.deepBlue : C.blue,
      line: C.white,
      lineWidth: 2,
      text: `${column.title}\n${column.verdict || ""}`,
      fontSize: 18,
      color: C.white,
      bold: true,
      align: "center",
    });
  });
  matrix.rowLabels.forEach((label, rowIndex) => {
    const y = tableY + 78 + rowIndex * rowH;
    addShape(slide, {
      name: `compound-comparison-row-${rowIndex + 1}`,
      x: bodyX,
      y,
      w: labelW,
      h: rowH,
      fill: rowIndex % 2 === 0 ? C.paleBlue : C.faintBlue,
      line: C.white,
      lineWidth: 2,
      text: label,
      fontSize: 17,
      color: C.navy,
      bold: true,
      align: "center",
    });
    matrix.columns.forEach((column, columnIndex) => {
      const cell = column.rows[rowIndex];
      addShape(slide, {
        name: `compound-comparison-cell-${rowIndex + 1}-${columnIndex + 1}`,
        x: bodyX + labelW + columnIndex * columnW,
        y,
        w: columnW,
        h: rowH,
        fill: rowIndex % 2 === 0 ? C.faintBlue : C.white,
        line: C.white,
        lineWidth: 2,
        text: typeof cell === "string" ? cell : `${cell?.headline || ""}\n${cell?.detail || ""}`,
        fontSize: 15,
        color: C.ink,
        bold: false,
        valign: "top",
        insets: { top: 12, right: 14, bottom: 8, left: 14 },
      });
    });
  });
  if (matrix.footer) {
    addShape(slide, { name: "compound-comparison-footer", x: bodyX, y: 905, w: left.w, h: 36, fill: C.panel, line: "none", text: matrix.footer, fontSize: 14, color: C.ink, bold: true, align: "center" });
  }

  const decisionY = 312;
  const itemH = Math.min(172, Math.floor((right.h - 116) / decision.items.length));
  decision.items.forEach((item, index) => {
    const y = decisionY + index * itemH;
    badge(slide, { name: `compound-decision-badge-${index + 1}`, x: right.x + 8, y: y + 2, value: String(index + 1), fill: item.accent === "red" ? C.red : C.deepBlue });
    addTextShape(slide, { name: `compound-decision-title-${index + 1}`, x: right.x + 66, y, w: right.w - 74, h: 32, text: item.label, fontSize: 21, color: item.accent === "red" ? C.red : C.navy, bold: true });
    addTextShape(slide, { name: `compound-decision-action-${index + 1}`, x: right.x + 66, y: y + 38, w: right.w - 74, h: 38, text: item.action, fontSize: 17, color: C.ink, bold: true });
    addTextShape(slide, { name: `compound-decision-rationale-${index + 1}`, x: right.x + 66, y: y + 82, w: right.w - 74, h: 35, text: item.rationale, fontSize: 17, fontFit: { minSize: 15, maxSize: 18 }, color: C.muted, valign: "top" });
    if (index < decision.items.length - 1) divider(slide, `compound-decision-divider-${index + 1}`, right.x, y + itemH - 10, right.w);
  });
  addShape(slide, {
    name: "compound-decision-conclusion",
    x: right.x,
    y: 858,
    w: right.w,
    h: 78,
    fill: C.navy,
    line: C.navy,
    text: decision.conclusion,
    fontSize: 17,
    color: C.white,
    bold: true,
    align: "center",
  });
}

function renderComparisonCriteriaBands(slide, spec) {
  const matrix = component(spec, "comparison-matrix");
  const decision = component(spec, "decision-summary");
  const frame = { x: 54, y: 246, w: 1814 };
  const labelW = 220;
  const optionW = (frame.w - labelW) / matrix.columns.length;
  const headerY = 304;
  const headerH = 58;
  const rowsY = headerY + headerH;
  const rowsH = 374;
  const rowH = rowsH / matrix.rowLabels.length;

  addSectionHeading(slide, {
    name: "compound-comparison-heading",
    x: frame.x,
    y: frame.y,
    w: frame.w,
    text: matrix.title,
  });
  addShape(slide, {
    name: "compound-comparison-axis",
    x: frame.x,
    y: headerY,
    w: labelW,
    h: headerH,
    fill: C.navy,
    line: "none",
    text: matrix.axisLabel || "比較観点",
    fontSize: 17,
    color: C.white,
    bold: true,
    align: "center",
  });
  matrix.columns.forEach((column, columnIndex) => {
    addShape(slide, {
      name: `compound-comparison-option-${columnIndex + 1}`,
      x: frame.x + labelW + columnIndex * optionW,
      y: headerY,
      w: optionW,
      h: headerH,
      fill: [C.deepBlue, C.blue, C.navy][columnIndex % 3],
      line: C.white,
      lineWidth: 2,
      text: `${column.title}  |  ${column.verdict || ""}`,
      fontSize: 18,
      fontFit: { minSize: 15, maxSize: 19 },
      color: C.white,
      bold: true,
      align: "center",
    });
  });
  matrix.rowLabels.forEach((label, rowIndex) => {
    const y = rowsY + rowIndex * rowH;
    addShape(slide, {
      name: `compound-comparison-criterion-${rowIndex + 1}`,
      x: frame.x,
      y,
      w: labelW,
      h: rowH,
      fill: rowIndex % 2 === 0 ? C.paleBlue : C.faintBlue,
      line: C.white,
      lineWidth: 2,
      text: label,
      fontSize: 17,
      fontFit: { minSize: 14, maxSize: 18 },
      color: C.navy,
      bold: true,
      align: "center",
    });
    matrix.columns.forEach((column, columnIndex) => {
      const cell = column.rows[rowIndex];
      const cellText = typeof cell === "string" ? cell : `${cell?.headline || ""}\n${cell?.detail || ""}`;
      addShape(slide, {
        name: `compound-comparison-band-${rowIndex + 1}-${columnIndex + 1}`,
        x: frame.x + labelW + columnIndex * optionW,
        y,
        w: optionW,
        h: rowH,
        fill: rowIndex % 2 === 0 ? C.faintBlue : C.white,
        line: C.white,
        lineWidth: 2,
        text: cellText,
        fontSize: 15,
        fontFit: { minSize: 13, maxSize: 17 },
        color: C.ink,
        valign: "top",
        insets: { top: 10, right: 14, bottom: 8, left: 14 },
      });
    });
  });
  if (matrix.footer) {
    addShape(slide, {
      name: "compound-comparison-footer",
      x: frame.x,
      y: 746,
      w: frame.w,
      h: 34,
      fill: C.panel,
      line: "none",
      text: matrix.footer,
      fontSize: 14,
      fontFit: { minSize: 12, maxSize: 15 },
      color: C.ink,
      bold: true,
      align: "center",
    });
  }

  addSectionHeading(slide, {
    name: "compound-decision-heading",
    x: frame.x,
    y: 792,
    w: frame.w,
    text: decision.title,
  });
  const itemGap = 18;
  const itemW = (frame.w - itemGap * (decision.items.length - 1)) / decision.items.length;
  decision.items.forEach((item, index) => {
    addShape(slide, {
      name: `compound-decision-band-${index + 1}`,
      x: frame.x + index * (itemW + itemGap),
      y: 842,
      w: itemW,
      h: 62,
      fill: item.accent === "red" ? C.paleRed : C.faintBlue,
      line: "none",
      text: `${index + 1}  ${item.label}\n${item.action}`,
      fontSize: 16,
      fontFit: { minSize: 13, maxSize: 18 },
      color: item.accent === "red" ? C.red : C.navy,
      bold: true,
      align: "center",
    });
  });
  addShape(slide, {
    name: "compound-decision-conclusion",
    x: frame.x,
    y: 912,
    w: frame.w,
    h: 24,
    fill: C.navy,
    line: "none",
    text: decision.conclusion,
    fontSize: 14,
    fontFit: { minSize: 12, maxSize: 15 },
    color: C.white,
    bold: true,
    align: "center",
    insets: { top: 1, right: 10, bottom: 1, left: 10 },
  });
}

function renderComparisonOptionScorecards(slide, spec) {
  const matrix = component(spec, "comparison-matrix");
  const decision = component(spec, "decision-summary");
  const frame = { x: 54, y: 246, w: 1814 };
  addSectionHeading(slide, {
    name: "compound-decision-heading",
    x: frame.x,
    y: frame.y,
    w: frame.w,
    text: decision.title,
  });
  const decisionGap = 14;
  const decisionW = (frame.w - decisionGap * (decision.items.length - 1)) / decision.items.length;
  decision.items.forEach((item, index) => {
    addShape(slide, {
      name: `compound-decision-ribbon-${index + 1}`,
      x: frame.x + index * (decisionW + decisionGap),
      y: 304,
      w: decisionW,
      h: 104,
      fill: item.accent === "red" ? C.paleRed : C.faintBlue,
      line: "none",
      text: `${index + 1}  ${item.label}\n${item.action}\n${item.rationale}`,
      fontSize: 15,
      fontFit: { minSize: 13, maxSize: 17 },
      color: item.accent === "red" ? C.red : C.ink,
      bold: true,
      valign: "top",
      insets: { top: 10, right: 14, bottom: 8, left: 14 },
    });
  });
  addShape(slide, {
    name: "compound-decision-conclusion",
    x: frame.x,
    y: 418,
    w: frame.w,
    h: 42,
    fill: C.navy,
    line: "none",
    text: decision.conclusion,
    fontSize: 16,
    fontFit: { minSize: 14, maxSize: 18 },
    color: C.white,
    bold: true,
    align: "center",
  });

  addSectionHeading(slide, {
    name: "compound-comparison-heading",
    x: frame.x,
    y: 478,
    w: frame.w,
    text: matrix.title,
  });
  const gap = 20;
  const cardW = (frame.w - gap * (matrix.columns.length - 1)) / matrix.columns.length;
  matrix.columns.forEach((column, columnIndex) => {
    const x = frame.x + columnIndex * (cardW + gap);
    addShape(slide, {
      name: `compound-comparison-scorecard-head-${columnIndex + 1}`,
      x,
      y: 532,
      w: cardW,
      h: 66,
      fill: [C.deepBlue, C.blue, C.navy][columnIndex % 3],
      line: "none",
      text: `${column.title}\n${column.verdict || ""}`,
      fontSize: 19,
      fontFit: { minSize: 16, maxSize: 21 },
      color: C.white,
      bold: true,
      align: "center",
    });
    const rowH = 286 / matrix.rowLabels.length;
    matrix.rowLabels.forEach((label, rowIndex) => {
      const cell = column.rows[rowIndex];
      const cellText = typeof cell === "string" ? cell : `${cell?.headline || ""} ${cell?.detail || ""}`;
      addShape(slide, {
        name: `compound-comparison-scorecard-${columnIndex + 1}-${rowIndex + 1}`,
        x,
        y: 604 + rowIndex * rowH,
        w: cardW,
        h: rowH,
        fill: rowIndex % 2 === 0 ? C.faintBlue : C.white,
        line: "none",
        text: `${label}\n${cellText}`,
        fontSize: 15,
        fontFit: { minSize: 13, maxSize: 17 },
        color: C.ink,
        bold: false,
        valign: "top",
        insets: { top: 9, right: 15, bottom: 7, left: 15 },
      });
    });
    addShape(slide, {
      name: `compound-comparison-scorecard-foot-${columnIndex + 1}`,
      x,
      y: 898,
      w: cardW,
      h: 38,
      fill: columnIndex === 0 ? C.paleBlue : C.panel,
      line: "none",
      text: matrix.footer || column.verdict || "",
      fontSize: 13,
      fontFit: { minSize: 11, maxSize: 14 },
      color: C.navy,
      bold: true,
      align: "center",
    });
  });
}

export function renderComparisonMatrixWithDecision(slide, spec) {
  const variant = resolveLayoutVariant(spec, "comparison-matrix-with-decision");
  if (variant === "criteria-bands") return renderComparisonCriteriaBands(slide, spec);
  if (variant === "option-scorecards") return renderComparisonOptionScorecards(slide, spec);
  return renderComparisonDecisionRail(slide, spec);
}

function renderEvidenceBandStacked(slide, spec) {
  const metrics = component(spec, "metric-band");
  const levers = component(spec, "policy-levers");
  const governance = component(spec, "governance-loop");
  addSectionHeading(slide, { name: "compound-evidence-heading", x: 54, y: 246, w: 1814, text: metrics.title });
  const metricGap = 16;
  const metricW = (1814 - metricGap * (metrics.metrics.length - 1)) / metrics.metrics.length;
  metrics.metrics.forEach((metric, index) => {
    const x = 54 + index * (metricW + metricGap);
    addShape(slide, { name: `compound-metric-${index + 1}`, x, y: 304, w: metricW, h: 118, fill: index === metrics.metrics.length - 1 && metric.accent === "red" ? C.paleRed : C.faintBlue, line: "none" });
    addTextShape(slide, { name: `compound-metric-value-${index + 1}`, x: x + 12, y: 319, w: metricW - 24, h: 38, text: metric.value, fontSize: 29, color: metric.accent === "red" ? C.red : C.deepBlue, bold: true, align: "center" });
    addTextShape(slide, { name: `compound-metric-label-${index + 1}`, x: x + 12, y: 362, w: metricW - 24, h: 25, text: metric.label, fontSize: 16, color: C.navy, bold: true, align: "center" });
    addTextShape(slide, { name: `compound-metric-note-${index + 1}`, x: x + 12, y: 389, w: metricW - 24, h: 25, text: metric.note || "", fontSize: 14, color: C.muted, align: "center" });
  });

  addSectionHeading(slide, { name: "compound-lever-heading", x: 54, y: 446, w: 1814, text: levers.title });
  const leverGap = 18;
  const leverW = (1814 - leverGap * (levers.items.length - 1)) / levers.items.length;
  levers.items.forEach((item, index) => {
    const x = 54 + index * (leverW + leverGap);
    addShape(slide, { name: `compound-lever-top-${index + 1}`, x, y: 504, w: leverW, h: 58, fill: index === 0 ? C.navy : index === 1 ? C.deepBlue : C.blue, line: "none", text: `${index + 1}  ${item.title}`, fontSize: 23, color: C.white, bold: true, align: "center" });
    addTextShape(slide, { name: `compound-lever-objective-${index + 1}`, x: x + 16, y: 573, w: leverW - 32, h: 58, text: item.objective, fontSize: 21, fontFit: { minSize: 18, maxSize: 24 }, color: C.navy, bold: true, align: "center" });
    addTextShape(slide, { name: `compound-lever-actions-${index + 1}`, x: x + 20, y: 634, w: leverW - 40, h: 127, text: bulletLines(item.actions), fontSize: 18, fontFit: { minSize: 15, maxSize: 20 }, color: C.ink, valign: "top" });
    if (index < levers.items.length - 1) addShape(slide, { name: `compound-lever-divider-${index + 1}`, x: x + leverW + leverGap / 2, y: 564, w: 1, h: 190, fill: C.lightLine, line: C.lightLine });
  });

  addSectionHeading(slide, { name: "compound-governance-heading", x: 54, y: 782, w: 1814, text: governance.title });
  const stageGap = 12;
  const stageW = (1814 - stageGap * (governance.stages.length - 1)) / governance.stages.length;
  governance.stages.forEach((stage, index) => {
    addChevron(slide, {
      name: `compound-governance-stage-${index + 1}`,
      x: 54 + index * (stageW + stageGap),
      y: 836,
      w: stageW,
      h: 82,
      fill: index === governance.stages.length - 1 ? C.navy : index === 0 ? C.paleBlue : C.faintBlue,
      line: index === governance.stages.length - 1 ? C.navy : C.midBlue,
      text: `${stage.title}\n${stage.detail}`,
      fontSize: 16,
      color: index === governance.stages.length - 1 ? C.white : C.ink,
      bold: true,
      align: "center",
    });
  });
}

function renderEvidenceBandConvergent(slide, spec) {
  const metrics = component(spec, "metric-band");
  const levers = component(spec, "policy-levers");
  const governance = component(spec, "governance-loop");
  const mainW = 1320;
  const metricGap = 14;
  const metricW = (mainW - metricGap * (metrics.metrics.length - 1)) / metrics.metrics.length;
  const targetMetric = metrics.metrics.find((item) => item.semanticRole === "target") || metrics.metrics.at(-1);

  addSectionHeading(slide, { name: "compound-evidence-heading", x: 54, y: 246, w: mainW, text: metrics.title });
  addSectionHeading(slide, { name: "compound-governance-heading", x: 1420, y: 246, w: 448, text: governance.title });
  metrics.metrics.forEach((metric, index) => {
    const x = 54 + index * (metricW + metricGap);
    addShape(slide, {
      name: `compound-metric-${index + 1}`,
      x,
      y: 304,
      w: metricW,
      h: 112,
      fill: metric.semanticRole === "target" ? C.paleRed : C.faintBlue,
      line: "none",
      text: `${metric.value}\n${metric.label}\n${metric.note || ""}`,
      fontSize: 19,
      fontFit: { minSize: 16, maxSize: 21 },
      color: metric.semanticRole === "target" ? C.red : C.navy,
      bold: true,
      align: "center",
    });
  });
  addDownArrow(slide, { name: "compound-evidence-to-target", x: 690, y: 420, w: 28, h: 30, color: C.blue });
  addShape(slide, {
    name: "compound-target-hub",
    x: 392,
    y: 454,
    w: 648,
    h: 108,
    fill: C.navy,
    line: "none",
    text: `${targetMetric?.value || ""}  ${targetMetric?.label || ""}\n${levers.title}`,
    fontSize: 22,
    fontFit: { minSize: 18, maxSize: 24 },
    color: C.white,
    bold: true,
    align: "center",
  });

  addSectionHeading(slide, { name: "compound-lever-heading", x: 54, y: 582, w: mainW, text: levers.title });
  const leverGap = 14;
  const leverW = (mainW - leverGap * (levers.items.length - 1)) / levers.items.length;
  levers.items.forEach((item, index) => {
    const x = 54 + index * (leverW + leverGap);
    addDownArrow(slide, {
      name: `compound-target-to-lever-${index + 1}`,
      x: x + leverW / 2 - 12,
      y: 560,
      w: 24,
      h: 42,
      color: index === levers.items.length - 1 ? C.navy : C.blue,
    });
    addShape(slide, {
      name: `compound-lever-top-${index + 1}`,
      x,
      y: 632,
      w: leverW,
      h: 50,
      fill: [C.navy, C.deepBlue, C.blue][index % 3],
      line: "none",
      text: `${index + 1}  ${item.title}`,
      fontSize: 20,
      color: C.white,
      bold: true,
      align: "center",
    });
    addTextShape(slide, {
      name: `compound-lever-objective-${index + 1}`,
      x: x + 14,
      y: 694,
      w: leverW - 28,
      h: 54,
      text: item.objective,
      fontSize: 20,
      fontFit: { minSize: 17, maxSize: 22 },
      color: C.navy,
      bold: true,
      align: "center",
    });
    addTextShape(slide, {
      name: `compound-lever-actions-${index + 1}`,
      x: x + 18,
      y: 754,
      w: leverW - 36,
      h: 164,
      text: bulletLines(item.actions),
      fontSize: 16,
      fontFit: { minSize: 14, maxSize: 18 },
      color: C.ink,
      valign: "top",
    });
  });

  governance.stages.forEach((stage, index) => {
    const y = 340 + index * 180;
    addShape(slide, {
      name: `compound-governance-stage-${index + 1}`,
      x: 1420,
      y,
      w: 448,
      h: 82,
      fill: index === governance.stages.length - 1 ? C.navy : index === 0 ? C.paleBlue : C.faintBlue,
      line: "none",
      text: `${stage.title}\n${stage.detail}`,
      fontSize: 18,
      fontFit: { minSize: 15, maxSize: 20 },
      color: index === governance.stages.length - 1 ? C.white : C.ink,
      bold: true,
      align: "center",
    });
    if (index < governance.stages.length - 1) {
      addDownArrow(slide, {
        name: `compound-governance-arrow-${index + 1}`,
        x: 1630,
        y: y + 90,
        w: 26,
        h: 74,
        color: C.blue,
      });
    }
  });
}

function renderEvidenceBandLeftToRight(slide, spec) {
  const metrics = component(spec, "metric-band");
  const levers = component(spec, "policy-levers");
  const governance = component(spec, "governance-loop");
  const evidence = { x: 54, w: 416 };
  const response = { x: 536, w: 850 };
  const control = { x: 1450, w: 418 };

  addSectionHeading(slide, { name: "compound-evidence-heading", x: evidence.x, y: 246, w: evidence.w, text: metrics.title });
  addSectionHeading(slide, { name: "compound-lever-heading", x: response.x, y: 246, w: response.w, text: levers.title });
  addSectionHeading(slide, { name: "compound-governance-heading", x: control.x, y: 246, w: control.w, text: governance.title });
  metrics.metrics.forEach((metric, index) => {
    const y = 314 + index * 192;
    addShape(slide, {
      name: `compound-metric-${index + 1}`,
      x: evidence.x,
      y,
      w: evidence.w,
      h: 158,
      fill: metric.semanticRole === "target" ? C.paleRed : C.faintBlue,
      line: "none",
      text: `${metric.value}\n${metric.label}\n${metric.note || ""}`,
      fontSize: 21,
      fontFit: { minSize: 17, maxSize: 23 },
      color: metric.semanticRole === "target" ? C.red : C.navy,
      bold: true,
      align: "center",
    });
  });
  addHorizontalArrow(slide, { name: "compound-evidence-to-response", x: 482, y: 586, w: 42, h: 20, color: C.blue });

  levers.items.forEach((item, index) => {
    const y = 314 + index * 202;
    addShape(slide, {
      name: `compound-lever-top-${index + 1}`,
      x: response.x,
      y,
      w: 250,
      h: 174,
      fill: [C.navy, C.deepBlue, C.blue][index % 3],
      line: "none",
      text: `${index + 1}\n${item.title}\n${item.objective}`,
      fontSize: 19,
      fontFit: { minSize: 16, maxSize: 21 },
      color: C.white,
      bold: true,
      align: "center",
    });
    addShape(slide, {
      name: `compound-lever-actions-${index + 1}`,
      x: response.x + 266,
      y,
      w: response.w - 266,
      h: 174,
      fill: index % 2 === 0 ? C.faintBlue : C.paleBlue,
      line: "none",
      text: bulletLines(item.actions),
      fontSize: 16,
      fontFit: { minSize: 14, maxSize: 18 },
      color: C.ink,
      valign: "top",
      insets: { top: 18, right: 20, bottom: 12, left: 20 },
    });
  });
  addHorizontalArrow(slide, { name: "compound-response-to-governance", x: 1398, y: 586, w: 40, h: 20, color: C.blue });

  governance.stages.forEach((stage, index) => {
    const y = 352 + index * 192;
    addShape(slide, {
      name: `compound-governance-stage-${index + 1}`,
      x: control.x,
      y,
      w: control.w,
      h: 82,
      fill: index === governance.stages.length - 1 ? C.navy : index === 0 ? C.paleBlue : C.faintBlue,
      line: "none",
      text: `${stage.title}\n${stage.detail}`,
      fontSize: 18,
      fontFit: { minSize: 15, maxSize: 20 },
      color: index === governance.stages.length - 1 ? C.white : C.ink,
      bold: true,
      align: "center",
    });
  });
}

export function renderEvidenceBandWithOperatingLevers(slide, spec) {
  const variant = resolveLayoutVariant(spec, "evidence-band-with-operating-levers");
  if (variant === "convergent") return renderEvidenceBandConvergent(slide, spec);
  if (variant === "left-to-right") return renderEvidenceBandLeftToRight(slide, spec);
  return renderEvidenceBandStacked(slide, spec);
}

function renderProcessGovernanceRail(slide, spec) {
  const process = component(spec, "process-flow");
  const governance = component(spec, "governance-loop");
  const decision = component(spec, "decision-summary");
  addSectionHeading(slide, { name: "compound-process-heading", x: 54, y: 246, w: 1814, text: process.title });
  const stageGap = 12;
  const stageW = (1814 - stageGap * (process.stages.length - 1)) / process.stages.length;
  process.stages.forEach((stage, index) => {
    const x = 54 + index * (stageW + stageGap);
    addChevron(slide, { name: `compound-process-stage-${index + 1}`, x, y: 304, w: stageW, h: 76, fill: index === process.stages.length - 1 ? C.navy : index === 0 ? C.deepBlue : C.blue, line: "none", text: `${index + 1}  ${stage.title}`, fontSize: 20, color: C.white, bold: true, align: "center" });
    addTextShape(slide, { name: `compound-process-detail-${index + 1}`, x: x + 12, y: 397, w: stageW - 24, h: 50, text: stage.detail, fontSize: 17, fontFit: { minSize: 15, maxSize: 19 }, color: C.navy, bold: true, align: "center" });
    addTextShape(slide, { name: `compound-process-output-${index + 1}`, x: x + 18, y: 456, w: stageW - 36, h: 76, text: bulletLines(stage.outputs), fontSize: 16, fontFit: { minSize: 14, maxSize: 18 }, color: C.ink, valign: "top" });
  });

  addSectionHeading(slide, { name: "compound-process-governance-heading", x: 54, y: 594, w: 1165, text: governance.title });
  const govW = (1165 - 18 * (governance.stages.length - 1)) / governance.stages.length;
  governance.stages.forEach((stage, index) => {
    addChevron(slide, { name: `compound-process-governance-${index + 1}`, x: 54 + index * (govW + 18), y: 652, w: govW, h: 82, fill: index === governance.stages.length - 1 ? C.deepBlue : C.faintBlue, line: C.midBlue, text: `${stage.title}\n${stage.detail}`, fontSize: 16, color: index === governance.stages.length - 1 ? C.white : C.ink, bold: true, align: "center" });
  });
  addShape(slide, { name: "compound-process-governance-note", x: 54, y: 758, w: 1165, h: 58, fill: C.panel, line: "none", text: governance.note || "", fontSize: 17, fontFit: { minSize: 15, maxSize: 19 }, color: C.ink, bold: true, align: "center" });

  addSectionHeading(slide, { name: "compound-process-decision-heading", x: 1260, y: 594, w: 608, text: decision.title });
  decision.items.forEach((item, index) => {
    const y = 650 + index * 80;
    badge(slide, { name: `compound-process-decision-badge-${index + 1}`, x: 1268, y, value: String(index + 1), fill: item.accent === "red" ? C.red : C.deepBlue });
    addTextShape(slide, { name: `compound-process-decision-title-${index + 1}`, x: 1322, y: y - 2, w: 530, h: 28, text: item.label, fontSize: 19, color: item.accent === "red" ? C.red : C.navy, bold: true });
    addTextShape(slide, { name: `compound-process-decision-body-${index + 1}`, x: 1322, y: y + 30, w: 530, h: 44, text: `${item.action}\n${item.rationale}`, fontSize: 14, color: C.ink, valign: "top" });
  });
  addShape(slide, { name: "compound-process-conclusion", x: 1260, y: 898, w: 608, h: 38, fill: C.navy, line: "none", text: decision.conclusion, fontSize: 14, color: C.white, bold: true, align: "center" });
}

function renderProcessSwimlane(slide, spec) {
  const process = component(spec, "process-flow");
  const governance = component(spec, "governance-loop");
  const decision = component(spec, "decision-summary");
  const labelX = 54;
  const labelW = 210;
  const contentX = 278;
  const contentW = 1590;
  const gap = 12;

  addSectionHeading(slide, {
    name: "compound-process-heading",
    x: 54,
    y: 246,
    w: 1814,
    text: process.title,
  });
  addShape(slide, {
    name: "compound-process-lane-label",
    x: labelX,
      y: 304,
      w: labelW,
      h: 206,
    fill: C.navy,
    line: "none",
    text: "1  業務プロセス",
    fontSize: 19,
    color: C.white,
    bold: true,
    align: "center",
  });
  const stageW = (contentW - gap * (process.stages.length - 1)) / process.stages.length;
  process.stages.forEach((stage, index) => {
    const x = contentX + index * (stageW + gap);
    addChevron(slide, {
      name: `compound-process-stage-${index + 1}`,
      x,
      y: 304,
      w: stageW,
      h: 64,
      fill: index === process.stages.length - 1 ? C.navy : index === 0 ? C.deepBlue : C.blue,
      line: "none",
      text: `${index + 1}  ${stage.title}`,
      fontSize: 18,
      fontFit: { minSize: 15, maxSize: 20 },
      color: C.white,
      bold: true,
      align: "center",
    });
    addShape(slide, {
      name: `compound-process-detail-${index + 1}`,
      x,
      y: 378,
      w: stageW,
      h: 132,
      fill: index % 2 === 0 ? C.faintBlue : C.white,
      line: "none",
      text: `${stage.detail}\n${bulletLines(stage.outputs)}`,
      fontSize: 15,
      fontFit: { minSize: 13, maxSize: 17 },
      color: C.ink,
      valign: "top",
      insets: { top: 14, right: 16, bottom: 10, left: 16 },
    });
  });

  addShape(slide, {
    name: "compound-governance-lane-label",
    x: labelX,
      y: 526,
      w: labelW,
      h: 152,
    fill: C.deepBlue,
    line: "none",
    text: "2  統制・学習",
    fontSize: 19,
    color: C.white,
    bold: true,
    align: "center",
  });
  const govW = (contentW - gap * (governance.stages.length - 1)) / governance.stages.length;
  governance.stages.forEach((stage, index) => {
    addShape(slide, {
      name: `compound-process-governance-${index + 1}`,
      x: contentX + index * (govW + gap),
      y: 526,
      w: govW,
      h: 152,
      fill: index === governance.stages.length - 1 ? C.paleBlue : C.faintBlue,
      line: "none",
      text: `${stage.title}\n${stage.detail}`,
      fontSize: 16,
      fontFit: { minSize: 13, maxSize: 18 },
      color: C.ink,
      bold: true,
      align: "center",
    });
  });

  addShape(slide, {
    name: "compound-decision-lane-label",
    x: labelX,
      y: 694,
      w: labelW,
      h: 242,
    fill: C.blue,
    line: "none",
    text: "3  判断基準",
    fontSize: 19,
    color: C.white,
    bold: true,
    align: "center",
  });
  const decisionW = (contentW - gap * (decision.items.length - 1)) / decision.items.length;
  decision.items.forEach((item, index) => {
    addShape(slide, {
      name: `compound-process-decision-${index + 1}`,
      x: contentX + index * (decisionW + gap),
      y: 694,
      w: decisionW,
      h: 142,
      fill: item.accent === "red" ? C.paleRed : C.white,
      line: "none",
      text: `${index + 1}  ${item.label}\n${item.action}\n${item.rationale}`,
      fontSize: 15,
      fontFit: { minSize: 13, maxSize: 17 },
      color: item.accent === "red" ? C.red : C.ink,
      bold: true,
      valign: "top",
      insets: { top: 12, right: 15, bottom: 9, left: 15 },
    });
  });
  addShape(slide, {
    name: "compound-process-conclusion",
    x: contentX,
    y: 850,
    w: contentW,
    h: 86,
    fill: C.navy,
    line: "none",
    text: decision.conclusion,
    fontSize: 16,
    fontFit: { minSize: 13, maxSize: 17 },
    color: C.white,
    bold: true,
    align: "center",
  });
}

function renderProcessStageGates(slide, spec) {
  const process = component(spec, "process-flow");
  const governance = component(spec, "governance-loop");
  const decision = component(spec, "decision-summary");
  const left = { x: 54, y: 246, w: 1090 };
  const right = { x: 1194, y: 246, w: 674 };

  addSectionHeading(slide, {
    name: "compound-process-heading",
    x: left.x,
    y: left.y,
    w: left.w,
    text: process.title,
  });
  addSectionHeading(slide, {
    name: "compound-process-decision-heading",
    x: right.x,
    y: right.y,
    w: right.w,
    text: decision.title,
  });
  const stageH = 112;
  const stageGap = 18;
  process.stages.forEach((stage, index) => {
    const y = 304 + index * (stageH + stageGap);
    addShape(slide, {
      name: `compound-process-stage-${index + 1}`,
      x: left.x,
      y,
      w: left.w,
      h: stageH,
      fill: index === process.stages.length - 1 ? C.paleBlue : index % 2 === 0 ? C.faintBlue : C.white,
      line: "none",
      text: `${index + 1}  ${stage.title}\n${stage.detail}\n${bulletLines(stage.outputs)}`,
      fontSize: 16,
      fontFit: { minSize: 13, maxSize: 18 },
      color: C.ink,
      bold: true,
      valign: "top",
      insets: { top: 12, right: 18, bottom: 9, left: 18 },
    });
    if (index < process.stages.length - 1) {
      addDownArrow(slide, {
        name: `compound-process-stage-arrow-${index + 1}`,
        x: left.x + left.w / 2 - 10,
        y: y + stageH + 2,
        w: 20,
        h: stageGap - 2,
        color: C.blue,
      });
    }
  });

  const itemH = Math.min(168, Math.floor(510 / Math.max(1, decision.items.length)));
  decision.items.forEach((item, index) => {
    const y = 304 + index * itemH;
    badge(slide, {
      name: `compound-process-gate-badge-${index + 1}`,
      x: right.x + 8,
      y,
      value: String(index + 1),
      fill: item.accent === "red" ? C.red : C.deepBlue,
    });
    addTextShape(slide, {
      name: `compound-process-gate-title-${index + 1}`,
      x: right.x + 68,
      y,
      w: right.w - 76,
      h: 34,
      text: item.label,
      fontSize: 21,
      color: item.accent === "red" ? C.red : C.navy,
      bold: true,
    });
    addTextShape(slide, {
      name: `compound-process-gate-body-${index + 1}`,
      x: right.x + 68,
      y: y + 42,
      w: right.w - 76,
      h: 60,
      text: `${item.action}\n${item.rationale}`,
      fontSize: 15,
      fontFit: { minSize: 13, maxSize: 17 },
      color: C.ink,
      valign: "top",
    });
    if (index < decision.items.length - 1) {
      divider(slide, `compound-process-gate-divider-${index + 1}`, right.x, y + itemH - 8, right.w);
    }
  });
  addShape(slide, {
    name: "compound-process-conclusion",
    x: right.x,
    y: 824,
    w: right.w,
    h: 112,
    fill: C.navy,
    line: "none",
    text: decision.conclusion,
    fontSize: 17,
    fontFit: { minSize: 14, maxSize: 19 },
    color: C.white,
    bold: true,
    align: "center",
  });

  addSectionHeading(slide, {
    name: "compound-process-governance-heading",
    x: left.x,
    y: 824,
    w: left.w,
    text: governance.title,
  });
  const govGap = 12;
  const govW = (left.w - govGap * (governance.stages.length - 1)) / governance.stages.length;
  governance.stages.forEach((stage, index) => {
    addShape(slide, {
      name: `compound-process-governance-${index + 1}`,
      x: left.x + index * (govW + govGap),
      y: 872,
      w: govW,
      h: 64,
      fill: index === governance.stages.length - 1 ? C.paleBlue : C.faintBlue,
      line: "none",
      text: `${stage.title}\n${stage.detail}`,
      fontSize: 14,
      fontFit: { minSize: 12, maxSize: 16 },
      color: C.ink,
      bold: true,
      align: "center",
    });
  });
}

export function renderProcessFlowWithGovernance(slide, spec) {
  const variant = resolveLayoutVariant(spec, "process-flow-with-governance");
  if (variant === "swimlane") return renderProcessSwimlane(slide, spec);
  if (variant === "stage-gates") return renderProcessStageGates(slide, spec);
  return renderProcessGovernanceRail(slide, spec);
}

export function renderCapabilityMapWithEconomics(slide, spec) {
  const capabilities = component(spec, "capability-tree");
  const economics = component(spec, "economics-band");
  const decision = component(spec, "decision-summary");
  addSectionHeading(slide, { name: "compound-capability-heading", x: 54, y: 246, w: 1280, text: capabilities.title });
  addSectionHeading(slide, { name: "compound-capability-decision-heading", x: 1370, y: 246, w: 498, text: decision.title });
  const core = addShape(slide, {
    name: "compound-capability-core",
    x: 480,
    y: 318,
    w: 430,
    h: 155,
    fill: C.navy,
    line: C.navy,
    text: `${capabilities.coreTitle}\n${capabilities.coreBody}`,
    fontSize: 20,
    color: C.white,
    bold: true,
    align: "center",
  });
  const branchPositions = [
    { x: 54, y: 524, w: 390 },
    { x: 500, y: 524, w: 390 },
    { x: 946, y: 524, w: 388 },
  ];
  capabilities.branches.forEach((branch, index) => {
    const position = branchPositions[index];
    const branchShape = addShape(slide, { name: `compound-capability-branch-${index + 1}`, ...position, h: 198, fill: index === 1 ? C.paleBlue : C.faintBlue, line: "none", text: `${branch.title}\n\n顧客価値｜${branch.customer}\n提供価値｜${branch.value}\n優位性　｜${branch.moat}`, fontSize: 15, color: C.ink, bold: false, valign: "top", insets: { top: 16, right: 18, bottom: 12, left: 18 } });
    slide.shapes.connect(core, branchShape, { kind: "elbow", fromSide: "bottom", toSide: "top", line: { style: "solid", fill: C.blue, width: 2 }, tail: { type: "triangle", width: "sm", length: "sm" } });
  });

  decision.items.forEach((item, index) => {
    const y = 314 + index * 142;
    badge(slide, { name: `compound-capability-decision-badge-${index + 1}`, x: 1378, y, value: String(index + 1), fill: item.accent === "red" ? C.red : C.deepBlue });
    addTextShape(slide, { name: `compound-capability-decision-title-${index + 1}`, x: 1432, y, w: 422, h: 30, text: item.label, fontSize: 20, color: item.accent === "red" ? C.red : C.navy, bold: true });
    addTextShape(slide, { name: `compound-capability-decision-body-${index + 1}`, x: 1432, y: y + 37, w: 422, h: 82, text: `${item.action}\n${item.rationale}`, fontSize: 14, color: C.ink, valign: "top" });
    if (index < decision.items.length - 1) divider(slide, `compound-capability-decision-divider-${index + 1}`, 1370, y + 130, 498);
  });
  addShape(slide, { name: "compound-capability-conclusion", x: 1370, y: 742, w: 498, h: 72, fill: C.navy, line: "none", text: decision.conclusion, fontSize: 16, color: C.white, bold: true, align: "center" });

  addSectionHeading(slide, { name: "compound-economics-heading", x: 54, y: 752, w: 1280, text: economics.title });
  const econGap = 14;
  const econW = (1280 - econGap * (economics.items.length - 1)) / economics.items.length;
  economics.items.forEach((item, index) => {
    const x = 54 + index * (econW + econGap);
    addShape(slide, { name: `compound-economics-${index + 1}`, x, y: 810, w: econW, h: 106, fill: index === economics.items.length - 1 ? C.paleBlue : C.faintBlue, line: "none" });
    addTextShape(slide, { name: `compound-economics-value-${index + 1}`, x: x + 10, y: 826, w: econW - 20, h: 31, text: item.value, fontSize: 23, color: index === economics.items.length - 1 ? C.deepBlue : C.navy, bold: true, align: "center" });
    addTextShape(slide, { name: `compound-economics-label-${index + 1}`, x: x + 10, y: 862, w: econW - 20, h: 22, text: item.label, fontSize: 15, color: C.ink, bold: true, align: "center" });
    addTextShape(slide, { name: `compound-economics-role-${index + 1}`, x: x + 10, y: 886, w: econW - 20, h: 22, text: item.role, fontSize: 14, color: C.muted, align: "center" });
  });
}

export const compoundRenderers = {
  "evidence-bridge-with-drivers": renderEvidenceBridgeWithDrivers,
  "roadmap-with-execution-lanes": renderRoadmapWithExecutionLanes,
  "small-multiple-dashboard-with-insights": renderSmallMultipleDashboardWithInsights,
  "layered-architecture-with-learning-loop": renderLayeredArchitectureWithLearningLoop,
  "comparison-matrix-with-decision": renderComparisonMatrixWithDecision,
  "evidence-band-with-operating-levers": renderEvidenceBandWithOperatingLevers,
  "process-flow-with-governance": renderProcessFlowWithGovernance,
  "capability-map-with-economics": renderCapabilityMapWithEconomics,
};
