// A group conversation (server/requests/21-message-groups.lua): like a text
// thread, with who wrote each run of messages above it, as the reader saved
// them in their contacts. Started from a new message written to several
// numbers (03-thread.js); its name, members and leaving: 07-group-info.js.
function messagesGroup(ctx) {
  const { holder, panel, ownSimId, displayName, renderList } = ctx;
  Object.assign(ctx, { renderGroup, startGroup, groupTitle, groupOthers });

  // The others in it, without this phone's own number.
  function groupOthers(group) {
    const mine = String(Phone.state.sim?.number || '');
    return (group.members || []).filter(number => number !== mine);
  }

  // Its name, or the people in it: "Lina, Mecano et 2 autres".
  function groupTitle(group) {
    if (group.name) return group.name;
    const names = groupOthers(group).map(displayName);
    if (names.length <= 3) return names.join(', ') || t('messages.group');
    return t('messages.groupNames', { names: names.slice(0, 2).join(', '), n: names.length - 2 });
  }

  // A group from a new message to several numbers, and that first message in
  // it. true once sent.
  async function startGroup(numbers, first) {
    const made = await nuiRequest('groups:create', { numbers });
    if (!made.ok) return false;
    const sent = await nuiRequest('groups:send', { id: made.data.id, ...first });
    await ctx.load();
    renderGroup(made.data.id);
    return sent.ok;
  }

  async function renderGroup(id, direction) {
    activeGroupId = Number(id) || 0;
    activeSmsNumber = '';
    const group = ctx.groups.find(item => Number(item.id) === activeGroupId);
    if (!group) {
      activeGroupId = 0;
      return renderList('back');
    }
    const res = await nuiRequest('groups:messages', { id: group.id }, { quiet: true });
    const messages = res.ok ? (res.data || []) : [];
    const count = (group.members || []).length;

    renderView(holder, (view) => {
      view.innerHTML = `
        <div class="conversation-header group-header">
          <button id="backThreads" class="ios-circle-btn subtle" data-header-back aria-label="${t('common.back')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-chevron-left"></use></svg></button>
          <button type="button" id="groupInfo" class="group-header__title conv-who">
            <span class="contact-avatar conv-avatar group-avatar" aria-hidden="true"><svg class="i" viewBox="0 0 24 24"><use href="#icon-person"></use></svg></span>
            <strong>${escapeHtml(groupTitle(group))}</strong>
            <small>${t('messages.groupCount', { n: count })} ›</small>
          </button>
          <span class="group-header__spacer"></span>
        </div>
        <div class="conversation-body" id="groupBody"></div>
        <div class="message-compose">
          <button id="smsPhoto" class="ios-circle-btn subtle" aria-label="${t('messages.sendPhoto')}" title="${t('messages.sendPhoto')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-gallery"></use></svg></button>
          <textarea id="smsText" class="message-input" placeholder="${t('messages.placeholder')}"></textarea>
          <button id="smsGps" class="ios-circle-btn subtle" aria-label="${t('messages.shareLocation')}" title="${t('messages.shareLocation')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-pin"></use></svg></button>
          <button id="smsSend" class="ios-circle-btn send" aria-label="${t('messages.send')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-arrow-up"></use></svg></button>
        </div>
      `;

      const body = view.querySelector('#groupBody');
      renderConversation(body, messages.map(message => {
        const mine = Number(message.from_sim) === ownSimId();
        return {
          id: message.id,
          mine,
          time: message.timestamp,
          kind: ['location', 'image'].includes(message.type) ? message.type : 'text',
          text: message.content || '',
          payload: message,
          author: mine ? '' : displayName(message.from_number || '?')
        };
      }), {
        variant: 'sms',
        showAuthor: true,
        status: t('messages.delivered'),
        empty: { glyph: 'messages', title: t('messages.empty'), subtitle: t('messages.groupFirst') },
        onSpecial: (entry, bubble) => ctx.drawSpecial(entry, bubble, 'groups')
      });

      view.querySelector('#backThreads').onclick = () => {
        activeGroupId = 0;
        renderList('back');
      };
      view.querySelector('#groupInfo').onclick = () => ctx.renderGroupInfo(group);
      ctx.composeReady(view);
      ctx.popNewest(body, `g${group.id}`, messages.length ? messages[messages.length - 1].id : 0);

      body.addEventListener('scroll', () => {
        body.dataset.readingBack = body.scrollHeight - body.scrollTop - body.clientHeight > 80 ? '1' : '';
      }, { passive: true });

      // Opened: what was unread in it is read.
      if (Number(group.unread) > 0) {
        group.unread = 0;
        nuiRequest('groups:read', { id: group.id }, { quiet: true }).then(refreshBadges);
      }

      async function send(type = 'text', content = null, galleryId = null) {
        const text = content ?? view.querySelector('#smsText').value.trim();
        if (type !== 'image' && !text) return;
        const payload = type === 'image' ? { id: group.id, type, gallery_id: galleryId } : { id: group.id, type, content: text };
        const sent = await nuiRequest('groups:send', payload);
        if (!sent.ok) return;
        if (type === 'text') view.querySelector('#smsText').value = '';
        await ctx.load();
        renderGroup(group.id);
      }

      view.querySelector('#smsSend').onclick = () => send();
      view.querySelector('#smsGps').onclick = async () => {
        const pos = await nuiPost('getPosition');
        send('location', JSON.stringify({ x: pos.x, y: pos.y, z: pos.z }));
      };
      view.querySelector('#smsPhoto').onclick = () => {
        pickPhotoFromGallery(panel, (thumb, photo) => {
          if (photo && photo.id) send('image', null, photo.id);
        });
      };
    }, direction);
  }
}
