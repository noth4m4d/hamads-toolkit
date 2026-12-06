'use strict';
// Shared namespace, helpers, storage and Gemini DOM lookups.
// All content scripts run in the same isolated world, so they share `PT`.
var PT = (globalThis.PT = {});

// ---------- Gemini selectors ----------
// Gemini's DOM changes from time to time. Primary selectors come first,
// fallbacks (ARIA roles, Material icon names, link patterns) after.
PT.S = {
  row: '[data-test-id="conversation"]',
  menuBtn: [
    '[data-test-id="actions-menu-button"]',
    '.conversation-actions-menu-button',
    'button[aria-haspopup="menu"]',
    'button[aria-haspopup="true"]',
    'button.mat-mdc-menu-trigger',
  ].join(','),
  deleteItem: '[data-test-id="delete-button"]',
  confirm: '[data-test-id="confirm-button"]',
  dialog: 'mat-dialog-container, [role="dialog"], [role="alertdialog"]',
  sidebar: 'bard-sidenav, side-navigation-v2, mat-sidenav, conversations-list, nav, [role="navigation"]',
  editor: [
    'rich-textarea .ql-editor[contenteditable="true"]',
    '.ql-editor[contenteditable="true"]',
    'div[contenteditable="true"][role="textbox"]',
  ].join(','),
  turns: 'user-query, model-response',
};

// Which chat site we're on. Gemini is the default; src/sites/*.js override what differs.
PT.site = {
  id: 'gemini',
  name: 'Gemini',
  folders: true, // offer our own chat folders
  archive: false, // the site can archive chats
  nativeDrag: true, // sidebar rows can be dragged onto folders
  lazyHistory: true, // older messages load as you scroll up
};

// ---------- small helpers ----------

PT.sleep = (ms) => new Promise((r) => setTimeout(r, ms));

PT.waitFor = (fn, timeout = 3000, interval = 100) =>
  new Promise((resolve, reject) => {
    const t0 = performance.now();
    (function tick() {
      let v;
      try { v = fn(); } catch { v = null; }
      if (v) return resolve(v);
      if (performance.now() - t0 > timeout) return reject(new Error('Timed out'));
      setTimeout(tick, interval);
    })();
  });

PT.visible = (el) => !!el && el.getClientRects().length > 0;
PT.plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
PT.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
PT.debounce = (fn, ms) => {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};
PT.fmtDate = (ts) =>
  new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
PT.safeName = (s) => (s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'chat';
PT.escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

PT.download = (filename, content, mime = 'text/plain') => {
  const blob = content instanceof Blob ? content : new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};

PT.copy = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
};

// Build DOM without innerHTML (Gemini enforces Trusted Types).
PT.h = (tag, props, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === undefined || kid === null || kid === false) continue;
    el.append(kid);
  }
  return el;
};

// Replace an element's children, skipping empty slots (replaceChildren would print "null").
PT.fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k !== undefined && k !== null && k !== false));

