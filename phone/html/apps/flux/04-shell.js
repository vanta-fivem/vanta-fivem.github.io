function fluxShell(ctx) {
  const { root } = ctx;
  Object.assign(ctx, { call });
  root.innerHTML = `
    <div class="bx">
      <div class="bx-pages">${bxLoading()}</div>
      <nav class="bx-tabbar" aria-label="${t('flux.navigation')}">
        ${[['home', t('flux.tab.home'), 'home'], ['search', t('flux.tab.search'), 'search'], ['notifications', t('flux.tab.notifications'), 'bell'], ['messages', t('flux.tab.messages'), 'mail']].map(([tab, label, icon]) => `
          <button class="bx-tab" data-act="tab" data-tab="${tab}" aria-label="${label}">
            ${bxIcon(`bx-${icon}`, 'bx-tab__off')}${bxIcon(`bx-${icon}-fill`, 'bx-tab__on')}
          </button>`).join('')}
      </nav>
      <button class="bx-fab" data-act="fab" aria-label="${t('flux.post')}" hidden>${bxIcon('bx-plus')}</button>
      <div class="bx-layer" data-layer="drawer"></div>
      <div class="bx-layer" data-layer="modal"></div>
      <div class="bx-layer" data-layer="sheet"></div>
      <div class="bx-layer" data-layer="dialog"></div>
      <div class="bx-picker"></div>
      <div class="bx-toast" role="status" aria-live="polite"></div>
    </div>
  `;

  const bx = root.querySelector('.bx');
  const pagesEl = bx.querySelector('.bx-pages');
  const fab = bx.querySelector('.bx-fab');
  const picker = bx.querySelector('.bx-picker');
  const state = { tab: 'home', homeTab: 'foryou', fresh: [], disposed: false };
  ctx.stack = [];

  const top = () => ctx.stack[ctx.stack.length - 1];

  /* --- Talking to the server ---------------------------------------------- */

  // Quiet: Flux says what went wrong itself, in its own toast. Airplane mode
  // and a signed-out account each have their own screen.
  async function call(action, payload = {}) {
    const res = await nuiRequest(action, payload, { quiet: true });
    if (state.disposed) return { ok: false };
    if (!res.ok) {
      const data = res.data || {};
      if (data.offline) ctx.showOffline();
      else if (data.signedOut) ctx.loadMe();
      else ctx.toast(res.error || t('flux.actionFailed'));
    }
    return res;
  }

  Object.assign(ctx, { bx, pagesEl, fab, picker, state, top });
}
