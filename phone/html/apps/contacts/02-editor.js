function contactsEditor(ctx) {
  const { panel, avatar, shrinkAvatar, root } = ctx;
  Object.assign(ctx, { showEditor, isFavorite });
    function showEditor(contact = {}) {
      let photo = contact.avatar || '';
      presentSheet(panel, () => {
      panel.innerHTML = `
        <div class="ios-sheet">
          <div class="ios-sheet__bar"></div>
          <div class="ios-large-title compact">${contact.id ? t('contacts.edit') : t('contacts.new')}</div>
          <div class="contact-photo-field">
            <span id="editAvatarPreview"></span>
            <button id="editAvatarPick" class="ios-btn">${t('photo.pick')}</button>
            <button id="editAvatarClear" class="ios-btn">${t('common.remove')}</button>
          </div>
          <input id="editName" class="input" placeholder="${t('contacts.name')}" maxlength="80" value="${escapeHtml(contact.name || '')}">
          <input id="editNumber" class="input" placeholder="${numberExample()}" maxlength="16" value="${escapeHtml(contact.number || '')}">
          <div class="row">
            <button id="saveContact" class="ios-btn primary">${t('common.save')}</button>
            <button id="cancelContact" class="ios-btn">${t('common.cancel')}</button>
          </div>
        </div>
      `;

      function drawPhoto() {
        const name = panel.querySelector('#editName')?.value || contact.name || '';
        panel.querySelector('#editAvatarPreview').innerHTML = avatar({ name, avatar: photo });
        panel.querySelector('#editAvatarClear').hidden = !photo;
      }
      drawPhoto();

      panel.querySelector('#editAvatarPick').onclick = () => {
        // A panel of its own, over the editor rather than in place of it.
        pickPhotoFromGallery(root.querySelector('#contactPickPanel'), async (thumb) => {
          photo = await shrinkAvatar(thumb);
          drawPhoto();
        });
      };
      panel.querySelector('#editAvatarClear').onclick = () => {
        photo = '';
        drawPhoto();
      };

      panel.querySelector('#cancelContact').onclick = () => dismissSheet(panel);
      panel.querySelector('#saveContact').onclick = async () => {
        const payload = {
          id: contact.id,
          name: panel.querySelector('#editName').value.trim(),
          number: panel.querySelector('#editNumber').value.trim(),
          avatar: photo
        };
        const saved = await nuiRequest('contacts:save', payload);
        if (saved.ok) {
          dismissSheet(panel);
          await ctx.refresh();
        }
      };
      });
    }

    function isFavorite(contact) {
      return contact.favorite === true || Number(contact.favorite) === 1;
    }

}
