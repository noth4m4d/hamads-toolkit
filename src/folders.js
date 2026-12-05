'use strict';
// Folders: data operations plus the "Power Tools" section injected above "Recent" in the sidebar.
(() => {
  const { h, icon, plural } = PT;

  const COLORS = [null, '#8ab4f8', '#81c995', '#fdd663', '#fcad70', '#f28b82', '#ff8bcb', '#c58af9', '#78d9ec'];
  const COLOR_NAMES = ['Default', 'Blue', 'Green', 'Yellow', 'Orange', 'Red', 'Pink', 'Purple', 'Cyan'];
  const DRAG_TYPE = 'application/x-pt-chats';

  const F = (PT.folders = { COLORS, COLOR_NAMES });
  const list = () => PT.data.folders;

  function save() {
    PT.persist('folders');
    PT.emit('data');
  }
  const saveQuietly = PT.debounce(() => PT.persist('folders'), 1500);

  // ---------- data ----------

  F.folderOf = (key) => list().find((f) => f.chats.some((c) => c.key === key)) || null;

  F.create = async (name, parentId = null) => {
    const parent = parentId && list().find((x) => x.id === parentId);
    name ??= await PT.ui.ask({
      title: parent ? `New folder inside "${parent.name}"` : 'New folder',
      label: 'Folder name',
      placeholder: 'e.g. Work',
      submitLabel: 'Create',
    });
    if (!name) return null;
    const f = { id: PT.uid(), name, color: null, open: true, pinned: false, parentId: parent ? parent.id : null, chats: [], createdAt: Date.now() };
    list().push(f);
    if (parent) parent.open = true;
    save();
    return f;
  };

  // Folders at one level, pinned first, otherwise in the order the user arranged them.
  F.children = (parentId = null) => {
    const kids = list().filter((x) => (x.parentId || null) === parentId);
    return [...kids.filter((x) => x.pinned), ...kids.filter((x) => !x.pinned)];
  };

  F.togglePin = (f) => {
    f.pinned = !f.pinned;
    save();
  };

  // Move a folder up/down among its siblings.
  F.move = (f, dir) => {
    const sibs = F.children(f.parentId || null).filter((x) => !!x.pinned === !!f.pinned);
    const i = sibs.indexOf(f);
    const other = sibs[i + dir];
    if (!other) return;
    const all = list();
    const a = all.indexOf(f);
    const b = all.indexOf(other);
    [all[a], all[b]] = [all[b], all[a]];
    save();
  };

  // Drag-and-drop reorder: put `dragged` just before `target`, at the target's level.
  F.reorder = (draggedId, targetId) => {
    if (draggedId === targetId) return;
    const all = list();
    const dragged = all.find((x) => x.id === draggedId);
    const target = all.find((x) => x.id === targetId);
    if (!dragged || !target) return;
    const hasKids = all.some((x) => x.parentId === dragged.id);
    // Only one level of subfolders: a folder with its own subfolders stays at the top level.
    const parentId = hasKids ? null : target.parentId || null;
    if (parentId === dragged.id) return;
    all.splice(all.indexOf(dragged), 1);
    dragged.parentId = parentId;
    dragged.pinned = parentId ? false : target.pinned;
    all.splice(all.indexOf(target), 0, dragged);
    save();
  };

  F.rename = async (f) => {
    const name = await PT.ui.ask({ title: 'Rename folder', label: 'Folder name', value: f.name, submitLabel: 'Rename' });
    if (!name) return;
    f.name = name;
    save();
  };

  F.setColor = (f, color) => {
    f.color = color;
    save();
  };

  F.pickColor = (anchor, f) =>
    PT.ui.menu(anchor, COLORS.map((c, i) => ({ label: COLOR_NAMES[i], swatch: c, onClick: () => F.setColor(f, c) })));

  // No "are you sure?": the chats inside are never deleted, and Undo brings the folder back.
  F.remove = (f) =>
    PT.withUndo('folders', `Deleted folder "${f.name}"${f.chats.length ? `. Its ${plural(f.chats.length, 'chat')} are still in your chat list.` : ''}`, () => {
      // Subfolders move up a level rather than disappearing.
      for (const x of list()) if (x.parentId === f.id) x.parentId = null;
      PT.data.folders = list().filter((x) => x.id !== f.id);
    });

  F.toggle = (f) => {
    f.open = !f.open;
    save();
  };

  // A chat lives in one folder at a time; adding moves it.
  F.addChats = (f, items) => {
    const keys = new Set(items.map((i) => i.key));
    for (const g of list()) g.chats = g.chats.filter((c) => !keys.has(c.key));
    for (const it of items) f.chats.push({ key: it.key, title: it.title, addedAt: Date.now() });
    f.open = true;
    save();
    PT.ui.toast(`Moved ${plural(items.length, 'chat')} to "${f.name}"`);
  };

  F.removeChat = (f, key) => {
    f.chats = f.chats.filter((c) => c.key !== key);
    save();
  };

  // Called after chats are deleted from Gemini.
  F.forget = (keys) => {
    const s = new Set(keys);
    let changed = false;
    for (const f of list()) {
      const n = f.chats.length;
      f.chats = f.chats.filter((c) => !s.has(c.key));
      changed ||= n !== f.chats.length;
    }
    if (changed) save();
  };

  // Gemini renames chats after the first reply; keep folder titles fresh.
  F.syncTitle = (key, title) => {
    if (!title || title === 'Untitled chat') return;
    for (const f of list())
      for (const c of f.chats)
        if (c.key === key && c.title !== title) {
          c.title = title;
          saveQuietly();
        }
  };

  F.pickAndAdd = (anchor, items, after) =>
    PT.ui.menu(anchor, [
      ...F.children(null).flatMap((f) => [f, ...F.children(f.id)]).map((f) => ({
        label: f.parentId ? `   ${f.name}` : f.name,
        icon: 'folder',
        color: f.color,
        onClick: () => { F.addChats(f, items); after?.(); },
      })),
      list().length ? '-' : null,
      {
        label: 'New folder…',
        icon: 'newFolder',
        onClick: async () => {
          const f = await F.create();
          if (f) {
            F.addChats(f, items);
            after?.();
          }
        },
      },
    ]);

  // ---------- sidebar section ----------

  const host = h('div', { id: 'pt-sidebar' });
  PT.applyFont(host);
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent =
    PT.ui.baseCss +
    `
    :host { display: block; margin: 4px 0 8px; color: inherit; font: inherit; }
    /* Typography is copied from Gemini's own chat rows / "Recent" heading (see PT.syncTypography). */
    .wrap {
      font-family: inherit; font-size: var(--pt-row-size, 14px);
      font-weight: var(--pt-row-weight, 400); line-height: var(--pt-row-line, 20px);
      letter-spacing: var(--pt-row-spacing, normal); color: var(--pt-row-color, inherit);
    }
    button { font: inherit; letter-spacing: inherit; }
    .head { display: flex; align-items: center; height: 40px; padding: 0 4px 0 var(--pt-indent, 16px); gap: 0; }
    .head .title {
      flex: 1; display: flex; align-items: center; gap: 8px; min-width: 0;
      font-family: inherit; font-size: var(--pt-head-size, inherit);
      font-weight: var(--pt-head-weight, 500); letter-spacing: var(--pt-head-spacing, normal);
      color: var(--pt-head-color, inherit);
    }
    .logo { display: inline-flex; color: var(--pt-accent); flex: none; }
    .head .icon-btn { color: var(--pt-head-color, inherit); }
    .icon-btn { opacity: .75; }
    .icon-btn:hover, .icon-btn[aria-pressed="true"] { opacity: 1; }
    .icon-btn[aria-pressed="true"] { color: var(--pt-accent); background: var(--pt-accent-bg); }

    .folder {
      display: flex; align-items: center; gap: 8px; height: 32px; padding: 0 4px 0 calc(var(--pt-indent, 16px) - 4px); margin: 0 4px;
      border-radius: 999px; cursor: pointer; user-select: none;
    }
    .folder:hover { background: var(--pt-hover); }
    .folder .chev { display: flex; opacity: .7; transition: transform .15s; }
    .folder.open .chev { transform: rotate(90deg); }
    .folder .name { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .folder .count { font-size: var(--pt-head-size, 13px); color: var(--pt-head-color, var(--pt-subtle)); padding: 0 4px; }
    .folder .more { opacity: 0; }
    .folder:hover .more, .folder:focus-within .more, .folder .more:focus-visible { opacity: .75; }

    .chats { padding: 2px 0 4px 26px; }
    .chat {
      display: flex; align-items: center; height: 32px; padding: 0 4px 0 14px; margin-right: 4px;
      border-radius: 999px; cursor: pointer;
    }
    .chat:hover { background: var(--pt-hover); }
    .chat.current { background: var(--pt-accent-bg); }
    .chat .t { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .chat .x { opacity: 0; }
    .chat:hover .x, .chat .x:focus-visible { opacity: .75; }

    .empty {
      display: flex; align-items: center; justify-content: center; gap: 8px;
      margin: 4px 12px 4px calc(var(--pt-indent, 16px) - 4px); padding: 8px 12px; border: 1px dashed var(--pt-outline); border-radius: 12px;
      font-size: var(--pt-head-size, 13px); line-height: var(--pt-row-line, 17px); color: var(--pt-head-color, var(--pt-subtle)); text-align: center;
    }
    .chats .empty { margin: 2px 8px 4px 0; padding: 6px 10px; }
    .new-drop { display: none; }
    .dragging .new-drop { display: flex; }
    .drop, .folder.drop {
      background: var(--pt-accent-bg) !important; color: var(--pt-accent);
      box-shadow: inset 0 0 0 2px var(--pt-accent); border-color: transparent;
    }
    .divider { height: 1px; background: var(--pt-outline); margin: 8px 16px 4px; opacity: .6; }
    .folder.sub { padding-left: calc(var(--pt-indent, 16px) + 16px); }
    .chats.sub { padding-left: 44px; }
    .folder .pin { display: flex; color: var(--pt-head-color, var(--pt-subtle)); opacity: .8; }
    .folder.dragging-self { opacity: .45; }
    .folder.drop-before { box-shadow: inset 0 2px 0 var(--pt-accent); }
    .filter { margin: 2px 12px 6px calc(var(--pt-indent, 16px) - 4px); position: relative; }
    .filter input {
      width: 100%; height: 30px; padding: 0 10px 0 30px; border-radius: 999px; border: 1px solid var(--pt-outline);
      background: transparent; color: inherit; font: inherit; font-size: var(--pt-head-size, 13px);
    }
    .filter input:focus { outline: none; border-color: var(--pt-accent); }
    .filter svg { position: absolute; left: 9px; top: 50%; transform: translateY(-50%); opacity: .6; pointer-events: none; }
    mark { background: none; color: var(--pt-accent); font-weight: 600; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 12px 4px calc(var(--pt-indent, 16px) - 4px); }
    .tag {
      height: 26px; padding: 0 10px 0 8px; gap: 4px; font-size: var(--pt-head-size, 12px); border-radius: 999px;
      color: var(--pt-head-color, var(--pt-muted)); box-shadow: inset 0 0 0 1px var(--pt-outline);
    }
    .tag:hover { background: var(--pt-hover); }
    .tag.on { background: var(--pt-accent-bg); color: var(--pt-text); box-shadow: none; }
    .has-note { display: flex; opacity: .6; margin-left: 4px; }
  `;
  const wrap = h('div', { class: 'wrap' });
  shadow.append(style, wrap);
  // Keep Gemini's sidebar from reacting to clicks/keys inside our section.
  ['click', 'mousedown', 'pointerdown', 'keydown'].forEach((t) => wrap.addEventListener(t, (e) => e.stopPropagation()));

  PT.on('drag', (on) => wrap.classList.toggle('dragging', on));

  function dropTarget(el, onDrop) {
    el.addEventListener('dragover', (e) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      el.classList.add('drop');
    });
    el.addEventListener('dragleave', (e) => {
      if (!el.contains(e.relatedTarget)) el.classList.remove('drop');
    });
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      el.classList.remove('drop');
      PT.emit('drag', false);
      try {
        const items = JSON.parse(e.dataTransfer.getData(DRAG_TYPE));
        if (items?.length) onDrop(items);
      } catch {}
    });
    return el;
  }

  const dropIntoNewFolder = async (items) => {
    const f = await F.create();
    if (f) F.addChats(f, items);
  };

  function activate(el, fn) {
    el.addEventListener('click', fn);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn(e);
      }
    });
    return el;
  }

  const FOLDER_TYPE = 'application/x-pt-folder';

  function folderMenu(anchor, f) {
    const sibs = F.children(f.parentId || null).filter((x) => !!x.pinned === !!f.pinned);
    const i = sibs.indexOf(f);
    PT.ui.menu(anchor, [
      f.parentId ? null : { label: f.pinned ? 'Unpin' : 'Pin to top', icon: 'pin', onClick: () => F.togglePin(f) },
      f.parentId ? null : { label: 'New folder inside', icon: 'newFolder', onClick: () => F.create(undefined, f.id) },
      i > 0 ? { label: 'Move up', icon: 'chevronRight', onClick: () => F.move(f, -1) } : null,
      i < sibs.length - 1 ? { label: 'Move down', icon: 'chevronRight', onClick: () => F.move(f, 1) } : null,
      '-',
      { label: 'Rename', icon: 'edit', onClick: () => F.rename(f) },
      { label: 'Change colour', icon: 'palette', onClick: () => F.pickColor(anchor, f) },
      '-',
      { label: 'Delete folder', icon: 'delete', danger: true, onClick: () => F.remove(f) },
    ]);
  }

  // Folders can be dragged onto each other to reorder them.
  function folderDrag(row, f) {
    row.draggable = true;
    row.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData(FOLDER_TYPE, f.id);
      e.dataTransfer.effectAllowed = 'move';
      row.classList.add('dragging-self');
    });
    row.addEventListener('dragend', () => row.classList.remove('dragging-self'));
    row.addEventListener('dragover', (e) => {
      if (!e.dataTransfer.types.includes(FOLDER_TYPE)) return;
      e.preventDefault();
      row.classList.add('drop-before');
    });
    row.addEventListener('dragleave', (e) => {
      if (!row.contains(e.relatedTarget)) row.classList.remove('drop-before');
    });
    row.addEventListener('drop', (e) => {
      const id = e.dataTransfer.getData(FOLDER_TYPE);
      row.classList.remove('drop-before');
      if (!id) return;
      e.preventDefault();
      e.stopPropagation();
      F.reorder(id, f.id);
    });
  }

  // Wrap matches of the filter text in <mark>.
  function highlight(text, q) {
    if (!q) return text;
    const i = text.toLowerCase().indexOf(q);
    if (i < 0) return text;
    return [text.slice(0, i), h('mark', null, text.slice(i, i + q.length)), text.slice(i + q.length)];
  }

  let filterQ = '';

  F.render = () => {
    PT.applyFont(host);
    const s = PT.data.settings;
    const cur = PT.currentChatId();

    const head = h(
      'div',
      { class: 'head' },
      h('div', { class: 'title' }, 'Power Tools'),
      h(
        'button',
        { class: 'icon-btn sm', type: 'button', title: 'Select chats', 'aria-label': 'Select chats', 'aria-pressed': String(PT.bulk.selecting), onclick: () => PT.bulk.setMode(!PT.bulk.selecting) },
        icon('checklist', 18)
      ),
      s.showFolders && PT.site.folders
        ? h('button', { class: 'icon-btn sm', type: 'button', title: 'New folder', 'aria-label': 'New folder', onclick: () => F.create() }, icon('newFolder', 18))
        : null,
      h(
        'button',
        { class: 'icon-btn sm', type: 'button', title: 'Open Power Tools (Alt+T)', 'aria-label': 'Open Power Tools', onclick: () => PT.panel.open() },
        icon('settings', 18)
      )
    );

    const body = [];
    if (s.showFolders && PT.site.folders) {
      if (!list().length) {
        body.push(dropTarget(h('div', { class: 'empty' }, icon('newFolder', 16), PT.site.nativeDrag ? 'Drag a chat here to start a folder' : 'Select chats, then Move, to start a folder'), dropIntoNewFolder));
      }
      const q = filterQ.trim().toLowerCase();
      if (list().length > 5 || q) {
        const input = h('input', { type: 'search', placeholder: 'Filter folders and chats', 'aria-label': 'Filter folders and chats', 'data-k': 'folder-filter' });
        input.value = filterQ;
        input.addEventListener('input', () => {
          filterQ = input.value;
          F.render();
          const again = shadow.querySelector('[data-k="folder-filter"]');
          again?.focus();
          again?.setSelectionRange(again.value.length, again.value.length);
        });
        body.push(h('div', { class: 'filter' }, icon('search', 14), input));
      }

      const chatMatches = (c) => !q || c.title.toLowerCase().includes(q);
      const folderMatches = (f) =>
        !q || f.name.toLowerCase().includes(q) || f.chats.some(chatMatches) || F.children(f.id).some(folderMatches);

      const renderFolder = (f, depth) => {
        if (!folderMatches(f)) return;
        const open = q ? true : f.open;
        const nameHit = q && f.name.toLowerCase().includes(q);
        const row = activate(
          h(
            'div',
            { class: `folder${open ? ' open' : ''}${depth ? ' sub' : ''}`, role: 'button', tabindex: '0', 'aria-expanded': String(open), title: f.name },
            h('span', { class: 'chev' }, icon('chevronRight', 18)),
            icon('folder', 18, f.color),
            h('span', { class: 'name' }, highlight(f.name, q)),
            f.pinned ? h('span', { class: 'pin', title: 'Pinned' }, icon('pin', 14)) : null,
            h('span', { class: 'count' }, String(f.chats.length)),
            h(
              'button',
              {
                class: 'icon-btn sm more',
                type: 'button',
                'aria-label': `Options for ${f.name}`,
                onclick: (e) => {
                  e.stopPropagation();
                  folderMenu(e.currentTarget, f);
                },
              },
              icon('more', 18)
            )
          ),
          (e) => {
            if (!e.target.closest('.more') && !q) F.toggle(f);
          }
        );
        folderDrag(row, f);
        body.push(dropTarget(row, (items) => F.addChats(f, items)));
        if (!open) return;

        for (const child of F.children(f.id)) renderFolder(child, depth + 1);
        const chats = f.chats.filter((c) => nameHit || chatMatches(c));
        if (!chats.length && F.children(f.id).length && !q) return;
        const box = h(
          'div',
          { class: `chats${depth ? ' sub' : ''}` },
          chats.length
            ? chats.map((c) =>
                activate(
                  h(
                    'div',
                    { class: `chat${c.key === cur ? ' current' : ''}`, role: 'link', tabindex: '0', title: c.title },
                    h('span', { class: 't' }, highlight(c.title, q)),
                    h(
                      'button',
                      {
                        class: 'icon-btn sm x',
                        type: 'button',
                        title: 'Remove from folder',
                        'aria-label': `Remove ${c.title} from folder`,
                        onclick: (e) => {
                          e.stopPropagation();
                          F.removeChat(f, c.key);
                        },
                      },
                      icon('close', 16)
                    )
                  ),
                  (e) => {
                    if (!e.target.closest('.x')) PT.openChat(c.key);
                  }
                )
              )
            : h('div', { class: 'empty' }, q ? 'No matching chats' : PT.site.nativeDrag ? 'Empty — drag chats here' : 'Empty')
        );
        body.push(dropTarget(box, (items) => F.addChats(f, items)));
      };

      for (const f of F.children(null)) renderFolder(f, 0);
      if (q && !F.children(null).some(folderMatches)) body.push(h('div', { class: 'empty' }, 'Nothing matches that filter'));
      if (list().length) {
        body.push(dropTarget(h('div', { class: 'empty new-drop' }, icon('newFolder', 16), 'Drop here for a new folder'), dropIntoNewFolder));
      }
    }

    body.push(...PT.tags.sidebar(cur));
    PT.fill(wrap, head, body, h('div', { class: 'divider' }));
  };

  // ---------- placement ----------

  function lca(a, b) {
    const seen = new Set();
    for (let x = a; x; x = x.parentElement) seen.add(x);
    for (let y = b; y; y = y.parentElement) if (seen.has(y)) return y;
    return null;
  }
  function childOf(ancestor, el) {
    while (el && el.parentElement !== ancestor) el = el.parentElement;
    return el;
  }

  // Insert above the "Recent" heading; fall back to just above the chat list.
  F.mount = (rows) => {
    if (host.isConnected) return true;
    if (!rows.length) return false;
    let parent = null;
    let before = null;
    const heading = PT.findRecentHeading(PT.findSidebar(rows));
    if (heading) {
      parent = lca(heading, rows[0]);
      before = parent && childOf(parent, heading);
    }
    if (!parent || !before) {
      const listEl = rows.length > 1 ? lca(rows[0], rows[rows.length - 1]) : rows[0].parentElement;
      parent = listEl?.parentElement;
      before = listEl;
    }
    if (!parent || !before) return false;
    parent.insertBefore(host, before);
    PT.applyFont(host);
    F.render();
    return true;
  };

  F.isVisible = () => host.isConnected && PT.visible(host) && host.getBoundingClientRect().width > 120;
})();
