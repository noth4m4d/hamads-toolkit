'use strict';
// Chat outline: a slim rail on the right of the conversation with one tick per prompt you sent.
// Hover a tick for a preview (and quick actions), click to jump, Alt+↑ / Alt+↓ to step through.
(() => {
  const { h, icon } = PT;
  const O = (PT.outline = {});

  PT.ui.addStyles(`
    .rail {
      position: fixed; z-index: 2147481000; display: flex; flex-direction: column; align-items: center;
      padding: 8px 4px; border-radius: 999px; transform: translateY(-50%); transition: background-color .15s;
    }
    .rail:hover { background: var(--pt-surface-2); }
    .tick { width: 22px; height: var(--tick, 14px); padding: 0; border-radius: 4px; flex: none; }
    .tick i { display: block; width: 10px; height: 3px; border-radius: 2px; background: var(--pt-subtle); opacity: .55; transition: width .12s, opacity .12s, background-color .12s; }
    .tick:hover i, .tick:focus-visible i { width: 16px; opacity: 1; }
    .tick.active i { width: 16px; opacity: 1; background: var(--pt-accent); }
    .tick.star i { background: #f9ab00; opacity: 1; }
    .tip {
      position: fixed; z-index: 2147483000; width: 300px; padding: 12px 12px 8px 14px;
      background: var(--pt-surface-2); border-radius: 14px; box-shadow: var(--pt-shadow); font-size: 13px; line-height: 18px;
      animation: fade .1s ease;
    }
    .tip .n { font-size: 11px; font-weight: 500; color: var(--pt-subtle); letter-spacing: .02em; }
    .tip .q { margin-top: 2px; white-space: pre-wrap; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; }
    .tip .meta { margin-top: 6px; color: var(--pt-subtle); font-size: 12px; }
    .tip .acts { display: flex; gap: 2px; margin: 6px -4px 0; }
    .tip .acts .icon-btn { color: var(--pt-muted); }
    .tip .acts .icon-btn:hover { color: var(--pt-text); }
    .tip .acts .on { color: #f9ab00; }
  `);

  const rail = h('nav', { class: 'rail', hidden: true, 'aria-label': 'Chat outline' });
  PT.ui.root.append(rail);
  let items = [];
  let sig = '';
  let scroller = null;
  let active = -1;

  // Pair each prompt with the answer that follows it.
  function collect() {
    const out = [];
    for (const t of PT.turnNodes()) {
      if (t.role === 'user') out.push({ user: t, answer: null });
      else if (out.length && !out[out.length - 1].answer) out[out.length - 1].answer = t;
    }
    return out;
  }

  const textOf = (t) => PT.turnText(t);

  O.jumpTo = (i) => {
    const it = items[i];
    if (!it) return;
    // Re-find the message: infinite scrollers replace elements as they load more history.
    const fresh = PT.turnNodes().find((t) => t.id === it.user.id) || it.user;
    // Instant, not smooth: Gemini's scroller cancels smooth scrolls while it loads older messages.
    fresh.box.scrollIntoView({ block: 'start' });
    O.flash(fresh.box);
    setActive(i);
  };

  O.flash = (el) => {
    el.classList.remove('pt-flash');
    void el.offsetWidth; // restart the animation
    el.classList.add('pt-flash');
    setTimeout(() => el.classList.remove('pt-flash'), 1700);
  };

  function setActive(i) {
    if (i === active) return;
    active = i;
    rail.querySelectorAll('.tick').forEach((b, j) => b.classList.toggle('active', j === i));
  }

  function computeActive() {
    if (!items.length || !scroller) return;
    const top = (scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top) + 120;
    let idx = 0;
    items.forEach((it, i) => {
      if (it.user.box.isConnected && it.user.box.getBoundingClientRect().top <= top) idx = i;
    });
    setActive(idx);
  }

  function place() {
    if (rail.hidden || !scroller) return;
    const r = scroller === document.scrollingElement ? { top: 0, right: innerWidth, height: innerHeight } : scroller.getBoundingClientRect();
    const maxH = Math.max(80, r.height - 160);
    const tick = Math.max(4, Math.min(16, Math.floor((maxH - 16) / items.length)));
    rail.style.setProperty('--tick', `${tick}px`);
    rail.style.left = `${Math.round(r.right - 44)}px`;
    rail.style.top = `${Math.round(r.top + r.height / 2)}px`;
  }

  O.update = () => {
    const on = PT.data.settings.outline && innerWidth >= 900;
    const next = on ? collect() : [];
    const nextSig = next.map((it) => it.user.id + (it.answer ? '+' : '')).join('|') + '|' + PT.bookmarks?.sig();
    if (nextSig !== sig) {
      sig = nextSig;
      items = next;
      active = -1;
      rail.replaceChildren(
        ...items.map((it, i) =>
          h(
            'button',
            {
              class: `tick${it.answer && PT.bookmarks?.isMarked(it.answer) ? ' star' : ''}`,
              type: 'button',
              'aria-label': `Prompt ${i + 1}: ${textOf(it.user).slice(0, 80)}`,
              onclick: () => O.jumpTo(i),
              onmouseenter: (e) => showTip(i, e.currentTarget),
              onmouseleave: hideTipSoon,
              onfocus: (e) => showTip(i, e.currentTarget),
              onblur: hideTipSoon,
            },
            h('i')
          )
        )
      );
    }
    rail.hidden = items.length < 2;
    scroller = items.length ? PT.scrollParent(items[0].user.box) : null;
    place();
    computeActive();
  };

  // ---------- tooltip ----------

  let tip = null;
  let hideTimer = 0;
  function hideTipSoon() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      tip?.remove();
      tip = null;
    }, 220);
  }

  function showTip(i, anchor) {
    clearTimeout(hideTimer);
    tip?.remove();
    const it = items[i];
    const q = textOf(it.user);
    const words = PT.layout.count(textOf(it.answer)).words;
    const marked = it.answer && PT.bookmarks?.isMarked(it.answer);
    tip = h(
      'div',
      { class: 'tip', role: 'tooltip', onmouseenter: () => clearTimeout(hideTimer), onmouseleave: hideTipSoon },
      h('div', { class: 'n' }, `PROMPT ${i + 1} OF ${items.length}`),
      h('div', { class: 'q' }, q || '(image or file)'),
      it.answer ? h('div', { class: 'meta' }, `Answer: ${words.toLocaleString()} words · ${PT.layout.readingTime(words)}`) : h('div', { class: 'meta' }, 'Waiting for an answer…'),
      h(
        'div',
        { class: 'acts' },
        h('button', { class: 'icon-btn sm', type: 'button', title: 'Copy prompt', 'aria-label': 'Copy prompt', onclick: async () => { await PT.copy(q); PT.ui.toast('Prompt copied'); } }, icon('copy', 16)),
        h('button', { class: 'icon-btn sm', type: 'button', title: 'Save to prompt library', 'aria-label': 'Save to prompt library', onclick: () => PT.prompts.saveText(q) }, icon('prompt', 16)),
        it.answer && PT.data.settings.bookmarks
          ? h('button', { class: `icon-btn sm${marked ? ' on' : ''}`, type: 'button', title: marked ? 'Remove bookmark' : 'Bookmark this answer', 'aria-label': marked ? 'Remove bookmark' : 'Bookmark this answer', onclick: () => { PT.bookmarks.toggle(it.answer); hideTipSoon(); } }, icon('star', 16))
          : null
      )
    );
    PT.ui.root.append(tip);
    const a = anchor.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    tip.style.left = `${Math.round(a.left - t.width - 10)}px`;
    tip.style.top = `${Math.round(Math.min(Math.max(8, a.top + a.height / 2 - t.height / 2), innerHeight - t.height - 8))}px`;
  }

  // ---------- events ----------

  let raf = 0;
  document.addEventListener(
    'scroll',
    () => {
      if (rail.hidden || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        computeActive();
      });
    },
    { capture: true, passive: true }
  );
  window.addEventListener('resize', PT.debounce(O.update, 150));

  document.addEventListener(
    'keydown',
    (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !e.isTrusted) return;
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      if (!PT.data.settings.outline || items.length < 1) return;
      e.preventDefault();
      e.stopPropagation();
      computeActive();
      O.jumpTo(Math.max(0, Math.min(items.length - 1, active + (e.key === 'ArrowUp' ? -1 : 1))));
    },
    true
  );
})();
