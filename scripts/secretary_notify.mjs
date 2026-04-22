/**
 * K_SUPIRITUAL 統括秘書 — 全プロジェクト横断通知スクリプト
 *
 * 使い方:
 *   node secretary_notify.mjs morning   # 朝のデイリーブリーフィング（7:00）
 *   node secretary_notify.mjs evening   # 夜の進捗確認リマインド（22:00）
 *   node secretary_notify.mjs report    # 停滞プロジェクト改善案レポート
 *   node secretary_notify.mjs test      # テスト送信
 */

import { readFileSync, readdirSync, statSync } from "fs";
import { join, resolve } from "path";
import https from "https";

// === 設定 ===
const BASE_DIR = "C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity";
const PROJECT_DIR = join(BASE_DIR, "04_project");
const CONFIG_PATH = join(BASE_DIR, "scripts", "secretary_config.json");

const config = JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
const WEBHOOK_URL = config.discord_webhook_url;

// === ユーティリティ ===

function getLatestMtime(dirPath) {
  let latest = null;
  try {
    const entries = readdirSync(dirPath, { withFileTypes: true, recursive: true });
    for (const entry of entries) {
      if (entry.isFile()) {
        const fullPath = join(entry.parentPath || entry.path, entry.name);
        try {
          const mtime = statSync(fullPath).mtime;
          if (!latest || mtime > latest) latest = mtime;
        } catch { /* skip */ }
      }
    }
  } catch { /* skip */ }
  return latest;
}

function scanProjects() {
  const projects = [];
  let entries;
  try {
    entries = readdirSync(PROJECT_DIR, { withFileTypes: true });
  } catch {
    return projects;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;

    const name = entry.name;
    const dateStr = name.slice(0, 8);
    const projectName = name.slice(9);

    const year = parseInt(dateStr.slice(0, 4));
    const month = parseInt(dateStr.slice(4, 6)) - 1;
    const day = parseInt(dateStr.slice(6, 8));
    if (isNaN(year) || isNaN(month) || isNaN(day)) continue;

    const startDate = new Date(year, month, day);
    const folderPath = join(PROJECT_DIR, name);
    const lastModified = getLatestMtime(folderPath) || startDate;
    const lastModDate = new Date(lastModified);
    lastModDate.setHours(0, 0, 0, 0);

    const daysSinceUpdate = Math.floor((today - lastModDate) / 86400000);
    const daysActive = Math.floor((today - startDate) / 86400000);

    let status;
    if (daysSinceUpdate >= 3) status = "停滞";
    else if (daysSinceUpdate >= 1) status = "注意";
    else status = "順調";

    projects.push({
      name: projectName,
      folder: folderPath,
      startDate: startDate.toISOString().slice(0, 10),
      lastModified: lastModDate.toISOString().slice(0, 10),
      daysSinceUpdate,
      daysActive,
      status,
    });
  }

  return projects;
}

function statusEmoji(status) {
  return { "順調": "\u2705", "注意": "\u26a0\ufe0f", "停滞": "\U0001f6d1", "緊急": "\U0001f6a8" }[status] || "\u2753";
}

function statusEmojiUnicode(status) {
  return { "順調": "✅", "注意": "⚠️", "停滞": "🛑", "緊急": "🚨" }[status] || "❓";
}

function sendDiscord(content = "", embeds = null) {
  return new Promise((resolve, reject) => {
    const payload = { content };
    if (embeds) payload.embeds = embeds;
    const data = JSON.stringify(payload);

    const url = new URL(WEBHOOK_URL);
    const options = {
      hostname: url.hostname,
      path: url.pathname,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(data),
      },
    };

    const req = https.request(options, (res) => {
      res.on("data", () => {});
      res.on("end", () => resolve(res.statusCode));
    });
    req.on("error", reject);
    req.write(data);
    req.end();
  });
}

// === 通知モード ===

async function morningNotify() {
  const projects = scanProjects();
  const today = new Date();
  const dateStr = `${today.getFullYear()}/${String(today.getMonth() + 1).padStart(2, "0")}/${String(today.getDate()).padStart(2, "0")}`;
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
  const weekday = weekdays[today.getDay()];

  const stalled = projects.filter((p) => p.status === "停滞");
  const caution = projects.filter((p) => p.status === "注意");
  const ok = projects.filter((p) => p.status === "順調");

  const projectLines = projects.map(
    (p) => `${statusEmojiUnicode(p.status)} **${p.name}** — 最終更新: ${p.daysSinceUpdate}日前`
  );

  const actionLines = stalled.map(
    (p, i) =>
      `${i + 1}. **${p.name}**: ${p.daysSinceUpdate}日間停滞中 → \`/secretary 改善\` で改善案を確認`
  );

  const fields = [
    {
      name: "📊 全体ステータス",
      value: `稼働中: **${ok.length}件** | 注意: **${caution.length}件** | 停滞: **${stalled.length}件**`,
      inline: false,
    },
    {
      name: "📁 プロジェクト一覧",
      value: projectLines.length > 0 ? projectLines.join("\n") : "プロジェクトなし",
      inline: false,
    },
  ];

  if (actionLines.length > 0) {
    fields.push({
      name: "🚨 要対応（停滞プロジェクト）",
      value: actionLines.join("\n"),
      inline: false,
    });
  }

  fields.push({
    name: "✅ 今日やること",
    value: "Claude Codeで `/secretary 今日のタスク` と入力してください",
    inline: false,
  });

  const embeds = [
    {
      title: `🌌 K_SUPIRITUAL デイリーブリーフィング（${dateStr} ${weekday}曜日）`,
      description: "おはようございます。本日のプロジェクト状況をお伝えします。",
      color: 0xf4a460,
      fields,
      footer: { text: "K_SUPIRITUAL 統括秘書 | 答えるだけで前に進めます" },
    },
  ];

  await sendDiscord(stalled.length > 0 ? "@here" : "", embeds);
  console.log(`[OK] 朝のブリーフィングを送信しました（${dateStr}）`);
}

