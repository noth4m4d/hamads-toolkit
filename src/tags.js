'use strict';
// Tags and notes: label any chat with several tags (unlike folders, a chat can have many) and keep a
// private note on it. Tags appear in the sidebar section; click one to list its chats.
// Stored per site in PT.data.chatMeta as [{ id: chatKey, title, tags: [], note }].
(() => {
  const { h, icon, plural } = PT;
  const T = (PT.tags = { active: '' });
  const list = () => PT.data.chatMeta;

  const clean = (raw) => [...new Set(String(raw || '').split(',').map((t) => t.trim().replace(/\s+/g, ' ')).filter(Boolean).map((t) => t.slice(0, 40)))];

  T.metaFor = (key) => list().find((m) => m.id === key) || null;

  T.all = () => {
    const counts = new Map();
    for (const m of list()) for (const t of m.tags || []) counts.set(t, (counts.get(t) || 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };

  T.chatsWith = (tag) => list().filter((m) => m.tags?.includes(tag));

  // Save tags/note for a chat; drop the record when both are empty.
  T.set = (key, title, { tags, note }) => {
    let m = T.metaFor(key);
    if (!m) {
      m = { id: key, title, tags: [], note: '' };
      list().push(m);
    }
    m.title = title || m.title;
    if (tags !== undefined) m.tags = tags;
    if (note !== undefined) m.note = note;
    if (!m.tags.length && !m.note) PT.data.chatMeta = list().filter((x) => x.id !== key);
    PT.persist('chatMeta');
    PT.emit('data');
  };

  T.edit = async (key, title) => {
    const m = T.metaFor(key);
    const known = T.all().map(([t]) => t);
    const r = await PT.ui.form({
      title: `Tags and note: ${title}`,
      fields: [
        { name: 'tags', label: 'Tags (comma separated)', value: (m?.tags || []).join(', '), placeholder: known.length ? `e.g. ${known.slice(0, 3).join(', ')}` : 'e.g. work, travel, ideas' },
        { name: 'note', label: 'Private note', value: m?.note || '', multiline: true, rows: 4, placeholder: 'Only you can see this. It stays in your browser.' },
      ],
      submitLabel: 'Save',
    });
    if (!r) return;
    T.set(key, title, { tags: clean(r.tags), note: r.note.trim() });
    PT.ui.toast('Saved');
  };

  T.editCurrent = () => {
    const id = PT.currentChatId();
    if (!id) return PT.ui.toast('Open a chat first.');
    return T.edit(id, PT.exporter.title());
  };

  // Bulk: add one or more tags to every selected chat.
  T.tagMany = async (items) => {
    const tag = await PT.ui.ask({ title: `Tag ${plural(items.length, 'chat')}`, label: 'Tags to add (comma separated)', placeholder: 'e.g. work', submitLabel: 'Add tags' });
    if (!tag) return false;
    const add = clean(tag);
    for (const { key, title } of items) {
      const m = T.metaFor(key);
      T.set(key, title, { tags: [...new Set([...(m?.tags || []), ...add])] });
    }
    PT.ui.toast(`Tagged ${plural(items.length, 'chat')} "${add.join(', ')}"`);
    return true;
  };

  // Keep stored titles fresh when the site renames a chat.
  T.syncTitle = (key, title) => {
    const m = T.metaFor(key);
    if (m && title && title !== 'Untitled chat' && m.title !== title) {
      m.title = title;
      saveQuietly();
    }
  };
  const saveQuietly = PT.debounce(() => PT.persist('chatMeta'), 1500);

  // ---------- sidebar ----------
  // Returns elements for the sidebar section: a row of tag chips, and the chats for the chosen tag.
  T.sidebar = (cur) => {
    const tags = T.all();
    if (!PT.data.settings.tags || !tags.length) return [];
    if (T.active && !tags.some(([t]) => t === T.active)) T.active = '';
    const out = [
      h(
        'div',
        { class: 'tags' },
        tags.map(([t, n]) =>
          h(
            'button',
            { class: `tag${t === T.active ? ' on' : ''}`, type: 'button', 'aria-pressed': String(t === T.active), title: `${plural(n, 'chat')} tagged "${t}"`, onclick: () => { T.active = T.active === t ? '' : t; PT.folders.render(); } },
            icon('tag', 12),
            t
          )
        )
      ),
    ];
    if (T.active) {
      out.push(
        h(
          'div',
          { class: 'chats' },
          T.chatsWith(T.active).map((m) =>
            h(
              'div',
              { class: `chat${m.id === cur ? ' current' : ''}`, role: 'link', tabindex: '0', title: m.note ? `${m.title}\n\nNote: ${m.note}` : m.title, onclick: () => PT.openChat(m.id), onkeydown: (e) => e.key === 'Enter' && PT.openChat(m.id) },
              h('span', { class: 't' }, m.title),
              m.note ? h('span', { class: 'has-note', title: 'Has a note' }, icon('note', 14)) : null
            )
          )
        )
      );
    }
    return out;
  };
})();
