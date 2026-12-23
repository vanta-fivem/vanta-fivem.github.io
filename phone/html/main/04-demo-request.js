// Config.DefaultApps, as the server sends it: these cannot be taken off.
const DEMO_BASE_APPS = ['phone', 'contacts', 'messages', 'mail', 'settings', 'announces'];

async function demoRequest(action, payload = {}) {
  await new Promise(resolve => setTimeout(resolve, 90));

  if (action === 'hasPhone') return { ok: true, data: { hasPhone: true } };
  if (action.startsWith('notes:')) return demoNotes(action, payload);
  if (action.startsWith('lock:')) return demoLock(action, payload);
  if (action.startsWith('groups:')) return demoGroups(action, payload);
  if (/^contacts:\w*[gG]roups?$/.test(action)) return demoContactGroups(action, payload);
  if (action.startsWith('clock:')) return demoClock(action, payload);
  if (action.startsWith('announces:')) return demoAnnounces(action, payload);
  if (action.startsWith('ringtones:')) return demoRingtones(action, payload);
  if (action.startsWith('mail:') && typeof demoMail === 'function') return demoMail(action, payload);
  if (action === 'bootstrap' || action === 'apps:list') {
    // One app "added by another resource" (main/18-external-apps.js), its page
    // the example in html/api-demo, on every phone like an app marked default.
    const external = [{ id: 'exemple', label: 'Exemple', description: 'Une appli ajoutée par une autre ressource.', icon: null, color: '#5e5ce6', ui: 'vanta_phone/html/api-demo/index.html', default: true }];
    const apps = [...demoState.installed, ...external.filter(a => a.default && !demoState.installed.includes(a.id)).map(a => a.id)];
    return { ok: true, data: { sim: demoState.sim, apps, settings: demoState.settings, ringtones: demoState.ringtones, ownRingtones: { enabled: true, seconds: 20, max: 5 }, appStore: demoAppStore(), hasNetwork: !!demoState.sim, homeLayout: demoState.homeLayout || null, baseApps: [...DEMO_BASE_APPS, 'exemple'], externalApps: external, setup: !demoState.settings.setup && new URLSearchParams(location.search).has('setup') } };
  }
  if (action === 'badges:get') {
    return { ok: true, data: {
      messages: demoState.messages.filter(m => m.to_sim === 1 && !m.read).length,
      calls: demoState.calls.filter(c => c.type === 'missed' && !c.seen).length,
      voicemail: demoState.voicemails.filter(v => !v.listened).length,
      ...(typeof FluxDemo !== 'undefined' ? FluxDemo.badges() : {}),
      ...(typeof EmberDemo !== 'undefined' ? EmberDemo.badges() : {}),
      mail: typeof demoMailBadge === 'function' ? demoMailBadge() : 0
    } };
  }
  if (action === 'calls:seen') { demoState.calls.forEach(c => { c.seen = 1; }); return { ok: true, data: {} }; }
  if (action === 'messages:read') { demoState.messages.forEach(m => { if (m.from_number === payload.number) m.read = 1; }); return { ok: true, data: {} }; }
  if (action === 'messages:media') {
    const hit = demoState.messages.find(m => m.id === payload.id);
    return hit ? { ok: true, data: { id: hit.id, image: hit.image } } : { ok: false, error: 'Photo introuvable.' };
  }
  if (action === 'contacts:favorite') {
    const hit = demoState.contacts.find(c => c.id === payload.id);
    if (hit) hit.favorite = payload.on ? 1 : 0;
    return { ok: true, data: { favorite: !!payload.on } };
  }
  if (action === 'voicemail:list') return { ok: true, data: demoState.voicemails };
  if (action === 'voicemail:listen') { const v = demoState.voicemails.find(x => x.id === payload.id); if (v) v.listened = true; return { ok: true, data: {} }; }
  if (action === 'voicemail:delete') { demoState.voicemails = demoState.voicemails.filter(x => x.id !== payload.id); return { ok: true, data: {} }; }
  if (action === 'voicemail:leave') return payload.content ? { ok: true, data: { id: Date.now() } } : { ok: false, error: 'Message vide.' };
  if (action === 'airdrop:nearby') return { ok: true, data: [{ token: 'demo1', distance: 1.4 }, { token: 'demo2', distance: 3.8 }, { token: 'test', distance: 0, label: 'Standard de test (test)' }] };
  if (action === 'airdrop:send') {
    if (payload.mine && !payload.name) return { ok: false, error: 'Indique le nom a mettre sur ta fiche.' };
    setTimeout(() => window.postMessage({ action: 'push', data: { title: 'Partage proche', body: 'Contact accepté.' } }, '*'), 1500);
    return { ok: true, data: { sent: true } };
  }
  if (action === 'airdrop:answer') {
    if (payload.accept) demoState.contacts.push({ id: Date.now(), name: 'Partage', number: '555-0042', favorite: 0 });
    return { ok: true, data: { accepted: !!payload.accept } };
  }
  if (action === 'checkNumber') return { ok: true, data: { available: true, number: payload.number || '555-1234' } };
  if (action === 'createSim') {
    const sim = { sim_id: Date.now(), number: payload.number || '555-1234', iban: 'D' + String(Math.floor(Math.random() * 90000) + 10000) };
    demoState.simCards.push(sim);
    return { ok: true, data: sim };
  }
  if (action === 'insertSim') {
    const sim = demoState.simCards.find(s => Number(s.sim_id) === Number(payload.sim_id)) || demoState.simCards[0] || demoState.sim || defaultDemoSim;
    demoState.sim = sim;
    demoState.simCards = demoState.simCards.filter(s => Number(s.sim_id) !== Number(sim.sim_id));
    return { ok: true, data: { sim } };
  }
  if (action === 'ejectSim') {
    if (demoState.sim) demoState.simCards.unshift(demoState.sim);
    demoState.sim = null;
    return { ok: true, data: {} };
  }
  if (action === 'sims:list') {
    return { ok: true, data: [
      ...(demoState.sim ? [{ ...demoState.sim, active: true }] : []),
      ...demoState.simCards.map(sim => ({ ...sim, active: false }))
    ] };
  }
  if (action === 'contacts:list') return { ok: true, data: demoState.contacts };
  if (action === 'contacts:save') {
    const item = { id: payload.id || Date.now(), name: payload.name, number: payload.number, avatar: payload.avatar || '', group_id: payload.group || null, position: 65535 };
    const old = demoState.contacts.find(c => c.id === item.id) || {};
    if (old.group_id === item.group_id) item.position = old.position;
    demoState.contacts = demoState.contacts.filter(c => c.id !== item.id).concat({ ...old, ...item });
    return { ok: true, data: item };
  }
  if (action === 'contacts:delete') { demoState.contacts = demoState.contacts.filter(c => c.id !== payload.id); return { ok: true, data: {} }; }
  if (action === 'calls:list') return { ok: true, data: demoState.calls };
  if (action === 'messages:list') return { ok: true, data: demoState.messages };
  if (action === 'messages:send') {
    if (demoState.settings.airplane) return { ok: false, error: 'Mode avion active - desactive-le pour envoyer.' };
    const photo = payload.type === 'image' ? demoState.gallery.find(g => g.id === payload.gallery_id) : null;
    if (payload.type === 'image' && !photo) return { ok: false, error: 'Photo introuvable.' };
    const quoted = payload.reply_to ? demoState.messages.find(m => m.id === payload.reply_to) : null;
    const reply = quoted ? { reply_to: quoted.id, reply_from_sim: quoted.from_sim, reply_type: quoted.type || 'text', reply_content: (quoted.type || 'text') === 'text' ? quoted.content : '' } : {};
    demoState.messages.push({ id: Date.now(), from_sim: 1, to_sim: 2, from_number: demoState.sim?.number || '555-1234', to_number: payload.to, content: photo ? '' : payload.content, image: photo ? photo.image_data : undefined, type: payload.type || 'text', read: 1, timestamp: new Date().toISOString(), ...reply });
    return { ok: true, data: {} };
  }
  if (action === 'messages:edit') {
    const mine = demoState.messages.find(m => m.id === payload.id && m.from_sim === 1 && (m.type || 'text') === 'text');
    if (!mine) return { ok: false, error: 'Ce message ne peut pas être modifié.' };
    Object.assign(mine, { content: payload.content, edited_at: new Date().toISOString() });
    return { ok: true, data: { id: mine.id } };
  }
  if (action === 'messages:delete') { demoState.messages = demoState.messages.filter(m => m.id !== payload.id); return { ok: true, data: {} }; }
  if (action === 'bank:get') return { ok: true, data: demoState.bank };
  if (action === 'bank:transfer') {
    const amount = Number(payload.amount) || 0;
    if (!payload.target || !payload.target.trim()) return { ok: false, error: 'IBAN destinataire invalide.' };
    if (amount <= 0 || demoState.bank.bank < amount) return { ok: false, error: 'Solde insuffisant.' };
    demoState.bank.bank -= amount;
    const note = String(payload.label || '').trim();
    demoState.bank.transactions.unshift({ direction: 'out', amount, label: `Virement a ${payload.target.trim().toUpperCase()}${note ? ` - ${note}` : ''}`, created_at: new Date().toISOString() });
    return { ok: true, data: demoState.bank };
  }
  if (action === 'maps:points') return { ok: true, data: (demoState.mapPoints = demoState.mapPoints || [{ id: 1, name: 'Garage de Benny', x: -205, y: -1305 }, { id: 2, name: 'Plage de Vespucci', x: -1390, y: -1460 }]) };
  if (action === 'maps:point:add') {
    const name = String(payload.name || '').trim().slice(0, 40);
    if (!name) return { ok: false, error: 'Donne un nom à ce lieu.' };
    const point = { id: Date.now(), name, x: Math.round(Number(payload.x) * 10) / 10, y: Math.round(Number(payload.y) * 10) / 10 };
    (demoState.mapPoints = demoState.mapPoints || []).push(point);
    return { ok: true, data: point };
  }
  if (action === 'maps:point:delete') { demoState.mapPoints = (demoState.mapPoints || []).filter(p => p.id !== payload.id); return { ok: true, data: {} }; }
  if (action === 'maps:pois') return { ok: true, data: [{ label: 'Commissariat', coords: { x: 425.1, y: -979.5, z: 30.7 } }, { label: 'Hopital', coords: { x: 298.6, y: -584.4, z: 43.3 } }] };
  if (action === 'gallery:ids') return { ok: true, data: demoState.gallery.map(i => ({ id: i.id, filter: i.filter, place: i.place || null, timestamp: i.timestamp })) };
  if (action === 'gallery:thumbs') return { ok: true, data: demoState.gallery.filter(i => (payload.ids || []).includes(i.id)).map(i => ({ id: i.id, thumb_data: i.thumb_data || i.image_data })) };
  if (action === 'gallery:get') { const hit = demoState.gallery.find(i => i.id === payload.id); return hit ? { ok: true, data: hit } : { ok: false, error: 'Photo introuvable.' }; }
  if (action === 'gallery:add') {
    if (!String(payload.image_data || '').startsWith('data:image/')) return { ok: false, error: 'Ce n\'est pas une image.' };
    demoState.gallery.unshift({ id: Date.now(), image_data: payload.image_data, thumb_data: payload.thumb_data, filter: payload.filter || 'normal', place: payload.place || null, timestamp: new Date().toISOString() });
    return { ok: true, data: {} };
  }
  // In game the server downloads the link; the preview can only try itself,
  // which works for sites that allow other pages to read their pictures.
  if (action === 'gallery:import') {
    try {
      const blob = await (await fetch(payload.url)).blob();
      if (!blob.type.startsWith('image/')) return { ok: false, error: 'Ce lien ne mene pas a une image (JPG, PNG, WebP ou GIF).' };
      const image = await new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(blob); });
      return { ok: true, data: { image } };
    } catch (_) {
      return { ok: false, error: 'Apercu : ce site refuse le partage de ses images. En jeu, c\'est le serveur qui telecharge.' };
    }
  }
  if (action === 'gallery:delete') { demoState.gallery = demoState.gallery.filter(i => i.id !== payload.id); return { ok: true, data: {} }; }
  if (action.startsWith('flux:') && typeof FluxDemo !== 'undefined') return FluxDemo.request(action, payload);
  if (action === 'apps:install') { if (!demoState.installed.includes(payload.app_id)) demoState.installed.push(payload.app_id); return { ok: true, data: {} }; }
  if (action === 'home:layout') { demoState.homeLayout = payload.layout; return { ok: true, data: {} }; }
  if (action === 'apps:uninstall' && DEMO_BASE_APPS.includes(payload.app_id)) return { ok: false, error: t('store.error.base') };
  if (action === 'apps:uninstall') { demoState.installed = demoState.installed.filter(id => id !== payload.app_id); return { ok: true, data: {} }; }
  if (action === 'settings:save') { demoState.settings = payload.settings || demoState.settings; return { ok: true, data: demoState.settings }; }
  if (action === 'market:list') return { ok: true, data: demoState.market.map(({ photo, ...ad }) => ({ ...ad, has_photo: !!photo })) };
  if (action === 'market:photos') return { ok: true, data: demoState.market.filter(a => a.photo && (payload.ids || []).includes(a.id)).map(a => ({ id: a.id, thumb_data: a.photo })) };
  if (action === 'market:post') {
    const price = Math.floor(Number(payload.price));
    if (!String(payload.model || '').trim()) return { ok: false, error: 'Indique le modele du vehicule.' };
    if (!(price >= 1 && price <= 100000000)) return { ok: false, error: 'Le prix va de 1 $ a 100 000 000 $.' };
    demoState.market.unshift({ id: Date.now(), model: payload.model.trim(), plate: payload.plate || '', price, description: payload.description || '', photo: payload.photo || '', number: demoState.sim?.number, mine: true });
    return { ok: true, data: {} };
  }
  if (action === 'market:delete') { demoState.market = demoState.market.filter(a => a.id !== payload.id); return { ok: true, data: {} }; }
  if (action === 'services:list') {
    // The job lines come first, as the server sends them (calls/07-lines.lua).
    const lines = [['LSPD', '555-0911', 'open'], ['EMS', '555-0912', 'closed']]
      .map(([name, number, status]) => ({ name, number, status, line: true, description: t('lines.description', { label: name }) }));
    return { ok: true, data: [...lines, ...demoState.services] };
  }
  if (action === 'properties:list') return { ok: true, data: demoState.properties };
  if (action === 'vehicles:list') return { ok: true, data: demoState.vehicles };
  if (action === 'vehicles:locate') {
    const out = demoState.vehicles.find(v => v.plate === payload.plate && v.state === 'out');
    return out ? { ok: true, data: { x: 215, y: -810, z: 30 } } : { ok: false, error: t('garage.error.notFound') };
  }
  if (action.startsWith('ember:') && typeof EmberDemo !== 'undefined') return EmberDemo.request(action, payload);
  if (action === 'darkchat:create') return { ok: true, data: { code: 'AB12CD', members: 1 } };
  if (action === 'darkchat:join') return { ok: true, data: { room: { code: payload.code }, members: 3 } };
  if (action === 'darkchat:messages') {
    return { ok: true, data: { members: 3, messages: [
      { id: 1, pseudo: 'ghost', content: 'salle ouverte, on parle ici', timestamp: new Date(Date.now() - 86400e3).toISOString() },
      { id: 2, pseudo: 'v0id', content: 'recu. point de rdv toujours au docks ?', timestamp: new Date(Date.now() - 4200e3).toISOString() },
      { id: 3, pseudo: 'ghost', content: 'oui, 22h', timestamp: new Date(Date.now() - 4100e3).toISOString() },
      { id: 4, pseudo: 'ghost', content: 'code portail 4471', timestamp: new Date(Date.now() - 4080e3).toISOString() },
      { id: 5, pseudo: 'anon', content: 'ok je serai la', timestamp: new Date(Date.now() - 300e3).toISOString() }
    ] } };
  }
  if (action === 'wallpaper:get') return { ok: true, data: { home: '', lock: '', ...demoState.wallpapers } };
  if (action === 'wallpaper:set') { demoState.wallpapers = { ...demoState.wallpapers, [payload.screen]: payload.image }; return { ok: true, data: {} }; }
  if (action === 'darkchat:send') return { ok: true, data: {} };
  if (action === 'darkchat:leave') return { ok: true, data: {} };
  return { ok: false, error: `Demo: action inconnue ${action}` };
}

