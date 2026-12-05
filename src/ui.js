'use strict';
// Shadow-DOM UI layer: dialogs, forms, menus, snackbars and the floating fallback button.
(() => {
  const { h, icon } = PT;

  // Shared by every shadow root we create. Colour tokens (--pt-*) come from content.css
  // on <html> and inherit through shadow boundaries.
  const baseCss = `
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    button {
      font: inherit; color: inherit; background: none; border: 0; margin: 0; cursor: pointer;
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      border-radius: 999px; white-space: nowrap;
      transition: background-color .15s, color .15s, opacity .15s;
    }
    button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible,
    [tabindex]:focus-visible { outline: 2px solid var(--pt-accent); outline-offset: 2px; }
    button:disabled { opacity: .38; cursor: default; }
    svg { fill: currentColor; flex: none; }
    .icon-btn { width: 36px; height: 36px; padding: 0; }
    .icon-btn.sm { width: 30px; height: 30px; }
    .icon-btn:hover:not(:disabled) { background: var(--pt-hover); }
    .btn { height: 36px; padding: 0 16px; font-weight: 500; font-size: 14px; }
    .btn.has-icon { padding-left: 12px; }
    .btn.text { color: var(--pt-accent); }
    .btn.text:hover:not(:disabled) { background: color-mix(in srgb, var(--pt-accent) 10%, transparent); }
    .btn.tonal { background: var(--pt-surface-3); color: var(--pt-text); }
    .btn.tonal:hover:not(:disabled) { background: var(--pt-surface-4); }
    .btn.filled { background: var(--pt-accent); color: var(--pt-on-accent); }
    .btn.filled:hover:not(:disabled) { background: color-mix(in srgb, var(--pt-accent) 88%, var(--pt-text)); }
    .btn.danger { background: var(--pt-danger); color: var(--pt-on-danger); }
    .btn.danger:hover:not(:disabled) { background: color-mix(in srgb, var(--pt-danger) 88%, var(--pt-text)); }
    .btn.outline { box-shadow: inset 0 0 0 1px var(--pt-outline); color: var(--pt-text); }
    .btn.outline:hover:not(:disabled) { background: var(--pt-hover); }
    .muted { color: var(--pt-muted); }
    .spacer { flex: 1; }
  `;

  const css = `
    :host { all: initial; }
    .ui { font-family: inherit; font-size: 14px; line-height: 20px; color: var(--pt-text); }
    input, textarea, select { font-family: inherit; }

    /* ---- modal ---- */
    .scrim {
      position: fixed; inset: 0; z-index: 2147483600; background: var(--pt-scrim);
      display: grid; place-items: center; padding: 24px; animation: fade .15s ease;
    }
    .dialog {
      width: min(440px, 100%); max-height: min(600px, 100%);
      display: flex; flex-direction: column;
      background: var(--pt-surface); border-radius: var(--pt-radius-lg, 28px); padding: 24px;
      box-shadow: var(--pt-shadow); animation: pop .2s cubic-bezier(.2,0,0,1);
    }
    .glyph { display: flex; justify-content: center; color: var(--pt-accent); margin-bottom: 16px; }
    .glyph.danger { color: var(--pt-danger); }
    .dialog h2 { margin: 0 0 12px; font-size: 24px; line-height: 32px; font-weight: 400; }
    .glyph + h2, .glyph ~ .desc { text-align: center; }
    .desc { margin: 0 0 16px; color: var(--pt-muted); }
    .items {
      margin: 0 0 20px; padding: 6px 0; list-style: none; overflow-y: auto; min-height: 0; flex: 1 1 auto;
      border-top: 1px solid var(--pt-outline); border-bottom: 1px solid var(--pt-outline);
    }
    .items li { padding: 6px 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .items li.more { color: var(--pt-muted); font-style: italic; }
    .actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }

    /* ---- forms ---- */
    .form { display: flex; flex-direction: column; gap: 16px; min-height: 0; }
    .field { display: flex; flex-direction: column; gap: 6px; }
    .field > span { font-size: 12px; font-weight: 500; color: var(--pt-muted); }
    .field small { color: var(--pt-subtle); font-size: 12px; line-height: 16px; }
    input[type="text"], input[type="search"], textarea, select {
      font: inherit; color: var(--pt-text); background: var(--pt-surface-2);
      border: 1px solid var(--pt-outline); border-radius: 12px; padding: 10px 14px; width: 100%;
    }
    textarea { resize: vertical; min-height: 120px; line-height: 20px; font-family: inherit; }
    input:focus, textarea:focus, select:focus { border-color: var(--pt-accent); outline: none; }
    select { appearance: auto; width: auto; padding: 8px 12px; }

    /* ---- menu ---- */
    .menu {
      position: fixed; z-index: 2147483700; min-width: 200px; max-width: 300px; max-height: 60vh; overflow-y: auto;
      padding: 8px 0; background: var(--pt-surface-2); border-radius: 12px; box-shadow: var(--pt-shadow);
      animation: fade .12s ease;
    }
    .menu-item {
      width: 100%; justify-content: flex-start; gap: 12px; height: 40px; padding: 0 16px; border-radius: 0;
    }
    .menu-item:hover, .menu-item:focus-visible { background: var(--pt-hover); outline: none; }
    .menu-item.danger { color: var(--pt-danger); }
    .menu-item span { overflow: hidden; text-overflow: ellipsis; }
    .menu .sep { height: 1px; margin: 8px 0; background: var(--pt-outline); }
    .swatch { width: 18px; height: 18px; border-radius: 50%; flex: none; box-shadow: inset 0 0 0 1px var(--pt-outline); }
    .icon-space { width: 18px; flex: none; }

    /* ---- snackbar ---- */
    .toast {
      position: fixed; left: 50%; bottom: 24px; z-index: 2147483650; transform: translateX(-50%);
      max-width: min(560px, calc(100vw - 32px)); min-height: 48px;
      padding: 6px 8px 6px 16px; border-radius: 8px;
      background: var(--pt-toast-bg); color: var(--pt-toast-text); box-shadow: var(--pt-shadow);
      display: flex; align-items: center; gap: 8px; animation: toastIn .2s cubic-bezier(.2,0,0,1);
    }
    .toast > span { padding: 8px 0; flex: 1; }
    .toast.error { box-shadow: inset 4px 0 0 #f28b82, var(--pt-shadow); }
    .toast .act { color: var(--pt-toast-accent); font-weight: 500; height: 36px; padding: 0 12px; }
    .toast .act:hover { background: rgba(127,127,127,.15); }
    .toast .icon-btn { opacity: .8; }
    .spinner {
      width: 18px; height: 18px; border-radius: 50%; flex: none;
      border: 2px solid currentColor; border-right-color: transparent; animation: spin .8s linear infinite;
    }

    /* ---- floating fallback button ---- */
    .fab {
      position: fixed; left: 16px; bottom: 16px; z-index: 2147483000;
      width: 44px; height: 44px; background: var(--pt-surface-2); box-shadow: var(--pt-shadow);
    }
    .fab:hover { background: var(--pt-surface-3); }
    .logo {
      display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 9px; color: #fff;
      background: linear-gradient(135deg, #4285f4, #9b72cb 55%, #d96570);
    }

    @keyframes fade { from { opacity: 0; } }
    @keyframes pop { from { opacity: 0; transform: scale(.95); } }
    @keyframes rise { from { opacity: 0; transform: translateY(8px); } }
    @keyframes toastIn { from { opacity: 0; transform: translate(-50%, 8px); } }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
  `;

  // Font family is set inline (Gemini's font + sans fallback) so it beats :host { all: initial }.
  const host = h('div', { id: 'pt-host', style: 'font-family: "Google Sans Text", "Google Sans", Roboto, Arial, sans-serif' });
  const shadow = host.attachShadow({ mode: 'open' });
  const root = h('div', { class: 'ui' });
  const styleEl = document.createElement('style');
  styleEl.textContent = baseCss + css;
  shadow.append(styleEl, root);

  // Keep Gemini's global keyboard shortcuts from firing while typing in our UI.
  ['keydown', 'keyup', 'keypress'].forEach((t) => root.addEventListener(t, (e) => e.stopPropagation()));

  const fab = h(
    'button',
    { class: 'fab', type: 'button', hidden: true, title: 'Power Tools (Alt+T)', 'aria-label': 'Open Power Tools', onclick: () => PT.panel.open() },
    h('span', { class: 'logo' }, icon('bolt', 18))
  );
  root.append(fab);

  const ui = (PT.ui = {
    baseCss,
    host,
    shadow,
    root,
    mount() {
      if (!host.isConnected) document.documentElement.append(host);
    },
    applyTheme() {
      const t = PT.detectTheme();
      if (document.documentElement.dataset.ptTheme !== t) document.documentElement.dataset.ptTheme = t;
    },
    setFab(show) {
      fab.hidden = !show;
    },
    addStyles(extra) {
      styleEl.textContent += extra;
    },
  });

  // ---------- modal stack ----------

  const stack = [];
  let openMenuEl = null;

  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape') return;
      if (openMenuEl) {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeMenu();
      } else if (stack.length) {
        e.preventDefault();
        e.stopImmediatePropagation();
        stack[stack.length - 1].dismiss();
      }
    },
    true
  );

  function trapTab(e, box) {
    const f = [...box.querySelectorAll('button, input, textarea, select, [tabindex]:not([tabindex="-1"])')].filter(
      (el) => !el.disabled && el.getClientRects().length
    );
    if (!f.length) return;
    const i = f.indexOf(shadow.activeElement);
    if (e.shiftKey && i <= 0) {
      e.preventDefault();
      f[f.length - 1].focus();
    } else if (!e.shiftKey && i === f.length - 1) {
      e.preventDefault();
      f[0].focus();
    }
  }

  ui.isModalOpen = () => stack.length > 0;

  ui.modal = (build, { cls = 'dialog', label, dismissValue = null } = {}) =>
    new Promise((resolve) => {
      const entry = {};
      let done = false;
      const box = h('div', { class: cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': label });
      const scrim = h('div', { class: 'scrim' }, box);
      const close = (v) => {
        if (done) return;
        done = true;
        stack.splice(stack.indexOf(entry), 1);
        scrim.remove();
        resolve(v);
      };
      entry.dismiss = () => close(dismissValue);
      box.append(...[build(close)].flat(Infinity).filter(Boolean));
      scrim.addEventListener('mousedown', (e) => e.target === scrim && entry.dismiss());
      box.addEventListener('keydown', (e) => e.key === 'Tab' && trapTab(e, box));
      stack.push(entry);
      root.append(scrim);
      (box.querySelector('[autofocus]') || box.querySelector('input, textarea, select, button'))?.focus();
    });

  ui.confirm = ({ title, message, items, confirmLabel = 'Confirm', danger = false, glyph }) =>
    ui.modal(
      (close) => {
        const MAX = 100;
        const list = items?.length
          ? h(
              'ul',
              { class: 'items' },
              items.slice(0, MAX).map((t) => h('li', { title: t }, t)),
              items.length > MAX ? h('li', { class: 'more' }, `and ${items.length - MAX} more`) : null
            )
          : null;
        return [
          glyph ? h('div', { class: `glyph${danger ? ' danger' : ''}` }, icon(glyph, 24)) : null,
          h('h2', null, title),
          message ? h('p', { class: 'desc' }, message) : null,
          list,
          h(
            'div',
            { class: 'actions' },
            // Cancel gets focus on destructive dialogs so Enter can't delete by accident.
            h('button', { class: 'btn text', type: 'button', autofocus: danger, onclick: () => close(false) }, 'Cancel'),
            h(
              'button',
              { class: `btn ${danger ? 'danger' : 'filled'}${glyph ? ' has-icon' : ''}`, type: 'button', autofocus: !danger, onclick: () => close(true) },
              glyph ? icon(glyph, 18) : null,
              confirmLabel
            )
          ),
        ];
      },
      { label: title, dismissValue: false }
    );

  ui.form = ({ title, desc, fields, submitLabel = 'Save' }) =>
    ui.modal(
      (close) => {
        const inputs = {};
        const form = h('form', {
          class: 'form',
          onsubmit: (e) => {
            e.preventDefault();
            const out = {};
            for (const [k, el] of Object.entries(inputs)) out[k] = el.value;
            const missing = fields.find((f) => f.required && !out[f.name].trim());
            if (missing) return inputs[missing.name].focus();
            close(out);
          },
        });
        fields.forEach((f, i) => {
          const el = f.multiline
            ? h('textarea', { rows: f.rows || 6, placeholder: f.placeholder, autofocus: i === 0 })
            : h('input', { type: 'text', placeholder: f.placeholder, autofocus: i === 0 });
          el.value = f.value || '';
          inputs[f.name] = el;
          form.append(h('label', { class: 'field' }, h('span', null, f.label), el, f.hint ? h('small', null, f.hint) : null));
        });
        form.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            form.requestSubmit();
          }
        });
        form.append(
          h(
            'div',
            { class: 'actions' },
            h('button', { class: 'btn text', type: 'button', onclick: () => close(null) }, 'Cancel'),
            h('button', { class: 'btn filled', type: 'submit' }, submitLabel)
          )
        );
        return [h('h2', null, title), desc ? h('p', { class: 'desc' }, desc) : null, form];
      },
      { label: title, dismissValue: null }
    );

  ui.ask = async ({ title, label, value, placeholder, submitLabel }) => {
    const r = await ui.form({ title, submitLabel, fields: [{ name: 'v', label, value, placeholder, required: true }] });
    return r ? r.v.trim() || null : null;
  };

  // ---------- menu ----------

  function closeMenu() {
    openMenuEl?.remove();
    openMenuEl = null;
    document.removeEventListener('mousedown', onOutside, true);
  }
  function onOutside(e) {
    if (openMenuEl && !e.composedPath().includes(openMenuEl)) closeMenu();
  }

  ui.closeMenu = closeMenu;

  ui.menu = (anchor, items) => {
    closeMenu();
    const r = anchor.getBoundingClientRect();
    const m = h(
      'div',
      { class: 'menu', role: 'menu' },
      items.filter(Boolean).map((it) =>
        it === '-'
          ? h('div', { class: 'sep', role: 'separator' })
          : h(
              'button',
              {
                class: `menu-item${it.danger ? ' danger' : ''}`,
                type: 'button',
                role: 'menuitem',
                onclick: () => {
                  closeMenu();
                  it.onClick();
                },
              },
              it.swatch !== undefined
                ? h('span', { class: 'swatch', style: `background:${it.swatch || 'transparent'}` })
                : it.icon
                  ? icon(it.icon, 18, it.color)
                  : h('span', { class: 'icon-space' }),
              h('span', null, it.label)
            )
      )
    );
    m.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const btns = [...m.querySelectorAll('button')];
      const i = btns.indexOf(shadow.activeElement);
      btns[(i + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length]?.focus();
    });
    root.append(m);
    const mr = m.getBoundingClientRect();
    let top = r.bottom + 4;
    if (top + mr.height > innerHeight - 8) top = Math.max(8, r.top - mr.height - 4);
    m.style.top = `${top}px`;
    m.style.left = `${Math.max(8, Math.min(r.left, innerWidth - mr.width - 8))}px`;
    openMenuEl = m;
    m.querySelector('button')?.focus();
    setTimeout(() => document.addEventListener('mousedown', onOutside, true));
  };

  // ---------- snackbar ----------

  let toastEl = null;
  let toastTimer = 0;

  // Returns a handle with close(). duration 0 = stays until closed (used for "working…" messages).
  ui.toast = (text, { tone, action, duration, busy } = {}) => {
    toastEl?.remove();
    clearTimeout(toastTimer);
    const el = h(
      'div',
      { class: `toast${tone === 'error' ? ' error' : ''}`, role: tone === 'error' ? 'alert' : 'status', 'aria-live': 'polite' },
      busy ? h('span', { class: 'spinner', style: 'flex:none;padding:0' }) : null,
      h('span', null, text),
      action
        ? h('button', { class: 'act', type: 'button', onclick: () => { el.remove(); action.fn(); } }, action.label)
        : null,
      busy ? null : h('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Dismiss', onclick: () => el.remove() }, icon('close', 18))
    );
    toastEl = el;
    root.append(el);
    const ms = duration ?? (tone === 'error' ? 9000 : 5000);
    if (ms) toastTimer = setTimeout(() => el.remove(), ms);
    return { close: () => el.remove() };
  };
})();
