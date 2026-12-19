(() => {
  const { now, db, blockedBetween, mediaId, accountView, bundle, me, ok, fail } = FluxDemoKit;
  function messageActions(action, p, viewer) {
    if (action === 'flux:dms') {
      const others = [...new Set(db.dms.filter(d => d.from === viewer || d.to === viewer).map(d => (d.from === viewer ? d.to : d.from)))];
      const conversations = others.map(other => {
        const thread = db.dms.filter(d => (d.from === viewer && d.to === other) || (d.from === other && d.to === viewer));
        const last = thread[thread.length - 1];
        return { with: other, last: last.content, photo: !!(last.media || []).length, mine: last.from === viewer, ts: last.ts, unread: thread.filter(d => d.to === viewer && !d.read).length };
      }).sort((a, b) => b.ts - a.ts);
      return ok({ ...bundle(viewer, [], others), conversations });
    }
    if (action === 'flux:dmThread') {
      const other = Number(p.with);
      const thread = db.dms.filter(d => (d.from === viewer && d.to === other) || (d.from === other && d.to === viewer));
      thread.forEach(d => { if (d.to === viewer) d.read = true; });
      return ok({ account: { ...accountView(db.accounts[other], viewer), blocked: blockedBetween(viewer, other) }, messages: thread.map(d => ({ id: d.id, mine: d.from === viewer, content: d.content, ts: d.ts, media: (d.media || []).map(mediaId) })) });
    }
    if (action === 'flux:dmSend') {
      const to = Number(p.to);
      const photo = p.gallery_id ? demoState.gallery.find(g => g.id === p.gallery_id) : null;
      if (!String(p.content || '').trim() && !photo) return fail('Message vide.');
      db.dms.push({ id: db.nextId++, from: viewer, to, content: String(p.content || '').trim(), media: photo ? [photo.thumb_data || photo.image_data] : [], ts: now(), read: false });
      if (to === 5) {
        setTimeout(() => {
          db.dms.push({ id: db.nextId++, from: 5, to: viewer, content: photo ? 'Photo bien recue.' : `Recu : ${String(p.content || '').slice(0, 120)}`, ts: now(), read: false });
          window.postMessage({ action: 'flux', data: { type: 'dm', from: 5 } }, '*');
        }, 1500);
      }
      return ok({ id: db.nextId });
    }
    if (action === 'flux:saveProfile') {
      const account = db.accounts[viewer];
      account.name = String(p.name || '').trim() || account.name;
      account.bio = String(p.bio || '').trim();
      if (p.avatar !== undefined) {
        account.avatar = p.avatar ? 'custom' : null;
        account.avatarData = p.avatar || null;
        account.av = Date.now() % 100000;
      }
      if (p.banner !== undefined) {
        account.bannerData = p.banner || null;
        account.banner = p.banner ? 'custom' : null;
      }
      return ok(me());
    }
    if (action === 'flux:password') {
      const account = db.accounts[viewer];
      if (account.password && account.password !== p.current) return fail('Mot de passe actuel incorrect.');
      account.password = p.next;
      return ok({});
    }
  }
  Object.assign(FluxDemoKit, { messageActions });
})();
