(() => {
  'use strict';

  const MSG = {
    TRANSLATE: 'TRANSLATE',
    OPEN_OPTIONS: 'OPEN_OPTIONS',
    SELECTION_TRANSLATE: 'SELECTION_TRANSLATE',
  };

  const HOST_ID = 'ait-host';
  let host = null;
  let wrap = null;
  let iconBtn = null;
  let panel = null;
  let lastSelectionText = '';
  let lastAnchorRect = null;
  let requestSeq = 0;
  let hideIconTimer = null;
  /** @type {{ triggerMode: string }} */
  let settings = { triggerMode: 'icon' };

  function loadSettings() {
    chrome.storage.sync.get({ triggerMode: 'icon' }, (data) => {
      settings.triggerMode = data.triggerMode || 'icon';
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    if (changes.triggerMode) {
      settings.triggerMode = changes.triggerMode.newValue || 'icon';
    }
  });

  loadSettings();

  function ensureRoot() {
    if (host && document.documentElement.contains(host)) return wrap;
    host = document.createElement('div');
    host.id = HOST_ID;
    host.style.all = 'initial';
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = chrome.runtime.getURL('src/content/content.css');
    shadow.appendChild(style);
    wrap = document.createElement('div');
    wrap.id = 'ait-root';
    shadow.appendChild(wrap);
    document.documentElement.appendChild(host);
    return wrap;
  }

  function getSelectionInfo() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const text = sel.toString().trim();
    if (!text || text.length > 8000) return null;
    try {
      const range = sel.getRangeAt(0);
      let rect = range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) {
        const rects = range.getClientRects();
        if (!rects.length) return null;
        rect = rects[rects.length - 1];
      }
      return {
        text,
        rect: {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
          bottom: rect.bottom,
          right: rect.right,
        },
      };
    } catch {
      return null;
    }
  }

  function isOurUI(target) {
    if (!target || !host) return false;
    if (target === host) return true;
    const root = typeof target.getRootNode === 'function' ? target.getRootNode() : null;
    return root instanceof ShadowRoot && root.host === host;
  }

  function removeIcon() {
    if (iconBtn) {
      iconBtn.remove();
      iconBtn = null;
    }
  }

  function removePanel() {
    if (panel) {
      panel.remove();
      panel = null;
    }
  }

  function showToast(message) {
    ensureRoot();
    const old = wrap.querySelector('.ait-toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'ait-toast';
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 1600);
  }

  function placeNearRect(el, rect, { offsetY = 8, preferBelow = true } = {}) {
    const rootEl = ensureRoot();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 12;
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.visibility = 'hidden';
    if (!el.parentNode) rootEl.appendChild(el);
    const w = el.offsetWidth || 32;
    const h = el.offsetHeight || 32;

    let left = rect.left + rect.width / 2 - w / 2;
    left = Math.max(pad, Math.min(left, vw - w - pad));

    let top;
    if (preferBelow) {
      top = rect.bottom + offsetY;
      if (top + h > vh - pad) top = rect.top - h - offsetY;
    } else {
      top = rect.top - h - offsetY;
      if (top < pad) top = rect.bottom + offsetY;
    }
    top = Math.max(pad, Math.min(top, vh - h - pad));

    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
    el.style.visibility = 'visible';
  }

  function svgTranslate() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M5 8h14"/><path d="M5 8c0 5 3 9 7 10"/><path d="M19 8c0 5-3 9-7 10"/>
      <path d="M2 12h6"/><path d="M14 20l2-6 2 6"/><path d="M14.5 18h3"/>
    </svg>`;
  }

  function showIcon(rect) {
    removeIcon();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ait-icon-btn';
    btn.title = 'AI 翻译 (Alt+T)';
    btn.setAttribute('aria-label', '翻译选中文本');
    btn.innerHTML = svgTranslate();
    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (lastSelectionText) {
        translateText(lastSelectionText, lastAnchorRect || rect);
      }
    });
    placeNearRect(btn, rect, { offsetY: 6 });
    iconBtn = btn;
  }

  function buildPanelShell() {
    removePanel();
    ensureRoot();
    const el = document.createElement('div');
    el.className = 'ait-panel';
    el.innerHTML = `
      <div class="ait-panel-header">
        <div class="ait-panel-title">
          <span>AI 划词翻译</span>
          <span class="ait-badge">DeepSeek</span>
        </div>
        <div class="ait-header-actions">
          <button type="button" class="ait-icon-action ait-copy" title="复制译文" aria-label="复制">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          </button>
          <button type="button" class="ait-icon-action ait-close" title="关闭" aria-label="关闭">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
      </div>
      <div class="ait-panel-body">
        <div class="ait-source"></div>
        <div class="ait-result-area"></div>
      </div>
      <div class="ait-panel-footer">
        <span class="ait-footer-hint">Alt+T 快捷翻译</span>
        <div>
          <button type="button" class="ait-btn ait-btn-ghost ait-retry">重试</button>
        </div>
      </div>
    `;
    el.querySelector('.ait-close').addEventListener('click', () => removePanel());
    el.addEventListener('mousedown', (e) => e.stopPropagation());
    panel = el;
    return el;
  }

  function setPanelSource(text) {
    if (!panel) return;
    const src = panel.querySelector('.ait-source');
    src.textContent = text;
    src.title = text;
  }

  function setPanelLoading() {
    if (!panel) return;
    panel.querySelector('.ait-result-area').innerHTML = `
      <div class="ait-loading"><span class="ait-spinner"></span><span>正在翻译…</span></div>
    `;
  }

  function setPanelResult(translation) {
    if (!panel) return;
    const area = panel.querySelector('.ait-result-area');
    area.innerHTML = `<div class="ait-result"></div>`;
    area.querySelector('.ait-result').textContent = translation;

    panel.querySelector('.ait-copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(translation);
        showToast('已复制译文');
      } catch {
        showToast('复制失败');
      }
    };
  }

  function setPanelError(message) {
    if (!panel) return;
    const area = panel.querySelector('.ait-result-area');
    const needsSetup = /API Key|设置/i.test(message);
    area.innerHTML = `<div class="ait-error"></div>`;
    const err = area.querySelector('.ait-error');
    err.textContent = message;
    if (needsSetup) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ait-link-btn';
      btn.style.display = 'block';
      btn.style.marginTop = '8px';
      btn.textContent = '打开设置页 →';
      btn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ type: MSG.OPEN_OPTIONS });
      });
      err.appendChild(btn);
    }
  }

  async function translateText(text, rect) {
    lastSelectionText = text;
    lastAnchorRect = rect;
    removeIcon();

    const el = buildPanelShell();
    setPanelSource(text);
    setPanelLoading();
    placeNearRect(
      el,
      rect || {
        left: 24,
        top: 24,
        width: 0,
        height: 0,
        bottom: 80,
        right: 24,
      },
      { offsetY: 10, preferBelow: true }
    );

    const myId = ++requestSeq;
    const requestId = `c-${myId}`;
    panel.querySelector('.ait-retry').onclick = () => translateText(text, rect);

    try {
      const res = await chrome.runtime.sendMessage({
        type: MSG.TRANSLATE,
        text,
        requestId,
      });
      if (myId !== requestSeq) return;
      if (!res?.ok) {
        setPanelError(res?.error || '翻译失败');
        return;
      }
      setPanelResult(res.translation);
      if (rect) placeNearRect(panel, rect, { offsetY: 10 });
    } catch (err) {
      if (myId !== requestSeq) return;
      setPanelError(err?.message || '扩展通信失败，请刷新页面后重试。');
    }
  }

  function handleSelectionGesture() {
    clearTimeout(hideIconTimer);
    hideIconTimer = setTimeout(() => {
      const info = getSelectionInfo();
      if (!info) {
        removeIcon();
        return;
      }
      lastSelectionText = info.text;
      lastAnchorRect = info.rect;

      const mode = settings.triggerMode || 'icon';
      if (mode === 'auto') {
        translateText(info.text, info.rect);
      } else if (mode === 'icon') {
        showIcon(info.rect);
      }
      // hotkey mode: do nothing on selection
    }, 10);
  }

  function onMouseUp(e) {
    if (isOurUI(e.target)) return;
    handleSelectionGesture();
  }

  function onMouseDown(e) {
    if (isOurUI(e.target)) return;
    removeIcon();
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      removeIcon();
      removePanel();
    }
  }

  function onScrollOrResize() {
    removeIcon();
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== MSG.SELECTION_TRANSLATE) return;

    let text = (message.text || '').trim();
    let rect = lastAnchorRect;

    if (message.useCurrentSelection || !text) {
      const info = getSelectionInfo();
      if (info) {
        text = info.text;
        rect = info.rect;
      } else if (lastSelectionText) {
        text = lastSelectionText;
      }
    }

    if (!text) {
      showToast('请先选中要翻译的文本');
      sendResponse?.({ ok: false });
      return;
    }

    if (!rect) {
      rect = {
        left: window.innerWidth / 2 - 40,
        top: 80,
        width: 80,
        height: 20,
        bottom: 100,
        right: window.innerWidth / 2 + 40,
      };
    }

    translateText(text, rect);
    sendResponse?.({ ok: true });
    return true;
  });

  document.addEventListener('mouseup', onMouseUp, true);
  document.addEventListener('mousedown', onMouseDown, true);
  document.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('scroll', onScrollOrResize, true);
  window.addEventListener('resize', onScrollOrResize);
})();
