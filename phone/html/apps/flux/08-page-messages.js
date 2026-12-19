function fluxPageMessages(ctx) {
  const { fab, picker, call, makePage, rootHeader, subHeader } = ctx;
  Object.assign(ctx, { pageMessages, pageNewMessage, pageConversation });
  /* Private messages. */
  function pageMessages() {
    const page = makePage('bx-page--messages', `
      ${rootHeader(t('flux.tab.messages'))}
      <div class="bx-scroll"><div class="bx-list">${bxLoading()}</div></div>
    `, { fab: 'dm' });
    const list = page.el.querySelector('.bx-list');

    page.load = async () => {
      const res = await call('flux:dms');
      if (!res.ok) return;
      bxAbsorb(res.data);
      const conversations = bxList(res.data.conversations);
      list.innerHTML = conversations.map(convo => {
        const other = bxAccount(convo.with);
        const last = convo.last || (convo.photo ? t('flux.photo') : '');
        return `
          <button class="bx-convo${convo.unread ? ' is-unread' : ''}" data-act="dm" data-id="${convo.with}">
            ${bxAvatar(other)}
            <span class="bx-convo__main">
              <span class="bx-convo__top">${bxName(other)}<span class="bx-handle">@${escapeHtml(other ? other.handle : '')}</span><span class="bx-dot">·</span><span class="bx-time">${bxAgo(convo.ts)}</span></span>
              <span class="bx-convo__last">${convo.mine ? t('flux.you') : ''}${escapeHtml(last)}</span>
            </span>
            ${convo.unread ? `<span class="bx-unread" aria-label="${t('flux.unread')}"></span>` : ''}
          </button>`;
      }).join('') || bxEmpty(t('flux.dmWelcome'), t('flux.dmWelcomeHint'), `<button class="bx-btn bx-btn--primary" data-act="new-dm">${t('flux.writeMessage')}</button>`);
      bxHydrate(list);
    };
    return page;
  }

  /* Choosing whom to write to. */
  function pageNewMessage() {
    const page = makePage('bx-page--newdm', `
      ${subHeader(t('flux.newMessage'))}
      <label class="bx-to">${t('flux.to')}<input type="text" placeholder="${t('flux.searchPeople')}" aria-label="${t('flux.searchPeople')}" maxlength="30"></label>
      <div class="bx-scroll"><div class="bx-list">${bxLoading()}</div></div>
    `);
    const input = page.el.querySelector('input');
    const list = page.el.querySelector('.bx-list');
    let timer = null;
    let asked = 0;

    page.load = async () => {
      const ticket = ++asked;
      const res = await call('flux:people', { q: input.value.trim() });
      if (!res.ok || ticket !== asked) return;
      bxAbsorb(res.data);
      const people = bxList(res.data.people);
      list.innerHTML = people.map(person => `
        <button class="bx-person is-pick" data-act="dm" data-id="${person.id}">
          ${bxAvatar(person)}
          <span class="bx-person__main"><span class="bx-person__name">${bxName(person)}</span><span class="bx-handle">@${escapeHtml(person.handle)}</span></span>
        </button>`).join('') || bxEmpty(input.value.trim() ? t('flux.nobodyFound') : t('flux.lookForSomeone'), input.value.trim() ? t('flux.nobodyFoundHint') : t('flux.lookForSomeoneHint'));
      bxHydrate(list);
    };
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(page.load, 300);
    });
    page.dispose = () => clearTimeout(timer);
    setTimeout(() => input.focus(), 50);
    return page;
  }

  /* One conversation. */
  function pageConversation(id) {
    const other = bxAccount(id) || { id };
    const page = makePage('bx-page--dm', `
      <header class="bx-head">
        <button class="bx-head__back" data-act="back" aria-label="${t('flux.back')}">${bxIcon('bx-back')}</button>
        <button class="bx-head__who" data-act="profile" data-id="${id}">${bxAvatar(other, 'xs')}<span>${bxName(other)}</span></button>
        <div class="bx-head__right"></div>
      </header>
      <div class="bx-scroll bx-dm"></div>
      <div class="bx-dm-bar">
        <button class="bx-iconbtn" data-dm="photo" aria-label="${t('flux.sendPhoto')}">${bxIcon('gallery')}</button>
        <textarea class="message-input bx-dm-input" rows="1" maxlength="1000" placeholder="${t('flux.startMessage')}" aria-label="${t('flux.message')}"></textarea>
        <button class="send bx-iconbtn bx-dm-send" data-dm="send" aria-label="${t('flux.send')}">${bxIcon('send')}</button>
      </div>
    `, { tabbar: false, dmWith: id });
    const body = page.el.querySelector('.bx-dm');
    const input = page.el.querySelector('textarea');

    page.load = async () => {
      const res = await call('flux:dmThread', { with: id });
      if (!res.ok) return;
      bxAbsorb(res.data);
      const account = res.data.account;
      const entries = [];
      bxList(res.data.messages).forEach(message => {
        const time = bxDate(message.ts);
        bxList(message.media).forEach(mediaId => entries.push({ id: `m${mediaId}`, mine: message.mine, time, kind: 'image', payload: { media: mediaId } }));
        if (message.content) entries.push({ id: message.id, mine: message.mine, time, kind: 'text', text: message.content });
      });
      renderConversation(body, entries, {
        variant: 'flux',
        empty: `
          <div class="bx-dm-intro">
            ${bxAvatar(account, 'xl')}
            <strong>${bxName(account)}</strong>
            <span class="bx-handle">@${escapeHtml(account.handle)}</span>
            <span>${t('flux.firstMessage')}</span>
          </div>`,
        onSpecial: (entry, bubble) => {
          bubble.innerHTML = `<button class="bx-dm-photo" data-act="dm-photo" aria-label="${t('flux.openPhoto')}"><img data-media="${Number(entry.payload.media)}" alt=""></button>`;
        }
      });
      bxHydrate(body);
      body.querySelectorAll('img[data-media]').forEach(img => img.addEventListener('load', () => { body.scrollTop = body.scrollHeight; }));
      page.el.querySelector('.bx-dm-bar').classList.toggle('is-blocked', !!account.blocked);
      input.placeholder = account.blocked ? t('flux.cantWrite') : t('flux.startMessage');
      input.disabled = !!account.blocked;
      refreshBadges();
    };

    async function send(payload) {
      const res = await call('flux:dmSend', { to: id, ...payload });
      if (res.ok) page.load();
      return res.ok;
    }

    page.el.querySelector('[data-dm="send"]').onclick = async () => {
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      if (!(await send({ content: text }))) input.value = text;
    };
    page.el.querySelector('[data-dm="photo"]').onclick = () => {
      pickPhotoFromGallery(picker, (_, image) => {
        if (image && image.id) send({ content: '', gallery_id: image.id });
      });
    };
    return page;
  }

}
