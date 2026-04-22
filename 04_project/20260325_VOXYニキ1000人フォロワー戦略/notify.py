"""
K_SUPIRITUAL 秘書通知スクリプト
VOXYニキ Threads 1000人フォロワー戦略

使い方:
  python notify.py morning   # 朝の通知（7:00）
  python notify.py evening   # 夜の進捗確認（22:00）
  python notify.py alert     # 緊急アラート（進捗遅延時）
  python notify.py test      # テスト送信
"""

import json
import sys
import urllib.request
import urllib.parse
from datetime import datetime, date

# 設定ファイル読み込み
CONFIG_PATH = "C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/04_project/20260327_VOXYニキ1000人フォロワー戦略/config.json"

with open(CONFIG_PATH, "r", encoding="utf-8") as f:
    config = json.load(f)

WEBHOOK_URL = config["discord_webhook_url"]
START_DATE = date.fromisoformat(config["start_date"])
END_DATE = date.fromisoformat(config["end_date"])
TARGET = config["target_followers"]

def get_day_number():
    today = date.today()
    return (today - START_DATE).days + 1

def get_remaining_days():
    today = date.today()
    return (END_DATE - today).days

def get_today_theme():
    """ロードマップから今日の投稿テーマを取得"""
    day = get_day_number()
    themes = {
        1:  ("自己紹介・目標宣言", "VOXYへの想い"),
        2:  ("副業登録完了報告", "初チャレンジの緊張"),
        3:  ("1日目の行動記録", "失敗談（正直に）"),
        4:  ("壁にぶつかった話", "それでも続ける理由"),
        5:  ("週次振り返り①", "来週の決意表明"),
        6:  ("副業収益0円報告", "なぜゼロでも諦めないか"),
        7:  ("家族への想い", "娘たちへのメッセージ"),
        8:  ("本業との両立の工夫", "隙間時間の使い方"),
        9:  ("2週間目突入", "フォロワーへの感謝"),
        10: ("Phase1振り返り", "Phase2への意気込み"),
    }
    return themes.get(day, ("今日の投稿テーマ（ロードマップ参照）", "夜の投稿テーマ（ロードマップ参照）"))

def send_discord(content: str, embeds: list = None):
    payload = {"content": content}
    if embeds:
        payload["embeds"] = embeds
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        WEBHOOK_URL,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    with urllib.request.urlopen(req) as resp:
        return resp.status

def morning_notify():
    day = get_day_number()
    remaining = get_remaining_days()
    morning_theme, evening_theme = get_today_theme()

    # フェーズ判定
    if day <= 10:
        phase = "Phase 1｜基盤づくり"
        daily_goal = "+10人"
    elif day <= 20:
        phase = "Phase 2｜エンゲージメント強化"
        daily_goal = "+30人"
    else:
        phase = "Phase 3｜バイラル狙い"
        daily_goal = "+60人"

    embeds = [{
        "title": f"🌅 おはようございます｜Day {day}",
        "description": f"残り **{remaining}日** でフォロワー **{TARGET}人** 達成を目指します。今日も全力で行きましょう！",
        "color": 0xF4A460,
        "fields": [
            {
                "name": "📍 現在のフェーズ",
                "value": phase,
                "inline": True
            },
            {
                "name": "🎯 本日の目標",
                "value": daily_goal,
                "inline": True
            },
            {
                "name": "📝 朝の投稿テーマ（7:00）",
                "value": f"「{morning_theme}」",
                "inline": False
            },
            {
                "name": "🌙 夜の投稿テーマ（21:00）",
                "value": f"「{evening_theme}」",
                "inline": False
            },
            {
                "name": "✅ 本日のチェックリスト",
                "value": (
                    "☐ 朝投稿（7:00）\n"
                    "☐ リプライ活動 10件以上\n"
                    "☐ フォロー活動 20人以上\n"
                    "☐ 夜投稿（21:00）\n"
                    "☐ 夜の進捗報告（22:00）"
                ),
                "inline": False
            }
        ],
        "footer": {
            "text": "K_SUPIRITUAL 秘書 | 投稿作成は /voxy-threads コマンドをどうぞ"
        }
    }]

    send_discord("", embeds=embeds)
    print(f"[OK] 朝の通知を送信しました（Day {day}）")

