'use strict';
// The Power Tools panel: Chat tools, Folders, Prompts, Saved chats, Settings.
(() => {
  const { h, icon, plural } = PT;

  PT.ui.addStyles(`
    .panel {
      width: min(900px, 100%); height: min(660px, 100%);
      display: grid; grid-template-columns: 216px 1fr; grid-template-rows: auto 1fr;
      background: var(--pt-surface); border-radius: var(--pt-radius-lg, 28px); overflow: hidden;
      box-shadow: var(--pt-shadow); animation: pop .2s cubic-bezier(.2,0,0,1);
    }
    .p-head { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; padding: 16px 16px 8px 24px; }
    .p-head .brand { flex: 1; display: flex; align-items: center; gap: 12px; font-size: 20px; line-height: 28px; }
    .p-head .brand small { font-size: 12px; color: var(--pt-subtle); }
    .p-nav { padding: 8px 12px 16px; display: flex; flex-direction: column; gap: 2px; overflow-y: auto; }
    .p-nav button { justify-content: flex-start; height: 44px; padding: 0 16px; gap: 12px; color: var(--pt-muted); font-weight: 500; }
    .p-nav button:hover { background: var(--pt-hover); color: var(--pt-text); }
    .p-nav button[aria-selected="true"] { background: var(--pt-accent-bg); color: var(--pt-text); }
    .p-nav button[aria-selected="true"] svg { color: var(--pt-accent); }
    .p-nav .badge { margin-left: auto; font-size: 12px; color: var(--pt-subtle); font-weight: 400; }
    .p-body { overflow-y: auto; padding: 8px 24px 32px 12px; }
    .p-body h2 { font-size: 22px; line-height: 28px; font-weight: 400; margin: 6px 0 4px; }
    .lede { color: var(--pt-muted); margin: 0 0 20px; }
    .section { margin-bottom: 28px; }
    .section > h3 { font-size: 14px; font-weight: 500; color: var(--pt-muted); margin: 0 0 10px 4px; }
    .card { background: var(--pt-surface-2); border-radius: 20px; padding: 16px 20px; }
    .card + .card { margin-top: 8px; }
    .row-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
    .chat-title { display: flex; align-items: center; gap: 12px; font-size: 16px; font-weight: 500; }
    .chat-title span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .hint { font-size: 12px; color: var(--pt-subtle); margin: 6px 0 0; }
    .toolbar { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; flex-wrap: wrap; }
    .toolbar .search { flex: 1; min-width: 200px; position: relative; }
    .toolbar .search svg { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--pt-subtle); pointer-events: none; }
    .toolbar .search input { padding-left: 40px; border-radius: 999px; }
    .empty-state { text-align: center; padding: 48px 24px; color: var(--pt-muted); }
    .empty-state svg { color: var(--pt-subtle); margin-bottom: 12px; }
    .empty-state p { margin: 4px 0 16px; }

    .item { display: flex; align-items: center; gap: 12px; padding: 12px 8px 12px 16px; border-radius: 16px; background: var(--pt-surface-2); }
    .item + .item { margin-top: 6px; }
    .item .main { flex: 1; min-width: 0; }
    .item .t { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: flex; align-items: center; gap: 6px; }
    .item .t svg { color: var(--pt-accent); }
    .item .s { font-size: 12px; color: var(--pt-subtle); margin-top: 2px; }
    .item .preview { font-size: 13px; color: var(--pt-muted); margin-top: 4px; white-space: pre-wrap;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .item .acts { display: flex; align-items: center; gap: 2px; flex: none; }
    .item .acts .icon-btn { color: var(--pt-muted); }
    .item .acts .icon-btn:hover { color: var(--pt-text); }
    .badge-del { font-size: 11px; font-weight: 500; padding: 2px 8px; border-radius: 999px; background: color-mix(in srgb, var(--pt-danger) 18%, transparent); color: var(--pt-danger); margin-left: 6px; flex: none; }
    .toolbar select { height: 40px; border-radius: 999px; }
    .diag { display: grid; gap: 6px; margin-top: 12px; }
    .diag-row { display: flex; align-items: center; gap: 10px; font-size: 13px; }
    .diag-row .mark { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; font-weight: 600; flex: none; }
    .diag-row.ok .mark { background: color-mix(in srgb, #34a853 25%, transparent); color: #34a853; }
    .diag-row.bad .mark { background: color-mix(in srgb, var(--pt-danger) 25%, transparent); color: var(--pt-danger); }
    .diag-row.na { color: var(--pt-subtle); }
    .diag-row.na .mark { background: var(--pt-surface-3); }

    .folder-card { background: var(--pt-surface-2); border-radius: 20px; padding: 8px; }
    .folder-card + .folder-card { margin-top: 8px; }
    .folder-head { display: flex; align-items: center; gap: 12px; padding: 4px 4px 4px 12px; }
    .folder-head .t { flex: 1; font-weight: 500; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .folder-head .s { font-size: 12px; color: var(--pt-subtle); }
    .folder-chats { margin: 4px 0 0 40px; }
    .folder-chat { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 4px 0 12px; border-radius: 999px; cursor: pointer; color: var(--pt-muted); }
    .folder-chat:hover { background: var(--pt-hover); color: var(--pt-text); }
    .folder-chat span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .folder-chats .none { font-size: 13px; color: var(--pt-subtle); padding: 6px 12px 10px; }

    .setting { display: flex; align-items: center; gap: 16px; padding: 14px 20px; cursor: pointer; }
    .setting + .setting { border-top: 1px solid var(--pt-outline); }
    .setting .txt { flex: 1; }
    .setting .txt b { display: block; font-weight: 500; }
    .setting .txt small { display: block; color: var(--pt-muted); font-size: 13px; line-height: 18px; margin-top: 2px; }
    .settings-card { background: var(--pt-surface-2); border-radius: 20px; overflow: hidden; }
    .switch {
      position: relative; width: 52px; height: 32px; flex: none; margin: 0; cursor: pointer;
      appearance: none; -webkit-appearance: none; border-radius: 999px;
      background: var(--pt-surface-4); box-shadow: inset 0 0 0 2px var(--pt-subtle); transition: background-color .15s;
    }
    .switch::after {
      content: ""; position: absolute; top: 8px; left: 8px; width: 16px; height: 16px; border-radius: 50%;
      background: var(--pt-subtle); transition: all .15s;
    }
    .switch:checked { background: var(--pt-accent); box-shadow: none; }
    .switch:checked::after { left: 24px; top: 4px; width: 24px; height: 24px; background: var(--pt-on-accent); }
    .kbd-list { display: grid; grid-template-columns: auto 1fr; gap: 10px 20px; align-items: center; }
    kbd {
      font: 500 12px/1 "Google Sans Mono", "Roboto Mono", monospace; padding: 5px 8px; border-radius: 6px;
      background: var(--pt-surface-3); box-shadow: inset 0 -1px 0 var(--pt-outline); white-space: nowrap; justify-self: start;
    }

    @media (max-width: 720px) {
      .panel { grid-template-columns: 1fr; grid-template-rows: auto auto 1fr; }
      .p-nav { flex-direction: row; overflow-x: auto; padding: 0 12px 8px; }
      .p-nav button { flex: none; height: 40px; }
      .p-nav .badge { display: none; }
      .p-body { padding: 8px 16px 24px; }
    }
  `);

  const TABS = [
    { id: 'chat', label: 'Chat tools', icon: 'chat' },
    { id: 'folders', label: 'Folders', icon: 'folder', count: () => PT.data.folders.length, when: () => PT.site.folders },
    { id: 'prompts', label: 'Prompts', icon: 'prompt', count: () => PT.data.prompts.length },
    { id: 'bookmarks', label: 'Bookmarks', icon: 'star', count: () => PT.data.bookmarks.length, when: () => PT.data.settings.bookmarks },
    { id: 'saved', label: 'Saved chats', icon: 'bookmark', count: () => PT.data.saved.length },
    { id: 'stats', label: 'Stats', icon: 'chart', when: () => PT.data.settings.stats },
    { id: 'settings', label: 'Settings', icon: 'settings' },
  ];

  let tab = 'chat';
  let isOpen = false;
  let closePanel = null;
  let nav = null;
  let body = null;
  const query = { prompts: '', promptCat: '', saved: '', bookmarks: '' };

  const btn = (kind, iconName, label, onclick, extra = {}) =>
    h('button', { class: `btn ${kind}${iconName ? ' has-icon' : ''}`, type: 'button', onclick, ...extra }, iconName ? icon(iconName, 18) : null, label);
  const iconBtn = (iconName, label, onclick, extra = {}) =>
    h('button', { class: 'icon-btn', type: 'button', title: label, 'aria-label': label, onclick, ...extra }, icon(iconName, 20));
  const section = (title, ...content) => h('div', { class: 'section' }, title ? h('h3', null, title) : null, ...content);
  const emptyState = (iconName, title, text, action) =>
    h('div', { class: 'empty-state' }, icon(iconName, 40), h('div', { style: 'font-weight:500;color:var(--pt-text)' }, title), h('p', null, text), action);

  // Close the panel, then run something on the page (e.g. open a chat, enter select mode).
  const thenClose = (fn) => (...a) => {
    closePanel?.();
    fn(...a);
  };

  // ---------- tabs ----------

  function chatTab() {
    const E = PT.exporter;
    const id = PT.currentChatId();
    const has = E.hasChat();
    const saved = id && PT.data.saved.find((s) => s.chatId === id);
    const run = (what, fmt) => thenClose(() => E.run(what, fmt));

    return [
      h('h2', null, 'Chat tools'),
      h('p', { class: 'lede' }, `Save, export and tidy up your ${PT.site.name} chats.`),
      section(
        'This chat',
        has
          ? h(
              'div',
              { class: 'card' },
              h('div', { class: 'chat-title' }, icon('chat', 20), h('span', null, E.title())),
              PT.data.settings.tags && id ? tagLine(id) : null,
              saved ? h('p', { class: 'hint' }, `Saved ${PT.fmtDate(saved.savedAt)}. Saving again updates that copy.`) : null,
              h(
                'div',
                { class: 'row-actions' },
                btn('filled', 'bookmark', saved ? 'Update saved copy' : 'Save to library', run('save')),
                btn('tonal', 'copy', 'Copy as Markdown', run('copy')),
                btn('tonal', 'print', 'Print / PDF', run('print')),
                PT.data.settings.codeTools ? btn('tonal', 'code', 'Copy all code', thenClose(() => PT.code.copyAll())) : null,
                PT.data.settings.tags && id ? btn('tonal', 'tag', 'Tags & note', () => PT.tags.editCurrent()) : null
              ),
              h(
                'div',
                { class: 'row-actions' },
                ...Object.entries(E.FORMATS).map(([k, f]) => btn('outline', 'download', f.label, run('download', k)))
              ),
              PT.data.settings.loadFullChat ? h('p', { class: 'hint' }, 'Long chats are scrolled to the top first so every message is included.') : null
            )
          : h('div', { class: 'card muted' }, 'Open a chat to save or export it.')
      ),
      section(
        'Manage chats',
        h(
          'div',
          { class: 'card' },
          h('div', { class: 'muted' }, `Pick chats in the sidebar, then save or export them all at once, ${PT.site.archive ? 'archive them, ' : ''}${PT.site.folders ? 'move them into a folder, ' : ''}or delete them. Shift-click selects a range.${PT.site.folders && PT.site.nativeDrag ? ' You can also drag any chat onto a folder.' : ''}`),
          h(
            'div',
            { class: 'row-actions' },
            btn('filled', 'checklist', 'Select chats', thenClose(() => PT.bulk.setMode(true))),
            btn('tonal', 'download', 'Load all chats', thenClose(() => PT.bulk.loadAll()))
          ),
          h('p', { class: 'hint' }, `${PT.site.name} only shows recent chats until you scroll. "Load all chats" scrolls the sidebar for you so bulk actions can reach older ones.`)
        )
      ),
      PT.data.settings.queue
        ? section(
            'Message queue',
            h(
              'div',
              { class: 'card' },
              h('div', { class: 'muted' }, `Line up several messages. Each one is sent as soon as ${PT.site.name} finishes the previous answer. Prompts with steps (separated by ---) run as a chain.`),
              h('div', { class: 'row-actions' }, btn('tonal', 'checklist', 'Open queue', thenClose(() => PT.queue.open())))
            )
          )
        : null,
      section(
        'Shortcuts',
        h(
          'div',
          { class: 'card kbd-list' },
          ...[
            ['Alt + T', 'Open Power Tools'],
            ['Alt + P', 'Prompt library'],
            ['//', 'Prompt library, typed into an empty message box'],
            ['Alt + S', 'Save this chat to your library'],
            ['Alt + Q', 'Message queue'],
            ['Alt + K', 'Command palette: every action, prompt and saved chat'],
            ['Alt + ↑ / ↓', 'Jump to the previous / next prompt in this chat'],
            ['Shift + click', 'Select a range of chats'],
            ['Esc', 'Leave selection mode'],
          ].flatMap(([k, d]) => [h('kbd', null, k), h('span', null, d)])
        )
      ),
    ];
  }

  function tagLine(id) {
    const m = PT.tags.metaFor(id);
    if (!m) return null;
    return h(
      'div',
      { class: 'hint', style: 'margin-top:8px' },
      m.tags.length ? `Tags: ${m.tags.join(', ')}` : null,
      m.tags.length && m.note ? ' · ' : null,
      m.note ? `Note: ${m.note.length > 140 ? m.note.slice(0, 140) + '…' : m.note}` : null
    );
  }

  function statsTab() {
    const box = h('div', null, h('div', { class: 'empty-state' }, 'Loading…'));
    PT.stats.tab(box);
    return box;
  }

  function foldersTab() {
    const F = PT.folders;
    const fs = PT.data.folders;
    return [
      h('div', { class: 'toolbar' }, h('h2', { style: 'flex:1' }, 'Folders'), btn('filled', 'newFolder', 'New folder', () => F.create())),
      h('p', { class: 'lede' }, PT.site.nativeDrag ? 'Folders show at the top of your sidebar. Drag chats onto a folder, or use Select chats → Move.' : 'Folders show at the top of your sidebar. Use Select chats → Move to file chats.'),
      fs.length
        ? fs.map((f) =>
            h(
              'div',
              { class: 'folder-card' },
              h(
                'div',
                { class: 'folder-head' },
                icon('folder', 22, f.color),
                h('span', { class: 't' }, f.name),
                h('span', { class: 's' }, plural(f.chats.length, 'chat')),
                iconBtn('edit', 'Rename', () => F.rename(f)),
                iconBtn('palette', 'Change colour', (e) => F.pickColor(e.currentTarget, f)),
                iconBtn('delete', 'Delete folder', () => F.remove(f))
              ),
              h(
                'div',
                { class: 'folder-chats' },
                f.chats.length
                  ? f.chats.map((c) =>
                      h(
                        'div',
                        { class: 'folder-chat', role: 'link', tabindex: '0', title: c.title, onclick: (e) => !e.target.closest('button') && thenClose(() => PT.openChat(c.key))() },
                        icon('chat', 16),
                        h('span', null, c.title),
                        h(
                          'button',
                          { class: 'icon-btn sm', type: 'button', title: 'Remove from folder', 'aria-label': `Remove ${c.title} from folder`, onclick: () => F.removeChat(f, c.key) },
                          icon('close', 16)
                        )
                      )
                    )
                  : h('div', { class: 'none' }, PT.site.nativeDrag ? 'No chats yet. Drag chats from the sidebar onto this folder.' : 'No chats yet. Use Select chats → Move to add some.')
              )
            )
          )
        : emptyState('folder', 'No folders yet', 'Create a folder, then drag chats from the sidebar into it.', btn('filled', 'newFolder', 'New folder', () => F.create())),
    ];
  }

  function promptsList() {
    const P = PT.prompts;
    const items = P.sorted(query.prompts, query.promptCat);
    if (!PT.data.prompts.length)
      return emptyState(
        'prompt',
        'Your prompt library is empty',
        'Save prompts you use often, then insert them with Alt+P or by typing // in the message box.',
        h('div', { class: 'row-actions', style: 'justify-content:center' }, btn('filled', 'add', 'New prompt', () => P.edit()), btn('tonal', null, 'Add starter prompts', () => P.addStarters()))
      );
    if (!items.length) return h('div', { class: 'empty-state' }, 'No prompts match your search.');
    return items.map((p) =>
      h(
        'div',
        { class: 'item' },
        h(
          'div',
          { class: 'main' },
          h('div', { class: 't' }, p.pinned ? icon('pin', 14) : null, p.title),
          h('div', { class: 'preview' }, p.text),
          h('div', { class: 's' }, [p.category, P.steps(p.text).length > 1 ? `${P.steps(p.text).length} steps` : null, p.uses ? `Used ${plural(p.uses, 'time')}` : 'Not used yet', P.vars(p.text).length ? `${plural(P.vars(p.text).length, 'placeholder')}` : null].filter(Boolean).join(' · '))
        ),
        h(
          'div',
          { class: 'acts' },
          btn('tonal', null, 'Insert', thenClose(() => P.insert(p))),
          iconBtn('copy', 'Copy', async () => { await PT.copy(p.text); PT.ui.toast('Prompt copied'); }),
          iconBtn('pin', p.pinned ? 'Unpin' : 'Pin to top', () => P.togglePin(p), { 'aria-pressed': String(!!p.pinned), style: p.pinned ? 'color:var(--pt-accent)' : null }),
          iconBtn('edit', 'Edit', () => P.edit(p)),
          iconBtn('delete', 'Delete', () => P.remove(p))
        )
      )
    );
  }

  function promptsTab() {
    const P = PT.prompts;
    const listEl = h('div', null, promptsList());
    const search = h('input', { type: 'search', placeholder: 'Search prompts', 'aria-label': 'Search prompts', 'data-k': 'prompt-search' });
    search.value = query.prompts;
    search.addEventListener('input', () => {
      query.prompts = search.value;
      listEl.replaceChildren(...[promptsList()].flat());
    });
    const cats = P.categories();
    if (query.promptCat && !cats.includes(query.promptCat)) query.promptCat = '';
    const catSel = h(
      'select',
      {
        'aria-label': 'Category',
        'data-k': 'prompt-cat',
        onchange: (e) => {
          query.promptCat = e.target.value;
          listEl.replaceChildren(...[promptsList()].flat());
        },
      },
      h('option', { value: '' }, 'All categories'),
      cats.map((c) => h('option', { value: c }, c))
    );
    catSel.value = query.promptCat;
    return [
      h(
        'div',
        { class: 'toolbar' },
        h('h2', { style: 'flex:1' }, 'Prompts'),
        iconBtn('more', 'More', (e) =>
          PT.ui.menu(e.currentTarget, [
            { label: 'Add starter prompts', icon: 'add', onClick: () => P.addStarters() },
            '-',
            { label: 'Import prompts…', icon: 'upload', onClick: () => P.importFile() },
            { label: 'Export prompts', icon: 'download', onClick: () => P.exportAll() },
          ])
        ),
        btn('filled', 'add', 'New prompt', () => P.edit())
      ),
      h('p', { class: 'lede' }, 'Reusable prompts, shared between Gemini and ChatGPT. Use {{placeholders}} for the parts that change, and --- on its own line to split a prompt into steps.'),
      PT.data.prompts.length ? h('div', { class: 'toolbar' }, h('div', { class: 'search' }, icon('search', 18), search), cats.length ? catSel : null) : null,
      listEl,
    ];
  }

  // matches: ids from a full-text search (null = no search yet, show title matches).
  function savedList(matches = null) {
    const E = PT.exporter;
    const q = query.saved.toLowerCase().trim();
    const items = PT.data.saved.filter((s) => !q || (matches ? matches.has(s.id) : s.title.toLowerCase().includes(q)));
    if (!PT.data.saved.length)
      return emptyState('bookmark', 'No saved chats yet', `Save a copy of any chat to keep it here, even if you delete it from ${PT.site.name} later.`, null);
    if (!items.length) return h('div', { class: 'empty-state' }, 'No saved chats match your search.');
    return items.map((s) =>
      h(
        'div',
        { class: 'item' },
        h(
          'div',
          { class: 'main' },
          h('div', { class: 't' }, s.title, s.deleted ? h('span', { class: 'badge-del' }, `Deleted from ${PT.site.name}`) : null),
          q && matches && !s.title.toLowerCase().includes(q) ? h('div', { class: 'preview' }, E.snippetFor(s.id, q)) : null,
          h('div', { class: 's' }, `Saved ${PT.fmtDate(s.savedAt)} · ${plural(s.messages, 'message')} · ${s.words.toLocaleString()} words`)
        ),
        h(
          'div',
          { class: 'acts' },
          btn('tonal', null, 'Open', () => E.openSaved(s)),
          iconBtn('download', 'Download', (e) =>
            PT.ui.menu(e.currentTarget, [
              ...Object.entries(E.FORMATS).map(([k, f]) => ({ label: f.label, icon: 'download', onClick: () => E.downloadSaved(s, k) })),
              { label: 'Print / PDF', icon: 'print', onClick: () => E.openSaved(s, true) },
            ])
          ),
          s.chatId && !s.deleted ? iconBtn('openNew', `Go to chat in ${PT.site.name}`, thenClose(() => PT.openChat(s.chatId))) : null,
          iconBtn('delete', 'Remove saved copy', () => E.removeSaved(s))
        )
      )
    );
  }

  function savedTab() {
    const listEl = h('div', null, savedList());
    const search = h('input', { type: 'search', placeholder: 'Search titles and full text', 'aria-label': 'Search saved chats', 'data-k': 'saved-search' });
    search.value = query.saved;
    let seq = 0;
    const runSearch = PT.debounce(async () => {
      const mine = ++seq;
      const matches = await PT.exporter.searchSaved(query.saved);
      if (mine === seq) PT.fill(listEl, savedList(matches));
    }, 200);
    search.addEventListener('input', () => {
      query.saved = search.value;
      PT.fill(listEl, savedList());
      runSearch();
    });
    if (query.saved) runSearch();
    const usage = h('p', { class: 'hint', style: 'margin:16px 4px 0' });
    chrome.storage.local.getBytesInUse(null).then((b) => (usage.textContent = `Power Tools is using ${(b / 1048576).toFixed(b > 1048576 ? 1 : 2)} MB on this computer.`)).catch(() => {});
    return [
      h('h2', null, 'Saved chats'),
      h('p', { class: 'lede' }, `Copies of chats kept on this computer. They stay here even if you delete the chat in ${PT.site.name}.`),
      PT.data.saved.length ? h('div', { class: 'toolbar' }, h('div', { class: 'search' }, icon('search', 18), search)) : null,
      listEl,
      usage,
    ];
  }

  function bookmarksList() {
    const BM = PT.bookmarks;
    const q = query.bookmarks.toLowerCase().trim();
    const all = PT.data.bookmarks;
    if (!all.length)
      return emptyState('star', 'No bookmarks yet', 'Hover over any answer and click the star in its corner, or use the chat outline on the right, to keep it here.', null);
    const items = all.filter((b) => !q || b.snippet.toLowerCase().includes(q) || (b.chatTitle || '').toLowerCase().includes(q));
    if (!items.length) return h('div', { class: 'empty-state' }, 'No bookmarks match your search.');
    return items.map((b) =>
      h(
        'div',
        { class: 'item', style: 'cursor:pointer', onclick: (e) => !e.target.closest('button') && thenClose(() => BM.open(b))() },
        h(
          'div',
          { class: 'main' },
          h('div', { class: 't' }, icon('star', 14), b.chatTitle || 'Untitled chat'),
          h('div', { class: 'preview' }, b.snippet),
          h('div', { class: 's' }, `Bookmarked ${PT.fmtDate(b.createdAt)}`)
        ),
        h(
          'div',
          { class: 'acts' },
          btn('tonal', null, 'Go to', thenClose(() => BM.open(b))),
          iconBtn('copy', 'Copy text', async () => { await PT.copy(b.snippet); PT.ui.toast('Copied'); }),
          iconBtn('delete', 'Remove bookmark', () => BM.remove(b))
        )
      )
    );
  }

  function bookmarksTab() {
    const listEl = h('div', null, bookmarksList());
    const search = h('input', { type: 'search', placeholder: 'Search bookmarks', 'aria-label': 'Search bookmarks', 'data-k': 'bm-search' });
    search.value = query.bookmarks;
    search.addEventListener('input', () => {
      query.bookmarks = search.value;
      listEl.replaceChildren(...[bookmarksList()].flat());
    });
    return [
      h('h2', null, 'Bookmarks'),
      h('p', { class: 'lede' }, 'Answers you starred. Click one to jump straight back to it.'),
      PT.data.bookmarks.length ? h('div', { class: 'toolbar' }, h('div', { class: 'search' }, icon('search', 18), search)) : null,
      listEl,
    ];
  }

  function toggleRow(key, title, desc) {
    const input = h('input', { type: 'checkbox', class: 'switch', 'data-k': `set-${key}`, onchange: (e) => PT.setSetting(key, e.target.checked) });
    input.checked = !!PT.data.settings[key];
    return h('label', { class: 'setting' }, h('span', { class: 'txt' }, h('b', null, title), desc ? h('small', null, desc) : null), input);
  }

  function selectRow(key, title, desc, options) {
    const sel = h(
      'select',
      { 'data-k': `set-${key}`, onchange: (e) => PT.setSetting(key, isNaN(+e.target.value) ? e.target.value : +e.target.value) },
      options.map(([v, l]) => h('option', { value: String(v) }, l))
    );
    sel.value = String(PT.data.settings[key]);
    return h('label', { class: 'setting' }, h('span', { class: 'txt' }, h('b', null, title), desc ? h('small', null, desc) : null), sel);
  }

  async function backup() {
    const all = await chrome.storage.local.get(null);
    const stamp = new Date().toISOString().slice(0, 10);
    PT.download(`power-tools-backup-${stamp}.json`, JSON.stringify({ app: 'power-tools', version: 1, exportedAt: new Date().toISOString(), data: all }, null, 2), 'application/json');
    PT.ui.toast('Backup downloaded');
  }

  function restore() {
    const input = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return;
      try {
        const json = JSON.parse(await file.text());
        if (json?.app !== 'power-tools' || typeof json.data !== 'object') throw new Error("That file isn't a backup from Power Tools.");
        const ok = await PT.ui.confirm({
          title: 'Restore this backup?',
          message: `This replaces your current folders, prompts, saved chats and settings with the ones from ${file.name}.`,
          confirmLabel: 'Restore',
          glyph: 'upload',
        });
        if (!ok) return;
        await replaceAll(json.data, 'Backup restored');
      } catch (err) {
        PT.ui.toast(err.message || 'Could not read that file.', { tone: 'error' });
      }
    });
    PT.ui.root.append(input);
    input.click();
  }

  async function resetAll() {
    const ok = await PT.ui.confirm({
      title: 'Reset Power Tools?',
      message: `This permanently deletes all your folders, prompts, saved chats and settings, for every site. Your ${PT.site.name} chats are not affected.`,
      confirmLabel: 'Reset everything',
      danger: true,
      glyph: 'delete',
    });
    if (!ok) return;
    await replaceAll({}, 'Power Tools has been reset');
  }

  // Swap all stored data for `next`. If writing fails, put the old data back; afterwards, offer Undo.
  async function replaceAll(next, doneMessage) {
    const before = await chrome.storage.local.get(null);
    const swap = async (data) => {
      await chrome.storage.local.clear();
      if (Object.keys(data).length) await chrome.storage.local.set(data);
      await PT.loadData();
      PT.emit('data');
    };
    try {
      await swap(next);
    } catch (err) {
      await swap(before).catch(() => {});
      throw new Error(`Nothing was changed: ${err.message}`);
    }
    PT.ui.toast(doneMessage, {
      duration: 20000,
      action: {
        label: 'Undo',
        fn: async () => {
          await swap(before);
          PT.ui.toast('Your previous data is back');
        },
      },
    });
  }

  function settingsTab() {
    return [
      h('h2', null, 'Settings'),
      h('p', { class: 'lede' }, 'Everything is stored in this browser. Nothing is sent anywhere unless you turn on Chrome sync below.'),
      PT.site.folders
        ? section(
            'Sidebar',
            h(
              'div',
              { class: 'settings-card' },
              toggleRow('showFolders', 'Show folders', 'Show your folders in the sidebar, under Power Tools.'),
              toggleRow('hideFolderedFromRecent', 'Hide filed chats from Recent', 'Chats that are in a folder only appear inside that folder.')
            )
          )
        : null,
      section(
        'Chat view',
        h(
          'div',
          { class: 'settings-card' },
          selectRow('chatWidth', 'Chat width', 'Use more of a wide screen for the conversation.', [
            ['default', 'Default'],
            ['wide', 'Wide'],
            ['full', 'Full width'],
          ]),
          toggleRow('outline', 'Chat outline', 'A slim rail on the right with one mark per prompt. Hover for a preview, click to jump. Alt+↑ / ↓ steps through.'),
          toggleRow('bookmarks', 'Bookmarks', 'Star answers and find them again from the Bookmarks tab.'),
          toggleRow('wordCount', 'Word counter', 'Shows how long your message is while you type.'),
          toggleRow('selectionTools', 'Selection tools', 'Highlight text in an answer to Explain it, quote it in your reply, or save it as a prompt.'),
          toggleRow('codeTools', 'Code block tools', 'Hover a code block to download it as a file; copy all code from a chat.')
        )
      ),
      section(
        'Organise',
        h(
          'div',
          { class: 'settings-card' },
          toggleRow('tags', 'Tags and notes', 'Give chats several tags and a private note. Tags appear in the sidebar.'),
          toggleRow('palette', 'Command palette', 'Alt+K opens a search box for every action, prompt and saved chat.'),
          toggleRow('compare', `Compare with ${PT.compare.other().name}`, `Adds "Also ask ${PT.compare.other().name}" next to the message box to send the same message to both, side by side.`),
          toggleRow('stats', 'Usage stats', 'Counts your prompts per day on this computer. Never synced.')
        )
      ),
      section(
        'Prompts & queue',
        h(
          'div',
          { class: 'settings-card' },
          toggleRow('showPromptButton', 'Show Prompts button', 'Adds a Prompts button above the message box.'),
          toggleRow('slashPrompts', 'Open prompts with //', 'Type // in an empty message box to pick a prompt.'),
          toggleRow('queue', 'Message queue and chains', 'Send several messages one after another (Alt+Q), and run prompts that have steps.')
        )
      ),
      section(
        'Bulk delete',
        h(
          'div',
          { class: 'settings-card' },
          toggleRow('confirmDelete', 'Ask before deleting', 'Show the list of chats and ask for confirmation first.'),
          toggleRow('saveBeforeDelete', 'Keep a copy before deleting', 'Saves each chat to Saved chats first, like a recycle bin. Slower, but nothing is lost.'),
          toggleRow('hideOverlays', `Hide ${PT.site.name}'s menus while deleting`, 'Prevents the screen flickering as each chat is deleted.'),
          selectRow('deleteDelay', 'Speed', 'Slow this down if some deletions fail.', [
            [200, 'Fast'],
            [350, 'Normal'],
            [800, 'Careful'],
            [1500, 'Slow'],
          ])
        )
      ),
      section(
        'Saving chats',
        h(
          'div',
          { class: 'settings-card' },
          toggleRow('loadFullChat', 'Include the whole conversation', 'Scroll long chats to the top before saving so older messages are included.')
        )
      ),
      section(
        'Sync',
        h(
          'div',
          { class: 'settings-card' },
          syncRow()
        )
      ),
      section(
        'Diagnostics',
        h(
          'div',
          { class: 'card' },
          h('div', { class: 'muted' }, `Checks that Power Tools can still find what it needs on this ${PT.site.name} page. If something shows a cross, ${PT.site.name} has probably changed its layout.`),
          h(
            'div',
            { class: 'diag' },
            PT.health.run().map((r) =>
              h('div', { class: `diag-row ${r.ok === true ? 'ok' : r.ok === false ? 'bad' : 'na'}` }, h('span', { class: 'mark' }, r.ok === true ? '✓' : r.ok === false ? '✕' : '–'), r.label, r.ok === null ? h('small', null, ' (not on this page)') : null)
            )
          ),
          h('div', { class: 'row-actions' }, btn('tonal', 'copy', 'Copy diagnostics', () => PT.health.copy()), h('span', { class: 'hint', style: 'margin:0;align-self:center' }, 'No chat content is included.'))
        )
      ),
      section(
        'Your data',
        h(
          'div',
          { class: 'card' },
          h('div', { class: 'muted' }, 'Back up your folders, prompts, saved chats and settings to a file, or restore them on another computer.'),
          h(
            'div',
            { class: 'row-actions' },
            btn('tonal', 'download', 'Back up', backup),
            btn('tonal', 'upload', 'Restore', restore),
            h('span', { class: 'spacer' }),
            btn('text', 'delete', 'Reset everything', resetAll, { style: 'color:var(--pt-danger)' })
          )
        )
      ),
    ];
  }

  function syncRow() {
    const input = h('input', {
      type: 'checkbox',
      class: 'switch',
      'data-k': 'set-sync',
      onchange: async (e) => {
        const on = e.target.checked;
        if (on) {
          const ok = await PT.ui.confirm({
            title: 'Turn on Chrome sync?',
            message: 'Your prompts, folders, bookmarks and settings will be copied to your Google account through Chrome sync, so they appear on every computer where you use Chrome with this account. Saved chats stay on this computer. Chrome sync holds about 100 KB, enough for a few hundred prompts.',
            confirmLabel: 'Turn on',
          });
          if (!ok) return (e.target.checked = false);
        }
        await PT.sync.setEnabled(on);
        PT.ui.toast(on ? 'Sync is on' : 'Sync is off. Your data stays on this computer.');
        draw();
      },
    });
    input.checked = PT.sync.enabled;
    return h(
      'label',
      { class: 'setting' },
      h('span', { class: 'txt' }, h('b', null, 'Sync with Chrome'), h('small', null, 'Keep prompts, folders, bookmarks and settings the same on all your computers. Off by default. Uses your Chrome sync account; nothing goes to Power Tools.')),
      input
    );
  }

  const RENDER = { chat: chatTab, folders: foldersTab, prompts: promptsTab, bookmarks: bookmarksTab, saved: savedTab, stats: statsTab, settings: settingsTab };

  // ---------- shell ----------

  function drawNav() {
    PT.fill(nav,
      ...TABS.filter((t) => !t.when || t.when()).map((t) =>
        h(
          'button',
          {
            type: 'button',
            role: 'tab',
            'aria-selected': String(t.id === tab),
            onclick: () => {
              tab = t.id;
              draw();
            },
          },
          icon(t.icon, 20),
          t.label,
          t.count && t.count() ? h('span', { class: 'badge' }, String(t.count())) : null
        )
      )
    );
  }

  function draw() {
    if (!isOpen) return;
    // Restore focus/scroll after re-rendering so toggling a setting doesn't jump.
    const focusedKey = PT.ui.shadow.activeElement?.getAttribute?.('data-k');
    const scroll = body.scrollTop;
    drawNav();
    body.replaceChildren(...[RENDER[tab]()].flat(Infinity).filter(Boolean));
    body.scrollTop = scroll;
    if (focusedKey) body.querySelector(`[data-k="${focusedKey}"]`)?.focus();
  }

  PT.panel = {
    open(which) {
      if (!PT.alive()) return PT.staleNotice();
      PT.ui.closeMenu();
      if (which) tab = which;
      if (!TABS.some((t) => t.id === tab && (!t.when || t.when()))) tab = 'chat';
      if (isOpen) return draw();
      isOpen = true;
      PT.ui
        .modal(
          (close) => {
            closePanel = close;
            nav = h('div', { class: 'p-nav', role: 'tablist', 'aria-label': 'Power Tools sections' });
            body = h('div', { class: 'p-body', role: 'tabpanel' });
            const head = h(
              'div',
              { class: 'p-head' },
              h('div', { class: 'brand' }, h('span', { class: 'logo' }, icon('bolt', 18)), 'Power Tools', h('small', null, `for ${PT.site.name}`)),
              h('button', { class: 'icon-btn', type: 'button', title: 'Close (Esc)', 'aria-label': 'Close', onclick: () => close() }, icon('close'))
            );
            return [head, nav, body];
          },
          { cls: 'panel', label: 'Power Tools' }
        )
        .then(() => {
          isOpen = false;
          closePanel = null;
        });
      draw();
    },
    close: () => closePanel?.(),
    refresh: () => draw(),
    get isOpen() {
      return isOpen;
    },
  };
})();
