import test from "node:test";
import assert from "node:assert/strict";
import { analyzeStructureDensity } from "./lib/structure-density.mjs";

function textElement(name, text, fontSize, bbox) {
  return {
    kind: "shape",
    name,
    text,
    bbox,
    resolvedFontSize: fontSize,
    resolvedTextStyle: {
      fontSize,
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
    },
    textLayout: { lineCount: text.split("\n").length },
  };
}

function blueprint(sourceFacts = 10, usedFacts = 10) {
  return {
    deck: {
      slides: [{
        contentCoverage: {
          sourceFacts,
          usedFacts,
          omittedFacts: usedFacts < sourceFacts ? ["source-backed detail"] : [],
        },
      }],
    },
  };
}

test("passes a hierarchical slide with structured, well-used content regions", () => {
  const layout = {
    elements: [
      textElement("section-heading", "実行方針", 20, [50, 250, 800, 35]),
      textElement("compound-lever-objective-1", "参入障壁を下げる", 17, [50, 310, 500, 50]),
      textElement("compound-lever-actions-1", "• 入門研修で理解を促進\n• 職場体験で不安を低減\n• マッチングから入職まで接続\n• 地域主体が伴走支援", 15, [50, 370, 500, 110]),
      textElement("compound-lever-objective-2", "専門性を高める", 17, [600, 310, 500, 50]),
      textElement("compound-lever-actions-2", "• リーダー職員を育成\n• キャリア別の体制を整備\n• 認証制度で改善を促す\n• 多様な人材を活用", 15, [600, 370, 500, 110]),
      textElement("compound-lever-objective-3", "働き続けられる環境を作る", 17, [1150, 310, 500, 50]),
      textElement("compound-lever-actions-3", "• 柔軟な勤務形態を導入\n• 短時間から常勤へ接続\n• 兼業・副業を許容\n• PDCAで継続改善", 15, [1150, 370, 500, 110]),
    ],
  };
  const report = analyzeStructureDensity([layout], blueprint());
  assert.equal(report.summary.passed, true);
  assert.equal(report.summary.errors, 0);
});

test("flags large explanatory regions with little content", () => {
  const layout = {
    elements: [
      textElement("section-heading", "施策", 20, [50, 250, 800, 35]),
      textElement("compound-lever-actions-1", "• 研修\n• 体験", 15, [50, 320, 520, 150]),
      textElement("compound-lever-actions-2", "• 育成\n• 認証", 15, [600, 320, 520, 150]),
      textElement("compound-lever-actions-3", "• 柔軟勤務\n• 改善", 15, [1150, 320, 520, 150]),
    ],
  };
  const report = analyzeStructureDensity([layout], blueprint());
  assert.ok(report.slides[0].warnings.some((finding) => finding.code === "UNDERFILLED_CONTENT_REGION"));
  assert.ok(report.summary.score < 100);
});

test("flags low source utilization instead of encouraging invented filler", () => {
  const layout = {
    elements: [
      textElement("section-heading", "施策", 20, [50, 250, 800, 35]),
      textElement("compound-driver-body-1", "制度の説明", 15, [50, 320, 500, 80]),
      textElement("compound-driver-body-2", "運用の説明", 15, [600, 320, 500, 80]),
      textElement("compound-driver-body-3", "影響の説明", 15, [1150, 320, 500, 80]),
    ],
  };
  const report = analyzeStructureDensity([layout], blueprint(10, 4));
  const finding = report.slides[0].warnings.find((item) => item.code === "LOW_SOURCE_UTILIZATION");
  assert.ok(finding);
  assert.match(finding.repair, /source-backed/iu);
});

test("flags long flat prose without internal hierarchy", () => {
  const text = "背景と課題と施策と実行条件と関係主体と運用上の留意事項を一つの段落にまとめて記述し、同じ階層の情報を区別せずに並べた長い説明文です。".repeat(2);
  const layout = {
    elements: [
      textElement("section-heading", "実装", 20, [50, 250, 800, 35]),
      textElement("compound-decision-body-1", text, 15, [50, 320, 800, 180]),
    ],
  };
  const report = analyzeStructureDensity([layout], blueprint());
  assert.ok(report.slides[0].warnings.some((finding) => finding.code === "UNSTRUCTURED_LONG_TEXT"));
});

test("preserves hierarchy when content-aware sizing enlarges explanatory text", () => {
  const layout = {
    elements: [
      textElement("section-heading", "目標と施策", 20, [50, 250, 800, 35]),
      textElement("compound-milestone-1-title", "2030年目標", 21, [50, 310, 500, 36]),
      textElement("compound-milestone-1-detail", "主要な排出Scopeごとに削減目標を設定する", 19, [50, 352, 500, 70]),
      textElement("compound-lever-objective-1", "削減施策を実行する", 24, [600, 310, 500, 50]),
      textElement("compound-lever-actions-1", "• 削減レバーを設定\n• 進捗を管理\n• 経営計画へ接続", 20, [600, 370, 500, 100]),
      textElement("compound-lever-objective-2", "経営管理へ統合する", 24, [1150, 310, 500, 50]),
      textElement("compound-lever-actions-2", "• シナリオを分析\n• 前提条件を確認\n• 計画を更新", 20, [1150, 370, 500, 100]),
    ],
  };
  const report = analyzeStructureDensity([layout], blueprint());
  const flatFinding = report.slides[0].warnings.find((finding) => finding.code === "FLAT_TEXT_HIERARCHY");
  assert.equal(flatFinding, undefined);
  assert.deepEqual(new Set(report.slides[0].metrics.hierarchyLevels), new Set(["primary", "secondary", "detail"]));
});
