# Chrome Web Store Listing: hamad's toolkit

> Last Updated: 2026-11-01

## Store Listing

**Extension Name** (53 characters; keywords help search)
hamad's toolkit: folders & export for Gemini, ChatGPT

**Short Description** (116 characters; must match manifest.json)
Folders, bulk delete, a prompt library and chat export for Gemini and ChatGPT. Not affiliated with Google or OpenAI.

**Detailed Description** (paste as plain text; the store strips Markdown)

```
Organise and speed up your Gemini and ChatGPT chats: folders, bulk delete and export, a prompt library with chains, bookmarks, a chat outline and a message queue. Free, and everything stays in your browser.

WHAT YOU GET

Select many chats at once
Tick chats in the sidebar (Shift-click for a range), then delete them, archive them (ChatGPT), save them, or export them all into one file. "Load all chats" pulls in older chats first. A progress bar shows what's happening and you can stop at any time.

Undo
Deleted a folder, prompt or bookmark by mistake? Every delete has an Undo button.

Keep a copy before deleting
Turn on "Keep a copy before deleting" and every chat is saved to your Saved chats library before it's removed. It works like a recycle bin.

Folders (Gemini)
Drag chats onto folders in the sidebar. Pin, colour, reorder and nest folders, and filter them as you type. ChatGPT already has Projects, so folders are switched off there.

Prompt library
Save prompts you use often and insert them from the Prompts button above the message box, with Alt+P, or by typing //. Use {{placeholders}} for the parts that change, sort prompts into categories, and import or export them to share with others. Includes an optional starter pack.

Prompt chains and message queue
Line up several messages and they're sent one after another, each as soon as the previous answer finishes. Prompts can have steps, and each step is sent in turn.

Compare Gemini and ChatGPT
Type once and press "Also ask ChatGPT" (or Gemini): the same message goes to both, side by side.

Command palette
Press Alt+K to search every action, prompt, saved chat and bookmark from one box.

Ask about a selection
Highlight text in an answer to explain it, quote it in your reply, or save it as a prompt.

Tags and notes
Give any chat several tags and a private note. Tags appear in the sidebar so you can find chats by topic.

Code block tools
Download any code block as a file with the right extension, or copy every code block in a chat at once.

Usage stats
See how many prompts you send each day on each site. Counted on your computer only.

Chat outline
A slim rail on the right of every chat with one mark per prompt. Hover for a preview with word count and reading time, click to jump, or use Alt+Up and Alt+Down.

Bookmarks
Star any answer and find it again from the Bookmarks tab. One click takes you back to it, even in another chat.

Save and export
Save chats to a library on your computer, search inside them, or download them as Markdown, HTML, Word, JSON, plain text or PDF.

Wide mode and word counter
Make the conversation wider or full width, and see how long your message is while you type.

Looks native
Power Tools matches each site's own fonts, colours, and light or dark theme.

HOW TO USE IT
1. Open gemini.google.com or chatgpt.com.
2. Find the Power Tools section in the sidebar, above your chat list.
3. Click the gear icon (or press Alt+T) for everything else, including settings.

PRIVACY
No servers, no tracking, no analytics. Your folders, prompts, bookmarks and saved chats are kept in your own browser. Optional Chrome sync (off by default) copies your settings, prompts, folders and bookmarks to your own Google account. Power Tools never sees your data.

Not affiliated with, endorsed by or sponsored by Google or OpenAI. Gemini is a trademark of Google LLC. ChatGPT is a trademark of OpenAI.
```

**Category**: Productivity

**Single Purpose**
Helps you organise and manage your Gemini and ChatGPT chats: folders, bulk actions, saved prompts, bookmarks and chat export.

**Primary Language**: English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Screenshot 1 | 1280×800 | ✅ Ready | `store-assets/1-sidebar.png` |
| Screenshot 2 | 1280×800 | ✅ Ready | `store-assets/2-bulk.png` |
| Screenshot 3 | 1280×800 | ✅ Ready | `store-assets/3-prompts.png` |
| Screenshot 4 | 1280×800 | ✅ Ready | `store-assets/4-outline.png` |
| Screenshot 5 | 1280×800 | ✅ Ready | `store-assets/5-panel.png` |
| Small Promo Tile | 440×280 | ⬜ Not created | |

### Screenshot Notes
Use demo chats with neutral titles (no real personal chats), in dark mode.
1. **Sidebar**: the Power Tools section with three folders (one open, one pinned) above the chat list.
2. **Bulk actions**: selection mode with 3 chats ticked, the action bar, and the export menu open.
3. **Prompts**: the quick picker above the message box, showing category chips and a chain prompt.
4. **Outline and bookmarks**: a long chat with the outline rail, the tooltip open, and a starred answer.
5. **Panel**: the Power Tools panel on the Saved chats or Settings tab.

