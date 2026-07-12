import {
  DEFAULT_SETTINGS,
  LANGUAGE_OPTIONS,
  MODEL_OPTIONS,
  MSG,
} from '../shared/constants.js';
import { getSettings, saveSettings } from '../shared/storage.js';

const form = document.getElementById('settingsForm');
const formMsg = document.getElementById('formMsg');
const tempVal = document.getElementById('tempVal');
const toggleKey = document.getElementById('toggleKey');
const testBtn = document.getElementById('testBtn');

const fields = {
  apiKey: document.getElementById('apiKey'),
  apiBaseUrl: document.getElementById('apiBaseUrl'),
  model: document.getElementById('model'),
  sourceLang: document.getElementById('sourceLang'),
  targetLang: document.getElementById('targetLang'),
  triggerMode: document.getElementById('triggerMode'),
  temperature: document.getElementById('temperature'),
  customPrompt: document.getElementById('customPrompt'),
};

function fillSelect(el, options, { excludeAuto = false } = {}) {
  el.innerHTML = '';
  for (const opt of options) {
    if (excludeAuto && opt.value === 'auto') continue;
    const o = document.createElement('option');
    o.value = opt.value;
    o.textContent = opt.label;
    el.appendChild(o);
  }
}

fillSelect(fields.model, MODEL_OPTIONS);
fillSelect(fields.sourceLang, LANGUAGE_OPTIONS);
fillSelect(fields.targetLang, LANGUAGE_OPTIONS, { excludeAuto: true });

function showMsg(text, type) {
  formMsg.textContent = text;
  formMsg.className = `form-msg ${type || ''}`;
}

function readForm() {
  return {
    apiKey: fields.apiKey.value.trim(),
    apiBaseUrl: fields.apiBaseUrl.value.trim() || DEFAULT_SETTINGS.apiBaseUrl,
    model: fields.model.value,
    sourceLang: fields.sourceLang.value,
    targetLang: fields.targetLang.value,
    triggerMode: fields.triggerMode.value,
    temperature: Number(fields.temperature.value),
    customPrompt: fields.customPrompt.value,
  };
}

function applySettings(s) {
  fields.apiKey.value = s.apiKey || '';
  fields.apiBaseUrl.value = s.apiBaseUrl || DEFAULT_SETTINGS.apiBaseUrl;
  // migrate legacy model ids if still stored
  const legacyMap = {
    'deepseek-chat': 'deepseek-v4-flash',
    'deepseek-reasoner': 'deepseek-v4-pro',
  };
  const model = legacyMap[s.model] || s.model || DEFAULT_SETTINGS.model;
  fields.model.value = MODEL_OPTIONS.some((m) => m.value === model)
    ? model
    : DEFAULT_SETTINGS.model;
  fields.sourceLang.value = s.sourceLang || 'auto';
  fields.targetLang.value = s.targetLang || 'zh-CN';
  fields.triggerMode.value = s.triggerMode || 'icon';
  fields.temperature.value = String(
    typeof s.temperature === 'number' ? s.temperature : DEFAULT_SETTINGS.temperature
  );
  tempVal.textContent = fields.temperature.value;
  fields.customPrompt.value = s.customPrompt || '';
}

const settings = await getSettings();
applySettings(settings);

fields.temperature.addEventListener('input', () => {
  tempVal.textContent = fields.temperature.value;
});

toggleKey.addEventListener('click', () => {
  const isPw = fields.apiKey.type === 'password';
  fields.apiKey.type = isPw ? 'text' : 'password';
  toggleKey.textContent = isPw ? '隐藏' : '显示';
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = readForm();
  if (!data.apiKey) {
    showMsg('请填写 API Key', 'err');
    fields.apiKey.focus();
    return;
  }
  await saveSettings(data);
  showMsg('已保存', 'ok');
});

testBtn.addEventListener('click', async () => {
  const data = readForm();
  if (!data.apiKey) {
    showMsg('请先填写 API Key', 'err');
    return;
  }
  // persist temporarily so background uses latest values for test
  await saveSettings(data);
  showMsg('正在测试…', '');
  testBtn.disabled = true;
  try {
    const res = await chrome.runtime.sendMessage({
      type: MSG.TRANSLATE,
      text: 'Hello, world!',
      requestId: `test-${Date.now()}`,
    });
    if (!res?.ok) {
      showMsg(res?.error || '测试失败', 'err');
      return;
    }
    showMsg(`连接成功：${res.translation}`, 'ok');
  } catch (err) {
    showMsg(err?.message || '测试失败', 'err');
  } finally {
    testBtn.disabled = false;
  }
});
