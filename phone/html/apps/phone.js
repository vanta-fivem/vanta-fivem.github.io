registerPhoneApp('phone', {
  icon: 'phone',

  // Opening the phone lands on the lock screen; a call in progress has to win
  // over that, or answering means unlocking and hunting for the app first.
  hasLiveCall() {
    return !!phoneCall && phoneCall.state !== 'ended';
  },

  liveCallLabel() {
    if (!phoneCall) return '';
    const others = phoneCall.participants || [];
    const who = others.length > 1 ? t('call.conference') : phonePartyLabel(others[0] || { number: phoneCall.number });
    return `${who} - toucher pour revenir`;
  },

  onCallState(data) {
    const prev = phoneCall;
    const sameCall = prev && data.id && prev.id === data.id;
    setPhoneCall({
      id: data.id || (prev && prev.id) || null,
      state: data.state,
      direction: data.direction || (prev && prev.direction) || 'outgoing',
      number: data.number || (sameCall && prev.number) || (prev && prev.state === 'dialing' && prev.number) || '',
      name: data.name || null,
      hint: data.hint || null,
      participants: Array.isArray(data.participants) ? data.participants : ((prev && prev.participants) || []),
      me: data.me || (prev && prev.me) || {},
      canAdd: data.canAdd === true,
      reason: data.reason || null,
      ring: data.ring || null,
      voicemail: data.voicemail === true,
      // Rung for a job line (server/calls/07-lines.lua): its name.
      line: data.line || (sameCall && prev.line) || null,
      // The clock starts when this side hears the call connected, not when it
      // was dialled.
      answeredAt: data.state === 'active'
        ? (prev && prev.state === 'active' ? prev.answeredAt : Date.now())
        : (prev && prev.answeredAt) || null
    });

    // A call coming in has to be seen, whatever app happens to be open.
    if (data.state === 'ringing' && data.direction === 'incoming' && !phoneAppOnScreen()) {
      openApp('phone');
    }
  },

  // A frame from someone on the call. Confirmed straight away: the
  // confirmation is what lets the server send the next one, and it is about
  // the network, not this screen. Then decoded to one side and painted into
  // its tile without redrawing anything around it. Frames can overtake each
  // other on the way, so one older than a frame already here is dropped.
  onVideoFrame(data) {
    if (!data || typeof data.from !== 'string' || typeof data.image !== 'string') return;
    nuiPost('videoAck', { from: data.from });

    const from = data.from;
    const seq = Number(data.seq) || 0;
    if (seq && seq <= (phoneVideo.seqs.get(from) || 0)) return;
    phoneVideo.seqs.set(from, seq);

    const image = new Image();
    image.src = data.image;
    image.decode().then(() => {
      // A newer frame arrived while this one decoded: it will be painted instead.
      if (seq && seq !== phoneVideo.seqs.get(from)) return;
      phoneVideo.images.set(from, image);
      paintVideoTile(from);
    }).catch(() => {});
  },

  onVideoUploadAck() {
    phoneVideo.inflight.shift();
    pumpPhoneVideo();
  },

  onDtmf(data) {
    if (data) playDtmf(data.digit);
  },

  // A voicemail arriving while the app is open: the history and the
  // voicemail tab both change.
  onPush() {
    if (phoneRerender && phoneAppOnScreen() && !phoneCall) phoneRerender(true);
  },

  async render(root, Phone) {
    const ctx = { root, Phone };
    phoneRenderSetup(ctx);
    phoneRenderCall(ctx);
    phoneRenderCallScreen(ctx);
    phoneRenderTabs(ctx);
    phoneContactsTab(ctx);
    await phoneRenderTabsMore(ctx);
  }
});
