// Held on a message, or right-clicked: what can be done with it (08/11/2026)
// - reply, copy, edit one of your own, delete it from this phone. The message
// is lifted above a dimmed screen with the menu beside it, the way an iPhone
// does. Replying and editing go through the compose box, with a bar above it
// saying which message; the server checks every one of them
// (server/requests/17-message-actions.lua).
function messagesActions(ctx) {
  ctx.compose = null;   // { mode: 'reply' | 'edit', entry }
  Object.assign(ctx, { openMessageMenu, drawComposeBar, clearCompose });

  const ICON = (glyph) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${glyph}"></use></svg>`;

  function snippet(entry) {
    if (entry.kind === 'image') return t('messages.photo');
    if (entry.kind === 'location') return t('messages.location');
    return String(entry.text || '').slice(0, 90);
  }

  function closeMenu() {
    appScreen.querySelectorAll('.msg-menu').forEach(menu => menu.remove());
    document.removeEventListener('keydown', onKey, true);
  }

  // Escape closes the menu before it would close the phone (main/09-input.js).
  function onKey(event) {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    closeMenu();
  }

  function toast(text) {
    const note = document.createElement('div');
    note.className = 'msg-toast';
    note.setAttribute('role', 'status');
    note.textContent = text;
    appScreen.appendChild(note);
    setTimeout(() => note.remove(), 1500);
  }

  // The clipboard API first; CEF may refuse it, the older way then.
  function copyText(text) {
    const legacy = () => {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.cssText = 'position:fixed;left:-9999px;opacity:0';
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      area.remove();
      return ok;
    };
    const done = (ok) => toast(ok ? t('messages.copied') : t('messages.copyFailed'));
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => done(true), () => done(legacy()));
    } else {
      done(legacy());
    }
  }

  function openMessageMenu(entry, bubble) {
    closeMenu();
    const isText = !entry.kind || entry.kind === 'text';
    const actions = [
      ['reply', 'reply', t('messages.actReply')],
      isText && ['copy', 'copy', t('messages.actCopy')],
      entry.mine && isText && ['edit', 'pencil', t('messages.actEdit')],
      ['delete', 'trash', t('messages.actDelete'), true]
    ].filter(Boolean);

    // Where the bubble is on the screen, in the screen's own pixels: the
    // phone may be drawn smaller than it is.
    const screen = appScreen.getBoundingClientRect();
    const k = screen.width / appScreen.offsetWidth || 1;
    const r = bubble.getBoundingClientRect();
    const box = { left: (r.left - screen.left) / k, top: (r.top - screen.top) / k, width: r.width / k, height: r.height / k };

    const menu = document.createElement('div');
    menu.className = 'msg-menu';
    menu.innerHTML = `
      <div class="msg-menu__backdrop"></div>
      <div class="msg-menu__list" role="menu">${actions.map(([act, glyph, label, danger]) => `
        <button class="msg-menu__item${danger ? ' is-danger' : ''}" role="menuitem" data-act="${act}"><span>${escapeHtml(label)}</span>${ICON(glyph)}</button>`).join('')}
      </div>`;
    // Out of the conversation the copy lost its skin and grew taller than the
    // message, onto the menu: it takes the original's size and type exactly.
    const look = getComputedStyle(bubble);
    const lifted = bubble.cloneNode(true);
    lifted.classList.add('msg-menu__bubble');
    Object.assign(lifted.style, {
      left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
      padding: look.padding, fontSize: look.fontSize, lineHeight: look.lineHeight,
      borderRadius: look.borderRadius, boxSizing: 'border-box', overflow: 'hidden'
    });
    menu.insertBefore(lifted, menu.querySelector('.msg-menu__list'));
    appScreen.appendChild(menu);

    // Under the message, or above it when there is no room below. With room
    // for neither, the message moves so the menu fits under it - clamped to
    // the top, the menu used to land on the message and hide it (08/11).
    const list = menu.querySelector('.msg-menu__list');
    const first = 60;
    const room = appScreen.offsetHeight - 30;
    const height = list.offsetHeight;
    let top = box.top + box.height + 8;
    if (top + height > room) {
      if (box.top - height - 8 >= first) {
        top = box.top - height - 8;
      } else {
        const bubbleTop = Math.max(first, room - height - 8 - box.height);
        lifted.style.top = `${bubbleTop}px`;
        top = bubbleTop + box.height + 8;
      }
    }
    list.style.top = `${top}px`;
    if (entry.mine) list.style.right = `${Math.max(12, appScreen.offsetWidth - box.left - box.width)}px`;
    else list.style.left = `${Math.max(12, box.left)}px`;

    menu.querySelector('.msg-menu__backdrop').onclick = closeMenu;
    list.onclick = (event) => {
      const button = event.target.closest('[data-act]');
      if (button) act(button.dataset.act, entry, list);
    };
    document.addEventListener('keydown', onKey, true);
    list.querySelector('button').focus();
  }

  function act(action, entry, list) {
    if (action === 'copy') {
      closeMenu();
      copyText(entry.text || '');
    } else if (action === 'reply' || action === 'edit') {
      closeMenu();
      ctx.compose = { mode: action, entry };
      drawComposeBar();
      const field = ctx.root.querySelector('#smsText');
      if (!field) return;
      if (action === 'edit') field.value = entry.text || '';
      field.focus();
    } else if (action === 'delete') {
      // Asked first: it cannot be brought back.
      list.innerHTML = `
        <p class="msg-menu__ask">${escapeHtml(t('messages.deleteConfirm'))}</p>
        <button class="msg-menu__item is-danger" role="menuitem" data-act="delete-yes"><span>${escapeHtml(t('messages.actDelete'))}</span>${ICON('trash')}</button>
        <button class="msg-menu__item" role="menuitem" data-act="cancel"><span>${escapeHtml(t('common.cancel'))}</span></button>`;
      list.querySelector('button').focus();
    } else if (action === 'cancel') {
      closeMenu();
    } else if (action === 'delete-yes') {
      closeMenu();
      nuiRequest('messages:delete', { id: entry.id }).then(async (res) => {
        if (!res.ok) return;
        if (ctx.compose && ctx.compose.entry.id === entry.id) clearCompose(true);
        await ctx.load();
        ctx.renderThread(activeSmsNumber);
      });
    }
  }

  // Above the compose box while replying or editing: which message, and a
  // cross that drops it. `scope`: the conversation being built, before it is
  // on screen - a redraw (a text arriving) kept losing the bar.
  function drawComposeBar(scope = ctx.root) {
    const bar = scope.querySelector('#smsComposeBar');
    if (!bar) return;
    const compose = ctx.compose;
    bar.hidden = !compose;
    if (!compose) {
      bar.innerHTML = '';
      return;
    }
    const who = compose.entry.mine ? t('messages.you') : ctx.displayName(activeSmsNumber);
    const title = compose.mode === 'edit' ? t('messages.editing') : t('messages.replyingTo', { name: who });
    bar.innerHTML = `
      <span class="sms-compose-bar__icon">${ICON(compose.mode === 'edit' ? 'pencil' : 'reply')}</span>
      <span class="sms-compose-bar__text"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(snippet(compose.entry))}</small></span>
      <button class="sms-compose-bar__close" aria-label="${escapeHtml(t('common.cancel'))}">${ICON('close')}</button>`;
    bar.querySelector('.sms-compose-bar__close').onclick = () => clearCompose(true);
  }

  // emptyField: an edit dropped takes its text back out of the box.
  function clearCompose(emptyField) {
    const wasEdit = ctx.compose && ctx.compose.mode === 'edit';
    ctx.compose = null;
    drawComposeBar();
    const field = ctx.root.querySelector('#smsText');
    if (wasEdit && emptyField && field) field.value = '';
  }

  onAppTeardown(closeMenu);
}
