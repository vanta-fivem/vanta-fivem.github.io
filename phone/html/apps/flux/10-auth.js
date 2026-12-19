function fluxAuth(ctx) {
  const { bx, state, makePage, push, resetTo, pageThread } = ctx;
  Object.assign(ctx, { pageAuth, showOffline, applyMe, loadMe });
  /* Signed out: the welcome screen, signing up and signing in. */
  function pageWelcome() {
    return makePage('bx-page--welcome', `
      <div class="bx-scroll bx-welcome">
        <svg class="bx-welcome__logo" viewBox="0 0 24 24" role="img" aria-label="Flux"><use href="#icon-flux"></use></svg>
        <h1>${t('flux.welcomeTitle')}</h1>
        <p>${t('flux.welcomeJoin')}</p>
        <button class="bx-btn bx-btn--inverse bx-btn--wide" data-act="auth" data-mode="register">${t('flux.createAccount')}</button>
        <div class="bx-welcome__or"><span>ou</span></div>
        <button class="bx-btn bx-btn--outline bx-btn--wide is-blue" data-act="auth" data-mode="login">${t('flux.login')}</button>
        <small>${t('flux.welcomeNote')}</small>
      </div>
    `, { tabbar: false });
  }

  function pageAuth(mode, adding) {
    const register = mode === 'register';
    const page = makePage('bx-page--auth', `
      <header class="bx-head">
        <button class="bx-head__back" data-act="back" aria-label="${t('flux.back')}">${bxIcon('bx-back')}</button>
        <svg class="bx-logo" viewBox="0 0 24 24" role="img" aria-label="Flux"><use href="#icon-flux"></use></svg>
        <div class="bx-head__right"></div>
      </header>
      <div class="bx-scroll">
        <form class="bx-form bx-auth" autocomplete="off">
          <h1>${register ? t('flux.createYourAccount') : t('flux.signInTitle')}</h1>
          ${register ? `<label class="bx-field"><span>${t('flux.name')}</span><input name="name" maxlength="50" placeholder="${t('flux.namePlaceholder')}"></label>` : ''}
          <label class="bx-field"><span>${t('flux.handle')}</span><span class="bx-field__at"><b>@</b><input name="handle" maxlength="15" placeholder="${register ? t('flux.handleNew') : t('flux.handleYours')}" autocapitalize="off" spellcheck="false" autocomplete="username"></span></label>
          <label class="bx-field"><span>${t('flux.password')}</span><span class="bx-field__pw"><input type="password" name="password" maxlength="64" data-enter="#bxAuthSubmit" autocomplete="${register ? 'new-password' : 'current-password'}"><button type="button" class="bx-iconbtn" data-pw aria-label="${t('flux.showPassword')}">${bxIcon('bx-eye')}</button></span></label>
          ${register ? `<p class="bx-form__hint">${t('flux.passwordRule')}</p>` : ''}
          <p class="bx-form__error" role="alert"></p>
          <button type="button" id="bxAuthSubmit" class="bx-btn bx-btn--inverse bx-btn--wide">${register ? t('flux.createTheAccount') : t('flux.login')}</button>
          <button type="button" class="bx-textbtn" data-act="auth" data-mode="${register ? 'login' : 'register'}" data-replace="1">${register ? t('flux.haveAccount') : t('flux.noAccountYet')}</button>
        </form>
      </div>
    `, { tabbar: false, adding });

    const form = page.el.querySelector('form');
    const error = form.querySelector('.bx-form__error');
    const submit = form.querySelector('#bxAuthSubmit');
    const toggle = form.querySelector('[data-pw]');
    toggle.onclick = () => {
      const shown = form.password.type === 'text';
      form.password.type = shown ? 'password' : 'text';
      toggle.innerHTML = bxIcon(shown ? 'bx-eye' : 'bx-eye-off');
      toggle.setAttribute('aria-label', shown ? t('flux.showPassword') : t('flux.hidePassword'));
    };
    submit.onclick = async () => {
      const payload = { handle: form.handle.value.trim().replace(/^@/, ''), password: form.password.value };
      if (register) payload.name = form.name.value.trim();
      if (register && !payload.name) { error.textContent = t('flux.needName'); return; }
      if (!payload.handle) { error.textContent = t('flux.needHandle'); return; }
      if (!payload.password) { error.textContent = t('flux.needPassword'); return; }
      error.textContent = '';
      submit.disabled = true;
      const res = await nuiRequest(register ? 'flux:register' : 'flux:login', payload, { quiet: true });
      submit.disabled = false;
      if (!res.ok) {
        if (res.data && res.data.offline) return showOffline();
        error.textContent = res.error || t('flux.failed');
        return;
      }
      applyMe(res.data);
      ctx.toast(register ? t('flux.welcomeUser', { handle: payload.handle }) : t('flux.signedIn'));
    };
    setTimeout(() => (register ? form.name : form.handle).focus(), 60);
    return page;
  }

  function showOffline() {
    state.tab = 'home';
    resetTo(makePage('bx-page--offline', `
      <div class="bx-scroll bx-welcome">
        <svg class="bx-welcome__logo" viewBox="0 0 24 24" role="img" aria-label="Flux"><use href="#icon-flux"></use></svg>
        <h1>${t('flux.offline')}</h1>
        <p>${t('flux.offlineHint')}</p>
        <button class="bx-btn bx-btn--outline bx-btn--wide" data-act="retry">${t('flux.retry')}</button>
      </div>
    `, { tabbar: false }));
  }

  /* --- Who is signed in --------------------------------------------------- */

  function applyMe(data, keepPage) {
    Flux.me = data || { accounts: [] };
    bxList(Flux.me.accounts).forEach(account => {
      Flux.accounts[account.id] = { ...(Flux.accounts[account.id] || {}), ...account };
    });
    Flux.blocked = new Set(bxList(Flux.me.blocked));
    Flux.muted = new Set(bxList(Flux.me.muted));
    refreshBadges();
    if (keepPage) {
      bx.querySelectorAll('.bx-head__me').forEach(button => {
        button.innerHTML = bxAvatar(bxMe(), 'sm');
        bxHydrate(button);
      });
      return;
    }
    if (!Flux.me.active) {
      state.tab = 'home';
      resetTo(pageWelcome());
      return;
    }
    state.tab = 'home';
    resetTo(ctx.pageHome());
    // Opened from a post sent by text.
    if (PhoneIntents.fluxPost) {
      const id = Number(PhoneIntents.fluxPost);
      PhoneIntents.fluxPost = '';
      if (id) push(pageThread(id));
    }
  }

  async function loadMe() {
    if (Phone.state.settings && Phone.state.settings.airplane) return showOffline();
    const res = await nuiRequest('flux:me', {}, { quiet: true });
    if (state.disposed) return;
    if (!res.ok) {
      if (res.data && res.data.offline) return showOffline();
      resetTo(makePage('bx-page--offline', `<div class="bx-scroll bx-welcome">${bxEmpty(t('flux.noAnswer'), res.error || t('flux.noAnswerHint'), `<button class="bx-btn bx-btn--outline" data-act="retry">${t('flux.retry')}</button>`)}</div>`, { tabbar: false }));
      return;
    }
    applyMe(res.data);
  }

}
