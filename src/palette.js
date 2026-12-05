'use strict';
// Command palette (Alt+K): one search box for every action, prompt, saved chat, bookmark and
// folder chat. Arrow keys + Enter, Esc to close.
(() => {
  const { h, icon } = PT;
  const K = (PT.palette = {});

  PT.ui.addStyles(`
    .pal-scrim { position: fixed; inset: 0; z-index: 2147483550; background: var(--pt-scrim); display: flex; justify-content: center; align-items: flex-start; padding-top: 12vh; animation: fade .12s ease; }
    .pal { width: min(620px, calc(100vw - 32px)); max-height: 70vh; display: flex; flex-direction: column; background: var(--pt-surface); border-radius: 20px; box-shadow: var(--pt-shadow), inset 0 0 0 1px var(--pt-outline); overflow: hidden; animation: pop .14s cubic-bezier(.2,0,0,1); }
    .pal-head { display: flex; align-items: center; gap: 10px; padding: 14px 18px; border-bottom: 1px solid var(--pt-outline); color: var(--pt-muted); }
    .pal-head input { border: 0; background: none; padding: 2px 0; border-radius: 0; font-size: 16px; }
    .pal-head input:focus { outline: none; }
    .pal-list { overflow-y: auto; padding: 6px; }
    .pal-group { font-size: 11px; font-weight: 500; letter-spacing: .04em; text-transform: uppercase; color: var(--pt-subtle); padding: 10px 12px 4px; }
    .pal-item { display: flex; align-items: center; gap: 12px; padding: 9px 12px; border-radius: 12px; cursor: pointer; }
    .pal-item.active { background: var(--pt-accent-bg); }
    .pal-item svg { color: var(--pt-muted); }
    .pal-item .t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pal-item .k { font-size: 12px; color: var(--pt-subtle); white-space: nowrap; }
    .pal-empty { padding: 24px; text-align: center; color: var(--pt-muted); }
  `);

  // Everything the palette can do, built fresh each time it opens.
  function commands() {
    const s = PT.data.settings;
    const E = PT.exporter;
    const cmd = (group, label, iconName, run, keys, when = true) => (when ? { group, label, icon: iconName, run, keys } : null);
    const hasChat = E.hasChat();
    const list = [
      cmd('Actions', 'Select chats', 'checklist', () => PT.bulk.setMode(true)),
      cmd('Actions', 'Load all chats in the sidebar', 'download', () => PT.bulk.loadAll()),
      cmd('Actions', 'Save this chat to the library', 'bookmark', () => E.run('save'), 'Alt+S', hasChat),
      cmd('Actions', 'Copy this chat as Markdown', 'copy', () => E.run('copy'), null, hasChat),
      cmd('Actions', 'Download this chat as Markdown', 'download', () => E.run('download', 'md'), null, hasChat),
      cmd('Actions', 'Download this chat as Word (.docx)', 'download', () => E.run('download', 'docx'), null, hasChat),
      cmd('Actions', 'Print / PDF this chat', 'print', () => E.run('print'), null, hasChat),
      cmd('Actions', 'Copy all code from this chat', 'code', () => PT.code.copyAll(), null, hasChat && s.codeTools),
      cmd('Actions', 'Tag or add a note to this chat', 'tag', () => PT.tags.editCurrent(), null, hasChat && s.tags),
      cmd('Actions', `Compare: also ask ${PT.compare.other().name}`, 'compare', () => PT.compare.send(), null, s.compare),
      cmd('Actions', 'Message queue', 'checklist', () => PT.queue.open(), 'Alt+Q', s.queue),
      cmd('Actions', 'Prompt library', 'prompt', () => PT.prompts.openPicker(), 'Alt+P'),
      cmd('Actions', 'New prompt', 'add', () => PT.prompts.edit()),
      cmd('Actions', 'New folder', 'newFolder', () => PT.folders.create(), null, PT.site.folders),
      cmd('Actions', `Chat width: ${s.chatWidth === 'default' ? 'wide' : s.chatWidth === 'wide' ? 'full' : 'default'}`, 'openNew', () =>
        PT.setSetting('chatWidth', s.chatWidth === 'default' ? 'wide' : s.chatWidth === 'wide' ? 'full' : 'default')
      ),
      cmd('Open', 'Power Tools panel', 'settings', () => PT.panel.open(), 'Alt+T'),
      cmd('Open', 'Saved chats', 'bookmark', () => PT.panel.open('saved')),
      cmd('Open', 'Bookmarks', 'star', () => PT.panel.open('bookmarks'), null, s.bookmarks),
      cmd('Open', 'Usage stats', 'chart', () => PT.panel.open('stats'), null, s.stats),
      cmd('Open', 'Settings', 'settings', () => PT.panel.open('settings')),
      ...PT.data.prompts.map((p) => cmd('Prompts', p.title, 'prompt', () => PT.prompts.insert(p), p.category)),
      ...PT.data.saved.map((m) => cmd('Saved chats', m.title, 'bookmark', () => E.openSaved(m), PT.fmtDate(m.savedAt))),
      ...PT.data.bookmarks.map((b) => cmd('Bookmarks', b.snippet, 'star', () => PT.bookmarks.open(b), b.chatTitle)),
      ...PT.data.folders.flatMap((f) => f.chats.map((c) => cmd('Folder chats', c.title, 'folder', () => PT.openChat(c.key), f.name))),
      ...PT.data.chatMeta.filter((m) => m.tags?.length).map((m) => cmd('Tagged chats', m.title, 'tag', () => PT.openChat(m.id), m.tags.join(', '))),
    ];
    return list.filter(Boolean);
  }

  // Every word typed must appear somewhere in the label (or its hint).
  const matches = (c, words) => {
    const hay = `${c.label} ${c.keys || ''} ${c.group}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  };

  K.open = () => {
    if (!PT.data.settings.palette || PT.ui.root.querySelector('.pal-scrim')) return;
    const all = commands();
    const input = h('input', { type: 'search', placeholder: 'Type a command, prompt or chat…', 'aria-label': 'Command palette' });
    const listEl = h('div', { class: 'pal-list', role: 'listbox' });
    let shown = [];
    let active = 0;
    const close = () => scrim.remove();
    const run = (c) => {
      close();
      c.run();
    };
    const draw = () => {
      const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      shown = all.filter((c) => matches(c, words));
      // With nothing typed, show actions only; searching reaches everything.
      if (!words.length) shown = shown.filter((c) => c.group === 'Actions' || c.group === 'Open');
      shown = shown.slice(0, 60);
      active = Math.min(active, Math.max(0, shown.length - 1));
      const rows = [];
      let group = '';
      shown.forEach((c, i) => {
        if (c.group !== group) rows.push(h('div', { class: 'pal-group' }, (group = c.group)));
        rows.push(
          h(
            'div',
            { class: `pal-item${i === active ? ' active' : ''}`, role: 'option', 'aria-selected': String(i === active), onclick: () => run(c), onmousemove: () => { if (active !== i) { active = i; draw(); } } },
            icon(c.icon, 18),
            h('span', { class: 't' }, c.label),
            c.keys ? h('span', { class: 'k' }, c.keys) : null
          )
        );
      });
      PT.fill(listEl, rows.length ? rows : h('div', { class: 'pal-empty' }, 'Nothing matches.'));
      listEl.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
    };
    input.addEventListener('input', () => {
      active = 0;
      draw();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(active + 1, shown.length - 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (shown[active]) run(shown[active]); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    const scrim = h('div', { class: 'pal-scrim', onmousedown: (e) => e.target === scrim && close() }, h('div', { class: 'pal', role: 'dialog', 'aria-label': 'Command palette' }, h('div', { class: 'pal-head' }, icon('search', 20), input), listEl));
    PT.ui.root.append(scrim);
    draw();
    input.focus();
  };
})();
