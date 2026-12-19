/* Mail: one mail, opened. Its photos come as small copies; a tap shows one
   full size, asked for then. A player's mail can be answered; a resource's
   (an invoice, from_sim 0) has nobody behind it to answer. */

function mailReadView(ctx) {
  const { state } = ctx;
  // Full-size photos already fetched, by photo id.
  const fullPhotos = new Map();
  ctx.closeViewer = () => appScreen.querySelectorAll('.mail-viewer').forEach(viewer => viewer.remove());

  function header(mail, box) {
    const from = ctx.who(mail, 'inbox');
    const to = ctx.who(mail, 'sent');
    const date = ctx.date(mail);
    // The clock for today, as in the list; the day and the clock otherwise.
    const when = sameDay(date, new Date())
      ? threadStamp(date)
      : date.toLocaleString(dateLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return `
      <h2 class="mail-read__subject">${escapeHtml(mail.subject || t('mail.noSubject'))}</h2>
      <div class="mail-read__people">
        <span class="mail-avatar" aria-hidden="true">${escapeHtml(String(from || '?').charAt(0).toUpperCase())}</span>
        <span class="mail-read__who">
          <strong>${escapeHtml(from)}</strong>
          ${from !== mail.from_address ? `<small>${escapeHtml(mail.from_address)}</small>` : ''}
          <small>${escapeHtml(t('mail.toLine', { who: box === 'sent' ? to : (mail.to_address || state.me) }))}</small>
        </span>
        <time class="mail-read__date">${escapeHtml(when)}</time>
      </div>`;
  }

  // Over the whole app screen, which does not scroll: put in the mail, it
  // would sit at the top of a long one read further down.
  function openViewer(photos, index) {
    let at = index;
    ctx.closeViewer();
    const panel = document.createElement('div');
    panel.className = 'mail-viewer';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', t('mail.photo', { n: at + 1 }));
    panel.innerHTML = `
      <button class="mail-viewer__close" data-view="close" aria-label="${t('common.close')}">${ctx.icon('close')}</button>
      <img alt="">
      ${photos.length > 1 ? `
        <button class="mail-viewer__nav is-prev" data-view="prev" aria-label="${t('mail.prevPhoto')}">${ctx.icon('chevron-left')}</button>
        <button class="mail-viewer__nav is-next" data-view="next" aria-label="${t('mail.nextPhoto')}">${ctx.icon('chevron-left')}</button>
        <span class="mail-viewer__count"></span>` : ''}
    `;
    appScreen.appendChild(panel);
    const img = panel.querySelector('img');
    const draw = async () => {
      const photo = photos[at];
      img.src = fullPhotos.get(photo.id) || photo.thumb;
      const count = panel.querySelector('.mail-viewer__count');
      if (count) count.textContent = `${at + 1} / ${photos.length}`;
      if (fullPhotos.has(photo.id)) return;
      const res = await nuiRequest('mail:photo', { id: photo.id }, { quiet: true });
      if (!res.ok || !res.data.image) return;
      fullPhotos.set(photo.id, res.data.image);
      if (photos[at] === photo && img.isConnected) img.src = res.data.image;
    };
    panel.querySelector('[data-view="close"]').onclick = ctx.closeViewer;
    const step = (by) => { at = (at + by + photos.length) % photos.length; draw(); };
    const prev = panel.querySelector('[data-view="prev"]');
    if (prev) prev.onclick = () => step(-1);
    const next = panel.querySelector('[data-view="next"]');
    if (next) next.onclick = () => step(1);
    draw();
  }

  ctx.openMail = (id) => {
    state.view = 'read';
    const box = state.box;
    const view = renderView(ctx.holder, (el) => {
      el.innerHTML = `
        <div class="mail-read">
          <div class="mail-bar">
            <button class="mail-back" data-act="back" data-view-back>${ctx.icon('chevron-left')}<span>${t(`mail.${box}`)}</span></button>
            <span class="mail-bar__space"></span>
            <button class="mail-tool" data-act="reply" aria-label="${t('mail.reply')}" hidden>${ctx.icon('reply')}</button>
            <button class="mail-tool" data-act="delete" aria-label="${t('mail.delete')}">${ctx.icon('trash')}</button>
          </div>
          <div class="mail-read__body" aria-busy="true"></div>
        </div>
      `;
    }, 'forward');
    const back = () => {
      ctx.showList('back');
      ctx.load();
    };
    view.querySelector('[data-act="back"]').onclick = back;
    view.querySelector('[data-act="delete"]').onclick = () => ctx.confirm({
      title: t('mail.deleteTitle'),
      text: t(box === 'sent' ? 'mail.deleteSentText' : 'mail.deleteText'),
      confirm: t('common.delete'),
      onConfirm: async () => {
        await nuiRequest('mail:delete', { id, box });
        state.mails = state.mails.filter(mail => Number(mail.id) !== id);
        if (state.view === 'read') back();
      }
    });

    nuiRequest('mail:get', { id }).then(res => {
      const body = view.querySelector('.mail-read__body');
      if (!body.isConnected) return;
      if (!res.ok) return back();
      const mail = res.data;
      const listed = state.mails.find(item => Number(item.id) === id);
      if (listed && !listed.read) {
        listed.read = true;
        refreshBadges();
      }
      const photos = Array.isArray(mail.photos) ? mail.photos : [];
      body.innerHTML = `
        ${header(mail, box)}
        <div class="mail-read__text">${escapeHtml(mail.body || '')}</div>
        ${photos.length ? `<div class="mail-read__photos">${photos.map((photo, index) => `
          <button class="mail-read__photo" data-index="${index}" aria-label="${t('mail.photo', { n: index + 1 })}"><img src="${escapeHtml(photo.thumb)}" alt=""></button>`).join('')}</div>` : ''}
        ${mail.button_label ? `<button class="mail-read__action" data-act="mail-button">${escapeHtml(mail.button_label)}</button>` : ''}
      `;
      body.removeAttribute('aria-busy');
      // A resource's button ("Accept the delivery"): pressed once, then gone.
      const action = body.querySelector('[data-act="mail-button"]');
      if (action) action.onclick = async () => {
        action.disabled = true;
        action.setAttribute('aria-busy', 'true');
        const res = await nuiRequest('mail:button', { id });
        if (!action.isConnected) return;
        if (!res.ok) {
          action.disabled = false;
          action.removeAttribute('aria-busy');
          return;
        }
        action.outerHTML = `<p class="mail-read__done" role="status">${escapeHtml(t('mail.buttonDone'))}</p>`;
      };
      body.querySelectorAll('[data-index]').forEach(button => {
        button.onclick = () => openViewer(photos, Number(button.dataset.index));
      });
      // Answered only to a player, and not from Sent.
      const replyButton = view.querySelector('[data-act="reply"]');
      if (box === 'inbox' && Number(mail.from_sim) > 0) {
        replyButton.hidden = false;
        replyButton.onclick = () => ctx.compose({ to: mail.from_address, subject: mail.subject, reply: true });
      }
    });
  };
}
