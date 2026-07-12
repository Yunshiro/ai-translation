/** @typedef {'deepseek-v4-flash' | 'deepseek-v4-pro'} DeepSeekModel */

export const DEFAULT_SETTINGS = {
  apiKey: '',
  apiBaseUrl: 'https://api.deepseek.com',
  model: /** @type {DeepSeekModel} */ ('deepseek-v4-flash'),
  targetLang: 'zh-CN',
  sourceLang: 'auto',
  triggerMode: 'icon', // 'icon' | 'auto' | 'hotkey'
  showFloatingIcon: true,
  temperature: 0.3,
  customPrompt: '',
};

export const LANGUAGE_OPTIONS = [
  { value: 'auto', label: '自动检测' },
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'es', label: 'Español' },
  { value: 'ru', label: 'Русский' },
  { value: 'pt', label: 'Português' },
  { value: 'it', label: 'Italiano' },
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'th', label: 'ไทย' },
  { value: 'ar', label: 'العربية' },
];

export const MODEL_OPTIONS = [
  { value: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash（推荐，更快）' },
  { value: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro（更强）' },
];

export const MSG = {
  TRANSLATE: 'TRANSLATE',
  GET_SETTINGS: 'GET_SETTINGS',
  OPEN_OPTIONS: 'OPEN_OPTIONS',
  SELECTION_TRANSLATE: 'SELECTION_TRANSLATE',
};
