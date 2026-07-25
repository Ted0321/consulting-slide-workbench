import assert from "node:assert/strict";
import test from "node:test";
import { findSafeLabelPosition, linePathPoints, planArrowShift, planLineSplit } from "../geometry.mjs";

function textLabel(bbox = [40, 40, 80, 20]) {
  return {
    kind: "shape",
    name: "edge-label-1",
    geometry: "rect",
    bbox,
    text: "評価結果",
    resolvedTextStyle: { alignment: "center", verticalAlignment: "middle", insets: { top: 0, right: 0, bottom: 0, left: 0 } },
    paragraphs: [{ resolvedTextStyle: { fontSize: 10, alignment: "center" } }],
  };
}

test("finds the nearest safe label position", () => {
  const layout = {
    slide: { frame: { left: 0, top: 0, width: 300, height: 200 } },
    elements: [
      textLabel(),
      { kind: "shape", name: "flow-line", geometry: "line", bbox: [80, 0, 0, 100], lineWidth: 1 },
    ],
  };
  const move = findSafeLabelPosition(layout, "edge-label-1", { repair: { gridStep: 4, maxMove: 40 } });
  assert.ok(move);
  assert.notDeepEqual(move.to.slice(0, 2), [40, 40]);
});

test("plans a gap around label text for a vertical line", () => {
  const line = { kind: "shape", name: "flow-line", geometry: "line", bbox: [80, 0, 0, 120], lineWidth: 1 };
  const split = planLineSplit(line, textLabel(), { repair: { lineGap: 3, minSegment: 4 } });
  assert.equal(split.orientation, "vertical");
  assert.ok(split.before[3] > 0);
  assert.ok(split.after[3] > 0);
  assert.ok(split.gap[1] > split.gap[0]);
});

test("allows a one-sided trim when text touches an arrow tail", () => {
  const arrow = { kind: "shape", name: "down-arrow", geometry: "downArrow", bbox: [80, 40, 8, 100], lineWidth: 1 };
  const split = planLineSplit(arrow, textLabel([40, 35, 80, 20]), { repair: { lineGap: 3, minSegment: 4 } });
  assert.equal(split.orientation, "vertical");
  assert.equal(split.before, null);
  assert.ok(split.after[3] > 0);
});

test("shifts a short arrow away when it cannot be split", () => {
  const arrow = { kind: "shape", name: "return-arrow", geometry: "rightArrow", bbox: [70, 45, 16, 8], lineWidth: 1 };
  const move = planArrowShift(arrow, textLabel([40, 40, 80, 20]), { repair: { lineGap: 3 } }, { left: 0, top: 0, width: 300, height: 200 });
  assert.ok(move);
  assert.ok(move.to[0] + move.to[2] < 60);
});

test("splits a diagonal line while preserving its angle", () => {
  const line = { kind: "shape", name: "diagonal", geometry: "line", bbox: [0, 0, 120, 120], lineWidth: 2 };
  const split = planLineSplit(line, textLabel([45, 45, 30, 20]), { repair: { lineGap: 3, minSegment: 4 } });
  assert.equal(split.orientation, "diagonal");
  assert.equal(split.fragments.length, 2);
  for (const [x1, y1, x2, y2] of split.fragments) {
    assert.ok(Math.abs((x2 - x1) - (y2 - y1)) < 0.01);
  }
});

test("reconstructs and splits an elbow connector route", () => {
  const connector = {
    kind: "shape",
    name: "elbow-flow",
    geometry: "bentConnector4",
    bbox: [300, 455, 610, 65],
    lineWidth: 3,
    connectorEndpoints: {
      from: { point: { x: 300, y: 455 }, side: "right" },
      to: { point: { x: 910, y: 520 }, side: "top" },
    },
  };
  const points = linePathPoints(connector);
  assert.ok(points.length >= 4);
  const split = planLineSplit(connector, textLabel([520, 475, 120, 30]), { repair: { lineGap: 3, minSegment: 4 } });
  assert.equal(split.orientation, "elbow");
  assert.ok(split.fragments.length >= 4);
  assert.ok(split.gaps.length >= 1);
});

test("samples and splits a curved connector while preserving both curve fragments", () => {
  const connector = {
    kind: "shape",
    name: "curved-flow",
    geometry: "curvedConnector3",
    bbox: [505, -40, 270, 680],
    position: { left: 505, top: -40, width: 270, height: 680, rotation: 90 },
    lineWidth: 3,
    adjustmentList: [{ name: "adj1", formula: "val 50000" }],
    connectorEndpoints: {
      from: { point: { x: 300, y: 435 }, side: "right" },
      to: { point: { x: 980, y: 165 }, side: "left" },
    },
  };
  const points = linePathPoints(connector, { curveSamples: 48 });
  assert.equal(points.length, 49);
  assert.ok(Math.abs(points[0].x - 300) < 0.01);
  assert.ok(Math.abs(points.at(-1).x - 980) < 0.01);
  const split = planLineSplit(connector, textLabel([560, 390, 120, 30]), { repair: { lineGap: 3, minSegment: 4, curveSamples: 48 } });
  assert.equal(split.orientation, "curve");
  assert.equal(split.fragmentPaths.length, 2);
  assert.ok(split.fragments.length > 20);
});
