// Listing photos already fetched, by listing id (loadThumbs, main/07-photos.js).
const marketPhotos = new Map();
const MARKET_CAR_ICON = '<svg class="i" viewBox="0 0 24 24"><use href="#icon-car"></use></svg>';

registerPhoneApp('market', {
  icon: 'car',
  async render(root) {
    root.innerHTML = `
      <div class="ios-app market-app">
        <div class="ios-large-title">
          <span>${t('app.market')}</span>
          <button id="mNew" class="ios-circle-btn" aria-label="${t('market.new')}">+</button>
        </div>
        <div id="marketBody"></div>
        <div id="marketPanel"></div>
        <div id="marketPickerPanel"></div>
      </div>
    `;

    const body = root.querySelector('#marketBody');
    const panel = root.querySelector('#marketPanel');
    // Separate layer so picking a photo doesn't wipe the form underneath.
    const pickerPanel = root.querySelector('#marketPickerPanel');

    // The listings come without their photos, which follow six at a time:
    // a full Market opens as fast as an empty one.
    async function refresh() {
      const res = await nuiRequest('market:list');
      const ads = res.ok && Array.isArray(res.data) ? res.data : [];
      const photoSlots = new Map();

      const view = renderView(body, (view) => {
        if (!ads.length) {
          view.innerHTML = `
            <div class="ios-empty tall">
              <svg class="i empty-glyph" viewBox="0 0 24 24"><use href="#icon-car"></use></svg>
              <strong>${t('market.none')}</strong>
              <span>${t('market.noneHint')}</span>
            </div>
          `;
          return;
        }

        view.innerHTML = '<div class="listing-grid"></div>';
        const grid = view.querySelector('.listing-grid');

        ads.forEach(ad => {
          const card = document.createElement('article');
          card.className = 'listing';
          card.innerHTML = `
            <div class="listing__photo${ad.has_photo ? ' is-loading' : ''}">${ad.has_photo ? '' : MARKET_CAR_ICON}</div>
            <div class="listing__body">
              <div class="listing__head">
                <strong>${escapeHtml(ad.model)}</strong>
                <span class="listing__price">$${Number(ad.price || 0).toLocaleString(dateLocale())}</span>
              </div>
              ${ad.plate ? `<span class="listing__plate">${escapeHtml(ad.plate)}</span>` : ''}
              ${ad.description ? `<p>${escapeHtml(ad.description)}</p>` : ''}
              <div class="listing__actions">
                ${ad.mine
                  ? `<button class="ios-btn danger" data-action="delete">${t('market.removeMine')}</button>`
                  : `<button class="ios-btn primary" data-action="sms">${t('market.contact')}</button>`}
              </div>
            </div>
          `;
          if (ad.has_photo) photoSlots.set(ad.id, card.querySelector('.listing__photo'));

          const contact = card.querySelector('[data-action="sms"]');
          if (contact) contact.onclick = () => openMessagesTo(ad.number || '');

          const remove = card.querySelector('[data-action="delete"]');
          if (remove) {
            remove.onclick = async () => {
              remove.disabled = true;
              const deleted = await nuiRequest('market:delete', { id: ad.id });
              if (deleted.ok) await refresh();
              else remove.disabled = false;
            };
          }

          grid.appendChild(card);
        });
      });

      loadThumbs('market:photos', marketPhotos, [...photoSlots.keys()], (id, thumb) => {
        const slot = photoSlots.get(id);
        slot.classList.remove('is-loading');
        if (thumb) slot.style.backgroundImage = `url("${thumb}")`;
        else slot.innerHTML = MARKET_CAR_ICON;
      }, () => !!view && view.isConnected);
    }

    function openNewListing() {
      let photo = '';

      presentSheet(panel, (host) => {
        host.innerHTML = `
          <div class="ios-sheet ember-sheet">
            <div class="ios-sheet__bar"></div>
            <div class="ember-sheet__head">
              <strong>${t('market.new')}</strong>
              <button id="mClose" class="ember-sheet__close" aria-label="${t('common.close')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-close"></use></svg></button>
            </div>
            <div class="ember-form">
              <label class="ember-field"><span>${t('market.model')}</span><input id="mModel" maxlength="64" placeholder="Sultan RS"></label>
              <label class="ember-field"><span>${t('market.plate')}</span><input id="mPlate" maxlength="16" placeholder="ABC 123"></label>
              <label class="ember-field"><span>${t('market.price')}</span><input id="mPrice" type="number" min="1" max="100000000" step="1" inputmode="numeric" placeholder="25000"></label>
              <div class="ember-field">
                <span>${t('market.photo')}</span>
                <div class="market-photo">
                  <button type="button" id="mPhotoPick" class="market-photo__pick" aria-label="${t('market.pickPhoto')}">
                    <svg class="i" viewBox="0 0 24 24"><use href="#icon-gallery"></use></svg>
                    <span>${t('market.pickPhotoShort')}</span>
                  </button>
                  <button type="button" id="mPhotoRemove" class="ios-btn hidden">${t('common.remove')}</button>
                </div>
              </div>
              <label class="ember-field"><span>${t('market.description')}</span><textarea id="mDesc" rows="3" maxlength="500" placeholder="${t('market.descriptionPlaceholder')}"></textarea></label>
            </div>
            <button id="mPost" class="ios-btn primary wide">${t('market.publish')}</button>
          </div>
        `;

        const pick = host.querySelector('#mPhotoPick');
        const removePhoto = host.querySelector('#mPhotoRemove');
        const post = host.querySelector('#mPost');

        function showPhoto() {
          pick.classList.toggle('has-photo', !!photo);
          pick.style.backgroundImage = photo ? `url("${photo}")` : '';
          pick.setAttribute('aria-label', photo ? t('market.changePhoto') : t('market.pickPhoto'));
          removePhoto.classList.toggle('hidden', !photo);
        }

        host.querySelector('#mClose').onclick = () => dismissSheet(panel);

        // From the gallery only, shrunk for a card (720px at most, ~100 KB):
        // a web link would have been fetched by every player opening Market.
        pick.onclick = () => pickPhotoFromGallery(pickerPanel, async (thumb) => {
          pick.setAttribute('aria-busy', 'true');
          const shot = await prepareShot(thumb, 'normal', { maxSize: 720, quality: 0.8, maxBytes: 110000, thumbSize: 32 });
          pick.removeAttribute('aria-busy');
          if (!String(shot.full).startsWith('data:image/jpeg')) {
            push(t('common.error'), t('market.error.photo'));
            return;
          }
          photo = shot.full;
          showPhoto();
        });
        removePhoto.onclick = () => { photo = ''; showPhoto(); };

        // Held while it is sent: a second tap does not post it twice.
        post.onclick = async () => {
          post.disabled = true;
          post.textContent = t('market.publishing');
          const posted = await nuiRequest('market:post', {
            model: host.querySelector('#mModel').value,
            plate: host.querySelector('#mPlate').value,
            price: host.querySelector('#mPrice').value,
            description: host.querySelector('#mDesc').value,
            photo
          });
          post.disabled = false;
          post.textContent = t('market.publish');
          if (!posted.ok) return;
          dismissSheet(panel);
          push(t('app.market'), t('market.published'));
          await refresh();
        };
      });
    }

    root.querySelector('#mNew').onclick = openNewListing;
    await refresh();
  }
});
