Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "C:\Users\kazuki sogo\K_SUPIRITUAL_Antigravity\02_Apps_Developments\claude-discord-bot"
WshShell.Run "cmd /c cd /d ""C:\Users\kazuki sogo\K_SUPIRITUAL_Antigravity\02_Apps_Developments\claude-discord-bot"" && ""C:\Program Files\nodejs\node.exe"" bot.js >> bot.log 2>&1", 0, False
