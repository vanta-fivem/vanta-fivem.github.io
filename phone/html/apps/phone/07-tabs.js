function phoneRenderTabs(ctx) {
  const { app, initials, displayName, callDate, callNumber, isFavorite, setFavorite, startCall, Phone } = ctx;
  Object.assign(ctx, { renderShell, renderFavorites, renderRecents, renderContacts });
    function renderShell(content) {
      appScreen.classList.remove('calling');
      app.innerHTML = `
        <div class="phone-page">${content}</div>
        <div id="phonePanel"></div>
        <div class="phone-ios-tabbar">
          <button data-tab="favorites"><strong><svg class="i" viewBox="0 0 24 24"><use href="#icon-star"></use></svg></strong><span>${t('phone.favorites')}</span></button>
          <button data-tab="recents"><strong><svg class="i" viewBox="0 0 24 24"><use href="#icon-clock"></use></svg></strong><span>${t('phone.recents')}</span></button>
          <button data-tab="contacts"><strong><svg class="i" viewBox="0 0 24 24"><use href="#icon-person"></use></svg></strong><span>${t('app.contacts')}</span></button>
          <button data-tab="keypad"><strong><svg class="i" viewBox="0 0 24 24"><use href="#icon-grid"></use></svg></strong><span>${t('call.keypad')}</span></button>
          <button data-tab="voicemail"><strong><svg class="i" viewBox="0 0 24 24"><use href="#icon-voicemail"></use></svg></strong><span>${t('voicemail.title')}</span></button>
        </div>
      `;
      app.querySelectorAll('.phone-ios-tabbar button').forEach(button => {
        button.classList.toggle('active', button.dataset.tab === phoneTab);
        button.onclick = () => {
          phoneTab = button.dataset.tab;
          ctx.render();
        };
      });
      applyBadges();
    }

    // The contacts starred as favourites, one tap from calling. The star is in
    // a contact's card; + here picks one without leaving the app.
    function renderFavorites() {
      const favoriteContacts = ctx.contacts
        .filter(isFavorite)
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), I18n.lang));

      renderShell(`
        <div class="ios-large-title">
          <span>${t('phone.favorites')}</span>
          <button id="favAdd" class="ios-circle-btn" aria-label="${t('phone.addFavorite')}">+</button>
        </div>
        <div class="ios-list">
          ${favoriteContacts.length ? favoriteContacts.map(contact => `
            <div class="ios-row favorite-row">
              <button class="favorite-row__call" data-call="${escapeHtml(contact.number)}">
                <span class="contact-avatar">${escapeHtml(initials(contact.name))}</span>
                <span class="ios-row-main"><strong>${escapeHtml(contact.name)}</strong><small>${escapeHtml(contact.number)}</small></span>
              </button>
              <button class="favorite-row__star" data-unfav="${escapeHtml(contact.id)}" aria-label="${escapeHtml(t('phone.removeFavoriteOf', { name: contact.name }))}" title="${t('phone.removeFavorite')}">
                <svg class="i" viewBox="0 0 24 24"><use href="#icon-star"></use></svg>
              </button>
            </div>
          `).join('') : emptyState({ glyph: 'star', title: t('phone.noFavorites'), subtitle: t('phone.noFavoritesHint'), compact: true })}
        </div>
      `);

      app.querySelectorAll('[data-call]').forEach(row => {
        row.onclick = () => startCall(row.dataset.call);
      });
      app.querySelectorAll('[data-unfav]').forEach(button => {
        button.onclick = () => {
          const contact = ctx.contacts.find(c => String(c.id) === button.dataset.unfav);
          if (contact) setFavorite(contact, false);
        };
      });

      const panel = app.querySelector('#phonePanel');
      app.querySelector('#favAdd').onclick = () => {
        const candidates = ctx.contacts
          .filter(contact => !isFavorite(contact))
          .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), I18n.lang));
        presentSheet(panel, () => {
          panel.innerHTML = `
            <div class="ios-sheet">
              <div class="ios-sheet__bar"></div>
              <div class="ios-large-title compact">${t('phone.addFavorite')}</div>
              <div class="ios-list">
                ${candidates.length ? candidates.map(contact => `
                  <button class="ios-row" data-fav="${escapeHtml(contact.id)}">
                    <span class="contact-avatar">${escapeHtml(initials(contact.name))}</span>
                    <span class="ios-row-main"><strong>${escapeHtml(contact.name)}</strong><small>${escapeHtml(contact.number)}</small></span>
                    <svg class="i favorite-pick" viewBox="0 0 24 24"><use href="#icon-star-line"></use></svg>
                  </button>
                `).join('') : emptyState({ glyph: 'person', title: ctx.contacts.length ? t('phone.allFavorites') : t('contacts.none'), subtitle: ctx.contacts.length ? '' : t('phone.addFromContacts'), compact: true })}
              </div>
              <button id="favCancel" class="ios-btn">${t('common.close')}</button>
            </div>
          `;
          panel.querySelector('#favCancel').onclick = () => dismissSheet(panel);
          panel.querySelectorAll('[data-fav]').forEach(row => {
            row.onclick = () => {
              const contact = ctx.contacts.find(c => String(c.id) === row.dataset.fav);
              dismissSheet(panel);
              if (contact) setFavorite(contact, true);
            };
          });
        });
      };
    }

    function renderRecents() {
      // Looking at the history is what clears the missed-call badge.
      if ((Phone.state.badges || {}).calls) {
        Phone.state.badges.calls = 0;
        applyBadges();
        nuiRequest('calls:seen', {}, { quiet: true }).then(refreshBadges);
      }

      const shown = ctx.recentsFilter === 'missed'
        ? ctx.calls.filter(call => (call.direction || call.type) === 'missed')
        : ctx.calls;

      renderShell(`
        <div class="ios-tabs compact">
          <button data-recents="all" class="${ctx.recentsFilter === 'all' ? 'active' : ''}">${t('phone.all')}</button>
          <button data-recents="missed" class="${ctx.recentsFilter === 'missed' ? 'active' : ''}">${t('phone.missedTab')}</button>
        </div>
        <div class="ios-large-title">${t('phone.recents')}</div>
        <div class="ios-list">
          ${shown.length ? shown.map(call => {
            const number = callNumber(call);
            const direction = call.direction || call.type || 'outgoing';
            const talked = Number(call.duration || 0);
            const detail = call.status === 'answered' || talked > 0
              ? `${direction === 'outgoing' ? t('phone.outgoing') : t('phone.incoming')} - ${phoneCallDuration(Date.now() - talked * 1000)}`
              : direction === 'missed' ? t('phone.missed')
              : direction === 'outgoing' ? (call.status === 'declined' ? t('phone.declined') : t('phone.noAnswer'))
              : t('phone.incoming');
            return `
              <div class="ios-row recent-row ${direction === 'missed' ? 'missed' : ''}">
                <span class="contact-avatar">${escapeHtml(initials(displayName(number)))}</span>
                <span class="ios-row-main">
                  <strong>${escapeHtml(displayName(number))}</strong>
                  <small>${escapeHtml(detail)}</small>
                </span>
                <span class="muted">${escapeHtml(callDate(call))}</span>
                <button class="ios-mini-action" data-call="${escapeHtml(number || '')}">i</button>
              </div>
            `;
          }).join('') : emptyState({ glyph: 'clock', title: ctx.recentsFilter === 'missed' ? t('phone.noMissed') : t('phone.noRecent'), subtitle: t('phone.historyHint'), compact: true })}
        </div>
      `);
      app.querySelectorAll('[data-call]').forEach(button => {
        button.onclick = () => startCall(button.dataset.call);
      });
      app.querySelectorAll('[data-recents]').forEach(button => {
        button.onclick = () => {
          ctx.recentsFilter = button.dataset.recents;
          renderRecents();
        };
      });
    }

    function renderContacts() {
      renderShell(`
        <div class="ios-large-title">${t('app.contacts')}</div>
        <input class="ios-search" id="phoneContactSearch" placeholder="${t('common.search')}" value="${escapeHtml(ctx.contactQuery)}">
        <div class="ios-list" id="phoneContactList"></div>
      `);

      // Only the list is redrawn while typing, so the field keeps its focus.
      // The search used to be drawn and never read.
      // A contact unfolds rather than calls (08/11): call, text, video call,
      // or its card - one contact open at a time, a second tap folds it.
      const list = app.querySelector('#phoneContactList');
      const ACTIONS = [['call', 'phone', 'phone.actCall'], ['message', 'messages', 'phone.actMessage'], ['video', 'video', 'phone.actVideo'], ['info', 'info', 'phone.actInfo']];
      const actionsOf = (contact) => `
        <div class="phone-contact-actions" role="group" aria-label="${escapeHtml(t('phone.contactActions', { name: contact.name }))}">
          ${ACTIONS.map(([act, glyph, label]) => `<button class="phone-contact-action" data-act="${act}" data-number="${escapeHtml(contact.number)}">
            <span class="phone-contact-action__icon"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${glyph}"></use></svg></span>
            <span>${t(label)}</span>
          </button>`).join('')}
        </div>`;
      function drawList() {
        const query = ctx.contactQuery.toLowerCase().trim();
        const rows = ctx.contacts
          .filter(contact => !query || `${contact.name} ${contact.number}`.toLowerCase().includes(query))
          .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), I18n.lang))
          .map(contact => {
            const open = String(ctx.openContact) === String(contact.id);
            return `
            <div class="contact-item${open ? ' is-open' : ''}">
              <button class="ios-row contact-row" data-contact="${escapeHtml(contact.id)}" aria-expanded="${open}">
                <span class="contact-avatar">${escapeHtml(initials(contact.name))}</span>
                <span class="ios-row-main"><strong>${escapeHtml(contact.name)}</strong><small>${escapeHtml(contact.number)}</small></span>
                <span class="ios-chevron" aria-hidden="true">&gt;</span>
              </button>
              ${open ? actionsOf(contact) : ''}
            </div>`;
          }).join('');
        list.innerHTML = rows || (query
          ? emptyState({ glyph: 'search', title: t('common.noResults'), subtitle: t('common.noResultsHint'), compact: true })
          : emptyState({ glyph: 'person', title: t('contacts.none'), subtitle: t('phone.addFromContacts'), compact: true }));
        list.querySelectorAll('[data-contact]').forEach(row => {
          row.onclick = () => {
            ctx.openContact = String(ctx.openContact) === row.dataset.contact ? null : row.dataset.contact;
            drawList();
          };
        });
        list.querySelectorAll('[data-act]').forEach(button => {
          const number = button.dataset.number;
          button.onclick = () => {
            if (button.dataset.act === 'call') startCall(number);
            if (button.dataset.act === 'video') startCall(number, { video: true });
            if (button.dataset.act === 'message') openMessagesTo(number);
            if (button.dataset.act === 'info') {
              PhoneIntents.contactNumber = number;
              openFromApp('contacts');
            }
          };
        });
      }

      app.querySelector('#phoneContactSearch').oninput = (event) => {
        ctx.contactQuery = event.target.value;
        drawList();
      };
      drawList();
    }

}
