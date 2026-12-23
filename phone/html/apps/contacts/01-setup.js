// Shared with the Phone app, whose Contacts tab opens the same editor.
function contactInitials(name) {
  return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?';
}

function contactAvatar(contact, large = false) {
  if (contact.avatar) {
    return `<span class="contact-avatar ${large ? 'large' : ''}" style="background-image:url('${escapeHtml(contact.avatar)}')"></span>`;
  }
  return `<span class="contact-avatar ${large ? 'large' : ''}">${escapeHtml(contactInitials(contact.name))}</span>`;
}

// A contact's photo comes from the gallery, shrunk to the size an avatar
// is drawn at: the list carries every avatar each time it loads, and a
// gallery thumbnail is ten times what a 92px circle needs.
function shrinkContactAvatar(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const side = Math.min(img.width, img.height);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => resolve('');
    img.src = src;
  });
}

function contactsSetup(ctx) {
  const { root } = ctx;
  Object.assign(ctx, { letterOf, avatar: contactAvatar, shrinkAvatar: shrinkContactAvatar });
    ctx.contacts = [];
    ctx.groups = [];
    // The list and a contact's card take turns in the holder (renderView).
    // The index and the sheets stay beside it: they are laid out against the
    // screen, which a view sliding in would stand in for while it moves.
    root.innerHTML = `
      <div class="ios-app contacts-app">
        <div id="contactsHolder" class="contacts-holder"></div>
        <div id="contactsIndex" class="contacts-index"></div>
        <div id="contactPanel"></div>
        <div id="contactPickPanel"></div>
      </div>
    `;

    // The list screen is built once and kept while a card is shown: coming
    // back puts the same nodes in again, the search as it was typed.
    const listScreen = document.createElement('div');
    listScreen.className = 'contacts-list-screen';
    listScreen.innerHTML = `
      <div class="ios-large-title">
        <span>${t('app.contacts')}</span>
        <span class="ios-title-actions">
          <button id="contactMine" class="ios-circle-btn subtle" aria-label="${t('contacts.shareMine')}" title="${t('contacts.shareMineAirdrop')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-share"></use></svg></button>
          <button id="contactAdd" class="ios-circle-btn" aria-label="${t('contacts.new')}">+</button>
        </span>
      </div>
      <input id="contactSearch" class="ios-search" placeholder="${t('common.search')}">
      ${contactsViewTabs()}
      <div id="contactsList" class="ios-list card-list"></div>
    `;

    const app = root.querySelector('.contacts-app');
    const holder = root.querySelector('#contactsHolder');
    const list = listScreen.querySelector('#contactsList');
    const indexEl = root.querySelector('#contactsIndex');
    const panel = root.querySelector('#contactPanel');
    const search = listScreen.querySelector('#contactSearch');
    const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

    function letterOf(name) {
      const letter = String(name || '').trim().charAt(0).toUpperCase();
      return ALPHABET.includes(letter) ? letter : '#';
    }

  Object.assign(ctx, { app, holder, listScreen, list, indexEl, panel, search, ALPHABET });
}
