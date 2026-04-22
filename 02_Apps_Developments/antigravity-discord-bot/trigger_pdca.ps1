# 毎日朝5時にタスクスケジューラ等から実行するためのスクリプト
$url = "http://127.0.0.1:18080/trigger-pdca"

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

try {
    Write-Host "送信先: $url"
    $Response = Invoke-RestMethod -Uri $url -Method Post
    Write-Host "【成功】PDCAサイクル起動トリガーを送信しました。"
    $Response | ConvertTo-Json
} catch {
    Write-Host "【エラー】トリガーの送信に失敗しました。"
    Write-Host "Discord Bot (antigravity-discord-bot) が起動しているか確認してください。"
    Write-Host ""
    Write-Host $_.Exception.Message
}
