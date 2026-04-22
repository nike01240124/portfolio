---
description: MoguLogのコードとデータベースを更新する際の標準プロトコル（絶対ルール）
---

# MoguLog 更新の基本ルール

このワークフローは、ユーザーが「MoguLogの機能追加や修正」を依頼した際に **必ず遵守すべきルール** です。

## 1. 役割分担の徹底
ユーザーの要望を受けた際、変更範囲が「フロントエンド（UIや動作）」なのか、「バックエンド（データベース構造）」なのかを明確に切り分けます。

## 2. フロントエンドの変更（完全自動・AI担当）
UIの変更、計算ロジックの修正、既存のSupabaseテーブルへの読み書き処理の変更など、コードベース（`MoguLog/index.html` など）で完結するものはAIが全自動で反映させます。

1. `replace_file_content` などのツールを使い、ローカルのファイルを直接安全に書き換える。
2. その後、以下のコマンドで手元の変更をGitHubへコミット＆プッシュし、Vercelへ自動デプロイさせる。
   ※PowerShell環境のため、文字化け防止とGitパス指定を必ず含めること。

// turbo
```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $env:PATH += ";C:\Program Files\Git\cmd"; cd "C:\Users\kazuki sogo\K_SUPIRITUAL_Antigravity\MoguLog"; git add index.html; git commit -m "Auto update UI/Features"; git push
```

## 3. バックエンド・DB構造の変更（Supabase SQL・ユーザー担当）
新しい機能のために「新しいデータテーブル」や「既存テーブルへの新しい列（カラム）」が必要な場合、AIはデータベース構造を直接変更できません。

1. 必要な構成変更を判断し、**正確なSQL文（CREATE TABLE や ALTER TABLE）を生成する**。
2. ユーザーに対し、**「Supabase管理画面のSQLエディタに以下のコードを貼り付けて実行（Run）してください」と明確な指示とともにSQL文を渡すこと**。

この手順を遵守し、常にユーザーの負担（コピペや設定作業）を最小化するよう努めてください。
