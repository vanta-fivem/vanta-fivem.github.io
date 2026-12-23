function phoneRenderTabs(ctx) {
  const { app, initials, displayName, callDate, callNumber, isFavorite, setFavorite, startCall, Phone } = ctx;
  Object.assign(ctx, { renderShell, renderFavorites, renderRecents });
    function renderShell(content) {
      appScreen.classList.remove('calling');
      app.innerHTML = `
        <div class="phone-page">${content}</div>
        <div id="phonePanel"></div>
        <div id="contactPickPanel"></div>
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
        <div class="ios-list card-list">
          ${favoriteContacts.length ? favoriteContacts.map(contact => `
            <div class="ios-row favorite-row">
              <button class="favorite-row__call" data-call="${escapeHtml(contact.number)}">
                ${contactAvatar(contact)}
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
          panel.innerHTML = sheetHtml('favorite', {
            title: t('phone.addFavorite'),
            sub: t('phone.addFavoriteHint'),
            body: `
              <div class="sheet-group">
                ${candidates.length ? candidates.map(contact => `
                  <button class="ios-row" data-fav="${escapeHtml(contact.id)}">
                    ${contactAvatar(contact)}
                    <span class="ios-row-main"><strong>${escapeHtml(contact.name)}</strong><small>${escapeHtml(contact.number)}</small></span>
                    ${sheetIcon('star-line', 'favorite-pick')}
                  </button>
                `).join('') : emptyState({ glyph: 'person', title: ctx.contacts.length ? t('phone.allFavorites') : t('contacts.none'), subtitle: ctx.contacts.length ? '' : t('phone.addFromContacts'), compact: true })}
              </div>`
          });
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

      renderShell(`
        <div class="ios-tabs slide-tabs" role="tablist" aria-label="${t('phone.recents')}">
          <button role="tab" data-recents="all">${t('phone.all')}</button>
          <button role="tab" data-recents="missed">${t('phone.missedTab')}</button>
        </div>
        <div class="ios-large-title">${t('phone.recents')}</div>
        <div class="ios-list" id="recentList"></div>
      `);
      // Only the list is drawn again: the thumb slides on tabs that stay.
      app.querySelectorAll('[data-recents]').forEach(button => {
        button.onclick = () => { ctx.recentsFilter = button.dataset.recents; drawRecents(); };
      });
      drawRecents();
    }

    function drawRecents() {
      const missed = ctx.recentsFilter === 'missed';
      app.querySelector('.slide-tabs').classList.toggle('is-second', missed);
      app.querySelectorAll('[data-recents]').forEach(button => {
        const on = button.dataset.recents === ctx.recentsFilter;
        button.classList.toggle('active', on);
        button.setAttribute('aria-selected', String(on));
      });

      const shown = missed ? ctx.calls.filter(call => (call.direction || call.type) === 'missed') : ctx.calls;
      app.querySelector('#recentList').innerHTML = `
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
          }).join('') : emptyState({ glyph: 'clock', title: missed ? t('phone.noMissed') : t('phone.noRecent'), subtitle: t('phone.historyHint'), compact: true })}`;
      app.querySelectorAll('[data-call]').forEach(button => {
        button.onclick = () => startCall(button.dataset.call);
      });
    }

}
