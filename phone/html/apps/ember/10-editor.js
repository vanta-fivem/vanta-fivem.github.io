/* Creating or editing a profile: six photo slots from the gallery (touch one
   to move or remove it), name, age, bio, interests, what I am looking for,
   and the details a card shows. */

function emberEditor(ctx) {
  ctx.openEditor = openEditor;

  // A gallery photo, shrunk the way the cards show it: 720px for the card,
  // 200px for the lists. The server takes nothing bigger.
  async function shrink(galleryId) {
    const res = await nuiRequest('gallery:get', { id: galleryId, data: true }, { quiet: true });
    if (!res.ok) throw new Error(res.error || t('ember.photoNotFound'));
    const prepared = await prepareShot(res.data.image_data, 'normal', { maxSize: 720, quality: 0.82, maxBytes: 200000, thumbSize: 200 });
    if (!String(prepared.full).startsWith('data:image/jpeg')) throw new Error(t('ember.photoUnreadable'));
    return { image: prepared.full, thumb: prepared.thumb };
  }

  function openEditor({ create = false } = {}) {
    const me = (!create && Ember.me && Ember.me.active) || { photos: [], interests: [], gender: 'other' };
    const photos = skList(me.photos).map(id => ({ id }));
    const picked = new Set(skList(me.interests));
    const form = { looking: me.looking || '', gender: me.gender || 'other' };
    let dirty = false;
    let photosChanged = false;
    let saved = !create;

    ctx.openLayer((layer, entry) => {
      layer.innerHTML = `
        <div class="sk-editor">
          <header class="sk-bar">
            <button class="sk-bar__btn" data-act="cancel" aria-label="${t('common.cancel')}">${skIcon('chevron-left')}</button>
            <strong>${t(create ? 'ember.createProfile' : 'ember.editProfile')}</strong>
            <button class="sk-bar__done" data-act="save">${create ? t('ember.create') : 'OK'}</button>
          </header>
          <div class="sk-editor__scroll">
            <section class="sk-edit">
              <h2>${t('ember.photos')}</h2>
              <p class="sk-hint">${t('ember.photosHint', { n: SK_MAX_PHOTOS })}</p>
              <div class="sk-slots"></div>
            </section>
            <section class="sk-edit sk-edit--row">
              <label class="sk-field"><span>${t('ember.field.firstName')}</span><input data-f="name" maxlength="30" value="${escapeHtml(me.name || '')}" placeholder="${t('ember.field.firstNameHint')}"></label>
              <label class="sk-field sk-field--age"><span>${t('ember.field.age')}</span><input data-f="age" type="number" min="18" max="99" value="${escapeHtml(me.age || '')}" placeholder="18"></label>
            </section>
            <section class="sk-edit">
              <label class="sk-field"><span>${t('ember.about')} <em class="sk-count"></em></span><textarea data-f="bio" rows="4" maxlength="${SK_MAX_BIO}" placeholder="${t('ember.field.bioHint')}">${escapeHtml(me.bio || '')}</textarea></label>
            </section>
            <section class="sk-edit">
              <h2>${t('ember.interests')} <em class="sk-picked"></em></h2>
              <div class="sk-chips sk-chips--pick">${Object.entries(SK_INTERESTS).map(([key, label]) => `<button type="button" class="sk-chip" data-interest="${key}" aria-pressed="false">${escapeHtml(label)}</button>`).join('')}</div>
            </section>
            <section class="sk-edit">
              <h2>${t('ember.lookingFor')}</h2>
              <div class="sk-options">${Object.entries(SK_LOOKING).map(([key, label]) => `<button type="button" class="sk-option" data-looking="${key}" aria-pressed="false">${escapeHtml(label)}</button>`).join('')}</div>
            </section>
            <section class="sk-edit">
              <h2>${t('ember.iAm')}</h2>
              <div class="sk-segment">${Object.entries(SK_GENDER).map(([key, label]) => `<button type="button" data-gender="${key}" aria-pressed="false">${label}</button>`).join('')}</div>
            </section>
            <section class="sk-edit">
              <h2>${t('ember.details')}</h2>
              <label class="sk-field"><span>${t('ember.field.job')}</span><input data-f="job" maxlength="40" value="${escapeHtml(me.job || '')}" placeholder="${t('ember.field.jobHint')}"></label>
              <label class="sk-field"><span>${t('ember.field.height')}</span><input data-f="height" type="number" min="120" max="230" value="${escapeHtml(me.height || '')}" placeholder="175"></label>
              <label class="sk-field"><span>${t('ember.field.sign')}</span><select data-f="zodiac"><option value="">-</option>${Object.entries(SK_ZODIAC).map(([key, label]) => `<option value="${key}" ${me.zodiac === key ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
            </section>
            <p class="sk-editor__error" role="alert"></p>
          </div>
          <div class="sk-editor__picker"></div>
        </div>
      `;

      const field = (name) => layer.querySelector(`[data-f="${name}"]`);
      const slots = layer.querySelector('.sk-slots');
      const picker = layer.querySelector('.sk-editor__picker');
      const error = layer.querySelector('.sk-editor__error');
      const save = layer.querySelector('[data-act="save"]');

      function paintSlots() {
        slots.innerHTML = Array.from({ length: SK_MAX_PHOTOS }, (_, i) => {
          const photo = photos[i];
          if (!photo) return `<button type="button" class="sk-slot" data-slot="${i}" aria-label="${t('ember.addPhoto')}">${skIcon('sk-plus')}</button>`;
          const pic = photo.id ? `data-pic="${Number(photo.id)}" data-size="thumb"` : `style="background-image:url('${skSafeImage(photo.thumb)}')"`;
          return `<button type="button" class="sk-slot is-filled" data-slot="${i}" aria-label="${t('ember.photoN', { n: i + 1 })}"><span class="sk-slot__img" ${pic}></span>${i === 0 ? `<span class="sk-slot__main">${t('ember.main')}</span>` : ''}</button>`;
        }).join('');
        skHydrate(slots);
      }

      function paintChoices() {
        layer.querySelectorAll('[data-interest]').forEach(chip => {
          const on = picked.has(chip.dataset.interest);
          chip.classList.toggle('is-on', on);
          chip.setAttribute('aria-pressed', String(on));
        });
        layer.querySelector('.sk-picked').textContent = `${picked.size}/5`;
        layer.querySelectorAll('[data-looking]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.looking === form.looking)));
        layer.querySelectorAll('[data-gender]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.gender === form.gender)));
        layer.querySelector('.sk-count').textContent = `${field('bio').value.length}/${SK_MAX_BIO}`;
      }

      async function slotMenu(i) {
        if (!photos[i]) {
          return pickPhotoFromGallery(picker, async (thumb, row) => {
            try {
              photos.push(await shrink(row.id));
              photosChanged = dirty = true;
              paintSlots();
            } catch (err) {
              ctx.toast(err.message);
            }
          });
        }
        const options = [];
        if (i > 0) options.push(['first', t('ember.makeMain')], ['left', t('ember.moveBefore')]);
        if (i < photos.length - 1) options.push(['right', t('ember.moveAfter')]);
        options.push(['remove', t('ember.removePhoto'), 'danger']);
        const choice = await ctx.choose(t('ember.photoN', { n: i + 1 }), options);
        if (!choice) return;
        const [photo] = photos.splice(i, 1);
        if (choice === 'first') photos.unshift(photo);
        if (choice === 'left') photos.splice(i - 1, 0, photo);
        if (choice === 'right') photos.splice(i + 1, 0, photo);
        photosChanged = dirty = true;
        paintSlots();
      }

      layer.addEventListener('input', () => { dirty = true; paintChoices(); });
      layer.addEventListener('click', async (event) => {
        const target = event.target.closest('button');
        if (!target) return;
        const { slot, interest, looking, gender, act } = target.dataset;
        if (slot !== undefined) return slotMenu(Number(slot));
        if (interest) {
          if (picked.has(interest)) picked.delete(interest);
          else if (picked.size >= 5) return ctx.toast(t('ember.maxInterests', { n: 5 }));
          else picked.add(interest);
        }
        if (looking) form.looking = form.looking === looking ? '' : looking;
        if (gender) form.gender = gender;
        if (interest || looking || gender) { dirty = true; paintChoices(); }
        if (act === 'cancel') {
          if (dirty && !await ctx.confirmBox(t('ember.leaveConfirm'), t('ember.leaveText'), t('ember.leave'))) return;
          ctx.closeLayer(entry);
        }
        if (act === 'save') submit();
      });

      async function submit() {
        const fields = {
          name: field('name').value.trim(), age: Number(field('age').value), bio: field('bio').value.trim(),
          job: field('job').value.trim(), height: Number(field('height').value) || 0, zodiac: field('zodiac').value,
          interests: [...picked], looking: form.looking, gender: form.gender
        };
        if (!fields.name) return fail(t('ember.needName'), 'name');
        if (!(fields.age >= 18 && fields.age <= 99)) return fail(t('ember.needAge'), 'age');
        save.disabled = true;
        error.textContent = '';
        let res = await ctx.call(saved ? 'ember:save' : 'ember:create', fields);
        // Created once only, even if the photos fail and "Creer" is pressed again.
        if (res.ok && !saved) {
          saved = true;
          ctx.setMe(res.data);
          photosChanged = photos.length > 0;
        }
        if (res.ok && photosChanged) {
          res = await ctx.call('ember:photos', { photos: photos.map(photo => (photo.id ? photo.id : { image: photo.image, thumb: photo.thumb })) });
          if (res.ok) photosChanged = false;
        }
        save.disabled = false;
        if (!res.ok) return fail(res.error || t('common.saveFailed'));
        ctx.setMe(res.data);
        ctx.closeAllLayers();
        if (create) ctx.loadMe('home');
        else ctx.refreshPage();
        ctx.toast(create ? t('ember.welcomeName', { name: fields.name }) : t('ember.saved'));
      }

      function fail(text, name) {
        error.textContent = text;
        if (name) field(name).focus();
      }

      paintSlots();
      paintChoices();
    });
  }
}
