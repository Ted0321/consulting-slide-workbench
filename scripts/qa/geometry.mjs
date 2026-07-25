import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "../lib/runtime.mjs";

const DEFAULT_RULES = {
  relationshipLabelPatterns: [
    "(?:^|[-_])(?:edge|relationship|relation|connector|feedback)[-_]label(?:[-_]|$)",
  ],
  relationshipLabelNames: [],
  allowFilledLabels: [],
  ignoredContainerPatterns: [
    "(?:^|[-_])(?:zone|background)(?:[-_]|$)",
    "(?:^|[-_])(?:divider|footer-divider|summary-divider)(?:[-_]|$)",
  ],
  lineGeometries: [
    "line",
    "rightArrow",
    "leftArrow",
    "upArrow",
    "downArrow",
    "connector",
    "straightConnector1",
    "bentConnector2",
    "bentConnector3",
    "bentConnector4",
    "bentConnector5",
    "curvedConnector2",
    "curvedConnector3",
    "curvedConnector4",
    "curvedConnector5",
  ],
  collisionPadding: 1,
  boundaryTolerance: 0.75,
  repair: {
    gridStep: 4,
    maxMove: 40,
    slideMargin: 4,
    labelMargin: 3,
    lineGap: 3,
    minSegment: 4,
    curveSamples: 48,
    curveHandleRatio: 0.35,
  },
};

function mergeRules(rules = {}) {
  return {
    ...DEFAULT_RULES,
    ...rules,
    relationshipLabelPatterns: rules.relationshipLabelPatterns ?? DEFAULT_RULES.relationshipLabelPatterns,
    relationshipLabelNames: rules.relationshipLabelNames ?? DEFAULT_RULES.relationshipLabelNames,
    allowFilledLabels: rules.allowFilledLabels ?? DEFAULT_RULES.allowFilledLabels,
    ignoredContainerPatterns: rules.ignoredContainerPatterns ?? DEFAULT_RULES.ignoredContainerPatterns,
    lineGeometries: rules.lineGeometries ?? DEFAULT_RULES.lineGeometries,
    repair: { ...DEFAULT_RULES.repair, ...(rules.repair ?? {}) },
  };
}

function compilePatterns(values) {
  return values.map((value) => new RegExp(value, "i"));
}

export function boxOf(element) {
  const [x = 0, y = 0, width = 0, height = 0] = element.bbox ?? [];
  return { x, y, width, height, right: x + width, bottom: y + height };
}

function isVisibleFill(element) {
  const value = element.fillColor ?? element.fill;
  return Boolean(value && String(value).toLowerCase() !== "none" && String(value).toLowerCase() !== "transparent");
}

function estimatedGlyphWidth(character, fontSize) {
  if (/\s/u.test(character)) return fontSize * 0.33;
  if (/[\x00-\x7F]/u.test(character)) {
    if (/[A-Z]/u.test(character)) return fontSize * 0.64;
    if (/[a-z0-9]/u.test(character)) return fontSize * 0.56;
    return fontSize * 0.48;
  }
  return fontSize;
}

export function estimateTextInkBox(element) {
  const box = boxOf(element);
  const paragraphs = Array.isArray(element.paragraphs) ? element.paragraphs : [];
  const style = paragraphs[0]?.resolvedTextStyle ?? element.resolvedTextStyle ?? {};
  const fontSize = Number(style.fontSize ?? element.resolvedFontSize ?? 12);
  const lines = String(element.text ?? element.textPreview ?? "").split(/\r?\n/u);
  const widths = lines.map((line) => Array.from(line).reduce((sum, char) => sum + estimatedGlyphWidth(char, fontSize), 0));
  const estimatedWidth = Math.min(box.width, Math.max(1, ...widths));
  const estimatedHeight = Math.min(box.height, Math.max(fontSize * 1.25, lines.length * fontSize * 1.25));
  const alignment = String(style.alignment ?? element.resolvedTextStyle?.alignment ?? "left").toLowerCase();
  const vertical = String(element.resolvedTextStyle?.verticalAlignment ?? style.verticalAlignment ?? "top").toLowerCase();
  const insets = element.resolvedTextStyle?.insets ?? {};
  const leftInset = Number(insets.left ?? 0);
  const rightInset = Number(insets.right ?? 0);
  const topInset = Number(insets.top ?? 0);
  const bottomInset = Number(insets.bottom ?? 0);
  const usableLeft = box.x + leftInset;
  const usableRight = box.right - rightInset;
  const usableTop = box.y + topInset;
  const usableBottom = box.bottom - bottomInset;
  let x = usableLeft;
  if (alignment === "center") x = (usableLeft + usableRight - estimatedWidth) / 2;
  if (alignment === "right") x = usableRight - estimatedWidth;
  let y = usableTop;
  if (vertical === "middle" || vertical === "center") y = (usableTop + usableBottom - estimatedHeight) / 2;
  if (vertical === "bottom") y = usableBottom - estimatedHeight;
  return {
    x,
    y,
    width: estimatedWidth,
    height: estimatedHeight,
    right: x + estimatedWidth,
    bottom: y + estimatedHeight,
  };
}

