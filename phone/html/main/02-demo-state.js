const isNuiHost = typeof GetParentResourceName === 'function'
  || location.protocol === 'nui:'
  || location.hostname.startsWith('cfx-nui-');
const isDemoMode = !isNuiHost;
const defaultDemoSim = { sim_id: 1, number: '555-1234', iban: '1K5D7M' };

// sim 1 is the player, sim 2 is the mechanic. `offset` is milliseconds from now.
function demoSms(id, fromSim, content, offset) {
  const mine = fromSim === 1;
  return {
    id,
    from_sim: fromSim,
    to_sim: mine ? 2 : 1,
    from_number: mine ? '555-1234' : '555-2048',
    to_number: mine ? '555-2048' : '555-1234',
    content,
    type: 'text',
    read: 1,
    timestamp: new Date(Date.now() + offset).toISOString()
  };
}

const demoState = {
  sim: defaultDemoSim,
  simCards: [],
  installed: ['phone', 'contacts', 'messages', 'settings', 'bank', 'maps', 'camera', 'gallery', 'flux', 'ember', 'market', 'darkchat', 'calculator', 'notes', 'clock', 'mail', 'announces'],
  settings: { theme: 'dark', hiddenNumber: false, airplane: false, silent: false, ringtone: 'vanta', cardName: '' },
  ringtones: ['Vanta', 'Neon', 'Vespucci', 'Vinewood', 'Grove', 'Pixel', 'Sandy', 'Chiliad', 'Paleto', 'Dispatch', 'Pulse', 'Classic'].map(label => ({ id: label.toLowerCase(), label })),
  contacts: [
    { id: 1, name: 'Mecano', number: '555-2048', favorite: 1 },
    { id: 2, name: 'Lina', number: '555-3311', favorite: 0 }
  ],
  voicemails: [
    { id: 1, from_number: '555-2048', hidden: false, listened: false, content: 'Salut, c\'est le garage. Ta voiture est prête, passe quand tu veux avant 19h.', timestamp: new Date(Date.now() - 1800e3).toISOString() },
    { id: 2, from_number: null, hidden: true, listened: true, content: 'Tu sais très bien pourquoi j\'appelle.', timestamp: new Date(Date.now() - 2 * 86400e3).toISOString() }
  ],
  // Spread across several days and grouped into runs on purpose: day
  // separators, grouping and the delivery line can't be judged against a
  // single message.
  messages: [
    demoSms(1, 2, 'Salut, tu passes au garage demain ?', -2 * 86400e3 - 5400e3),
    demoSms(2, 1, 'Ouais, vers 10h ça te va ?', -2 * 86400e3 - 5100e3),
    demoSms(3, 2, 'Nickel.', -2 * 86400e3 - 4900e3),
    demoSms(4, 2, 'Ramène la carte grise si tu peux', -2 * 86400e3 - 4880e3),
    demoSms(5, 1, 'Reçu', -86400e3 - 3600e3),
    demoSms(6, 2, 'Le turbo est monté, elle tire beaucoup mieux. Passe quand tu veux la récupérer, elle est garée devant.', -7200e3),
    demoSms(7, 1, 'Énorme, merci !', -600e3),
    demoSms(8, 1, "J'arrive dans 10 min", -540e3),
    { ...demoSms(9, 2, 'Tu es où ?', -60e3), read: 0 }
  ],
  calls: [
    { id: 2, from_sim: 3, to_sim: 1, other_number: '555-3311', direction: 'missed', type: 'missed', status: 'missed', duration: 0, seen: 0, timestamp: new Date(Date.now() - 900e3).toISOString() },
    { id: 1, from_sim: 1, to_sim: 2, other_number: '555-2048', direction: 'outgoing', type: 'outgoing', duration: 46, timestamp: new Date(Date.now() - 3600e3).toISOString() }
  ],
  bank: {
    holder: 'John Doe',
    iban: 'RDQ8PT',
    bank: 12480,
    transactions: [
      { direction: 'in', amount: 3200, label: 'Salaire — LS Customs', created_at: new Date(Date.now() - 1200e3).toISOString() },
      { direction: 'out', amount: 450, label: 'Benny Motorworks', created_at: new Date(Date.now() - 7200e3).toISOString() },
      { direction: 'in', amount: 8000, label: 'Virement de Lina', created_at: new Date(Date.now() - 86400e3).toISOString() },
      { direction: 'out', amount: 120, label: 'Taxi Downtown', created_at: new Date(Date.now() - 90000e3).toISOString() },
      { direction: 'in', amount: 1850, label: 'Ouverture du compte', created_at: new Date(Date.now() - 3 * 86400e3).toISOString() }
    ]
  },
  gallery: [],
  market: [],
  services: [
    { id: 1, name: 'Benny Motorworks', number: '555-7788', status: 'open', description: 'Custom et réparations.', logo: '', coords: '{"x":-205,"y":-1310,"z":31}' },
    { id: 2, name: 'Taxi Downtown', number: '555-4410', status: 'closed', description: 'Courses 24/7.', logo: '', coords: null }
  ],
  // The shapes the bridge sends (bridge/server/housing, getVehicles).
  properties: [
    { id: 'demo-1', label: 'Integrity Way 4', coords: { x: -45, y: -590, z: 40 }, owned: true, price: 185000, rented: false },
    { id: 'demo-2', label: 'Vinewood Hills 12', coords: { x: -174, y: 497, z: 137 }, owned: false, price: 0, rented: false }
  ],
  vehicles: [
    { plate: 'LS480QT', model: 'sultanrs', state: 'out', garage: '' },
    { plate: 'KJ22AA', model: 'kanjo', state: 'garage', garage: 'Pillbox Hill' },
    { plate: '8ZXP291', model: 'adder', state: 'impound', garage: '' }
  ],
  darkRooms: {}
};


