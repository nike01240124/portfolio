param ()

# 日本語文字化け対策
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$projectDir = "C:\Users\kazuki sogo\K_SUPIRITUAL_Antigravity\04_project"
$limitDate = (Get-Date).AddDays(-30)

# 対象フォルダが存在するか確認
if (-not (Test-Path $projectDir)) {
    exit
}

# 30日以上更新されていないサブフォルダを取得
$oldFolders = Get-ChildItem -Path $projectDir -Directory | Where-Object { $_.LastWriteTime -lt $limitDate }

if ($oldFolders.Count -gt 0) {
    # メッセージボックスを表示するためにWPFのアセンブリをロード
    Add-Type -AssemblyName PresentationFramework
    
    foreach ($folder in $oldFolders) {
        # 削除確認ダイアログの表示
        $msgBox = [System.Windows.MessageBox]::Show(
            "プロジェクトフォルダ '$($folder.Name)' は30日以上更新されていません。今すぐ完全に削除しますか？`n`n削除しない場合は「いいえ」を選択してください。",
            "古いプロジェクトの削除確認",
            [System.Windows.MessageBoxButton]::YesNo,
            [System.Windows.MessageBoxImage]::Warning
        )
        
        # はいを選択した場合のみ削除を実行
        if ($msgBox -eq 'Yes') {
            try {
                Remove-Item -Path $folder.FullName -Recurse -Force
                [System.Windows.MessageBox]::Show(
                    "'$($folder.Name)' を完全に削除しました。", 
                    "削除完了", 
                    [System.Windows.MessageBoxButton]::OK, 
                    [System.Windows.MessageBoxImage]::Information
                )
            } catch {
                [System.Windows.MessageBox]::Show(
                    "エラーが発生しました。`n$_", 
                    "削除エラー", 
                    [System.Windows.MessageBoxButton]::OK, 
                    [System.Windows.MessageBoxImage]::Error
                )
            }
        }
    }
}
