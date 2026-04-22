/**
 * Threads 自動投稿スクリプト
 *
 * 使い方:
 *   node threads_post.mjs "投稿テキスト"        # テキスト投稿
 *   node threads_post.mjs --dry-run "テキスト"   # 投稿せず確認だけ
 *   node threads_post.mjs --status               # API接続テスト
 *
 * Threads API (v1.0) を使用
 * https://developers.facebook.com/docs/threads/posts
 */

import { readFileSync, writeFileSync, existsSync } from "fs";
import { join } from "path";
import https from "https";

const BASE_DIR = "C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity";
const CONFIG_PATH = join(BASE_DIR, "scripts", "threads_config.json");

// === 設定読み込み ===

function loadConfig() {
  if (!existsSync(CONFIG_PATH)) {
    console.error("[ERROR] threads_config.json が見つかりません");
    console.error("セットアップ: node threads_post.mjs --setup の手順に従ってください");
    process.exit(1);
  }
  return JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
}

// === API通信 ===

function apiRequest(url, method = "GET", body = null) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const options = {
      hostname: urlObj.hostname,
      path: urlObj.pathname + urlObj.search,
      method,
      headers: { "Content-Type": "application/json" },
    };

    if (body) {
      const data = JSON.stringify(body);
      options.headers["Content-Length"] = Buffer.byteLength(data);
    }

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, data });
        }
      });
    });
    req.on("error", reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

// === Threads API 操作 ===

async function createMediaContainer(config, text) {
  const url = `https://graph.threads.net/v1.0/${config.threads_user_id}/threads?media_type=TEXT&text=${encodeURIComponent(text)}&access_token=${config.threads_access_token}`;
  const result = await apiRequest(url, "POST");

  if (result.status !== 200 || !result.data.id) {
    throw new Error(`メディアコンテナ作成失敗: ${JSON.stringify(result.data)}`);
  }
  return result.data.id;
}

async function publishThread(config, creationId) {
  const url = `https://graph.threads.net/v1.0/${config.threads_user_id}/threads_publish?creation_id=${creationId}&access_token=${config.threads_access_token}`;
  const result = await apiRequest(url, "POST");

  if (result.status !== 200 || !result.data.id) {
    throw new Error(`投稿公開失敗: ${JSON.stringify(result.data)}`);
  }
  return result.data.id;
}

async function getProfile(config) {
  const url = `https://graph.threads.net/v1.0/me?fields=id,username,threads_profile_picture_url&access_token=${config.threads_access_token}`;
  return await apiRequest(url, "GET");
}

// === メインコマンド ===

async function postToThreads(text) {
  const config = loadConfig();

  console.log("━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📤 Threads 投稿中...");
  console.log("━━━━━━━━━━━━━━━━━━━━━━");
  console.log("");
  console.log(text);
  console.log("");
  console.log("━━━━━━━━━━━━━━━━━━━━━━");

  // Step 1: メディアコンテナ作成
  console.log("[1/2] メディアコンテナを作成中...");
  const creationId = await createMediaContainer(config, text);
  console.log(`[1/2] OK (ID: ${creationId})`);

  // Step 2: 公開
  console.log("[2/2] 投稿を公開中...");
  const postId = await publishThread(config, creationId);
  console.log(`[2/2] OK (Post ID: ${postId})`);

  console.log("");
  console.log(`✅ 投稿完了！`);
  console.log(`📱 https://www.threads.net/@${config.threads_username}`);

  // 投稿ログを記録
  logPost(text, postId);

  return postId;
}

async function checkStatus() {
  const config = loadConfig();
  console.log("🔍 Threads API 接続テスト中...");

  const result = await getProfile(config);
  if (result.status === 200 && result.data.username) {
    console.log(`✅ 接続OK`);
    console.log(`   アカウント: @${result.data.username}`);
    console.log(`   ユーザーID: ${result.data.id}`);
  } else {
    console.log(`❌ 接続失敗`);
    console.log(`   ${JSON.stringify(result.data)}`);
  }
}

function dryRun(text) {
  console.log("━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🔍 投稿プレビュー（送信されません）");
  console.log("━━━━━━━━━━━━━━━━━━━━━━");
  console.log("");
  console.log(text);
  console.log("");
  console.log("━━━━━━━━━━━━━━━━━━━━━━");
  console.log(`文字数: ${text.length} / 500`);
  if (text.length > 500) {
    console.log("⚠️ 500文字を超えています。短くしてください。");
  } else {
    console.log("✅ 文字数OK");
  }
}

function logPost(text, postId) {
  const logPath = join(BASE_DIR, "scripts", "threads_post_log.jsonl");
  const entry = {
    timestamp: new Date().toISOString(),
    post_id: postId,
    text_preview: text.slice(0, 50),
    char_count: text.length,
  };
  try {
    const line = JSON.stringify(entry) + "\n";
    writeFileSync(logPath, existsSync(logPath) ? readFileSync(logPath, "utf-8") + line : line);
  } catch {
    // ログ失敗は無視
  }
}

function showSetup() {
  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 Threads API セットアップガイド
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Step 1: Meta Developerアカウントを作成
  → https://developers.facebook.com/

Step 2: 新しいアプリを作成
  → 「ビジネス」タイプを選択
  → アプリ名: K_SUPIRITUAL（任意）

Step 3: Threads APIを追加
  → アプリダッシュボード → 製品を追加 → Threads API

Step 4: アクセストークンを取得
  → Threads API → 設定
  → 「Threads テスター」にVOXYニキのアカウントを追加
  → アクセストークンを生成（threads_basic, threads_content_publish 権限）

Step 5: 設定ファイルを編集
  → ${CONFIG_PATH}
  → threads_user_id と threads_access_token を入力

Step 6: 接続テスト
  → node threads_post.mjs --status
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);
}

// === エントリーポイント ===

const args = process.argv.slice(2);

if (args.length === 0 || args[0] === "--help") {
  console.log("使い方:");
  console.log('  node threads_post.mjs "投稿テキスト"');
  console.log('  node threads_post.mjs --dry-run "テキスト"');
  console.log("  node threads_post.mjs --status");
  console.log("  node threads_post.mjs --setup");
  process.exit(0);
}

if (args[0] === "--setup") {
  showSetup();
} else if (args[0] === "--status") {
  await checkStatus();
} else if (args[0] === "--dry-run") {
  const text = args.slice(1).join(" ");
  if (!text) {
    console.error("テキストを指定してください");
    process.exit(1);
  }
  dryRun(text);
} else {
  const text = args.join(" ");
  await postToThreads(text);
}