export function intersects(a, b, padding = 0) {
  return a.x < b.right + padding && a.right > b.x - padding && a.y < b.bottom + padding && a.bottom > b.y - padding;
}

export function paddedLineBox(element, padding) {
  const box = boxOf(element);
  const half = Math.max(Number(element.lineWidth ?? 0) / 2, padding);
  return {
    x: box.x - half,
    y: box.y - half,
    width: Math.max(box.width, 0) + half * 2,
    height: Math.max(box.height, 0) + half * 2,
    right: box.right + half,
    bottom: box.bottom + half,
  };
}

function point(x, y) {
  return { x: Number(x), y: Number(y) };
}

function rotatePoint(value, center, degrees) {
  if (!degrees) return value;
  const radians = degrees * Math.PI / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  const dx = value.x - center.x;
  const dy = value.y - center.y;
  return point(center.x + dx * cosine - dy * sine, center.y + dx * sine + dy * cosine);
}

function connectorSite(box, index) {
  const sites = [
    { point: point(box.x + box.width / 2, box.y), side: "top" },
    { point: point(box.x, box.y + box.height / 2), side: "left" },
    { point: point(box.x + box.width / 2, box.bottom), side: "bottom" },
    { point: point(box.right, box.y + box.height / 2), side: "right" },
  ];
  return sites[Math.abs(Number(index ?? 0)) % sites.length];
}

function sideVector(side) {
  if (side === "left") return point(-1, 0);
  if (side === "right") return point(1, 0);
  if (side === "top") return point(0, -1);
  return point(0, 1);
}

function samePoint(a, b, tolerance = 0.01) {
  return Math.abs(a.x - b.x) <= tolerance && Math.abs(a.y - b.y) <= tolerance;
}

function simplifyPoints(points) {
  const deduped = points.filter((value, index) => index === 0 || !samePoint(value, points[index - 1]));
  return deduped.filter((value, index) => {
    if (index === 0 || index === deduped.length - 1) return true;
    const previous = deduped[index - 1];
    const next = deduped[index + 1];
    const collinearX = Math.abs(previous.x - value.x) < 0.01 && Math.abs(value.x - next.x) < 0.01;
    const collinearY = Math.abs(previous.y - value.y) < 0.01 && Math.abs(value.y - next.y) < 0.01;
    return !(collinearX || collinearY);
  });
}

function routeBentConnector(element) {
  const from = element.connectorEndpoints?.from;
  const to = element.connectorEndpoints?.to;
  if (!from?.point || !to?.point) return null;
  const start = point(from.point.x, from.point.y);
  const end = point(to.point.x, to.point.y);
  const span = Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y));
  const stub = Math.max(12, Math.min(32, span / 6));
  const fromVector = sideVector(from.side);
  const toVector = sideVector(to.side);
  const startStub = point(start.x + fromVector.x * stub, start.y + fromVector.y * stub);
  const endStub = point(end.x + toVector.x * stub, end.y + toVector.y * stub);
  const fromHorizontal = fromVector.x !== 0;
  const toHorizontal = toVector.x !== 0;
  const points = [start, startStub];
  if (fromHorizontal !== toHorizontal) {
    points.push(fromHorizontal
      ? point(startStub.x, endStub.y)
      : point(endStub.x, startStub.y));
  } else if (fromHorizontal) {
    const middleX = (startStub.x + endStub.x) / 2;
    points.push(point(middleX, startStub.y), point(middleX, endStub.y));
  } else {
    const middleY = (startStub.y + endStub.y) / 2;
    points.push(point(startStub.x, middleY), point(endStub.x, middleY));
  }
  points.push(endStub, end);
  return simplifyPoints(points);
}

