// ============================================
// Antigravity Discord Bot - メインエントリポイント
// ============================================
// 各機能は src/ フォルダ内のモジュールに分割されている
// 元のモノリシックなコードは discord_bot.js.bak にバックアップ

import fs from 'fs';
import path from 'path';
import { Client, GatewayIntentBits, REST, Routes, AttachmentBuilder, MessageFlags } from 'discord.js';

// --- モジュール読み込み ---
import {
    ALLOWED_DISCORD_USER, ALLOWED_DISCORD_USER_IS_ID,
    RUN_STARTUP_TEST, EXIT_AFTER_STARTUP_TEST, TEST_CHANNEL_ID,
    RAW_DUMP_MODE, CHAT_CHANNEL_ID, CHAT_CHANNEL_IDS,
    MEMO_CHANNEL_ID, MEMO_FILE_PATH
} from './src/config.js';
import { state } from './src/state.js';
import { logInteraction } from './src/logging.js';
import { ensureCDP, listAllCDPTargets } from './src/cdp_manager.js';
import {
    injectMessage, checkIsGenerating, waitForGenerationStart,
    getScreenshot, stopGeneration, startNewChat,
    getCurrentModel, getCurrentTitle, getModelList, switchModel,
    getCurrentMode, switchMode,
    getLastResponse
} from './src/dom_operations.js';
import {
    isAuthorizedDiscordUser, sendResponseEmbeds, createInteractionReplyBridge,
    canSendChannel, downloadFile, runStartupLastResponseTest
} from './src/discord_helpers.js';
import { isLowConfidenceResponse } from './src/text_processing.js';
import { ensureWatchDir, setupFileWatcher, setDiscordClient } from './src/file_watcher.js';
import { monitorAIResponse } from './src/monitor.js';

// --- Discord Client 初期化 ---
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages
    ]
});

// --- スラッシュコマンド定義 ---
const commands = [
    {
        name: 'memo',
        description: '日々の感情の流れをメモに追記します',
        options: [
            {
                name: 'text',
                description: '記録したい感情やメモの内容',
                type: 3, // STRING
                required: true,
            },
            {
                name: 'project',
                description: '保存先のプロジェクト',
                type: 3, // STRING
                required: true,
                choices: [
                    { name: '01_kazuki_ai_gyakushu', value: '01_kazuki_ai_gyakushu' },
                    { name: '02_VOXY_NIKI', value: '02_VOXY_NIKI' }
                ]
            }
        ]
    },
    {
        name: 'screenshot',
        description: 'Capture screenshot from Antigravity',
    },
    {
        name: 'stop',
        description: 'Stop generation',
    },
    {
        name: 'newchat',
        description: 'Start a new chat',
    },
    {
        name: 'last_response',
        description: 'Extract latest response and save local raw dump',
    },
    {
        name: 'model',
        description: 'Switch model (leave empty to list available models)',
        options: [
            {
                name: 'number',
                description: 'Model number to switch to',
                type: 4, // INTEGER
                required: false,
            }
        ]
    },
    {
        name: 'conversation',
        description: 'Switch conversation mode (planning/fast)',
        options: [
            {
                name: 'planning',
                description: 'Switch to Planning mode',
                type: 1, // SUB_COMMAND
            },
            {
                name: 'fast',
                description: 'Switch to Fast mode',
                type: 1, // SUB_COMMAND
            }
        ]
    },
    {
        name: 'auto',
        description: 'Enable or disable auto-approval mode',
        options: [
            {
                name: 'on',
                description: 'Enable auto-approval mode',
                type: 1, // SUB_COMMAND
            },
            {
                name: 'off',
                description: 'Disable auto-approval mode',
                type: 1, // SUB_COMMAND
            }
        ]
    },
    {
        name: 'status',
        description: 'Check current mode and auto-approval status',
    },
    {
        name: 'help',
        description: 'Show available commands and usage instructions',
    },
    {
        name: 'window',
        description: 'Manage Antigravity windows (leave number empty to list available windows)',
        options: [
            {
                name: 'number',
                description: 'Window number to select',
                type: 4, // INTEGER
                required: false,
            }
        ]
    },
    {
        name: 'restart',
        description: 'Restart the bot process',
    }
];

