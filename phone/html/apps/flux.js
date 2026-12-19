/* --- The app ------------------------------------------------------------------ */

registerPhoneApp('flux', {
  icon: 'flux',

  // Live events while Flux is on screen: a new post, a notification, a message.
  onLive(data) {
    if (Flux.app) Flux.app.onLive(data || {});
  },

  render(root) {
    Flux.app = fluxApp(root);
    onAppTeardown(() => {
      if (Flux.app) Flux.app.dispose();
      Flux.app = null;
    });
  }
});

function fluxApp(root) {
  const ctx = { root };
  fluxShell(ctx);
  fluxPagesNav(ctx);
  fluxPageTimeline(ctx);
  fluxPageSearch(ctx);
  fluxPageMessages(ctx);
  fluxPageAccount(ctx);
  fluxAuth(ctx);
  fluxLayers(ctx);
  fluxCompose(ctx);
  fluxActions(ctx);
  fluxClicks(ctx);

  return {
    onLive: ctx.onLive,
    dispose() {
      ctx.state.disposed = true;
      clearTimeout(ctx.toastTimer);
      ctx.stack.forEach(page => page.dispose && page.dispose());
    }
  };
}

// The blue counts on the Notifications and Messages tabs, from the phone's
// badges (main.js keeps them current).
function applyFluxBadges() {
  const badges = (typeof Phone !== 'undefined' && Phone.state.badges) || {};
  setBadge(document.querySelector('.bx-tabbar [data-tab="notifications"]'), badges.fluxNotifs || 0, 'bx-tabbadge');
  setBadge(document.querySelector('.bx-tabbar [data-tab="messages"]'), badges.fluxDms || 0, 'bx-tabbadge');
}
