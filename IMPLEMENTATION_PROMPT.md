# 実装開始プロンプト

以下をCodex、Claude Code、Cursorなどへ貼り付けてください。

```text
次のGitHubリポジトリを参照し、私のPC上へ編集可能なPowerPointスライド生成環境を構築してください。

Repository:
https://github.com/Ted0321/consulting-slide-workbench

目的:
- Prompt、Schema、PPTX生成コード、品質検査コードからなる3層構造を手元へ構築する
- 合成サンプルから編集可能なPPTXを1枚生成する
- 生成後に構造QAを実行する
- Windows PowerPointが対話環境で利用できる場合だけ、PowerPoint往復検査を実行する

最初に読むもの:
1. README.md
2. docs/BUILD-YOUR-OWN.md
3. docs/COMPATIBILITY.md
4. references/public-interface-v1.json
5. references/system-architecture.md
6. references/output-contract.md

候補生成時の読み込み境界:
- `benchmarks/starter-goldens/`は候補構造、Recipe、Layout Variantを選ぶ前に読まない
- Starter Goldenや独自GoldenのPPTX、PNG、layout JSON、Blueprintを生成例として使わない
- 通常生成はGoldenなしで完了させる

進め方:
1. リポジトリを取得し、既存ファイルを変更する前に構造を確認する
2. OS、CPUアーキテクチャ、Node.js、フォント、PowerPoint、利用可能なPPTX生成ライブラリを調査する
3. `node scripts/doctor.mjs`を実行する
4. Reference Trackをそのまま利用できるか判定する
5. Reference Trackが利用できなければ、docs/COMPATIBILITY.mdのPorting Trackを確認し、必要なrenderer adapterだけを実装する
6. ライブラリやフォントのインストールが必要な場合は、内容と影響を説明して私の確認を取る
7. `node scripts/setup.mjs --workspace <専用の新規フォルダ>`で作業場所を作る
8. Prompt A v3.3、Slide Blueprint v2、デザインシステム、QA閾値を変更せず、合成サンプルを環境確認用として生成する。サンプルの構図を利用者の資料へ転用しない
9. 既存テストと代表smokeを実行する
10. Golden回帰は生成後の任意QAとして扱う。実行する場合はbuild manifestを渡し、Recipeが一致しない結果は`not-applicable`とする
11. PowerPoint往復検査は、対話可能なWindows desktop PowerPointが利用できる場合だけ実行する
12. 結果を、実施済み・未実施・`not-applicable`・失敗に分けて報告する

変更してよい境界:
- ランタイム探索
- ローカルパス
- OS別起動方法
- 依存関係の読み込み方法
- renderer adapter
- 出力先

変更しない境界:
- Prompt A v3.3の意味
- Slide Blueprint v2の意味
- レシピ選択
- レイアウト選択
- フォントサイズ計算
- デザインシステム
- QAの判定閾値
- Golden Masterをランタイムテンプレートとして使用しない方針

安全条件:
- ユーザーの既存成果物を削除・上書きしない
- 出力には新しい空フォルダか、所有マーカー付きの専用フォルダを使う
- 秘密情報、個人パス、実在企業資料を公開場所へコピーしない
- PPTX生成ができない場合に画像を編集可能PPTXと呼ばない
- PowerPoint往復検査が未実施の場合に「合格」と報告しない

完了条件:
- 環境診断結果が保存されている
- ローカル作業場所が作成されている
- 既存テスト結果が記録されている
- 合成サンプルのPPTXが生成されている
- geometry/package QA結果が記録されている
- PowerPoint往復検査の実施状況が明記されている
- 変更したファイルと、環境固有の調整内容が報告されている

軽微な判断は妥当な前提で進めてください。ただし、ソフトウェアのインストール、既存ファイルの削除、外部公開、課金、本番環境への変更は、実行前に確認してください。
```
