# Starter Golden

Starter Goldenは、公開コードの生成品質と回帰検査の使い方を確認するための、架空データだけで構成した任意のQA基準です。通常生成に必須ではありません。

内部で使用している実在企業ベースのGolden Masterやholdoutは含みません。また、PPTXの描画テンプレートとしてコピーするものではありません。原文とBlueprintから再生成した候補が、必要な情報量、ネイティブ要素、主要な構造を維持しているかを生成後に比較する基準です。

## Authoring boundary

候補構造、Recipe、Layout Variantを選ぶ前に、このディレクトリのPPTX、PNG、layout JSON、Blueprintを参照しないでください。通常生成は、原文、Prompt、Schema、構造文法、共通Rendererだけで完了させます。

Golden比較は、候補PPTXとbuild manifestが完成した後にだけ実行します。候補のRecipeに一致するGoldenがなければ、結果は`not-applicable`です。これは失敗ではありません。

## ケース

| ID | ケース | Recipe | Blueprint |
|---|---|---|---|
| STARTER-01 | Architecture | `layered-architecture-with-learning-loop` | [synthetic-architecture.blueprint.json](../../examples/synthetic-architecture.blueprint.json) |
| STARTER-02 | Process | `process-flow-with-governance` | [synthetic-process.blueprint.json](../../examples/synthetic-process.blueprint.json) |
| STARTER-03 | Waterfall | `evidence-bridge-with-drivers` | [synthetic-waterfall.blueprint.json](../../examples/synthetic-waterfall.blueprint.json) |

各ケースのフォルダには次のファイルがあります。

- `source.md`: Blueprintの根拠となる合成原文
- `starter-*.pptx`: 編集可能なネイティブPPTX
- `slide-01.png`: レンダリング画像
- `slide-01.layout.json`: 構造比較に使うlayout JSON
- `evaluation.json`: 自動検査結果、人による評価、未実施項目

## 生成済み候補への任意QA

Builderが出力した`<basename>.manifest.json`を指定します。

```text
node scripts/evaluate-golden-regression.mjs --registry benchmarks/starter-goldens/registry.json --candidate-manifest <output-directory>/<basename>.manifest.json --out <output-directory>/golden-regression.json
```

候補のRecipeに適用可能なGoldenだけを比較します。複数のGoldenが適用可能な場合は、既定ではいずれか一つの基準を満たせば合格します。Goldenへ構図を寄せるための選択や再描画は行いません。

## 同梱ベースラインの自己検査

```text
node scripts/evaluate-golden-regression.mjs --registry benchmarks/starter-goldens/registry.json --layouts benchmarks/starter-goldens --out local-workspace/starter-golden-report.json
```

このコマンドは、回帰検査の配線と同梱ファイルの整合性を確認する自己検査です。新しい生成結果の品質改善を証明するものではありません。

`--layouts`は、同梱レジストリの自己検査または一括ベンチマークとの互換用です。通常の生成結果には`--candidate-manifest`を使用してください。

回帰検査は、本文文字数、ネイティブ要素数、主要オブジェクト名、ベースラインに対する保持率を検査します。意味の正しさ、読みやすさ、PowerPoint実表示は別途確認してください。

## 自分のGoldenを追加する

1. 先に原文だけから候補を生成し、品質を承認する
2. その事例から再利用可能なRecipe、必要な意味レイヤー、必須オブジェクト群、密度下限を抽出する
3. `registry.json`へ`applicability.recipes`と抽象的なQA閾値を登録する
4. PPTX、PNG、layout JSONは生成後の比較専用として保存する

会社名、業界、色、座標が違うだけの事例は追加しません。同じRecipeへ複数のGoldenを登録する場合も、通常生成では読み込まず、生成後に`any-applicable-baseline`として評価します。

## 検証状態

同梱PPTXは構造QAとレンダリングQAを通過しています。PowerPoint往復検査は環境依存のため、各`evaluation.json`に`passed`、`failed`、`not performed`のいずれかを記録します。`not performed`は合格を意味しません。
