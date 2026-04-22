# VOXYニキ Threads 投稿 & 公開コマンド

テーマを受け取り、投稿文の作成 → プレビュー → Threads投稿までを一気通貫で実行する。

## ユーザーからの入力

$ARGUMENTS

---

## 実行フロー

### Phase 1: 投稿文の作成
`/sns_voxy_threads` コマンドと同じ7ステップで投稿文を作成する。
（STEP 1〜7 は sns_voxy_threads.md の定義に準拠）

ペルソナ・トーン・ルールは以下を厳守:
- VOXYニキ（@voxy_kaitai）のキャラクターを完全再現
- 熱血・泥臭い・初心者感
- 「ぜひフォローして応援してください🔥」を必ず含める
- AI臭さ排除チェック必須

### Phase 2: プレビュー & 確認
投稿文が完成したら、以下を表示:

```
━━━━━━━━━━━━━━━━━━━━━━
📱 Threads 投稿プレビュー
━━━━━━━━━━━━━━━━━━━━━━

[投稿文をここに表示]

━━━━━━━━━━━━━━━━━━━━━━
文字数: XX / 500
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
1. 進捗記録ファイルの投稿ステータスを「完了」に更新
2. 結果を報告: 「✅ 投稿完了！次のアクションは？」

### Phase 4: エラー時
- API未設定の場合 → セットアップガイドを表示
- 投稿失敗の場合 → エラー内容を表示し、クリップボードコピー用のテキストを出力（手動投稿できるように）

---

## 引数なしの場合
ロードマップから今日の投稿テーマを自動で判定し、提案する:
1. 今日のDay数を計算
2. ロードマップから該当フェーズ・テーマを取得
3. 「今日のテーマは "〇〇" で投稿を作りますか？」と確認

---

## 関連ファイル
- 投稿スクリプト: `C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/scripts/threads_post.mjs`
- API設定: `C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/scripts/threads_config.json`
- ペルソナ詳細: `/sns_voxy_threads` コマンドを参照
- 進捗記録: `C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/04_project/20260325_VOXYニキ1000人フォロワー戦略/02_進捗記録.md`