function parseAdjustment(element, name, fallback) {
  const adjustment = (element.adjustmentList ?? []).find((value) => String(value.name ?? "") === name);
  const match = String(adjustment?.formula ?? "").match(/(?:val\s+)?(-?\d+(?:\.\d+)?)/iu);
  return match ? Number(match[1]) / 100000 : fallback;
}

function transformLocalPoint(value, position) {
  const width = Number(position.width ?? 0);
  const height = Number(position.height ?? 0);
  let transformed = point(position.horizontalFlip ? width - value.x : value.x, position.verticalFlip ? height - value.y : value.y);
  const center = point(width / 2, height / 2);
  transformed = rotatePoint(transformed, center, Number(position.rotation ?? 0));
  return point(transformed.x + Number(position.left ?? 0), transformed.y + Number(position.top ?? 0));
}

function cubicPoint(start, control1, control2, end, ratio) {
  const inverse = 1 - ratio;
  return point(
    inverse ** 3 * start.x + 3 * inverse ** 2 * ratio * control1.x + 3 * inverse * ratio ** 2 * control2.x + ratio ** 3 * end.x,
    inverse ** 3 * start.y + 3 * inverse ** 2 * ratio * control1.y + 3 * inverse * ratio ** 2 * control2.y + ratio ** 3 * end.y,
  );
}

function pointDistance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function sampleCubic(start, control1, control2, end, samples) {
  return Array.from({ length: samples + 1 }, (_, index) => cubicPoint(start, control1, control2, end, index / samples));
}

function routePresetCurvedConnector3(element, options) {
  const position = element.position;
  if (!position || !Number(position.width) || !Number(position.height)) return null;
  const width = Number(position.width);
  const height = Number(position.height);
  const adjustment = Math.max(0, Math.min(1, parseAdjustment(element, "adj1", Number(options.curveHandleRatio ?? 0.35))));
  const local = {
    start: point(0, 0),
    control1: point(width * adjustment, 0),
    control2: point(width, height * adjustment),
    end: point(width, height),
  };
  let values = Object.fromEntries(Object.entries(local).map(([key, value]) => [key, transformLocalPoint(value, position)]));
  const from = element.connectorEndpoints?.from?.point;
  const to = element.connectorEndpoints?.to?.point;
  if (from && to && pointDistance(values.end, from) + pointDistance(values.start, to) < pointDistance(values.start, from) + pointDistance(values.end, to)) {
    values = { start: values.end, control1: values.control2, control2: values.control1, end: values.start };
  }
  return sampleCubic(values.start, values.control1, values.control2, values.end, Math.max(12, Number(options.curveSamples ?? 48)));
}

function routeGenericCurve(element, options) {
  const from = element.connectorEndpoints?.from;
  const to = element.connectorEndpoints?.to;
  if (!from?.point || !to?.point) return null;
  const start = point(from.point.x, from.point.y);
  const end = point(to.point.x, to.point.y);
  const distance = pointDistance(start, end);
  const handle = Math.max(24, Math.min(distance / 2, distance * Number(options.curveHandleRatio ?? 0.35)));
  const fromVector = sideVector(from.side);
  const toVector = sideVector(to.side);
  const control1 = point(start.x + fromVector.x * handle, start.y + fromVector.y * handle);
  const control2 = point(end.x + toVector.x * handle, end.y + toVector.y * handle);
  return sampleCubic(start, control1, control2, end, Math.max(12, Number(options.curveSamples ?? 48)));
}

