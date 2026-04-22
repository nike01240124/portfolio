# K_SUPIRITUAL 秘書通知スクリプト（PowerShell版）
# 使い方:
#   powershell -File notify.ps1 morning
#   powershell -File notify.ps1 evening
#   powershell -File notify.ps1 alert "進捗遅延"
#   powershell -File notify.ps1 test

param(
    [string]$Mode = "test",
    [string]$Reason = "進捗遅延"
)

$ConfigPath = "C:\Users\kazuki sogo\K_SUPIRITUAL_Antigravity\04_project\20260327_VOXYニキ1000人フォロワー戦略\config.json"
$Config = Get-Content $ConfigPath | ConvertFrom-Json

$WebhookUrl = $Config.discord_webhook_url
$StartDate = [datetime]::Parse($Config.start_date)
$EndDate = [datetime]::Parse($Config.end_date)
$Target = $Config.target_followers

$Today = Get-Date
$DayNumber = ([int](($Today.Date - $StartDate.Date).TotalDays)) + 1
$RemainingDays = [int](($EndDate.Date - $Today.Date).TotalDays)

function Get-TodayTheme {
    $themes = @{
        1  = @("自己紹介・目標宣言", "VOXYへの想い")
        2  = @("副業登録完了報告", "初チャレンジの緊張")
        3  = @("1日目の行動記録", "失敗談（正直に）")
        4  = @("壁にぶつかった話", "それでも続ける理由")
        5  = @("週次振り返り①", "来週の決意表明")
        6  = @("副業収益0円報告", "なぜゼロでも諦めないか")
        7  = @("家族への想い", "娘たちへのメッセージ")
        8  = @("本業との両立の工夫", "隙間時間の使い方")
        9  = @("2週間目突入", "フォロワーへの感謝")
        10 = @("Phase1振り返り", "Phase2への意気込み")
    }
    if ($themes.ContainsKey($DayNumber)) {
        return $themes[$DayNumber]
    }
    return @("今日の投稿テーマ（ロードマップ参照）", "夜の投稿テーマ（ロードマップ参照）")
}

function Send-Discord {
    param([hashtable]$Payload)
    $Json = $Payload | ConvertTo-Json -Depth 10
    Invoke-RestMethod -Uri $WebhookUrl -Method Post -Body $Json -ContentType "application/json; charset=utf-8"
}

switch ($Mode) {
    "morning" {
        $Themes = Get-TodayTheme
        if ($DayNumber -le 10) { $Phase = "Phase 1｜基盤づくり"; $DailyGoal = "+10人" }
        elseif ($DayNumber -le 20) { $Phase = "Phase 2｜エンゲージメント強化"; $DailyGoal = "+30人" }
        else { $Phase = "Phase 3｜バイラル狙い"; $DailyGoal = "+60人" }

        $Payload = @{
            embeds = @(@{
                title = "🌅 おはようございます｜Day $DayNumber"
                description = "残り **$RemainingDays 日** でフォロワー **$Target 人** 達成を目指します！"
                color = 16032992
                fields = @(
                    @{ name = "📍 現在のフェーズ"; value = $Phase; inline = $true }
                    @{ name = "🎯 本日の目標"; value = $DailyGoal; inline = $true }
                    @{ name = "📝 朝の投稿テーマ（7:00）"; value = "「$($Themes[0])」"; inline = $false }
                    @{ name = "🌙 夜の投稿テーマ（21:00）"; value = "「$($Themes[1])」"; inline = $false }
                    @{ name = "✅ 本日のチェックリスト"; value = "☐ 朝投稿（7:00）`n☐ リプライ活動 10件以上`n☐ フォロー活動 20人以上`n☐ 夜投稿（21:00）`n☐ 夜の進捗報告（22:00）"; inline = $false }
                )
                footer = @{ text = "K_SUPIRITUAL 秘書 | 投稿作成は /voxy-threads コマンドをどうぞ" }
            })
        }
        Send-Discord -Payload $Payload
        Write-Host "[OK] 朝の通知を送信しました（Day $DayNumber）"
    }

    "evening" {
        $Payload = @{
            embeds = @(@{
                title = "🌙 お疲れ様です｜Day $DayNumber 進捗確認"
                description = "本日の活動お疲れ様でした。進捗を教えてください！"
                color = 5789682
                fields = @(
                    @{ name = "📊 報告してほしい内容"; value = "1️⃣ **現在のフォロワー数**`n2️⃣ **朝の投稿：完了 / 未完了**`n3️⃣ **夜の投稿：完了 / 未完了**`n4️⃣ **リプライ件数**`n5️⃣ **今日の手応え（一言）**"; inline = $false }
                    @{ name = "💬 報告方法"; value = "Claude Code を開いて ``/secretary 報告`` と入力してください"; inline = $false }
                    @{ name = "⏰ 残り日数"; value = "目標達成まであと **$RemainingDays 日**"; inline = $true }
                )
                footer = @{ text = "K_SUPIRITUAL 秘書 | 報告がない場合は翌朝アラートを送ります" }
            })
        }
        Send-Discord -Payload $Payload
        Write-Host "[OK] 夜の通知を送信しました（Day $DayNumber）"
    }

    "alert" {
        $Payload = @{
            content = "@here"
            embeds = @(@{
                title = "⚠️ 緊急アラート｜Day $DayNumber"
                description = "**$Reason** が検出されました。スペシャリストチームが改善案を準備します。"
                color = 16711680
                fields = @(
                    @{ name = "🚨 状況"; value = $Reason; inline = $false }
                    @{ name = "🛠️ スペシャリスト総動員"; value = "**SNS戦略家**: 投稿内容・タイミングの見直し`n**データアナリスト**: エンゲージメント分析`n**コンテンツクリエイター**: バズ投稿の緊急作成`n**コーチ**: 行動計画の再設計"; inline = $false }
                    @{ name = "💬 対応方法"; value = "Claude Code で ``/secretary 改善案を出してください`` と入力してください"; inline = $false }
                )
                footer = @{ text = "K_SUPIRITUAL 秘書 | 諦めたらそこで試合終了です。まだやれます！" }
            })
        }
        Send-Discord -Payload $Payload
        Write-Host "[ALERT] 緊急アラートを送信しました"
    }

    "test" {
        $Payload = @{
            embeds = @(@{
                title = "✅ テスト通知"
                description = "K_SUPIRITUAL 秘書システムが正常に動作しています！"
                color = 5742903
                fields = @(
                    @{ name = "📌 設定確認"; value = "プロジェクト: $($Config.project_name)`n開始日: $($Config.start_date)`n目標: $Target フォロワー`n本日: Day $DayNumber"; inline = $false }
                )
                footer = @{ text = "K_SUPIRITUAL 秘書" }
            })
        }
        Send-Discord -Payload $Payload
        Write-Host "[OK] テスト通知を送信しました"
    }
}
