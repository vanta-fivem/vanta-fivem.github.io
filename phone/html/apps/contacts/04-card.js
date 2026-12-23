// A contact's card: a page of its own over the whole app, pushed in from the
// list like a conversation in Messages - it used to be a sheet over the list.
function contactsCard(ctx) {
  const { app, holder, listScreen, panel, avatar, isFavorite, showEditor } = ctx;
  Object.assign(ctx, { showList, showCard, redrawCard });
    ctx.cardId = null;      // the contact whose card is on screen
    ctx.listScroll = 0;     // where the list was left, to come back to it

    const glyph = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
    const ACTIONS = [
      ['message', 'messages', 'contacts.actionMessage'],
      ['call', 'phone', 'contacts.actionCall'],
      ['video', 'video', 'contacts.actionVideo'],
      ['share', 'share', 'contacts.actionShare']
    ];

    // The list screen is the same nodes each time (01-setup.js): what was
    // typed in the search is still there, and the scroll is put back.
    function showList(direction) {
      ctx.cardId = null;
      app.classList.remove('is-card');
      renderView(holder, (view) => view.appendChild(listScreen), direction);
      if (direction === 'back') appContent.scrollTop = ctx.listScroll;
    }

    // direction: 'forward' from the list; none to draw it in place (opened
    // from a call, or redrawn after a change).
    function showCard(contact, direction) {
      const favorite = isFavorite(contact);
      const group = ctx.groups.find(entry => Number(entry.id) === Number(contact.group_id));
      if (ctx.cardId === null) ctx.listScroll = appContent.scrollTop;
      ctx.cardId = contact.id;
      app.classList.add('is-card');

      const view = renderView(holder, (el) => {
        el.innerHTML = `
          <div class="contact-card">
            <div class="contact-card__bar">
              <button class="contact-card__back" data-action="back" data-view-back>${glyph('chevron-left')}<span>${t('app.contacts')}</span></button>
              <button class="contact-card__edit" data-action="edit">${t('contacts.edit')}</button>
            </div>
            <div class="contact-card__head">
              ${avatar(contact, true)}
              <h2>${escapeHtml(contact.name)}</h2>
              <div class="contact-card__number">${escapeHtml(contact.number)}</div>
              ${group ? `<span class="group-pill" style="--group:${groupColors(group.color)[0]}">${escapeHtml(group.name)}</span>` : ''}
            </div>
            <div class="contact-card__actions">
              ${ACTIONS.map(([action, icon, label]) => `<button class="contact-card__action" data-action="${action}">
                <span class="contact-card__icon">${glyph(icon)}</span>
                <small>${t(label)}</small>
              </button>`).join('')}
            </div>
            <div class="contact-card__group">
              <button class="contact-card__row" data-action="call" aria-label="${escapeHtml(`${t('contacts.actionCall')} ${contact.number}`)}">
                <span class="contact-card__field">
                  <small>${t('contacts.mobile')}</small>
                  <strong>${escapeHtml(contact.number)}</strong>
                </span>
                ${glyph('phone')}
              </button>
            </div>
            <div class="contact-card__group">
              <button class="contact-card__row contact-card__favorite" data-action="favorite" aria-pressed="${favorite}">
                ${glyph(favorite ? 'star' : 'star-line')}
                <span>${favorite ? t('phone.removeFavorite') : t('contacts.addFavorite')}</span>
              </button>
            </div>
            <div class="contact-card__group">
              <button class="contact-card__row is-danger" data-action="delete">${t('contacts.delete')}</button>
            </div>
          </div>
        `;
      }, direction);
      if (direction) appContent.scrollTop = 0;

      const run = {
        back: () => showList('back'),
        edit: () => showEditor(contact),
        message: () => openMessagesTo(contact.number),
        // Straight to the call, on the Phone app's call screen.
        call: () => callFromApp(contact.number),
        video: () => callFromApp(contact.number, { video: true }),
        share: () => openAirdropSheet(panel, { contactId: contact.id, name: contact.name }),
        favorite: async () => {
          const res = await nuiRequest('contacts:favorite', { id: contact.id, on: !favorite });
          if (!res.ok) return;
          contact.favorite = favorite ? 0 : 1;
          ctx.renderList();
          // Unless the card was left while the answer was on its way.
          if (ctx.cardId === contact.id) showCard(contact);
        },
        delete: async () => {
          const deleted = await nuiRequest('contacts:delete', { id: contact.id });
          if (!deleted.ok) return;
          if (ctx.cardId === contact.id) showList('back');
          await ctx.refresh();
        }
      };
      view.onclick = (event) => {
        const button = event.target.closest('[data-action]');
        if (button && run[button.dataset.action]) run[button.dataset.action]();
      };
    }

    // After the list is fetched again (a save, a card accepted by AirDrop):
    // the card shows the contact as it now is, or leaves if it no longer exists.
    function redrawCard() {
      if (ctx.cardId === null) return;
      const contact = ctx.contacts.find(entry => String(entry.id) === String(ctx.cardId));
      if (contact) showCard(contact);
      else showList('back');
    }
}
