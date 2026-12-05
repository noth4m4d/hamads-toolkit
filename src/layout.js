'use strict';
// Chat width (Default / Wide / Full) and a live word counter for the message box.
// The width rules themselves are in content.css under html[data-pt-width].
(() => {
  const { h } = PT;
  const L = (PT.layout = {});

  PT.ui.addStyles(`
    .counter {
      position: fixed; z-index: 2147482000; height: 32px; display: inline-flex; align-items: center;
      padding: 0 12px; border-radius: 999px; font-size: 12px; color: var(--pt-subtle);
      background: var(--pt-surface-2); box-shadow: inset 0 0 0 1px var(--pt-outline);
      pointer-events: none; font-variant-numeric: tabular-nums; white-space: nowrap;
    }
  `);
  const counter = h('div', { class: 'counter', hidden: true, 'aria-hidden': 'true' });
  PT.ui.root.append(counter);

  L.applyWidth = () => {
    const w = PT.data.settings.chatWidth;
    const root = document.documentElement;
    if (w === 'wide' || w === 'full') {
      if (root.dataset.ptWidth !== w) root.dataset.ptWidth = w;
    } else if (root.dataset.ptWidth) delete root.dataset.ptWidth;
  };

  L.count = (text) => {
    const t = (text || '').trim();
    return { words: t ? t.split(/\s+/).length : 0, chars: t.length };
  };

  // Reading time at ~230 words a minute.
  L.readingTime = (words) => (words < 230 ? 'under a minute' : `${Math.round(words / 230)} min read`);

  L.placeCounter = () => {
    const ed = PT.findEditor();
    if (!PT.data.settings.wordCount || !ed) return (counter.hidden = true);
    const { words, chars } = L.count(ed.innerText);
    const box = PT.composerBox(ed).getBoundingClientRect();
    if (!chars || box.width < 240 || box.top < 80) return (counter.hidden = true);
    counter.textContent = `${words.toLocaleString()} ${words === 1 ? 'word' : 'words'} · ${chars.toLocaleString()} characters`;
    counter.hidden = false;
    const chip = PT.prompts.chipRect();
    counter.style.left = `${Math.round(chip ? chip.right + 8 : box.left + 12)}px`;
    counter.style.top = `${Math.round(box.top - 42)}px`;
  };

  document.addEventListener(
    'input',
    (e) => {
      if (PT.findEditor()?.contains(e.target)) L.placeCounter();
    },
    true
  );
})();
