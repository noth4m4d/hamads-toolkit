'use strict';
// Prompt library: saved prompts with {{placeholders}}, categories, chains (steps separated by a
// line containing only ---), import/export, a starter pack, a "Prompts" chip above the message box,
// and a quick picker (Alt+P or type // in an empty message box).
(() => {
  const { h, icon, plural } = PT;
  const P = (PT.prompts = {});
  const list = () => PT.data.prompts;
  const VAR_RE = /\{\{\s*([^{}]+?)\s*\}\}/g;
  const STEP_RE = /^\s*---\s*$/m;

  function save() {
    PT.persist('prompts');
    PT.emit('data');
  }

  PT.ui.addStyles(`
    .chip {
      position: fixed; z-index: 2147482000; height: 32px; padding: 0 14px 0 10px; gap: 6px;
      background: var(--pt-surface-2); color: var(--pt-muted); font-size: 13px; font-weight: 500;
      box-shadow: inset 0 0 0 1px var(--pt-outline);
    }
    .chip:hover, .chip[aria-expanded="true"] { background: var(--pt-surface-3); color: var(--pt-text); }
    .picker {
      position: fixed; z-index: 2147483100; width: min(540px, calc(100vw - 32px));
      max-height: min(460px, calc(100vh - 120px)); display: flex; flex-direction: column;
      background: var(--pt-surface); border-radius: 20px;
      box-shadow: var(--pt-shadow), inset 0 0 0 1px var(--pt-outline);
      overflow: hidden; animation: rise .16s cubic-bezier(.2,0,0,1);
    }
    .picker-head { display: flex; align-items: center; gap: 10px; padding: 12px 16px; color: var(--pt-muted); border-bottom: 1px solid var(--pt-outline); }
    .picker-head input { border: 0; background: none; padding: 4px 0; border-radius: 0; font-size: 15px; }
    .picker-head input:focus { outline: none; }
    .cats { display: flex; gap: 6px; padding: 8px 12px 0; overflow-x: auto; flex: none; scrollbar-width: none; }
    .cat {
      height: 28px; padding: 0 12px; font-size: 12px; font-weight: 500; flex: none;
      color: var(--pt-muted); box-shadow: inset 0 0 0 1px var(--pt-outline);
    }
    .cat:hover { background: var(--pt-hover); }
    .cat[aria-pressed="true"] { background: var(--pt-accent-bg); color: var(--pt-text); box-shadow: none; }
    .picker-list { overflow-y: auto; padding: 6px; flex: 1; min-height: 60px; }
    .picker-item { padding: 10px 12px; border-radius: 12px; cursor: pointer; }
    .picker-item.active { background: var(--pt-accent-bg); }
    .pi-title { display: flex; align-items: center; gap: 6px; font-weight: 500; }
    .pi-title svg { color: var(--pt-accent); }
    .pi-tag { font-size: 11px; font-weight: 500; color: var(--pt-subtle); margin-left: auto; white-space: nowrap; }
    .pi-text { color: var(--pt-muted); font-size: 13px; line-height: 18px; margin-top: 2px;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; white-space: pre-wrap; }
    .picker-empty { padding: 24px 12px; text-align: center; color: var(--pt-muted); }
    .picker-empty .btn { margin-top: 10px; }
    .picker-foot { display: flex; align-items: center; gap: 4px; padding: 8px; border-top: 1px solid var(--pt-outline); }
    .picker-foot .hint { font-size: 12px; color: var(--pt-subtle); padding-right: 8px; }
  `);

  // ---------- starter pack ----------

  const STARTERS = [
    ['Summarise', 'Summarise the following in 5 bullet points, then give a one-sentence takeaway:\n\n{{text}}', 'Writing'],
    ['Explain like I\'m 5', 'Explain {{topic}} as if I were five years old. Use a simple everyday analogy.', 'Learning'],
    ['Rewrite formally', 'Rewrite this so it sounds professional and polite, keeping the meaning:\n\n{{text}}', 'Writing'],
    ['Make it shorter', 'Cut this down to half the length without losing anything important:\n\n{{text}}', 'Writing'],
    ['Code review', 'Review this {{language}} code. List bugs first, then risky patterns, then small improvements. Show fixed code for each bug.\n\n{{code}}', 'Coding'],
    ['Explain this code', 'Explain what this code does, step by step, for someone new to {{language}}:\n\n{{code}}', 'Coding'],
    ['Translate', 'Translate the following into {{language}}. Keep the tone and formatting:\n\n{{text}}', 'Writing'],
    ['Pros and cons', 'Give me a balanced list of pros and cons for: {{decision}}. Finish with your recommendation and why.', 'Thinking'],
    ['Research brief (chain)', 'Give me a short overview of {{topic}}: what it is and why it matters.\n---\nNow list the 5 most important open questions or debates about it.\n---\nSummarise everything above as a one-page brief with headings.', 'Thinking'],
  ];

  P.addStarters = () => {
    const have = new Set(list().map((p) => p.id));
    const now = Date.now();
    let added = 0;
    STARTERS.forEach(([title, text, category], i) => {
      const id = `starter-${i}`;
      if (have.has(id)) return;
      list().push({ id, title, text, category, uses: 0, pinned: false, createdAt: now - i, updatedAt: now });
      added++;
    });
    save();
    PT.ui.toast(added ? `Added ${plural(added, 'starter prompt')}` : 'You already have all the starter prompts');
  };

  // ---------- data ----------

  P.vars = (text) => [...new Set([...text.matchAll(VAR_RE)].map((m) => m[1]))];
  P.steps = (text) => text.split(STEP_RE).map((s) => s.trim()).filter(Boolean);
  P.categories = () => [...new Set(list().map((p) => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));

  P.sorted = (q = '', category = '') => {
    q = q.toLowerCase().trim();
    return list()
      .filter((p) => !category || p.category === category)
      .filter((p) => !q || p.title.toLowerCase().includes(q) || p.text.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q))
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.lastUsed || 0) - (a.lastUsed || 0) || b.createdAt - a.createdAt);
  };

  P.edit = async (p, preset) => {
    const cats = P.categories();
    const r = await PT.ui.form({
      title: p ? 'Edit prompt' : 'New prompt',
      fields: [
        { name: 'title', label: 'Name', value: p?.title ?? preset?.title, placeholder: 'e.g. Summarise an article', required: true },
        {
          name: 'category',
          label: 'Category (optional)',
          value: p?.category ?? preset?.category,
          placeholder: cats.length ? `e.g. ${cats.slice(0, 3).join(', ')}` : 'e.g. Writing, Coding',
        },
        {
          name: 'text',
          label: 'Prompt',
          value: p?.text ?? preset?.text,
          multiline: true,
          rows: 8,
          required: true,
          hint: 'Use {{placeholders}} for parts that change. Put --- on its own line to split the prompt into steps that are sent one after another. Ctrl+Enter saves.',
        },
      ],
      submitLabel: p ? 'Save' : 'Add prompt',
    });
    if (!r) return null;
    const now = Date.now();
    const fields = { title: r.title.trim(), category: r.category.trim() || undefined, text: r.text, updatedAt: now };
    if (p) Object.assign(p, fields);
    else {
      p = { id: PT.uid(), uses: 0, pinned: false, createdAt: now, ...fields };
      list().unshift(p);
    }
    save();
    return p;
  };

  P.remove = (p) =>
    PT.withUndo('prompts', `Deleted prompt "${p.title}"`, () => {
      PT.data.prompts = list().filter((x) => x.id !== p.id);
    });

  P.togglePin = (p) => {
    p.pinned = !p.pinned;
    save();
  };

  // Ask for {{placeholder}} values (once, even if they appear in several steps).
  P.fill = async (p) => {
    const vars = P.vars(p.text);
    if (!vars.length) return p.text;
    const r = await PT.ui.form({
      title: p.title,
      desc: 'Fill in the blanks for this prompt.',
      fields: vars.map((v) => ({
        name: v,
        label: v,
        value: p.lastVars?.[v] || '',
        multiline: /text|content|article|code|notes|body/i.test(v),
        rows: 4,
      })),
      submitLabel: 'Continue',
    });
    if (!r) return null;
    // Remember short answers (a language, a topic) for next time; long pasted text is not kept.
    p.lastVars = Object.fromEntries(Object.entries(r).filter(([, val]) => val.length <= 80));
    return p.text.replace(VAR_RE, (_, name) => r[name] ?? '');
  };

  P.insert = async (p) => {
    const text = await P.fill(p);
    if (text == null) return;
    const steps = P.steps(text);
    p.uses = (p.uses || 0) + 1;
    p.lastUsed = Date.now();
    save();
    if (steps.length > 1 && PT.data.settings.queue && PT.queue) {
      const ok = await PT.ui.confirm({
        title: `Run "${p.title}" as a chain?`,
        message: `This prompt has ${steps.length} steps. Each step is sent after the previous answer finishes.`,
        items: steps.map((s, i) => `${i + 1}. ${s.split('\n')[0]}`),
        confirmLabel: 'Run chain',
        glyph: 'checklist',
      });
      if (ok) return PT.queue.add(steps, { start: true });
      return;
    }
    if (!PT.insertIntoEditor(text)) {
      await PT.copy(text);
      PT.ui.toast("Couldn't find the message box, so the prompt was copied to your clipboard.");
    }
  };

  P.saveText = async (text) => {
    if (!text?.trim()) return PT.ui.toast('There is no text to save.');
    const p = await P.edit(null, { title: text.trim().split('\n')[0].slice(0, 50), text: text.trim() });
    if (p) PT.ui.toast(`Saved prompt "${p.title}"`);
  };

  P.saveFromComposer = () => {
    const text = PT.findEditor()?.innerText.trim();
    if (!text) return PT.ui.toast('Type something in the message box first.');
    return P.saveText(text);
  };

  // ---------- import / export ----------

  P.exportAll = () => {
    if (!list().length) return PT.ui.toast('There are no prompts to export yet.');
    const prompts = list().map(({ id, title, text, category, pinned }) => ({ id, title, text, category, pinned }));
    PT.download(`power-tools-prompts-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'power-tools', kind: 'prompts', version: 1, prompts }, null, 2), 'application/json');
    PT.ui.toast(`Exported ${plural(prompts.length, 'prompt')}`);
  };

  P.importFile = () => {
    const input = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return;
      try {
        const json = JSON.parse(await file.text());
        const incoming = Array.isArray(json) ? json : json?.prompts;
        if (!Array.isArray(incoming)) throw new Error("That file doesn't contain any prompts.");
        const byId = new Set(list().map((p) => p.id));
        const byText = new Set(list().map((p) => `${p.title}\u0000${p.text}`));
        const now = Date.now();
        let added = 0;
        for (const x of incoming) {
          if (typeof x?.title !== 'string' || typeof x?.text !== 'string') continue;
          if ((x.id && byId.has(x.id)) || byText.has(`${x.title}\u0000${x.text}`)) continue;
          list().push({
            id: x.id && !byId.has(x.id) ? String(x.id) : PT.uid(),
            title: x.title.slice(0, 200),
            text: x.text,
            category: typeof x.category === 'string' ? x.category.slice(0, 60) : undefined,
            pinned: !!x.pinned,
            uses: 0,
            createdAt: now,
            updatedAt: now,
          });
          added++;
        }
        save();
        PT.ui.toast(added ? `Imported ${plural(added, 'prompt')}` : 'Nothing new to import. You already have these prompts.');
      } catch (err) {
        PT.ui.toast(err.message || 'Could not read that file.', { tone: 'error' });
      }
    });
    PT.ui.root.append(input);
    input.click();
  };

  // ---------- chip above the message box ----------

  const chip = h(
    'button',
    { class: 'chip', type: 'button', hidden: true, title: 'Prompt library (Alt+P)', 'aria-expanded': 'false', onclick: () => (picker ? closePicker() : P.openPicker()) },
    icon('prompt', 16),
    'Prompts'
  );
  PT.ui.root.append(chip);

  P.chipRect = () => (chip.hidden ? null : chip.getBoundingClientRect());

  P.placeChip = () => {
    const ed = PT.findEditor();
    if (!PT.data.settings.showPromptButton || !ed) {
      chip.hidden = true;
      return;
    }
    const box = PT.composerBox(ed);
    const r = box.getBoundingClientRect();
    if (r.width < 240 || r.top < 80) {
      chip.hidden = true;
      return;
    }
    chip.hidden = false;
    chip.style.left = `${Math.round(r.left + 12)}px`;
    chip.style.top = `${Math.round(r.top - 42)}px`;
  };

  // ---------- picker ----------

  let picker = null;
  let lastCategory = '';

  function closePicker() {
    picker?.remove();
    picker = null;
    chip.setAttribute('aria-expanded', 'false');
    document.removeEventListener('mousedown', onOutside, true);
  }
  function onOutside(e) {
    const path = e.composedPath();
    if (picker && !path.includes(picker) && !path.includes(chip)) closePicker();
  }

  P.openPicker = () => {
    if (picker) {
      picker.querySelector('input')?.focus();
      return;
    }
    if (!P.categories().includes(lastCategory)) lastCategory = '';
    const search = h('input', { type: 'search', placeholder: 'Search your prompts', 'aria-label': 'Search prompts' });
    const listEl = h('div', { class: 'picker-list', role: 'listbox', 'aria-label': 'Prompts' });
    const catsEl = h('div', { class: 'cats', role: 'toolbar', 'aria-label': 'Categories' });
    let items = [];
    let active = 0;

    const choose = (p) => {
      closePicker();
      P.insert(p);
    };
    const drawCats = () => {
      const cats = P.categories();
      catsEl.hidden = !cats.length;
      catsEl.replaceChildren(
        ...['', ...cats].map((c) =>
          h(
            'button',
            {
              class: 'cat',
              type: 'button',
              'aria-pressed': String(c === lastCategory),
              onclick: () => {
                lastCategory = c;
                active = 0;
                drawCats();
                draw();
                search.focus();
              },
            },
            c || 'All'
          )
        )
      );
    };
    const draw = () => {
      items = P.sorted(search.value, lastCategory);
      active = Math.min(active, Math.max(0, items.length - 1));
      listEl.replaceChildren(
        ...(items.length
          ? items.map((p, i) => {
              const steps = P.steps(p.text).length;
              return h(
                'div',
                {
                  class: `picker-item${i === active ? ' active' : ''}`,
                  role: 'option',
                  'aria-selected': String(i === active),
                  onmousemove: () => {
                    if (active !== i) {
                      active = i;
                      draw();
                    }
                  },
                  onclick: () => choose(p),
                },
                h(
                  'div',
                  { class: 'pi-title' },
                  p.pinned ? icon('pin', 14) : null,
                  p.title,
                  steps > 1 ? h('span', { class: 'pi-tag' }, `${steps} steps`) : p.category && !lastCategory ? h('span', { class: 'pi-tag' }, p.category) : null
                ),
                h('div', { class: 'pi-text' }, p.text)
              );
            })
          : [
              list().length
                ? h('div', { class: 'picker-empty' }, 'No prompts match your search.')
                : h(
                    'div',
                    { class: 'picker-empty' },
                    'Your prompt library is empty.',
                    h('br'),
                    h('button', { class: 'btn tonal', type: 'button', onclick: () => { P.addStarters(); setTimeout(() => { drawCats(); draw(); }, 50); } }, 'Add starter prompts')
                  ),
            ])
      );
      listEl.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
    };

    search.addEventListener('input', () => {
      active = 0;
      draw();
    });
    search.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        active = Math.min(active + 1, items.length - 1);
        draw();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        active = Math.max(active - 1, 0);
        draw();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (items[active]) choose(items[active]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closePicker();
        PT.findEditor()?.focus();
      }
    });

    picker = h(
      'div',
      { class: 'picker', role: 'dialog', 'aria-label': 'Prompt library' },
      h('div', { class: 'picker-head' }, icon('search', 18), search),
      catsEl,
      listEl,
      h(
        'div',
        { class: 'picker-foot' },
        h('button', { class: 'btn text has-icon', type: 'button', onclick: () => { closePicker(); P.edit().then((p) => p && P.insert(p)); } }, icon('add', 18), 'New'),
        h('button', { class: 'btn text has-icon', type: 'button', onclick: () => { closePicker(); P.saveFromComposer(); } }, icon('bookmark', 18), 'Save message box'),
        h('span', { class: 'spacer' }),
        h('span', { class: 'hint' }, '↑↓ Enter'),
        h('button', { class: 'btn text', type: 'button', onclick: () => { closePicker(); PT.panel.open('prompts'); } }, 'Manage')
      )
    );
    PT.ui.root.append(picker);

    // Open upwards from the chip / message box.
    const anchor = !chip.hidden ? chip : PT.findEditor();
    const r = anchor?.getBoundingClientRect();
    const w = picker.getBoundingClientRect().width;
    if (r) {
      picker.style.left = `${Math.max(16, Math.min(r.left, innerWidth - w - 16))}px`;
      picker.style.bottom = `${Math.max(16, innerHeight - r.top + 8)}px`;
    } else {
      picker.style.left = `${(innerWidth - w) / 2}px`;
      picker.style.bottom = '120px';
    }
    chip.setAttribute('aria-expanded', 'true');
    drawCats();
    draw();
    search.focus();
    setTimeout(() => document.addEventListener('mousedown', onOutside, true));
  };

  // Typing "//" into an empty message box opens the picker.
  document.addEventListener(
    'input',
    (e) => {
      if (!PT.data.settings.slashPrompts) return;
      const ed = PT.findEditor();
      if (!ed || !ed.contains(e.target)) return;
      if (ed.innerText.trim() !== '//') return;
      ed.focus();
      document.execCommand('selectAll');
      document.execCommand('delete');
      P.openPicker();
    },
    true
  );
})();
