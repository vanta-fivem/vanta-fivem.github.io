function fluxPagesNav(ctx) {
  const { bx, pagesEl, fab, state, top } = ctx;
  Object.assign(ctx, { makePage, push, back, resetTo, setTab, rootHeader, subHeader, drawItems });
  /* --- Pages ---------------------------------------------------------------- */

  function makePage(className, html, extra = {}) {
    const el = document.createElement('section');
    el.className = `bx-page ${className}`;
    el.innerHTML = html;
    return { el, scroller: el.querySelector('.bx-scroll') || el, tabbar: true, fab: null, ...extra };
  }

  function mount(page, direction) {
    pagesEl.appendChild(page.el);
    if (!direction || prefersReducedMotion()) return;
    const el = page.el;
    el.classList.add(direction === 'back' ? 'bx-from-left' : 'bx-from-right');
    flushStyles(el);
    requestAnimationFrame(() => {
      el.classList.add('bx-moving');
      el.classList.remove('bx-from-left', 'bx-from-right');
      afterTransition(el, () => el.classList.remove('bx-moving'));
    });
  }

  function push(page) {
    const current = top();
    if (current) {
      current.scrollTop = current.scroller.scrollTop;
      current.el.remove();
    }
    ctx.stack.push(page);
    mount(page, current ? 'forward' : null);
    syncChrome();
    if (page.load) page.load();
  }

  function back() {
    if (ctx.stack.length <= 1) return;
    const leaving = ctx.stack.pop();
    leaving.el.remove();
    if (leaving.dispose) leaving.dispose();
    const page = top();
    mount(page, 'back');
    page.scroller.scrollTop = page.scrollTop || 0;
    syncChrome();
    if (page.onReturn) page.onReturn();
  }

  function resetTo(page) {
    ctx.stack.forEach(old => {
      old.el.remove();
      if (old.dispose) old.dispose();
    });
    ctx.stack = [];
    pagesEl.innerHTML = '';
    push(page);
  }

  function rootPage(tab) {
    if (tab === 'search') return ctx.pageSearch('', true);
    if (tab === 'notifications') return ctx.pageNotifications();
    if (tab === 'messages') return ctx.pageMessages();
    return ctx.pageHome();
  }

  function setTab(tab) {
    if (!Flux.me || !Flux.me.active) return;
    const page = top();
    // The tab already open: back to the top of it, then reloaded.
    if (tab === state.tab && ctx.stack.length === 1 && page) {
      if (page.scroller.scrollTop > 4) page.scroller.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      else if (page.load) page.load();
      return;
    }
    state.tab = tab;
    resetTo(rootPage(tab));
  }

  function syncChrome() {
    const page = top();
    bx.classList.toggle('no-tabbar', !page || page.tabbar === false);
    fab.hidden = !page || !page.fab;
    if (page && page.fab) {
      fab.innerHTML = bxIcon(page.fab === 'dm' ? 'bx-mail-plus' : 'bx-plus');
      fab.setAttribute('aria-label', page.fab === 'dm' ? t('flux.newMessage') : t('flux.post'));
    }
    bx.querySelectorAll('.bx-tab').forEach(button => {
      const on = button.dataset.tab === state.tab;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-current', on ? 'page' : 'false');
    });
    applyFluxBadges();
  }

  function rootHeader(title, right = '') {
    return `
      <header class="bx-head">
        <button class="bx-head__me" data-act="drawer" aria-label="${t('flux.openMenu')}">${bxAvatar(bxMe(), 'sm')}</button>
        <div class="bx-head__title">${title}</div>
        <div class="bx-head__right">${right}</div>
      </header>`;
  }

  function subHeader(title, subtitle = '', right = '') {
    return `
      <header class="bx-head${right ? ' has-action' : ''}">
        <button class="bx-head__back" data-act="back" aria-label="${t('flux.back')}">${bxIcon('bx-back')}</button>
        <div class="bx-head__title is-left"><strong>${title}</strong>${subtitle ? `<small>${subtitle}</small>` : ''}</div>
        <div class="bx-head__right">${right}</div>
      </header>`;
  }

  // Draws a list of { id, by } items into `list`, every picture included.
  function drawItems(list, items, empty) {
    const html = bxList(items).map(item => bxPostHtml(Flux.posts[item.id], { by: item.by })).join('');
    list.innerHTML = html || empty;
    bxHydrate(list);
  }

}