// Clock (apps/clock*), kept in memory for the preview.
const demoAlarms = [
  { id: 1, minutes: 7 * 60 + 30, label: 'Réveil', days: 31, enabled: true },
  { id: 2, minutes: 21 * 60 + 30, label: '', days: 0, enabled: false }
];

function demoClock(action, payload) {
  const alarm = demoAlarms.find(item => item.id === Number(payload.id));
  if (action === 'clock:alarms') return { ok: true, data: demoAlarms.map(item => ({ ...item })) };
  if (action === 'clock:saveAlarm') {
    const saved = alarm || { id: Date.now() };
    Object.assign(saved, { minutes: payload.minutes, days: payload.days, label: payload.label, enabled: true });
    if (!alarm) demoAlarms.push(saved);
    return { ok: true, data: { id: saved.id } };
  }
  if (action === 'clock:toggleAlarm' && alarm) alarm.enabled = payload.on === true;
  if (action === 'clock:deleteAlarm') demoAlarms.splice(demoAlarms.indexOf(alarm), alarm ? 1 : 0);
  return { ok: true, data: {} };
}

// Notes (apps/notes.js), kept in memory for the preview.
const demoNoteList = [
  { id: 1, content: 'Courses\nPain, lait, café\nEssence pour la Sultan', pinned: true, updated: Date.now() / 1000 - 3600 },
  { id: 2, content: 'Garage\nMardi 14h chez Benny, apporter la carte grise', pinned: false, updated: Date.now() / 1000 - 2 * 86400 }
];

function demoNotes(action, payload) {
  const note = demoNoteList.find(item => item.id === Number(payload.id));
  if (action === 'notes:list') {
    return { ok: true, data: demoNoteList.map(n => ({ id: n.id, excerpt: n.content.slice(0, 160), pinned: n.pinned, updated: n.updated }))
      .sort((a, b) => (b.pinned - a.pinned) || (b.updated - a.updated)) };
  }
  if (action === 'notes:get') return note ? { ok: true, data: { ...note } } : { ok: false, error: t('notes.error.gone') };
  if (action === 'notes:save') {
    let saved = note;
    if (!saved) {
      if (!String(payload.content || '').trim()) return { ok: true, data: { id: 0 } };
      saved = { id: Date.now(), pinned: false, content: '' };
      demoNoteList.push(saved);
    }
    if (saved.content !== payload.content) saved.updated = Date.now() / 1000;
    saved.content = String(payload.content || '');
    return { ok: true, data: { id: saved.id, updated: saved.updated } };
  }
  if (action === 'notes:pin' && note) note.pinned = payload.on === true;
  if (action === 'notes:delete') demoNoteList.splice(demoNoteList.indexOf(note), note ? 1 : 0);
  return { ok: true, data: {} };
}

