# Consulting Slide Workbench

自分のPC上に、情報量が多く、論理構造が整理され、PowerPointで編集できるビジネススライド生成環境を構築するための公開実装キットです。

リポジトリ直下はCodex Skillフォルダではありません。Prompt、Schema、PPTX生成コード、品質検査コード、合成サンプル、環境構築手順を公開コアとして管理し、配布用Skillをここから機械生成します。

Repository: <https://github.com/Ted0321/consulting-slide-workbench>

## Codex Skillベータ

公開コアから`consulting-slide-pro` Skillを生成できます。Skill本体へは実行に必要なPrompt、Schema、生成コード、QA、合成サンプルだけを含め、Starter Golden、公開サイト用ドキュメント、内部ベンチマークは含めません。

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-skill-release.ps1 -Version 0.1.0-beta
```

生成先:

```text
dist/consulting-slide-pro-v0.1.0-beta/
├─ consulting-slide-pro/
├─ consulting-slide-pro-v0.1.0-beta.zip
├─ consulting-slide-pro-v0.1.0-beta.zip.sha256
└─ release-manifest.json
```

展開した`consulting-slide-pro`フォルダをCodexのSkillsディレクトリへ配置します。詳細な収録境界と検証方法は[Skill packaging](docs/SKILL-PACKAGING.md)を参照してください。

## AIに構築させる

最短で始める場合は、[IMPLEMENTATION_PROMPT.md](IMPLEMENTATION_PROMPT.md)をコピーし、Codex、Claude Code、Cursorなどへ渡してください。

AIは次の順番で作業します。

```text
リポジトリを読む
  ↓
OS・Node.js・フォント・PPTXランタイム・PowerPointを確認
  ↓
利用可能な実装トラックを選ぶ
  ↓
ローカル作業場所を安全に作る
  ↓
合成サンプルを生成
  ↓