function routeCurvedConnector(element, options = {}) {
  const geometry = String(element.geometry ?? "").toLowerCase();
  if (geometry === "curvedconnector3") {
    const preset = routePresetCurvedConnector3(element, options);
    if (preset) return preset;
  }
  return routeGenericCurve(element, options);
}

export function linePathPoints(element, options = {}) {
  if (Array.isArray(element.pathPoints) && element.pathPoints.length >= 2) {
    return element.pathPoints.map((value) => point(value.x ?? value[0], value.y ?? value[1]));
  }
  const geometry = String(element.geometry ?? "line").toLowerCase();
  if (geometry.startsWith("curvedconnector")) {
    const routed = routeCurvedConnector(element, options);
    if (routed) return routed;
  }
  if (geometry.startsWith("bentconnector") || geometry === "connector") {
    const routed = routeBentConnector(element);
    if (routed) return routed;
  }
  const raw = element.position ?? {};
  const box = boxOf(element);
  const left = Number(raw.left ?? box.x);
  const top = Number(raw.top ?? box.y);
  const width = Number(raw.width ?? box.width);
  const height = Number(raw.height ?? box.height);
  const right = left + width;
  const bottom = top + height;
  let start;
  let end;
  if (geometry === "rightarrow") {
    start = point(left, top + height / 2);
    end = point(right, top + height / 2);
  } else if (geometry === "leftarrow") {
    start = point(right, top + height / 2);
    end = point(left, top + height / 2);
  } else if (geometry === "downarrow") {
    start = point(left + width / 2, top);
    end = point(left + width / 2, bottom);
  } else if (geometry === "uparrow") {
    start = point(left + width / 2, bottom);
    end = point(left + width / 2, top);
  } else {
    start = point(raw.horizontalFlip ? right : left, raw.verticalFlip ? bottom : top);
    end = point(raw.horizontalFlip ? left : right, raw.verticalFlip ? top : bottom);
  }
  const rotation = Number(raw.rotation ?? 0);
  const center = point(left + width / 2, top + height / 2);
  return [rotatePoint(start, center, rotation), rotatePoint(end, center, rotation)];
}

function segmentLength(start, end) {
  return Math.hypot(end.x - start.x, end.y - start.y);
}

function segmentAt(start, end, ratio) {
  return point(start.x + (end.x - start.x) * ratio, start.y + (end.y - start.y) * ratio);
}

function clipSegmentToBox(start, end, box) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  let enter = 0;
  let exit = 1;
  for (const [p, q] of [
    [-dx, start.x - box.x],
    [dx, box.right - start.x],
    [-dy, start.y - box.y],
    [dy, box.bottom - start.y],
  ]) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return null;
      continue;
    }
    const ratio = q / p;
    if (p < 0) enter = Math.max(enter, ratio);
    else exit = Math.min(exit, ratio);
    if (enter > exit) return null;
  }
  return [enter, exit];
}

function expandedBox(box, padding) {
  return {
    x: box.x - padding,
    y: box.y - padding,
    right: box.right + padding,
    bottom: box.bottom + padding,
  };
}

export function lineIntersectsBox(element, box, padding = 0, options = {}) {
  const target = expandedBox(box, Math.max(padding, Number(element.lineWidth ?? 0) / 2));
  const points = linePathPoints(element, options);
  for (let index = 0; index < points.length - 1; index += 1) {
    if (clipSegmentToBox(points[index], points[index + 1], target)) return true;
  }
  return false;
}

