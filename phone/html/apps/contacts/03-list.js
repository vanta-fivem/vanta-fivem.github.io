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

    function renderList() {
      const query = search.value.toLowerCase().trim();
      const filtered = ctx.contacts
        .filter(contact => !query || `${contact.name} ${contact.number}`.toLowerCase().includes(query))
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), I18n.lang));

      list.innerHTML = '';
      indexEl.classList.toggle('hidden', !!query);
      if (!filtered.length) {
        list.innerHTML = emptyState({ glyph: 'person', title: t('contacts.none'), subtitle: t('contacts.noneHint'), compact: true });
        return;
      }

      const availableLetters = new Set();
      let lastLetter = null;
      filtered.forEach(contact => {
        const letter = letterOf(contact.name);
        if (letter !== lastLetter) {
          lastLetter = letter;
          availableLetters.add(letter);
          const header = document.createElement('div');
          header.className = 'ios-list-section';
          header.dataset.section = letter;
          header.textContent = letter;
          list.appendChild(header);
        }

        const row = document.createElement('button');
        row.className = 'ios-row contact-row';
        row.innerHTML = `
          ${avatar(contact)}
          <span class="ios-row-main">
            <strong>${escapeHtml(contact.name)}</strong>
            <small>${escapeHtml(contact.number)}</small>
          </span>
          ${isFavorite(contact) ? `<svg class="i contact-row__star" viewBox="0 0 24 24" aria-label="${t('contacts.favorite')}"><use href="#icon-star"></use></svg>` : ''}
          <span class="ios-chevron">&gt;</span>
        `;
        row.onclick = () => showCard(contact, 'forward');
        list.appendChild(row);
      });

      if (!query) renderIndex(availableLetters);
    }

    async function refresh() {
      const res = await nuiRequest('contacts:list');
      ctx.contacts = res.ok ? (res.data || []) : [];
      renderList();
      // A card on screen follows: the contact as it now is, or the list if
      // it is gone.
      ctx.redrawCard();
    }

    listScreen.querySelector('#contactAdd').onclick = () => showEditor();
    listScreen.querySelector('#contactMine').onclick = () => openAirdropSheet(panel, { mine: true });
    search.oninput = renderList;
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
