// The room open on screen, so a message arriving for it lands in it.
let darkchatOnMessage = null;
// The room this phone is in, kept while the app is closed: the server keeps
// the player in it until they leave, and its messages keep notifying.
const darkchatSession = { room: '', members: 0, pseudo: 'anon' };

registerPhoneApp('darkchat', {
  icon: 'terminal',

  // main.js hands over each message from a room; true means it was shown in
  // the open room, so no notification is needed on top of it.
  onMessage(data) {
    return darkchatOnMessage ? darkchatOnMessage(data) : false;
  },

  render(root) {
    const session = darkchatSession;
    root.innerHTML = `
      <div class="ios-app darkchat-app">
        <div id="dcRoot"></div>
        <div id="dcPanel"></div>
      </div>
    `;

    const holder = root.querySelector('#dcRoot');
    const panel = root.querySelector('#dcPanel');

    function renderRooms(direction) {
      renderView(holder, (view) => {
      view.innerHTML = `
        <div class="ios-large-title">
          <span>Dark Chat</span>
          <button id="dcNewRoom" class="ios-circle-btn subtle" aria-label="${t('darkchat.newRoom')}">+</button>
        </div>
        <div class="ios-list">
          ${session.room ? `
            <button class="ios-row" id="dcOpenCurrent">
              <span class="call-type"><svg class="i" viewBox="0 0 24 24"><use href="#icon-terminal"></use></svg></span>
              <span class="ios-row-main"><strong>${escapeHtml(session.room)}</strong><small>${t('darkchat.activeRoom', { pseudo: escapeHtml(session.pseudo) })}</small></span>
              <span class="ios-chevron">&gt;</span>
            </button>
          ` : `
            ${emptyState({ glyph: 'terminal', title: t('darkchat.noRooms'), subtitle: t('darkchat.noRoomsHint'), compact: true })}
          `}
        </div>
      `;
      view.querySelector('#dcNewRoom').onclick = showRoomModal;
      const open = view.querySelector('#dcOpenCurrent');
      if (open) open.onclick = () => renderChat('forward');
      }, direction);
    }

    // The server no longer counts this phone in the room (it left, or the
    // server restarted): nothing to show from it any more.
    function forgetRoom() {
      session.room = '';
      session.members = 0;
      renderRooms('back');
    }

    function enterRoom(code, members) {
      session.room = code;
      session.members = Number(members) || 1;
      dismissSheet(panel);
      renderChat('forward');
    }

    function showRoomModal() {
      presentSheet(panel, () => {
      panel.innerHTML = `
        <div class="ios-sheet dark-modal">
          <div class="ios-sheet__bar"></div>
          <div class="ios-large-title compact">${t('darkchat.room')}</div>
          <p>${t('darkchat.roomHint')}</p>
          <input id="dcCode" class="input" placeholder="${t('darkchat.code')}" maxlength="6" autocomplete="off" data-enter="#dcJoin">
          <input id="dcPseudo" class="input" placeholder="${t('darkchat.pseudo')}" maxlength="40" value="${escapeHtml(session.pseudo)}">
          <div class="row">
            <button id="dcCancel" class="ios-btn">${t('common.cancel')}</button>
            <button id="dcCreate" class="ios-btn">${t('darkchat.create')}</button>
            <button id="dcJoin" class="ios-btn primary">${t('darkchat.join')}</button>
          </div>
        </div>
      `;
      const create = panel.querySelector('#dcCreate');
      const join = panel.querySelector('#dcJoin');
      // One request at a time: a double tap made two rooms.
      const busy = (on) => { create.disabled = on; join.disabled = on; };
      panel.querySelector('#dcCancel').onclick = () => dismissSheet(panel);
      create.onclick = async () => {
        session.pseudo = panel.querySelector('#dcPseudo').value.trim() || 'anon';
        busy(true);
        const room = await nuiRequest('darkchat:create');
        busy(false);
        if (room.ok) enterRoom(room.data.code, room.data.members);
      };
      join.onclick = async () => {
        session.pseudo = panel.querySelector('#dcPseudo').value.trim() || 'anon';
        const code = panel.querySelector('#dcCode').value.trim().toUpperCase();
        if (!code) return;
        busy(true);
        const joined = await nuiRequest('darkchat:join', { code });
        busy(false);
        if (joined.ok) enterRoom(code, joined.data.members);
      };
      });
    }

    async function renderChat(direction) {
      renderView(holder, (view) => {
      view.innerHTML = `
        <div class="conversation-header dark-header">
          <button id="dcBack" class="ios-circle-btn subtle" data-header-back aria-label="${t('common.back')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-chevron-left"></use></svg></button>
          <div><strong>${escapeHtml(session.room || t('darkchat.room'))}</strong><small id="dcMembers">${tn('darkchat.online', session.members)}</small></div>
          <button id="dcLeave" class="ios-circle-btn subtle" aria-label="${t('darkchat.leave')}" title="${t('darkchat.leave')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-close"></use></svg></button>
        </div>
        <div id="dcMessages" class="conversation-body"></div>
        <div class="message-compose">
          <textarea id="dcText" class="message-input" placeholder="${t('darkchat.placeholder')}"></textarea>
          <button id="dcSend" class="ios-circle-btn send" aria-label="${t('common.send')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-send"></use></svg></button>
        </div>
      `;
      view.querySelector('#dcBack').onclick = () => renderRooms('back');
      // Leaving is leaving: no more messages from this room.
      view.querySelector('#dcLeave').onclick = async () => {
        await nuiRequest('darkchat:leave', { code: session.room }, { quiet: true });
        forgetRoom();
      };
      const send = view.querySelector('#dcSend');
      send.onclick = async () => {
        const text = view.querySelector('#dcText').value.trim();
        if (!text || send.disabled) return;
        send.disabled = true;
        const sent = await nuiRequest('darkchat:send', { code: session.room, pseudo: session.pseudo, content: text });
        send.disabled = false;
        if (sent.ok) {
          view.querySelector('#dcText').value = '';
          loadMessages();
        } else if (sent.data && sent.data.left) {
          forgetRoom();
        }
      };
      }, direction);

      await loadMessages();
    }

    async function loadMessages() {
      const res = await nuiRequest('darkchat:messages', { code: session.room });
      const list = holder.querySelector('#dcMessages');
      if (!list) return;
      if (!res.ok) {
        if (res.data && res.data.left) forgetRoom();
        return;
      }
      const data = res.data || {};
      const messages = Array.isArray(data.messages) ? data.messages : [];
      session.members = Number(data.members) || session.members;
      const count = holder.querySelector('#dcMembers');
      if (count) count.textContent = tn('darkchat.online', session.members);

      // A room is several people talking, so every incoming run is labelled
      // with its pseudo in a colour derived from the name itself.
      renderConversation(list, messages.map(message => ({
        id: message.id,
        mine: message.pseudo === session.pseudo,
        author: message.pseudo,
        time: message.timestamp,
        text: message.content || ''
      })), {
        variant: 'dark',
        showAuthor: true,
        empty: {
          glyph: 'terminal',
          title: t('darkchat.empty'),
          subtitle: t('darkchat.emptyHint')
        }
      });
    }

    darkchatOnMessage = (data) => {
      if (!data || !session.room || String(data.code || '').toUpperCase() !== session.room) return false;
      if (!holder.querySelector('#dcMessages')) return false;
      loadMessages();
      return true;
    };
    onAppTeardown(() => { darkchatOnMessage = null; });

    renderRooms();
  }
});