// Material Icons (viewBox 0 0 24 24)
const ICONS = {
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  bolt: 'M11 21h-1l1-7H7.5c-.58 0-.57-.32-.38-.66.19-.34.05-.08.07-.12C8.48 10.94 10.42 7.54 13 3h1l-1 7h3.5c.49 0 .56.33.47.51l-.07.15C12.96 17.55 11 21 11 21z',
  bookmark: 'M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z',
  chat: 'M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 9h12v2H6V9zm8 5H6v-2h8v2zm4-6H6V6h12v2z',
  checklist: 'M22 7h-9v2h9V7zm0 8h-9v2h9v-2zM5.54 11L2 7.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L5.54 11zm0 8L2 15.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L5.54 19z',
  chevronRight: 'M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  copy: 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
  delete: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
  archive: 'M20.54 5.23l-1.39-1.68C18.88 3.21 18.47 3 18 3H6c-.47 0-.88.21-1.16.55L3.46 5.23C3.17 5.57 3 6.02 3 6.5V19c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6.5c0-.48-.17-.93-.46-1.27zM12 17.5L6.5 12H10v-2h4v2h3.5L12 17.5zM5.12 5l.81-1h12l.94 1H5.12z',
  star: 'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
  tag: 'M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58.55 0 1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z',
  compare: 'M10 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h5v2h2V1h-2v2zm0 15H5l5-6v6zm9-15h-5v2h5v13l-5-6v9h5c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z',
  code: 'M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z',
  chart: 'M5 9.2h3V19H5V9.2zM10.6 5h2.8v14h-2.8V5zm5.6 8H19v6h-2.8v-6z',
  keyboard: 'M20 5H4c-1.1 0-1.99.9-1.99 2L2 17c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-9 3h2v2h-2V8zm0 3h2v2h-2v-2zM8 8h2v2H8V8zm0 3h2v2H8v-2zm-1 2H5v-2h2v2zm0-3H5V8h2v2zm9 7H8v-2h8v2zm0-4h-2v-2h2v2zm0-3h-2V8h2v2zm3 3h-2v-2h2v2zm0-3h-2V8h2v2z',
  note: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM14 3v2h7V3h-7zm0 4v2h7V7h-7zm-4 8v2h11v-2H10z',
  doneAll: 'M18 7l-1.41-1.41-6.34 6.34 1.41 1.41L18 7zm4.24-1.41L11.66 16.17 7.48 12l-1.41 1.41L11.66 19l12-12-1.42-1.41zM.41 13.41L6 19l1.41-1.41L1.83 12 .41 13.41z',
  download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  edit: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  folder: 'M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z',
  move: 'M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-8 12v-3H8v-4h4V8l5 5-5 5z',
  more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  newFolder: 'M20 6h-8l-2-2H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-1 8h-3v3h-2v-3h-3v-2h3V9h2v3h3v2z',
  openNew: 'M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z',
  palette: 'M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
  pin: 'M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z',
  print: 'M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z',
  prompt: 'M14.17 5L19 9.83V19H5V5h9.17zm0-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V9.83c0-.53-.21-1.04-.59-1.41l-4.83-4.83c-.37-.38-.88-.59-1.41-.59zM7 15h10v2H7v-2zm0-4h10v2H7v-2zm0-4h7v2H7V7z',
  search: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  settings: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  upload: 'M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z',
};

PT.icon = (name, size = 20, color) => {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true');
  if (color) svg.style.color = color;
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', ICONS[name] || ICONS.chat);
  svg.append(p);
  return svg;
};

// ---------- event bus ----------

const listeners = {};
PT.on = (ev, fn) => (listeners[ev] ||= []).push(fn);
PT.emit = (ev, ...args) =>
  (listeners[ev] || []).forEach((fn) => {
    try { fn(...args); } catch (e) { console.error('[Power Tools]', e); }
  });

// ---------- storage ----------

PT.DEFAULTS = {
  confirmDelete: true,
  hideOverlays: true,
  deleteDelay: 350,
  saveBeforeDelete: true,
  showFolders: true,
  hideFolderedFromRecent: false,
  showPromptButton: true,
  slashPrompts: true,
  wordCount: true,
  loadFullChat: true,
  outline: true,
  chatWidth: 'default', // 'default' | 'wide' | 'full'
  bookmarks: true,
  queue: true,
  compare: true,
  palette: true,
  selectionTools: true,
  codeTools: true,
  tags: true,
  stats: true,
  welcomed: {}, // { [siteId]: true } once the first-run card has been dismissed
};

PT.data = { settings: { ...PT.DEFAULTS }, folders: [], prompts: [], saved: [], bookmarks: [], chatMeta: [] };
// Settings and prompts are shared by every site; folders, saved chats and bookmarks belong to one site.
// Gemini keeps the original unprefixed keys so existing data carries over.
let KEYS = {};
const siteKey = (k) => (PT.site.id === 'gemini' ? k : `${PT.site.id}:${k}`);
// What optional Chrome sync carries (saved chats are too large and stay on this computer).
const SYNCED = ['settings', 'prompts', 'folders', 'bookmarks', 'chatMeta'];
const LISTS = ['prompts', 'folders', 'bookmarks', 'chatMeta']; // synced item by item
const TOMB_DAYS = 90; // how long a deletion is remembered so other computers can catch up

