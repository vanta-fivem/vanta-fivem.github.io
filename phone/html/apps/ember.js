/* --- The app ------------------------------------------------------------------ */

registerPhoneApp('ember', {
  icon: 'heart',

  // Live events while Ember is on screen: a like, a match, a message, a "Vu".
  onLive(data) {
    if (Ember.app) Ember.app.onLive(data || {});
  },

  render(root) {
    Ember.app = emberApp(root);
    onAppTeardown(() => {
      if (Ember.app) Ember.app.dispose();
      Ember.app = null;
    });
  }
});

function emberApp(root) {
  const ctx = { root };
  emberShell(ctx);
  emberDeck(ctx);
  emberProfileView(ctx);
  emberBrowse(ctx);
  emberMessages(ctx);
  emberChat(ctx);
  emberMe(ctx);
  emberEditor(ctx);
  emberSettings(ctx);
  emberLive(ctx);
  ctx.loadMe('home');

  return {
    root,
    onLive: (data) => ctx.onLive(data),
    dispose() {
      ctx.state.disposed = true;
    }
  };
}