async function eveningNotify() {
  const projects = scanProjects();
  const today = new Date();
  const dateStr = `${today.getFullYear()}/${String(today.getMonth() + 1).padStart(2, "0")}/${String(today.getDate()).padStart(2, "0")}`;

  const stalled = projects.filter((p) => ["停滞", "注意"].includes(p.status));

  const fields = [
    {
      name: "📝 本日の報告をお願いします",
      value:
        "Claude Codeを開いて `/secretary 報告` と入力し、\n今日やったこと・成果・困っていることを教えてください。\n\n**秘書が整理して、明日のアクションまで落とし込みます。**",
      inline: false,
    },
  ];

  if (stalled.length > 0) {
    const stalledNames = stalled.map((p) => p.name).join(", ");
    fields.push({
      name: "⚠️ 停滞中のプロジェクト",
      value: `**${stalledNames}** が止まっています。改善案を用意しています。\n\`/secretary 改善\` で確認できます。`,
      inline: false,
    });
  }

  const embeds = [
    {
      title: `🌙 本日の振り返り（${dateStr}）`,
      description: "お疲れ様でした。今日の進捗を教えてください。",
      color: 0x5865f2,
      fields,
      footer: { text: "K_SUPIRITUAL 統括秘書 | 報告がない場合、明朝アラートを送ります" },
    },
  ];

  await sendDiscord("", embeds);
  console.log(`[OK] 夜のリマインドを送信しました（${dateStr}）`);
}

async function reportNotify() {
  const projects = scanProjects();
  const stalled = projects.filter((p) => ["停滞", "注意"].includes(p.status));

  if (stalled.length === 0) {
    await sendDiscord("", [
      {
        title: "✅ 全プロジェクト順調です",
        description: "停滞しているプロジェクトはありません。この調子で進めましょう！",
        color: 0x57f287,
        footer: { text: "K_SUPIRITUAL 統括秘書" },
      },
    ]);
    console.log("[OK] 全プロジェクト順調レポートを送信しました");
    return;
  }

  for (const p of stalled) {
    const embeds = [
      {
        title: `${statusEmojiUnicode(p.status)} ${p.name} — ${p.status}（${p.daysSinceUpdate}日間更新なし）`,
        description: "スペシャリストチームが改善案を準備しました。",
        color: p.status === "停滞" ? 0xff0000 : 0xffa500,
        fields: [
          {
            name: "📅 状況",
            value: `開始: ${p.startDate} | 最終更新: ${p.lastModified} | 経過: ${p.daysActive}日`,
            inline: false,
          },
          {
            name: "🔍 スペシャリスト分析",
            value:
              "**プロダクトマネージャー**: スコープが大きすぎないか？最小単位に分割を検討\n**コーチ**: 行動の最初のステップが明確か確認。5分で終わるタスクに分解\n**データアナリスト**: KPIの設定は適切か？達成可能な中間目標を再設定",
            inline: false,
          },
          {
            name: "🎯 次のアクション",
            value: "Claude Codeで `/secretary 改善` と入力して具体的な改善案を確認してください",
            inline: false,
          },
        ],
        footer: { text: "K_SUPIRITUAL 統括秘書 | 止まっていても、再開すれば前に進めます" },
      },
    ];

    await sendDiscord(p.status === "停滞" ? "@here" : "", embeds);
  }

  console.log(`[OK] ${stalled.length}件の改善レポートを送信しました`);
}

async function testNotify() {
  const projects = scanProjects();
  const now = new Date();
  const dateStr = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  await sendDiscord("", [
    {
      title: "✅ 統括秘書システム テスト送信",
      description: "K_SUPIRITUAL 統括秘書システムが正常に動作しています！",
      color: 0x57f287,
      fields: [
        { name: "📁 検出プロジェクト数", value: `**${projects.length}件**`, inline: true },
        { name: "📅 実行日時", value: dateStr, inline: true },
        {
          name: "📋 プロジェクト",
          value: projects.map((p) => `${statusEmojiUnicode(p.status)} ${p.name}`).join("\n") || "なし",
          inline: false,
        },
      ],
      footer: { text: "K_SUPIRITUAL 統括秘書" },
    },
  ]);
  console.log("[OK] テスト通知を送信しました");
}

// === メイン ===
const mode = process.argv[2] || "test";

switch (mode) {
  case "morning":
    await morningNotify();
    break;
  case "evening":
    await eveningNotify();
    break;
  case "report":
    await reportNotify();
    break;
  case "test":
    await testNotify();
    break;
  default:
    console.log(`不明なモード: ${mode}`);
    console.log("使い方: node secretary_notify.mjs [morning|evening|report|test]");
}
