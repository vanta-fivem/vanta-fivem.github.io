let contactsRefresh = null;

registerPhoneApp('contacts', {
  icon: 'contacts',

  // A card accepted by AirDrop while the list is on screen.
  onPush() {
    if (contactsRefresh) contactsRefresh();
  },

  async render(root) {
    const ctx = { root };
    contactsSetup(ctx);
    contactsEditor(ctx);
    contactsCard(ctx);
    await contactsList(ctx);
  }
});