export function enrichLayoutGeometry(layout, resolveShape) {
  const elements = layout.elements ?? [];
  const byId = new Map(elements.map((element) => [String(element.id ?? ""), element]));
  for (const element of elements) {
    if (!element.aid) continue;
    try {
      const shape = resolveShape(element.aid);
      if (shape?.data?.id && String(shape.data.id) !== String(element.id ?? "")) continue;
      if (shape?.position) {
        const position = shape.position;
        element.position = {
          left: Number(position.left ?? element.bbox?.[0] ?? 0),
          top: Number(position.top ?? element.bbox?.[1] ?? 0),
          width: Number(position.width ?? element.bbox?.[2] ?? 0),
          height: Number(position.height ?? element.bbox?.[3] ?? 0),
          ...(position.rotation ? { rotation: Number(position.rotation) } : {}),
          ...(position.horizontalFlip ? { horizontalFlip: true } : {}),
          ...(position.verticalFlip ? { verticalFlip: true } : {}),
        };
      }
      if (!shape?.connector) continue;
      element.connector = { ...shape.connector };
      element.connectorHead = shape.connectorHead ? { ...shape.connectorHead } : null;
      element.connectorTail = shape.connectorTail ? { ...shape.connectorTail } : null;
      element.adjustmentList = (shape.data?.shape?.adjustmentList ?? []).map((value) => ({ ...value }));
      const fromElement = byId.get(String(shape.connector.fromElementId ?? ""));
      const toElement = byId.get(String(shape.connector.toElementId ?? ""));
      if (!fromElement || !toElement) continue;
      element.connectorEndpoints = {
        from: connectorSite(boxOf(fromElement), shape.connector.fromIdx),
        to: connectorSite(boxOf(toElement), shape.connector.toIdx),
      };
    } catch {
      // Imported shapes without a resolvable facade keep their layout-only geometry.
    }
  }
  return layout;
}

export function crossesContainerBoundary(ink, container, tolerance) {
  const box = boxOf(container);
  const overlapY = Math.min(ink.bottom, box.bottom) - Math.max(ink.y, box.y);
  const overlapX = Math.min(ink.right, box.right) - Math.max(ink.x, box.x);
  const crossesLeft = ink.x + tolerance < box.x && ink.right - tolerance > box.x && overlapY > tolerance;
  const crossesRight = ink.x + tolerance < box.right && ink.right - tolerance > box.right && overlapY > tolerance;
  const crossesTop = ink.y + tolerance < box.y && ink.bottom - tolerance > box.y && overlapX > tolerance;
  const crossesBottom = ink.y + tolerance < box.bottom && ink.bottom - tolerance > box.bottom && overlapX > tolerance;
  return crossesLeft || crossesRight || crossesTop || crossesBottom;
}

function contains(outer, inner, tolerance = 0) {
  return inner.x >= outer.x - tolerance
    && inner.y >= outer.y - tolerance
    && inner.right <= outer.right + tolerance
    && inner.bottom <= outer.bottom + tolerance;
}

function intersectionArea(a, b) {
  const width = Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x));
  const height = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y));
  return width * height;
}

function layoutContext(layout, suppliedRules = {}) {
  const rules = mergeRules(suppliedRules);
  const elements = Array.isArray(layout.elements)
    ? layout.elements
    : (Array.isArray(layout.slides) ? layout.slides.flatMap((slide) => slide.elements ?? []) : []);
  const labelPatterns = compilePatterns(rules.relationshipLabelPatterns);
  const ignoredContainerPatterns = compilePatterns(rules.ignoredContainerPatterns);
  const explicitLabels = new Set(rules.relationshipLabelNames);
  const lineGeometries = new Set(rules.lineGeometries.map((value) => String(value).toLowerCase()));
  const labels = elements.filter((element) => {
    const name = String(element.name ?? "");
    return Boolean(element.text) && (explicitLabels.has(name) || labelPatterns.some((pattern) => pattern.test(name)));
  });
  const lines = elements.filter((element) => {
    if (String(element.name ?? "").includes("__auto-source-hidden-")) return false;
    return lineGeometries.has(String(element.geometry ?? "").toLowerCase()) && Number(element.lineWidth ?? 1) > 0;
  });
  const containers = elements.filter((element) => {
    if (element.kind !== "shape" || lines.includes(element) || labels.includes(element)) return false;
    const name = String(element.name ?? "");
    if (ignoredContainerPatterns.some((pattern) => pattern.test(name))) return false;
    const box = boxOf(element);
    return box.width > 0 && box.height > 0;
  });
  return { rules, elements, labels, lines, containers };
}

function movedElement(element, x, y) {
  const box = boxOf(element);
  return { ...element, bbox: [x, y, box.width, box.height] };
}

