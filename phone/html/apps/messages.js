// Icons of the redesigned Messages (css/64-messages.css): the chevron of a
// row, the compose button, the send arrow.
registerIcons(`
  <symbol id="icon-chevron-right" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m9 5 7 7-7 7"/></symbol>
  <symbol id="icon-compose" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M11 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V13"/><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" d="m18.4 3.6 2 2-8.3 8.3-2.8.8.8-2.8Z"/></symbol>
  <symbol id="icon-arrow-up" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M12 19V5.5M6 11.5l6-6 6 6"/></symbol>
`);

let activeSmsNumber = '';
let activeGroupId = 0;     // the group conversation on screen (messages/06-group.js)
let messagesRedraw = null;

// Photos in conversations are fetched one at a time, by message id, and kept
// here so scrolling back through a thread does not fetch them again. Only the
// small copies: the full photo is asked for when one is opened.
const smsThumbs = new Map();

// kind: 'messages' for a text, 'groups' for a group's message (their ids are
// from two tables, so kept apart).
function loadSmsThumb(id, kind = 'messages') {
  const key = kind === 'groups' ? `g${id}` : id;
  if (!smsThumbs.has(key)) {
    smsThumbs.set(key, nuiRequest(`${kind}:media`, { id }, { quiet: true }).then(res => {
      const image = res.ok && res.data ? String(res.data.image || '') : '';
      // A failed load is forgotten, so the next look tries again.
      if (!image.startsWith('data:image/')) {
        smsThumbs.delete(key);
        return '';
      }
      return image;
    }));
  }
  return smsThumbs.get(key);
}

registerPhoneApp('messages', {
  icon: 'messages',

  // main.js calls this when a text arrives and this app is the one on screen.
  onPush() {
    if (messagesRedraw) messagesRedraw();
  },

  async render(root, Phone) {
    const ctx = { root, Phone };
    messagesSetup(ctx);
    messagesActions(ctx);
    messagesList(ctx);
    messagesThread(ctx);
    messagesGroup(ctx);
    messagesGroupInfo(ctx);
    await messagesStart(ctx);
  }
});
