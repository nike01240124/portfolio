'use strict';

/**
 * コマンド解析・プリセット展開・ルーティング
 */

function parse(text, presets = {}) {
  // !help
  if (text === '!help') {
    return { type: 'help', text: getHelpText(presets) };
  }

  // プリセットコマンド: !voxy, !secretary, !post 等
  for (const [prefix, preset] of Object.entries(presets)) {
    if (text === prefix || text.startsWith(prefix + ' ')) {
      const args = text.slice(prefix.length).trim();
      return { type: 'skill', skill: preset.skill, args };
    }
  }

  // !claude /スキル名 <引数>
  if (text.startsWith('!claude /')) {
    const rest = text.slice('!claude '.length);
    const spaceIdx = rest.indexOf(' ');
    if (spaceIdx === -1) {
      return { type: 'skill', skill: rest, args: '' };
    }
    return { type: 'skill', skill: rest.slice(0, spaceIdx), args: rest.slice(spaceIdx + 1).trim() };
  }

  // !claude <自由テキスト>
  if (text.startsWith('!claude ')) {
    const prompt = text.slice('!claude '.length).trim();
    if (prompt) {
      return { type: 'freeform', prompt };
    }
  }

  // マッチなし → 既存の進捗トラッカーに委譲
  return null;
}

function buildPrompt(parsed) {
  if (parsed.type === 'skill') {
    return parsed.args ? `${parsed.skill} ${parsed.args}` : parsed.skill;
  }
  if (parsed.type === 'freeform') {
    return parsed.prompt;
  }
  return '';
}

function getHelpText(presets = {}) {
  let text = '**Claude Code Discord コマンド一覧**\n\n';
  text += '`!claude <指示>` — Claude Codeに自由に指示を出す\n';
  text += '`!claude /<スキル名> <引数>` — Claude Codeのスキルを呼び出す\n\n';

  const presetEntries = Object.entries(presets);
  if (presetEntries.length > 0) {
    text += '**プリセットコマンド:**\n';
    for (const [prefix, preset] of presetEntries) {
      text += `\`${prefix} <引数>\` — ${preset.description}\n`;
    }
    text += '\n';
  }

  text += '`!help` — このヘルプを表示\n';
  text += '\n**例:**\n';
  text += '```\n!claude CLAUDE.mdの内容を教えて\n!claude /voxy-threads 朝の投稿作って\n!voxy 今日のネタ考えて\n!secretary 今週の課題を整理して\n```';

  return text;
}

module.exports = { parse, buildPrompt, getHelpText };
