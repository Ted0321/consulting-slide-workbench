# Portable Artifact Tool運用ガイド

## 目的

本書は、外部の`@oai/artifact-tool`を利用できる場合と利用できない場合の両方について、ランタイム選択、全Recipe、全Layout Variant、生成物、品質確認、既知の制約をまとめた運用ガイドです。

Portable runtimeは外部パッケージの複製ではありません。公開Rendererが実際に使用する小さなAPI境界を互換実装し、追加のnpm依存関係やOSの`zip`コマンドなしで、編集可能なDrawingML図形を含むPPTXを生成します。

## ランタイム選択の全パターン

探索は上から順に行い、最初に読み込めたモジュールを使用します。

| 優先度 | 条件 | 探索先 | 結果 |
|---:|---|---|---|
| 1 | `CODEX_ARTIFACT_TOOL`を設定 | 指定した`artifact_tool.mjs` | 外部runtimeを使用 |
| 2 | `ARTIFACT_TOOL_MODULE`を設定 | 指定したファイルパスまたは`file://` URL | 外部runtimeを使用 |
| 3 | `CODEX_NODE_MODULES`を設定 | `<directory>/@oai/artifact-tool/dist/artifact_tool.mjs` | Codex同梱runtimeを使用 |
| 4 | Node.jsの隣にmoduleがある | `<node-dir>/node_modules/...` | 隣接runtimeを使用 |
| 5 | Node.jsの親にmoduleがある | `<node-dir>/../node_modules/...` | 隣接runtimeを使用 |
| 6 | 上記がすべて利用不可 | `scripts/lib/portable-artifact-tool.mjs` | Portable runtimeへフォールバック |
| 7 | `DISABLE_PORTABLE_ARTIFACT_TOOL=1`かつ外部runtimeなし | フォールバックなし | `ARTIFACT_TOOL_UNAVAILABLE`で停止 |

外部runtimeのインストール状態だけを診断するときは、次を実行します。

```bash
DISABLE_PORTABLE_ARTIFACT_TOOL=1 node scripts/doctor.mjs --require-reference
```

通常利用では環境変数を設定する必要はありません。

```bash
node scripts/doctor.mjs
```

`Artifact Tool: available (.../portable-artifact-tool.mjs)`と表示されれば、Portable runtimeで生成できます。

## Blueprintバージョンと全構造パターン

Portable runtimeはRendererより下の描画境界で動作するため、Blueprint v1の単一PatternとBlueprint v2のCompound Recipeを同じ方法で処理します。

### Blueprint v1

| Pattern | 主な表現 |
|---|---|
| `risk-convergence` | 複数リスクから能力・影響への収束 |
| `roadmap` | マイルストーンと段階移行 |
| `process-flow` | 複数ステージの業務フロー |
| `system-map` | 入力・中核・出力・基盤のシステム構造 |
| `evidence-composite` | 数値チャートと説明の複合構成 |

### Blueprint v2

| Recipe | 必須コンポーネント | Layout Variant |
|---|---|---|
| `evidence-bridge-with-drivers` | `waterfall`, `driver-explanation` | `stacked`, `convergent`, `left-to-right` |
| `roadmap-with-execution-lanes` | `milestone-roadmap`, `execution-lanes` | `stacked`, `matrix`, `vertical-spine` |
| `small-multiple-dashboard-with-insights` | `bar-trend`, `line-trend`, `diverging-bars`, `insight-stack` | `insight-rail`, `chart-grid`, `hero-plus-support` |
| `layered-architecture-with-learning-loop` | `value-band`, `system-core`, `foundation-band`, `learning-loop` | `layered`, `hub-and-spoke`, `left-to-right` |
| `comparison-matrix-with-decision` | `comparison-matrix`, `decision-summary` | `decision-rail`, `criteria-bands`, `option-scorecards` |
| `evidence-band-with-operating-levers` | `metric-band`, `policy-levers`, `governance-loop` | `stacked`, `convergent`, `left-to-right` |
| `process-flow-with-governance` | `process-flow`, `governance-loop`, `decision-summary` | `governance-rail`, `swimlane`, `stage-gates` |
| `capability-map-with-economics` | `capability-tree`, `economics-band`, `decision-summary` | 固定レイアウト（adaptive variantなし） |

Recipeやvariantの正本は`references/slide-blueprint-v2.schema.json`と`scripts/lib/layout-variants.mjs`です。Blueprint検証を通過し、公開Rendererが図形を生成できる構成は、Portable runtimeでもPPTXへパッケージできます。

## 対応する描画要素

| API・要素 | Portable runtimeの動作 |
|---|---|
| `Presentation.create` | 任意のスライドサイズでPresentationを作成 |
| `presentation.slides.add` | 複数スライドを追加 |
| `slide.shapes.add` | 矩形、楕円、矢印、ホームプレート、線を追加 |
| `slide.shapes.connect` | 図形間の接続線を追加 |
| `shape.text` / `shape.text.style` | 編集可能なテキスト、和文フォント、サイズ、色、太字、配置を保存 |
| `slide.export({format: "layout"})` | geometry、位置、テキスト、スタイルをJSON化 |
| `presentation.export({format: "png"})` | 図形・線・配色を確認する構造PNGを生成 |
| `PresentationFile.exportPptx` | Open XML Presentationを生成 |