export function findSafeLabelPosition(layout, labelName, suppliedRules = {}, options = {}) {
  const { rules, labels, lines, containers } = layoutContext(layout, suppliedRules);
  const label = labels.find((element) => String(element.name ?? "") === labelName);
  if (!label) return null;
  const original = boxOf(label);
  const frame = layout.slide?.frame ?? { left: 0, top: 0, width: 1280, height: 720 };
  const slideBox = {
    x: Number(frame.left ?? 0),
    y: Number(frame.top ?? 0),
    width: Number(frame.width ?? 1280),
    height: Number(frame.height ?? 720),
    right: Number(frame.left ?? 0) + Number(frame.width ?? 1280),
    bottom: Number(frame.top ?? 0) + Number(frame.height ?? 720),
  };
  const originalMembership = new Set(containers.filter((container) => contains(boxOf(container), original, 0.5)).map((container) => container.name));
  const step = Number(rules.repair.gridStep);
  const maxMove = Number(rules.repair.maxMove);
  const preferredLine = options.preferredLineName
    ? lines.find((line) => String(line.name ?? "") === String(options.preferredLineName))
    : null;
  const preferredBox = preferredLine ? boxOf(preferredLine) : null;
  const prefersHorizontalMove = preferredBox ? preferredBox.height > preferredBox.width : false;
  const offsets = [];
  for (let distance = step; distance <= maxMove; distance += step) {
    const verticalMoves = [[0, -distance], [0, distance]];
    const horizontalMoves = [[-distance, 0], [distance, 0]];
    offsets.push(
      ...(prefersHorizontalMove ? horizontalMoves : verticalMoves),
      ...(prefersHorizontalMove ? verticalMoves : horizontalMoves),
      [-distance, -distance],
      [distance, -distance],
      [-distance, distance],
      [distance, distance],
    );
  }
  for (const [dx, dy] of offsets) {
    const candidate = movedElement(label, original.x + dx, original.y + dy);
    const candidateBox = boxOf(candidate);
    const ink = estimateTextInkBox(candidate);
    const margin = Number(rules.repair.slideMargin);
    if (!contains({ x: slideBox.x + margin, y: slideBox.y + margin, right: slideBox.right - margin, bottom: slideBox.bottom - margin }, candidateBox)) continue;
    if (lines.some((line) => lineIntersectsBox(line, ink, Number(rules.collisionPadding), rules.repair))) continue;
    if (containers.some((container) => crossesContainerBoundary(ink, container, Number(rules.boundaryTolerance)))) continue;
    if (labels.some((other) => other !== label && intersects(candidateBox, boxOf(other), Number(rules.repair.labelMargin)))) continue;
    const overlapsForeignContainer = containers.some((container) => {
      if (originalMembership.has(container.name) && contains(boxOf(container), candidateBox, 0.5)) return false;
      return intersectionArea(candidateBox, boxOf(container)) > 1;
    });
    if (overlapsForeignContainer) continue;
    return {
      label: labelName,
      from: [original.x, original.y, original.width, original.height],
      to: [candidateBox.x, candidateBox.y, candidateBox.width, candidateBox.height],
      offset: [dx, dy],
      estimatedTextInkBox: [ink.x, ink.y, ink.width, ink.height].map((value) => Number(value.toFixed(2))),
    };
  }
  return null;
}