構造QAと、可能ならPowerPoint往復検査を実行
```

## 3層構造

| 層 | 担当 |
|---|---|
| Prompt | メッセージ、根拠、関係性、候補構造を決める |
| Schema / Blueprint | AIと生成コードの意味上の契約を固定する |
| Renderer / QA | 座標、フォント、配色、図形、検査閾値をコードで固定する |

Promptは座標を決めません。Blueprintは描画値を持ちません。RendererがネイティブなPowerPoint図形へ変換します。

## Goldenを使わない通常生成

通常生成は、原文、Prompt、Schema、構造文法、共通Rendererだけで実行します。Starter Goldenや独自GoldenのPPTX、PNG、layout JSONを、候補構造・Recipe・Layout Variantの選択には使用しません。

Goldenは生成後の任意QAです。該当するGoldenがなくてもPPTX生成と通常QAは完了でき、Golden結果は`not-applicable`として扱います。

## 対応トラック

| トラック | 実装方法 | 保証範囲 |
|---|---|---|
| Reference Track | Codex環境から利用できる`@oai/artifact-tool`を使う | 同梱BuilderとQAをそのまま利用 |
| Porting Track | 利用可能なPPTXライブラリへrenderer境界を移植する | Prompt・Schema・QA契約を維持し、品質を再検証 |

PromptとSchemaはMarkdownとJSONを読めるAIで利用できます。現在のネイティブPPTX生成コードには`@oai/artifact-tool`が必要です。Windows PowerPointでの最終往復検査には、対話可能なWindowsデスクトップとPowerPointが必要です。

詳しくは[環境と互換性](docs/COMPATIBILITY.md)を参照してください。

### CodexでArtifact Toolが見つからない場合

Codex Desktopでは、Portingへ進む前に同梱ワークスペース依存関係を取得してください。`load_workspace_dependencies`または同等の機能が返したNode.js実行ファイルとNode modulesディレクトリを使い、現在のプロセスへ`CODEX_NODE_MODULES`を設定して`doctor.mjs`を再実行します。

個人PCの絶対パスを推測・ハードコードしないでください。同梱ランタイムを明示してもArtifact Toolを利用できない場合だけ、Porting Trackへ進みます。詳しい探索順は[環境](docs/ENVIRONMENT.md)を参照してください。

## 手動クイックスタート

Node.js 20以降を利用してください。

```text
node scripts/doctor.mjs
node scripts/setup.mjs --workspace ./local-workspace
node scripts/smoke.mjs --workspace ./local-workspace
```

`node scripts/update-public-package-manifest.mjs`は、WindowsとUnix系OSのcheckout改行差を正規化して検証します。正常な新規cloneで改行形式だけを理由に失敗することはありません。

PowerPoint往復検査も要求する場合:

```text
node scripts/smoke.mjs --workspace ./local-workspace --powerpoint
```

PowerPointが使えない環境では、往復検査を`not performed`として扱います。未実行の検査を合格とは報告しません。

## QAで確認できること

| 対象 | 自動検出 | 自動修復 | 補足 |
|---|---|---|---|
| Blueprintの必須項目・対応バージョン | 対応 | 非対応 | 不正なBlueprintは描画前に停止 |
| PPTXパッケージ、ネイティブ図形、フォント、最小文字サイズ | 対応 | 非対応 | 全面画像化や指定外フォントも検出 |
| スライド外配置、負のサイズ、推定文字超過 | 対応 | 非対応 | 実表示の文字切れはレンダリング確認も必要 |
| 関係ラベルと線・コネクタの衝突 | 対応 | 一部対応 | ラベル移動、線分割、矢印移動を安全に適用できる場合のみ修復 |
| 構造密度、説明領域、レイアウト連続性 | 対応 | 非対応 | 閾値と警告をレポートへ記録 |
| PDF・PNGでの見た目 | 生成まで対応 | 非対応 | 最終的な意味・読みやすさは人が確認 |
| Windows PowerPoint往復検査 | 環境依存 | 非対応 | 入力を上書きせずコピー保存し、再オープン後にPNG描画。結果は`passed`、`failed`、`not performed`のいずれか |

QAの詳細と判定境界は[品質ゲート](docs/QUALITY-GATES.md)を参照してください。

## 任意QA: Starter Golden

[Starter Golden](benchmarks/starter-goldens/README.md)として、架空データだけで作成した3つの任意QA基準を公開しています。

- Architecture: 中核、入力、出力、基盤、学習ループ
- Process: 業務プロセス、統制、判断基準
- Waterfall: 数値ブリッジと管理論点

各ケースは、原文、Slide Blueprintへの参照、編集可能なPPTX、PNG、layout JSON、評価結果を関連づけています。通常生成では参照せず、生成後に候補のRecipeが一致する場合だけ比較します。実在企業を使った内部Golden Masterは含みません。

生成済み候補へ適用する場合:

```text
node scripts/evaluate-golden-regression.mjs --registry benchmarks/starter-goldens/registry.json --candidate-manifest <output-directory>/<basename>.manifest.json --out <output-directory>/golden-regression.json
```

同梱ベースラインで検査の配線だけを自己確認する場合:

```text
node scripts/evaluate-golden-regression.mjs --registry benchmarks/starter-goldens/registry.json --layouts benchmarks/starter-goldens --out local-workspace/starter-golden-report.json
```

一致するRecipeが登録されていない場合は`not-applicable`となり、通常生成の失敗にはなりません。

## 主な入口

- [実装開始プロンプト](IMPLEMENTATION_PROMPT.md)
- [アーキテクチャ](docs/ARCHITECTURE.md)
- [環境構築](docs/BUILD-YOUR-OWN.md)
- [環境と互換性](docs/COMPATIBILITY.md)
- [品質ゲート](docs/QUALITY-GATES.md)
- [カスタマイズ](docs/CUSTOMIZATION.md)
- [トラブルシューティング](docs/TROUBLESHOOTING.md)
- [公開インターフェース](references/public-interface-v1.json)
- [Prompt A v3.3](references/prompt-a-v3.3.md)
- [任意QA: Starter Golden](benchmarks/starter-goldens/README.md)

## 公開範囲

含むもの:

- Prompt A v3.3
- Slide Blueprint v2と関連Schema
- ネイティブPPTX生成コード
- geometry、structure-density、repair、package inspection
- Windows PowerPoint往復検査スクリプト
- 架空データだけを使った合成サンプル
- テストと公開用静的スキャン

含まないもの:

- Codex Skill本体とSkillメタデータ
- 実在企業資料
- 実在企業資料を使った内部Golden Master
- 内部ベンチマークとholdout
- 個人環境のパス、秘密情報、内部検証レポート
- `@oai/artifact-tool`本体

## ライセンス

このリポジトリの公開コードとドキュメントは[MIT License](LICENSE)で提供します。外部ランタイム、Microsoft PowerPoint、フォントなどの第三者提供物は含みません。
