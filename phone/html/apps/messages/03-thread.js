function messagesThread(ctx) {
  const { holder, panel, ownSimId, clean, displayName, otherNumber, markThreadRead, openPhoto, renderList } = ctx;
  Object.assign(ctx, { renderThread });
    function renderThread(number, direction) {
      activeSmsNumber = number || '';
      const thread = activeSmsNumber
        ? ctx.messages.filter(message => clean(otherNumber(message)) === clean(activeSmsNumber))
        : [];

      renderView(holder, (view) => {
      view.innerHTML = `
        <div class="conversation-header">
          <button id="backThreads" class="ios-circle-btn subtle" data-header-back aria-label="${t('common.back')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-chevron-left"></use></svg></button>
          <div class="conv-who">
            <span class="contact-avatar conv-avatar" aria-hidden="true">${activeSmsNumber ? escapeHtml(displayName(activeSmsNumber).slice(0, 1).toUpperCase()) : '<svg class="i" viewBox="0 0 24 24"><use href="#icon-person"></use></svg>'}</span>
            <strong>${escapeHtml(displayName(activeSmsNumber))}</strong>
            <small>${escapeHtml(activeSmsNumber || t('messages.pickNumber'))}</small>
          </div>
          <button id="threadCall" class="ios-circle-btn subtle"><svg class="i" viewBox="0 0 24 24"><use href="#icon-phone"></use></svg></button>
        </div>
        <div class="conversation-body" id="conversationBody"></div>
        <div class="message-compose">
          <div id="smsComposeBar" class="sms-compose-bar" hidden></div>
          <input id="smsTo" class="input ${activeSmsNumber ? 'hidden' : ''}" placeholder="${t('messages.toHint', { example: numberExample() })}" value="${escapeHtml(activeSmsNumber)}">
          ${activeSmsNumber ? '' : `<button id="smsPick" class="ios-circle-btn subtle" aria-label="${t('messages.pickContacts')}" title="${t('messages.pickContacts')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-person"></use></svg></button>`}
          <button id="smsPhoto" class="ios-circle-btn subtle" aria-label="${t('messages.sendPhoto')}" title="${t('messages.sendPhoto')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-gallery"></use></svg></button>
          <textarea id="smsText" class="message-input" placeholder="${t('messages.placeholder')}"></textarea>
          <button id="smsGps" class="ios-circle-btn subtle" aria-label="${t('messages.shareLocation')}" title="${t('messages.shareLocation')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-pin"></use></svg></button>
          <button id="smsSend" class="ios-circle-btn send" aria-label="${t('messages.send')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-arrow-up"></use></svg></button>
        </div>
      `;

      const body = view.querySelector('#conversationBody');
      renderConversation(body, thread.map(message => ({
        id: message.id,
        mine: Number(message.from_sim) === ownSimId(),
        time: message.timestamp,
        kind: ['location', 'image', 'flux'].includes(message.type) ? message.type : 'text',
        text: message.content || '',
        payload: message,
        edited: !!message.edited_at,
        reply: message.reply_from_sim ? {
          author: Number(message.reply_from_sim) === ownSimId() ? t('messages.you') : displayName(activeSmsNumber),
          text: message.reply_type === 'image' ? t('messages.photo') : message.reply_type === 'location' ? t('messages.location') : (message.reply_content || '')
        } : null
      })), {
        variant: 'sms',
        status: t('messages.delivered'),
        editedLabel: t('messages.edited'),
        onHold: (entry, bubble) => ctx.openMessageMenu(entry, bubble),
        empty: {
          glyph: 'messages',
          title: activeSmsNumber ? t('messages.empty') : t('messages.new'),
          subtitle: activeSmsNumber
            ? t('messages.firstMessage', { name: displayName(activeSmsNumber) })
            : t('messages.enterNumber')
        },
        // A position, a photo or a Flux post: drawn by drawSpecial (01-setup.js).
        onSpecial: (entry, bubble) => ctx.drawSpecial(entry, bubble, 'messages')
      });

      // A reply or an edit under way stays through a redraw, not to another
      // conversation.
      if (ctx.compose && clean(otherNumber(ctx.compose.entry.payload)) !== clean(activeSmsNumber)) ctx.compose = null;
      ctx.drawComposeBar(view);

      // Opened from another app (Services' "Text"): back to that app.
      view.querySelector('#backThreads').onclick = () => {
        ctx.clearCompose();
        if (!backToOrigin()) renderList('back');
      };
      view.querySelector('#threadCall').onclick = () => {
        const target = activeSmsNumber || view.querySelector('#smsTo').value.trim();
        openPhoneTo(target);
      };

      if (activeSmsNumber) markThreadRead(activeSmsNumber);
      ctx.composeReady(view);
      ctx.popNewest(body, `n${activeSmsNumber}`, thread.length ? thread[thread.length - 1].id : 0);

      // Whether the reader has scrolled back from the latest message.
      body.addEventListener('scroll', () => {
        body.dataset.readingBack = body.scrollHeight - body.scrollTop - body.clientHeight > 80 ? '1' : '';
      }, { passive: true });

      async function send(type = 'text', content = null, galleryId = null) {
        const toInput = view.querySelector('#smsTo');
        const target = activeSmsNumber || toInput.value.trim();
        const text = content ?? view.querySelector('#smsText').value.trim();
        if (!target) {
          toInput.focus();
          return;
        }
        if (type !== 'image' && !text) return;
        // Editing: the text changes in place, marked as edited on both sides.
        const compose = ctx.compose;
        if (compose && compose.mode === 'edit' && type === 'text') {
          const edited = await nuiRequest('messages:edit', { id: compose.entry.id, content: text });
          if (!edited.ok) return push(t('app.messages'), edited.error || t('messages.sendFailed'));
          view.querySelector('#smsText').value = '';
          ctx.clearCompose();
          await ctx.load();
          return renderThread(target);
        }
        // Several numbers (comma between them): a group conversation
        // (06-group.js), the first message going to it.
        const several = activeSmsNumber ? [] : target.split(/[,;]+/).map(n => n.trim()).filter(Boolean);
        if (several.length > 1) {
          const first = type === 'image' ? { type, gallery_id: galleryId } : { type, content: text };
          if (await ctx.startGroup(several, first) && type === 'text') view.querySelector('#smsText').value = '';
          return;
        }
        const payload = type === 'image'
          ? { to: target, type, gallery_id: galleryId }
          : { to: target, content: text, type };
        if (compose && compose.mode === 'reply') payload.reply_to = compose.entry.id;
        const sent = await nuiRequest('messages:send', payload);
        if (!sent.ok) {
          // It used to do nothing at all here, leaving the text in the box as
          // if the button had not been pressed.
          push(t('app.messages'), sent.error || t('messages.sendFailed'));
          return;
        }
        if (type === 'text') view.querySelector('#smsText').value = '';
        if (compose && compose.mode === 'reply') ctx.clearCompose();
        activeSmsNumber = target;
        await ctx.load();
        // no direction: refreshing the open thread must not re-animate it
        renderThread(target);
      }

      view.querySelector('#smsSend').onclick = () => send();
      // Picked from the contacts, one or several (07-group-info.js).
      const pick = view.querySelector('#smsPick');
      if (pick) {
        pick.onclick = () => {
          const input = view.querySelector('#smsTo');
          ctx.pickContacts(input.value.split(/[,;]+/).map(n => n.trim()).filter(Boolean), (numbers) => { input.value = numbers.join(', '); });
        };
      }
      // A new conversation: Enter in the number field moves on to the text.
      view.querySelector('#smsTo').onkeydown = (event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        view.querySelector('#smsText').focus();
      };
      view.querySelector('#smsGps').onclick = async () => {
        const pos = await nuiPost('getPosition');
        send('location', JSON.stringify({ x: pos.x, y: pos.y, z: pos.z }));
      };
      // A photo from the gallery. Only its id travels: the server copies the
      // picture itself out of this phone's gallery.
      view.querySelector('#smsPhoto').onclick = () => {
        pickPhotoFromGallery(panel, (thumb, photo) => {
          if (photo && photo.id) send('image', null, photo.id);
        });
      };
      }, direction);
    }

}
