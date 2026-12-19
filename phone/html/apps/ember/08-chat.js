/* A conversation with a match: drawn by the phone's shared conversation
   renderer in Ember's skin, "Vu" under my last message once read, photos from
   the gallery, and the menu every dating app has (profil, defaire le match,
   bloquer, signaler). */

function emberChat(ctx) {
  const images = new Map();  // message id -> data URI
  ctx.chat = null;           // the conversation on screen, for live events
  ctx.openChat = openChat;

  async function imageOf(id) {
    if (images.has(id)) return images.get(id);
    const res = await nuiRequest('ember:image', { id }, { quiet: true });
    const src = res.ok ? skSafeImage(res.data.image) : '';
    if (src) images.set(id, src);
    return src;
  }

  function openImage(id) {
    ctx.openLayer(async (layer, entry) => {
      layer.innerHTML = `<button class="sk-photo-full" aria-label="${t('ember.closePhoto')}"><span class="sk-spinner"></span></button>`;
      layer.firstElementChild.onclick = () => ctx.closeLayer(entry);
      const src = await imageOf(id);
      if (src && layer.isConnected) layer.firstElementChild.innerHTML = `<img src="${src}" alt="${t('ember.photo')}">`;
    }, { from: 'fade' });
  }

  function openChat(matchId, profile) {
    ctx.openLayer((layer, entry) => {
      layer.innerHTML = `
        <div class="sk-chat">
          <header class="sk-bar sk-chat__bar">
            <button class="sk-bar__btn" data-act="back" aria-label="${t('common.back')}">${skIcon('chevron-left')}</button>
            <button class="sk-chat__who" data-act="profile" aria-label="${t('ember.viewProfileOf', { name: escapeHtml(profile.name) })}">${skAvatar(profile, 'sk-avatar--sm')}<strong>${escapeHtml(profile.name)}</strong>${skVerified(profile)}</button>
            <button class="sk-bar__btn" data-act="menu" aria-label="${t('ember.chatOptions')}">${skIcon('sk-shield')}</button>
          </header>
          <div class="sk-chat__body conversation-body"><div class="sk-loading"><span class="sk-spinner"></span></div></div>
          <form class="sk-chat__compose">
            <button type="button" class="sk-chat__photo" data-act="photo" aria-label="${t('ember.sendPhoto')}">${skIcon('gallery')}</button>
            <input class="sk-chat__input" maxlength="1000" placeholder="${t('ember.writeMessage')}" aria-label="${t('ember.message')}" autocomplete="off">
            <button type="submit" class="sk-chat__send">${t('common.send')}</button>
          </form>
          <div class="sk-chat__picker"></div>
        </div>
      `;
      const body = layer.querySelector('.sk-chat__body');
      const input = layer.querySelector('.sk-chat__input');
      const picker = layer.querySelector('.sk-chat__picker');
      const chat = { matchId, profile, messages: [], since: null, loaded: false, close: () => ctx.closeLayer(entry) };
      ctx.chat = chat;
      entry.onClose = () => {
        if (ctx.chat === chat) ctx.chat = null;
        if (ctx.state.tab === 'messages') ctx.refreshPage();
      };

      function draw() {
        if (!chat.loaded) return;
        const lastMine = [...chat.messages].reverse().find(message => message.mine);
        const since = chat.since ? skDate(chat.since).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' }) : '';
        renderConversation(body, chat.messages.map(message => ({
          id: message.id,
          mine: message.mine,
          time: skDate(message.ts),
          kind: message.photo ? 'image' : 'text',
          text: message.text
        })), {
          variant: 'ember',
          status: lastMine ? t(lastMine.read ? 'ember.seen' : 'ember.sent') : '',
          empty: `
            <div class="sk-chat__intro">
              ${skAvatar(chat.profile, 'sk-avatar--xl')}
              <strong>${t('ember.matchedWith', { name: escapeHtml(chat.profile.name) })}</strong>
              ${since ? `<span>${t('ember.matchedOn', { date: escapeHtml(since) })}</span>` : ''}
              <small>${t('ember.chatIntro')}</small>
            </div>`,
          onSpecial: (message, bubble) => {
            bubble.innerHTML = `<button class="bubble-photo" aria-label="${t('ember.openPhoto')}"><span class="bubble-photo__wait"></span></button>`;
            const button = bubble.querySelector('.bubble-photo');
            button.onclick = () => openImage(message.id);
            imageOf(message.id).then(src => {
              if (!src || !button.isConnected) return;
              const img = new Image();
              img.alt = t('ember.photo');
              img.onload = () => { body.scrollTop = body.scrollHeight; };
              img.src = src;
              button.innerHTML = '';
              button.appendChild(img);
            });
          }
        });
        skHydrate(body);
      }

      async function load() {
        const res = await ctx.call('ember:thread', { match: matchId });
        if (!res.ok) {
          if (res.data && res.data.gone) ctx.closeLayer(entry);
          return;
        }
        chat.loaded = true;
        chat.messages = skList(res.data.messages);
        chat.since = res.data.since;
        chat.profile = res.data.profile || profile;
        draw();
        refreshBadges();
      }

      // Live: their message lands in the open conversation and is read.
      chat.add = (message) => {
        if (chat.messages.some(item => item.id === message.id)) return;
        chat.messages.push(message);
        draw();
        ctx.call('ember:read', { match: matchId });
      };
      chat.seen = () => {
        chat.messages.forEach(message => { if (message.mine) message.read = true; });
        draw();
      };

      async function send(text, galleryId) {
        const res = await ctx.call('ember:send', { match: matchId, content: text, gallery_id: galleryId || undefined });
        if (!res.ok) return false;
        chat.messages.push({ id: res.data.id, mine: true, text, photo: !!galleryId, read: false, ts: res.data.ts });
        draw();
        return true;
      }

      layer.querySelector('form').onsubmit = async (event) => {
        event.preventDefault();
        const text = input.value.trim();
        if (!text) return input.focus();
        input.value = '';
        if (!await send(text)) input.value = text;
      };

      layer.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-act]');
        if (!button) return;
        const act = button.dataset.act;
        if (act === 'back') ctx.closeLayer(entry);
        else if (act === 'profile') ctx.openProfile(chat.profile);
        else if (act === 'photo') pickPhotoFromGallery(picker, (thumb, image) => send('', image && image.id));
        else if (act === 'menu') menu();
      });

      async function menu() {
        const name = chat.profile.name;
        const choice = await ctx.choose(name, [
          ['profile', t('ember.viewProfile')],
          ['unmatch', t('ember.unmatch'), 'danger'],
          ['block', t('ember.blockName', { name }), 'danger'],
          ['report', t('ember.reportName', { name }), 'danger']
        ]);
        if (choice === 'profile') ctx.openProfile(chat.profile);
        if (choice === 'report') ctx.reportProfile(chat.profile);
        if (choice === 'block' && await ctx.blockProfile(chat.profile)) ctx.closeLayer(entry);
        if (choice === 'unmatch') {
          const ok = await ctx.confirmBox(t('ember.unmatchConfirm', { name }), t('ember.unmatchText'), t('ember.unmatch'));
          if (!ok) return;
          const res = await ctx.call('ember:unmatch', { match: matchId });
          if (!res.ok) return;
          ctx.closeLayer(entry);
          ctx.toast(t('ember.unmatched', { name }));
        }
      }

      load();
    });
  }
}