## 生成物

`build-pptx.mjs`は、1回の実行で次を生成します。

| 生成物 | 用途 | Portable runtimeでの状態 |
|---|---|---|
| `<basename>.pptx` | PowerPoint編集・配布 | ネイティブ図形とテキストを保持 |
| `slide-NN.png` | 構造・配色の高速確認 | 文字を描画しない構造プレビュー |
| `slide-NN.layout.json` | geometry QA・構造検査 | テキストとスタイルを含む |
| `<basename>.manifest.json` | 生成条件・出力追跡 | 通常どおり生成 |
| `<basename>.layout-diversity.json` | レイアウト連続性検査 | 通常どおり生成 |

実行例:

```bash
node scripts/build-pptx.mjs \
  --blueprint examples/ai-agent-adoption-proposal.blueprint.json \
  --outdir ./local-workspace/outputs/ai-agent-proposal \
  --basename ai-agent-adoption-proposal
```

## OS・環境別の考慮事項

| 環境 | PPTX生成 | 構造PNG | PowerPoint往復検査 | 注意点 |
|---|---:|---:|---:|---|
| Windows + PowerPoint | 対応 | 対応 | 対応可能 | デスクトップセッションとCOM自動化が必要 |
| Windows、PowerPointなし | 対応 | 対応 | 未実施 | 互換Office Rendererでの確認を推奨 |
| macOS | 対応 | 対応 | 未実施 | PowerPointで手動表示確認が可能 |
| Linux | 対応 | 対応 | 非対応 | PowerPoint往復検査は`not performed` |
| CI・コンテナ | 対応 | 対応 | 通常は非対応 | ファイル構造とlayout QAを中心に検証 |

Portable runtimeのZIP writerはNode.jsだけで動作します。システムの`zip`、LibreOffice、ブラウザ、追加npmパッケージは生成の必須条件ではありません。

## フォントの全パターン

| 状態 | 生成 | 表示上の扱い |
|---|---:|---|
| Noto Sans JPあり | 継続 | 指定フォントで表示 |
| Noto Sans JPなし、PowerPointで代替可能 | 継続 | Office側で代替フォントが選択される |
| Noto Sans JPなし、レンダリングQAなし | 継続 | PPTX構造は有効だが文字幅の忠実度は未確認 |

フォント不足はPPTX生成の停止条件ではありません。ただし、文字切れや改行位置まで合格と報告してはいけません。

## 品質確認

### 必須の自動確認

```bash
node scripts/validate-blueprint.mjs --blueprint <blueprint.json>
node scripts/build-pptx.mjs --blueprint <blueprint.json> --outdir <directory>
node scripts/preflight.mjs --outdir <new-empty-directory>
node --test
node scripts/public-scan.mjs .
node scripts/update-public-package-manifest.mjs
```

### PPTXパッケージ確認

PPTXはZIPコンテナです。利用可能なら`unzip -t <file.pptx>`で破損がないことを確認します。CIでは、XML parserで全`.xml`と`.rels`を読み込み、スライド数、`p:sp`数、`a:t`数を検査できます。

### 見た目の確認

優先順位は次のとおりです。

1. WindowsデスクトップPowerPointによる往復検査
2. PowerPointまたは互換Office RendererによるPDF・PNG化
3. Portable runtimeの構造PNGによる図形・配色確認
4. layout JSONによる位置、サイズ、テキスト、スタイル確認

構造PNGだけを見て、日本語テキストの表示、文字切れ、フォント忠実度を合格と報告してはいけません。

## 制約と非対応

- Portable runtimeは外部`@oai/artifact-tool`の完全な公開代替APIではなく、このRepositoryのRenderer境界だけを対象にします。
- PNGは構造確認用で、テキストをラスタライズしません。
- Connectorは編集可能な線として保存しますが、PowerPoint固有の再ルーティング情報は保持しません。
- PowerPoint往復検査をエミュレートしません。
- Noto Sans JPを自動インストールしません。
- Blueprint検証エラーや未知のRecipeを回避しません。
- 全面画像化したスライドを編集可能なPPTXとして扱いません。

## トラブルシューティング

### `Artifact Tool: unavailable`

`DISABLE_PORTABLE_ARTIFACT_TOOL=1`が設定されていないか確認します。

```bash
env | grep DISABLE_PORTABLE_ARTIFACT_TOOL
```

通常利用では、この環境変数を解除して再診断します。

```bash
unset DISABLE_PORTABLE_ARTIFACT_TOOL
node scripts/doctor.mjs
```

### 外部runtimeを強制したい

```bash
export CODEX_ARTIFACT_TOOL=/absolute/path/to/artifact_tool.mjs
DISABLE_PORTABLE_ARTIFACT_TOOL=1 node scripts/doctor.mjs --require-reference
```

### PPTXは生成できるが日本語の改行が異なる

Noto Sans JPを利用可能にしたうえで、PowerPointまたは互換Office Rendererで再描画してください。Portable runtimeのPPTXにはフォント指定を保存しますが、フォントファイル自体は埋め込みません。

### PNGに文字がない

仕様どおりです。PNGはgeometryと配色の構造プレビューです。文字はPPTXとlayout JSONに保存されています。文字を含むプレビューにはPowerPointまたは互換Office Rendererを使用してください。
