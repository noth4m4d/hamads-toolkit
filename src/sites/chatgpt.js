'use strict';
// ChatGPT adapter: overrides the Gemini defaults in core.js with ChatGPT's DOM.
// Selectors checked against chatgpt.com (Nov 2026). If ChatGPT changes its page, start here.
(() => {
  if (!/(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$/.test(location.hostname)) return;

  Object.assign(PT.site, {
    id: 'chatgpt',
    name: 'ChatGPT',
    // ChatGPT already has Projects (synced folders), so ours would only duplicate them.
    folders: false,
    archive: true,
    chipGap: 58, // clear the "ChatGPT can make mistakes" line just above the box
    nativeDrag: false,
    lazyHistory: false,
  });

  const ROW = 'nav a[href*="/c/"]';

  Object.assign(PT.S, {
    row: ROW,
    menuBtn: [
      'button[aria-label="Chat actions"]',
      'button[data-testid$="-options"]',
      'button[aria-haspopup="menu"]',
    ].join(','),
    deleteItem: '[data-testid="delete-chat-menu-item"]',
    confirm: '[data-testid="delete-conversation-confirm-button"]',
    dialog: '[role="dialog"], [role="alertdialog"]',
    sidebar: 'nav[aria-label="Chat history"], nav',
    editor: ['[data-composer-body] [contenteditable="true"]', '#prompt-textarea[contenteditable="true"]', 'textarea#prompt-textarea'].join(','),
    turns: '[data-conversation-role], [data-message-author-role]',
  });

  const idOf = (href) => href?.match(/\/c\/([\w-]{8,})/)?.[1] || null;

  PT.findRows = () => [...document.querySelectorAll(ROW)].filter((a) => idOf(a.getAttribute('href')));

  PT.rowKey = (row) => idOf(row.getAttribute('href')) || 'title:' + PT.rowTitle(row);

  PT.rowTitle = (row) => {
    const label = row.getAttribute('aria-label');
    if (label?.trim()) return label.trim();
    const leaf = [...row.querySelectorAll('span, div')].find(
      (e) => !e.closest('.pt-check') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    );
    return (leaf || row).textContent.trim().replace(/\s+/g, ' ') || 'Untitled chat';
  };

  PT.findSidebar = (rows = PT.findRows()) => rows[0]?.closest('nav') || null;

  // The whole sidebar entry (link + trailing buttons).
  PT.rowWrap = (row) => row.closest('.group') || row;

  // ChatGPT's menus (Radix) open on pointerdown, not click.
  PT.press = (btn) => {
    const opts = { bubbles: true, cancelable: true, button: 0, buttons: 1, pointerType: 'mouse', isPrimary: true, view: window };
    btn.dispatchEvent(new PointerEvent('pointerdown', opts));
    btn.dispatchEvent(new MouseEvent('mousedown', opts));
    btn.dispatchEvent(new PointerEvent('pointerup', { ...opts, buttons: 0 }));
    btn.dispatchEvent(new MouseEvent('mouseup', { ...opts, buttons: 0 }));
  };

  PT.findDeleteItem = () => {
    const direct = [...document.querySelectorAll(PT.S.deleteItem)].find(PT.visible);
    if (direct) return direct;
    const items = [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].filter(PT.visible);
    // Delete is the red item; fall back to its label.
    return items.find((i) => /text-danger|text-red/.test(i.className) && /delete/i.test(i.textContent)) ||
      items.find((i) => /^\s*delete/i.test(i.textContent));
  };

  PT.findArchiveItem = () =>
    [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].filter(PT.visible).find((i) => /^\s*archive/i.test(i.textContent)) || null;

  PT.dismissOverlays = async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await PT.sleep(300);
  };

  PT.currentChatId = () => idOf(location.pathname);
  PT.chatUrl = (key) => (key.startsWith('title:') ? null : `${location.origin}/c/${key}`);

  // The visible message box (the outer composer wrapper spans most of the page).
  PT.composerBox = (ed) => ed.closest('[data-composer-body]') || ed.closest('form') || ed;

  // Messages: each has a hidden <h4 data-conversation-role="user|assistant"> heading,
  // with the message itself in a sibling. Older layouts used data-message-author-role.
  PT.turnNodes = () => {
    const out = [];
    for (const h of document.querySelectorAll('[data-conversation-role]')) {
      const role = h.getAttribute('data-conversation-role');
      const box = h.parentElement;
      // A new chat keeps a hidden "ghost" copy of the first message outside any turn.
      if (!box || !h.closest('[data-turn-key]')) continue;
      const id =
        box.querySelector('[data-chatgpt-selection-message-id]')?.getAttribute('data-chatgpt-selection-message-id') ||
        box.querySelector('[data-chatgpt-search-message-ids]')?.getAttribute('data-chatgpt-search-message-ids') ||
        `${box.closest('[data-turn-key]')?.getAttribute('data-turn-key') || out.length}:${role}`;
      if (role === 'user') {
        const el = box.querySelector('[data-user-message-bubble] .whitespace-pre-wrap') || box.querySelector('[data-user-message-bubble]');
        if (el) out.push({ role: 'user', el, box: el, id });
      } else if (role === 'assistant') {
        const roots = [...box.querySelectorAll('[data-markdown-text-style], [class*="MarkdownRoot"]')].filter(
          (r) => !r.parentElement.closest('[data-markdown-text-style], [class*="MarkdownRoot"]')
        );
        let el;
        if (roots.length === 1) el = roots[0];
        else if (roots.length > 1) {
          el = document.createElement('div');
          roots.forEach((r) => el.append(r.cloneNode(true)));
        } else el = box.querySelector('[data-chatgpt-search-message-ids]'); // e.g. image-only answers
        if (el) out.push({ role: 'model', el, box: el.isConnected ? el : box, id });
      }
    }
    if (out.length) return out;
    // Legacy layout.
    return [...document.querySelectorAll('[data-message-author-role]')]
      .map((m, i) => {
        const role = m.getAttribute('data-message-author-role');
        const id = m.getAttribute('data-message-id') || String(i);
        if (role === 'user') return { role: 'user', el: m.querySelector('.whitespace-pre-wrap') || m, box: m, id };
        if (role === 'assistant') return { role: 'model', el: m.querySelector('.markdown') || m, box: m, id };
        return null;
      })
      .filter(Boolean);
  };

  // Long chats are virtualised (off-screen messages are removed from the page), so walk the
  // conversation from top to bottom and collect each message as it appears.
  PT.collectTurns = async (convert, { full }) => {
    const seen = new Map();
    const grab = () => {
      for (const t of PT.turnNodes()) {
        if (seen.has(t.id)) continue;
        const v = convert(t);
        seen.set(t.id, v);
      }
    };
    const first = document.querySelector(PT.S.turns);
    if (!full || !first) {
      grab();
      return [...seen.values()].filter(Boolean);
    }
    const sc = PT.scrollParent(first);
    const start = sc.scrollTop;
    sc.scrollTop = 0;
    await PT.sleep(600);
    for (let i = 0; i < 400; i++) {
      grab();
      if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4) break;
      sc.scrollTop += Math.max(200, sc.clientHeight * 0.8);
      await PT.sleep(250);
    }
    grab();
    sc.scrollTop = start;
    return [...seen.values()].filter(Boolean);
  };
})();
