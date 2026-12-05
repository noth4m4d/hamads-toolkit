'use strict';
// First-run welcome: a one-time card per site pointing out what Power Tools adds.
(() => {
  const { h, icon } = PT;

  PT.ui.addStyles(`
    .welcome {
      position: fixed; z-index: 2147483200; width: 340px; padding: 20px 20px 14px;
      background: var(--pt-surface); border-radius: var(--pt-radius-lg, 24px);
      box-shadow: var(--pt-shadow), inset 0 0 0 1px var(--pt-outline); animation: rise .25s cubic-bezier(.2,0,0,1);
    }
    .welcome h2 { margin: 0 0 4px; font-size: 18px; line-height: 24px; font-weight: 500; display: flex; align-items: center; gap: 10px; }
    .welcome p { margin: 0 0 12px; color: var(--pt-muted); font-size: 13px; line-height: 18px; }
    .welcome ul { list-style: none; margin: 0 0 12px; padding: 0; display: grid; gap: 10px; }
    .welcome li { display: flex; gap: 10px; font-size: 13px; line-height: 18px; }
    .welcome li svg { color: var(--pt-accent); margin-top: 1px; }
    .welcome li b { font-weight: 500; }
    .welcome .actions { margin-top: 4px; }
  `);

  PT.welcome = () => {
    const seen = PT.data.settings.welcomed || {};
    if (seen[PT.site.id] || document.querySelector('#pt-host')?.shadowRoot?.querySelector('.welcome')) return;
    const anchor = document.getElementById('pt-sidebar');
    if (!anchor || !PT.visible(anchor)) return;

    const dismiss = () => {
      card.remove();
      PT.setSetting('welcomed', { ...(PT.data.settings.welcomed || {}), [PT.site.id]: true });
    };
    const feature = (name, title, text) => h('li', null, icon(name, 18), h('span', null, h('b', null, title), ' ', text));
    const card = h(
      'div',
      { class: 'welcome', role: 'dialog', 'aria-label': 'Welcome to Power Tools' },
      h('h2', null, h('span', { class: 'logo' }, icon('bolt', 16)), 'Welcome to Power Tools'),
      h('p', null, `A few extras for ${PT.site.name}. Everything stays in your browser.`),
      h(
        'ul',
        null,
        feature('checklist', 'Select chats', 'in the sidebar to delete, export or save many at once.'),
        PT.site.folders ? feature('folder', 'Folders', 'to keep chats organised. Drag chats onto them.') : null,
        feature('prompt', 'Prompts', 'above the message box, or press Alt+P or type //.'),
        feature('star', 'Outline and bookmarks', 'to jump around long chats and star answers.'),
        feature('keyboard', 'Alt+K', 'searches every action, prompt and saved chat.'),
        feature('settings', 'Settings', 'with the gear icon, or press Alt+T.')
      ),
      h(
        'div',
        { class: 'actions' },
        h('button', { class: 'btn text', type: 'button', onclick: () => { dismiss(); PT.panel.open('settings'); } }, 'Settings'),
        h('button', { class: 'btn filled', type: 'button', onclick: dismiss }, 'Got it')
      )
    );
    PT.ui.root.append(card);
    const r = anchor.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    card.style.left = `${Math.round(Math.min(r.right + 12, innerWidth - c.width - 16))}px`;
    card.style.top = `${Math.round(Math.max(16, Math.min(r.top - 8, innerHeight - c.height - 16)))}px`;
  };
})();
