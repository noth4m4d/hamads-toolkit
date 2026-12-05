'use strict';
// Compare answers: send the message you've typed to this site AND the other one (Gemini <-> ChatGPT).
// The other site opens in a window on the right half of the screen; its own copy of Power Tools
// picks the message up from storage, types it in and sends it.
(() => {
  const { h, icon } = PT;
  const C = (PT.compare = {});
  const KEY = 'pendingCompare';
  const MAX_AGE = 60000; // a handover older than a minute is ignored

  const OTHER = {
    gemini: { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/' },
    chatgpt: { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app' },
  };
  C.other = () => OTHER[PT.site.id];

  PT.ui.addStyles(`
    .cmp-chip {
      position: fixed; z-index: 2147482000; height: 32px; padding: 0 14px 0 10px; gap: 6px;
      background: var(--pt-surface-2); color: var(--pt-muted); font-size: 13px; font-weight: 500;
      box-shadow: inset 0 0 0 1px var(--pt-outline);
    }
    .cmp-chip:hover { background: var(--pt-surface-3); color: var(--pt-text); }
  `);

  const chip = h('button', { class: 'cmp-chip', type: 'button', hidden: true, onclick: () => C.send() });
  PT.ui.root.append(chip);

  // Shown next to the word counter while there's text in the message box.
  C.place = () => {
    const ed = PT.findEditor();
    const text = ed?.innerText.trim();
    if (!PT.data.settings.compare || !ed || !text) return (chip.hidden = true);
    const box = PT.composerBox(ed).getBoundingClientRect();
    if (box.width < 360 || box.top < 80) return (chip.hidden = true);
    PT.fill(chip, icon('compare', 16), `Also ask ${C.other().name}`);
    chip.title = `Send this message to ${PT.site.name} and ${C.other().name}, side by side`;
    chip.hidden = false;
    const after = PT.ui.root.querySelector('.counter:not([hidden])') || PT.ui.root.querySelector('.chip:not([hidden])');
    const left = after ? after.getBoundingClientRect().right + 8 : box.left + 12;
    chip.style.left = `${Math.round(left)}px`;
    chip.style.top = `${Math.round(box.top - 42)}px`;
  };

  C.send = async (text) => {
    const ed = PT.findEditor();
    text ??= ed?.innerText.trim();
    if (!text) return PT.ui.toast('Type a message first.');
    const other = C.other();
    // Open the other site now, inside the click, so the pop-up isn't blocked.
    const w = Math.floor(screen.availWidth / 2);
    const win = window.open(other.url, 'pt-compare', `popup,width=${w},height=${screen.availHeight},left=${screen.availLeft + w},top=${screen.availTop}`);
    if (!win) return PT.ui.toast(`Your browser blocked the new window. Allow pop-ups for ${location.hostname} and try again.`, { tone: 'error' });
    await chrome.storage.local.set({ [KEY]: { text, target: other.id, at: Date.now() } });
    // Send here too.
    if (!ed.innerText.trim()) PT.insertIntoEditor(text);
    const send = await PT.waitFor(() => {
      const b = PT.findSendButton();
      return b && !b.disabled ? b : null;
    }, 4000).catch(() => null);
    if (send) send.click();
    else PT.ui.toast(`Couldn't press Send on ${PT.site.name}. Your message is still in the box.`, { tone: 'error' });
  };

  // On the receiving site: type the handed-over message into a fresh chat and send it.
  C.receive = async () => {
    let job;
    try {
      job = (await chrome.storage.local.get(KEY))[KEY];
    } catch {
      return;
    }
    if (!job || job.target !== PT.site.id || Date.now() - job.at > MAX_AGE) return;
    await chrome.storage.local.remove(KEY);
    const ed = await PT.waitFor(PT.findEditor, 15000, 300).catch(() => null);
    if (!ed) return PT.ui.toast("Couldn't find the message box to send the compared message.", { tone: 'error' });
    await PT.sleep(500);
    PT.insertIntoEditor(job.text);
    const send = await PT.waitFor(() => {
      const b = PT.findSendButton();
      return b && !b.disabled ? b : null;
    }, 5000).catch(() => null);
    if (send) send.click();
    else PT.ui.toast('Your message is in the box. Press Send to compare.', { tone: 'error' });
  };
})();
