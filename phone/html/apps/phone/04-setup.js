function phoneRenderSetup(ctx) {
  const { root, Phone } = ctx;
  Object.assign(ctx, { initials, displayName, callDate, callNumber, loadData, isFavorite, setFavorite });
    const hidden = Phone.state.settings?.hiddenNumber;
    ctx.contacts = [];
    ctx.calls = [];
    ctx.voicemails = [];
    ctx.openVoicemail = null;     // the message unfolded in the voicemail tab
    ctx.recentsFilter = 'all';
    ctx.contactQuery = '';
    ctx.openContact = null;   // the contact unfolded in the Contacts tab
    ctx.dialNumber = PhoneIntents.callNumber || '';
    ctx.callNow = PhoneIntents.callNow === true;
    ctx.callVideo = PhoneIntents.callVideo === true;
    PhoneIntents.callNumber = '';
    PhoneIntents.callNow = false;
    PhoneIntents.callVideo = false;

    if (phoneCallTimer) {
      clearInterval(phoneCallTimer);
      phoneCallTimer = null;
    }
    appScreen.classList.toggle('calling', !!phoneCall);

    root.innerHTML = `<div class="ios-app phone-app" id="phoneApp"></div>`;
    const app = root.querySelector('#phoneApp');

    function normalize(number) {
      return String(number || '').replace(/\s+/g, '');
    }

    function initials(name) {
      return String(name || '?').trim().slice(0, 1).toUpperCase() || '?';
    }

    function contactByNumber(number) {
      const clean = normalize(number);
      return ctx.contacts.find(contact => normalize(contact.number) === clean);
    }

    function displayName(number) {
      const contact = contactByNumber(number);
      // The server hands a hidden caller's number over as '#Unknown'.
      if (!number || number === '#Unknown') return t('call.hiddenNumber');
      return contact ? contact.name : number;
    }

    function callDate(call) {
      const date = call.timestamp ? new Date(call.timestamp) : new Date();
      if (Number.isNaN(date.getTime())) return '';
      return date.toLocaleString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
    }

    function callNumber(call) {
      return call.other_number || (Number(call.from_sim) === Number(Phone.state.sim?.sim_id) ? call.to_number : call.from_number);
    }

    async function loadData() {
      const [contactsRes, callsRes, voicemailRes, groupsRes] = await Promise.all([
        nuiRequest('contacts:list'),
        nuiRequest('calls:list'),
        nuiRequest('voicemail:list', {}, { quiet: true }),
        nuiRequest('contacts:groups', {}, { quiet: true })
      ]);
      ctx.contacts = contactsRes.ok ? (contactsRes.data || []) : [];
      ctx.groups = groupsRes.ok ? (groupsRes.data || []) : [];
      ctx.calls = callsRes.ok ? (callsRes.data || []) : [];
      ctx.voicemails = voicemailRes.ok ? (voicemailRes.data || []) : [];
      phoneContacts = ctx.contacts;
    }

    function isFavorite(contact) {
      return contact.favorite === true || Number(contact.favorite) === 1;
    }

    async function setFavorite(contact, on) {
      const res = await nuiRequest('contacts:favorite', { id: contact.id, on });
      if (!res.ok) return;
      contact.favorite = on ? 1 : 0;
      ctx.render();
    }

    // External events (the server's call states) redraw through this while the
    // app is open; refresh reloads the history first.
    phoneRerender = async (refresh) => {
      if (refresh) await loadData();
      ctx.render();
    };
    onAppTeardown(() => {
      phoneRerender = null;
      if (phoneCallTimer) {
        clearInterval(phoneCallTimer);
        phoneCallTimer = null;
      }
    });

  Object.assign(ctx, { hidden, app });
}
