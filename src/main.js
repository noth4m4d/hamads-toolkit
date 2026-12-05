'use strict';
// Boot: load data, watch the site's DOM, wire up keyboard shortcuts.
(async () => {
  try {
    await PT.loadData();
  } catch (err) {
    console.error('[Power Tools] Could not load saved data', err);
  }

  document.documentElement.dataset.ptSite = PT.site.id;
  PT.ui.mount();
  let lastPath = location.pathname;

  // Keep the floating bits (chips, counter) attached to the message box as it moves.
  const placeFloating = () => {
    PT.prompts.placeChip();
    PT.layout.placeCounter();
    PT.queue.place();
  };

  const scan = () => {
    PT.ui.applyTheme();
    PT.layout.applyWidth();
    document.documentElement.classList.toggle('pt-hide-foldered', PT.site.folders && !!PT.data.settings.hideFolderedFromRecent);
    const rows = PT.findRows();
    PT.syncTypography(rows);
    PT.bulk.decorate(rows);
    PT.folders.mount(rows);
    // Floating button only when the sidebar section isn't visible (e.g. sidebar collapsed).
    PT.ui.setFab(!PT.folders.isVisible());
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      PT.queue.onNavigate();
      PT.folders.render();
      PT.panel.refresh();
    }
    PT.outline.update();
    placeFloating();
    PT.bulk.placeBar();
  };

  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      scan();
    }, 200);
  }).observe(document.body, { childList: true, subtree: true });

  PT.on('data', () => {
    scan();
    PT.folders.render();
    PT.bulk.render();
    PT.panel.refresh();
  });

  window.addEventListener('resize', PT.debounce(scan, 100));
  // The message box grows as you type multi-line messages.
  setInterval(placeFloating, 700);

  document.addEventListener(
    'keydown',
    (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !e.isTrusted) return;
      const actions = {
        KeyT: () => PT.panel.open(),
        KeyP: () => PT.prompts.openPicker(),
        KeyS: () => PT.exporter.run('save'),
        KeyQ: () => PT.queue.open(),
      };
      const fn = actions[e.code];
      if (!fn) return;
      e.preventDefault();
      e.stopPropagation();
      fn();
    },
    true
  );

  scan();
  PT.folders.render();
  PT.bulk.render();
  PT.bookmarks.resumePendingJump();
  // Give the site a moment to finish laying out its sidebar before showing the welcome card.
  setTimeout(() => PT.welcome(), 2500);
})();
