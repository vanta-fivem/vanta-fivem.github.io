/* Mail: the boxes. Inbox and Sent, newest first, searched as you type. An
   unread mail is in bold with a dot, and says so to a screen reader. */

function mailListView(ctx) {
  const { state } = ctx;

  function row(mail) {
    const unread = state.box === 'inbox' && !mail.read;
    const excerpt = String(mail.excerpt || '').replace(/\s+/g, ' ').trim();
    const who = ctx.who(mail, state.box);
    return `
      <button class="ios-row mail-row${unread ? ' is-unread' : ''}" data-id="${Number(mail.id)}">
        <span class="mail-row__dot"${unread ? ` role="img" aria-label="${t('mail.unread')}"` : ' aria-hidden="true"'}></span>
        <span class="ios-row-main">
          <span class="mail-row__top">
            <strong>${escapeHtml(state.box === 'sent' ? t('mail.toLine', { who }) : who)}</strong>
            <time>${escapeHtml(threadStamp(ctx.date(mail)))}</time>
          </span>
          <span class="mail-row__subject">${Number(mail.photos) ? ctx.icon('paperclip') : ''}${escapeHtml(mail.subject || t('mail.noSubject'))}</span>
          <small>${escapeHtml(excerpt || t('mail.noText'))}</small>
        </span>
      </button>`;
  }

  function drawList() {
    const body = ctx.holder.querySelector('.mail-body');
    if (!body || state.loaded !== state.box) return;
    const query = state.query.toLowerCase();
    const shown = state.mails.filter(mail => !query || [ctx.who(mail, state.box), mail.subject, mail.excerpt]
      .some(text => String(text || '').toLowerCase().includes(query)));
    if (shown.length) {
      body.innerHTML = `<div class="mail-list">${shown.map(row).join('')}</div>`;
    } else if (query) {
      body.innerHTML = emptyState({ glyph: 'search', title: t('common.noResults'), subtitle: t('mail.noMatchHint'), compact: true });
    } else {
      body.innerHTML = state.box === 'sent'
        ? emptyState({ glyph: 'send', title: t('mail.noneSent'), subtitle: t('mail.noneSentHint'), compact: true })
        : emptyState({ glyph: 'mail', title: t('mail.none'), subtitle: t('mail.noneHint'), compact: true });
    }
    body.removeAttribute('aria-busy');
  }
  ctx.drawList = drawList;

  ctx.load = async () => {
    const box = state.box;
    const res = await nuiRequest('mail:list', { box }, { quiet: true });
    if (box !== state.box) return;
    // An empty Lua table can come through as {} rather than [].
    state.mails = res.ok && Array.isArray(res.data) ? res.data : [];
    state.loaded = box;
    drawList();
  };

  // A line under the title for a moment: "Mail sent."
  ctx.flash = (text) => {
    const line = ctx.holder.querySelector('.mail-flash');
    if (!line) return;
    line.textContent = text;
    clearTimeout(ctx.flashTimer);
    ctx.flashTimer = setTimeout(() => { line.textContent = ''; }, 3000);
  };

  ctx.showList = (direction) => {
    state.view = 'list';
    renderView(ctx.holder, (view) => {
      view.classList.add('mail-list-view');
      view.innerHTML = `
        <div class="ios-large-title">
          <span>${t('app.mail')}</span>
          <button class="ios-circle-btn mail-new" data-act="compose" aria-label="${t('mail.new')}">${ctx.icon('compose')}</button>
        </div>
        <p class="mail-me">${escapeHtml(state.me)}</p>
        <div class="ios-tabs slide-tabs mail-boxes${state.box === 'sent' ? ' is-second' : ''}" role="tablist" aria-label="${t('mail.boxes')}">
          ${['inbox', 'sent'].map(box => `
            <button role="tab" data-box="${box}" class="${box === state.box ? 'active' : ''}" aria-selected="${box === state.box}">${t(`mail.${box}`)}</button>`).join('')}
        </div>
        <input class="ios-search" value="${escapeHtml(state.query)}" placeholder="${t('common.search')}" aria-label="${t('common.search')}">
        <p class="mail-flash" role="status" aria-live="polite"></p>
        <div class="mail-body" aria-busy="true"></div>
      `;
      view.querySelector('[data-act="compose"]').onclick = () => ctx.compose();
      view.querySelector('.ios-search').oninput = (event) => {
        state.query = event.target.value.trim();
        drawList();
      };
      view.querySelectorAll('[data-box]').forEach(tab => {
        tab.onclick = () => {
          if (tab.dataset.box === state.box) return;
          state.box = tab.dataset.box;
          view.querySelector('.mail-boxes').classList.toggle('is-second', state.box === 'sent');
          view.querySelectorAll('[data-box]').forEach(other => {
            other.classList.toggle('active', other === tab);
            other.setAttribute('aria-selected', String(other === tab));
          });
          // The other box's mails go at once, not when this one's arrive.
          const body = view.querySelector('.mail-body');
          body.innerHTML = '';
          body.setAttribute('aria-busy', 'true');
          ctx.load();
        };
      });
      view.querySelector('.mail-body').onclick = (event) => {
        const button = event.target.closest('.mail-row');
        if (button) ctx.openMail(Number(button.dataset.id));
      };
    }, direction);
    drawList();
  };
}
