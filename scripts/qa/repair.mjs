import fs from "node:fs/promises";
import path from "node:path";
import { loadArtifactTool, parseArgs, writeBlob } from "../lib/runtime.mjs";
import {
  analyzeSlideLayout,
  boxOf,
  enrichLayoutGeometry,
  findSafeLabelPosition,
  planArrowShift,
  planLineSplit,
} from "./geometry.mjs";

function elementByName(layout, name) {
  return (layout.elements ?? []).find((element) => String(element.name ?? "") === name);
}

function positionFromBox(box) {
  return { left: box[0], top: box[1], width: box[2], height: box[3] };
}

function lineStyleFromElement(element) {
  return {
    style: String(element.lineStyle ?? "solid"),
    fill: element.lineColor ?? element.fillColor ?? "#667586",
    width: Number(element.lineWidth ?? 1.5),
  };
}

function addPlainSegment(slide, lineElement, box, name) {
  const [x, y, width, height] = box;
  const horizontal = width >= height;
  const position = horizontal
    ? { left: x, top: y + height / 2, width, height: 0 }
    : { left: x + width / 2, top: y, width: 0, height };
  return slide.shapes.add({
    geometry: "line",
    name,
    position,
    fill: "none",
    line: lineStyleFromElement(lineElement),
  });
}

function addAngledSegment(slide, lineElement, segment, name) {
  const [x1, y1, x2, y2] = segment;
  return slide.shapes.add({
    geometry: "line",
    name,
    position: {
      left: Math.min(x1, x2),
      top: Math.min(y1, y2),
      width: Math.abs(x2 - x1),
      height: Math.abs(y2 - y1),
      horizontalFlip: x2 < x1,
      verticalFlip: y2 < y1,
    },
    fill: "none",
    line: lineStyleFromElement(lineElement),
  });
}

function addArrowMarker(slide, lineElement, tip, adjacent, name) {
  const dx = tip.x - adjacent.x;
  const dy = tip.y - adjacent.y;
  const magnitude = Math.hypot(dx, dy);
  if (magnitude < 0.01) return null;
  const ux = dx / magnitude;
  const uy = dy / magnitude;
  const px = -uy;
  const py = ux;
  const lineWidth = Number(lineElement.lineWidth ?? 1.5);
  const length = Math.max(8, lineWidth * 4);
  const width = Math.max(6, lineWidth * 3);
  const base = { x: tip.x - ux * length, y: tip.y - uy * length };
  const vertices = [
    tip,
    { x: base.x + px * width / 2, y: base.y + py * width / 2 },
    { x: base.x - px * width / 2, y: base.y - py * width / 2 },
  ];
  const left = Math.min(...vertices.map((value) => value.x));
  const top = Math.min(...vertices.map((value) => value.y));
  const right = Math.max(...vertices.map((value) => value.x));
  const bottom = Math.max(...vertices.map((value) => value.y));
  return slide.shapes.add({
    geometry: "custom",
    name,
    position: { left, top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) },
    fill: lineElement.lineColor ?? lineElement.fillColor ?? "#667586",
    line: { style: "solid", fill: "none", width: 0 },
    customPaths: [{
      width: Math.max(1, right - left),
      height: Math.max(1, bottom - top),
      commands: [
        { moveTo: { x: vertices[0].x - left, y: vertices[0].y - top } },
        { lineTo: { x: vertices[1].x - left, y: vertices[1].y - top } },
        { lineTo: { x: vertices[2].x - left, y: vertices[2].y - top } },
        { close: {} },
      ],
    }],
  });
}

