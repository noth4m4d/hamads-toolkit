'use strict';
// Selection mode: checkboxes on sidebar chats, bulk delete, bulk move-to-folder, drag source.
(() => {
  const { h, icon, plural } = PT;

  const B = (PT.bulk = {
    selecting: false,
    selected: new Map(), // key -> title
    lastKey: null,
    running: false,
    cancel: false,
    progress: null,
  });

  PT.ui.addStyles(`
    .bar {
      position: fixed; bottom: 12px; z-index: 2147483000;
      display: flex; align-items: center; gap: 2px;
      min-height: 52px; padding: 8px 8px 8px 4px;
      background: var(--pt-surface-2); border-radius: 16px; box-shadow: var(--pt-shadow);
      overflow: hidden; animation: rise .18s cubic-bezier(.2,0,0,1);
    }
    .bar .count { flex: 1; min-width: 0; padding-left: 2px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bar .icon-btn { width: 34px; height: 34px; }
    .bar .btn.danger { padding: 0 14px 0 10px; gap: 6px; margin-left: 2px; }
    .bar .danger-round { background: var(--pt-danger); color: var(--pt-on-danger); margin-left: 2px; }
    .bar .danger-round:hover:not(:disabled) { background: color-mix(in srgb, var(--pt-danger) 88%, var(--pt-text)); }
    .progress-text { flex: 1; min-width: 0; padding: 0 8px; }
    .progress-text .sub { display: block; color: var(--pt-muted); font-size: 12px; line-height: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .track { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: var(--pt-surface-3); }
    .fill { height: 100%; background: var(--pt-accent); transition: width .3s ease; }
  `);

  const bar = h('div', { class: 'bar', role: 'toolbar', 'aria-label': 'Selected chats', hidden: true });
  PT.ui.root.append(bar);

  // ---------- sidebar rows ----------

  B.decorate = (rows) => {
    for (const row of rows) {
      if (!row.hasAttribute('data-pt-row')) row.setAttribute('data-pt-row', '');
      if (!row.querySelector(':scope > .pt-check')) row.prepend(h('span', { class: 'pt-check', 'aria-hidden': 'true' }));
      if (PT.site.nativeDrag && row.tagName !== 'A' && row.getAttribute('draggable') !== 'true') row.setAttribute('draggable', 'true');
      const key = PT.rowKey(row);
      if (row.dataset.ptKey !== key) row.dataset.ptKey = key;
      row.toggleAttribute('data-pt-selected', B.selected.has(key));
      const inFolder = !!PT.folders.folderOf(key);
      const wrap = PT.rowWrap(row);
      wrap.toggleAttribute('data-pt-foldered', inFolder);
      if (inFolder) PT.folders.syncTitle(key, PT.rowTitle(row));
      PT.tags.syncTitle(key, PT.rowTitle(row));
    }
  };

  function setSelected(row, on) {
    const key = PT.rowKey(row);
    if (on) B.selected.set(key, PT.rowTitle(row));
    else B.selected.delete(key);
  }

  function toggle(row, shift) {
    const key = PT.rowKey(row);
    const on = !B.selected.has(key);
    let targets = [row];
    if (shift && B.lastKey) {
      const rows = PT.findRows();
      const i = rows.findIndex((r) => PT.rowKey(r) === B.lastKey);
      const j = rows.indexOf(row);
      if (i >= 0 && j >= 0) targets = rows.slice(Math.min(i, j), Math.max(i, j) + 1);
    }
    targets.forEach((r) => setSelected(r, on));
    B.lastKey = key;
    B.decorate(PT.findRows());
    B.render();
  }

  const allLoadedSelected = () => {
    const rows = PT.findRows();
    return rows.length > 0 && rows.every((r) => B.selected.has(PT.rowKey(r)));
  };

  function toggleAll() {
    const on = !allLoadedSelected();
    PT.findRows().forEach((r) => setSelected(r, on));
    B.decorate(PT.findRows());
    B.render();
  }

  B.setMode = (on) => {
    if (B.running) return;
    B.selecting = on;
    if (!on) {
      B.selected.clear();
      B.lastKey = null;
    }
    document.documentElement.classList.toggle('pt-selecting', on);
    B.decorate(PT.findRows());
    B.render();
    PT.folders.render();
  };

  // In select mode, clicking a chat toggles it instead of opening it.
  document.addEventListener(
    'click',
    (e) => {
      if (!B.selecting || !e.isTrusted) return;
      const row = e.target.closest?.('[data-pt-row]');
      if (!row) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (!B.running) toggle(row, e.shiftKey);
    },
    true
  );

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && e.isTrusted && B.selecting && !B.running && !PT.ui.isModalOpen()) B.setMode(false);
  });

  // Drag chats from the sidebar onto folders. Dragging a selected chat drags the whole selection.
  document.addEventListener(
    'dragstart',
    (e) => {
      const row = e.target.closest?.('[data-pt-row]');
      if (!row) return;
      const key = PT.rowKey(row);
      const items =
        B.selecting && B.selected.has(key)
          ? [...B.selected].map(([k, title]) => ({ key: k, title }))
          : [{ key, title: PT.rowTitle(row) }];
      e.dataTransfer.setData('application/x-pt-chats', JSON.stringify(items));
      e.dataTransfer.effectAllowed = 'copyMove';
      PT.emit('drag', true);
    },
    true
  );
  document.addEventListener('dragend', () => PT.emit('drag', false), true);

  // ---------- per-chat actions ----------

  // Open a chat's ⋯ menu in the sidebar and pick an item (Delete, Archive…), confirming if asked.
  async function menuAction(key, findItem, label) {
    const row = PT.findRowByKey(key);
    if (!row) throw new Error('Not found in sidebar');
    row.scrollIntoView({ block: 'center' });
    PT.hover(row);
    await PT.sleep(150);

    const menuBtn = await PT.waitFor(() => PT.findMenuButton(row), 2500).catch(() => {
      throw new Error('Menu button not found');
    });
    PT.press(menuBtn);
    let item = await PT.waitFor(findItem, 1200).catch(() => null);
    if (!item) {
      // Some menus open on a normal click instead of on pointer-down.
      menuBtn.click();
      item = await PT.waitFor(findItem, 2000).catch(() => null);
    }
    if (!item) {
      await PT.dismissOverlays();
      throw new Error(`"${label}" menu item not found`);
    }
    item.click();

    // Title-only keys can collide (two chats with the same name), so watch the element itself.
    const gone = () => (key.startsWith('title:') ? !row.isConnected : !PT.findRowByKey(key));

    // Wait for the confirm button, or for the chat to vanish if the site doesn't ask.
    const ok = await PT.waitFor(() => {
      if (gone()) return 'gone';
      const b = PT.findConfirmButton(label);
      return b && !b.disabled ? b : null;
    }, 3000).catch(() => {
      throw new Error('Confirm button not found');
    });
    if (ok === 'gone') return;
    // Let the dialog finish animating in; some sites ignore clicks before that.
    await PT.sleep(250);
    ok.click();

    // If the dialog is still open, the click didn't register: try once more.
    const closed = await PT.waitFor(() => !ok.isConnected || !PT.visible(ok), 2000).then(() => true, () => false);
    if (!closed) {
      (PT.findConfirmButton(label) || ok).click();
      await PT.waitFor(() => !PT.findConfirmButton(label), 3000).catch(() => {});
    }

    await PT.waitFor(gone, 15000, 200).catch(() => {
      throw new Error('Chat still listed after confirming');
    });
  }

  const deleteOne = (key) => menuAction(key, PT.findDeleteItem, 'Delete');
  const archiveOne = (key) => menuAction(key, PT.findArchiveItem, 'Archive');
  const isGone = (key) => !PT.findRowByKey(key);

  // Open a chat from the sidebar and wait until its messages are on the page.
  async function openAndWait(key) {
    if (PT.currentChatId() === key && PT.turnNodes().length) return;
    if (!PT.findRowByKey(key)) throw new Error('Not found in sidebar');
    const before = PT.turnNodes().map((t) => t.id).join('|');
    PT.openChat(key);
    await PT.waitFor(() => PT.currentChatId() === key, 10000).catch(() => {
      throw new Error("Couldn't open the chat");
    });
    await PT.waitFor(() => {
      const ids = PT.turnNodes().map((t) => t.id).join('|');
      return ids && ids !== before;
    }, 15000, 200).catch(() => {
      throw new Error("The chat didn't load");
    });
    await PT.sleep(500);
  }

  async function captureChat(key, title) {
    await openAndWait(key);
    const c = await PT.exporter.capture();
    if (!c.title || c.title === `${PT.site.name} chat`) c.title = title;
    return c;
  }

  // Runs `each(key, title)` over the chats with a progress bar and Stop button.
  // `retry` gives failures a slower second attempt (used by delete/archive).
  async function runBatch({ verb, items, each, delay = 0, retry = null }) {
    B.running = true;
    B.cancel = false;
    B.verb = verb;
    const done = [];
    const failed = [];
    for (const [key, title] of items) {
      if (B.cancel) break;
      B.progress = { n: done.length + failed.length, total: items.length, title };
      B.render();
      try {
        await each(key, title);
        done.push(key);
      } catch (err) {
        failed.push([key, title, err.message]);
        await PT.dismissOverlays();
      }
      if (delay) await PT.sleep(delay);
    }
    if (retry && failed.length && !B.cancel) {
      await PT.sleep(2000);
      const again = failed.splice(0);
      for (const [i, [key, title]] of again.entries()) {
        if (B.cancel) {
          failed.push(...again.slice(i));
          break;
        }
        B.progress = { n: i, total: again.length, title, retrying: true };
        B.render();
        try {
          await retry(key, title);
          done.push(key);
        } catch (err) {
          failed.push([key, title, err.message]);
          await PT.dismissOverlays();
        }
        await PT.sleep(Math.max(1000, delay));
      }
    }
    for (const [, title, why] of failed) console.warn(`[Power Tools] ${verb} failed for "${title}":`, why);
    B.running = false;
    B.progress = null;
    return { done, failed };
  }

  function afterBatch(done, failed, pastTense, cancelled) {
    done.forEach((k) => B.selected.delete(k));
    if (failed.length) {
      PT.ui.toast(`${pastTense} ${plural(done.length, 'chat')}. ${failed.length} didn't work and ${failed.length === 1 ? 'is' : 'are'} still selected.`, { tone: 'error' });
      B.decorate(PT.findRows());
      B.render();
    } else {
      PT.ui.toast(cancelled ? `Stopped. ${pastTense} ${plural(done.length, 'chat')}.` : `${pastTense} ${plural(done.length, 'chat')}`);
      B.setMode(cancelled && B.selected.size > 0);
    }
  }

  const selectedItems = () => [...B.selected.entries()];

  // The sites only show recent chats until you scroll the sidebar. Scroll it to the bottom
  // repeatedly until the list stops growing.
  B.loadAll = async () => {
    const first = PT.findRows()[0];
    if (!first) return PT.ui.toast("Couldn't find the chat list.", { tone: 'error' });
    const sc = PT.scrollParent(PT.findRows().at(-1));
    const start = sc.scrollTop;
    const busy = PT.ui.toast('Loading all chats…', { duration: 0, busy: true });
    let last = -1;
    let stable = 0;
    for (let i = 0; i < 300 && stable < 3; i++) {
      sc.scrollTop = sc.scrollHeight;
      await PT.sleep(700);
      const n = PT.findRows().length;
      stable = n === last ? stable + 1 : 0;
      last = n;
    }
    sc.scrollTop = start;
    busy.close();
    B.decorate(PT.findRows());
    PT.ui.toast(`Loaded ${plural(last, 'chat')}`, B.selecting ? {} : { action: { label: 'Select chats', fn: () => B.setMode(true) } });
  };

  // ---------- delete (optionally saving a copy first) ----------

  B.deleteSelected = async () => {
    const items = selectedItems();
    if (!items.length) return;
    const s = PT.data.settings;

    if (s.confirmDelete) {
      const ok = await PT.ui.confirm({
        title: `Delete ${plural(items.length, 'chat')}?`,
        message: s.saveBeforeDelete
          ? `A copy of each chat is kept in Saved chats first, then it's permanently removed from your ${PT.site.name} history.`
          : `These chats will be permanently removed from your ${PT.site.name} history. This can't be undone.`,
        items: items.map(([, t]) => t),
        confirmLabel: 'Delete',
        danger: true,
        glyph: 'delete',
      });
      if (!ok) return;
    }

    let toDelete = items;
    if (s.saveBeforeDelete) {
      const saved = await runBatch({
        verb: 'Saving a copy of',
        items,
        each: async (key, title) => PT.exporter.saveSnapshot(await captureChat(key, title), { quiet: true }),
      });
      if (B.cancel) return afterBatch([], [], 'Deleted', true);
      if (saved.failed.length) {
        const anyway = await PT.ui.confirm({
          title: `${plural(saved.failed.length, 'chat')} couldn't be saved`,
          message: 'Delete them anyway, without a saved copy? The others were saved and will be deleted.',
          items: saved.failed.map(([, t]) => t),
          confirmLabel: 'Delete anyway',
          danger: true,
          glyph: 'delete',
        });
        if (!anyway) toDelete = items.filter(([k]) => saved.done.includes(k));
      }
    }

    if (s.hideOverlays) document.documentElement.classList.add('pt-running');
    const { done, failed } = await runBatch({
      verb: 'Deleting',
      items: toDelete,
      each: deleteOne,
      delay: Number(s.deleteDelay) || 350,
      retry: async (key) => {
        if (!isGone(key)) await deleteOne(key);
      },
    });
    document.documentElement.classList.remove('pt-running');
    PT.folders.forget(done);
    PT.exporter.markDeleted(done);
    afterBatch(done, failed, 'Deleted', B.cancel);
  };

  // ---------- archive (ChatGPT) ----------

  B.archiveSelected = async () => {
    const items = selectedItems();
    if (!items.length) return;
    if (PT.data.settings.hideOverlays) document.documentElement.classList.add('pt-running');
    const { done, failed } = await runBatch({
      verb: 'Archiving',
      items,
      each: archiveOne,
      delay: Number(PT.data.settings.deleteDelay) || 350,
      retry: async (key) => {
        if (!isGone(key)) await archiveOne(key);
      },
    });
    document.documentElement.classList.remove('pt-running');
    afterBatch(done, failed, 'Archived', B.cancel);
  };

  // ---------- export / save ----------

  B.exportSelected = async (fmt) => {
    const items = selectedItems();
    if (!items.length) return;
    const startId = PT.currentChatId();
    const chats = [];
    const save = fmt === 'save';
    const { done, failed } = await runBatch({
      verb: save ? 'Saving' : 'Exporting',
      items,
      each: async (key, title) => {
        const c = await captureChat(key, title);
        if (save) await PT.exporter.saveSnapshot(c, { quiet: true });
        else chats.push(c);
      },
    });
    if (startId && PT.currentChatId() !== startId && PT.findRowByKey(startId)) PT.openChat(startId);
    if (!save && chats.length) PT.exporter.downloadMany(chats, fmt);
    if (failed.length) {
      PT.ui.toast(`${save ? 'Saved' : 'Exported'} ${plural(done.length, 'chat')}. ${failed.length} couldn't be read and ${failed.length === 1 ? 'is' : 'are'} still selected.`, { tone: 'error' });
      done.forEach((k) => B.selected.delete(k));
      B.decorate(PT.findRows());
      B.render();
    } else {
      PT.ui.toast(
        save ? `Saved ${plural(done.length, 'chat')} to your library` : `Exported ${plural(done.length, 'chat')} into one file`,
        save ? { action: { label: 'View', fn: () => PT.panel.open('saved') } } : {}
      );
      B.setMode(false);
    }
  };

  function exportMenu(anchor) {
    PT.ui.menu(anchor, [
      { label: 'Save copies to library', icon: 'bookmark', onClick: () => B.exportSelected('save') },
      '-',
      ...Object.entries(PT.exporter.FORMATS)
        .filter(([k]) => k !== 'txt')
        .map(([k, f]) => ({ label: `Download as ${f.label} (one file)`, icon: 'download', onClick: () => B.exportSelected(k) })),
    ]);
  }

  function moveSelected(anchor) {
    const items = selectedItems().map(([key, title]) => ({ key, title }));
    PT.folders.pickAndAdd(anchor, items, () => B.setMode(false));
  }

  // ---------- action bar ----------

  B.placeBar = () => {
    if (bar.hidden) return;
    const side = PT.findSidebar();
    const r = side?.getBoundingClientRect();
    if (r && r.width >= 240) {
      bar.style.left = `${r.left + 8}px`;
      bar.style.width = `${r.width - 16}px`;
    } else {
      bar.style.left = '16px';
      bar.style.width = 'min(380px, calc(100vw - 32px))';
    }
  };

  B.render = () => {
    bar.hidden = !B.selecting && !B.running;
    if (bar.hidden) return;
    B.placeBar();

    if (B.running) {
      const p = B.progress || { n: 0, total: B.selected.size, title: '' };
      PT.fill(bar,
        h(
          'div',
          { class: 'progress-text', role: 'status', 'aria-live': 'polite' },
          `${B.verb || 'Working on'} ${Math.min(p.n + 1, p.total)} of ${p.total}${p.retrying ? ' (retrying)' : ''}…`,
          h('span', { class: 'sub' }, B.cancel ? 'Stopping after this one' : p.title)
        ),
        h('button', { class: 'btn text', type: 'button', disabled: B.cancel, onclick: () => { B.cancel = true; B.render(); } }, 'Stop'),
        h('div', { class: 'track' }, h('div', { class: 'fill', style: `width:${(p.n / p.total) * 100}%` }))
      );
      return;
    }

    const n = B.selected.size;
    const all = allLoadedSelected();
    // Narrow sidebars get an icon-only Delete button so the count stays readable.
    const roomy = (parseFloat(bar.style.width) || 300) >= 320;
    const iconBtn = (name, label, onclick, disabled) =>
      h('button', { class: 'icon-btn', type: 'button', title: label, 'aria-label': label, disabled, onclick }, icon(name));
    PT.fill(bar,
      iconBtn('close', 'Cancel (Esc)', () => B.setMode(false)),
      h('span', { class: 'count', title: n ? `${n} selected` : null }, n ? `${n} selected` : 'Select chats'),
      iconBtn('doneAll', all ? 'Deselect all' : 'Select all loaded chats', toggleAll),
      PT.site.folders ? iconBtn('move', 'Move to folder', (e) => moveSelected(e.currentTarget), !n) : null,
      PT.data.settings.tags ? iconBtn('tag', 'Tag', async () => { if (await PT.tags.tagMany(selectedItems().map(([key, title]) => ({ key, title })))) B.setMode(false); }, !n) : null,
      iconBtn('download', 'Save or export', (e) => exportMenu(e.currentTarget), !n),
      PT.site.archive ? iconBtn('archive', 'Archive', B.archiveSelected, !n) : null,
      roomy
        ? h('button', { class: 'btn danger has-icon', type: 'button', disabled: !n, onclick: B.deleteSelected }, icon('delete', 18), 'Delete')
        : h('button', { class: 'icon-btn danger-round', type: 'button', title: 'Delete', 'aria-label': 'Delete', disabled: !n, onclick: B.deleteSelected }, icon('delete', 18))
    );
  };
})();
