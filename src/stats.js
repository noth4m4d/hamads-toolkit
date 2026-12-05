'use strict';
// Usage stats, counted on this computer only: how many prompts you send and how long they are,
// per day and per site. Shown in the panel's Stats tab. Never synced.
(() => {
  const { h, plural } = PT;
  const ST = (PT.stats = {});
  const KEY = 'stats'; // { [siteId]: { [YYYY-MM-DD]: { prompts, words } } }
  const KEEP_DAYS = 400;

  const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  ST.load = async () => (await chrome.storage.local.get(KEY))[KEY] || {};

  async function record(text) {
    if (!PT.data.settings.stats || !text || !PT.alive()) return;
    const all = await ST.load();
    const site = (all[PT.site.id] ||= {});
    const today = (site[day()] ||= { prompts: 0, words: 0 });
    today.prompts += 1;
    today.words += PT.layout.count(text).words;
    const cutoff = day(new Date(Date.now() - KEEP_DAYS * 86400000));
    for (const d of Object.keys(site)) if (d < cutoff) delete site[d];
    await chrome.storage.local.set({ [KEY]: all });
  }

  // Count a prompt when it's sent: Enter in the message box, or a click on Send. Read the text first,
  // because the site clears the box straight after.
  let lastSent = { text: '', at: 0 };
  const capture = () => {
    const text = PT.findEditor()?.innerText.trim();
    if (!text) return;
    // The same message can trigger both the key and the click; count it once.
    if (text === lastSent.text && Date.now() - lastSent.at < 3000) return;
    lastSent = { text, at: Date.now() };
    record(text);
  };
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing || !e.isTrusted) return;
      const ed = PT.findEditor();
      if (ed && ed.contains(e.target)) capture();
    },
    true
  );
  document.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest?.('button');
      if (b && b === PT.findSendButton()) capture();
    },
    true
  );
  // Queued and compared messages are pressed by Power Tools itself, so count them here too.
  ST.recordSent = capture;

  // ---------- panel tab ----------
  ST.tab = async (bodyEl) => {
    const all = await ST.load();
    const days = Array.from({ length: 14 }, (_, i) => day(new Date(Date.now() - (13 - i) * 86400000)));
    const sites = [['gemini', 'Gemini'], ['chatgpt', 'ChatGPT']];
    const per = (id, d) => all[id]?.[d] || { prompts: 0, words: 0 };
    const totals = (id, from) => Object.entries(all[id] || {}).filter(([d]) => d >= from).reduce((a, [, v]) => ({ prompts: a.prompts + v.prompts, words: a.words + v.words }), { prompts: 0, words: 0 });
    const weekAgo = day(new Date(Date.now() - 6 * 86400000));
    const monthAgo = day(new Date(Date.now() - 29 * 86400000));
    const max = Math.max(1, ...days.map((d) => sites.reduce((n, [id]) => n + per(id, d).prompts, 0)));

    const busiest = Object.entries(all).flatMap(([id, ds]) => Object.entries(ds).map(([d, v]) => [d, v.prompts])).reduce((acc, [d, n]) => ((acc[d] = (acc[d] || 0) + n), acc), {});
    const top = Object.entries(busiest).sort((a, b) => b[1] - a[1])[0];

    PT.fill(
      bodyEl,
      h('h2', null, 'Usage stats'),
      h('p', { class: 'lede' }, 'Counted on this computer only, from when you installed Power Tools. Never synced or sent anywhere.'),
      h(
        'div',
        { class: 'stat-cards' },
        sites.map(([id, name]) => {
          const w = totals(id, weekAgo);
          const m = totals(id, monthAgo);
          return h(
            'div',
            { class: 'card stat-card' },
            h('div', { class: 'stat-site' }, name),
            h('div', { class: 'stat-big' }, String(w.prompts)),
            h('div', { class: 's' }, `${plural(w.prompts, 'prompt')} this week`),
            h('div', { class: 's' }, `${m.prompts} in 30 days · ${m.prompts ? Math.round(m.words / m.prompts) : 0} words per prompt on average`)
          );
        })
      ),
      h('div', { class: 'section' }, h('h3', null, 'Last 14 days'),
        h(
          'div',
          { class: 'card chart', role: 'img', 'aria-label': 'Prompts per day for the last 14 days' },
          days.map((d) => {
            const g = per('gemini', d).prompts;
            const c = per('chatgpt', d).prompts;
            return h(
              'div',
              { class: 'bar-col', title: `${d}: Gemini ${g}, ChatGPT ${c}` },
              h('div', { class: 'bar-stack' },
                h('div', { class: 'bar g', style: `height:${(g / max) * 100}%` }),
                h('div', { class: 'bar c', style: `height:${(c / max) * 100}%` })
              ),
              h('div', { class: 'bar-label' }, d.slice(8))
            );
          })
        ),
        h('div', { class: 'legend' }, h('span', { class: 'key g' }), 'Gemini', h('span', { class: 'key c' }), 'ChatGPT')
      ),
      top ? h('p', { class: 'hint' }, `Busiest day so far: ${top[0]} with ${plural(top[1], 'prompt')}.`) : h('p', { class: 'hint' }, 'Send a few prompts and your stats will appear here.'),
      h('div', { class: 'row-actions' }, h('button', { class: 'btn text', type: 'button', onclick: async () => { await chrome.storage.local.remove(KEY); ST.tab(bodyEl); PT.ui.toast('Stats cleared'); } }, 'Clear stats'))
    );
  };

  PT.ui.addStyles(`
    .stat-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; margin-bottom: 24px; }
    .stat-site { font-size: 12px; font-weight: 500; color: var(--pt-muted); }
    .stat-big { font-size: 36px; line-height: 44px; font-weight: 500; font-variant-numeric: tabular-nums; }
    .chart { display: flex; align-items: flex-end; gap: 6px; height: 180px; padding-bottom: 8px; }
    .bar-col { flex: 1; height: 100%; display: flex; flex-direction: column; align-items: center; gap: 4px; }
    .bar-stack { flex: 1; width: 100%; display: flex; flex-direction: column-reverse; border-radius: 6px; overflow: hidden; }
    .bar { width: 100%; min-height: 0; }
    .bar.g, .key.g { background: #8ab4f8; }
    .bar.c, .key.c { background: #81c995; }
    .bar-label { font-size: 11px; color: var(--pt-subtle); font-variant-numeric: tabular-nums; }
    .legend { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--pt-muted); margin: 8px 4px 0; }
    .legend .key { width: 10px; height: 10px; border-radius: 3px; display: inline-block; margin-left: 8px; }
  `);
})();
