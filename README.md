# hamad's toolkits

A free Chrome/Edge extension that adds folders, bulk actions, a prompt library, bookmarks, a chat
outline, a message queue and chat export to **Gemini** (gemini.google.com) and **ChatGPT**
(chatgpt.com). Everything stays in your browser.

Not affiliated with Google or OpenAI.

## Install

- **From the Chrome Web Store**: coming soon.
- **From source**:
  1. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
  2. Click **Load unpacked** and choose this `power-tools` folder.
  3. Refresh Gemini or ChatGPT.

After editing any file, click the reload icon on the extension card, then refresh the site.

## Features

| Feature | Gemini | ChatGPT |
| --- | :---: | :---: |
| Select chats (Shift-click for ranges) | ✓ | ✓ |
| Bulk delete, with an optional "keep a copy first" | ✓ | ✓ |
| Bulk archive | (no archive on Gemini) | ✓ |
| Bulk save to library or export to one file (MD / HTML / JSON) | ✓ | ✓ |
| Folders: drag and drop, subfolders, pins, reorder, filter | ✓ | (uses ChatGPT Projects) |
| Prompt library: placeholders, categories, import/export, starter pack | ✓ | ✓ |
| Prompt chains and message queue | ✓ | ✓ |
| Chat outline (jump between prompts) | ✓ | ✓ |
| Bookmarks (star answers, jump back) | ✓ | ✓ |
| Save, export and print single chats | ✓ | ✓ |
| Wide / full-width chat | ✓ | ✓ |
| Word counter | ✓ | ✓ |
| Compare: send one message to both sites side by side | ✓ | ✓ |
| Command palette (Alt+K) | ✓ | ✓ |
| Selection tools: Explain / Quote / Save as prompt | ✓ | ✓ |
| Tags and private notes on chats | ✓ | ✓ |
| Code block tools: download as file, copy all code | ✓ | ✓ |
| Usage stats (local only) | ✓ | ✓ |
| Word (.docx) export | ✓ | ✓ |
| Optional Chrome sync (prompts, folders, bookmarks, tags, settings) | ✓ | ✓ |

Prompts and settings are shared across both sites. Folders, bookmarks and saved chats are kept per site.

## Shortcuts

| Keys | Action |
| --- | --- |
| `Alt+T` | Open Power Tools |
| `Alt+P` | Prompt library |
| `//` | Prompt library (typed in an empty message box) |
| `Alt+Q` | Message queue |
| `Alt+K` | Command palette |
| `Alt+S` | Save this chat to your library |
| `Alt+↑` / `Alt+↓` | Previous / next prompt in this chat |
| `Shift+click` | Select a range of chats |
| `Esc` | Leave selection mode |

## Privacy

There are no servers, analytics or network requests. Data lives in `chrome.storage.local`.
Optional Chrome sync (off by default) uses `chrome.storage.sync`. See [PRIVACY.md](PRIVACY.md).

## Code layout

| File | What it does |
| --- | --- |
| `src/core.js` | Shared helpers, storage and sync, icons, and the Gemini page selectors (the default site) |
| `src/sites/chatgpt.js` | ChatGPT page selectors; overrides the Gemini defaults on chatgpt.com |
| `src/ui.js` | Dialogs, forms, menus, snackbars (shadow DOM) |
| `src/bulk.js` | Selection mode; bulk delete, archive, save and export |
| `src/folders.js` | Folders and the sidebar section |
| `src/prompts.js` | Prompt library, Prompts button, quick picker, chains, import/export |
| `src/export.js` | Converting chats to Markdown/HTML/JSON, saved-chat library |
| `src/layout.js` | Chat width and word counter |
| `src/outline.js` | Chat outline rail |
| `src/bookmarks.js` | Bookmarks |
| `src/queue.js` | Message queue / chain runner |
| `src/panel.js` | The main panel and its tabs |
| `src/compare.js` | Send one message to Gemini and ChatGPT |
| `src/palette.js` | Command palette (Alt+K) |
| `src/selection.js` | Toolbar for selected answer text |
| `src/tags.js` | Tags and notes on chats |
| `src/code.js` | Code block download / copy all |
| `src/stats.js` | Local usage stats |
| `src/docx.js` | Word export (no libraries) |
| `src/health.js` | Self-check and diagnostics |
| `src/welcome.js` | First-run welcome card |
| `src/main.js` | Startup, DOM observer, keyboard shortcuts |

If a site changes its page and something stops working, check the selectors at the top of
`src/core.js` (Gemini) or `src/sites/chatgpt.js` (ChatGPT) first.

## Testing

```bash
npm install     # once: installs playwright-core (uses your installed Chrome, no browser download)
npm test        # sync merge unit tests + a 17-step smoke test on a mock Gemini page
npm run check   # files present, scripts parse, versions match
```

The mock page is `tests/mock/gemini.html`. When Gemini changes its page, update the mock alongside
the selectors in `src/core.js`. Real-site checks still need a person: reload the extension and try
each feature on gemini.google.com and chatgpt.com, or open *Settings → Diagnostics*.

## Building a release

```bash
node scripts/make-icons.js   # regenerate icons/ (only needed if the icon design changes)
npm run package             # checks, tests, then builds dist/*.zip for Chrome/Edge and Firefox
```

The ZIP contains only `manifest.json`, `content.css`, `src/` and `icons/`. Store listing copy,
permission justifications and the release checklist are in [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md).
The privacy policy page for GitHub Pages is `docs/index.html`.
