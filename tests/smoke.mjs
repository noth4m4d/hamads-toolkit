// End-to-end smoke test: loads the extension's scripts into a mock Gemini page and exercises every
// feature. Uses the Chrome already installed on this computer (no browser download).
// Run: npm test   (or: node tests/smoke.mjs --headed to watch)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const scripts = manifest.content_scripts[0].js.map((f) => `<script src="/${f}"></script>`).join('\n');
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png' };

// Static server: /app/* serves the mock page with the content scripts inserted; anything else is a file.
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/' || url.startsWith('/app')) {
    const page = fs.readFileSync(path.join(root, 'tests', 'mock', 'gemini.html'), 'utf8').replace('<!-- SCRIPTS', scripts + '\n<!-- SCRIPTS');
    res.writeHead(200, { 'content-type': 'text/html' });
    return res.end(page);
  }
  const file = path.join(root, url);
  if (!file.startsWith(root) || !fs.existsSync(file)) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ channel: 'chrome', headless: !process.argv.includes('--headed') });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const results = [];
const check = async (name, fn) => {
  try {
    const detail = await page.evaluate(fn);
    if (detail !== true) throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    results.push(['PASS', name]);
  } catch (err) {
    results.push(['FAIL', name, err.message.split('\n')[0]]);
  }
};