PT.loadData = async () => {
  KEYS = {
    settings: 'settings',
    prompts: 'prompts',
    folders: siteKey('folders'),
    saved: siteKey('savedIndex'),
    bookmarks: siteKey('bookmarks'),
    chatMeta: siteKey('chatMeta'), // tags and notes per chat: [{ id: chatKey, title, tags, note }]
  };
  const r = await chrome.storage.local.get([...Object.values(KEYS), 'syncEnabled', 'syncStamps', 'syncTomb']);
  PT.data.settings = { ...PT.DEFAULTS, ...(r.settings || {}) };
  for (const name of ['folders', 'prompts', 'saved', 'bookmarks', 'chatMeta']) PT.data[name] = r[KEYS[name]] || [];
  PT.sync.enabled = !!r.syncEnabled;
  PT.sync.stamps = r.syncStamps || {};
  PT.sync.tomb = r.syncTomb || {};
  for (const name of LISTS) PT.sync.snapshot(name);
  if (PT.sync.enabled) await PT.sync.pullAll();
};

// After the extension updates, scripts already running in open tabs lose access to storage.
PT.alive = () => {
  try {
    return !!chrome.runtime?.id;
  } catch {
    return false;
  }
};
PT.staleNotice = () =>
  PT.ui?.toast('Power Tools was updated. Refresh this page to keep using it.', {
    tone: 'error',
    duration: 0,
    action: { label: 'Refresh', fn: () => location.reload() },
  });

PT.persist = (name) => {
  if (!PT.alive()) return PT.staleNotice();
  if (SYNCED.includes(name)) PT.sync.touch(name);
  return chrome.storage.local.set({ [KEYS[name]]: PT.data[name] }).catch((err) => {
    console.error('[Power Tools] save failed', err);
    PT.ui?.toast(`Couldn't save changes: ${err.message}`, { tone: 'error' });
  });
};

// Run a destructive change to one of the lists, then offer Undo in a snackbar.
PT.withUndo = (name, message, change, { onUndo } = {}) => {
  const before = JSON.parse(JSON.stringify(PT.data[name]));
  change();
  PT.persist(name);
  PT.emit('data');
  PT.ui.toast(message, {
    duration: 8000,
    action: {
      label: 'Undo',
      fn: async () => {
        await onUndo?.();
        PT.data[name] = before;
        PT.persist(name);
        PT.emit('data');
      },
    },
  });
};

PT.setSetting = (key, value) => {
  PT.data.settings[key] = value;
  PT.persist('settings');
  PT.emit('data');
};

const normalise = (name, v) => (name === 'settings' ? { ...PT.DEFAULTS, ...(v || {}) } : v || []);

// Keep every open tab in sync, and pick up changes synced from other computers.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync') return PT.sync.onRemoteChange(changes);
  if (area !== 'local') return;
  let touched = false;
  for (const [name, key] of Object.entries(KEYS)) {
    if (!(key in changes)) continue;
    PT.data[name] = normalise(name, changes[key].newValue);
    if (LISTS.includes(name)) PT.sync.snapshot(name);
    touched = true;
  }
  if (touched) PT.emit('data');
});

