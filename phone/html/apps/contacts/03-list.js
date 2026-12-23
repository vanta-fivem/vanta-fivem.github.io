async function contactsList(ctx) {
  const { list, listScreen, indexEl, panel, search, ALPHABET, letterOf, avatar, showEditor, isFavorite, showCard, showList } = ctx;
  Object.assign(ctx, { renderList, refresh });
    function renderIndex(availableLetters) {
      indexEl.innerHTML = ALPHABET.map(letter => `<button data-letter="${letter}" ${availableLetters.has(letter) ? '' : 'class="dim"'}>${letter}</button>`).join('');
      indexEl.querySelectorAll('button').forEach(button => {
        button.onclick = () => {
          const section = list.querySelector(`[data-section="${button.dataset.letter}"]`);
          if (section) section.scrollIntoView({ block: 'start', behavior: 'smooth' });
        };
      });
    }

    const rowHtml = (contact) => `
      <button class="ios-row contact-row" data-contact="${escapeHtml(contact.id)}">
        ${avatar(contact)}
        <span class="ios-row-main"><strong>${escapeHtml(contact.name)}</strong><small>${escapeHtml(contact.number)}</small></span>
        ${isFavorite(contact) ? `<svg class="i contact-row__star" viewBox="0 0 24 24" aria-label="${t('contacts.favorite')}"><use href="#icon-star"></use></svg>` : ''}
      </button>`;

    // From A to Z under their letters, the index beside them; or by group
    // (05-groups.js), where the index would mean nothing.
    function renderList() {
      const query = search.value.toLowerCase().trim();
      const filtered = ctx.contacts.filter(contact => contactMatches(contact, query)).sort(contactsByName);
      const grouped = contactsGrouped();
      const letters = new Set(filtered.map(contact => letterOf(contact.name)));
      const withIndex = !grouped && !query && filtered.length > 0;
      indexEl.classList.toggle('hidden', !withIndex);
      list.classList.toggle('contacts-list-room', withIndex);

      if (grouped) {
        list.innerHTML = contactGroupsHtml(ctx.contacts, ctx.groups, query, rowHtml);
        wireContactGroups(list, panel, () => ctx, refresh);
      } else if (!filtered.length) {
        list.innerHTML = emptyState({ glyph: 'person', title: t('contacts.none'), subtitle: t('contacts.noneHint'), compact: true });
      } else {
        list.innerHTML = [...letters].map(letter => `
          <div class="ios-list-section" data-section="${letter}">${letter}</div>
          ${filtered.filter(contact => letterOf(contact.name) === letter).map(rowHtml).join('')}`).join('');
      }

      list.querySelectorAll('[data-contact]').forEach(row => {
        row.onclick = () => showCard(ctx.contacts.find(contact => String(contact.id) === row.dataset.contact), 'forward');
      });
      if (withIndex) renderIndex(letters);
    }

    async function refresh() {
      const [res, groups] = await Promise.all([nuiRequest('contacts:list'), nuiRequest('contacts:groups', {}, { quiet: true })]);
      ctx.contacts = res.ok ? (res.data || []) : [];
      ctx.groups = groups.ok ? (groups.data || []) : [];
      renderList();
      // A card on screen follows: the contact as it now is, or the list if
      // it is gone.
      ctx.redrawCard();
    }

    listScreen.querySelector('#contactAdd').onclick = () => showEditor();
    listScreen.querySelector('#contactMine').onclick = () => openAirdropSheet(panel, { mine: true });
    search.oninput = renderList;
    wireContactsView(listScreen, renderList);
    contactsRefresh = refresh;
    onAppTeardown(() => { contactsRefresh = null; });
    showList();
    await refresh();

    // Opened from a call: straight to that number's card if it is already a
    // contact, or to a new contact with the number filled in.
    if (PhoneIntents.contactNumber) {
      const wanted = PhoneIntents.contactNumber;
      PhoneIntents.contactNumber = '';
      const clean = (number) => String(number || '').replace(/\s+/g, '');
      const existing = ctx.contacts.find(contact => clean(contact.number) === clean(wanted));
      if (existing) showCard(existing);
      else showEditor({ number: wanted });
    }
}