try {
  await page.goto(`${base}/app/abc100000`);
  await page.waitForFunction(() => window.PT?.ui && document.getElementById('pt-sidebar'), null, { timeout: 10000 });
  await page.waitForTimeout(1500);

  await check('loads without errors', () => (__errors.length ? __errors.join('; ') : true));
  await check('sidebar section shows "Power Tools"', () => document.getElementById('pt-sidebar').shadowRoot.querySelector('.head .title')?.textContent === 'Power Tools' || 'missing');
  await check('outline has one mark per prompt', () => PT.ui.root.querySelectorAll('.rail .tick').length === 6 || `ticks: ${PT.ui.root.querySelectorAll('.rail .tick').length}`);
  await check('prompt text skips hidden "You said" label', () => {
    const t = PT.turnText(PT.turnNodes()[0]);
    return !/you said/i.test(t) || t;
  });
  await check('self-check finds every part of the page', () => {
    const bad = PT.health.run().filter((r) => r.ok === false).map((r) => r.id);
    return !bad.length || `broken: ${bad}`;
  });
  await check('outline jump lands on the prompt', async () => {
    PT.outline.jumpTo(3);
    await PT.sleep(300);
    const top = document.querySelectorAll('user-query')[3].getBoundingClientRect().top;
    return (top > -5 && top < 120) || `top=${top}`;
  });
  await check('word counter counts the message box', async () => {
    const ed = document.querySelector('.ql-editor');
    ed.focus();
    document.execCommand('insertText', false, 'one two three');
    ed.dispatchEvent(new Event('input', { bubbles: true }));
    await PT.sleep(100);
    const text = PT.ui.root.querySelector('.counter').textContent;
    ed.innerHTML = '<p><br></p>';
    ed.dispatchEvent(new Event('input', { bubbles: true }));
    return text.startsWith('3 words') || text;
  });
  await check('starter prompts and categories', () => {
    PT.prompts.addStarters();
    return (PT.data.prompts.length === 9 && PT.prompts.categories().length === 4) || `${PT.data.prompts.length} prompts`;
  });
  await check('prompt delete can be undone', async () => {
    const p = PT.data.prompts[0];
    PT.prompts.remove(p);
    const gone = !PT.data.prompts.some((x) => x.id === p.id);
    [...PT.ui.root.querySelectorAll('.toast .act')].find((b) => b.textContent === 'Undo').click();
    await PT.sleep(50);
    return (gone && PT.data.prompts.some((x) => x.id === p.id)) || 'undo failed';
  });
  await check('message queue sends in order', async () => {
    window.__sent = [];
    PT.queue.add(['first', 'second'], { start: true });
    await PT.waitFor(() => window.__sent.length === 2 && !PT.queue.running, 10000).catch(() => {});
    return JSON.stringify(window.__sent) === '["first","second"]' || JSON.stringify(window.__sent);
  });
  await check('bookmark an answer and remove it', () => {
    const t = PT.turnNodes().find((x) => x.role === 'model');
    PT.bookmarks.toggle(t);
    const added = PT.data.bookmarks.length === 1 && PT.bookmarks.isMarked(t);
    PT.bookmarks.remove(PT.data.bookmarks[0]);
    return (added && PT.data.bookmarks.length === 0) || 'bookmark failed';
  });
  await check('folders: subfolder, pin, delete with undo', async () => {
    const F = PT.folders;
    const a = await F.create('Work');
    const b = await F.create('Reports', a.id);
    F.addChats(b, [{ key: 'abc100001', title: 'Python CSV cleanup script' }]);
    F.togglePin(a);
    F.remove(a);
    const promoted = PT.data.folders.find((x) => x.id === b.id)?.parentId === null;
    [...PT.ui.root.querySelectorAll('.toast .act')].find((x) => x.textContent === 'Undo').click();
    await PT.sleep(50);
    const back = PT.data.folders.find((x) => x.id === a.id)?.pinned && PT.data.folders.find((x) => x.id === b.id)?.parentId === a.id;
    return (promoted && back) || { promoted, back };
  });
  await check('bulk export puts several chats in one file', async () => {
    const files = [];
    const real = PT.download;
    PT.download = (name, content) => files.push({ name, chats: (content.match(/^## /gm) || []).length });
    PT.bulk.setMode(true);
    const rows = PT.findRows();
    [2, 3].forEach((i) => PT.bulk.selected.set(PT.rowKey(rows[i]), PT.rowTitle(rows[i])));
    await PT.bulk.exportSelected('md');
    PT.download = real;
    return (files.length === 1 && files[0].chats === 2) || JSON.stringify(files);
  });
  await check('saved chats: full-text search finds words inside a chat', async () => {
    await PT.exporter.saveSnapshot(await PT.exporter.capture(), { quiet: true });
    const hits = await PT.exporter.searchSaved('point two');
    return hits?.size >= 1 || 'no hits';
  });
  await check('delete keeps a copy first and marks it deleted', async () => {
    PT.data.settings.confirmDelete = false;
    PT.bulk.setMode(true);
    const row = PT.findRows().find((r) => PT.rowTitle(r) === 'Fix React useEffect loop');
    PT.bulk.selected.set(PT.rowKey(row), 'Fix React useEffect loop');
    await PT.bulk.deleteSelected();
    await PT.sleep(400);
    const gone = !PT.findRows().some((r) => PT.rowTitle(r) === 'Fix React useEffect loop');
    const copy = PT.data.saved.find((s) => s.title === 'Fix React useEffect loop');
    return (gone && copy?.deleted && copy.messages === 12) || { gone, copy };
  });
  await check('sync merges a change from another computer', async () => {
    await PT.sync.setEnabled(true);
    await PT.sleep(2500);
    const head = __sync['s:prompts'];
    const text = Array.from({ length: head.n }, (_, i) => __sync[`s:prompts:${i}`]).join('');
    const data = JSON.parse(text);
    data.items.push({ id: 'laptop-1', title: 'From my laptop', text: 'hi', _t: Date.now() + 1000 });
    const out = JSON.stringify(data);
    await chrome.storage.sync.set({ 's:prompts:0': out, 's:prompts': { n: 1, ts: Date.now() + 1000, v: 2 } });
    await PT.sleep(400);
    return PT.data.prompts.some((p) => p.id === 'laptop-1') || 'not merged';
  });
  await check('command palette finds actions and prompts', async () => {
    PT.palette.open();
    await PT.sleep(50);
    const input = PT.ui.root.querySelector('.pal input');
    input.value = 'summarise';
    input.dispatchEvent(new Event('input'));
    const items = [...PT.ui.root.querySelectorAll('.pal-item .t')].map((e) => e.textContent);
    PT.ui.root.querySelector('.pal-scrim').remove();
    return items.includes('Summarise') || items.join('|');
  });
  await check('tags: add, list in sidebar, filter', async () => {
    PT.tags.set('abc100002', 'Weekly meal plan', { tags: ['food', 'home'], note: 'try the soup' });
    PT.tags.set('abc100003', 'Explain compound interest', { tags: ['money'] });
    await PT.sleep(50);
    const chips = [...document.getElementById('pt-sidebar').shadowRoot.querySelectorAll('.tag')].map((b) => b.textContent);
    PT.tags.active = 'food';
    PT.folders.render();
    const listed = [...document.getElementById('pt-sidebar').shadowRoot.querySelectorAll('.chat .t')].map((e) => e.textContent);
    return (chips.length === 3 && listed.includes('Weekly meal plan')) || { chips, listed };
  });
  await check('selection toolbar appears on answer text', async () => {
    const p = document.querySelector('model-response p');
    const range = document.createRange();
    range.selectNodeContents(p);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    await PT.sleep(80);
    const bar = PT.ui.root.querySelector('.sel-bar');
    const labels = [...bar.querySelectorAll('button')].map((b) => b.textContent);
    getSelection().removeAllRanges();
    return (!bar.hidden && labels.includes('Explain')) || labels.join('|');
  });
  await check('code tools: language and copy-all', async () => {
    const pre = document.querySelector('model-response pre');
    pre.querySelector('code').className = 'language-python';
    const lang = PT.code.langOf(pre);
    await PT.code.copyAll();
    const toast = PT.ui.root.querySelector('.toast')?.textContent || '';
    return (lang === 'python' && /Copied \d+ code block/.test(toast)) || { lang, toast };
  });
  await check('Word export builds a valid .docx', async () => {
    const c = await PT.exporter.capture();
    const blob = PT.docx(c);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const text = new TextDecoder().decode(bytes);
    return (bytes[0] === 0x50 && bytes[1] === 0x4b && text.includes('word/document.xml') && text.includes('Point one')) || `size ${bytes.length}`;
  });
  await check('usage stats count a sent prompt', async () => {
    const ed = document.querySelector('.ql-editor');
    ed.focus();
    document.execCommand('insertText', false, 'count these four words');
    ed.dispatchEvent(new Event('input', { bubbles: true }));
    await PT.sleep(50);
    PT.findSendButton().click();
    await PT.sleep(300);
    const all = await PT.stats.load();
    const today = Object.values(all.gemini || {}).pop();
    return (today?.prompts >= 1 && today.words >= 4) || JSON.stringify(all);
  });
  await check('compare: a handed-over message is typed and sent', async () => {
    await PT.waitFor(() => !PT.isGenerating(), 5000).catch(() => {});
    window.__sent = [];
    await chrome.storage.local.set({ pendingCompare: { text: 'compare me', target: 'gemini', at: Date.now() } });
    await PT.compare.receive();
    await PT.sleep(200);
    return window.__sent.includes('compare me') || JSON.stringify(window.__sent);
  });
  await check('no errors after all of the above', () => (__errors.length ? __errors.join('; ') : true));
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((r) => r[0] === 'FAIL');
for (const r of results) console.log(r[0] === 'PASS' ? '  ✓' : '  ✗', r[1], r[2] ? `: ${r[2]}` : '');
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