// ---------- optional Chrome sync ----------
// Chrome sync limits: 8 KB per item, ~100 KB total, 120 writes a minute. Each synced value is stored
// as JSON split into small chunks: `s:<key>` = { n, ts } plus `s:<key>:0..n-1`.
//
// Lists (prompts, folders, bookmarks) merge item by item, so editing on two computers keeps both
// sets of changes: every item carries `_t` (when it last changed here) and deletions are remembered
// as tombstones for TOMB_DAYS. Settings are small and simply take the newest copy.
PT.sync = {
  enabled: false,
  stamps: {}, // { [storageKey]: last local change time } — used for settings
  tomb: {}, // { [storageKey]: { [itemId]: deletedAt } }
  prev: {}, // { [name]: Map(id -> JSON) } of the last saved state, to spot what changed
  CHUNK: 3000,
  LIMIT: 95000,
  pending: new Set(),

  snapshot(name) {
    this.prev[name] = new Map((PT.data[name] || []).map((x) => [x.id, JSON.stringify({ ...x, _t: undefined })]));
  },

  // Stamp changed items and remember deleted ones, comparing with the last saved state.
  stampChanges(name) {
    const key = KEYS[name];
    const now = Date.now();
    const before = this.prev[name] || new Map();
    const seen = new Set();
    for (const x of PT.data[name]) {
      if (!x.id) continue;
      seen.add(x.id);
      const json = JSON.stringify({ ...x, _t: undefined });
      if (before.get(x.id) !== json) x._t = now;
    }
    const tomb = (this.tomb[key] ||= {});
    for (const id of before.keys()) if (!seen.has(id)) tomb[id] = now;
    const cutoff = now - TOMB_DAYS * 86400000;
    for (const [id, t] of Object.entries(tomb)) if (t < cutoff || seen.has(id)) delete tomb[id];
    this.snapshot(name);
  },

  touch(name) {
    const key = KEYS[name];
    if (LISTS.includes(name)) this.stampChanges(name);
    this.stamps[key] = Date.now();
    chrome.storage.local.set({ syncStamps: this.stamps, syncTomb: this.tomb }).catch(() => {});
    if (!this.enabled) return;
    this.pending.add(name);
    this.flushSoon();
  },

  flushSoon: PT.debounce(() => PT.sync.flush(), 2000),

  payload(name) {
    const key = KEYS[name];
    return LISTS.includes(name) ? { items: PT.data[name], tomb: this.tomb[key] || {} } : { value: PT.data[name] };
  },

  async flush() {
    if (!this.enabled || !PT.alive()) return;
    const names = [...this.pending];
    this.pending.clear();
    try {
      const items = {};
      const stale = [];
      const current = await chrome.storage.sync.get(null);
      for (const name of names) {
        const key = KEYS[name];
        const text = JSON.stringify(this.payload(name));
        const n = Math.max(1, Math.ceil(text.length / this.CHUNK));
        items[`s:${key}`] = { n, ts: this.stamps[key] || Date.now(), v: 2 };
        for (let i = 0; i < n; i++) items[`s:${key}:${i}`] = text.slice(i * this.CHUNK, (i + 1) * this.CHUNK);
        const old = current[`s:${key}`]?.n || 0;
        for (let i = n; i < old; i++) stale.push(`s:${key}:${i}`);
      }
      const merged = { ...current, ...items };
      stale.forEach((k) => delete merged[k]);
      if (JSON.stringify(merged).length > this.LIMIT) {
        await this.setEnabled(false);
        PT.ui?.toast('Too much to sync: Chrome sync only holds about 100 KB. Sync has been turned off; your data is still here.', { tone: 'error' });
        return;
      }
      await chrome.storage.sync.set(items);
      if (stale.length) await chrome.storage.sync.remove(stale);
    } catch (err) {
      console.warn('[Power Tools] sync failed', err);
      PT.ui?.toast(`Sync failed: ${err.message}`, { tone: 'error' });
    }
  },

  async read(key) {
    const head = (await chrome.storage.sync.get(`s:${key}`))[`s:${key}`];
    if (!head) return null;
    const parts = await chrome.storage.sync.get(Array.from({ length: head.n }, (_, i) => `s:${key}:${i}`));
    const text = Array.from({ length: head.n }, (_, i) => parts[`s:${key}:${i}`] ?? '').join('');
    try {
      const data = JSON.parse(text);
      // Version 1 stored the bare value; version 2 wraps it.
      if (head.v !== 2) return { ts: head.ts, value: data, items: Array.isArray(data) ? data : null, tomb: {} };
      return { ts: head.ts, value: data.value, items: data.items || null, tomb: data.tomb || {} };
    } catch {
      return null; // a write from another computer is half-way through; the next change event retries
    }
  },

  // Union of both sides by id: the newer edit wins, and deletions beat older edits.
  mergeList(local, localTomb, remoteItems, remoteTomb) {
    const tomb = { ...remoteTomb };
    for (const [id, t] of Object.entries(localTomb)) tomb[id] = Math.max(t, tomb[id] || 0);
    const byId = new Map();
    for (const x of remoteItems) if (x?.id) byId.set(x.id, x);
    for (const x of local) {
      if (!x?.id) continue;
      const r = byId.get(x.id);
      if (!r || (x._t || 0) > (r._t || 0)) byId.set(x.id, x);
    }
    const keep = (x) => !(tomb[x.id] && tomb[x.id] >= (x._t || 0));
    // Keep the remote order (another computer may have reordered), then anything new from here.
    const order = [...remoteItems.map((x) => x?.id), ...local.map((x) => x?.id)].filter(Boolean);
    const out = [];
    const added = new Set();
    for (const id of order) {
      if (added.has(id)) continue;
      added.add(id);
      const x = byId.get(id);
      if (x && keep(x)) out.push(x);
    }
    return { items: out, tomb };
  },

  // Bring in changes from other computers and send ours.
  async pullAll() {
    let changed = false;
    for (const name of SYNCED) {
      const key = KEYS[name];
      const remote = await this.read(key);
      if (!remote) {
        this.pending.add(name);
        continue;
      }
      if (LISTS.includes(name)) {
        const { items, tomb } = this.mergeList(PT.data[name], this.tomb[key] || {}, remote.items || [], remote.tomb || {});
        this.tomb[key] = tomb;
        const mergedJson = JSON.stringify(items);
        if (mergedJson !== JSON.stringify(PT.data[name])) {
          PT.data[name] = items;
          await chrome.storage.local.set({ [key]: items });
          this.snapshot(name);
          changed = true;
        }
        if (mergedJson !== JSON.stringify(remote.items || [])) this.pending.add(name);
      } else if (remote.ts > (this.stamps[key] || 0)) {
        PT.data[name] = normalise(name, remote.value);
        this.stamps[key] = remote.ts;
        await chrome.storage.local.set({ [key]: PT.data[name] });
        changed = true;
      } else if (remote.ts < (this.stamps[key] || 0)) this.pending.add(name);
    }
    await chrome.storage.local.set({ syncStamps: this.stamps, syncTomb: this.tomb });
    if (this.pending.size) this.flushSoon();
    if (changed) PT.emit('data');
  },

  async onRemoteChange(changes) {
    if (!this.enabled || !PT.alive()) return;
    const heads = Object.keys(changes).filter((k) => typeof changes[k].newValue === 'object' && changes[k].newValue?.n);
    if (heads.length) await this.pullAll();
  },

  async setEnabled(on) {
    this.enabled = on;
    await chrome.storage.local.set({ syncEnabled: on });
    if (on) await this.pullAll();
  },
};