// --- Discord イベントハンドラ ---
client.on('error', error => {
    console.error('Discord client error:', error);
});

client.once('clientReady', async () => {
    console.log(`Logged in as ${client.user.tag}`);
    console.log('起動処理中...（数十秒かかる場合があります）');

    setupFileWatcher();
    setDiscordClient(client);

    // CDP接続とスラッシュコマンド登録を並行実行
    const cdpPromise = ensureCDP();
    const commandsPromise = (async () => {
        try {
            console.log('Started refreshing application (/) commands.');
            const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_BOT_TOKEN);
            await rest.put(
                Routes.applicationCommands(client.user.id),
                { body: commands },
            );
            console.log('Successfully reloaded application (/) commands.');
        } catch (error) {
            console.error('Failed to reload application commands:', error);
        }
    })();

    const [cdpResult] = await Promise.allSettled([cdpPromise, commandsPromise]);
    const startupCdp = cdpResult.status === 'fulfilled' ? cdpResult.value : null;

    if (startupCdp) {
        console.log('Auto-connected to Antigravity on startup.');
    } else {
        console.log('Could not auto-connect to Antigravity on startup.');
    }

    console.log('起動完了');

    // Discordに起動完了通知を送信
    try {
        let notifyChannel = null;
        // 1. CHAT_CHANNEL_ID が設定されていればそのチャンネル
        if (CHAT_CHANNEL_ID) {
            notifyChannel = await client.channels.fetch(CHAT_CHANNEL_ID).catch(() => null);
        }
        // 2. lastActiveChannel
        if (!notifyChannel && canSendChannel(state.lastActiveChannel)) {
            notifyChannel = state.lastActiveChannel;
        }
        // 3. 許可ユーザーにDM
        if (!notifyChannel && ALLOWED_DISCORD_USER_IS_ID) {
            const user = await client.users.fetch(ALLOWED_DISCORD_USER).catch(() => null);
            if (user) notifyChannel = await user.createDM().catch(() => null);
        }
        if (notifyChannel) {
            await notifyChannel.send('✅ Bot 起動完了');
        }
    } catch (e) {
        console.error('Failed to send startup notification:', e.message);
    }

    if (RUN_STARTUP_TEST) {
        console.log('[TEST] Startup test mode enabled (--test).');
        if (!TEST_CHANNEL_ID && !ALLOWED_DISCORD_USER_IS_ID && !canSendChannel(state.lastActiveChannel)) {
            console.error('[TEST] Destination is not configured. Provide --test-channel <channel_id> (recommended).');
            if (EXIT_AFTER_STARTUP_TEST) {
                setTimeout(() => process.exit(1), 500);
            }
            return;
        }
        const ok = await runStartupLastResponseTest(client, { ensureCDP, getLastResponseAcrossTargets });
        if (EXIT_AFTER_STARTUP_TEST) {
            const exitCode = ok ? 0 : 1;
            console.log(`[TEST] Completed. Exiting with code ${exitCode}.`);
            setTimeout(() => process.exit(exitCode), 800);
        } else {
            console.log('[TEST] Completed. Keeping bot alive because --test-keepalive is enabled.');
        }
    }
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    if (!isAuthorizedDiscordUser(interaction.user)) {
        logInteraction('SECURITY', `Unauthorized access attempt from UserID: ${interaction.user.id} (${interaction.user.username})`);
        if (!interaction.replied && !interaction.deferred) {
            try {
                await interaction.reply({ content: 'Unauthorized.', flags: MessageFlags.Ephemeral });
            } catch (e) {
                if (e?.code !== 10062) {
                    console.error('Failed to send unauthorized reply:', e);
                }
            }
        }
        return;
    }

    try {
        state.lastActiveChannel = interaction.channel;
        const { commandName } = interaction;

        await interaction.deferReply();

        if (commandName === 'memo') {
            const text = interaction.options.getString('text');
            const projectName = interaction.options.getString('project');
            
            const baseDir = state.WORKSPACE_ROOT || path.join('c:', 'Users', 'kazuki sogo', 'K_SUPIRITUAL_Antigravity');
            const logPath = path.join(baseDir, '01_Persona_Projects', projectName, 'EmotionLogs', '感情ログ.md');
            
            try {
                // Ensure directory exists
                const logDir = path.dirname(logPath);
                if (!fs.existsSync(logDir)) {
                    fs.mkdirSync(logDir, { recursive: true });
                }

                // Format timestamp
                const now = new Date();
                const timeStr = now.toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' });
                
                // Append text
                const formattedText = `\n### ${timeStr}\n${text}\n`;
                fs.appendFileSync(logPath, formattedText, 'utf8');

                await interaction.editReply(`✅ メモを記録しました\n\`\`\`\n${text}\n\`\`\``);
            } catch (error) {
                console.error('Failed to write memo:', error);
                await interaction.editReply(`❌ メモの記録に失敗しました: ${error.message}`);
            }
            return;
        }

        if (commandName === 'window') {
            const num = interaction.options.getInteger('number');
            const targets = await listAllCDPTargets();

            if (num === null) {
                if (targets.length === 0) {
                    await interaction.editReply('No available windows found.');
                    return;
                }

                const selected = state.explicitTargetUrl;
                const list = targets.map((t, i) => {
                    const isSelected = selected === t.webSocketDebuggerUrl;
                    return `${isSelected ? '>' : ' '} ${i + 1}. ${t.title} (port ${t.port})`;
                }).join('\n');

                await interaction.editReply(`Available windows:\n\n${list}\n\nUse /window number:<n> to select one.`);
                return;
            }

            if (num < 1 || num > targets.length) {
                await interaction.editReply(`Number must be between 1 and ${targets.length}.`);
                return;
            }

            const target = targets[num - 1];
            state.explicitTargetUrl = target.webSocketDebuggerUrl;

            if (state.cdpConnection) {
                state.cdpConnection.ws.close();
                state.cdpConnection = null;
            }

            const newCdp = await ensureCDP();
            if (newCdp) {
                await interaction.editReply(`Selected window: ${target.title}`);
                return;
            }
            await interaction.editReply(`Failed to connect to: ${target.title}`);
            return;
        }

        const cdp = await ensureCDP();
        if (!cdp) {
            await interaction.editReply('CDP not found. Is Antigravity running?');
            return;
        }

        if (commandName === 'screenshot') {
            const ss = await getScreenshot(cdp);
            if (ss) {
                await interaction.editReply({ files: [new AttachmentBuilder(ss, { name: 'ss.png' })] });
            } else {
                await interaction.editReply('Failed to capture screenshot.');
            }
            return;
        }

        if (commandName === 'stop') {
            const stopped = await stopGeneration(cdp);
            if (stopped) {
                state.isGenerating = false;
                await interaction.editReply('Generation stopped.');
            } else {
                await interaction.editReply('No active generation.');
            }
            return;
        }

        if (commandName === 'newchat') {
            const result = await startNewChat(cdp);
            if (!result.success) {
                const reason = result.reason || 'unknown';
                await interaction.editReply(`New chat did not complete. reason=${reason} (see discord_interaction.log)`);
                return;
            }

            state.isGenerating = false;
            await new Promise(r => setTimeout(r, 3000));

            logInteraction('NEWCHAT', 'New chat request only.');
            await interaction.editReply('New chat request completed.');
            return;
        }

        if (commandName === 'last_response') {
            await interaction.editReply('Extracting latest response from current Antigravity chat...');
            let response = null;
            try {
                response = await getLastResponse(cdp);
            } catch (e) {
                logInteraction('ERROR', `last_response extraction failed: ${e?.message || String(e)}`);
            }

            if (!response?.text) {
                await interaction.editReply('No response could be extracted from the current chat history.');
                return;
            }
            if (isLowConfidenceResponse(response)) {
                await interaction.editReply('Extraction failed: detected IDE chrome content instead of chat history. Check active Antigravity window.');
                return;
            }

            let sent = false;
            try {
                sent = await sendResponseEmbeds(createInteractionReplyBridge(interaction, ''), response, '');
            } catch (e) {
                logInteraction('ERROR', `last_response sendResponseEmbeds failed: ${e?.message || String(e)}`);
            }

            if (sent) {
                await interaction.editReply('Latest response extracted and saved locally.');
            } else {
                await interaction.editReply('Response extraction succeeded, but local dump handling failed.');
            }
            return;
        }

        if (commandName === 'model') {
            const num = interaction.options.getInteger('number');

            if (num === null) {
                const current = await getCurrentModel(cdp);
                const models = await getModelList(cdp);
                if (models.length === 0) {
                    await interaction.editReply('Could not read model list.');
                    return;
                }
                const list = models.map((m, i) => `${m === current ? '>' : ' '} ${i + 1}. ${m}`).join('\n');
                await interaction.editReply(`Current model: ${current || 'unknown'}\n\n${list}\n\nUse /model number:<n> to switch.`);
                return;
            }

            if (num < 1) {
                await interaction.editReply('Number must be >= 1.');
                return;
            }
            const models = await getModelList(cdp);
            if (num > models.length) {
                await interaction.editReply(`Number must be between 1 and ${models.length}.`);
                return;
            }
            const result = await switchModel(cdp, models[num - 1]);
            if (result.success) {
                await interaction.editReply(`Switched model to ${result.model}.`);
            } else {
                await interaction.editReply(`Failed to switch model: ${result.reason}`);
            }
            return;
        }

        if (commandName === 'conversation') {
            const subcommand = interaction.options.getSubcommand();

            const result = await switchMode(cdp, subcommand);
            if (result.success) {
                await interaction.editReply(`Switched conversation mode to ${result.mode}.`);
            } else {
                await interaction.editReply(`Failed to switch mode: ${result.reason}`);
            }
            return;
        }

        if (commandName === 'auto') {
            const subcommand = interaction.options.getSubcommand();

            if (subcommand === 'on') {
                state.autoApproveMode = true;
                await interaction.editReply('Auto-approval mode has been turned **ON**.');
            } else if (subcommand === 'off') {
                state.autoApproveMode = false;
                await interaction.editReply('Auto-approval mode has been turned **OFF**.');
            }
            return;
        }

        if (commandName === 'status') {
            const title = await getCurrentTitle(cdp);
            const model = await getCurrentModel(cdp);
            const mode = await getCurrentMode(cdp);

            let currentWindowStr = 'unknown';
            try {
                const targets = await listAllCDPTargets();
                const activeTarget = targets.find(t => t.webSocketDebuggerUrl === state.explicitTargetUrl) || targets[0];
                if (activeTarget) {
                    currentWindowStr = activeTarget.title || 'unnamed window';
                }
            } catch (e) {
                console.error('Failed to get current window for status:', e);
            }

            const modeStr = mode || 'unknown';
            const autoStr = state.autoApproveMode ? 'ON' : 'OFF';
            await interaction.editReply(`**Antigravity Status**\n- Title: \`${title || 'unknown'}\`\n- Model: \`${model || 'unknown'}\`\n- Mode: \`${modeStr}\`\n- Auto-approval: \`${autoStr}\`\n- Window: \`${currentWindowStr}\``);
            return;
        }

        if (commandName === 'restart') {
            logInteraction('RESTART', 'Bot restart requested via /restart command.');
            await interaction.editReply('Restarting bot... (start_bot.bat で起動している場合、自動で再起動されます)');
            setTimeout(() => process.exit(42), 1500);
            return;
        }

        if (commandName === 'help') {
            const helpText = `
**Antigravity Discord Bot Commands**

**/status**
Check the current Antigravity title, model, mode, and auto-approval state.

**/auto [on|off]**
Manage auto-approval mode for \`Run\` and \`Allow Once\` actions.
- \`/auto on\`: Enables auto-approval.
- \`/auto off\`: Disables auto-approval.

**/model [list|number]**
Switch the AI model (e.g., GPT-4, Claude 3).
- \`/model\`: Lists available models.
- \`/model number:1\`: Selects model #1 from the list.

**/conversation [planning|fast]**
Switch the agent's operating mode.
- \`/conversation planning\`: Switches to Planning mode (waits for approval).
- \`/conversation fast\`: Switches to Fast mode (acts immediately).

**/window [number]**
Manage which VSCode/IDE window to connect to via CDP.
- \`/window\`: Lists available windows.
- \`/window number:1\`: Selects window #1 from the list.

**/restart**
Restart the bot process. Requires start_bot.bat for auto-restart.
`;
            await interaction.editReply(helpText.trim());
            return;
        }
    } catch (error) {
        console.error('Interaction Error:', error);
        try {
            if (interaction.deferred || interaction.replied) {
                await interaction.editReply({ content: `Error: ${error.message}` });
            } else {
                await interaction.reply({ content: `Error: ${error.message}`, flags: MessageFlags.Ephemeral });
            }
        } catch (innerError) {
            console.error('Failed to send error reply:', innerError);
        }
    }
});