export function planLineSplit(line, label, suppliedRules = {}) {
  const rules = mergeRules(suppliedRules);
  const ink = estimateTextInkBox(label);
  const gap = Number(rules.repair.lineGap)
    + Math.max(Number(rules.collisionPadding), Number(line.lineWidth ?? 0) / 2)
    + 0.75;
  const minSegment = Number(rules.repair.minSegment);
  const points = linePathPoints(line, rules.repair);
  const lineBox = boxOf(line);
  const axisAligned = points.length === 2
    && (Math.abs(points[0].x - points[1].x) < 0.01 || Math.abs(points[0].y - points[1].y) < 0.01);
  const horizontal = lineBox.width >= lineBox.height;
  if (!axisAligned) {
    const fragments = [];
    const gaps = [];
    const target = expandedBox(ink, gap);
    let intersected = false;
    for (let index = 0; index < points.length - 1; index += 1) {
      const start = points[index];
      const end = points[index + 1];
      const length = segmentLength(start, end);
      const clipped = clipSegmentToBox(start, end, target);
      if (!clipped) {
        if (length >= minSegment) fragments.push([start.x, start.y, end.x, end.y]);
        continue;
      }
      intersected = true;
      const [enter, exit] = clipped;
      const beforeEnd = segmentAt(start, end, enter);
      const afterStart = segmentAt(start, end, exit);
      if (segmentLength(start, beforeEnd) >= minSegment) fragments.push([start.x, start.y, beforeEnd.x, beforeEnd.y]);
      if (segmentLength(afterStart, end) >= minSegment) fragments.push([afterStart.x, afterStart.y, end.x, end.y]);
      gaps.push([beforeEnd.x, beforeEnd.y, afterStart.x, afterStart.y]);
    }
    if (!intersected || fragments.length === 0) return null;
    const geometry = String(line.geometry ?? "").toLowerCase();
    const fragmentPaths = [];
    for (const fragment of fragments) {
      const start = point(fragment[0], fragment[1]);
      const end = point(fragment[2], fragment[3]);
      const current = fragmentPaths.at(-1);
      if (current && samePoint(current.at(-1), start)) current.push(end);
      else fragmentPaths.push([start, end]);
    }
    return {
      orientation: geometry.startsWith("curvedconnector") ? "curve" : (points.length > 2 ? "elbow" : "diagonal"),
      fragments,
      fragmentPaths: fragmentPaths.map((values) => values.map((value) => [value.x, value.y])),
      gaps,
      pathPoints: points.map((value) => [value.x, value.y]),
    };
  }
  if (horizontal) {
    const cutStart = Math.max(lineBox.x, ink.x - gap);
    const cutEnd = Math.min(lineBox.right, ink.right + gap);
    const beforeLength = cutStart - lineBox.x;
    const afterLength = lineBox.right - cutEnd;
    if (beforeLength < minSegment && afterLength < minSegment) return null;
    return {
      orientation: "horizontal",
      before: beforeLength >= minSegment ? [lineBox.x, lineBox.y, beforeLength, lineBox.height] : null,
      after: afterLength >= minSegment ? [cutEnd, lineBox.y, afterLength, lineBox.height] : null,
      gap: [cutStart, cutEnd],
    };
  }
  const cutStart = Math.max(lineBox.y, ink.y - gap);
  const cutEnd = Math.min(lineBox.bottom, ink.bottom + gap);
  const beforeLength = cutStart - lineBox.y;
  const afterLength = lineBox.bottom - cutEnd;
  if (beforeLength < minSegment && afterLength < minSegment) return null;
  return {
    orientation: "vertical",
    before: beforeLength >= minSegment ? [lineBox.x, lineBox.y, lineBox.width, beforeLength] : null,
    after: afterLength >= minSegment ? [lineBox.x, cutEnd, lineBox.width, afterLength] : null,
    gap: [cutStart, cutEnd],
  };
}

export function planArrowShift(line, label, suppliedRules = {}, frame = { left: 0, top: 0, width: 1280, height: 720 }) {
  const rules = mergeRules(suppliedRules);
  const geometry = String(line.geometry ?? "");
  if (!["rightArrow", "leftArrow", "upArrow", "downArrow"].includes(geometry)) return null;
  const lineBox = boxOf(line);
  const ink = estimateTextInkBox(label);
  const gap = Number(rules.repair.lineGap);
  const slideBox = {
    x: Number(frame.left ?? 0),
    y: Number(frame.top ?? 0),
    right: Number(frame.left ?? 0) + Number(frame.width ?? 1280),
    bottom: Number(frame.top ?? 0) + Number(frame.height ?? 720),
  };
  let x = lineBox.x;
  let y = lineBox.y;
  if (geometry === "rightArrow") x = ink.x - gap - lineBox.width;
  if (geometry === "leftArrow") x = ink.right + gap;
  if (geometry === "downArrow") y = ink.y - gap - lineBox.height;
  if (geometry === "upArrow") y = ink.bottom + gap;
  const shifted = { x, y, width: lineBox.width, height: lineBox.height, right: x + lineBox.width, bottom: y + lineBox.height };
  if (!contains(slideBox, shifted, 0)) return null;
  if (intersects(shifted, ink, Number(rules.collisionPadding))) return null;
  return {
    line: String(line.name ?? line.id ?? "unnamed-line"),
    from: [lineBox.x, lineBox.y, lineBox.width, lineBox.height],
    to: [shifted.x, shifted.y, shifted.width, shifted.height],
  };
}

