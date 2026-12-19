const FluxDemo = (() => {
  const { me, ok, fail, accountActions, feedActions, postActions, messageActions } = FluxDemoKit;
  const { db } = FluxDemoKit;

  function request(action, payload) {
    if (typeof demoState !== 'undefined' && demoState.settings && demoState.settings.airplane) {
      return fail('Mode avion active - Flux est hors ligne.', { offline: true });
    }
    const viewer = me().active;
    const p = payload || {};

    let result = accountActions(action, p, viewer);
    if (result) return result;
    if (!viewer) return fail('Connecte-toi a Flux.', { signedOut: true });
    result = feedActions(action, p, viewer);
    if (result) return result;
    result = postActions(action, p, viewer);
    if (result) return result;
    result = messageActions(action, p, viewer);
    if (result) return result;
    return fail(`Demo: action inconnue ${action}`);
  }


  function badges() {
    const active = me().active;
    return {
      fluxNotifs: db.notifications.filter(n => n.account === active && !n.seen).length,
      fluxDms: db.dms.filter(d => d.to === active && !d.read).length
    };
  }

  return { request, badges };
})();
