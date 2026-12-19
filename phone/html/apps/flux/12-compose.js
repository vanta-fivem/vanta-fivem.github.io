function fluxCompose(ctx) {
  const { picker, top, call, push, pageThread, openLayer, closeLayer, openSheet } = ctx;
  Object.assign(ctx, { openCompose, openViewer, openShare, openAccounts });
  /* The composer: a new post, a reply, a quote, or an edit. */
  function openCompose(opts = {}) {
    const me = bxMe();
    if (!me) return;
    const editing = opts.edit ? Flux.posts[opts.edit] : null;
    const parent = opts.replyTo ? Flux.posts[opts.replyTo] : null;
    const quoted = opts.quoteOf ? Flux.posts[opts.quoteOf] : null;
    const parentAuthor = parent ? bxAccount(parent.account_id) : null;
    const photos = [];

    const el = openLayer('modal', `
      <div class="bx-compose" role="dialog" aria-modal="true" aria-label="${editing ? t('flux.editPost') : parent ? t('flux.reply') : t('flux.newPost')}">
        <header class="bx-compose__head">
          <button class="bx-textbtn" data-cmp="cancel">${t('flux.cancel')}</button>
          <button class="bx-btn bx-btn--primary bx-btn--sm" data-cmp="send" disabled>${editing ? t('flux.save') : parent ? t('flux.reply') : t('flux.post')}</button>
        </header>
        <div class="bx-compose__scroll">
          ${parent ? `
            <div class="bx-compose__parent">
              <div class="bx-post__side">${bxAvatar(parentAuthor)}</div>
              <div class="bx-post__main">
                <div class="bx-post__head"><span class="bx-who">${bxName(parentAuthor)}<span class="bx-handle">@${escapeHtml(parentAuthor ? parentAuthor.handle : '')}</span></span><span class="bx-dot">·</span><span class="bx-time">${bxAgo(parent.ts)}</span></div>
                ${parent.content ? `<div class="bx-text">${bxText(parent.content)}</div>` : ''}
                <div class="bx-replying">${t('flux.replyingTo')} <span class="bx-blue">@${escapeHtml(parentAuthor ? parentAuthor.handle : '')}</span></div>
              </div>
            </div>` : ''}
          <div class="bx-compose__row">
            <div class="bx-post__side">${bxAvatar(me)}</div>
            <div class="bx-compose__main">
              <textarea class="bx-compose__text" rows="3" maxlength="600" placeholder="${parent ? t('flux.replyPrompt') : t('flux.whatsNew')}" aria-label="${t('flux.postText')}"></textarea>
              <div class="bx-compose__photos"></div>
              ${quoted ? bxQuoteHtml(quoted) : ''}
              ${editing && editing.quote_of ? bxQuoteHtml(Flux.posts[editing.quote_of]) : ''}
            </div>
          </div>
        </div>
        <footer class="bx-compose__bar">
          <button class="bx-iconbtn is-blue" data-cmp="photo" aria-label="${t('flux.addPhoto')}"${editing ? ' hidden' : ''}>${bxIcon('gallery')}</button>
          <span class="bx-compose__spacer"></span>
          <span class="bx-ring"><svg viewBox="0 0 30 30" aria-hidden="true"><circle class="bx-ring__track" cx="15" cy="15" r="12"/><circle class="bx-ring__fill" cx="15" cy="15" r="12"/></svg><span class="bx-ring__left"></span></span>
        </footer>
      </div>
    `);
    bxHydrate(el);

    const text = el.querySelector('textarea');
    const send = el.querySelector('[data-cmp="send"]');
    const ring = el.querySelector('.bx-ring');
    const strip = el.querySelector('.bx-compose__photos');
    if (editing) text.value = editing.content || '';

    // X's ring: fills as you type, turns orange with twenty characters left,
    // red past the limit, and counts down once it gets close.
    function update() {
      // The field grows with what is written, as on X; the sheet scrolls.
      text.style.height = 'auto';
      text.style.height = `${text.scrollHeight}px`;
      const length = [...text.value].length;
      const left = BX_MAX - length;
      const circumference = 2 * Math.PI * 12;
      const fill = ring.querySelector('.bx-ring__fill');
      fill.style.strokeDasharray = String(circumference);
      fill.style.strokeDashoffset = String(circumference * (1 - Math.min(length / BX_MAX, 1)));
      ring.classList.toggle('is-warn', left <= 20 && left >= 0);
      ring.classList.toggle('is-over', left < 0);
      ring.classList.toggle('is-empty', length === 0);
      ring.querySelector('.bx-ring__left').textContent = left <= 20 ? String(left) : '';
      const hasBody = text.value.trim() || photos.length || quoted || (editing && (bxList(editing.media).length || editing.quote_of));
      send.disabled = !hasBody || left < 0;
    }

    function drawPhotos() {
      strip.innerHTML = photos.map((photo, index) => `
        <div class="bx-compose__photo" style="background-image:url('${bxSafeImage(photo.thumb)}')">
          <button data-remove="${index}" aria-label="${t('flux.removeAvatar')}">${bxIcon('close')}</button>
        </div>`).join('');
      strip.querySelectorAll('[data-remove]').forEach(button => {
        button.onclick = () => {
          photos.splice(Number(button.dataset.remove), 1);
          drawPhotos();
        };
      });
      el.querySelector('[data-cmp="photo"]').disabled = photos.length >= 4;
      update();
    }

    text.addEventListener('input', update);
    el.querySelector('[data-cmp="cancel"]').onclick = () => closeLayer('modal');
    el.querySelector('[data-cmp="photo"]').onclick = () => {
      if (photos.length >= 4) return;
      pickPhotoFromGallery(picker, (thumb, image) => {
        if (!image || !image.id || photos.some(photo => photo.id === image.id) || photos.length >= 4) return;
        photos.push({ id: image.id, thumb });
        drawPhotos();
      });
    };
    send.onclick = async () => {
      send.disabled = true;
      const res = editing
        ? await call('flux:edit', { id: editing.id, content: text.value })
        : await call('flux:post', {
          content: text.value,
          reply_to: parent ? parent.id : undefined,
          quote_of: quoted ? quoted.id : undefined,
          gallery_ids: photos.map(photo => photo.id)
        });
      if (!res.ok) {
        update();
        return;
      }
      closeLayer('modal');
      const page = top();
      if (editing) {
        ctx.toast(t('flux.postEdited'));
      } else {
        const id = res.data && res.data.id;
        ctx.toast(parent ? t('flux.replySent') : t('flux.postSent'), id ? { label: t('flux.view'), run: () => push(pageThread(id)) } : null);
      }
      if (page && page.load) page.load();
    };
    update();
    setTimeout(() => text.focus(), 80);
  }

  /* A photo, full screen. */
  function openViewer(ids, index) {
    let at = index;
    const el = openLayer('modal', `
      <div class="bx-viewer" role="dialog" aria-modal="true" aria-label="${t('flux.photo')}">
        <button class="bx-viewer__close" data-view="close" aria-label="${t('flux.close')}">${bxIcon('close')}</button>
        <img data-media="" alt="">
        ${ids.length > 1 ? `
          <button class="bx-viewer__nav is-prev" data-view="prev" aria-label="${t('flux.prevPhoto')}">${bxIcon('bx-back')}</button>
          <button class="bx-viewer__nav is-next" data-view="next" aria-label="${t('flux.nextPhoto')}">${bxIcon('bx-back')}</button>
          <span class="bx-viewer__count"></span>` : ''}
      </div>
    `);
    const img = el.querySelector('img');
    function draw() {
      img.dataset.media = String(ids[at]);
      img.removeAttribute('src');
      const count = el.querySelector('.bx-viewer__count');
      if (count) count.textContent = `${at + 1} / ${ids.length}`;
      bxHydrate(el);
    }
    el.querySelector('[data-view="close"]').onclick = () => closeLayer('modal');
    const prev = el.querySelector('[data-view="prev"]');
    const next = el.querySelector('[data-view="next"]');
    if (prev) prev.onclick = () => { at = (at - 1 + ids.length) % ids.length; draw(); };
    if (next) next.onclick = () => { at = (at + 1) % ids.length; draw(); };
    draw();
  }

  /* Sending a post by text, to a contact or a number. */
  async function openShare(post) {
    const res = await nuiRequest('contacts:list', {}, { quiet: true });
    const contacts = res.ok ? bxList(res.data) : [];
    openSheet(`
      <h3 class="bx-sheet__title">${t('flux.sendByMessages')}</h3>
      <div class="bx-share__to">
        <input type="text" placeholder="${t('flux.numberPlaceholder', { example: numberExample() })}" aria-label="${t('flux.number')}" maxlength="16" data-enter="#bxShareSend">
        <button id="bxShareSend" class="bx-btn bx-btn--primary bx-btn--sm">${t('flux.send')}</button>
      </div>
      <div class="bx-share__list">
        ${contacts.map(contact => `
          <button class="bx-share__contact" data-number="${escapeHtml(contact.number)}">
            <span class="bx-avatar sm" style="--bx-hue:${(Number(contact.id) * 47) % 360}">${escapeHtml(String(contact.name || '?').charAt(0).toUpperCase())}</span>
            <span><strong>${escapeHtml(contact.name)}</strong><small>${escapeHtml(contact.number)}</small></span>
          </button>`).join('') || `<p class="bx-note">${t('flux.noContacts')}</p>`}
      </div>
    `, (sheet) => {
      const input = sheet.querySelector('input');
      const sendTo = async (number) => {
        if (!number) return;
        const sent = await call('flux:share', { id: post.id, to: number });
        if (!sent.ok) return;
        closeLayer('sheet');
        ctx.toast(t('flux.sentByMessages'));
      };
      sheet.querySelector('#bxShareSend').onclick = () => sendTo(input.value.trim());
      sheet.querySelectorAll('[data-number]').forEach(button => {
        button.onclick = () => sendTo(button.dataset.number);
      });
    });
  }

  function openAccounts() {
    const accounts = bxList(Flux.me.accounts);
    openSheet(`
      <h3 class="bx-sheet__title">${t('flux.accounts')}</h3>
      <div class="bx-accounts">
        ${accounts.map(account => `
          <button class="bx-account" data-act="switch" data-id="${account.id}">
            ${bxAvatar(account)}
            <span class="bx-account__main"><span>${bxName(account)}</span><span class="bx-handle">@${escapeHtml(account.handle)}</span></span>
            ${account.id === Flux.me.active ? `<span class="bx-account__check" aria-label="${t('flux.currentAccount')}">${bxIcon('bx-check')}</span>` : (account.notifs + account.dms ? `<span class="bx-account__count">${bxCount(account.notifs + account.dms)}</span>` : '')}
          </button>`).join('')}
      </div>
      <button class="bx-sheet__link" data-act="auth" data-mode="register" data-adding="1">${t('flux.createNewAccount')}</button>
      <button class="bx-sheet__link" data-act="auth" data-mode="login" data-adding="1">${t('flux.addExisting')}</button>
    `);
  }

}
