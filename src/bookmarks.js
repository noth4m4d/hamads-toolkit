'use strict';
// Bookmarks: star any answer (hover it, or use the outline tooltip), find it again from the
// Bookmarks tab, and jump straight back to it — even in another chat.
(() => {
  const { h, icon } = PT;
  const B = (PT.bookmarks = {});
  const list = () => PT.data.bookmarks;
  const JUMP_KEY = 'pt-pending-jump';

  function save() {
    PT.persist('bookmarks');
    PT.emit('data');
  }

  PT.ui.addStyles(`
    .star-btn {
      position: fixed; z-index: 2147481500; width: 32px; height: 32px; padding: 0;
      background: var(--pt-surface-2); color: var(--pt-muted); box-shadow: var(--pt-shadow);
      opacity: 0; transition: opacity .12s, color .12s;
    }
    .star-btn.show { opacity: 1; }
    .star-btn:hover { color: var(--pt-text); }
    .star-btn.on { color: #f9ab00; }
  `);

  const key = (chatId, msgId) => `${chatId}|${msgId}`;
  let index = new Set();
  const reindex = () => (index = new Set(list().map((b) => key(b.chatId, b.msgId))));
  PT.on('data', reindex);

  B.sig = () => list().length + ':' + (list()[0]?.id || '');
  B.isMarked = (turn) => index.has(key(PT.currentChatId(), turn.id));

  B.toggle = (turn) => {
    const chatId = PT.currentChatId();
    if (!chatId) return PT.ui.toast('Bookmarks work once the chat has been saved by the site (after the first answer).', { tone: 'error' });
    const k = key(chatId, turn.id);
    if (index.has(k)) {
      PT.data.bookmarks = list().filter((b) => key(b.chatId, b.msgId) !== k);
      save();
      PT.ui.toast('Bookmark removed');
      return;
    }
    const text = PT.turnText(turn).replace(/\s+/g, ' ');
    list().unshift({
      id: PT.uid(),
      chatId,
      msgId: turn.id,
      chatTitle: PT.exporter.title(),
      snippet: text.slice(0, 240),
      createdAt: Date.now(),
    });
    save();
    PT.ui.toast('Answer bookmarked', { action: { label: 'View all', fn: () => PT.panel.open('bookmarks') } });
  };

  B.remove = (b) =>
    PT.withUndo('bookmarks', 'Bookmark removed', () => {
      PT.data.bookmarks = list().filter((x) => x.id !== b.id);
    });

  // Find the message on the page, loading older messages if needed, then scroll to it.
  async function reveal(b) {
    const find = () => PT.turnNodes().find((t) => t.id === b.msgId);
    let t = await PT.waitFor(find, 6000, 200).catch(() => null);
    if (!t && PT.site.lazyHistory) {
      const sc = PT.scrollParent(document.querySelector(PT.S.turns));
      for (let i = 0; i < 20 && !t; i++) {
        sc.scrollTop = 0;
        await PT.sleep(700);
        t = find();
      }
    }
    if (!t && !PT.site.lazyHistory) {
      // ChatGPT drops off-screen messages from the page; walk down the conversation.
      const sc = PT.scrollParent(document.querySelector(PT.S.turns));
      sc.scrollTop = 0;
      await PT.sleep(500);
      for (let i = 0; i < 200 && !t; i++) {
        t = find();
        if (t || sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4) break;
        sc.scrollTop += sc.clientHeight * 0.8;
        await PT.sleep(200);
      }
    }
    if (!t) return PT.ui.toast("Couldn't find that message. It may have been edited or deleted.", { tone: 'error' });
    t.box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    PT.outline.flash(t.box);
  }

  B.open = async (b) => {
    if (PT.currentChatId() === b.chatId) return reveal(b);
    const row = PT.findRowByKey(b.chatId);
    if (!row) {
      // Not in the sidebar: navigate, and pick the jump up again after the page loads.
      try { sessionStorage.setItem(JUMP_KEY, JSON.stringify(b)); } catch {}
      location.href = PT.chatUrl(b.chatId);
      return;
    }
    PT.openChat(b.chatId);
    const arrived = await PT.waitFor(() => PT.currentChatId() === b.chatId, 8000).then(() => true, () => false);
    if (!arrived) return PT.ui.toast("Couldn't open that chat.", { tone: 'error' });
    await PT.sleep(600);
    reveal(b);
  };

  B.resumePendingJump = () => {
    let b = null;
    try {
      b = JSON.parse(sessionStorage.getItem(JUMP_KEY) || 'null');
      sessionStorage.removeItem(JUMP_KEY);
    } catch {}
    if (b && PT.currentChatId() === b.chatId) setTimeout(() => reveal(b), 800);
  };

  // ---------- hover star on answers ----------

  const star = h('button', { class: 'star-btn', type: 'button', hidden: true, 'aria-label': 'Bookmark this answer' }, icon('star', 18));
  PT.ui.root.append(star);
  let hovered = null;
  let hideTimer = 0;
  // mouseover fires constantly; re-read the messages at most every 700ms.
  let cache = { at: 0, turns: [] };
  const turnsCached = () => {
    const now = performance.now();
    if (now - cache.at > 700) cache = { at: now, turns: PT.turnNodes() };
    return cache.turns;
  };

  star.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  star.addEventListener('mouseleave', () => hideSoon());
  star.addEventListener('click', () => {
    if (!hovered) return;
    B.toggle(hovered);
    paintStar();
  });

  function paintStar() {
    const on = hovered && B.isMarked(hovered);
    star.classList.toggle('on', !!on);
    star.title = on ? 'Remove bookmark' : 'Bookmark this answer';
    star.setAttribute('aria-label', star.title);
  }

  function hideSoon() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      star.classList.remove('show');
      star.hidden = true;
      hovered = null;
    }, 300);
  }

  document.addEventListener(
    'mouseover',
    (e) => {
      if (!PT.data.settings.bookmarks || !PT.currentChatId()) return;
      if (e.composedPath().includes(star)) return;
      const t = turnsCached().find((n) => n.role === 'model' && n.box.contains(e.target));
      if (!t) return hideSoon();
      clearTimeout(hideTimer);
      if (hovered?.id === t.id && !star.hidden) return;
      hovered = t;
      const r = (t.el.getClientRects().length ? t.el : t.box).getBoundingClientRect();
      star.hidden = false;
      // Stay clear of the outline rail on the right edge.
      const rail = PT.ui.root.querySelector('.rail:not([hidden])')?.getBoundingClientRect();
      star.style.left = `${Math.round(Math.min(r.right - 40, innerWidth - 48, rail ? rail.left - 40 : Infinity))}px`;
      star.style.top = `${Math.round(Math.max(8, r.top + 4))}px`;
      paintStar();
      requestAnimationFrame(() => star.classList.add('show'));
    },
    { passive: true }
  );
  document.addEventListener('scroll', () => hovered && hideSoon(), { capture: true, passive: true });
})();
