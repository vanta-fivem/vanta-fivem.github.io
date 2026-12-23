async function phoneRenderTabsMore(ctx) {
  const { app, displayName, loadData, startCall, renderCallScreen, renderShell, renderFavorites, renderRecents, renderContacts, Phone } = ctx;
  Object.assign(ctx, { render });
    function renderKeypad() {
      renderShell(`
        <div class="dial-display">${escapeHtml(ctx.dialNumber || '')}</div>
        <div class="phone-keypad">
          ${['1','2','3','4','5','6','7','8','9','*','0','#'].map(key => `<button data-key="${key}">${key}<small>${key === '2' ? 'ABC' : key === '3' ? 'DEF' : key === '4' ? 'GHI' : key === '5' ? 'JKL' : key === '6' ? 'MNO' : key === '7' ? 'PQRS' : key === '8' ? 'TUV' : key === '9' ? 'WXYZ' : ''}</small></button>`).join('')}
        </div>
        <div class="dial-actions">
          <button id="dialDelete" class="ios-circle-btn subtle"><svg class="i" viewBox="0 0 24 24"><use href="#icon-backspace"></use></svg></button>
          <button id="dialCall" class="call-round accept large"><svg class="i" viewBox="0 0 24 24"><use href="#icon-phone"></use></svg></button>
          <button id="dialSms" class="ios-circle-btn subtle"><svg class="i" viewBox="0 0 24 24"><use href="#icon-messages"></use></svg></button>
        </div>
      `);
      app.querySelectorAll('[data-key]').forEach(button => {
        button.onclick = () => {
          ctx.dialNumber += button.dataset.key;
          renderKeypad();
        };
      });
      app.querySelector('#dialDelete').onclick = () => {
        ctx.dialNumber = ctx.dialNumber.slice(0, -1);
        renderKeypad();
      };
      app.querySelector('#dialCall').onclick = () => startCall(ctx.dialNumber);
      app.querySelector('#dialSms').onclick = () => openMessagesTo(ctx.dialNumber);
    }

    // Messages left by people this phone did not answer. A blue dot until one
    // is opened; opening it is what counts as having listened.
    function renderVoicemail() {
      const whenOf = (entry) => {
        const date = entry.timestamp ? new Date(entry.timestamp) : null;
        if (!date || Number.isNaN(date.getTime())) return '';
        return date.toLocaleString(dateLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      };

      renderShell(`
        <div class="ios-large-title">${t('voicemail.title')}</div>
        <div class="ios-list card-list voicemail-list">
          ${ctx.voicemails.length ? ctx.voicemails.map(entry => {
            const open = ctx.openVoicemail === entry.id;
            const who = entry.from_number ? displayName(entry.from_number) : t('call.hiddenNumber');
            return `
              <div class="voicemail-item ${open ? 'is-open' : ''} ${entry.listened ? '' : 'is-new'}">
                <button class="ios-row voicemail-row" data-voicemail="${escapeHtml(entry.id)}" aria-expanded="${open}">
                  <span class="voicemail-dot" aria-hidden="true"></span>
                  <span class="ios-row-main">
                    <strong>${escapeHtml(who)}</strong>
                    <small>${escapeHtml(whenOf(entry))}</small>
                  </span>
                  <span class="row-more" aria-hidden="true"><i></i><i></i><i></i></span>
                </button>
                ${open ? `
                  <div class="voicemail-body">
                    <p>${escapeHtml(entry.content)}</p>
                    <div class="voicemail-actions">
                      ${entry.from_number ? `<button class="ios-btn primary" data-callback="${escapeHtml(entry.from_number)}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-phone"></use></svg>${t('voicemail.callBack')}</button>` : ''}
                      <button class="ios-btn danger" data-vmdelete="${escapeHtml(entry.id)}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-trash"></use></svg>${t('common.delete')}</button>
                    </div>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('') : emptyState({ glyph: 'voicemail', title: t('voicemail.none'), subtitle: t('voicemail.noneHint'), compact: true })}
        </div>
      `);

      app.querySelectorAll('[data-voicemail]').forEach(row => {
        row.onclick = () => {
          const entry = ctx.voicemails.find(v => String(v.id) === row.dataset.voicemail);
          if (!entry) return;
          ctx.openVoicemail = ctx.openVoicemail === entry.id ? null : entry.id;
          if (!entry.listened) {
            entry.listened = true;
            Phone.state.badges.voicemail = Math.max(0, (Phone.state.badges.voicemail || 0) - 1);
            applyBadges();
            nuiRequest('voicemail:listen', { id: entry.id }, { quiet: true }).then(refreshBadges);
          }
          renderVoicemail();
        };
      });
      app.querySelectorAll('[data-callback]').forEach(button => {
        button.onclick = () => startCall(button.dataset.callback);
      });
      app.querySelectorAll('[data-vmdelete]').forEach(button => {
        button.onclick = async () => {
          const res = await nuiRequest('voicemail:delete', { id: Number(button.dataset.vmdelete) });
          if (!res.ok) return;
          ctx.voicemails = ctx.voicemails.filter(v => String(v.id) !== button.dataset.vmdelete);
          ctx.openVoicemail = null;
          renderVoicemail();
          refreshBadges();
        };
      });
    }

    function render() {
      if (phoneCall) {
        renderCallScreen();
      } else if (phoneTab === 'favorites') {
        renderFavorites();
      } else if (phoneTab === 'contacts') {
        renderContacts();
      } else if (phoneTab === 'keypad') {
        renderKeypad();
      } else if (phoneTab === 'voicemail') {
        renderVoicemail();
      } else {
        renderRecents();
      }
    }

    // Asked to call (callFromApp): the call screen comes up at once, before the
    // history has loaded, and the call goes out the way the keypad's does -
    // hidden number included - a video call if that is what was asked.
    if (ctx.callNow && ctx.dialNumber && !phoneCall) {
      startCall(ctx.dialNumber, { video: ctx.callVideo });
      ctx.dialNumber = '';
    }
    await loadData();
    if (ctx.dialNumber) phoneTab = 'keypad';
    render();
}