function uniqueFindings(findings) {
  const seen = new Set();
  return findings.filter((finding) => {
    const key = [finding.code, finding.label, finding.other ?? ""].join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function analyzeSlideLayout(layout, suppliedRules = {}, slideNumber = 1) {
  const { rules, elements, labels, lines, containers } = layoutContext(layout, suppliedRules);
  const allowedFilled = new Set(rules.allowFilledLabels);
  const findings = [];
  const decisions = [];

  for (const label of labels) {
    const labelName = String(label.name ?? label.id ?? "unnamed-label");
    const ink = estimateTextInkBox(label);
    const filled = isVisibleFill(label);
    decisions.push({
      label: labelName,
      role: "relationship-label",
      recommendedSurface: allowedFilled.has(labelName) ? "minimal-knockout" : "transparent",
      actualSurface: filled ? "filled" : "transparent",
      bbox: label.bbox,
      estimatedTextInkBox: [ink.x, ink.y, ink.width, ink.height].map((value) => Number(value.toFixed(2))),
    });
    if (filled && !allowedFilled.has(labelName)) {
      findings.push({
        severity: "error",
        code: "RELATION_LABEL_FILLED",
        slide: slideNumber,
        label: labelName,
        message: "関係ラベルに背景塗りがあります。原則として塗りなし・枠線なしにしてください。",
        suggestion: "まず余白へ移動し、必要なら線を分割してください。ノックアウト面は例外登録した場合だけ許可します。",
      });
    }
    for (const line of lines) {
      if (!lineIntersectsBox(line, ink, Number(rules.collisionPadding), rules.repair)) continue;
      findings.push({
        severity: "error",
        code: "LINE_INTERSECTS_LABEL_TEXT",
        slide: slideNumber,
        label: labelName,
        other: String(line.name ?? line.id ?? "unnamed-line"),
        message: "線または矢印が関係ラベルの推定文字領域を横切っています。",
        suggestion: "ラベルを移動するか、文字領域の前後で線を分割してください。",
      });
    }
    for (const container of containers) {
      if (!crossesContainerBoundary(ink, container, Number(rules.boundaryTolerance))) continue;
      findings.push({
        severity: "warning",
        code: "LABEL_CROSSES_CONTAINER_EDGE",
        slide: slideNumber,
        label: labelName,
        other: String(container.name ?? container.id ?? "unnamed-container"),
        message: "関係ラベルの推定文字領域が前景ボックスの境界をまたいでいます。",
        suggestion: "文字を同一背景内へ移動し、別要素との位置ずれに見えないか確認してください。",
      });
    }
  }

  const deduped = uniqueFindings(findings);
  return {
    slide: slideNumber,
    summary: {
      relationshipLabels: labels.length,
      lineLikeElements: lines.length,
      errors: deduped.filter((finding) => finding.severity === "error").length,
      warnings: deduped.filter((finding) => finding.severity === "warning").length,
    },
    decisions,
    findings: deduped,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.layout) throw new Error("Usage: geometry.mjs --layout <layout.json> [--rules <rules.json>] [--out <report.json>] [--strict]");
  const layoutPath = path.resolve(String(args.layout));
  const rules = args.rules ? JSON.parse(await fs.readFile(path.resolve(String(args.rules)), "utf8")) : {};
  const layout = JSON.parse(await fs.readFile(layoutPath, "utf8"));
  const report = analyzeSlideLayout(layout, rules, Number(args.slide ?? 1));
  const output = `${JSON.stringify(report, null, 2)}\n`;
  if (args.out) await fs.writeFile(path.resolve(String(args.out)), output, "utf8");
  process.stdout.write(output);
  if (args.strict && (report.summary.errors > 0 || report.summary.warnings > 0)) process.exitCode = 2;
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
