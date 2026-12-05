'use strict';
// Code block tools: hover a code block in an answer to download it as a file (with the right
// extension), and "Copy all code" for the whole chat (palette / Chat tools).
(() => {
  const { h, icon } = PT;
  const CODE = (PT.code = {});

  const EXT = {
    javascript: 'js', js: 'js', typescript: 'ts', ts: 'ts', tsx: 'tsx', jsx: 'jsx', python: 'py', py: 'py', java: 'java',
    kotlin: 'kt', swift: 'swift', c: 'c', cpp: 'cpp', 'c++': 'cpp', csharp: 'cs', 'c#': 'cs', cs: 'cs', go: 'go', rust: 'rs',
    ruby: 'rb', php: 'php', html: 'html', css: 'css', scss: 'scss', json: 'json', yaml: 'yml', yml: 'yml', xml: 'xml',
    sql: 'sql', bash: 'sh', sh: 'sh', shell: 'sh', zsh: 'sh', powershell: 'ps1', ps1: 'ps1', markdown: 'md', md: 'md',
    dockerfile: 'Dockerfile', lua: 'lua', r: 'r', dart: 'dart', toml: 'toml', ini: 'ini', vue: 'vue', svelte: 'svelte',
  };

  PT.ui.addStyles(`
    .code-dl {
      position: fixed; z-index: 2147481500; height: 28px; padding: 0 10px 0 8px; gap: 6px; font-size: 12px; font-weight: 500;
      background: var(--pt-surface-2); color: var(--pt-muted); box-shadow: var(--pt-shadow); opacity: 0; transition: opacity .12s;
    }
    .code-dl.show { opacity: 1; }
    .code-dl:hover { color: var(--pt-text); }
  `);

  // Language of a <pre>: from a language-* class, a data attribute, or the block's header label.
  CODE.langOf = (pre) => {
    const cls = pre.querySelector('code')?.className.match(/language-([\w+#-]+)/)?.[1];
    if (cls) return cls.toLowerCase();
    const holder = pre.closest('code-block, .code-block, [class*="code-block"]') || pre.parentElement;
    const label = holder?.querySelector('.code-block-decoration span, [class*="language"], .text-token-text-secondary')?.textContent.trim().split(/\s+/)[0];
    return (label || '').toLowerCase();
  };

  const codeText = (pre) => (pre.querySelector('code') || pre).textContent.replace(/\n$/, '');

  CODE.download = (pre, n = 1) => {
    const lang = CODE.langOf(pre);
    const ext = EXT[lang] || 'txt';
    const base = ext === 'Dockerfile' ? 'Dockerfile' : `snippet-${n}.${ext}`;
    PT.download(base, codeText(pre) + '\n', 'text/plain');
    PT.ui.toast(`Downloaded ${base}`);
  };

  const blocks = () => PT.turnNodes().filter((t) => t.role === 'model').flatMap((t) => [...t.el.querySelectorAll('pre')]);

  CODE.copyAll = async () => {
    const all = blocks();
    if (!all.length) return PT.ui.toast('There is no code in this chat.');
    const text = all.map((pre, i) => `// ---- ${i + 1}${CODE.langOf(pre) ? ` (${CODE.langOf(pre)})` : ''} ----\n${codeText(pre)}`).join('\n\n');
    await PT.copy(text);
    PT.ui.toast(`Copied ${PT.plural(all.length, 'code block')}`);
  };

  // ---------- hover button ----------
  const btn = h('button', { class: 'code-dl', type: 'button', hidden: true }, icon('download', 14), 'Download');
  PT.ui.root.append(btn);
  let current = null;
  let timer = 0;
  const hideSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      btn.classList.remove('show');
      btn.hidden = true;
      current = null;
    }, 300);
  };
  btn.addEventListener('mouseenter', () => clearTimeout(timer));
  btn.addEventListener('mouseleave', hideSoon);
  btn.addEventListener('click', () => current && CODE.download(current, blocks().indexOf(current) + 1));

  document.addEventListener(
    'mouseover',
    (e) => {
      if (!PT.data.settings.codeTools || e.composedPath().includes(btn)) return;
      const pre = e.target.closest?.('pre');
      // Only code inside the conversation (not in the message box or our own UI).
      if (!pre || !pre.closest('main, [role="main"], infinite-scroller, chat-window') || pre.closest('[contenteditable="true"]')) return current && hideSoon();
      clearTimeout(timer);
      if (current === pre && !btn.hidden) return;
      current = pre;
      const r = pre.getBoundingClientRect();
      btn.hidden = false;
      const w = btn.getBoundingClientRect().width || 96;
      // Bottom-right corner, clear of the site's own copy button at the top.
      btn.style.left = `${Math.round(r.right - w - 8)}px`;
      btn.style.top = `${Math.round(Math.min(r.bottom - 36, innerHeight - 40))}px`;
      requestAnimationFrame(() => btn.classList.add('show'));
    },
    { passive: true }
  );
  document.addEventListener('scroll', () => current && hideSoon(), { capture: true, passive: true });
})();
