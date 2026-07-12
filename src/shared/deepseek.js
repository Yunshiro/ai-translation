import { DEFAULT_SETTINGS } from './constants.js';

/**
 * Build system + user prompts for translation.
 * @param {string} text
 * @param {typeof DEFAULT_SETTINGS} settings
 */
export function buildMessages(text, settings) {
  const target = settings.targetLang === 'auto' ? '中文' : langLabel(settings.targetLang);
  const source =
    settings.sourceLang === 'auto'
      ? '自动检测源语言'
      : `源语言为 ${langLabel(settings.sourceLang)}`;

  const system =
    settings.customPrompt?.trim() ||
    [
      '你是一个专业的翻译引擎。',
      '任务：将用户给出的文本准确翻译为目标语言。',
      '要求：',
      '1. 只输出译文本身，不要解释、不要加引号、不要前缀（如「译文：」）。',
      '2. 保留原文的段落结构与合理的标点。',
      '3. 专有名词可保留原文或采用通用译法。',
      '4. 若原文已是目标语言，则做润色，使表达更自然。',
    ].join('\n');

  const user = [
    `目标语言：${target}`,
    `源语言：${source}`,
    '',
    '待翻译文本：',
    text,
  ].join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

function langLabel(code) {
  const map = {
    'zh-CN': '简体中文',
    'zh-TW': '繁體中文',
    en: 'English',
    ja: '日本語',
    ko: '한국어',
    fr: 'Français',
    de: 'Deutsch',
    es: 'Español',
    ru: 'Русский',
    pt: 'Português',
    it: 'Italiano',
    vi: 'Tiếng Việt',
    th: 'ไทย',
    ar: 'العربية',
  };
  return map[code] || code;
}

/**
 * Call DeepSeek Chat Completions API.
 * @param {string} text
 * @param {typeof DEFAULT_SETTINGS} settings
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ translation: string, usage?: object }>}
 */
export async function translateWithDeepSeek(text, settings, signal) {
  if (!settings.apiKey?.trim()) {
    throw new Error('未配置 API Key。请在扩展设置中填写 DeepSeek API Key。');
  }

  const base = (settings.apiBaseUrl || DEFAULT_SETTINGS.apiBaseUrl).replace(/\/$/, '');
  const url = `${base}/v1/chat/completions`;

  const legacyMap = {
    'deepseek-chat': 'deepseek-v4-flash',
    'deepseek-reasoner': 'deepseek-v4-pro',
  };
  const model =
    legacyMap[settings.model] || settings.model || 'deepseek-v4-flash';

  const body = {
    model,
    messages: buildMessages(text, settings),
    temperature: typeof settings.temperature === 'number' ? settings.temperature : 0.3,
    stream: false,
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey.trim()}`,
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    let detail = '';
    try {
      const errJson = await res.json();
      detail = errJson?.error?.message || JSON.stringify(errJson);
    } catch {
      detail = await res.text();
    }
    if (res.status === 401) {
      throw new Error('API Key 无效或已过期，请检查设置。');
    }
    if (res.status === 429) {
      throw new Error('请求过于频繁或额度不足，请稍后重试。');
    }
    throw new Error(`DeepSeek API 错误 (${res.status}): ${detail || res.statusText}`);
  }

  const data = await res.json();
  const translation = data?.choices?.[0]?.message?.content?.trim();
  if (!translation) {
    throw new Error('API 返回空结果，请重试。');
  }

  return {
    translation,
    usage: data.usage,
  };
}