client.on('messageCreate', async message => {
    if (!isAuthorizedDiscordUser(message.author)) return;
    if (message.author.bot) return;

    // メモ専用チャンネル: ファイル追記のみ行い、Antigravityには送らず終了
    if (MEMO_CHANNEL_ID && message.channel.id === MEMO_CHANNEL_ID) {
        if (!MEMO_FILE_PATH) return;
        const text = (message.content || '').trim();
        if (!text) return;
        try {
            const today = new Date();
            const y = today.getFullYear();
            const m = String(today.getMonth() + 1).padStart(2, '0');
            const d = String(today.getDate()).padStart(2, '0');
            const quoted = text.split('\n').map(line => `> ${line}`).join('\n');
            const entry = `\n**【日付】:** ${y}/${m}/${d}\n**【生の言葉（そのままコピー）】:**\n${quoted}\n\n---\n`;
            fs.appendFileSync(MEMO_FILE_PATH, entry, 'utf8');
            try { await message.react('📝'); } catch (e) { }
            logInteraction('MEMO', `Appended to ${MEMO_FILE_PATH}`);
        } catch (e) {
            console.error('Failed to append memo:', e);
            try { await message.reply(`❌ メモの追記に失敗しました: ${e.message}`); } catch (_) { }
        }
        return;
    }

    if (CHAT_CHANNEL_IDS.size > 0 && !CHAT_CHANNEL_IDS.has(message.channel.id)) return;

    if (message.content.startsWith('/')) return;
    state.lastActiveChannel = message.channel;
    let messageText = message.content || '';

    const messageCommand = String(messageText || '').trim().toLowerCase();

    if (messageCommand === '!last_response' || messageCommand === '!lastresponse' || messageCommand === '!lr') {
        const cdp = await ensureCDP();
        if (!cdp) {
            await message.reply('CDP not found. Is Antigravity running?');
            return;
        }

        let response = null;
        try {
            response = await getLastResponse(cdp);
        } catch (e) {
            logInteraction('ERROR', `message last_response extraction failed: ${e?.message || String(e)}`);
        }

        if (!response?.text) {
            await message.reply('No response could be extracted from current chat history.');
            return;
        }
        if (isLowConfidenceResponse(response)) {
            await message.reply('Extraction failed: detected IDE chrome content instead of chat history. Check active Antigravity window.');
            return;
        }

        let sent = false;
        try {
            sent = await sendResponseEmbeds(message, response, '');
        } catch (e) {
            logInteraction('ERROR', `message last_response sendResponseEmbeds failed: ${e?.message || String(e)}`);
        }
        if (!sent) {
            await message.reply('Response extraction succeeded, but local dump handling failed.');
        }
        return;
    }

    if (message.attachments.size > 0) {
        const uploadDir = path.join(state.WORKSPACE_ROOT, 'discord_uploads');
        if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

        const downloadedFiles = [];
        for (const [, attachment] of message.attachments) {
            try {
                const fileName = `${Date.now()}_${path.basename(attachment.name)}`;
                const filePath = path.join(uploadDir, fileName);
                const fileData = await downloadFile(attachment.url);
                fs.writeFileSync(filePath, fileData);
                downloadedFiles.push({ name: attachment.name, path: filePath });
                logInteraction('UPLOAD', `Downloaded: ${attachment.name} -> ${filePath}`);
            } catch (e) {
                logInteraction('UPLOAD_ERROR', `Failed to download ${attachment.name}: ${e.message}`);
            }
        }

        if (downloadedFiles.length > 0) {
            const fileInfo = downloadedFiles.map(f => `[attachment: ${f.name}] saved at ${f.path}`).join('\n');
            messageText = messageText ? `${messageText}\n\n${fileInfo}` : fileInfo;
        }
    }

    if (!messageText) return;
    const cdp = await ensureCDP();
    if (!cdp) return;

    const res = await injectMessage(cdp, messageText);
    if (res.ok) {
        try {
            await message.react('✅');
        } catch (e) {
            console.error('Failed to react to message:', e);
        }
        monitorAIResponse(message, cdp);
    } else {
        if (res.error) message.reply(`Error: ${res.error}`);
    }
});

