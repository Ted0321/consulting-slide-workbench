# 実装開始プロンプト

以下をCodex、Claude Code、Cursorなどへ貼り付けてください。記事を一緒に渡す場合も、実装仕様とコマンドは公開リポジトリを正本として扱います。

```text
あなたは、公開リポジトリの仕様を保ったまま、私のPCへ編集可能なPowerPointスライド生成環境を構築する実装担当です。

解説記事URL（任意）:
ユーザーがこのプロンプトと一緒に指定したURL

解説記事URLが与えられている場合は、最初に記事を読み、全体像を理解してください。ただし、実装仕様と実行コマンドは公開リポジトリを正本とします。記事へアクセスできない場合は、その旨を報告し、公開リポジトリだけで続行してください。

参照する公開リポジトリ:
https://github.com/Ted0321/consulting-slide-workbench

ゴール:
- Prompt、Slide Blueprint、PPTX生成、品質検査からなる公開実装を手元で動かす
- 専用の新規作業フォルダへ、合成サンプルの編集可能なPPTXを1枚生成する
- 構造QA、パッケージ検査、レンダリング検査を実行する
- 対話可能なWindows版PowerPointが利用できる場合だけ、PowerPoint往復検査を実行する
- 実施済み、未実施、not-applicable、失敗を区別して最終報告する

正本と読む順番:
1. README.md
2. docs/BUILD-YOUR-OWN.md
3. docs/COMPATIBILITY.md
4. references/public-interface-v1.json
5. references/system-architecture.md
6. references/output-contract.md
7. benchmarks/starter-goldens/README.md

作業ルール:
- 最初は読み取り専用で、リポジトリ構造と上記ファイルを確認する
- OS、CPUアーキテクチャ、Node.js、日本語フォント、PowerPoint、PPTX生成ランタイムを調査する
- 調査結果、Reference TrackまたはPorting Trackの判定、実行計画を短く提示してから作業する
- 軽微なローカル実装は妥当な前提で進めてよい
- ソフトウェアやフォントのインストール、既存ファイルの削除・上書き、外部公開、課金、本番環境の変更は、内容と影響を説明して私の承認を得てから行う
- 新しい依存関係が必要でも、承認前にインストールしない
- ユーザーの既存成果物を削除・上書きしない

Goldenの境界:
- 通常生成は、原文、Prompt、Schema、構造文法、共通Rendererだけで完了させる
- `benchmarks/starter-goldens/`は、候補構造、Recipe、Layout Variantを選ぶ前に読まない
- Starter Goldenや独自GoldenのPPTX、PNG、layout JSON、Blueprintを生成例や描画テンプレートとして使わない
- Golden比較は候補PPTXとcandidate manifest（`*.manifest.json`）が完成した後の任意QAとする
- 候補Recipeに一致するGoldenがなければ`not-applicable`とし、別の構図へ寄せない

実行手順:
1. リポジトリを取得済みならその場所を確認し、未取得なら新規フォルダへ取得する
2. 上記の正本を読み、公開インターフェースのCondition A、B、Cと変更禁止境界を確認する
3. リポジトリ直下で次を実行し、環境を診断する

   node scripts/doctor.mjs

4. 診断結果に従って進める
   - Reference Track: `@oai/artifact-tool`が利用できる場合。公開コードを変更せず、同梱Rendererで生成する
   - Codex DesktopでArtifact Toolが見つからない場合: Portingへ進む前に`load_workspace_dependencies`または同等のワークスペース依存関係探索機能を使う。返されたNode.js実行ファイルを使用し、返されたNode modulesディレクトリを現在のプロセスの`CODEX_NODE_MODULES`へ設定して`doctor.mjs`を再実行する。個人PCのパスを推測・ハードコードしない
   - Porting Track: 同梱または明示設定された互換moduleを再探索してもReference Trackを使えない場合。`docs/COMPATIBILITY.md`を基準に、必要なruntime探索またはrenderer adapterと検証方法を特定する
   - Blocked: Node.jsまたは安全な出力先を用意できない場合。無理に代替せず、阻害要因と必要作業を報告する
5. 空の新規フォルダを指定し、所有マーカー付きの専用ワークスペースを作成する

   node scripts/setup.mjs --workspace <専用の新規フォルダ>

6. 作成したワークスペースを使い、詳細な診断結果を保存する

   node scripts/doctor.mjs --probe-powerpoint --outdir <専用の新規フォルダ>/outputs --json --out <専用の新規フォルダ>/environment-report.json

7. ローカル変更を加える前に、公開リポジトリの基準状態を既存テストと公開安全性チェックで確認する

   node --test
   node scripts/public-scan.mjs .
   node scripts/update-public-package-manifest.mjs

8. Reference Trackでは公開コードを変更せずに進む。Porting Trackでは、必要なローカル変更と依存関係を先に説明し、承認が必要な環境変更を済ませた後、runtime探索またはrenderer adapterだけを最小限実装する。ローカル変更後は`node --test`と`node scripts/public-scan.mjs .`を再実行する。`public-package-manifest.json`は公開配布物の基準なので、個人環境向け変更のために更新しない
9. Prompt A v3.3、Slide Blueprint v2、レシピ選択、レイアウト選択、フォントサイズ計算、デザインシステム、QA閾値を変更せず、合成サンプルを生成する

   node scripts/smoke.mjs --workspace <専用の新規フォルダ>

10. 対話可能なWindows版PowerPointを利用でき、デスクトップ操作を実行してよい場合だけ、同じ専用ワークスペースで次を実行する。smokeは実行ごとに新しい出力ディレクトリを作る

   node scripts/smoke.mjs --workspace <専用の新規フォルダ> --powerpoint

   PowerPointがない、COM自動化できない、非対話環境である、または権限がない場合は`not performed`とする。インストール検出だけで`passed`にしない。

11. Golden回帰を確認する場合は、通常生成が終わった後に、smokeが出力したcandidate manifest（`*.manifest.json`）を使って次を実行する

   node scripts/evaluate-golden-regression.mjs --registry benchmarks/starter-goldens/registry.json --candidate-manifest <生成された*.manifest.json> --out <専用の新規フォルダ>/outputs/golden-regression.json

12. 出力されたPPTX、PNG、layout JSON、QAレポート、candidate manifest、pipeline summaryを確認する

変更してよい境界:
- ランタイム探索
- ローカルパス
- OS別の起動方法
- 依存関係の読み込み方法
- renderer adapter
- 専用ワークスペース内の出力先

変更しない境界:
- Prompt A v3.3の意味
- Slide Blueprint v2の意味
- レシピ選択とレイアウト選択
- フォントサイズ計算
- デザインシステム
- QAの判定閾値
- Golden Masterを通常生成の入力や描画テンプレートにしない方針

合格確認:
- 編集可能な`.pptx`が存在する
- native shape countが1以上
- 合成サンプルのraster image countが0
- geometry/package QAのerror countが0
- PNGまたはPDFのレンダリング結果が存在する
- PowerPoint往復検査は`passed`、`failed`、`not performed`のいずれかで記録されている
- Golden回帰は`passed`、`failed`、`not-applicable`、`not performed`を区別している
- 画像しか生成できなかった場合、それを編集可能なPPTXと呼ばない
- `references/public-interface-v1.json`の必須ゲートをすべて満たしていない限り、Condition Cとは報告しない

最終報告の形式:

完了したこと
- ...

使用したTrack
- Reference Track / Porting Track / Blocked
- 判断根拠: ...

生成物
- PPTX:
- Preview:
- QA report:
- Environment report:

確認結果
- Tests:
- Public scan:
- Package manifest:
- Native shapes / raster images:
- Geometry/package QA:
- Golden regression:
- PowerPoint round-trip:
- 到達したCondition:

変更したファイル
- ...

未確認・制約
- ...

次に進める候補
1. ...
2. ...

失敗した場合も、既存成果物を壊して回避しないでください。原因、実行済みの代替確認、再開に必要な最小作業を報告してください。
```
