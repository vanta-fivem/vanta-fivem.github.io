// The Phone app's Contacts tab: from A to Z or by group
// (apps/contacts/05-groups.js), each contact unfolding its actions.
function phoneContactsTab(ctx) {
  const { app, renderShell, startCall } = ctx;
  Object.assign(ctx, { renderContacts });

    function renderContacts() {
      renderShell(`
        <div class="ios-large-title">
          <span>${t('app.contacts')}</span>
          <button id="phoneContactAdd" class="ios-circle-btn" aria-label="${t('contacts.new')}" title="${t('contacts.new')}">+</button>
        </div>
        <input class="ios-search" id="phoneContactSearch" placeholder="${t('common.search')}" value="${escapeHtml(ctx.contactQuery)}">
        ${contactsViewTabs()}
        <div class="ios-list card-list" id="phoneContactList"></div>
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
      const rowHtml = (contact) => {
        const open = String(ctx.openContact) === String(contact.id);
        return `
          <div class="contact-item${open ? ' is-open' : ''}">
            <button class="ios-row contact-row" data-contact="${escapeHtml(contact.id)}" aria-expanded="${open}">
              ${contactAvatar(contact)}
              <span class="ios-row-main"><strong>${escapeHtml(contact.name)}</strong><small>${escapeHtml(contact.number)}</small></span>
              <span class="row-more" aria-hidden="true"><i></i><i></i><i></i></span>
            </button>
            ${open ? actionsOf(contact) : ''}
          </div>`;
      };
      const panel = app.querySelector('#phonePanel');
      const refresh = async () => {
        await ctx.loadData();
        if (app.isConnected && phoneTab === 'contacts') ctx.render();
      };

      function drawList() {
        const query = ctx.contactQuery.toLowerCase().trim();
        if (contactsGrouped()) {
          list.innerHTML = contactGroupsHtml(ctx.contacts, ctx.groups, query, rowHtml);
          wireContactGroups(list, panel, () => ctx, refresh);
        } else {
          list.innerHTML = ctx.contacts.filter(contact => contactMatches(contact, query)).sort(contactsByName).map(rowHtml).join('') || (query
            ? emptyState({ glyph: 'search', title: t('common.noResults'), subtitle: t('common.noResultsHint'), compact: true })
            : emptyState({ glyph: 'person', title: t('contacts.none'), subtitle: t('contacts.noneHint'), compact: true }));
        }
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

      // The Contacts app's own editor (apps/contacts/02-editor.js), opened here.
      // The search is cleared on saving, or it could hide the new contact.
      app.querySelector('#phoneContactAdd').onclick = () => {
        const editor = {
          root: app, panel, avatar: contactAvatar, shrinkAvatar: shrinkContactAvatar, groups: ctx.groups,
          refresh: () => { ctx.contactQuery = ''; return refresh(); }
        };
        contactsEditor(editor);
        editor.showEditor();
      };

      wireContactsView(app, drawList);
      app.querySelector('#phoneContactSearch').oninput = (event) => {
        ctx.contactQuery = event.target.value;
        drawList();
      };
      drawList();
    }
}
