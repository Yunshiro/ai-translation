import { MSG } from '../shared/constants.js';
import { getSettings } from '../shared/storage.js';
import { translateWithDeepSeek } from '../shared/deepseek.js';

/** @type {Map<string, AbortController>} */
const inflight = new Map();

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'ai-translate-selection',
    title: 'AI 翻译「%s」',
    contexts: ['selection'],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'ai-translate-selection' || !tab?.id) return;
  const text = (info.selectionText || '').trim();
  if (!text) return;
  chrome.tabs.sendMessage(tab.id, {
    type: MSG.SELECTION_TRANSLATE,
    text,
  }).catch(() => {
    // content script may not be ready on restricted pages
  });
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'translate-selection') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  chrome.tabs.sendMessage(tab.id, {
    type: MSG.SELECTION_TRANSLATE,
    useCurrentSelection: true,
  }).catch(() => {});
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  handleMessage(message)
    .then(sendResponse)
    .catch((err) => {
      sendResponse({ ok: false, error: err?.message || String(err) });
    });
  return true; // async
});

/**
 * @param {{ type: string, text?: string, requestId?: string }} message
 */
async function handleMessage(message) {
  switch (message.type) {
    case MSG.GET_SETTINGS: {
      const settings = await getSettings();
      // never expose full key to content if needed later; popup/options need it
      return { ok: true, settings };
    }
    case MSG.OPEN_OPTIONS: {
      await chrome.runtime.openOptionsPage();
      return { ok: true };
    }
    case MSG.TRANSLATE: {
      const text = (message.text || '').trim();
      if (!text) {
        return { ok: false, error: '没有可翻译的文本。' };
      }
      if (text.length > 8000) {
        return { ok: false, error: '选中文本过长（上限约 8000 字），请缩短后重试。' };
      }

      const requestId = message.requestId || `${Date.now()}`;
      // cancel previous same-id request
      inflight.get(requestId)?.abort();
      const controller = new AbortController();
      inflight.set(requestId, controller);

      try {
        const settings = await getSettings();
        const result = await translateWithDeepSeek(text, settings, controller.signal);
        return { ok: true, ...result, requestId };
      } catch (err) {
        if (err?.name === 'AbortError') {
          return { ok: false, error: '请求已取消。', aborted: true };
        }
        throw err;
      } finally {
        inflight.delete(requestId);
      }
    }
    default:
      return { ok: false, error: `未知消息类型: ${message.type}` };
  }
}
