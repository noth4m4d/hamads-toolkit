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
    PT.compare.place();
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
      healthSoon();
    }
    PT.outline.update();
    placeFloating();
    PT.bulk.placeBar();
  };

  // The page changes constantly while an answer streams in. Re-check at most every 200ms normally
  // and once a second while the site is writing, so Power Tools never slows the page down.
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      (window.requestIdleCallback || ((fn) => fn()))(scan, { timeout: 500 });
    }, PT.isGenerating() ? 1000 : 200);
  }).observe(document.body, { childList: true, subtree: true });

  // Self-check a few seconds after load and after each page change.
  const healthSoon = PT.debounce(() => PT.health.watch(), 6000);
  setTimeout(() => {
    PT.health.watch();
    healthSoon();
  }, 8000);

  PT.on('data', () => {
    scan();
    PT.folders.render();
    PT.bulk.render();
    PT.panel.refresh();
  });

  window.addEventListener('resize', PT.debounce(scan, 100));
  // Keep the chips glued to the message box: update once per frame while scrolling or resizing,
  // when the box itself changes size (multi-line messages), and every second as a fallback.
  let placing = 0;
  const placeSoon = () => {
    if (placing) return;
    placing = requestAnimationFrame(() => {
      placing = 0;
      placeFloating();
    });
  };
  document.addEventListener('scroll', placeSoon, { capture: true, passive: true });
  window.addEventListener('resize', placeSoon, { passive: true });
  let watchedBox = null;
  const boxObserver = new ResizeObserver(placeSoon);
  setInterval(() => {
    const ed = PT.findEditor();
    const box = ed && PT.composerBox(ed);
    if (box !== watchedBox) {
      if (watchedBox) boxObserver.unobserve(watchedBox);
      if (box) boxObserver.observe(box);
      watchedBox = box;
    }
    placeFloating();
  }, 1000);
  document.addEventListener('input', () => PT.compare.place(), true);

  document.addEventListener(
    'keydown',
    (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !e.isTrusted) return;
      const actions = {
        KeyT: () => PT.panel.open(),
        KeyP: () => PT.prompts.openPicker(),
        KeyS: () => PT.exporter.run('save'),
        KeyQ: () => PT.queue.open(),
        KeyK: () => PT.palette.open(),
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
  PT.compare.receive();
  // Give the site a moment to finish laying out its sidebar before showing the welcome card.
  setTimeout(() => PT.welcome(), 2500);
})();