function applyLineSplit(presentation, slide, lineElement, split, counter) {
  if (!lineElement.aid) throw new Error(`Missing anchor id for line: ${lineElement.name}`);
  const target = presentation.resolve(lineElement.aid);
  const geometry = String(lineElement.geometry ?? "line");
  const before = split.before;
  const after = split.after;
  const splitName = `${lineElement.name ?? "line"}__auto-split-${counter}`;
  if (Array.isArray(split.fragments)) {
    target.line = { style: "solid", fill: "none", width: 0 };
    target.name = `${lineElement.name ?? "line"}__auto-source-hidden-${counter}`;
    for (const [index, fragment] of split.fragments.entries()) addAngledSegment(slide, lineElement, fragment, `${splitName}-${index + 1}`);
    const path = split.pathPoints ?? [];
    if (lineElement.connectorHead?.type && path.length >= 2) {
      addArrowMarker(slide, lineElement, { x: path[0][0], y: path[0][1] }, { x: path[1][0], y: path[1][1] }, `${splitName}-head`);
    }
    if (lineElement.connectorTail?.type && path.length >= 2) {
      const last = path.length - 1;
      addArrowMarker(slide, lineElement, { x: path[last][0], y: path[last][1] }, { x: path[last - 1][0], y: path[last - 1][1] }, `${splitName}-tail`);
    }
    return true;
  }
  if (geometry === "line") {
    const sourceBox = boxOf(lineElement);
    const isAxisAligned = sourceBox.width === 0 || sourceBox.height === 0;
    if (!isAxisAligned) return false;
    if (before) {
      target.position = positionFromBox(before);
      if (after) addPlainSegment(slide, lineElement, after, splitName);
    } else if (after) {
      target.position = positionFromBox(after);
    } else return false;
    return true;
  }
  if (geometry === "rightArrow" || geometry === "downArrow") {
    if (!after) return false;
    target.position = positionFromBox(after);
    if (before) addPlainSegment(slide, lineElement, before, splitName);
    return true;
  }
  if (geometry === "leftArrow" || geometry === "upArrow") {
    if (!before) return false;
    target.position = positionFromBox(before);
    if (after) addPlainSegment(slide, lineElement, after, splitName);
    return true;
  }
  return false;
}

async function exportLayout(slide, presentation) {
  const layout = JSON.parse(await (await slide.export({ format: "layout" })).text());
  return enrichLayoutGeometry(layout, (aid) => presentation.resolve(aid));
}

