'use strict';
// Ask about a selection: highlight text in an answer and a small toolbar offers
// Explain / Quote in reply / Save as prompt / Copy.
(() => {
  const { h, icon } = PT;

  PT.ui.addStyles(`
    .sel-bar {
      position: fixed; z-index: 2147482600; display: flex; gap: 2px; padding: 4px;
      background: var(--pt-surface-2); border-radius: 12px; box-shadow: var(--pt-shadow), inset 0 0 0 1px var(--pt-outline);
      animation: fade .1s ease;
    }
    .sel-bar button { height: 30px; padding: 0 10px; font-size: 13px; font-weight: 500; border-radius: 8px; gap: 6px; color: var(--pt-text); }
    .sel-bar button:hover { background: var(--pt-hover); }
  `);

  const bar = h('div', { class: 'sel-bar', role: 'toolbar', 'aria-label': 'Selected text', hidden: true });
  PT.ui.root.append(bar);
  let text = '';

  const hide = () => (bar.hidden = true);

  // Add text to the end of whatever is already in the message box.
  const toEditor = (t) => {
    const ok = PT.insertIntoEditor(t);
    if (!ok) PT.copy(t).then(() => PT.ui.toast('Copied: the message box wasn\'t found.'));
  };
  const quote = (t) => t.split('\n').map((l) => `> ${l}`).join('\n');

  const ACTIONS = [
    ['Explain', 'chat', () => toEditor(`Explain this part in simpler terms:\n\n${quote(text)}\n`)],
    ['Quote in reply', 'edit', () => toEditor(`${quote(text)}\n\n`)],
    ['Save as prompt', 'prompt', () => PT.prompts.saveText(text)],
    ['Copy', 'copy', async () => { await PT.copy(text); PT.ui.toast('Copied'); }],
  ];

  function show(rect) {
    PT.fill(
      bar,
      ACTIONS.map(([label, ic, fn]) =>
        h('button', { type: 'button', onmousedown: (e) => e.preventDefault(), onclick: () => { hide(); fn(); } }, icon(ic, 16), label)
      )
    );
    bar.hidden = false;
    const b = bar.getBoundingClientRect();
    const top = rect.top - b.height - 8 > 8 ? rect.top - b.height - 8 : rect.bottom + 8;
    bar.style.top = `${Math.round(top)}px`;
    bar.style.left = `${Math.round(Math.max(8, Math.min(rect.left + rect.width / 2 - b.width / 2, innerWidth - b.width - 8)))}px`;
  }

  document.addEventListener('mouseup', (e) => {
    if (!PT.data.settings.selectionTools || e.composedPath().includes(bar)) return;
    // Let the browser finish updating the selection first.
    setTimeout(() => {
      const sel = getSelection();
      const t = sel?.toString().trim();
      if (!t || t.length < 2 || sel.rangeCount === 0) return hide();
      const node = sel.getRangeAt(0).commonAncestorContainer;
      const el = node.nodeType === 1 ? node : node.parentElement;
      const inAnswer = PT.turnNodes().some((n) => n.role === 'model' && (n.el.contains(el) || n.box.contains(el)));
      if (!inAnswer) return hide();
      text = t;
      show(sel.getRangeAt(0).getBoundingClientRect());
    }, 10);
  });
  document.addEventListener('mousedown', (e) => !e.composedPath().includes(bar) && hide(), true);
  document.addEventListener('scroll', hide, { capture: true, passive: true });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && hide());
})();
