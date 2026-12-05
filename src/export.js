'use strict';
// Save chats: read the open conversation, export to Markdown / HTML / JSON / text / PDF,
// and keep snapshots in a local "Saved chats" library.
(() => {
  const E = (PT.exporter = {});

  // ---------- reading the conversation ----------

  const STRIP = [
    'script', 'style', 'noscript', 'iframe', 'button', 'mat-icon', 'svg',
    '.code-block-decoration', '[class*="visually-hidden"]', '.screen-reader-only', '.sr-only',
    '[data-markdown-copy="exclude"]',
  ].join(',');
  const KEEP_ATTRS = new Set(['href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'data-lang', 'start']);

  function clean(src) {
    const c = src.cloneNode(true);
    c.querySelectorAll('code-block, .code-block').forEach((cb) => {
      const deco = cb.querySelector('.code-block-decoration')?.cloneNode(true);
      deco?.querySelectorAll('mat-icon, button').forEach((n) => n.remove());
      const label = deco?.textContent.trim();
      const pre = cb.querySelector('pre');
      if (pre && label) pre.setAttribute('data-lang', label.split(/\s+/)[0].toLowerCase());
    });
    // ChatGPT-style code blocks: language lives in the <code> class.
    c.querySelectorAll('pre').forEach((pre) => {
      const m = pre.querySelector('code')?.className.match(/language-([\w+#-]+)/);
      if (m && !pre.hasAttribute('data-lang')) pre.setAttribute('data-lang', m[1].toLowerCase());
    });
    c.querySelectorAll(STRIP).forEach((n) => n.remove());
    for (const el of [c, ...c.querySelectorAll('*')]) {
      for (const a of [...el.attributes]) {
        const bad = (a.name === 'href' || a.name === 'src') && /^\s*javascript:/i.test(a.value);
        if (!KEEP_ATTRS.has(a.name) || bad) el.removeAttribute(a.name);
      }
    }
    return c;
  }

  function userText(el) {
    const c = el.cloneNode(true);
    c.querySelectorAll('[class*="visually-hidden"], .screen-reader-only, .sr-only, button, mat-icon').forEach((n) => n.remove());
    const q = c.querySelector('.query-text') || c;
    const lines = q.querySelectorAll('.query-text-line, p');
    return (lines.length ? [...lines].map((l) => l.textContent).join('\n') : q.textContent).trim();
  }

  // Turn a message node from the site adapter into { role, md, html }.
  function convert({ role, el }) {
    if (role === 'user') {
      const t = userText(el);
      return t ? { role, md: t, html: PT.escapeHtml(t).replace(/\n/g, '<br>') } : null;
    }
    const c = clean(el);
    const md = toMd(c);
    // Image-only answers have no text; keep the images.
    if (!md && !c.querySelector('img')) return null;
    return { role: 'model', md: md || [...c.querySelectorAll('img')].map((i) => `![](${i.getAttribute('src')})`).join('\n'), html: c.innerHTML };
  }

  E.hasChat = () => !!(PT.currentChatId() || PT.turnNodes().length);

  const fallbackTitle = () => `${PT.site.name} chat`;

  E.title = () => {
    const id = PT.currentChatId();
    const row = id && PT.findRowByKey(id);
    if (row) return PT.rowTitle(row);
    const name = PT.site.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const t = document.title.replace(new RegExp(`\\s*[-|–]\\s*(Google\\s+)?${name}.*$`, 'i'), '').trim();
    return t && !new RegExp(`^(google\\s+)?${name}$`, 'i').test(t) ? t : fallbackTitle();
  };

  E.capture = async () => {
    if (!E.hasChat()) throw new Error('Open a chat first.');
    const turns = await PT.collectTurns(convert, { full: PT.data.settings.loadFullChat });
    if (!turns.length) throw new Error("Couldn't find any messages in this chat.");
    let title = E.title();
    if (title === fallbackTitle()) title = turns[0].md.split('\n')[0].slice(0, 60);
    return {
      title,
      site: PT.site.id,
      assistant: PT.site.name,
      chatId: PT.currentChatId(),
      url: location.href.split(/[?#]/)[0],
      capturedAt: Date.now(),
      turns,
    };
  };

  // ---------- HTML → Markdown ----------

  function toMd(node) {
    return conv(node, 0).replace(/\n{3,}/g, '\n\n').trim();
  }

  function kids(node, depth) {
    let out = '';
    for (const n of node.childNodes) out += convNode(n, depth);
    return out;
  }
  const conv = kids;

  function convNode(n, depth) {
    if (n.nodeType === 3) return n.textContent.replace(/\s+/g, ' ');
    if (n.nodeType !== 1) return '';
    const tag = n.tagName.toLowerCase();
    const inner = () => kids(n, depth);
    switch (tag) {
      case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6':
        return `\n\n${'#'.repeat(+tag[1])} ${inner().trim()}\n\n`;
      case 'p': return `\n\n${inner().trim()}\n\n`;
      case 'br': return '  \n';
      case 'hr': return '\n\n---\n\n';
      case 'strong': case 'b': { const t = inner(); return t.trim() ? `**${t.trim()}**` : t; }
      case 'em': case 'i': { const t = inner(); return t.trim() ? `*${t.trim()}*` : t; }
      case 'del': case 's': return `~~${inner()}~~`;
      case 'code': return n.closest('pre') ? n.textContent : `\`${n.textContent}\``;
      case 'pre': {
        const lang = n.getAttribute('data-lang') || '';
        // Use only the <code> text so code-block headers ("python", "Copy code") don't leak in.
        const code = (n.querySelector('code') || n).textContent;
        return `\n\n\`\`\`${lang}\n${code.replace(/\n$/, '')}\n\`\`\`\n\n`;
      }
      case 'a': {
        const href = n.getAttribute('href');
        const t = inner().trim();
        return href ? `[${t || href}](${href})` : t;
      }
      case 'img': return `![${n.getAttribute('alt') || ''}](${n.getAttribute('src') || ''})`;
      case 'blockquote':
        return `\n\n${inner().trim().split('\n').map((l) => `> ${l}`).join('\n')}\n\n`;
      case 'ul': case 'ol': {
        const start = +(n.getAttribute('start') || 1);
        const items = [...n.children].filter((c) => c.tagName === 'LI');
        const lines = items.map((li, i) => {
          const marker = tag === 'ol' ? `${start + i}. ` : '- ';
          const body = kids(li, depth + 1).replace(/\n{3,}/g, '\n\n').trim();
          return marker + body.split('\n').join('\n' + ' '.repeat(marker.length));
        });
        return `\n\n${lines.join('\n')}\n\n`;
      }
      case 'table': {
        const rows = [...n.querySelectorAll('tr')].map((tr) =>
          [...tr.children].map((td) => kids(td, depth).trim().replace(/\|/g, '\\|').replace(/\n+/g, ' '))
        );
        if (!rows.length) return '';
        const cols = Math.max(...rows.map((r) => r.length));
        const line = (r) => `| ${Array.from({ length: cols }, (_, i) => r[i] || '').join(' | ')} |`;
        return `\n\n${[line(rows[0]), `| ${Array(cols).fill('---').join(' | ')} |`, ...rows.slice(1).map(line)].join('\n')}\n\n`;
      }
      default: return inner();
    }
  }

  // ---------- formats ----------

  const assistantOf = (c) => c.assistant || 'Gemini'; // snapshots saved before multi-site support were all Gemini
  const roleName = (r, c) => (r === 'user' ? 'You' : assistantOf(c));

  E.toMarkdown = (c) =>
    [
      `# ${c.title}`,
      '',
      `*${assistantOf(c)} chat · ${PT.fmtDate(c.capturedAt)}*${c.url ? ` · [Open in ${assistantOf(c)}](${c.url})` : ''}`,
      '',
      ...c.turns.flatMap((t) => ['---', '', `### ${roleName(t.role, c)}`, '', t.md, '']),
    ].join('\n');

  E.toText = (c) =>
    [`${c.title}`, `${assistantOf(c)} chat · ${PT.fmtDate(c.capturedAt)}`, '', ...c.turns.flatMap((t) => [`${roleName(t.role, c)}:`, t.md, ''])].join('\n');

  E.toJSON = (c) =>
    JSON.stringify(
      {
        title: c.title,
        url: c.url,
        chatId: c.chatId,
        exportedAt: new Date(c.capturedAt).toISOString(),
        messages: c.turns.map((t) => ({ role: t.role, content: t.md })),
      },
      null,
      2
    );

  E.toHTML = (c) => {
    const esc = PT.escapeHtml;
    const turns = c.turns
      .map((t) => `<section class="turn ${t.role}"><div class="role">${roleName(t.role, c)}</div><div class="bubble">${t.html}</div></section>`)
      .join('\n');
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(c.title)}</title>
<style>
:root{color-scheme:light dark;--bg:#fff;--fg:#1f1f1f;--muted:#5f6368;--user:#f0f4f9;--line:#e0e3e7;--code:#f6f8fa;--accent:#0b57d0}
@media (prefers-color-scheme:dark){:root{--bg:#131314;--fg:#e3e3e3;--muted:#9aa0a6;--user:#282a2c;--line:#3c4043;--code:#1e1f20;--accent:#a8c7fa}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.65 "Google Sans Text","Google Sans",Roboto,system-ui,sans-serif}
main{max-width:780px;margin:0 auto;padding:56px 20px 96px}
h1.title{font-size:30px;line-height:1.25;font-weight:500;margin:0 0 8px}
.meta{color:var(--muted);font-size:14px;margin-bottom:40px}
.meta a{color:var(--accent)}
.turn{margin:28px 0}
.role{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin-bottom:6px}
.user{display:flex;flex-direction:column;align-items:flex-end}
.user .bubble{background:var(--user);padding:12px 18px;border-radius:22px 6px 22px 22px;max-width:85%}
.bubble>:first-child{margin-top:0}.bubble>:last-child{margin-bottom:0}
pre{background:var(--code);padding:14px 16px;border-radius:12px;overflow-x:auto;font-size:14px;line-height:1.5}
code{font-family:"Google Sans Mono","Roboto Mono",ui-monospace,Consolas,monospace;font-size:.92em}
:not(pre)>code{background:var(--code);padding:2px 6px;border-radius:6px}
table{border-collapse:collapse;width:100%;margin:16px 0;font-size:14px;display:block;overflow-x:auto}
th,td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}
img{max-width:100%;border-radius:12px}
blockquote{margin:0;padding-left:16px;border-left:3px solid var(--line);color:var(--muted)}
a{color:var(--accent)}
hr{border:0;border-top:1px solid var(--line)}
@media print{:root{--bg:#fff;--fg:#000;--user:#f1f3f4;--code:#f6f8fa}main{padding:0}pre{white-space:pre-wrap}.turn{break-inside:avoid-page}}
</style></head>
<body><main>
<h1 class="title">${esc(c.title)}</h1>
<div class="meta">${esc(assistantOf(c))} chat · ${esc(PT.fmtDate(c.capturedAt))}${c.url ? ` · <a href="${esc(c.url)}">Open in ${esc(assistantOf(c))}</a>` : ''}</div>
${turns}
</main></body></html>`;
  };

  const FORMATS = {
    md: { ext: 'md', mime: 'text/markdown', fn: E.toMarkdown, label: 'Markdown' },
    html: { ext: 'html', mime: 'text/html', fn: E.toHTML, label: 'HTML' },
    json: { ext: 'json', mime: 'application/json', fn: E.toJSON, label: 'JSON' },
    txt: { ext: 'txt', mime: 'text/plain', fn: E.toText, label: 'Plain text' },
    docx: { ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', fn: (c) => PT.docx(c), label: 'Word' },
  };
  E.FORMATS = FORMATS;

  E.download = (c, fmt = 'md') => {
    const f = FORMATS[fmt];
    PT.download(`${PT.safeName(c.title)}.${f.ext}`, f.fn(c), f.mime);
  };

  // Several chats in one file (bulk export).
  E.downloadMany = (chats, fmt = 'md') => {
    const stamp = new Date().toISOString().slice(0, 10);
    const name = `${PT.site.name} chats ${stamp}`;
    if (fmt === 'docx') return PT.download(`${PT.safeName(name)}.docx`, PT.docx(chats));
    if (fmt === 'json') {
      const all = chats.map((c) => JSON.parse(E.toJSON(c)));
      return PT.download(`${PT.safeName(name)}.json`, JSON.stringify(all, null, 2), 'application/json');
    }
    if (fmt === 'html') {
      // Reuse the single-chat page: keep its <head>, then stack each chat's <main> with a contents list.
      const pages = chats.map((c) => E.toHTML(c));
      const head = pages[0].slice(0, pages[0].indexOf('<body>'));
      const mains = pages.map((p, i) => p.slice(p.indexOf('<main>') + 6, p.indexOf('</main>')).replace('<h1 class="title">', `<h1 class="title" id="chat-${i + 1}">`));
      const toc = chats.map((c, i) => `<li><a href="#chat-${i + 1}">${PT.escapeHtml(c.title)}</a></li>`).join('');
      const html = `${head.replace(/<title>.*?<\/title>/,`<title>${PT.escapeHtml(name)}</title>`)}<body><main><h1 class="title">${PT.escapeHtml(name)}</h1><ol class="meta">${toc}</ol>${mains.join('<hr style="margin:64px 0">')}</main></body></html>`;
      return PT.download(`${PT.safeName(name)}.html`, html, 'text/html');
    }
    const md = [`# ${name}`, '', ...chats.map((c, i) => `${i + 1}. ${c.title}`), '', ...chats.map((c) => E.toMarkdown(c).replace(/^# /, '## ').replace(/^### /gm, '#### '))].join('\n\n');
    PT.download(`${PT.safeName(name)}.md`, md, 'text/markdown');
  };

  // The window must be opened synchronously (inside the click) or pop-up blockers stop it.
  E.openWindow = () => window.open('about:blank', '_blank');

  E.showInWindow = (w, c, print) => {
    if (!w) {
      PT.ui.toast(`Your browser blocked the new tab. Allow pop-ups for ${location.hostname} and try again.`, { tone: 'error' });
      return;
    }
    const url = URL.createObjectURL(new Blob([E.toHTML(c)], { type: 'text/html' }));
    w.location.href = url;
    if (print) {
      const t0 = Date.now();
      const iv = setInterval(() => {
        try {
          if (w.closed || Date.now() - t0 > 15000) return clearInterval(iv);
          if (w.location.href === url && w.document.readyState === 'complete') {
            clearInterval(iv);
            setTimeout(() => w.print(), 250);
          }
        } catch {}
      }, 150);
    }
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  };

  // One entry point for every action on the open chat, with progress + error handling.
  E.run = async (what, fmt) => {
    if (!PT.alive()) return PT.staleNotice();
    const win = what === 'print' || what === 'open' ? E.openWindow() : null;
    const busy = PT.ui.toast(PT.data.settings.loadFullChat ? 'Loading the whole conversation…' : 'Reading the chat…', { duration: 0, busy: true });
    try {
      const c = await E.capture();
      busy.close();
      if (what === 'download') {
        E.download(c, fmt);
        PT.ui.toast(`Downloaded "${c.title}" as ${FORMATS[fmt].label}`);
      } else if (what === 'copy') {
        await PT.copy(E.toMarkdown(c));
        PT.ui.toast('Copied the chat as Markdown');
      } else if (what === 'print' || what === 'open') {
        E.showInWindow(win, c, what === 'print');
      } else if (what === 'save') {
        await E.saveSnapshot(c);
      }
    } catch (err) {
      busy.close();
      win?.close();
      PT.ui.toast(err.message, { tone: 'error' });
    }
  };

  // ---------- saved chats library ----------

  const snapKey = (id) => `saved:${id}`;

  E.saveSnapshot = async (c, { quiet = false } = {}) => {
    const existing = c.chatId && PT.data.saved.find((s) => s.chatId === c.chatId);
    const id = existing?.id || PT.uid();
    const words = c.turns.reduce((n, t) => n + t.md.split(/\s+/).filter(Boolean).length, 0);
    const meta = { id, chatId: c.chatId, title: c.title, url: c.url, savedAt: Date.now(), messages: c.turns.length, words, site: PT.site.id };
    await chrome.storage.local.set({ [snapKey(id)]: c });
    searchCache.delete(id);
    PT.data.saved = [meta, ...PT.data.saved.filter((s) => s.id !== id)];
    PT.persist('saved');
    PT.emit('data');
    if (quiet) return;
    PT.ui.toast(existing ? `Updated your saved copy of "${c.title}"` : `Saved "${c.title}"`, {
      action: { label: 'View', fn: () => PT.panel.open('saved') },
    });
  };

  // Flag saved copies whose chat was then deleted from the site (shown as "Deleted" in the library).
  E.markDeleted = (chatIds) => {
    const set = new Set(chatIds);
    let changed = false;
    for (const m of PT.data.saved) if (m.chatId && set.has(m.chatId) && !m.deleted) { m.deleted = Date.now(); changed = true; }
    if (changed) {
      PT.persist('saved');
      PT.emit('data');
    }
  };

  E.loadSnapshot = async (id) => (await chrome.storage.local.get(snapKey(id)))[snapKey(id)];

  E.openSaved = async (meta, print) => {
    const w = E.openWindow();
    const c = await E.loadSnapshot(meta.id);
    if (!c) {
      w?.close();
      return PT.ui.toast('That saved chat could not be found.', { tone: 'error' });
    }
    E.showInWindow(w, c, print);
  };

  E.downloadSaved = async (meta, fmt) => {
    const c = await E.loadSnapshot(meta.id);
    if (c) E.download(c, fmt);
  };

  E.removeSaved = async (meta) => {
    const snapshot = await E.loadSnapshot(meta.id);
    await chrome.storage.local.remove(snapKey(meta.id));
    searchCache.delete(meta.id);
    PT.withUndo('saved', `Removed the saved copy of "${meta.title}"`, () => {
      PT.data.saved = PT.data.saved.filter((s) => s.id !== meta.id);
    }, { onUndo: () => snapshot && chrome.storage.local.set({ [snapKey(meta.id)]: snapshot }) });
  };

  // ---------- full-text search of saved chats ----------
  // Saved chats live in separate storage keys; load their text once, on the first search.
  const searchCache = new Map(); // id -> lower-cased text
  E.searchSaved = async (q) => {
    q = q.toLowerCase().trim();
    if (!q) return null;
    const missingIds = PT.data.saved.map((m) => m.id).filter((id) => !searchCache.has(id));
    if (missingIds.length) {
      const got = await chrome.storage.local.get(missingIds.map(snapKey));
      for (const id of missingIds) {
        const c = got[snapKey(id)];
        searchCache.set(id, c ? (c.title + '\n' + c.turns.map((t) => t.md).join('\n')).toLowerCase() : '');
      }
    }
    return new Set(PT.data.saved.filter((m) => m.title.toLowerCase().includes(q) || searchCache.get(m.id)?.includes(q)).map((m) => m.id));
  };
  E.snippetFor = (id, q) => {
    const text = searchCache.get(id);
    q = q.toLowerCase().trim();
    const i = text ? text.indexOf(q) : -1;
    if (i < 0) return '';
    return (i > 40 ? '…' : '') + text.slice(Math.max(0, i - 40), i + q.length + 80).replace(/\s+/g, ' ') + '…';
  };
})();
