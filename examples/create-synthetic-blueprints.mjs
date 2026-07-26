import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const examplesDir = path.dirname(fileURLToPath(import.meta.url));
const source = {
  label: "Synthetic public sample — fictional company and figures",
  note: "All entities and values are fabricated for schema and rendering demonstration."
};

function slide({
  id,
  topicTitle,
  lead,
  recipe,
  layoutVariant,
  components,
  integration,
  candidates
}) {
  return {
    schemaVersion: "consulting-slide-blueprint/v2",
    deck: {
      deckLabel: `Synthetic public sample — ${recipe}`,
      slides: [
        {
          id,
          eyebrow: "SYNTHETIC SAMPLE",
          pageMarker: "01",
          topicTitle,
          lead,
          source,
          composition: {
            recipe,
            layoutVariant,
            components,
            integration
          },
          layoutDecision: {
            candidates,
            selected: layoutVariant,
            rationale: "Selected for content-to-space fit while preserving the same synthetic evidence and semantic structure."
          },
          contentCoverage: {
            sourceFacts: 12,
            usedFacts: 12,
            omittedFacts: []
          }
        }
      ]
    }
  };
}

const samples = {
  "synthetic-waterfall.blueprint.json": slide({
    id: "synthetic-waterfall",
    topicTitle: "収益改善ブリッジ",
    lead: "価格・継続率・業務効率の改善が成長投資を吸収し、営業利益を4.2から5.2へ押し上げる。",
    recipe: "evidence-bridge-with-drivers",
    layoutVariant: "stacked",
    candidates: ["stacked", "convergent", "left-to-right"],
    integration: {
      mode: "shared-markers",
      readingOrder: ["waterfall", "driver-explanation"]
    },
    components: [
      {
        id: "waterfall",
        kind: "waterfall",
        role: "primary",
        semanticLayer: "evidence",
        data: {
          title: "営業利益の変化（架空単位）",
          ticks: [0, 1, 2, 3, 4, 5, 6],
          steps: [
            { id: "start", label: "期首利益", value: 4.2, type: "total" },
            { id: "price", label: "価格最適化", value: 1.4, type: "delta", emphasis: true },
            { id: "growth", label: "成長投資", value: -0.8, type: "delta" },
            { id: "retention", label: "継続率改善", value: 0.9, type: "delta" },
            { id: "cost", label: "基盤費増", value: -0.5, type: "delta" },
            { id: "end", label: "期末利益", value: 5.2, type: "total" }
          ],
          markers: [
            { stepIndex: 1, value: "1", y: 380 },
            { stepIndex: 2, value: "2", y: 510, accent: "red" },
            { stepIndex: 3, value: "3", y: 400 }
          ]
        }
      },
      {
        id: "drivers",
        kind: "driver-explanation",
        role: "secondary",
        semanticLayer: "mechanism",
        data: {
          title: "利益変化を生む3つの管理論点",
          items: [
            {
              title: "単価と利用量を同時管理",
              marker: "1",
              facts: ["高付加価値プラン比率を拡大", "利用量に応じた段階価格を導入"],
              interpretation: "値上げ単独ではなく顧客価値との連動が前提"
            },
            {
              title: "成長投資の回収ゲート",
              marker: "2",
              accent: "red",
              facts: ["案件ごとに回収期間を設定", "未達案件は次期投資を停止"],
              interpretation: "投資額より撤退基準の運用が利益を左右"
            },
            {
              title: "継続率を先行指標化",
              marker: "3",
              facts: ["オンボーディング完了率を週次監視", "解約兆候を支援キューへ連携"],
              interpretation: "売上結果より早く顧客定着の変化を捉える"
            }
          ]
        }
      }
    ]
  }),
  "synthetic-roadmap.blueprint.json": slide({
    id: "synthetic-roadmap",
    topicTitle: "サービス展開ロードマップ",
    lead: "標準化、限定展開、全社展開を段階化し、各フェーズの判定基準と運営責任を揃える。",
    recipe: "roadmap-with-execution-lanes",
    layoutVariant: "stacked",
    candidates: ["stacked", "matrix", "vertical-spine"],
    integration: {
      mode: "phase-alignment",
      readingOrder: ["milestone-roadmap", "execution-lanes"]
    },
    components: [
      {
        id: "roadmap",
        kind: "milestone-roadmap",
        role: "primary",
        semanticLayer: "target",
        data: {
          title: "3フェーズで利用範囲と運用品質を拡張",
          milestones: [
            {
              label: "Phase 1｜標準化",
              title: "共通手順を固定",
              detail: "対象業務、入力形式、承認基準を定義し、再現可能な最小構成を確立する。担当者が同じ手順で再実行できる状態を移行条件とする。"
            },
            {
              label: "Phase 2｜限定展開",
              title: "2部門で運用検証",
              detail: "処理時間、修正率、利用継続率を計測し、例外処理と教育内容を更新する。部門差による追加要件は共通化可否を判定する。"
            },
            {
              label: "Phase 3｜全社展開",
              title: "運営モデルを移管",
              detail: "責任者、月次レビュー、改善バックログを常設し、部門横断で再利用する。品質と利用定着を同じ運営会議で継続管理する。"
            }
          ]
        }
      },
      {
        id: "lanes",
        kind: "execution-lanes",
        role: "secondary",
        semanticLayer: "governance",
        data: {
          title: "実行レーンとフェーズ移行条件",
          rows: [
            {
              label: "製品・業務",
              steps: ["標準フロー確定", "例外処理を検証", "共通部品として展開"]
            },
            {
              label: "利用定着",
              content: "操作ガイド整備  ｜  部門チャンピオン育成  ｜  利用率と定着率を月次確認"
            },
            {
              label: "判定ゲート",
              content: "品質基準達成  ｜  修正率10%未満  ｜  責任者と改善サイクルを移管"
            }
          ]
        }
      }
    ]
  }),
  "synthetic-dashboard.blueprint.json": slide({
    id: "synthetic-dashboard",
    topicTitle: "事業運営ダッシュボード",
    lead: "売上は拡大している一方、解約率の改善が鈍く、次の成長には定着施策の優先が必要。",
    recipe: "small-multiple-dashboard-with-insights",
    layoutVariant: "chart-grid",
    candidates: ["insight-rail", "chart-grid", "hero-plus-support"],
    integration: {
      mode: "shared-markers",
      readingOrder: ["bar-trend", "line-trend", "diverging-bars", "insight-stack"]
    },
    components: [
      {
        id: "revenue",
        kind: "bar-trend",
        role: "primary",
        semanticLayer: "evidence",
        data: {
          sectionTitle: "成長・定着・収益性を分けて評価",
          title: "月次売上",
          unit: "架空単位",
          labels: ["M1", "M2", "M3", "M4", "M5"],
          values: [7.8, 8.6, 9.4, 10.5, 11.8],
          max: 14,
          ticks: [0, 4, 8, 12]
        }
      },
      {
        id: "retention",
        kind: "line-trend",
        role: "secondary",
        semanticLayer: "state",
        data: {
          title: "継続率と利用定着率",
          labels: ["M1", "M2", "M3", "M4", "M5"],
          max: 100,
          ticks: [0, 50, 100],
          series: [
            { name: "継続率", values: [82, 84, 85, 86, 86] },
            { name: "利用定着率", values: [58, 63, 69, 74, 79] }
          ],
          summary: "利用定着は改善しているが、継続率への波及には時間差がある"
        }
      },
      {
        id: "margin",
        kind: "diverging-bars",
        role: "secondary",
        semanticLayer: "impact",
        data: {
          title: "粗利増分と支援コスト",
          labels: ["M1", "M2", "M3", "M4", "M5"],
          positive: [0.8, 1.0, 1.2, 1.5, 1.9],
          negative: [-0.7, -0.8, -0.9, -1.0, -1.1],
          scale: 52,
          note: "M5は売上拡大が支援コスト増を上回る"
        }
      },
      {
        id: "insights",
        kind: "insight-stack",
        role: "secondary",
        semanticLayer: "response",
        data: {
          title: "経営判断",
          items: [
            {
              marker: "1",
              title: "成長性",
              facts: ["売上は5か月連続増加", "M5はM1比約1.5倍"],
              interpretation: "需要獲得の再現性を維持"
            },
            {
              marker: "2",
              title: "定着",
              facts: ["利用定着率は21pt改善", "継続率は直近横ばい"],
              interpretation: "初期支援から継続利用への接続を強化",
              accent: "red"
            },
            {
              marker: "3",
              title: "収益性",
              facts: ["粗利増分が支援コストを上回る", "支援の標準化余地が残る"],
              interpretation: "高負荷顧客へ支援を集中"
            }
          ]
        }
      }
    ]
  }),
  "synthetic-architecture.blueprint.json": slide({
    id: "synthetic-architecture",
    topicTitle: "知識活用プラットフォーム",
    lead: "共通知識基盤を中心に、入力・判断・実行・学習を接続することで部門ごとの重複作業を減らす。",
    recipe: "layered-architecture-with-learning-loop",
    layoutVariant: "hub-and-spoke",
    candidates: ["layered", "hub-and-spoke", "left-to-right"],
    integration: {
      mode: "layer-flow",
      readingOrder: ["value-band", "system-core", "foundation-band", "learning-loop"]
    },
    components: [
      {
        id: "value",
        kind: "value-band",
        role: "secondary",
        semanticLayer: "impact",
        data: {
          label: "提供価値",
          items: [
            { title: "検索時間を短縮", body: "必要な根拠へ一つの入口から到達" },
            { title: "判断品質を統一", body: "共通ルールと履歴でばらつきを抑制" },
            { title: "再利用を促進", body: "成果と改善知見を次の業務へ循環" }
          ]
        }
      },
      {
        id: "core",
        kind: "system-core",
        role: "primary",
        semanticLayer: "mechanism",
        data: {
          sectionTitle: "価値・中核エンジン・基盤・学習を一体化",
          label: "中核エンジン",
          inputTitle: "業務からの入力",
          inputs: [
            { title: "文書", detail: "規程・報告・議事録" },
            { title: "データ", detail: "実績・KPI・利用履歴" },
            { title: "フィードバック", detail: "修正・承認・例外" }
          ],
          coreTitle: "Knowledge Core",
          coreSubtitle: "検索・要約・根拠追跡",
          coreBody: "アクセス権と出典を保ったまま、業務に必要な情報を構造化する",
          outputTitle: "業務への出力",
          outputs: ["根拠付き回答", "判断材料と注意点", "再利用可能な業務部品"],
          outputFooter: "人が承認し、実行結果を学習ループへ戻す"
        }
      },
      {
        id: "foundation",
        kind: "foundation-band",
        role: "supporting",
        semanticLayer: "governance",
        data: {
          label: "実装基盤",
          items: [
            { title: "権限管理", body: "利用者と用途に応じて制御" },
            { title: "品質管理", body: "出典・更新日・承認状態を保持" },
            { title: "監査ログ", body: "入力・判断・修正を追跡" },
            { title: "共通API", body: "既存業務ツールと接続" }
          ]
        }
      },
      {
        id: "learning",
        kind: "learning-loop",
        role: "secondary",
        semanticLayer: "response",
        data: {
          label: "学習ループ",
          stages: [
            { title: "利用", date: "Step 1", detail: "現場が業務で利用" },
            { title: "評価", date: "Step 2", detail: "修正理由と結果を記録" },
            { title: "改善", date: "Step 3", detail: "知識・ルール・部品を更新" }
          ]
        }
      }
    ]
  }),
  "synthetic-process.blueprint.json": slide({
    id: "synthetic-process",
    topicTitle: "申請審査プロセス",
    lead: "自動確認と人の判断を段階分離し、例外だけを専門担当へ集中させる。",
    recipe: "process-flow-with-governance",
    layoutVariant: "swimlane",
    candidates: ["governance-rail", "swimlane", "stage-gates"],
    integration: {
      mode: "phase-alignment",
      readingOrder: ["process-flow", "governance-loop", "decision-summary"]
    },
    components: [
      {
        id: "process",
        kind: "process-flow",
        role: "primary",
        semanticLayer: "mechanism",
        data: {
          title: "4段階で標準案件と例外案件を分岐",
          stages: [
            {
              title: "受付",
              detail: "入力項目と添付を確認",
              outputs: ["受付番号を採番", "不足項目を返却"]
            },
            {
              title: "自動確認",
              detail: "形式・重複・基準値を照合",
              outputs: ["標準案件を判定", "例外理由を記録"]
            },
            {
              title: "人による審査",
              detail: "例外と高影響案件を確認",
              outputs: ["根拠を確認", "承認条件を記録"]
            },
            {
              title: "通知・記録",
              detail: "結果と次アクションを通知",
              outputs: ["申請者へ通知", "監査ログを保存"]
            }
          ]
        }
      },
      {
        id: "governance",
        kind: "governance-loop",
        role: "secondary",
        semanticLayer: "governance",
        data: {
          title: "統制と継続改善",
          stages: [
            { title: "週次確認", detail: "例外件数と滞留時間を確認" },
            { title: "原因分析", detail: "誤判定と差戻し理由を分類" },
            { title: "基準更新", detail: "承認済み変更だけを反映" }
          ],
          note: "自動判定基準の変更は、業務責任者と統制担当の共同承認を必須とする。"
        }
      },
      {
        id: "decision",
        kind: "decision-summary",
        role: "secondary",
        semanticLayer: "response",
        data: {
          title: "判断基準",
          items: [
            { label: "標準案件", action: "自動で次工程へ", rationale: "全項目が基準内" },
            { label: "例外案件", action: "専門担当へ割当", rationale: "不足・矛盾・基準外を検知", accent: "red" },
            { label: "高影響案件", action: "責任者承認を追加", rationale: "金額または影響度が閾値超過" }
          ],
          conclusion: "人は例外判断と基準改善へ集中し、標準案件は一貫した手順で処理する。"
        }
      }
    ]
  }),
  "synthetic-comparison.blueprint.json": slide({
    id: "synthetic-comparison",
    topicTitle: "顧客対応基盤の選択肢評価",
    lead: "標準化と運用負荷のバランスから、段階導入型クラウド案を優先する。",
    recipe: "comparison-matrix-with-decision",
    layoutVariant: "option-scorecards",
    candidates: ["criteria-bands", "decision-rail", "option-scorecards"],
    integration: {
      mode: "shared-axis",
      readingOrder: ["comparison-matrix", "decision-summary"]
    },
    components: [
      {
        id: "comparison",
        kind: "comparison-matrix",
        role: "primary",
        semanticLayer: "evidence",
        data: {
          title: "3案を共通の評価軸で比較",
          axisLabel: "評価観点",
          rowLabels: ["導入速度", "初期負担", "拡張性", "運用統制"],
          columns: [
            {
              title: "全面刷新",
              verdict: "効果大・負担大",
              rows: ["長い", "大きい", "高い", "一括移行リスク"]
            },
            {
              title: "段階導入",
              verdict: "推奨",
              rows: ["短い", "中程度", "高い", "段階ゲートで管理"]
            },
            {
              title: "現行延命",
              verdict: "短期限定",
              rows: ["最短", "小さい", "低い", "複雑性が残る"]
            }
          ],
          footer: "短期の移行確実性と中長期の拡張性を同時に満たす案を優先する。"
        }
      },
      {
        id: "decision",
        kind: "decision-summary",
        role: "secondary",
        semanticLayer: "response",
        data: {
          title: "推奨判断と実行条件",
          items: [
            {
              label: "段階導入を採用",
              action: "標準業務から順に移行",
              rationale: "早期効果と移行リスク抑制を両立する"
            },
            {
              label: "移行ゲートを設定",
              action: "品質・利用率・運用負荷を確認",
              rationale: "次段階へ進む条件を事前に固定する"
            },
            {
              label: "延命範囲を限定",
              action: "現行基盤は例外業務だけに残す",
              rationale: "二重運用の長期化を防ぐ",
              accent: "red"
            }
          ],
          conclusion: "推奨案｜段階導入を基本とし、各ゲートの合格後に対象業務を拡大する。"
        }
      }
    ]
  })
};

function serialized(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

const write = process.argv.includes("--write");
const errors = [];
for (const [name, blueprint] of Object.entries(samples)) {
  const target = path.join(examplesDir, name);
  const expected = serialized(blueprint);
  if (write) {
    fs.writeFileSync(target, expected, "utf8");
  } else if (!fs.existsSync(target)) {
    errors.push(`${name}: missing`);
  } else if (fs.readFileSync(target, "utf8") !== expected) {
    errors.push(`${name}: differs from generator`);
  }
}

if (errors.length) {
  throw new Error(errors.join("\n"));
}

console.log(JSON.stringify({ passed: true, mode: write ? "write" : "check", files: Object.keys(samples) }, null, 2));
