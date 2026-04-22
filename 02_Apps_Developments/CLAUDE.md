# 開発 共通ルール

## 技術スタック
- 主言語：JavaScript（Node.js）
- パッケージマネージャー：npm
- 主要ライブラリ：discord.js、puppeteer系、playwright

## コーディング方針
- コメントは「なぜそうするか（Why）」を書く。「何をしているか（What）」は不要
- エラーハンドリングは外部API境界のみ
- 抽象化は同じ処理が3回以上出てから
- 機能追加は求められた分だけ。先回りして追加しない

## テスト方針
- testsフォルダ内に test_xxx.js で作成
- 本番環境に影響しないモックより実環境テストを優先

## セキュリティ
- .env に書いた値はコードにハードコードしない
- .gitignore に .env を必ず含める
- APIキー・トークンは絶対にコードに直書きしない

## 主要ボット
- antigravity-discord-bot：Antigravity コミュニティ向け Discord ボット
  - 詳細：`02_Apps_Developments/antigravity-discord-bot/README.md`