def evening_notify():
    day = get_day_number()
    remaining = get_remaining_days()

    embeds = [{
        "title": f"🌙 お疲れ様です｜Day {day} 進捗確認",
        "description": "本日の活動お疲れ様でした。進捗を教えてください！",
        "color": 0x5865F2,
        "fields": [
            {
                "name": "📊 報告してほしい内容",
                "value": (
                    "1️⃣ **現在のフォロワー数**\n"
                    "2️⃣ **朝の投稿：完了 / 未完了**\n"
                    "3️⃣ **夜の投稿：完了 / 未完了**\n"
                    "4️⃣ **リプライ件数**\n"
                    "5️⃣ **今日の手応え（一言）**"
                ),
                "inline": False
            },
            {
                "name": "💬 報告方法",
                "value": "Claude Codeを開いて `/secretary 報告` と入力し、上記の内容を教えてください",
                "inline": False
            },
            {
                "name": "⏰ 残り日数",
                "value": f"目標達成まであと **{remaining}日**",
                "inline": True
            }
        ],
        "footer": {
            "text": "K_SUPIRITUAL 秘書 | 報告がない場合は明朝アラートを送ります"
        }
    }]

    send_discord("", embeds=embeds)
    print(f"[OK] 夜の通知を送信しました（Day {day}）")

def alert_notify(reason: str = "進捗遅延"):
    day = get_day_number()

    embeds = [{
        "title": f"⚠️ 緊急アラート｜Day {day}",
        "description": f"**{reason}** が検出されました。スペシャリストチームが改善案を準備します。",
        "color": 0xFF0000,
        "fields": [
            {
                "name": "🚨 状況",
                "value": reason,
                "inline": False
            },
            {
                "name": "🛠️ スペシャリスト総動員",
                "value": (
                    "**SNS戦略家**: 投稿内容・タイミングの見直し\n"
                    "**データアナリスト**: エンゲージメント分析\n"
                    "**コンテンツクリエイター**: バズ投稿の緊急作成\n"
                    "**コーチ**: モチベーション・行動計画の再設計"
                ),
                "inline": False
            },
            {
                "name": "💬 対応方法",
                "value": "Claude Codeで `/secretary 改善案を出してください` と入力してください",
                "inline": False
            }
        ],
        "footer": {
            "text": "K_SUPIRITUAL 秘書 | 諦めたらそこで試合終了です。まだやれます！"
        }
    }]

    send_discord("@here", embeds=embeds)
    print(f"[ALERT] 緊急アラートを送信しました")

def test_notify():
    embeds = [{
        "title": "✅ テスト通知",
        "description": "K_SUPIRITUAL 秘書システムが正常に動作しています！",
        "color": 0x57F287,
        "fields": [
            {
                "name": "📌 設定確認",
                "value": f"プロジェクト: {config['project_name']}\n開始日: {config['start_date']}\n目標: {TARGET}フォロワー",
                "inline": False
            }
        ],
        "footer": {"text": "K_SUPIRITUAL 秘書"}
    }]
    send_discord("", embeds=embeds)
    print("[OK] テスト通知を送信しました")

if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "test"
    reason = sys.argv[2] if len(sys.argv) > 2 else "進捗遅延"

    if mode == "morning":
        morning_notify()
    elif mode == "evening":
        evening_notify()
    elif mode == "alert":
        alert_notify(reason)
    elif mode == "test":
        test_notify()
    else:
        print(f"不明なモード: {mode}")
        print("使い方: python notify.py [morning|evening|alert|test]")
