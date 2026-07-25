import assert from "node:assert/strict";
import test from "node:test";
import { analyzeSlideLayout } from "../geometry.mjs";

function label({ fillColor, bbox = [40, 40, 80, 20] } = {}) {
  return {
    kind: "shape",
    name: "edge-label-1",
    geometry: "rect",
    bbox,
    text: "評価結果",
    ...(fillColor ? { fillColor } : {}),
    resolvedTextStyle: {
      alignment: "center",
      verticalAlignment: "middle",
      insets: { top: 0, right: 0, bottom: 0, left: 0 }
    },
    paragraphs: [{ resolvedTextStyle: { fontSize: 10, alignment: "center" } }]
  };
}

test("detects a line through estimated label text", () => {
  const layout = {
    elements: [
      label(),
      { kind: "shape", name: "flow-line", geometry: "line", bbox: [80, 0, 0, 100], lineWidth: 1 }
    ]
  };
  const report = analyzeSlideLayout(layout);
  assert.equal(report.findings.some((finding) => finding.code === "LINE_INTERSECTS_LABEL_TEXT"), true);
});

test("does not flag a nearby line outside the text ink box", () => {
  const layout = {
    elements: [
      label(),
      { kind: "shape", name: "flow-line", geometry: "line", bbox: [20, 0, 0, 100], lineWidth: 1 }
    ]
  };
  const report = analyzeSlideLayout(layout);
  assert.equal(report.findings.some((finding) => finding.code === "LINE_INTERSECTS_LABEL_TEXT"), false);
});

test("flags filled relationship labels but not semantic cards", () => {
  const layout = {
    elements: [
      label({ fillColor: "#FFFFFF" }),
      { kind: "shape", name: "stage-card", geometry: "rect", bbox: [200, 20, 160, 100], fillColor: "#FFFFFF", text: "研究" }
    ]
  };
  const report = analyzeSlideLayout(layout);
  assert.equal(report.findings.filter((finding) => finding.code === "RELATION_LABEL_FILLED").length, 1);
});

test("flags text that crosses a foreground container edge", () => {
  const layout = {
    elements: [
      label({ bbox: [90, 40, 80, 20] }),
      { kind: "shape", name: "stage-card", geometry: "rect", bbox: [120, 20, 100, 100], fillColor: "#FFFFFF" }
    ]
  };
  const report = analyzeSlideLayout(layout);
  assert.equal(report.findings.some((finding) => finding.code === "LABEL_CROSSES_CONTAINER_EDGE"), true);
});

test("uses the diagonal centerline instead of the whole bounding box", () => {
  const layout = {
    elements: [
      label({ bbox: [40, 0, 20, 20] }),
      { kind: "shape", name: "diagonal", geometry: "line", bbox: [0, 0, 100, 100], lineWidth: 1 }
    ]
  };
  const report = analyzeSlideLayout(layout);
  assert.equal(report.findings.some((finding) => finding.code === "LINE_INTERSECTS_LABEL_TEXT"), false);
});

test("detects collision on a vertically flipped diagonal", () => {
  const layout = {
    elements: [
      label({ bbox: [40, 40, 20, 20] }),
      {
        kind: "shape",
        name: "diagonal-flipped",
        geometry: "line",
        bbox: [0, 0, 100, 100],
        position: { left: 0, top: 0, width: 100, height: 100, verticalFlip: true },
        lineWidth: 1
      }
    ]
  };
  const report = analyzeSlideLayout(layout);
  assert.equal(report.findings.some((finding) => finding.code === "LINE_INTERSECTS_LABEL_TEXT"), true);
});

test("detects text intersecting a sampled curved connector", () => {
  const layout = {
    elements: [
      label({ bbox: [560, 390, 120, 30] }),
      {
        kind: "shape",
        name: "curved-flow",
        geometry: "curvedConnector3",
        bbox: [505, -40, 270, 680],
        position: { left: 505, top: -40, width: 270, height: 680, rotation: 90 },
        lineWidth: 3,
        adjustmentList: [{ name: "adj1", formula: "val 50000" }],
        connectorEndpoints: {
          from: { point: { x: 300, y: 435 }, side: "right" },
          to: { point: { x: 980, y: 165 }, side: "left" }
        }
      }
    ]
  };
  const report = analyzeSlideLayout(layout);
  assert.equal(report.findings.some((finding) => finding.code === "LINE_INTERSECTS_LABEL_TEXT"), true);
});
