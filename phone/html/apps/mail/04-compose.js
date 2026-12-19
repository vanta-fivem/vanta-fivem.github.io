/* Mail: writing one. Up to four photos from the gallery, sent by their ids:
   the server copies them out of this phone's own gallery. The addresses this
   box has seen are offered as the recipient is typed. */

function mailComposeView(ctx) {
  const { state } = ctx;

  function knownAddresses() {
    const found = new Set();
    state.mails.forEach(mail => {
      if (Number(mail.from_sim) > 0 && mail.from_address !== state.me) found.add(mail.from_address);
      if (mail.to_address && mail.to_address !== state.me) found.add(mail.to_address);
    });
    return [...found];
  }

  ctx.compose = (opts = {}) => {
    state.view = 'compose';
    const photos = [];
    const prefix = t('mail.rePrefix');
    const subject = opts.reply && opts.subject && !opts.subject.startsWith(prefix.trim()) ? prefix + opts.subject : (opts.subject || '');
    const view = renderView(ctx.holder, (el) => {
      el.innerHTML = `
        <div class="mail-compose">
          <div class="mail-bar">
            <button class="mail-textbtn" data-act="cancel">${t('common.cancel')}</button>
            <strong class="mail-bar__title">${t(opts.reply ? 'mail.replyTitle' : 'mail.new')}</strong>
            <button class="mail-send" data-act="send" aria-label="${t('mail.send')}" disabled>${ctx.icon('send')}</button>
          </div>
          <div class="mail-fields">
            <label class="mail-field"><span>${t('mail.to')}</span>
              <input class="mail-to" list="mailKnown" maxlength="64" autocomplete="off" spellcheck="false" placeholder="${t('mail.toPlaceholder', { domain: state.domain })}"></label>
            <datalist id="mailKnown">${knownAddresses().map(address => `<option value="${escapeHtml(address)}"></option>`).join('')}</datalist>
            <div class="mail-field"><span>${t('mail.from')}</span><span class="mail-field__value">${escapeHtml(state.me)}</span></div>
            <label class="mail-field"><span>${t('mail.subject')}</span>
              <input class="mail-subject" maxlength="${MAIL_LIMITS.subject}"></label>
          </div>
          <textarea class="mail-text" maxlength="${MAIL_LIMITS.body}" aria-label="${t('mail.text')}"></textarea>
          <div class="mail-photos"></div>
          <div class="mail-compose__foot">
            <button class="mail-attach" data-act="photo">${ctx.icon('gallery')}<span>${t('mail.addPhoto')}</span></button>
            <small class="mail-left"></small>
          </div>
          <p class="mail-error" role="alert"></p>
        </div>
      `;
    }, 'forward');
    const to = view.querySelector('.mail-to');
    const subjectInput = view.querySelector('.mail-subject');
    const text = view.querySelector('.mail-text');
    const send = view.querySelector('[data-act="send"]');
    const error = view.querySelector('.mail-error');
    const attach = view.querySelector('[data-act="photo"]');
    to.value = opts.to || '';
    subjectInput.value = subject;

    const written = () => to.value.trim() !== (opts.to || '') || subjectInput.value !== subject || text.value.trim() || photos.length;
    function update() {
      error.textContent = '';
      send.disabled = !to.value.trim() || !(subjectInput.value.trim() || text.value.trim() || photos.length);
      const left = MAIL_LIMITS.body - text.value.length;
      view.querySelector('.mail-left').textContent = left <= 400 ? t('notes.left', { n: left }) : '';
    }

    function drawPhotos() {
      view.querySelector('.mail-photos').innerHTML = photos.map((photo, index) => `
        <span class="mail-photo">
          <img src="${escapeHtml(photo.thumb)}" alt="">
          <button data-remove="${index}" aria-label="${t('mail.removePhoto', { n: index + 1 })}">${ctx.icon('close')}</button>
        </span>`).join('');
      view.querySelectorAll('[data-remove]').forEach(button => {
        button.onclick = () => {
          photos.splice(Number(button.dataset.remove), 1);
          drawPhotos();
        };
      });
      attach.disabled = photos.length >= MAIL_LIMITS.photos;
      update();
    }

    // Back to the boxes, from a new mail or from a reply alike.
    function leave() {
      ctx.showList('back');
      ctx.load();
    }

    [to, subjectInput, text].forEach(field => field.addEventListener('input', update));
    attach.onclick = () => {
      if (photos.length >= MAIL_LIMITS.photos) return;
      pickPhotoFromGallery(ctx.panel, (thumb, image) => {
        if (!image || !image.id || photos.some(photo => photo.id === image.id) || photos.length >= MAIL_LIMITS.photos) return;
        photos.push({ id: image.id, thumb });
        drawPhotos();
      });
    };
    view.querySelector('[data-act="cancel"]').onclick = () => {
      if (!written()) return leave();
      ctx.confirm({ title: t('mail.discardTitle'), text: t('mail.discardText'), confirm: t('mail.discard'), cancel: t('mail.keepWriting'), onConfirm: leave });
    };
    send.onclick = async () => {
      send.disabled = true;
      const res = await nuiRequest('mail:send', {
        to: to.value.trim(),
        subject: subjectInput.value,
        body: text.value,
        gallery_ids: photos.map(photo => photo.id)
      }, { quiet: true });
      if (state.view !== 'compose') return;
      if (!res.ok) {
        update();
        error.textContent = res.error || t('messages.sendFailed');
        return;
      }
      leave();
      ctx.flash(t('mail.sentOk'));
    };

    update();
    setTimeout(() => (opts.to ? text : to).focus(), 60);
  };
}
