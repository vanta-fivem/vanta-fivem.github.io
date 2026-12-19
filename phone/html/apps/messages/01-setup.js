function messagesSetup(ctx) {
  const { root, Phone } = ctx;
  Object.assign(ctx, { ownSimId, clean, displayName, otherNumber, previewOf, isUnread, markThreadRead, openPhoto, drawSpecial, composeReady, popNewest });
    ctx.contacts = [];
    ctx.messages = [];
    ctx.groups = [];
    activeSmsNumber = PhoneIntents.smsTo || activeSmsNumber || '';
    PhoneIntents.smsTo = '';

    root.innerHTML = `
      <div class="ios-app messages-app">
        <div id="messagesRoot"></div>
        <div id="messagesPanel"></div>
      </div>
    `;

    const holder = root.querySelector('#messagesRoot');
    const panel = root.querySelector('#messagesPanel');

    function ownSimId() {
      return Number(Phone.state.sim?.sim_id || 0);
    }

    function clean(number) {
      return String(number || '').replace(/\s+/g, '');
    }

    function contactByNumber(number) {
      const target = clean(number);
      return ctx.contacts.find(contact => clean(contact.number) === target);
    }

    function displayName(number) {
      const contact = contactByNumber(number);
      return contact ? contact.name : number || t('messages.new');
    }

    function otherNumber(message) {
      const mine = Number(message.from_sim) === ownSimId();
      return mine ? (message.to_number || message.to || '') : (message.from_number || message.from || '');
    }

    function previewOf(message) {
      if (message.type === 'location') return t('messages.location');
      if (message.type === 'image') return t('messages.photo');
      if (message.type === 'flux') return t('messages.fluxPost');
      return String(message.content || '').replace(/\s+/g, ' ').trim();
    }

    function isUnread(message) {
      return Number(message.to_sim) === ownSimId() && !(message.read === true || Number(message.read) === 1);
    }

    // Opening a conversation reads it.
    function markThreadRead(number) {
      const unread = ctx.messages.filter(message => isUnread(message) && clean(otherNumber(message)) === clean(number));
      if (!unread.length) return;
      unread.forEach(message => { message.read = 1; });
      nuiRequest('messages:read', { number }, { quiet: true }).then(refreshBadges);
    }

    // A photo, full screen, with a way to keep it.
    async function openPhoto(id, kind = 'messages') {
      presentSheet(panel, () => {
        panel.innerHTML = `
          <div class="ios-sheet sms-photo">
            <div class="ios-sheet__bar"></div>
            <div class="sms-photo__stage"><span class="sms-photo__loading">${t('common.loading')}</span></div>
            <div class="sms-photo__actions">
              <button id="photoSave" class="ios-btn" disabled>${t('messages.savePhoto')}</button>
              <button id="photoClose" class="ios-btn primary">${t('common.close')}</button>
            </div>
          </div>
        `;
        panel.querySelector('#photoClose').onclick = () => dismissSheet(panel);
      });

      const [full, thumb] = await Promise.all([
        nuiRequest(`${kind}:media`, { id, full: true }),
        loadSmsThumb(id, kind)
      ]);
      const stage = panel.querySelector('.sms-photo__stage');
      const image = full.ok && full.data ? String(full.data.image || '') : '';
      if (!stage) return;
      if (!image.startsWith('data:image/')) {
        stage.innerHTML = `<span class="sms-photo__loading">${t('messages.photoUnavailable')}</span>`;
        return;
      }

      const img = new Image();
      img.alt = t('messages.photo');
      img.src = image;
      stage.innerHTML = '';
      stage.appendChild(img);

      const save = panel.querySelector('#photoSave');
      save.disabled = false;
      save.onclick = async () => {
        save.disabled = true;
        // A photo kept by a photo host is a link: the server fetches it first.
        let full = image;
        if (/^https:\/\//.test(full)) {
          const fetched = await nuiRequest('gallery:import', { url: full });
          if (!fetched.ok || !fetched.data) { save.disabled = false; return; }
          full = fetched.data.image;
        }
        const res = await trackGallerySave(nuiRequest('gallery:add', { image_data: full, thumb_data: thumb || full, filter: 'normal' }));
        if (res.ok) {
          save.textContent = t('messages.saved');
          push(t('app.gallery'), t('messages.savedToGallery'));
        } else {
          save.disabled = false;
        }
      };
    }

    // A shared position deserves a card you can tap, not the words
    // "Position GPS" sitting in a bubble. A photo is drawn as itself, fetched
    // once its bubble exists, and opens full screen. kind: 'messages' or
    // 'groups', where the photo is asked for.
    function drawSpecial(entry, bubble, kind) {
      if (entry.kind === 'image') {
        bubble.innerHTML = `<button class="bubble-photo" aria-label="${t('messages.openPhoto')}"><span class="bubble-photo__wait"></span></button>`;
        const button = bubble.querySelector('.bubble-photo');
        button.onclick = () => openPhoto(entry.id, kind);
        loadSmsThumb(entry.id, kind).then(src => {
          if (!src || !button.isConnected) return;
          const scroller = button.closest('.conversation-body');
          const img = new Image();
          img.alt = t('messages.photo');
          // Someone reading the latest messages stays on them as the
          // photo takes its real height; someone scrolled back is left be.
          img.onload = () => {
            if (scroller && scroller.isConnected && !scroller.dataset.readingBack) scroller.scrollTop = scroller.scrollHeight;
          };
          img.src = src;
          button.innerHTML = '';
          button.appendChild(img);
        });
        return;
      }
      // A Flux post sent by text: a card that opens it in Flux. What it
      // says was written by the server, from the post.
      if (entry.kind === 'flux') {
        const card = parseJson(entry.payload.content, {});
        bubble.innerHTML = `
          <button class="bubble-flux" aria-label="${t('messages.openFlux')}">
            <span class="bubble-flux__app"><svg class="i" viewBox="0 0 24 24"><use href="#icon-flux"></use></svg>${t('app.flux')}</span>
            <span class="bubble-flux__who"><strong>${escapeHtml(card.name || '')}</strong>${card.verified ? '<svg class="i bubble-flux__badge" viewBox="0 0 24 24"><use href="#icon-bx-verified"></use></svg>' : ''}<small>@${escapeHtml(card.handle || '')}</small></span>
            ${card.text ? `<span class="bubble-flux__text">${escapeHtml(card.text)}</span>` : ''}
            ${Number(card.photos) ? `<small class="bubble-flux__photos">${Number(card.photos)} photo${Number(card.photos) > 1 ? 's' : ''}</small>` : ''}
          </button>
        `;
        bubble.querySelector('.bubble-flux').onclick = () => {
          PhoneIntents.fluxPost = String(Number(card.id) || '');
          openApp('flux');
        };
        return;
      }
      // The place on the real map, and Maps opens on it - where the route
      // can be set and the place kept.
      const spot = parseJson(entry.payload.content, {});
      const known = Number.isFinite(Number(spot.x)) && Number.isFinite(Number(spot.y));
      bubble.innerHTML = `
        <div class="bubble-card">
          <div class="bubble-card__map" ${known ? `style="${gtaTileStyle(spot.x, spot.y, 6, 230, 120)}"` : ''}><svg class="i bubble-card__pin" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-pin"></use></svg></div>
          <div class="bubble-card__body">
            <strong>${t('messages.location')}</strong>
            <small>${t('messages.locationTap')}</small>
          </div>
        </div>
      `;
      bubble.onclick = () => {
        if (!known) return;
        PhoneIntents.mapPoint = { x: Number(spot.x), y: Number(spot.y), name: t('maps.shared') };
        openApp('maps');
      };
    }

    // The send arrow lights up once there is something to send (64-messages.css).
    function composeReady(view) {
      const box = view.querySelector('#smsText');
      const bar = view.querySelector('.message-compose');
      if (!box || !bar) return;
      const sync = () => bar.classList.toggle('is-ready', box.value.trim() !== '');
      box.addEventListener('input', sync);
      sync();
    }

    // A message that just came in or went out pops in; the rest stay put.
    // key: the conversation, so opening another one animates nothing.
    let newest = { key: '', id: 0 };
    function popNewest(body, key, id) {
      if (newest.key === key && Number(id) > Number(newest.id)) {
        const rows = body.querySelectorAll('.chat-row');
        if (rows.length) rows[rows.length - 1].classList.add('is-new');
      }
      newest = { key, id };
    }

  Object.assign(ctx, { holder, panel });
}
