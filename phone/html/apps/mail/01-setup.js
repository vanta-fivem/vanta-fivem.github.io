/* Mail, the first time on a SIM: picking the address. The server has the last
   word (taken, reserved); the page only keeps out what could never be one. */

function mailSetupView(ctx) {
  const { state } = ctx;

  ctx.showSetup = () => {
    state.view = 'setup';
    const view = renderView(ctx.holder, (el) => {
      el.innerHTML = `
        <div class="mail-setup">
          <span class="mail-setup__glyph">${ctx.icon('mail')}</span>
          <h2>${t('mail.setup.title')}</h2>
          <p>${t('mail.setup.text')}</p>
          <div class="mail-setup__field">
            <input class="mail-setup__name" maxlength="24" autocomplete="off" spellcheck="false"
              aria-label="${t('mail.setup.name')}" aria-describedby="mailSetupHelp" placeholder="${t('mail.setup.placeholder')}">
            <span class="mail-setup__domain">@${escapeHtml(state.domain)}</span>
          </div>
          <small id="mailSetupHelp" class="mail-setup__help">${t('mail.setup.rules')}</small>
          <p class="mail-error" role="alert"></p>
          <button class="ios-btn primary mail-setup__go" disabled>${t('mail.setup.create')}</button>
          <small class="mail-setup__note">${t('mail.setup.final')}</small>
        </div>
      `;
    });
    const input = view.querySelector('.mail-setup__name');
    const go = view.querySelector('.mail-setup__go');
    const error = view.querySelector('.mail-error');

    // Lower case as it is typed, and nothing an address cannot hold.
    input.addEventListener('input', () => {
      const clean = input.value.toLowerCase().replace(/[^a-z0-9._-]/g, '');
      if (clean !== input.value) input.value = clean;
      error.textContent = '';
      go.disabled = !MAIL_NAME.test(clean) || clean.includes('..');
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !go.disabled) go.click();
    });

    go.onclick = async () => {
      go.disabled = true;
      const res = await nuiRequest('mail:create', { name: input.value }, { quiet: true });
      if (state.view !== 'setup') return;
      if (!res.ok) {
        error.textContent = res.error || t('common.actionFailed');
        go.disabled = false;
        input.focus();
        return;
      }
      state.me = res.data.address;
      ctx.showList('forward');
      ctx.load();
    };
    setTimeout(() => input.focus(), 60);
  };
}
