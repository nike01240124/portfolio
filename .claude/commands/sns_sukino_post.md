# スキノマチガイ Threads 投稿 & 公開コマンド

テーマを受け取り、投稿文の作成 → プレビュー → Threads投稿までを一気通貫で実行する。

## ユーザーからの入力

$ARGUMENTS

---

## 実行フロー

### Phase 1: 投稿文の作成
`/sns_sukino_threads` コマンドと同じ7ステップで投稿文を作成する。
（STEP 1〜7 は sns_sukino_threads.md の定義に準拠）

**必ず守ること:**
- 事前にターゲットの声フォルダを読み込む
- スキノマチガイのトーンを完全再現（静か・短文・余韻）
- 答えを出さない。試食のみ
- テンプレチェック必須
- AI臭さ排除チェック必須

### Phase 2: プレビュー & 確認

#### 通常投稿の場合
```
━━━━━━━━━━━━━━━━━━━━━━
📱 Threads 投稿プレビュー（スキノマチガイ）
━━━━━━━━━━━━━━━━━━━━━━

[投稿文をここに表示]

━━━━━━━━━━━━━━━━━━━━━━
文字数: XX / 500
━━━━━━━━━━━━━━━━━━━━━━
```

#### カルーセル投稿の場合
```
━━━━━━━━━━━━━━━━━━━━━━
📱 Threads カルーセル投稿プレビュー（スキノマチガイ）
━━━━━━━━━━━━━━━━━━━━━━

【1枚目】タイムラインに表示
[1枚目の投稿文]

【2枚目】
[2枚目の投稿文]

【3枚目】タイムライン非表示（濃い見込み客のみ）
[3枚目の投稿文 + noteリンク]

━━━━━━━━━━━━━━━━━━━━━━
```

その後、ユーザーに確認:
**「この内容でThreadsに投稿してOK？」 → YES / NO / 修正指示**

### Phase 3: 投稿実行
ユーザーが「YES」「OK」「いいよ」等で承認した場合のみ、以下を実行:

```bash
node "C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/scripts/threads_post.mjs" "投稿テキスト"
```

投稿成功後:
1. 投稿スケジュールテンプレートに記録
2. 進捗記録ファイルの投稿数を更新
3. 結果を報告: 「投稿完了。次の投稿テーマを出す？」

### Phase 4: エラー時
- API未設定の場合 → セットアップガイドを表示（スキノマチガイ用のAPI設定が必要）
- 投稿失敗の場合 → エラー内容を表示し、手動投稿用のテキストをコピーできる形式で出力

---

## 引数なしの場合
ロードマップから今日の投稿テーマを自動で判定し、提案する:
1. 今日のDay数を計算（開始日: 2026/04/10）
2. ロードマップから該当フェーズを取得
3. 現在の時刻から次の投稿枠（7:00/12:00/20:00/22:00/24:00）を判定
4. 時間帯に合った投稿タイプを提案
5. 「このテーマで投稿を作りますか？」と確認

---

## 関連ファイル
- ペルソナ設計: `C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/04_project/20260409_スキノマチガイThreads復縁アカウント運用/01_ペルソナ設計.md`
- ターゲット分析: `C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/04_project/20260409_スキノマチガイThreads復縁アカウント運用/02_ターゲット分析.md`
- 投稿戦略: `C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/04_project/20260409_スキノマチガイThreads復縁アカウント運用/03_投稿戦略.md`
- ターゲットの声: `C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/04_project/20260409_スキノマチガイThreads復縁アカウント運用/ターゲットの声/`
- ロードマップ: `C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/04_project/20260409_スキノマチガイThreads復縁アカウント運用/05_ロードマップ.md`
- 投稿スケジュール: `C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/04_project/20260409_スキノマチガイThreads復縁アカウント運用/06_投稿スケジュールテンプレート.md`
- 進捗記録: `C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/04_project/20260409_スキノマチガイThreads復縁アカウント運用/進捗記録.md`
- 投稿スクリプト: `C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/scripts/threads_post.mjs`
- API設定: `C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/scripts/threads_config.json`