// --- メイン実行 ---
(async () => {
    try {
        if (!ALLOWED_DISCORD_USER) {
            throw new Error('DISCORD_ALLOWED_USER_ID is missing in .env');
        }
        if (!ALLOWED_DISCORD_USER_IS_ID) {
            console.warn('[CONFIG] DISCORD_ALLOWED_USER_ID is not numeric. Username fallback is active; Discord user ID is recommended.');
        }
        await ensureWatchDir();
        console.log(`Watching directory: ${state.WORKSPACE_ROOT || '(disabled)'}`);
        if (RUN_STARTUP_TEST) {
            console.log('[TEST] --test detected. Startup auto-test will run after login.');
            if (TEST_CHANNEL_ID) {
                console.log(`[TEST] Using DISCORD_TEST_CHANNEL_ID=${TEST_CHANNEL_ID}`);
            } else {
                console.log('[TEST] No test channel configured. Set --test-channel <channel_id> or DISCORD_TEST_CHANNEL_ID.');
            }
        }
        client.login(process.env.DISCORD_BOT_TOKEN);

        // --- ローカルAPIサーバー起動（PDCA等の自動化トリガー用） ---
        const http = await import('http');
        const localServer = http.createServer(async (req, res) => {
            if (req.url === '/trigger-pdca' && req.method === 'POST') {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ status: 'ok', message: 'PDCA trigger received' }));

                const cdp = await ensureCDP();
                if (!cdp) {
                    console.error('[PDCA] Antigravity CDP not found');
                    return;
                }

                let notifyChannel = null;
                if (CHAT_CHANNEL_ID) notifyChannel = await client.channels.fetch(CHAT_CHANNEL_ID).catch(() => null);
                if (!notifyChannel && canSendChannel(state.lastActiveChannel)) notifyChannel = state.lastActiveChannel;
                if (!notifyChannel && ALLOWED_DISCORD_USER_IS_ID) {
                    const user = await client.users.fetch(ALLOWED_DISCORD_USER).catch(() => null);
                    if (user) notifyChannel = await user.createDM().catch(() => null);
                }

                if (notifyChannel) {
                    await notifyChannel.send('🔄 **【システム自動実行】毎朝のPDCAサイクルと改善案の作成を開始します...**');
                }

                const prompt = `【システム自動実行：朝5時のPDCAサイクル】
以下の指示に従って、えんつ～るから前々日のインサイトを取得し、改善案と新しい投稿案を出力してください。

1. 必ず手元のツール（read_url_contentやコマンドなど）を使って以下のURLからインサイト情報を取得してください。
   URL (GET): https://script.google.com/macros/s/AKfycby9SQ868kOa1ZTGxO7RcuFbhNc0htGXMSfyFd2FCbhj99I59Z0TJbgGaUOCoRMVAlnV/exec
2. 取得したデータに対し、以下の基準で「伸びた/伸びていない」を分析してください。
   ・返信(コメント)が1個以上ついているもの
   ・表示数(インプレッション数)が3000回以上
   ・表示数に対するいいねの割合が5%以上
3. 分析結果（良かった点、課題点等）と、それを踏まえた「今日使えるThreadsの新しい投稿案」を考え、Discordに出力してください。作成を依頼された場合は、そのまま sns_post_creation の最終フロー（えんつ～るへの自動登録）まで完了させてください。`;

                await injectMessage(cdp, prompt);
            } else {
                res.writeHead(404);
                res.end();
            }
        });

        localServer.listen(18080, '127.0.0.1', () => {
            console.log('Local API Server (for Auto-Triggers) is running at http://127.0.0.1:18080');
        });

    } catch (e) {
        console.error('Fatal Error:', e);
        process.exit(1);
    }
})();
