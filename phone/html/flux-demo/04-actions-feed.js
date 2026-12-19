(() => {
  const { now, image, db, has, count, postById, postView, visible, bundle, list, person, ok, fail } = FluxDemoKit;
  function feedActions(action, p, viewer) {
    if (action === 'flux:feed') {
      const posts = db.posts.filter(post => !post.reply_to && visible(post, viewer));
      if (p.tab === 'following') {
        const followed = new Set(db.follows.filter(row => row[0] === viewer).map(row => row[1]));
        const own = posts.filter(post => post.account === viewer || followed.has(post.account)).map(post => ({ id: post.id, ts: post.ts }));
        const shared = db.reposts.filter(row => followed.has(row[0]) && postById(row[1]) && visible(postById(row[1]), viewer)).map(row => ({ id: row[1], by: row[0], ts: row[2] }));
        const items = [...own, ...shared].sort((a, b) => b.ts - a.ts).filter((item, index, all) => all.findIndex(other => other.id === item.id) === index);
        return ok({ ...bundle(viewer, items.map(item => postById(item.id)), shared.map(item => item.by)), items });
      }
      const score = (post) => {
        if (post.account === viewer && now() - post.ts < 600) return Infinity;
        const view = postView(post, viewer);
        return (view.likes + 2 * view.reposts + view.replies + 1) / Math.pow((now() - post.ts) / 3600 + 2, 1.4);
      };
      return ok(list(viewer, posts.sort((a, b) => score(b) - score(a))));
    }
    if (action === 'flux:thread') {
      const focus = postById(p.id);
      if (!focus) return fail('Ce post n\'existe pas.');
      const ancestors = [];
      let parent = postById(focus.reply_to);
      while (parent) { ancestors.unshift(parent); parent = postById(parent.reply_to); }
      const replies = db.posts.filter(post => post.reply_to === focus.id && visible(post, viewer));
      return ok({ ...bundle(viewer, [...ancestors, focus, ...replies]), focus: focus.id, ancestors: ancestors.map(post => post.id), replies: replies.map(post => post.id) });
    }
    if (action === 'flux:profile') {
      const account = p.id ? db.accounts[p.id] : Object.values(db.accounts).find(a => a.handle.toLowerCase() === String(p.handle || '').toLowerCase());
      if (!account) return fail('Ce compte n\'existe pas.');
      const block = db.blocks.find(row => row.a === viewer && row.b === account.id);
      const full = {
        ...person(account, viewer),
        banner: account.bannerData || (account.banner ? image(account.banner) : null),
        joined: account.joined,
        followers: db.follows.filter(row => row[1] === account.id).length,
        following: db.follows.filter(row => row[0] === account.id).length,
        follows_me: has(db.follows, account.id, viewer),
        blocked: !!block && block.kind === 'block',
        muted: !!block && block.kind === 'mute',
        blocks_me: db.blocks.some(row => row.a === account.id && row.b === viewer && row.kind === 'block')
      };
      const pinned = account.pinned && postById(account.pinned);
      return ok({ ...bundle(viewer, pinned ? [pinned] : [], [account.id]), account: full, pinned: pinned ? pinned.id : null });
    }
    if (action === 'flux:profilePosts') {
      const id = Number(p.id);
      const own = db.posts.filter(post => post.account === id && !post.deleted).sort((a, b) => b.ts - a.ts);
      if (p.tab === 'replies') return ok(list(viewer, own.filter(post => post.reply_to)));
      if (p.tab === 'media') return ok(list(viewer, own.filter(post => (post.media || []).length)));
      if (p.tab === 'likes') return ok(list(viewer, id === viewer ? db.likes.filter(row => row[0] === id).map(row => postById(row[1])).filter(Boolean) : []));
      const pinned = db.accounts[id] && db.accounts[id].pinned;
      const mine = own.filter(post => !post.reply_to && post.id !== pinned).map(post => ({ id: post.id, ts: post.ts }));
      const shared = db.reposts.filter(row => row[0] === id).map(row => ({ id: row[1], by: id, ts: row[2] }));
      const items = [...mine, ...shared].sort((a, b) => b.ts - a.ts);
      return ok({ ...bundle(viewer, items.map(item => postById(item.id)).filter(Boolean), [id]), items });
    }
    if (action === 'flux:follows') {
      const id = Number(p.id) || viewer;
      const ids = p.kind === 'followers' ? db.follows.filter(row => row[1] === id).map(row => row[0]) : db.follows.filter(row => row[0] === id).map(row => row[1]);
      return ok({ people: ids.map(other => person(db.accounts[other], viewer)) });
    }
    if (action === 'flux:explore') {
      const counts = {};
      db.posts.filter(post => !post.deleted && now() - post.ts < 86400).forEach(post => {
        new Set((post.content.match(/#[\p{L}\p{N}_]+/gu) || []).map(tag => tag.slice(1))).forEach(tag => { counts[tag] = (counts[tag] || 0) + 1; });
      });
      const trends = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([tag, n]) => ({ tag, count: n }));
      const suggested = Object.values(db.accounts).filter(account => account.id !== viewer && !has(db.follows, viewer, account.id)).slice(0, 5).map(account => person(account, viewer));
      return ok({ trends, suggested });
    }
    if (action === 'flux:search') {
      const q = String(p.q || '').trim();
      const tag = q.startsWith('#') ? q.slice(1).toLowerCase() : null;
      const posts = db.posts.filter(post => visible(post, viewer) && (tag
        ? (post.content.toLowerCase().match(/#[\p{L}\p{N}_]+/gu) || []).includes(`#${tag}`)
        : post.content.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b.ts - a.ts);
      const term = q.replace(/^@/, '').toLowerCase();
      const people = tag ? [] : Object.values(db.accounts).filter(account => account.handle.toLowerCase().includes(term) || account.name.toLowerCase().includes(term)).map(account => person(account, viewer));
      return ok(list(viewer, posts, { people }));
    }
    if (action === 'flux:people') {
      const term = String(p.q || '').replace(/^@/, '').toLowerCase();
      const people = Object.values(db.accounts).filter(account => account.id !== viewer && (term
        ? account.handle.toLowerCase().includes(term) || account.name.toLowerCase().includes(term)
        : has(db.follows, viewer, account.id)));
      return ok({ people: people.map(account => person(account, viewer)) });
    }
    if (action === 'flux:notifications') {
      const mentions = p.tab === 'mentions';
      const rows = db.notifications.filter(n => n.account === viewer && (!mentions || ['mention', 'reply', 'quote'].includes(n.kind)));
      const posts = rows.map(n => postById(n.post)).filter(Boolean);
      const out = bundle(viewer, posts, rows.map(n => n.actor));
      out.list = rows.filter(n => !n.post || (postById(n.post) && !postById(n.post).deleted)).map(n => ({ id: n.id, kind: n.kind, actor: n.actor, post: n.post || undefined, seen: n.seen, ts: n.ts }));
      return ok(out);
    }
  }
  Object.assign(FluxDemoKit, { feedActions });
})();