// ---------- Gemini DOM ----------

PT.findRows = () => {
  let rows = [...document.querySelectorAll(PT.S.row)];
  if (!rows.length) {
    rows = [...document.querySelectorAll('a[href]')].filter(
      (a) => /\/app\/[\w-]{6,}/.test(a.getAttribute('href')) && a.closest(PT.S.sidebar)
    );
  }
  return rows;
};

PT.rowTitle = (row) => {
  const el = row.querySelector('.title-text, .conversation-title') || row;
  let t = '';
  for (const n of el.childNodes) {
    if (n.nodeType === 3) t += n.textContent;
    else if (n.nodeType === 1 && !n.matches('.pt-check, mat-icon, button, svg')) t += n.textContent;
  }
  return t.trim().replace(/\s+/g, ' ') || 'Untitled chat';
};

PT.rowKey = (row) => {
  const a = row.closest('a[href]') || row.querySelector('a[href]');
  const m = a?.getAttribute('href').match(/\/app\/([\w-]{6,})/);
  if (m) return m[1];
  for (const el of [row, ...row.querySelectorAll('[jslog]')]) {
    const mm = el.getAttribute('jslog')?.match(/c_([0-9a-f]{8,})/i);
    if (mm) return mm[1];
  }
  return 'title:' + PT.rowTitle(row);
};

PT.findRowByKey = (key) => PT.findRows().find((r) => PT.rowKey(r) === key);

PT.findSidebar = (rows = PT.findRows()) =>
  rows[0]?.closest('bard-sidenav, side-navigation-v2, mat-sidenav') || rows[0]?.closest(PT.S.sidebar) || null;

