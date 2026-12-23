function contactsEditor(ctx) {
  const { panel, avatar, shrinkAvatar, root } = ctx;
  Object.assign(ctx, { showEditor, isFavorite });
    function showEditor(contact = {}) {
      let photo = contact.avatar || '';
      const groups = ctx.groups || [];
      let groupId = Number(contact.group_id) || 0;
      presentSheet(panel, () => {
      panel.innerHTML = sheetHtml('contact', {
        title: contact.id ? t('contacts.editTitle') : t('contacts.new'),
        sub: contact.id ? (contact.name || '') : t('contacts.sheetHint'),
        body: `
          <div class="edit-photo">
            <button type="button" id="editAvatarPick" class="edit-photo__pick" aria-label="${t('photo.pick')}">
              <span id="editAvatarPreview"></span>
              <span class="edit-photo__badge">${sheetIcon('camera')}</span>
            </button>
            <button type="button" id="editAvatarClear" class="edit-photo__clear">${t('contacts.removePhoto')}</button>
          </div>
          <div class="sheet-group">
            <label class="sheet-row">${sheetIcon('person')}<span>${t('contacts.name')}<input id="editName" maxlength="80" value="${escapeHtml(contact.name || '')}"></span></label>
            <label class="sheet-row">${sheetIcon('phone')}<span>${t('contacts.number')}<input id="editNumber" placeholder="${numberExample()}" maxlength="16" value="${escapeHtml(contact.number || '')}"></span></label>
          </div>
          ${groups.length ? `
            <div class="edit-groups" role="radiogroup" aria-label="${t('contacts.viewGroups')}">
              ${[{ id: 0, name: t('contacts.noGroup') }, ...groups].map(group => `<button type="button" role="radio" data-group="${Number(group.id)}" aria-checked="${Number(group.id) === groupId}" style="--group:${group.id ? groupColors(group.color)[0] : 'var(--ios-faint)'}">${escapeHtml(group.name)}</button>`).join('')}
            </div>` : ''}
          <button id="saveContact" class="sheet-go">${t('common.save')}</button>`
      });

      function drawPhoto() {
        const name = panel.querySelector('#editName')?.value || contact.name || '';
        panel.querySelector('#editAvatarPreview').innerHTML = avatar({ name, avatar: photo }, true);
        panel.querySelector('#editAvatarClear').hidden = !photo;
      }
      drawPhoto();
      // The initial on the disc follows the name being typed.
      panel.querySelector('#editName').oninput = drawPhoto;

      panel.querySelectorAll('[data-group]').forEach(chip => {
        chip.onclick = () => {
          groupId = Number(chip.dataset.group);
          panel.querySelectorAll('[data-group]').forEach(other => other.setAttribute('aria-checked', String(other === chip)));
          panel.querySelector('.ios-sheet').classList.add('is-touched');
        };
      });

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

      panel.querySelector('#saveContact').onclick = async () => {
        const payload = {
          id: contact.id,
          name: panel.querySelector('#editName').value.trim(),
          number: panel.querySelector('#editNumber').value.trim(),
          avatar: photo,
          group: groupId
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
