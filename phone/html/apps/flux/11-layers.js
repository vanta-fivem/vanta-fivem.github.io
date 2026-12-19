function fluxLayers(ctx) {
  const { bx } = ctx;
  Object.assign(ctx, { openLayer, closeLayer, openDrawer, openSheet, menu, confirmBox, toast });
  /* --- Layers: side menu, compose, sheets, dialogs, toast ----------------- */

  function layer(name) {
    return bx.querySelector(`[data-layer="${name}"]`);
  }

  function openLayer(name, html) {
    const el = layer(name);
    el.innerHTML = html;
    el.classList.add('is-mounted');
    flushStyles(el);
    requestAnimationFrame(() => el.classList.add('is-open'));
    return el;
  }

  function closeLayer(name) {
    const el = layer(name);
    if (!el.classList.contains('is-mounted')) return;
    el.classList.remove('is-open');
    const done = () => {
      if (el.classList.contains('is-open')) return;
      el.classList.remove('is-mounted');
      el.innerHTML = '';
    };
    if (prefersReducedMotion()) done();
    else setTimeout(done, 260);
  }

  function openDrawer() {
    const me = bxMe();
    if (!me) return;
    const others = bxList(Flux.me.accounts).filter(account => account.id !== me.id);
    const el = openLayer('drawer', `
      <div class="bx-scrim" data-act="close-layer" data-layer-name="drawer"></div>
      <aside class="bx-drawer" aria-label="${t('flux.menu')}">
        <div class="bx-drawer__top">
          <button data-act="drawer-go" data-go="profile" aria-label="${t('flux.myProfile')}">${bxAvatar(me, 'lg')}</button>
          <div class="bx-drawer__others">
            ${others.slice(0, 2).map(account => `<button class="bx-drawer__other" data-act="switch" data-id="${account.id}" aria-label="${escapeHtml(t('flux.switchTo', { handle: account.handle }))}">${bxAvatar(account, 'sm')}${account.notifs + account.dms ? '<span class="bx-dotbadge"></span>' : ''}</button>`).join('')}
            <button class="bx-drawer__other is-more" data-act="accounts" aria-label="${t('flux.accounts')}">${bxIcon('bx-more')}</button>
          </div>
        </div>
        <button class="bx-drawer__who" data-act="drawer-go" data-go="profile">${bxName(me)}<span class="bx-handle">@${escapeHtml(me.handle)}</span></button>
        <div class="bx-drawer__counts">
          <button data-act="drawer-go" data-go="following"><strong>${bxCount(me.following)}</strong> ${t('flux.followingCount')}</button>
          <button data-act="drawer-go" data-go="followers"><strong>${bxCount(me.followers)}</strong> ${tn('flux.followers', me.followers)}</button>
        </div>
        <nav class="bx-drawer__nav">
          <button data-act="drawer-go" data-go="profile">${bxIcon('bx-user')}<span>${t('flux.profile')}</span></button>
          <button data-act="drawer-go" data-go="bookmarks">${bxIcon('bx-bookmark')}<span>${t('flux.bookmarks')}</span></button>
          <button data-act="drawer-go" data-go="messages">${bxIcon('bx-mail')}<span>${t('flux.tab.messages')}</span></button>
          <button data-act="drawer-go" data-go="accounts">${bxIcon('bx-users')}<span>${t('flux.switchAccount')}</span></button>
        </nav>
        <div class="bx-drawer__foot">
          <button data-act="drawer-go" data-go="settings">${bxIcon('gear')}<span>${t('flux.settings')}</span></button>
        </div>
      </aside>
    `);
    bxHydrate(el);
  }

  function openSheet(html, ready) {
    const el = openLayer('sheet', `
      <div class="bx-scrim" data-act="close-layer" data-layer-name="sheet"></div>
      <div class="bx-sheet" role="dialog" aria-modal="true"><div class="bx-sheet__grip"></div>${html}</div>
    `);
    bxHydrate(el);
    if (ready) ready(el.querySelector('.bx-sheet'));
  }

  // A list of choices, X's bottom sheet. items: { icon, label, danger, run }.
  function menu(items) {
    openSheet(`
      <div class="bx-menu">
        ${items.map((item, index) => `<button class="bx-menu__item${item.danger ? ' is-danger' : ''}" data-menu="${index}">${bxIcon(item.icon)}<span>${escapeHtml(item.label)}</span></button>`).join('')}
      </div>
      <button class="bx-btn bx-btn--outline bx-btn--wide bx-sheet__cancel" data-act="close-layer" data-layer-name="sheet">${t('flux.cancel')}</button>
    `, (sheet) => {
      sheet.querySelectorAll('[data-menu]').forEach(button => {
        button.onclick = () => {
          closeLayer('sheet');
          items[Number(button.dataset.menu)].run();
        };
      });
    });
  }

  function confirmBox({ title, text, confirm, danger = true }) {
    return new Promise(resolve => {
      const el = openLayer('dialog', `
        <div class="bx-scrim is-dim"></div>
        <div class="bx-dialog" role="alertdialog" aria-modal="true" aria-labelledby="bxDialogTitle">
          <h2 id="bxDialogTitle">${escapeHtml(title)}</h2>
          <p>${escapeHtml(text)}</p>
          <button class="bx-btn bx-btn--wide ${danger ? 'bx-btn--danger-solid' : 'bx-btn--inverse'}" data-dialog="yes">${escapeHtml(confirm)}</button>
          <button class="bx-btn bx-btn--outline bx-btn--wide" data-dialog="no">${t('flux.cancel')}</button>
        </div>
      `);
      const finish = (answer) => {
        closeLayer('dialog');
        resolve(answer);
      };
      el.querySelector('[data-dialog="yes"]').onclick = () => finish(true);
      el.querySelector('[data-dialog="no"]').onclick = () => finish(false);
      el.querySelector('.bx-scrim').onclick = () => finish(false);
    });
  }

  ctx.toastTimer = null;
  function toast(text, action) {
    const el = bx.querySelector('.bx-toast');
    el.innerHTML = `<span>${escapeHtml(text)}</span>${action ? `<button class="bx-toast__go">${escapeHtml(action.label)}</button>` : ''}`;
    if (action) el.querySelector('.bx-toast__go').onclick = () => {
      el.classList.remove('is-shown');
      action.run();
    };
    el.classList.add('is-shown');
    bx.classList.add('has-toast');
    clearTimeout(ctx.toastTimer);
    ctx.toastTimer = setTimeout(() => {
      el.classList.remove('is-shown');
      bx.classList.remove('has-toast');
    }, action ? 5000 : 3200);
  }

}