// The chat-list heading in the sidebar ("Recent", "Recents", "All", "Chats"), matched on its
// own text (ignores icon ligatures). Hidden screen-reader copies are skipped.
PT.findRecentHeading = (sidebar) => {
  if (!sidebar) return null;
  for (const el of sidebar.querySelectorAll('h1, h2, h3, span, div')) {
    let own = '';
    for (const n of el.childNodes) if (n.nodeType === 3) own += n.textContent;
    if (/^\s*(recents?|all|chats)\s*$/i.test(own) && el.getBoundingClientRect().height > 0) return el;
  }
  return null;
};

// Press a button the way the site expects (overridden where menus open on pointerdown).
PT.press = (btn) => btn.click();
// The element that represents a whole sidebar entry (used to hide filed chats).
PT.rowWrap = (row) => row.closest('.conversation-items-container') || row;

PT.findMenuButton = (row) => {
  // Walk up from the row, but stop before reaching a container that holds other chats.
  for (let el = row, depth = 0; el && depth < 5; el = el.parentElement, depth++) {
    if (depth > 0 && el.querySelectorAll('[data-pt-row]').length > 1) break;
    const btn = el.querySelector(PT.S.menuBtn);
    if (btn) return btn;
  }
  return null;
};

PT.findDeleteItem = () => {
  const direct = [...document.querySelectorAll(PT.S.deleteItem)].find(PT.visible);
  if (direct) return direct;
  const items = [
    ...document.querySelectorAll('.cdk-overlay-container [role="menuitem"], .cdk-overlay-container button'),
  ].filter(PT.visible);
  return (
    items.find(
      (b) =>
        b.querySelector('mat-icon[fonticon="delete"], mat-icon[data-mat-icon-name="delete"]') ||
        b.querySelector('mat-icon')?.textContent.trim() === 'delete'
    ) || items.find((b) => /\bdelete\b/i.test(b.textContent))
  );
};

// The confirm button in the site's own dialog ("Delete", "Archive"…).
PT.findConfirmButton = (label = 'Delete') => {
  if (label === 'Delete') {
    const direct = [...document.querySelectorAll(PT.S.confirm)].find(PT.visible);
    if (direct) return direct;
  }
  const dlg = [...document.querySelectorAll(PT.S.dialog)].filter(PT.visible).pop();
  if (!dlg) return null;
  const re = new RegExp(label, 'i');
  return [...dlg.querySelectorAll('button')].filter(PT.visible).find((b) => re.test(b.textContent)) || null;
};

// Archive isn't offered on every site (ChatGPT has it; Gemini doesn't).
PT.findArchiveItem = () => null;

PT.hover = (el) => {
  for (const type of ['pointerover', 'pointerenter', 'mouseover', 'mouseenter']) {
    el.dispatchEvent(new MouseEvent(type, { bubbles: true }));
  }
};

PT.dismissOverlays = async () => {
  document.querySelector('.cdk-overlay-backdrop')?.click();
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await PT.sleep(300);
};

