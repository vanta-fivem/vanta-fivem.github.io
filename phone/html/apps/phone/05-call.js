function phoneRenderCall(ctx) {
  const { hidden } = ctx;
  Object.assign(ctx, { startCall, hangUp, callStatus, callControls, renderCallOverlay });
    // { video: true }: a video call - the video goes on once it is answered
    // (setPhoneCall), the server taking it only on a call under way.
    function startCall(number, { video = false } = {}) {
      const target = String(number || ctx.dialNumber || '').trim();
      if (!target || phoneCall) return;
      phoneWantsVideo = video;

      setPhoneCall({ state: 'dialing', direction: 'outgoing', number: target, name: null, reason: null, answeredAt: null });
      nuiPost('startCall', { number: target, hidden });

      // If nothing comes back, do not sit on "Appel..." forever.
      phoneDialTimeout = setTimeout(() => {
        if (phoneCall && phoneCall.state === 'dialing') {
          setPhoneCall({ ...phoneCall, state: 'ended', reason: 'noresponse' });
        }
      }, 6000);
    }

    // Declining, cancelling and hanging up are the same button and the same
    // event; the server decides which it was and answers with "ended". If it
    // never does, the screen still closes.
    function hangUp() {
      nuiPost('hangUp');
      phoneHangTimeout = setTimeout(() => {
        if (phoneCall && phoneCall.state !== 'ended') {
          setPhoneCall({ ...phoneCall, state: 'ended', reason: 'hangup' });
        }
      }, 3000);
    }

    function callStatus() {
      if (phoneCall.state === 'dialing') return t('call.dialing');
      if (phoneCall.state === 'ringing' && phoneCall.direction === 'incoming') return phoneCall.line ? t('call.lineIncoming', { line: phoneCall.line }) : t('call.incoming');
      if (phoneCall.state === 'ringing') return t('call.ringing');
      if (phoneCall.state === 'active') return phoneCallDuration(phoneCall.answeredAt);
      const ending = CALL_ENDINGS[phoneCall.reason];
      return ending ? ending(phoneCall) : t('call.ended');
    }

    // Each control does what its label says, or is greyed out and says why:
    // a button that looks pressable and does nothing was the old screen.
    function callControls(active, ended) {
      const me = phoneCall.me || {};
      const others = phoneCall.participants || [];
      // Contacts needs a number this side is allowed to know. A hidden caller,
      // or someone added by a third party, has none - so the button cannot
      // hand over what the screen never received.
      const contactTarget = others.find(party => party.number);

      return [
        { id: 'speaker', icon: 'speaker', label: t('call.speaker'), on: me.speaker, enabled: active },
        { id: 'mute', icon: 'mic-slash', label: t('call.mute'), on: me.muted, enabled: active },
        { id: 'video', icon: 'video', label: t('call.video'), on: me.video, enabled: active },
        { id: 'add', icon: 'person-plus', label: t('call.add'), on: phoneOverlay === 'add', enabled: active && phoneCall.canAdd, why: t('call.full') },
        { id: 'keypad', icon: 'grid', label: t('call.keypad'), on: phoneOverlay === 'keypad', enabled: active },
        { id: 'contact', icon: 'person', label: t('app.contacts'), on: false, enabled: !!contactTarget && !ended, why: t('call.hiddenNumber'), target: contactTarget }
      ];
    }

    function renderCallOverlay(others, title) {
      // Voicemail: the call went unanswered, so this side writes what it
      // would have said. The server already knows which line it is for.
      if (phoneOverlay === 'voicemail') {
        return `
          <div class="call-overlay">
            <strong class="call-overlay__title">${escapeHtml(t('call.voicemailFor', { name: title }))}</strong>
            <span class="call-overlay__hint">${t('call.voicemailHint')}</span>
            <textarea id="voicemailText" class="textarea call-voicemail__text" maxlength="500" placeholder="${t('call.voicemailPlaceholder')}" data-enter="#voicemailSend"></textarea>
            <div class="call-overlay__actions">
              <button class="call-overlay__close" data-overlay-close>${t('common.cancel')}</button>
              <button id="voicemailSend" class="call-overlay__go">${t('common.send')}</button>
            </div>
          </div>
        `;
      }

      if (phoneOverlay === 'keypad') {
        return `
          <div class="call-overlay">
            <div class="call-keypad__digits" id="callDigits">${escapeHtml(phoneKeypadDigits)}</div>
            <div class="phone-keypad call-keypad">
              ${['1','2','3','4','5','6','7','8','9','*','0','#'].map(key => `<button data-dtmf="${key}">${key}</button>`).join('')}
            </div>
            <button class="call-overlay__close" data-overlay-close>${t('call.hide')}</button>
          </div>
        `;
      }

      if (phoneOverlay === 'add') {
        const onCall = new Set(others.map(party => party.number).filter(Boolean));
        const picks = phoneContacts.filter(contact => contact.number && !onCall.has(contact.number)).slice(0, 5);
        return `
          <div class="call-overlay">
            <strong class="call-overlay__title">${t('call.addTitle')}</strong>
            <input id="callAddNumber" class="input" placeholder="${numberExample()}" data-enter="#callAddGo">
            <div class="call-add__contacts">
              ${picks.map(contact => `
                <button class="call-add__pick" data-add="${escapeHtml(contact.number)}">
                  <strong>${escapeHtml(contact.name)}</strong><small>${escapeHtml(contact.number)}</small>
                </button>
              `).join('')}
            </div>
            <div class="call-overlay__actions">
              <button class="call-overlay__close" data-overlay-close>${t('common.cancel')}</button>
              <button id="callAddGo" class="call-overlay__go">${t('call.callAction')}</button>
            </div>
          </div>
        `;
      }

      return '';
    }

}