async function repairSlide({ presentation, slide, slideNumber, rules, maxActions, repairWarnings }) {
  const actions = [];
  const beforeLayout = await exportLayout(slide, presentation);
  const before = analyzeSlideLayout(beforeLayout, rules, slideNumber);
  let stalled = false;

  for (let iteration = 0; iteration < maxActions; iteration += 1) {
    const layout = await exportLayout(slide, presentation);
    const report = analyzeSlideLayout(layout, rules, slideNumber);
    const finding = report.findings.find((item) => item.severity === "error" || repairWarnings);
    if (!finding) break;
    const labelElement = elementByName(layout, finding.label);
    if (!labelElement?.aid) {
      stalled = true;
      actions.push({ type: "stalled", reason: "label-anchor-missing", finding });
      break;
    }
    if (finding.code === "RELATION_LABEL_FILLED") {
      const labelShape = presentation.resolve(labelElement.aid);
      labelShape.fill = "none";
      labelShape.line = { style: "solid", fill: "none", width: 0 };
      actions.push({ type: "clear-label-surface", slide: slideNumber, label: finding.label });
      continue;
    }
    if (finding.code === "LINE_INTERSECTS_LABEL_TEXT" || finding.code === "LABEL_CROSSES_CONTAINER_EDGE") {
      const move = findSafeLabelPosition(layout, finding.label, rules, { preferredLineName: finding.other });
      if (move) {
        const labelShape = presentation.resolve(labelElement.aid);
        labelShape.position = positionFromBox(move.to);
        actions.push({ type: "move-label", slide: slideNumber, label: finding.label, from: move.from, to: move.to, offset: move.offset, trigger: finding.code });
        continue;
      }
      if (finding.code === "LINE_INTERSECTS_LABEL_TEXT") {
        const lineElement = elementByName(layout, finding.other);
        const split = lineElement ? planLineSplit(lineElement, labelElement, rules) : null;
        if (lineElement && split && applyLineSplit(presentation, slide, lineElement, split, actions.length + 1)) {
          actions.push({ type: "split-line", slide: slideNumber, label: finding.label, line: finding.other, orientation: split.orientation, before: split.before, after: split.after, gap: split.gap, fragments: split.fragments, fragmentPaths: split.fragmentPaths, gaps: split.gaps });
          continue;
        }
        const arrowShift = lineElement ? planArrowShift(lineElement, labelElement, rules, layout.slide?.frame) : null;
        if (lineElement?.aid && arrowShift) {
          const lineShape = presentation.resolve(lineElement.aid);
          lineShape.position = positionFromBox(arrowShift.to);
          actions.push({ type: "move-line", slide: slideNumber, label: finding.label, line: finding.other, from: arrowShift.from, to: arrowShift.to });
          continue;
        }
      }
      stalled = true;
      actions.push({ type: "stalled", reason: "no-safe-move-or-split", finding });
      break;
    }
    stalled = true;
    actions.push({ type: "stalled", reason: "unsupported-finding", finding });
    break;
  }

  const afterLayout = await exportLayout(slide, presentation);
  const after = analyzeSlideLayout(afterLayout, rules, slideNumber);
  return { slide: slideNumber, before, after, actions, stalled };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.pptx || !args.output || !args.workspace) {
    throw new Error("Usage: repair.mjs --pptx <input.pptx> --output <repaired.pptx> --workspace <scratch> [--rules <rules.json>] [--max-actions 100] [--repair-warnings]");
  }
  const input = path.resolve(String(args.pptx));
  const output = path.resolve(String(args.output));
  const workspace = path.resolve(String(args.workspace));
  const beforeDir = path.join(workspace, "before");
  const afterDir = path.join(workspace, "after");
  await fs.mkdir(beforeDir, { recursive: true });
  await fs.mkdir(afterDir, { recursive: true });
  await fs.mkdir(path.dirname(output), { recursive: true });
  const rules = args.rules ? JSON.parse(await fs.readFile(path.resolve(String(args.rules)), "utf8")) : {};
  const { FileBlob, PresentationFile } = await loadArtifactTool();
  const presentation = await PresentationFile.importPptx(await FileBlob.load(input));
  const slides = Array.isArray(presentation.slides?.items)
    ? presentation.slides.items
    : Array.from({ length: presentation.slides.count }, (_, index) => presentation.slides.getItem(index));
  const reports = [];
  for (const [index, slide] of slides.entries()) {
    const stem = `slide-${String(index + 1).padStart(2, "0")}`;
    await writeBlob(path.join(beforeDir, `${stem}.png`), await presentation.export({ slide, format: "png", scale: 1.5 }));
    const report = await repairSlide({
      presentation,
      slide,
      slideNumber: index + 1,
      rules,
      maxActions: Number(args["max-actions"] ?? 100),
      repairWarnings: Boolean(args["repair-warnings"]),
    });
    reports.push(report);
    await writeBlob(path.join(afterDir, `${stem}.png`), await presentation.export({ slide, format: "png", scale: 1.5 }));
    await fs.writeFile(path.join(afterDir, `${stem}.layout.json`), `${JSON.stringify(await exportLayout(slide, presentation), null, 2)}\n`, "utf8");
  }
  const pptx = await PresentationFile.exportPptx(presentation);
  await pptx.save(output);
  const summary = {
    slides: slides.length,
    actions: reports.reduce((sum, report) => sum + report.actions.filter((action) => action.type !== "stalled").length, 0),
    movedLabels: reports.reduce((sum, report) => sum + report.actions.filter((action) => action.type === "move-label").length, 0),
    movedLines: reports.reduce((sum, report) => sum + report.actions.filter((action) => action.type === "move-line").length, 0),
    splitLines: reports.reduce((sum, report) => sum + report.actions.filter((action) => action.type === "split-line").length, 0),
    splitCurves: reports.reduce((sum, report) => sum + report.actions.filter((action) => action.type === "split-line" && action.orientation === "curve").length, 0),
    clearedSurfaces: reports.reduce((sum, report) => sum + report.actions.filter((action) => action.type === "clear-label-surface").length, 0),
    remainingErrors: reports.reduce((sum, report) => sum + report.after.summary.errors, 0),
    remainingWarnings: reports.reduce((sum, report) => sum + report.after.summary.warnings, 0),
    stalledSlides: reports.filter((report) => report.stalled).map((report) => report.slide),
    output,
  };
  await fs.writeFile(path.join(workspace, "repair-report.json"), `${JSON.stringify({ schema: "consulting-slide-repair/v1", input, output, summary, slides: reports }, null, 2)}\n`, "utf8");
  await fs.writeFile(path.join(workspace, "repair-summary.txt"), `${[
    `Input: ${input}`,
    `Output: ${output}`,
    `Slides: ${summary.slides}`,
    `Actions: ${summary.actions}`,
    `Moved labels: ${summary.movedLabels}`,
    `Moved lines: ${summary.movedLines}`,
    `Split lines: ${summary.splitLines}`,
    `Split curves: ${summary.splitCurves}`,
    `Cleared surfaces: ${summary.clearedSurfaces}`,
    `Remaining errors: ${summary.remainingErrors}`,
    `Remaining warnings: ${summary.remainingWarnings}`,
    `Stalled slides: ${summary.stalledSlides.join(", ") || "none"}`,
  ].join("\n")}\n`, "utf8");
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  if (summary.remainingErrors > 0 || summary.stalledSlides.length > 0) process.exitCode = 2;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
