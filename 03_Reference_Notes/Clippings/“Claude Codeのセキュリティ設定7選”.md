---
title: "“Claude Codeのセキュリティ設定7選”"
source: "https://showy-politician-f4d.notion.site/Claude-Code-7-33180b19aa4a803093fce1dade94eca1"
author:
published:
created: 2026-04-14
description: "A collaborative AI workspace, built on your company context. Build and orchestrate agents right alongside your team's projects, meetings, and connected apps."
tags:
  - "clippings"
---
No.

165

対象動画

Claude Codeのセキュリティ設定7選

選択

プロンプト集

![](https://showy-politician-f4d.notion.site/image/attachment%3A3a8c3ef5-4a64-4cd6-ba2d-69fe014c590a%3A%E3%83%95%E3%82%9A%E3%83%AD%E3%83%B3%E3%83%95%E3%82%9A%E3%83%88%E3%83%95%E3%82%9A%E3%83%AC%E3%82%BB%E3%82%99%E3%83%B3%E3%83%88.jpg?table=block&id=33180b19-aa4a-8001-a97f-f9763f27055e&spaceId=72c2e29e-a044-45be-9a33-82221ddd9b04&width=1410&userId=&cache=v2)

動画をご覧いただきありがとうございます！

動画内で実演した、Claude Codeの設定をお伝えします。

コピー＆ペーストして、ご自身の内容に書き換えてご活用ください。

本プレゼントは学習用としてご提供しております。ご使用の際は、内容をご確認のうえ、ご自身の判断でご活用ください。なお、ご利用により生じた損害等については、弊社は責任を負いかねます。

#### 参考：プロンプトのコピー方法

（←ここをタップ）

## Claude Code セキュリティ設定ガイド

### 1\. 設定ファイル（コピペ用）

以下をそのまま

.claude/settings.local.json

に貼り付けてください。

{ "permissions": { "deny": \[ "Bash(rm -rf\*)", "Bash(rm -r\*)", "Bash(sudo\*)", "Bash(git push --force\*)", "Bash(chmod 777\*)", "Read(\*\*/.env)", "Read(\*\*/.env.\*)", "Bash(cat \*/.env)", "Bash(cat \*/.env.\*)" \] }, "sandbox": { "enabled": true, "autoAllowBashIfSandboxed": true, "allowUnsandboxedCommands": false, "network": { "allowedDomains": \[ "github.com", "\*.npmjs.org", "registry.yarnpkg.com" \] } } }

### 2\. 各設定の意味

#### deny（拒否リスト）— 絶対に実行させないコマンド

この中に書いたコマンドは、Claude Codeがどんな判断をしても実行されません。確認画面すら出ません。

| 設定 | 意味 |
| --- | --- |
| rm -rf  /  rm -r | フォルダごと確認なしで削除するコマンド。復元不可。 |
| sudo | 管理者権限であらゆる操作ができてしまうコマンド。 |
| git push --force | 本番のコードを強制的に上書きするコマンド。 |
| chmod 777 | ファイルを誰でも読み書きできる状態にしてしまうコマンド。 |
| Read(\*\*/.env) | パスワードやAPIキーが書かれた.envファイルを読ませない設定。 |

#### sandbox — 作業場所の制限

Claude Codeがファイルを書き換えられる範囲を「今作業しているフォルダの中だけ」に制限します。

| 設定 | 意味 |
| --- | --- |
| enabled: true | サンドボックスを有効にする。 |
| autoAllowBashIfSandboxed: true | サンドボックス内のコマンドは確認なしで通す（自動許可モード）。 |
| allowUnsandboxedCommands: false | サンドボックスの外に勝手に出る「抜け道」を塞ぐ。 |

#### network — 通信先の制限

Claude Codeがアクセスできるインターネット上の宛先を、許可したドメインだけに絞ります。許可リストにないドメインへの通信は確認画面が表示されます。

| ドメイン | 用途 |
| --- | --- |
| github.com | ソースコード管理の定番サイト。 |
| \*.npmjs.org | JavaScriptの部品（パッケージ）をダウンロードするサイト。 |
| registry.yarnpkg.com | 同じくパッケージをダウンロードするサイト（Yarn用）。 |

> Pythonを使う方は
> 
> "pypi.org"
> 
> を、GitHubからファイルを直接ダウンロードする場合は
> 
> "\*.githubusercontent.com"
> 
> を追加してください。

### 3\. 設定の入れ方

ステップ1：サンドボックスを有効にする Claude Codeを開いて

/sandbox

と入力。モード選択画面が出たら「Auto-allow」を選んでください。ステップ2：設定ファイルに貼り付ける 上のJSONをコピーして、Claude Codeにこう指示してください： →

.claude/settings.local.json を以下の内容に書き換えて

（上のJSONを貼り付け）

ステップ3：CLAUDE.mdにセキュリティルールを追加する Claude Codeに「CLAUDE.mdに以下のルールを追加して」と指示して、下のテンプレートを貼り付けてください。

#### CLAUDE.md に追加するセキュリティルール（コピペ用）

\## セキュリティルール - ファイルを削除する前は必ず確認すること - 知らないコマンドを実行する前に、日本語でそのコマンドの内容を説明すること ## ツール実行時の許可ルール - ツール実行の許可を求めるときは、必ず日本語で説明・確認を行うこと - 許可を求める際、以下のセキュリティリスクをパーセンテージ(%)で提示すること - パスワードや秘密鍵が外に漏れる可能性 - 外部サーバーにデータが送られる可能性 - 悪意あるコードが勝手に動く可能性 - PCの設定が書き換わる可能性

### 4\. 設定の確認と元に戻す方法

| コマンド | できること |
| --- | --- |
| /permissions | 今の権限設定を一覧表示。Allow / Ask / Deny / Workspace がタブで確認できます。月に一回確認するのがおすすめ。 |
| /sandbox | サンドボックスの状態を確認・切り替え。 |