PT.detectTheme = () => {
  const cl = document.body.classList;
  const hc = document.documentElement.classList;
  if (cl.contains('dark-theme') || hc.contains('dark')) return 'dark';
  if (cl.contains('light-theme') || hc.contains('light')) return 'light';
  const m = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g);
  if (m && m.length >= 3 && (m[3] === undefined || +m[3] > 0)) {
    return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255 < 0.5 ? 'dark' : 'light';
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

// Copy Gemini's own typography (from a chat title and the "Recent" heading) into CSS
// variables so injected UI matches exactly, even when Google changes its fonts.
let lastTypo = '';
let typoRow = null;
let typoAt = 0;
PT.syncTypography = (rows = PT.findRows()) => {
  const row = rows[0];
  if (!row) return;
  const now = performance.now();
  if (row === typoRow && now - typoAt < 5000 && document.getElementById('pt-sidebar')?.style.fontFamily) return;
  typoRow = row;
  typoAt = now;
  // The row element itself carries no font; Gemini styles the text span inside it.
  const title =
    row.querySelector('.title-text, .conversation-title') ||
    [...row.querySelectorAll('*')].find((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) ||
    row;
  const sidebar = PT.findSidebar(rows);
  const heading = PT.findRecentHeading(sidebar);
  const r = getComputedStyle(title);
  const hd = heading ? getComputedStyle(heading) : r;
  const family = PT.fontStack(r.fontFamily, title);
  const vars = {
    '--pt-row-size': r.fontSize,
    '--pt-row-weight': r.fontWeight,
    '--pt-row-line': r.lineHeight,
    '--pt-row-spacing': r.letterSpacing,
    '--pt-row-color': r.color,
    '--pt-head-size': hd.fontSize,
    '--pt-head-weight': hd.fontWeight,
    '--pt-head-spacing': hd.letterSpacing,
    '--pt-head-color': hd.color,
  };
  // Google Sans Flex is a variable font; Gemini narrows it (e.g. "wdth" 92), so copy that too.
  const variation = r.fontVariationSettings || 'normal';
  // Font family is set directly on our shadow hosts (never through a CSS variable), so an
  // unusable value can't knock the text back to the browser's default serif font.
  // Applied on every scan: the sidebar section can be (re)inserted after the first sync.
  PT.fontFamily = family;
  PT.fontVariation = variation;
  for (const host of [PT.ui?.host, document.getElementById('pt-sidebar')]) PT.applyFont(host);
  // Line our sidebar section up with the site's own headings (16px on Gemini, 13px on ChatGPT…).
  const side = document.getElementById('pt-sidebar');
  if (side?.isConnected && heading) {
    // Measure where the heading's text starts (its box may have padding).
    const range = document.createRange();
    range.selectNodeContents(heading);
    const textLeft = range.getBoundingClientRect().left || heading.getBoundingClientRect().left;
    const indent = Math.round(textLeft - side.getBoundingClientRect().left);
    if (indent >= 0 && indent < 64) side.style.setProperty('--pt-indent', `${indent}px`);
  }
  const sig = JSON.stringify(vars);
  if (sig === lastTypo) return;
  lastTypo = sig;
  const s = document.documentElement.style;
  for (const [k, v] of Object.entries(vars)) s.setProperty(k, v);
};

PT.applyFont = (host) => {
  if (!host || !PT.fontFamily) return;
  if (host.style.fontFamily !== PT.fontFamily) host.style.fontFamily = PT.fontFamily;
  if (host.style.fontVariationSettings !== PT.fontVariation) host.style.fontVariationSettings = PT.fontVariation;
};

const SANS_FALLBACK = '"Google Sans Text", "Google Sans", Roboto, "Helvetica Neue", Arial, sans-serif';
// Gemini's font first, then a sans-serif fallback; skips any value the browser won't accept.
PT.fontStack = (family, el) => {
  for (let node = el, i = 0; node && i < 6; node = node.parentElement, i++) {
    const f = i === 0 ? family : getComputedStyle(node).fontFamily;
    if (f && !/^\s*(serif|"?times)/i.test(f) && CSS.supports('font-family', f)) return `${f}, ${SANS_FALLBACK}`;
  }
  return SANS_FALLBACK;
};

PT.basePath = () => (location.pathname.match(/^\/u\/\d+/) || [''])[0];
PT.currentChatId = () => location.pathname.match(/\/app\/([\w-]{6,})/)?.[1] || null;
PT.chatUrl = (key) => (key.startsWith('title:') ? null : `${location.origin}${PT.basePath()}/app/${key}`);

// Prefer clicking the sidebar entry (keeps Gemini's in-app navigation); fall back to a URL.
PT.openChat = (key) => {
  const row = PT.findRowByKey(key);
  if (row) return (row.matches("a[href]") ? row : row.querySelector("a[href]") || row).click();
  const url = PT.chatUrl(key);
  if (url) location.href = url;
  else PT.ui.toast("That chat isn't loaded in the sidebar — scroll the sidebar to load it.", { tone: 'error' });
};

// The message box. Answers can contain their own editable areas (ChatGPT's "Writing" documents),
// so anything inside a message is skipped.
PT.inMessage = (el) => !!el.closest(PT.S.turns + ', [data-turn-key], [data-message-author-role]');
PT.findEditor = () => [...document.querySelectorAll(PT.S.editor)].find((e) => PT.visible(e) && !PT.inMessage(e)) || null;
// Where the chips above the message box sit (sites differ in what's right above the box).
PT.chipTop = (box) => Math.round(box.top - (PT.site.chipGap || 42));
PT.composerBox = (ed) => ed.closest('input-area-v2, .input-area-container, .input-area, .text-input-field') || ed;

PT.scrollParent = (el) => {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 10) return p;
  }
  return document.scrollingElement;
};

// Messages in the open chat, oldest first: [{ role: 'user' | 'model', el, box, id }].
// el: the typed text (user) or rendered answer (model). box: the element to scroll to / anchor UI on.
// id: stable per message so bookmarks can find it again. Gemini wraps each prompt+answer pair in a
// .conversation-container whose id is the turn id.
PT.turnNodes = () =>
  [...document.querySelectorAll(PT.S.turns)]
    .map((box, i) => {
      const turnId = box.closest('.conversation-container')?.id || `i${i}`;
      return box.tagName === 'USER-QUERY'
        ? { role: 'user', el: box, box, id: `${turnId}:u` }
        : {
            role: 'model',
            el: box.querySelector('message-content .markdown') || box.querySelector('message-content') || box.querySelector('.model-response-text'),
            box,
            id: `${turnId}:m`,
          };
    })
    .filter((t) => t.el);

// Plain text of a message, without hidden screen-reader labels such as "You said:".
PT.turnText = (t) => {
  if (!t?.el) return '';
  const c = t.el.cloneNode(true);
  c.querySelectorAll('.cdk-visually-hidden, [class*="visually-hidden"], .sr-only, .screen-reader-only, button, mat-icon').forEach((n) => n.remove());
  const lines = c.querySelectorAll('.query-text-line');
  const text = lines.length ? [...lines].map((l) => l.textContent).join('\n') : c.textContent;
  return text.replace(/[ \t]+\n/g, '\n').trim();
};

// The site's own Send / Stop buttons next to the message box.
PT.composerButtons = () => {
  const ed = PT.findEditor();
  const scope = ed ? ed.closest('input-area-v2, .input-area-container, form, [data-chatgpt-composer]') || document : document;
  return [...scope.querySelectorAll('button')].filter(PT.visible);
};
PT.findSendButton = () =>
  PT.composerButtons().find((b) => /^send/i.test(b.getAttribute('aria-label') || '') || b.matches('.send-button, [data-testid="send-button"]')) || null;
// While an answer is being written, the send button turns into a Stop button.
PT.isGenerating = () =>
  PT.composerButtons().some((b) => /^stop/i.test(b.getAttribute('aria-label') || '') || b.matches('[data-testid="stop-button"]'));

// Read every message, converting each with `convert(turnNode)`. Gemini lazy-loads older
// messages when you scroll up, so keep scrolling to the top until nothing new appears.
PT.collectTurns = async (convert, { full }) => {
  if (full) {
    const sc = PT.scrollParent(document.querySelector(PT.S.turns));
    let last = -1;
    let stable = 0;
    for (let i = 0; i < 60 && stable < 2; i++) {
      sc.scrollTop = 0;
      await PT.sleep(650);
      const n = document.querySelectorAll(PT.S.turns).length;
      stable = n === last ? stable + 1 : 0;
      last = n;
    }
    sc.scrollTop = sc.scrollHeight;
  }
  return PT.turnNodes().map(convert).filter(Boolean);
};

// Insert text into Gemini's message box. A synthetic paste lets Quill keep its state in sync.
PT.insertIntoEditor = (text) => {
  const ed = PT.findEditor();
  if (!ed) return false;
  ed.focus();
  const sel = getSelection();
  const range = document.createRange();
  range.selectNodeContents(ed);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
  const dt = new DataTransfer();
  dt.setData('text/plain', text);
  const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
  ed.dispatchEvent(ev);
  if (!ev.defaultPrevented) document.execCommand('insertText', false, text);
  return true;
};