Don't show Google or OpenAI logos prominently. Normal site UI in the background is fine.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `storage` | permissions | Saves the user's settings, folders, prompt library, bookmarks and saved chat copies in the browser so they're there next time. Also used for optional Chrome sync of settings, prompts, folders and bookmarks, which is off by default. |
| `unlimitedStorage` | permissions | Saved chats (manual saves, bulk saves and "keep a copy before deleting") store whole conversations, which quickly exceed the default 10 MB local storage limit. |
| `https://gemini.google.com/*` | content script match | Adds the Power Tools sidebar section, selection mode, Prompts button, outline, bookmarks and export to Gemini's chat page. No other Google pages are touched. |
| `https://chatgpt.com/*` | content script match | Adds the same features to ChatGPT's chat page. |
| `https://chat.openai.com/*` | content script match | ChatGPT's previous address, which still redirects to chatgpt.com for some users. |

There's no remote code, no network requests, no background service worker, and no host access beyond these three sites.

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No data is collected by the developer. Some data is
processed and stored locally, so declare it as follows.

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | No | No | — | No |
| Health info | No | No | — | No |
| Financial info | No | No | — | No |
| Authentication info | No | No | — | No |
| Personal communications | No | No | — | No |
| Location | No | No | — | No |
| Web history | No | No | — | No |
| Website content | Yes (stored locally) | Only if the user turns on Chrome sync (bookmark snippets, tags and notes, to the user's own Google account) | Saving and exporting chats, bookmarks, outline, tags | No |
| User activity | Yes (daily prompt counts, stored locally) | No | Usage stats tab | No |

**Website content** is the honest category here. When the user saves, exports or bookmarks
something, chat text is stored in the browser. With optional Chrome sync on, bookmark snippets
travel through the user's own Chrome sync account. Nothing goes to the developer.

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL**: `https://noth4m4d.github.io/hamads-toolkit/`
(publish `docs/index.html` with GitHub Pages; the source text is also in `PRIVACY.md`)

## Distribution

**Plan: unlisted beta first, then public.**
1. Submit as **Unlisted**: only people with the link can install it.
2. Use it yourself and give the link to 3–5 people for about 2 weeks. Ask them to use *Settings → Diagnostics → Copy diagnostics* when something breaks.
3. Fix what breaks, bump the version, then switch visibility to **Public**.

**Regions**: All regions

### Firefox Add-ons (free)
Upload `dist/hamads-toolkit-v<version>-firefox.zip` at addons.mozilla.org/developers. It's the same
code with Firefox's add-on ID added. Needs Firefox 128 or newer. **Not yet tested in Firefox:** load it
first via about:debugging → This Firefox → Load Temporary Add-on, and try each feature.

### Microsoft Edge Add-ons (free, same package)
The same ZIP works in Edge. Submit it at partner.microsoft.com → Edge Add-ons, reusing this listing copy,
the screenshots and the privacy URL. Edge reviews usually take a few working days.

## Developer Info

**Publisher Name**: hamad
**Contact Email**: hello@h4m4d.com (shown publicly; must be monitored)
**Support URL**: https://github.com/noth4m4d/hamads-toolkit/issues
**Homepage URL**: https://github.com/noth4m4d/hamads-toolkit

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.0 (update 2) | 2026-12-05 | Added: Compare across Gemini and ChatGPT, command palette (Alt+K), selection tools, tags and notes, code block tools, usage stats, Word export, Firefox package. | Draft |
| 1.0.0 (update) | 2026-12-05 | Added before first submission: Undo for deletes, full-text search in saved chats, Load all chats, remembered placeholder values, self-check with copyable diagnostics, item-by-item sync merge, safe restore, lighter page scanning. Fixed: outline jumps on Gemini, bookmark star position, queue pausing on new ChatGPT chats, ChatGPT archive and ghost messages. | Draft |
| 1.0.0 | 2026-11-01 | First public release. Gemini and ChatGPT support. Bulk select with delete, archive, save and export. Keep-a-copy-before-deleting. Folders with subfolders, pins, reordering and filter (Gemini). Prompt library with categories, placeholders, chains, import/export and a starter pack. Message queue. Chat outline. Bookmarks. Wide mode. Word counter. Saved chats library. Optional Chrome sync. Backup and restore. | Draft |

## Review Notes

### Known Issues / Limitations
- Works by reading each site's page, so a redesign of Gemini or ChatGPT can break individual features until an update ships. The selectors live in `src/core.js` (Gemini) and `src/sites/chatgpt.js` (ChatGPT).
- Bulk actions work on chats that are loaded in the sidebar. Scroll the sidebar to load older chats first.
- Chat dates and message timestamps aren't shown by either site, so there's no date-based filtering or auto-delete.
- Chrome sync holds about 100 KB. Sync turns itself off with a message if the data outgrows it.

### Rejection History
None yet.

## Pre-submission checklist
- [x] Fill in the publisher name, contact email and support URL above, and the email in `PRIVACY.md` and `docs/index.html`.
- [x] Publish `docs/` on GitHub Pages and check that the privacy URL loads.
- [x] Take the 5 screenshots (1280×800). They are in `store-assets/`, made with demo chats.
- [ ] Run `node scripts/package.js` and upload `dist/hamads-toolkit-v1.0.0.zip`.
- [ ] Load the ZIP unpacked once and smoke-test Gemini and ChatGPT.
