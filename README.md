# Consulting Slide Workbench

自分のPC上に、情報量が多く、論理構造が整理され、PowerPointで編集できるビジネススライド生成環境を構築するための公開実装キットです。

このリポジトリはCodex Skillの配布物ではありません。Prompt、Schema、PPTX生成コード、品質検査コード、合成サンプル、環境構築手順を提供します。

Repository: <https://github.com/Ted0321/consulting-slide-workbench>

![Architecture sample](docs/images/architecture-preview.png)

![Process sample](docs/images/process-preview.png)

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

## 対応トラック

| トラック | 実装方法 | 保証範囲 |
|---|---|---|
| Reference Track | Codex環境から利用できる`@oai/artifact-tool`を使う | 同梱BuilderとQAをそのまま利用 |
| Porting Track | 利用可能なPPTXライブラリへrenderer境界を移植する | Prompt・Schema・QA契約を維持し、品質を再検証 |

PromptとSchemaはMarkdownとJSONを読めるAIで利用できます。現在のネイティブPPTX生成コードには`@oai/artifact-tool`が必要です。Windows PowerPointでの最終往復検査には、対話可能なWindowsデスクトップとPowerPointが必要です。

詳しくは[環境と互換性](docs/COMPATIBILITY.md)を参照してください。

## 手動クイックスタート

Node.js 20以降を利用してください。

```text
node scripts/doctor.mjs
node scripts/setup.mjs --workspace ./local-workspace
node scripts/smoke.mjs --workspace ./local-workspace
```

PowerPoint往復検査も要求する場合:

```text
node scripts/smoke.mjs --workspace ./local-workspace --powerpoint
```

PowerPointが使えない環境では、往復検査を`not performed`として扱います。未実行の検査を合格とは報告しません。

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
- Golden Master
- 内部ベンチマークとholdout
- 個人環境のパス、秘密情報、内部検証レポート
- `@oai/artifact-tool`本体

## ライセンス

このリポジトリの公開コードとドキュメントは[MIT License](LICENSE)で提供します。外部ランタイム、Microsoft PowerPoint、フォントなどの第三者提供物は含みません。
