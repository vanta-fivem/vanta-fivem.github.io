function phoneRenderCallScreen(ctx) {
  const { hidden, app, displayName, hangUp, callStatus, callControls, renderCallOverlay } = ctx;
  Object.assign(ctx, { renderCallScreen });
    function renderCallScreen() {
      appScreen.classList.add('calling');

      // A number half-typed into "Ajouter" survives the screen being redrawn
      // under it by someone else's mute or video.
      const draftAdd = app.querySelector('#callAddNumber')?.value || '';

      const call = phoneCall;
      const others = call.participants || [];
      const incoming = call.state === 'ringing' && call.direction === 'incoming';
      const ended = call.state === 'ended';
      const active = call.state === 'active';
      const conference = others.length > 1;
      const first = others[0];

      const title = conference
        ? `Conference (${others.length + 1})`
        : first ? phonePartyLabel(first) : (call.number ? displayName(call.number) : t('call.generic'));
      const shownNumber = !conference && first && first.number && title !== first.number ? first.number
        : (!first && call.number && title !== call.number ? call.number : '');
      const status = callStatus() + (!conference && active && first && first.muted ? t('call.micMutedSuffix') : '');

      const parties = conference ? `
        <div class="call-parties">
          ${others.map(party => `
            <div class="call-party ${party.state === 'ringing' ? 'is-ringing' : ''}">
              <strong>${escapeHtml(phonePartyLabel(party))}</strong>
              <small>${party.state === 'ringing' ? t('call.ringing') : ([party.muted ? t('call.mute') : '', party.video ? t('call.video') : ''].filter(Boolean).join(' - ') || t('call.online'))}</small>
            </div>
          `).join('')}
        </div>
      ` : '';

      const senders = others.filter(party => party.video && party.state === 'active').slice(0, 2);
      const myVideo = !!(call.me && call.me.video);
      const video = active && (senders.length || myVideo) ? `
        <div class="call-video ${senders.length > 1 ? 'is-two' : ''}">
          ${senders.length ? senders.map(party => `
            <figure class="call-video__tile">
              <canvas data-video="${escapeHtml(party.key)}" aria-label="${escapeHtml(t('call.videoOf', { name: phonePartyLabel(party) }))}"></canvas>
              <figcaption>${escapeHtml(phonePartyLabel(party))}</figcaption>
            </figure>
          `).join('') : `<div class="call-video__waiting">${t('call.videoSending')}</div>`}
          ${myVideo ? '<div class="call-video__self" id="callSelf"></div>' : ''}
        </div>
      ` : '';

      const controls = callControls(active, ended);

      const actions = incoming ? `
        <div class="call-answer-row">
          <button id="declineCall" class="call-round decline large" aria-label="${t('call.decline')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-phone" transform="rotate(135 12 12)"></use></svg></button>
          <button id="acceptCall" class="call-round accept large" aria-label="${t('call.accept')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-phone"></use></svg></button>
        </div>
      ` : `
        <div class="call-controls">
          ${controls.map(control => `
            <button class="call-control ${control.on ? 'is-on' : ''}" data-control="${control.id}" ${control.enabled ? '' : 'disabled'} title="${control.enabled ? '' : escapeHtml(control.why || '')}">
              <span><svg class="i" viewBox="0 0 24 24"><use href="#icon-${control.icon}"></use></svg></span>${control.label}
            </button>
          `).join('')}
        </div>
        ${ended ? '' : `<button id="endActiveCall" class="call-hangup" aria-label="${t('call.hangUp')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-phone" transform="rotate(135 12 12)"></use></svg></button>`}
        ${ended && call.voicemail ? `
          <div class="call-voicemail">
            <button id="leaveVoicemail" class="call-voicemail__go"><svg class="i" viewBox="0 0 24 24"><use href="#icon-voicemail"></use></svg>${t('call.leaveVoicemail')}</button>
            <button id="closeEnded" class="call-voicemail__close">${t('common.close')}</button>
          </div>
        ` : ''}
      `;

      app.innerHTML = `
        <div class="call-screen ${ended ? 'is-ended' : ''} ${video ? 'has-video' : ''}">
          <div class="call-head">
            <h1>${escapeHtml(title)}</h1>
            ${shownNumber ? `<div class="call-number">${escapeHtml(shownNumber)}</div>` : ''}
            <div class="call-duration" id="callDuration">${escapeHtml(status)}</div>
          </div>
          <div class="call-middle">${parties}${video}</div>
          ${actions}
          ${active || (ended && phoneOverlay === 'voicemail') ? renderCallOverlay(others, title) : ''}
        </div>
      `;

      const leaveVoicemail = app.querySelector('#leaveVoicemail');
      if (leaveVoicemail) {
        leaveVoicemail.onclick = () => {
          // Writing takes as long as it takes: the screen stays.
          clearTimeout(phoneEndTimeout);
          phoneOverlay = 'voicemail';
          renderCallScreen();
          app.querySelector('#voicemailText')?.focus();
        };
      }
      const closeEnded = app.querySelector('#closeEnded');
      if (closeEnded) closeEnded.onclick = closeEndedCall;

      const voicemailSend = app.querySelector('#voicemailSend');
      if (voicemailSend) {
        voicemailSend.onclick = async () => {
          const text = app.querySelector('#voicemailText')?.value.trim() || '';
          if (!text) return;
          voicemailSend.disabled = true;
          const res = await nuiRequest('voicemail:leave', { content: text });
          if (res.ok) {
            push(t('voicemail.title'), t('voicemail.left'));
            closeEndedCall();
          } else {
            voicemailSend.disabled = false;
          }
        };
      }

      const selfBox = app.querySelector('#callSelf');
      if (selfBox && phoneVideo.capture) selfBox.appendChild(phoneVideo.capture.canvas);
      // A redrawn screen has fresh, empty tiles: the last frame goes straight back in.
      senders.forEach(party => paintVideoTile(party.key));

      const accept = app.querySelector('#acceptCall');
      if (accept) accept.onclick = () => nuiPost('answerCall');
      const decline = app.querySelector('#declineCall');
      if (decline) decline.onclick = hangUp;
      const end = app.querySelector('#endActiveCall');
      if (end) end.onclick = hangUp;

      app.querySelectorAll('[data-control]').forEach(button => {
        button.onclick = () => {
          const me = phoneCall.me || {};
          const control = controls.find(item => item.id === button.dataset.control);
          if (!control || !control.enabled) return;

          if (control.id === 'speaker') nuiPost('setSpeaker', { on: !me.speaker });
          if (control.id === 'mute') nuiPost('setMute', { on: !me.muted });
          if (control.id === 'video') nuiPost('setVideo', { on: !me.video });
          if (control.id === 'add' || control.id === 'keypad') {
            phoneOverlay = phoneOverlay === control.id ? null : control.id;
            renderCallScreen();
            if (phoneOverlay === 'add') app.querySelector('#callAddNumber')?.focus();
          }
          if (control.id === 'contact' && control.target) {
            PhoneIntents.contactNumber = control.target.number;
            openApp('contacts');
          }
        };
      });

      app.querySelectorAll('[data-overlay-close]').forEach(button => {
        button.onclick = () => {
          // Giving up on a voicemail closes the finished call, as Fermer does.
          if (ended) return closeEndedCall();
          phoneOverlay = null;
          renderCallScreen();
        };
      });

      app.querySelectorAll('[data-dtmf]').forEach(button => {
        button.onclick = () => {
          const digit = button.dataset.dtmf;
          playDtmf(digit);
          phoneKeypadDigits = (phoneKeypadDigits + digit).slice(-24);
          const shown = app.querySelector('#callDigits');
          if (shown) shown.textContent = phoneKeypadDigits;
          nuiPost('sendDtmf', { digit });
        };
      });

      const addInput = app.querySelector('#callAddNumber');
      if (addInput && draftAdd) addInput.value = draftAdd;
      const addTo = (number) => {
        const target = String(number || '').trim();
        if (!target) return;
        nuiPost('addToCall', { number: target, hidden });
        phoneOverlay = null;
        renderCallScreen();
      };
      app.querySelectorAll('[data-add]').forEach(button => {
        button.onclick = () => addTo(button.dataset.add);
      });
      const go = app.querySelector('#callAddGo');
      if (go) go.onclick = () => addTo(app.querySelector('#callAddNumber')?.value);

      if (phoneCallTimer) clearInterval(phoneCallTimer);
      phoneCallTimer = null;
      if (active) {
        phoneCallTimer = setInterval(() => {
          const el = app.querySelector('#callDuration');
          if (el && phoneCall && phoneCall.state === 'active') {
            const firstNow = (phoneCall.participants || [])[0];
            const solo = (phoneCall.participants || []).length <= 1;
            el.textContent = phoneCallDuration(phoneCall.answeredAt) + (solo && firstNow && firstNow.muted ? t('call.micMutedSuffix') : '');
          }
        }, 1000);
      }
    }

}