// Annonces, in the preview (apps/announces.js): a few of each heading, and
// the right to post as the LSPD.
const demoAnnouncesList = (() => {
  const now = Math.floor(Date.now() / 1000);
  return [
    { id: 6, label: 'LSPD', category: 'police', body: 'Contrôles routiers ce soir sur Vinewood Boulevard. Merci de respecter les limitations.', ts: now - 240 },
    { id: 5, label: 'Benny\'s', category: 'business', body: 'Promo sur les peintures nacrées tout le week-end, venez nous voir !', ts: now - 1500 },
    { id: 4, label: 'EMS', category: 'ems', body: 'L\'hôpital de Pillbox recrute des ambulanciers. Entretiens demain à 18h.', ts: now - 5400 },
    { id: 3, label: 'Gouvernement', category: 'government', body: 'Élections municipales dimanche prochain. Pensez à vous inscrire en mairie.', ts: now - 20000 },
    { id: 2, label: 'Bean Machine', category: 'business', body: 'Ouvert jusqu\'à 2h du matin cette semaine.', ts: now - 90000 }
  ];
})();

function demoAnnounces(action, payload) {
  if (action === 'announces:list') return { ok: true, data: { items: demoAnnouncesList, as: 'LSPD', max: 200 } };
  if (action === 'announces:post') {
    const body = String(payload.text || '').trim().slice(0, 200);
    if (!body) return { ok: false, error: t('announces.error.empty', { max: 200 }) };
    demoAnnouncesList.unshift({ id: Date.now(), label: 'LSPD', category: 'police', body, ts: Math.floor(Date.now() / 1000) });
    setTimeout(() => window.postMessage({ action: 'push', data: { title: 'LSPD', body, app: 'announces' } }, '*'), 150);
    return { ok: true, data: {} };
  }
  return { ok: false, error: t('request.unknown', { action }) };
}

function demoAppStore() {
  return [
    { appID: 'bank', name: 'Banque', description: 'Solde, historique et virements.' },
    { appID: 'maps', name: 'Plans', description: 'GPS et points utiles.' },
    { appID: 'camera', name: 'Camera', description: 'Photos et filtres.' },
    { appID: 'gallery', name: 'Galerie', description: 'Photos sauvegardees.' },
    { appID: 'flux', name: 'Flux', description: 'Feed social.' },
    { appID: 'ember', name: 'Ember', description: 'Rencontres.' },
    { appID: 'market', name: 'Market', description: 'Annonces vehicules.' },
    { appID: 'services', name: 'Services', description: 'Entreprises.' },
    { appID: 'home', name: 'Maison', description: 'Proprietes.' },
    { appID: 'garage', name: 'Garage', description: 'Vehicules.' },
    { appID: 'darkchat', name: 'DarkChat', description: 'Salons anonymes.' },
    { appID: 'calculator', name: 'Calculatrice', description: 'Calculatrice.' },
    { appID: 'notes', name: 'Notes', description: 'Notes.' },
    { appID: 'clock', name: 'Horloge', description: 'Alarmes.' }
  ];
}

// Contact groups in the preview (server/requests/24-contact-groups.lua).
const demoGroupList = [{ id: 1, name: 'Travail', color: 'orange', manual: 0 }];
function demoContactGroups(action, payload) {
  const at = demoGroupList.findIndex(group => group.id === Number(payload.id));
  const leave = (id) => demoState.contacts.forEach(contact => { if (Number(contact.group_id) === id) Object.assign(contact, { group_id: null, position: 0 }); });
  if (action === 'contacts:groups') return { ok: true, data: demoGroupList.map(group => ({ ...group })) };
  if (action === 'contacts:orderGroups') demoGroupList.sort((a, b) => payload.ids.indexOf(a.id) - payload.ids.indexOf(b.id));
  if (action === 'contacts:deleteGroup' && at >= 0) { leave(demoGroupList[at].id); demoGroupList.splice(at, 1); }
  if (action === 'contacts:saveGroup') {
    const group = { id: Number(payload.id) || Date.now(), name: payload.name, color: payload.color, manual: payload.manual ? 1 : 0 };
    if (at >= 0) demoGroupList[at] = group; else demoGroupList.push(group);
    leave(group.id);
    payload.members.forEach((id, index) => { const contact = demoState.contacts.find(c => c.id === id); if (contact) Object.assign(contact, { group_id: group.id, position: index + 1 }); });
    return { ok: true, data: { id: group.id } };
  }
  return { ok: true, data: {} };
}
