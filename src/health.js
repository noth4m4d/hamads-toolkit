'use strict';
// Self-check: notices when the site changes its page in a way that breaks Power Tools, tells the
// user once, and builds a diagnostics report (no chat content) for bug reports.
(() => {
  const H = (PT.health = { results: [], warned: new Set(), failStreak: {} });

  const pathKind = () => (PT.currentChatId() ? 'chat' : /\/(app|c)\/?$|^\/$/.test(location.pathname) ? 'home' : 'other');

  // Each check returns true (working), false (broken) or null (not applicable on this page).
  const CHECKS = [
    { id: 'sidebar', label: 'Chat list in the sidebar', core: true, run: () => PT.findRows().length > 0 },
    { id: 'section', label: 'Power Tools section in the sidebar', run: () => (PT.findRows().length ? PT.folders.isVisible() || null : null) },
    {
      id: 'menu',
      label: 'Chat menu (used by delete and archive)',
      core: true,
      run: () => {
        // Only checkable while the sidebar is open: collapsed sidebars don't render the menu buttons.
        const row = PT.findRows().find(PT.visible);
        return row ? !!PT.findMenuButton(row) : null;
      },
    },
    { id: 'editor', label: 'Message box', core: true, run: () => (pathKind() === 'other' ? null : !!PT.findEditor()) },
    { id: 'messages', label: 'Messages in this chat', core: true, run: () => (pathKind() === 'chat' ? PT.turnNodes().length > 0 : null) },
  ];

  H.run = () => {
    H.results = CHECKS.map((c) => {
      let ok = null;
      try {
        ok = c.run();
      } catch {
        ok = false;
      }
      return { id: c.id, label: c.label, core: !!c.core, ok };
    });
    return H.results;
  };

  // Warn once per page load about a core part that has been missing on two checks in a row
  // (the first can simply be the page still loading).
  H.watch = () => {
    for (const r of H.run()) {
      H.failStreak[r.id] = r.ok === false ? (H.failStreak[r.id] || 0) + 1 : 0;
      if (!r.core || H.failStreak[r.id] < 2 || H.warned.has(r.id)) continue;
      H.warned.add(r.id);
      PT.ui.toast(`Power Tools can't find the ${r.label.toLowerCase()} on this ${PT.site.name} page. ${PT.site.name} may have changed its layout, so some features might not work until Power Tools is updated.`, {
        tone: 'error',
        duration: 15000,
        action: { label: 'Copy details', fn: () => H.copy() },
      });
    }
  };

  H.report = () => {
    let version = '?';
    try {
      version = chrome.runtime.getManifest().version;
    } catch {}
    H.run();
    return {
      app: 'Power Tools',
      version,
      site: PT.site.id,
      page: pathKind(),
      browser: navigator.userAgent,
      theme: document.documentElement.dataset.ptTheme,
      checks: Object.fromEntries(H.results.map((r) => [r.id, r.ok])),
      counts: { chatsInSidebar: PT.findRows().length, messagesOnPage: PT.turnNodes().length, folders: PT.data.folders.length, prompts: PT.data.prompts.length },
      sync: PT.sync.enabled,
      time: new Date().toISOString(),
    };
  };

  H.copy = async () => {
    await PT.copy(JSON.stringify(H.report(), null, 2));
    PT.ui.toast('Diagnostics copied. They include no chat content.');
  };
})();
