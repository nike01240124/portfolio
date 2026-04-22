import { Client, GatewayIntentBits } from 'discord.js';
import { readFileSync, appendFileSync } from 'fs';
import { join } from 'path';

// 設定ファイルの読み込み
const CONFIG_PATH = join(process.cwd(), 'scripts', 'discord_bot_config.json');
let config;
try {
  config = JSON.parse(readFileSync(CONFIG_PATH, 'utf-8'));
} catch (error) {
  console.error("設定ファイル(discord_bot_config.json)の読み込みに失敗しました。");
  process.exit(1);
}

const TOKEN = config.bot_token;
const TARGET_CHANNEL_ID = config.target_channel_id;
const MEMO_FILE_PATH = config.memo_file_path;

if (!TOKEN || TOKEN.includes("ここに発行したBotトークンを貼り付けてください")) {
  console.error("エラー: discord_bot_config.json に正しいBotトークンを設定してください。");
  process.exit(1);
}

if (!TARGET_CHANNEL_ID || TARGET_CHANNEL_ID.includes("ここに監視対象のチャンネルIDを貼り付けてください")) {
  console.error("エラー: discord_bot_config.json に正しいチャンネルIDを設定してください。");
  process.exit(1);
}

// Botクライアントの作成
// メッセージの内容(MessageContent)を取得するためのインテントを指定します
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

client.once('ready', () => {
  console.log(`✅ Botが起動しました！ ログイン名: ${client.user.tag}`);
  console.log(`📡 指定されたチャンネル(${TARGET_CHANNEL_ID})のメッセージを監視し、ファイルへ追記します。`);
});

client.on('messageCreate', (message) => {
  // ボット自身の発言や指定チャンネル以外の書き込みは無視する
  if (message.author.bot) return;
  if (message.channelId !== TARGET_CHANNEL_ID) return;

  // メッセージ内容の取得
  const content = message.content.trim();
  if (!content) return;

  const now = new Date();
  const dateStr = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
  
  // テンプレートに沿ったフォーマットを作成
  // ※ユーザーの発言から「属性」などを自動判別するのは難しいため、
  // 発言をそのまま書き込み、深掘り欄などは空欄として用意します。
  const logEntry = `\n**【日付】:** ${dateStr}
**【生の言葉（そのままコピー）】:**
> ${content.replace(/\n/g, '\n> ')}

---
`;

  try {
    appendFileSync(MEMO_FILE_PATH, logEntry, 'utf-8');
    console.log(`[OK] メモを追記しました: ${content.substring(0, 20)}...`);
    
    // 受信したことのリアクションを付ける（任意）
    message.react('📝').catch(() => {});
  } catch (err) {
    console.error("ファイルの書き込みに失敗しました:", err);
  }
});

client.login(TOKEN);
