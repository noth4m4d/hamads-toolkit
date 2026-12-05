'use strict';
// Message queue: line up several messages; each is sent once the previous answer has finished.
// Also runs prompt chains (prompts whose steps are separated by a line containing ---).
(() => {
  const { h, icon, plural } = PT;
  const Q = (PT.queue = { items: [], running: false, status: '' });

  PT.ui.addStyles(`
    .q-chip {
      position: fixed; z-index: 2147482000; height: 32px; padding: 0 14px 0 10px; gap: 6px;
      background: var(--pt-accent-bg); color: var(--pt-text); font-size: 13px; font-weight: 500;
      box-shadow: inset 0 0 0 1px var(--pt-outline);
    }
    .q-chip:hover { background: var(--pt-surface-3); }
    .q-chip .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--pt-accent); animation: pulse 1.4s ease-in-out infinite; }
    .q-chip.paused .dot { animation: none; background: var(--pt-subtle); }
    @keyframes pulse { 50% { opacity: .35; } }
    .q-pop {
      position: fixed; z-index: 2147483100; width: min(480px, calc(100vw - 32px)); max-height: min(520px, calc(100vh - 120px));
      display: flex; flex-direction: column; background: var(--pt-surface); border-radius: 20px;
      box-shadow: var(--pt-shadow), inset 0 0 0 1px var(--pt-outline); overflow: hidden; animation: rise .16s cubic-bezier(.2,0,0,1);
    }
    .q-head { display: flex; align-items: center; gap: 8px; padding: 14px 12px 10px 18px; }
    .q-head b { font-weight: 500; font-size: 15px; flex: 1; }
    .q-status { padding: 0 18px 8px; color: var(--pt-muted); font-size: 13px; }
    .q-list { list-style: none; margin: 0; padding: 0 8px; overflow-y: auto; flex: 1; min-height: 0; counter-reset: q; }
    .q-list li { display: flex; align-items: flex-start; gap: 10px; padding: 8px 4px 8px 10px; border-radius: 12px; counter-increment: q; }
    .q-list li::before { content: counter(q); flex: none; width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center;
      font-size: 11px; font-weight: 500; background: var(--pt-surface-3); color: var(--pt-muted); margin-top: 1px; }
    .q-list li.next::before { background: var(--pt-accent); color: var(--pt-on-accent); }
    .q-list li span { flex: 1; min-width: 0; white-space: pre-wrap; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; font-size: 13px; line-height: 18px; }
    .q-empty { padding: 12px 18px; color: var(--pt-subtle); font-size: 13px; }
    .q-add { padding: 8px 12px 0; }
    .q-add textarea { min-height: 72px; font-size: 13px; }
    .q-foot { display: flex; align-items: center; gap: 6px; padding: 10px 12px 12px; }
  `);

  const chip = h('button', { class: 'q-chip', type: 'button', hidden: true, title: 'Message queue (Alt+Q)', onclick: () => (pop ? closePop() : Q.open()) });
  PT.ui.root.append(chip);

  let pop = null;
  const setStatus = (s) => {
    Q.status = s;
    render();
  };

  // ---------- runner ----------

  Q.add = (texts, { start = false } = {}) => {
    const items = texts.map((t) => t.trim()).filter(Boolean);
    if (!items.length) return;
    Q.items.push(...items);
    PT.ui.toast(`Queued ${plural(items.length, 'message')}`);
    if (start) Q.start();
    else render();
  };

  Q.start = () => {
    if (Q.running || !Q.items.length) return render();
    if (!PT.findEditor()) return PT.ui.toast('Open a chat with a message box first.', { tone: 'error' });
    Q.running = true;
    run();
  };

  Q.pause = (why) => {
    Q.running = false;
    setStatus(why || 'Paused');
  };

  Q.clear = () => {
    Q.items = [];
    Q.running = false;
    setStatus('');
  };

  async function run() {
    while (Q.running && Q.items.length) {
      setStatus(PT.isGenerating() ? `Waiting for ${PT.site.name} to finish…` : 'Sending…');
      // Wait (up to 10 minutes) for the current answer to finish.
      const idle = await PT.waitFor(() => !PT.isGenerating() && PT.findEditor(), 600000, 400).then(() => true, () => false);
      if (!Q.running) return;
      if (!idle) return Q.pause('Paused: the answer took too long. Press Start to carry on.');
      await PT.sleep(600);
      const ed = PT.findEditor();
      if (ed.innerText.trim()) return Q.pause('Paused: the message box isn\'t empty. Clear it and press Start.');
      const text = Q.items[0];
      PT.insertIntoEditor(text);
      const send = await PT.waitFor(() => {
        const b = PT.findSendButton();
        return b && !b.disabled && b.getAttribute('aria-disabled') !== 'true' ? b : null;
      }, 5000).catch(() => null);
      if (!send) return Q.pause('Paused: couldn\'t find the Send button.');
      send.click();
      Q.items.shift();
      setStatus(`Sent. ${Q.items.length ? `${plural(Q.items.length, 'message')} left.` : 'That was the last one.'}`);
      // Give the site a moment to start answering, then loop round and wait for it to finish.
      await PT.waitFor(PT.isGenerating, 8000).catch(() => {});
    }
    if (Q.running) {
      Q.running = false;
      setStatus('');
      PT.ui.toast('Queue finished');
    }
  }

  // ---------- UI ----------

  function closePop() {
    pop?.remove();
    pop = null;
    document.removeEventListener('mousedown', onOutside, true);
  }
  function onOutside(e) {
    const path = e.composedPath();
    if (pop && !path.includes(pop) && !path.includes(chip)) closePop();
  }

  function render() {
    // Chip shows while something is queued.
    const n = Q.items.length;
    chip.hidden = !PT.data.settings.queue || (!n && !Q.running);
    chip.classList.toggle('paused', !Q.running);
    chip.replaceChildren(h('span', { class: 'dot' }), Q.running ? `Queue · ${n} left` : `Queue paused · ${n}`);
    placeChip();
    if (pop) fillPop();
  }

  function placeChip() {
    if (chip.hidden) return;
    const ed = PT.findEditor();
    const box = ed && PT.composerBox(ed).getBoundingClientRect();
    if (!box || box.width < 240) return (chip.hidden = true);
    chip.style.top = `${Math.round(box.top - 42)}px`;
    chip.style.left = `${Math.round(box.right - chip.getBoundingClientRect().width - 12)}px`;
  }
  Q.place = placeChip;

  let draft = '';
  function fillPop() {
    const ta = h('textarea', { placeholder: 'Type a message to queue. Put --- on its own line to add several at once.', 'aria-label': 'Message to queue' });
    ta.value = draft;
    ta.addEventListener('input', () => (draft = ta.value));
    const addDraft = () => {
      const parts = PT.prompts.steps(ta.value);
      if (!parts.length) return ta.focus();
      draft = '';
      Q.add(parts);
    };
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        addDraft();
      }
    });
    PT.fill(pop,
      h(
        'div',
        { class: 'q-head' },
        h('b', null, 'Message queue'),
        h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Close', onclick: closePop }, icon('close', 18))
      ),
      h('div', { class: 'q-status' }, Q.status || `Messages are sent one at a time, each after ${PT.site.name} finishes answering.`),
      Q.items.length
        ? h(
            'ol',
            { class: 'q-list' },
            Q.items.map((t, i) =>
              h(
                'li',
                { class: i === 0 ? 'next' : '' },
                h('span', null, t),
                h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Remove from queue', onclick: () => { Q.items.splice(i, 1); render(); } }, icon('close', 16))
              )
            )
          )
        : h('div', { class: 'q-empty' }, 'Nothing queued yet.'),
      h('div', { class: 'q-add' }, ta),
      h(
        'div',
        { class: 'q-foot' },
        h('button', { class: 'btn text has-icon', type: 'button', onclick: addDraft }, icon('add', 18), 'Add'),
        h(
          'button',
          {
            class: 'btn text has-icon',
            type: 'button',
            onclick: (e) =>
              PT.ui.menu(
                e.currentTarget,
                PT.prompts.sorted().slice(0, 30).map((p) => ({ label: p.title, icon: 'prompt', onClick: async () => { const t = await PT.prompts.fill(p); if (t != null) Q.add(PT.prompts.steps(t)); } }))
                  .concat(PT.data.prompts.length ? [] : [{ label: 'No saved prompts yet', onClick: () => {} }])
              ),
          },
          icon('prompt', 18),
          'From library'
        ),
        h('span', { class: 'spacer' }),
        Q.items.length ? h('button', { class: 'btn text', type: 'button', onclick: Q.clear }, 'Clear') : null,
        Q.running
          ? h('button', { class: 'btn tonal', type: 'button', onclick: () => Q.pause() }, 'Pause')
          : h('button', { class: 'btn filled', type: 'button', disabled: !Q.items.length, onclick: Q.start }, 'Start')
      )
    );
  }

  Q.open = () => {
    if (!PT.data.settings.queue) return;
    if (pop) return pop.querySelector('textarea')?.focus();
    pop = h('div', { class: 'q-pop', role: 'dialog', 'aria-label': 'Message queue' });
    PT.ui.root.append(pop);
    fillPop();
    const ed = PT.findEditor();
    const r = ed ? PT.composerBox(ed).getBoundingClientRect() : null;
    const w = pop.getBoundingClientRect().width;
    if (r) {
      pop.style.left = `${Math.max(16, Math.min(r.right - w, innerWidth - w - 16))}px`;
      pop.style.bottom = `${Math.max(16, innerHeight - r.top + 8)}px`;
    } else {
      pop.style.left = `${(innerWidth - w) / 2}px`;
      pop.style.bottom = '120px';
    }
    pop.querySelector('textarea')?.focus();
    setTimeout(() => document.addEventListener('mousedown', onOutside, true));
  };

  // A new chat or page change stops the queue rather than posting into the wrong conversation.
  let path = location.pathname;
  // Remember when the user clicks a chat link themselves.
  let userNavAt = 0;
  document.addEventListener(
    'click',
    (e) => {
      if (!e.isTrusted) return;
      const a = e.target.closest?.('a[href]');
      if (a && /\/(app|c)\//.test(a.getAttribute('href') || '')) userNavAt = Date.now();
    },
    true
  );

  Q.onNavigate = () => {
    if (location.pathname === path) return;
    const was = path;
    path = location.pathname;
    // Sending the first message of a new chat changes the URL from "new chat" to the chat's id: that's
    // fine. Moving from one existing chat to another is not.
    const chatIn = (p) => p.match(/\/(?:app|c)\/([\w-]{6,})/)?.[1] || null;
    if (Q.running && chatIn(was) && chatIn(path) !== chatIn(was) && Date.now() - userNavAt < 5000) Q.pause('Paused because you switched chats.');
  };
})();
