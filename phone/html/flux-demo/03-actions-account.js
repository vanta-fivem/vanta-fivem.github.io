(() => {
  const { now, image, db, me, ok, fail } = FluxDemoKit;
  function accountActions(action, p, viewer) {
    if (action === 'flux:me') return ok(me());
    if (action === 'flux:register') {
      const handle = String(p.handle || '');
      if (!/^\w{3,15}$/.test(handle)) return fail('L\'identifiant fait 3 a 15 caracteres : lettres, chiffres et _.');
      if (Object.values(db.accounts).some(account => account.handle.toLowerCase() === handle.toLowerCase())) return fail(`@${handle} est deja pris.`);
      if (String(p.password || '').length < 4) return fail('Le mot de passe fait 4 a 64 caracteres.');
      const id = db.nextId++;
      db.accounts[id] = { id, handle, name: p.name, bio: '', joined: now(), password: p.password };
      db.phone.push(id);
      db.active = id;
      return ok(me());
    }
    if (action === 'flux:login') {
      const account = Object.values(db.accounts).find(a => a.handle.toLowerCase() === String(p.handle || '').toLowerCase());
      if (!account || account.password !== p.password) return fail('Identifiant ou mot de passe incorrect.');
      if (!db.phone.includes(account.id)) db.phone.push(account.id);
      db.active = account.id;
      return ok(me());
    }
    if (action === 'flux:switch') { db.active = Number(p.id); return ok(me()); }
    if (action === 'flux:logout') {
      db.phone = db.phone.filter(id => id !== Number(p.id));
      db.active = db.phone[0] || null;
      return ok(me());
    }
    if (action === 'flux:avatars') {
      const out = {};
      (p.ids || []).forEach(id => { const account = db.accounts[id]; if (account && account.avatar) out[id] = account.avatarData || image(account.avatar); });
      return ok(out);
    }
    if (action === 'flux:media') {
      const out = {};
      (p.ids || []).forEach(id => { if (db.media[id]) out[id] = db.media[id].startsWith('data:') ? db.media[id] : image(db.media[id]); });
      return ok(out);
    }
  }
  Object.assign(FluxDemoKit, { accountActions });
})();
