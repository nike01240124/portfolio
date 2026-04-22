'use strict';

const { spawn } = require('child_process');
const commandRouter = require('./command-router');

let isProcessing = false;

async function handle(message, command, claudeConfig) {
  // 認証チェック
  if (!claudeConfig.allowed_user_ids.includes(message.author.id)) {
    await message.reply('このコマンドを使用する権限がありません。');
    return;
  }

  // 同時実行制御
  if (isProcessing) {
    await message.reply('Claude Codeが処理中です。完了後に再度お試しください。');
    return;
  }

  const prompt = commandRouter.buildPrompt(command);
  if (!prompt) {
    await message.reply('指示内容が空です。`!help` でコマンド一覧を確認してください。');
    return;
  }

  isProcessing = true;
  let thinkingMsg;

  try {
    // 「考え中...」表示
    const label = command.type === 'skill' ? `スキル \`${command.skill}\`` : '指示';
    thinkingMsg = await message.reply(`Claude Codeが${label}を処理中です...`);

    // Claude Code CLI 呼び出し
    const result = await invokeClaude(prompt, claudeConfig);

    // レスポンス送信
    const cleaned = stripAnsi(result.stdout || '');
    const output = cleaned.trim() || '(出力なし)';
    const chunks = splitResponse(output, 1900, claudeConfig.max_response_chars || 6000);

    // 最初のチャンクで「考え中」メッセージを編集
    await thinkingMsg.edit(chunks[0]);

    // 残りのチャンクをフォローアップ送信
    for (let i = 1; i < chunks.length; i++) {
      await message.channel.send(chunks[i]);
    }

    console.log(`[Claude] 完了: ${command.type} (${prompt.substring(0, 50)})`);

  } catch (err) {
    const errMsg = err.message || String(err);
    console.error('[Claude] エラー:', errMsg);

    const reply = err.timedOut
      ? `Claude Codeがタイムアウトしました（${Math.round(claudeConfig.timeout_ms / 1000)}秒）。`
      : `Claude Codeでエラーが発生しました:\n\`\`\`\n${errMsg.substring(0, 500)}\n\`\`\``;

    if (thinkingMsg) {
      await thinkingMsg.edit(reply);
    } else {
      await message.reply(reply);
    }
  } finally {
    isProcessing = false;
  }
}

function invokeClaude(prompt, config) {
  return new Promise((resolve, reject) => {
    const args = [
      '-p', prompt,
      '--allowedTools', config.allowed_tools,
      '--output-format', 'text',
    ];

    if (config.model) {
      args.push('--model', config.model);
    }

    const path = require('path');
    const wrapperPath = path.join(__dirname, '..', 'run-claude.js');
    const child = spawn(process.execPath, [wrapperPath, ...args], {
      cwd: config.working_directory,
      env: { ...process.env },
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    // タイムアウト
    const timeout = setTimeout(() => {
      child.kill('SIGTERM');
      const err = new Error('タイムアウト');
      err.timedOut = true;
      reject(err);
    }, config.timeout_ms || 300000);

    child.on('close', (code) => {
      clearTimeout(timeout);
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        const errText = stderr.trim() || stdout.trim() || `終了コード: ${code}`;
        reject(new Error(stripAnsi(errText)));
      }
    });

    child.on('error', (err) => {
      clearTimeout(timeout);
      reject(new Error(`Claude Code CLIの起動に失敗しました: ${err.message}`));
    });
  });
}

function stripAnsi(str) {
  return str.replace(/\x1b\[[0-9;]*m/g, '');
}

function splitResponse(text, maxChunkLen, maxTotalChars) {
  // 総文字数制限
  let truncated = false;
  if (text.length > maxTotalChars) {
    text = text.substring(0, maxTotalChars);
    truncated = true;
  }

  const chunks = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= maxChunkLen) {
      chunks.push(remaining);
      break;
    }

    // コードブロック境界やニューラインで分割
    let splitIdx = remaining.lastIndexOf('\n', maxChunkLen);
    if (splitIdx < maxChunkLen * 0.3) {
      // 改行が見つからない場合はスペースで分割
      splitIdx = remaining.lastIndexOf(' ', maxChunkLen);
    }
    if (splitIdx < maxChunkLen * 0.3) {
      // それでもダメならハードカット
      splitIdx = maxChunkLen;
    }

    chunks.push(remaining.substring(0, splitIdx));
    remaining = remaining.substring(splitIdx).trimStart();
  }

  if (truncated) {
    chunks.push('...(出力が長いため省略されました)');
  }

  return chunks;
}

module.exports = { handle };
