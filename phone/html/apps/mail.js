/* Mail: one address per SIM, picked the first time the app opens; mails
   between players, and from other resources (server/requests/12-mail-*.lua,
   13-mail.lua). The list carries the start of each mail; the whole of it and
   its photos are asked for when it is opened. The screens are in apps/mail/. */

registerIcons(`
  <symbol id="icon-compose" viewBox="0 0 24 24"><path d="M11 4.6H6.4A2.4 2.4 0 0 0 4 7v10.6A2.4 2.4 0 0 0 6.4 20H17a2.4 2.4 0 0 0 2.4-2.4V13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="m10 14 .6-3.1 7.6-7.6a1.6 1.6 0 0 1 2.3 2.3l-7.6 7.6L10 14Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></symbol>
  <symbol id="icon-reply" viewBox="0 0 24 24"><path d="M10 5.5 4 11l6 5.5M4.6 11H14a6 6 0 0 1 6 6v1.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></symbol>
  <symbol id="icon-paperclip" viewBox="0 0 24 24"><path d="m19 11.4-7.1 7.1a4.6 4.6 0 0 1-6.5-6.5l7.4-7.4a3.1 3.1 0 0 1 4.4 4.4l-7.3 7.3a1.5 1.5 0 0 1-2.2-2.1l6.6-6.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></symbol>
`);

// What the page and the server both hold to (12-mail-deliver.lua).
const MAIL_LIMITS = { subject: 120, body: 4000, photos: 4 };
const MAIL_NAME = /^[a-z0-9][a-z0-9._-]{1,22}[a-z0-9]$/;

// The open app, told about a mail arriving while it is on screen.
const Mail = { live: null };

registerPhoneApp('mail', {
  icon: 'mail',

  onPush() {
    if (Mail.live) Mail.live();
  },

  render(root) {
    root.innerHTML = `
      <div class="ios-app mail-app">
        <div class="mail-holder"></div>
        <div class="mail-panel"></div>
      </div>
    `;
    const ctx = {
      holder: root.querySelector('.mail-holder'),
      panel: root.querySelector('.mail-panel'),
      // view: 'setup', 'list', 'read' or 'compose'. loaded: the box the list
      // holds, once its answer is in.
      state: { me: '', domain: '', box: 'inbox', mails: [], loaded: '', query: '', view: '' },
      icon: (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${name}"></use></svg>`,
      // Who a mail is from, or for in Sent: the contact's name, the name a
      // resource gave, or the address.
      who(mail, box) {
        if (box === 'sent') return mail.to_contact || mail.to_address || t('mail.noAddress');
        return mail.from_contact || mail.from_name || mail.from_address;
      },
      date: (mail) => new Date((Number(mail.ts) || 0) * 1000),
      // Asked of a sheet over the app: a choice, then onConfirm.
      confirm({ title, text, confirm, cancel = t('common.cancel'), onConfirm }) {
        const panel = ctx.panel;
        presentSheet(panel, () => {
          panel.innerHTML = `
            <div class="ios-sheet" role="dialog" aria-label="${escapeHtml(title)}">
              <div class="ios-sheet__bar"></div>
              <div class="ios-large-title compact">${escapeHtml(title)}</div>
              <p class="muted">${escapeHtml(text)}</p>
              <div class="ios-list inset">
                <button class="ios-row danger" data-act="confirm">${escapeHtml(confirm)}</button>
                <button class="ios-row" data-act="cancel">${escapeHtml(cancel)}</button>
              </div>
            </div>
          `;
          panel.querySelector('[data-act="cancel"]').onclick = () => dismissSheet(panel);
          panel.querySelector('[data-act="confirm"]').onclick = () => {
            dismissSheet(panel);
            onConfirm();
          };
        });
      }
    };

    mailSetupView(ctx);
    mailListView(ctx);
    mailReadView(ctx);
    mailComposeView(ctx);

    // A mail landing while the list is showing: it appears there.
    Mail.live = () => {
      if (ctx.state.view === 'list' && ctx.state.box === 'inbox') ctx.load();
    };
    // Leaving the app: the photo viewer sits on the app screen, outside it.
    onAppTeardown(() => {
      Mail.live = null;
      ctx.closeViewer();
    });

    nuiRequest('mail:me').then(res => {
      if (!res.ok) return;
      ctx.state.me = res.data.address || '';
      ctx.state.domain = res.data.domain || '';
      if (!ctx.state.me) return ctx.showSetup();
      ctx.showList();
      ctx.load();
    });
  }
});
