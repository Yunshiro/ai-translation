import { LANGUAGE_OPTIONS } from '../shared/constants.js';
import { getSettings, saveSettings } from '../shared/storage.js';

const targetLangEl = document.getElementById('targetLang');
const triggerModeEl = document.getElementById('triggerMode');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const openOptions = document.getElementById('openOptions');

for (const lang of LANGUAGE_OPTIONS.filter((l) => l.value !== 'auto')) {
  const opt = document.createElement('option');
  opt.value = lang.value;
  opt.textContent = lang.label;
  targetLangEl.appendChild(opt);
}

const settings = await getSettings();

if (settings.apiKey?.trim()) {
  statusDot.className = 'dot ok';
  statusText.textContent = `已配置 · ${settings.model || 'deepseek-v4-flash'}`;
} else {
  statusDot.className = 'dot warn';
  statusText.textContent = '未配置 API Key，请先打开设置';
}

targetLangEl.value = settings.targetLang || 'zh-CN';
triggerModeEl.value = settings.triggerMode || 'icon';

targetLangEl.addEventListener('change', async () => {
  await saveSettings({ targetLang: targetLangEl.value });
});

triggerModeEl.addEventListener('change', async () => {
  await saveSettings({ triggerMode: triggerModeEl.value });
});

openOptions.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});
