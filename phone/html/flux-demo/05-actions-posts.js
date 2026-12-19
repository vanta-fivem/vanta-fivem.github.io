(() => {
  const { now, db, count, postById, visible, list, person, notify, bot, createPost, ok, fail } = FluxDemoKit;
  function postActions(action, p, viewer) {
    if (action === 'flux:notifSeen') { db.notifications.forEach(n => { if (n.account === viewer) n.seen = true; }); return ok({}); }
    if (action === 'flux:bookmarks') return ok(list(viewer, db.bookmarks.filter(row => row[0] === viewer).map(row => postById(row[1])).filter(post => post && visible(post, viewer))));
    if (action === 'flux:post') {
      const content = String(p.content || '').trim();
      if ([...content].length > 280) return fail('280 caracteres maximum.');
      const media = (p.gallery_ids || []).map(id => {
        const photo = demoState.gallery.find(g => g.id === id);
        return photo ? (photo.thumb_data || photo.image_data) : null;
      }).filter(Boolean);
      if (!content && !media.length && !p.quote_of) return fail('Ecris quelque chose avant de poster.');
      return ok({ id: createPost(viewer, { content, reply_to: p.reply_to, quote_of: p.quote_of, media }) });
    }
    if (action === 'flux:edit') {
      const post = postById(p.id);
      if (!post || post.account !== viewer) return fail('Ce post n\'est pas le tien.');
      post.content = String(p.content || '').trim();
      post.edited = true;
      return ok({});
    }
    if (action === 'flux:delete') {
      const post = postById(p.id);
      if (!post || post.account !== viewer) return fail('Ce post n\'est pas le tien.');
      post.deleted = true;
      return ok({});
    }
    if (action === 'flux:like' || action === 'flux:repost' || action === 'flux:bookmark') {
      const table = { 'flux:like': db.likes, 'flux:repost': db.reposts, 'flux:bookmark': db.bookmarks }[action];
      const post = postById(p.id);
      if (!post || post.deleted) return fail('Ce post n\'est plus disponible.');
      const index = table.findIndex(row => row[0] === viewer && row[1] === post.id);
      if (p.on && index < 0) {
        table.push([viewer, post.id, now()]);
        if (action !== 'flux:bookmark') notify(post.account, viewer, action === 'flux:like' ? 'like' : 'repost', post.id);
      }
      if (!p.on && index >= 0) table.splice(index, 1);
      const base = action === 'flux:like' ? (post.likes || 0) : action === 'flux:repost' ? (post.reposts || 0) : 0;
      return ok({ on: !!p.on, count: base + count(table, post.id) });
    }
    if (action === 'flux:pin') {
      db.accounts[viewer].pinned = p.on ? Number(p.id) : null;
      return ok({ on: !!p.on });
    }
    if (action === 'flux:follow') {
      const id = Number(p.id);
      const index = db.follows.findIndex(row => row[0] === viewer && row[1] === id);
      if (p.on && index < 0) {
        db.follows.push([viewer, id]);
        notify(id, viewer, 'follow', 0);
        if (id === 5) bot('follow', viewer, 0);
      }
      if (!p.on && index >= 0) db.follows.splice(index, 1);
      return ok({ on: !!p.on });
    }
    if (action === 'flux:block') {
      const id = Number(p.id);
      db.blocks = db.blocks.filter(row => !(row.a === viewer && row.b === id));
      if (p.on) db.blocks.push({ a: viewer, b: id, kind: p.kind === 'mute' ? 'mute' : 'block' });
      return ok({ on: !!p.on });
    }
    if (action === 'flux:blocks') {
      return ok({ people: db.blocks.filter(row => row.a === viewer).map(row => ({ ...person(db.accounts[row.b], viewer), kind: row.kind })) });
    }
    if (action === 'flux:report') return ok({});
    if (action === 'flux:share') {
      const post = postById(p.id);
      if (!/^555-?\d{4}$/.test(String(p.to || ''))) return fail('Numero invalide - format 555-1234.');
      const author = db.accounts[post.account];
      demoState.messages.push({ id: Date.now(), from_sim: 1, to_sim: 2, from_number: '555-1234', to_number: p.to, type: 'flux', read: 1, timestamp: new Date().toISOString(), content: JSON.stringify({ id: post.id, handle: author.handle, name: author.name, verified: !!author.verified, text: post.content.slice(0, 200), photos: (post.media || []).length }) });
      return ok({});
    }
  }
  Object.assign(FluxDemoKit, { postActions });
})();
