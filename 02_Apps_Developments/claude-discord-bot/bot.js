const { Client, GatewayIntentBits, Events } = require('discord.js');
const fs = require('fs');
const path = require('path');
const commandRouter = require('./modules/command-router');
const claudeHandler = require('./modules/claude-handler');

const CONFIG_PATH = path.join(__dirname, 'bot-config.json');
const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));

const PROGRESS_PATH = 'C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/04_project/20260325_VOXYニキ1000人フォロワー戦略/02_進捗記録.md';
const PROJECT_CONFIG_PATH = 'C:/Users/kazuki sogo/K_SUPIRITUAL_Antigravity/04_project/20260325_VOXYニキ1000人フォロワー戦略/config.json';
const projectConfig = JSON.parse(fs.readFileSync(PROJECT_CONFIG_PATH, 'utf8'));

const START_DATE = new Date(projectConfig.start_date);
const END_DATE = new Date(projectConfig.end_date);
const TARGET = projectConfig.target_followers;

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

function getDayNumber() {
  const today = new Date();
  return Math.floor((today - START_DATE) / (1000 * 60 * 60 * 24)) + 1;
}

function getRemainingDays() {
  const today = new Date();
  return Math.ceil((END_DATE - today) / (1000 * 60 * 60 * 24));
}

function parseReport(text) {
  const result = { followers: null, morningPost: null, eveningPost: null, replies: null };

  const fMatch = text.match(/(\d+)\s*人/) || text.match(/フォロワ[ーｰ]?\s*[:：]\s*(\d+)/);
  if (fMatch) result.followers = fMatch[1];

  if (/朝/.test(text)) result.morningPost = /未完了|してない|できてない/.test(text) ? '未完了' : '完了';
  if (/夜/.test(text)) result.eveningPost = /未完了|してない|できてない/.test(text) ? '未完了' : '完了';

  const rMatch = text.match(/リプ[ライ]?\s*[:：]?\s*(\d+)/) || text.match(/(\d+)\s*件/);
  if (rMatch) result.replies = rMatch[1];

  return result;
}

function updateProgress(parsed, rawText) {
  const today = new Date();
  const dateStr = `${today.getFullYear()}/${String(today.getMonth()+1).padStart(2,'0')}/${String(today.getDate()).padStart(2,'0')}`;
  const dayNum = getDayNumber();
  const f = parsed.followers || '-';
  const mp = parsed.morningPost || '-';
  const ep = parsed.eveningPost || '-';
  const r = parsed.replies || '-';
  const note = rawText.substring(0, 40).replace(/\n/g, ' ');

  let content = fs.readFileSync(PROGRESS_PATH, 'utf8');
  const newRow = `| ${dateStr} | ${f} | - | ${mp} | ${ep} | ${r} | Day${dayNum}: ${note} |`;
  const pattern = new RegExp(`\| ${dateStr.replace(/\//g, '\/')} \|.*`);

  if (pattern.test(content)) {
    content = content.replace(pattern, newRow);
  } else {
    content += '\n' + newRow;
  }
  fs.writeFileSync(PROGRESS_PATH, content, 'utf8');
  return { dateStr, dayNum, f, mp, ep, r };
}

function analyzePace(followers) {
  if (!followers) return null;
  const f = parseInt(followers);
  const day = getDayNumber();
  let expected = day <= 10 ? day * 10 : day <= 20 ? 100 + (day - 10) * 30 : 400 + (day - 20) * 60;
  const remaining = TARGET - f;
  const days = getRemainingDays();
  const needed = days > 0 ? Math.ceil(remaining / days) : 0;
  const gap = expected - f;
  const status = gap <= 0 ? '✅' : gap > 20 ? '🚨' : '⚠️';
  const msg = gap <= 0
    ? `目標ペース通りです！このまま続けましょう！`
    : `目標より${gap}人遅れています。1日${needed}人ペースが必要です。`;
  return { status, msg, needed, remaining, days };
}

client.once(Events.ClientReady, (c) => {
  console.log(`[秘書Bot] 起動: ${c.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;
  if (message.channel.id !== config.channel_id) return;

  const text = message.content.trim();

  // Claude Code コマンド処理
  const command = commandRouter.parse(text, config.claude?.presets);
  if (command) {
    if (command.type === 'help') {
      await message.reply(command.text);
    } else {
      await claudeHandler.handle(message, command, config.claude);
    }
    return;
  }

  const isReport = /報告|フォロワ|\d+人|朝|夜|リプ/.test(text);

  if (text === 'ヘルプ' || text === 'help') {
    await message.reply(
      '**📋 進捗報告の方法**\n\n以下の形式で送ってください：\n```\n報告\nフォロワー: 15人\n朝投稿: 完了\n夜投稿: 完了\nリプライ: 12件\n```\n\nまたは一行で：「15人、朝完了、夜完了、リプ12件」'
    );
    return;
  }

  if (!isReport) return;

  try {
    const parsed = parseReport(text);
    const updated = updateProgress(parsed, text);
    const pace = analyzePace(parsed.followers);

    let reply = `✅ **Day ${updated.dayNum} の進捗を記録しました！**\n\n`;
    reply += `📊 **記録内容**\n`;
    reply += `フォロワー数: **${updated.f}人**\n`;
    reply += `朝の投稿: ${updated.mp === '完了' ? '✅' : '❌'} ${updated.mp}\n`;
    reply += `夜の投稿: ${updated.ep === '完了' ? '✅' : '❌'} ${updated.ep}\n`;
    reply += `リプライ: **${updated.r}件**\n\n`;

    if (pace) {
      reply += `${pace.status} **ペース分析**\n${pace.msg}\n`;
      reply += `残り${pace.days}日 / 目標まであと**${pace.remaining}人**\n\n`;
    }
    reply += '💡 投稿作成はClaude Codeで `/voxy-threads` をどうぞ';

    await message.reply(reply);
    console.log(`[秘書Bot] 記録完了: Day${updated.dayNum} フォロワー${updated.f}人`);

    if (pace && pace.status === '🚨') {
      await message.channel.send(`⚠️ **進捗アラート**\n${pace.msg}\nClaude Codeで \`/secretary 改善案を出してください\` と入力してください！`);
    }

  } catch (err) {
    console.error('[秘書Bot] エラー:', err);
    await message.reply('⚠️ 記録中にエラーが発生しました。もう一度お試しください。');
  }
});

client.login(config.bot_token);
