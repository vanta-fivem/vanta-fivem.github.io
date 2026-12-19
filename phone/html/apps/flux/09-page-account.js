function fluxPageAccount(ctx) {
  const { picker, top, call, makePage, back, subHeader, drawItems } = ctx;
  Object.assign(ctx, { pageBookmarks, pageSettings, pageBlocks, pagePassword, pageEditProfile });
  function pageBookmarks() {
    const page = makePage('bx-page--bookmarks', `
      ${subHeader(t('flux.bookmarks'), `@${escapeHtml((bxMe() || {}).handle || '')}`)}
      <div class="bx-scroll"><div class="bx-feed">${bxLoading()}</div></div>
    `);
    const feed = page.el.querySelector('.bx-feed');
    page.load = async () => {
      const res = await call('flux:bookmarks');
      if (!res.ok) return;
      bxAbsorb(res.data);
      drawItems(feed, res.data.items, bxEmpty(t('flux.noBookmarks'), t('flux.noBookmarksHint')));
    };
    return page;
  }

  function pageSettings() {
    const me = bxMe() || {};
    const page = makePage('bx-page--settings', `
      ${subHeader(t('flux.settings'), `@${escapeHtml(me.handle || '')}`)}
      <div class="bx-scroll">
        <div class="bx-settings">
          <button class="bx-setting" data-act="edit-profile">${bxIcon('bx-user')}<span><strong>${t('flux.editProfile')}</strong><small>${t('flux.editProfileHint')}</small></span></button>
          <button class="bx-setting" data-act="password">${bxIcon('bx-eye')}<span><strong>${t('flux.password')}</strong><small>${t('flux.passwordHint')}</small></span></button>
          <button class="bx-setting" data-act="blocks">${bxIcon('bx-block')}<span><strong>${t('flux.blocks')}</strong><small>${t('flux.blocksHint')}</small></span></button>
          <button class="bx-setting" data-act="accounts">${bxIcon('bx-users')}<span><strong>${t('flux.accounts')}</strong><small>${t('flux.accountsHint')}</small></span></button>
          <button class="bx-setting is-danger" data-act="logout">${bxIcon('bx-logout')}<span><strong>${t('flux.logout')}</strong><small>${escapeHtml(t('flux.logoutHint', { handle: me.handle || '' }))}</small></span></button>
        </div>
      </div>
    `);
    return page;
  }

  function pageBlocks() {
    const page = makePage('bx-page--blocks', `${subHeader('Bloques et masques')}<div class="bx-scroll"><div class="bx-list">${bxLoading()}</div></div>`);
    const list = page.el.querySelector('.bx-list');
    page.load = async () => {
      const res = await call('flux:blocks');
      if (!res.ok) return;
      bxAbsorb(res.data);
      list.innerHTML = bxList(res.data.people).map(person => `
        <div class="bx-person" data-act="profile" data-id="${person.id}">
          ${bxAvatar(person)}
          <div class="bx-person__main"><div class="bx-person__name">${bxName(person)}</div><div class="bx-handle">@${escapeHtml(person.handle)} · ${person.kind === 'mute' ? 'masque' : 'bloque'}</div></div>
          <button class="bx-btn bx-btn--outline bx-btn--sm" data-act="unblock" data-id="${person.id}">${person.kind === 'mute' ? t('flux.unmute') : t('flux.unblock')}</button>
        </div>`).join('') || bxEmpty(t('flux.nobody'), t('flux.nobodyBlocked'));
      bxHydrate(list);
    };
    return page;
  }

  function pagePassword() {
    const page = makePage('bx-page--password', `
      ${subHeader(t('flux.password'))}
      <div class="bx-scroll">
        <form class="bx-form" autocomplete="off">
          <label class="bx-field"><span>${t('flux.currentPassword')}</span><input type="password" name="current" maxlength="64" autocomplete="current-password"></label>
          <label class="bx-field"><span>${t('flux.newPassword')}</span><input type="password" name="next" maxlength="64" autocomplete="new-password"></label>
          <label class="bx-field"><span>${t('flux.confirmPassword')}</span><input type="password" name="confirm" maxlength="64" autocomplete="new-password" data-enter="#bxPasswordSave"></label>
          <p class="bx-form__error" role="alert"></p>
          <button type="button" id="bxPasswordSave" class="bx-btn bx-btn--primary bx-btn--wide">${t('flux.save')}</button>
        </form>
      </div>
    `, { tabbar: false });
    const form = page.el.querySelector('form');
    const error = form.querySelector('.bx-form__error');
    form.querySelector('#bxPasswordSave').onclick = async () => {
      const current = form.current.value;
      const next = form.next.value;
      if (next.length < 4) { error.textContent = t('flux.passwordShort'); return; }
      if (next !== form.confirm.value) { error.textContent = t('flux.passwordMismatch'); return; }
      error.textContent = '';
      const res = await nuiRequest('flux:password', { current, next }, { quiet: true });
      if (!res.ok) { error.textContent = res.error || t('flux.failed'); return; }
      ctx.toast(t('flux.passwordChanged'));
      back();
    };
    return page;
  }

  function pageEditProfile() {
    const me = bxMe() || {};
    const account = { ...(Flux.accounts[me.id] || {}), ...me };
    const page = makePage('bx-page--edit', `
      ${subHeader(t('flux.editProfile'), '', `<button class="bx-btn bx-btn--inverse bx-btn--sm" data-edit="save">${t('flux.save')}</button>`)}
      <div class="bx-scroll">
        <button class="bx-banner is-edit" data-edit="banner" aria-label="${t('flux.changeBanner')}">${bxIcon('bx-camera')}</button>
        <div class="bx-edit__avatar">
          <button data-edit="avatar" aria-label="${t('flux.changeAvatar')}">${bxAvatar(account, 'xl')}<span class="bx-edit__cam">${bxIcon('bx-camera')}</span></button>
        </div>
        <div class="bx-edit__links">
          <button class="bx-textbtn" data-edit="avatar-clear">${t('flux.removeAvatar')}</button>
          <button class="bx-textbtn" data-edit="banner-clear">${t('flux.removeBanner')}</button>
        </div>
        <form class="bx-form" autocomplete="off">
          <label class="bx-field"><span>${t('flux.name')}</span><input name="name" maxlength="50" value="${escapeHtml(account.name || '')}"></label>
          <label class="bx-field"><span>${t('flux.bio')} <em class="bx-counter"></em></span><textarea name="bio" rows="3" maxlength="160">${escapeHtml(account.bio || '')}</textarea></label>
          <p class="bx-form__error" role="alert"></p>
        </form>
      </div>
    `, { tabbar: false });

    const changes = {};
    const form = page.el.querySelector('form');
    const bannerEl = page.el.querySelector('.bx-banner');
    const avatarEl = page.el.querySelector('.bx-edit__avatar .bx-avatar');
    const counter = page.el.querySelector('.bx-counter');

    function drawCounter() {
      counter.textContent = `${[...form.bio.value].length}/160`;
    }
    form.bio.addEventListener('input', drawCounter);
    drawCounter();

    function drawBanner(src) {
      bannerEl.style.backgroundImage = src ? `url('${src}')` : '';
      page.el.querySelector('[data-edit="banner-clear"]').hidden = !src;
    }
    function drawAvatar(src) {
      avatarEl.style.backgroundImage = src ? `url('${src}')` : '';
      avatarEl.classList.toggle('has-photo', !!src);
      avatarEl.textContent = src ? '' : String(account.name || '?').charAt(0).toUpperCase();
      page.el.querySelector('[data-edit="avatar-clear"]').hidden = !src;
    }

    // The profile as it stands: banner and picture.
    page.load = async () => {
      const res = await call('flux:profile', { id: me.id });
      if (!res.ok) return;
      bxAbsorb(res.data);
      account.bio = res.data.account.bio;
      if (!form.bio.value) form.bio.value = account.bio || '';
      drawCounter();
      if (changes.banner === undefined) drawBanner(bxSafeImage(res.data.account.banner));
      if (changes.avatar === undefined) drawAvatar(account.av ? Flux.avatars.get(`${account.id}:${account.av}`) || '' : '');
      bxHydrate(page.el);
      if (account.av && !Flux.avatars.has(`${account.id}:${account.av}`)) {
        await bxLoadAvatars([account.id]);
        if (changes.avatar === undefined) drawAvatar(Flux.avatars.get(`${account.id}:${account.av}`) || '');
      }
    };

    // Picked from the gallery at full size, then cut to the shape it is drawn
    // in: a 600x200 banner, a 200px square picture.
    function pick(kind) {
      pickPhotoFromGallery(picker, async (thumb, image) => {
        let source = thumb;
        if (image && image.id) {
          const full = await nuiRequest('gallery:get', { id: image.id, data: true }, { quiet: true });
          if (full.ok && full.data && full.data.image_data) source = full.data.image_data;
        }
        if (kind === 'banner') {
          changes.banner = await bxShrink(source, 600, 200, 0.8);
          drawBanner(changes.banner);
        } else {
          changes.avatar = await bxShrink(source, 200, 200, 0.86);
          drawAvatar(changes.avatar);
        }
      });
    }

    page.el.querySelector('[data-edit="banner"]').onclick = () => pick('banner');
    page.el.querySelector('[data-edit="avatar"]').onclick = () => pick('avatar');
    page.el.querySelector('[data-edit="banner-clear"]').onclick = () => { changes.banner = ''; drawBanner(''); };
    page.el.querySelector('[data-edit="avatar-clear"]').onclick = () => { changes.avatar = ''; drawAvatar(''); };
    page.el.querySelector('[data-edit="save"]').onclick = async () => {
      const error = form.querySelector('.bx-form__error');
      const res = await nuiRequest('flux:saveProfile', { name: form.name.value, bio: form.bio.value, ...changes }, { quiet: true });
      if (!res.ok) { error.textContent = res.error || t('flux.failed'); return; }
      ctx.applyMe(res.data, true);
      ctx.toast(t('flux.profileSaved'));
      back();
      const under = top();
      if (under && under.account) under.load();
    };
    return page;
  }

}
