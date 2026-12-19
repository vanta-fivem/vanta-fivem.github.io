(() => {
  const { now, db, has, count, hiddenFor, postById } = FluxDemoKit;
  function mediaId(key) {
    const id = Object.keys(db.media).find(existing => db.media[existing] === key);
    if (id) return Number(id);
    const fresh = 500 + Object.keys(db.media).length;
    db.media[fresh] = key;
    return fresh;
  }

  function accountView(account, viewer) {
    return {
      id: account.id,
      handle: account.handle,
      name: account.name,
      verified: !!account.verified,
      suspended: false,
      av: account.avatar ? (account.av || 1) : 0,
      followed: has(db.follows, viewer, account.id)
    };
  }

  function postView(post, viewer) {
    const gone = !!post.deleted;
    return {
      id: post.id,
      account_id: post.account,
      content: gone ? '' : post.content,
      reply_to: post.reply_to,
      quote_of: post.quote_of,
      media_count: gone ? 0 : (post.media || []).length,
      media: gone ? [] : (post.media || []).map(mediaId),
      views: post.views || 0,
      likes: (post.likes || 0) + count(db.likes, post.id),
      reposts: (post.reposts || 0) + count(db.reposts, post.id),
      replies: db.posts.filter(other => other.reply_to === post.id && !other.deleted).length,
      quotes: db.posts.filter(other => other.quote_of === post.id && !other.deleted).length,
      liked: has(db.likes, viewer, post.id),
      reposted: has(db.reposts, viewer, post.id),
      bookmarked: has(db.bookmarks, viewer, post.id),
      ts: post.ts,
      edited: !!post.edited,
      deleted: gone,
      mine: post.account === viewer,
      editable: post.account === viewer && !gone && now() - post.ts < 3600
    };
  }

  function visible(post, viewer) {
    return !post.deleted && !hiddenFor(viewer, post.account);
  }

  function bundle(viewer, posts, extraAccounts = []) {
    const out = { posts: {}, accounts: {} };
    const wanted = new Set(extraAccounts);
    const add = (post) => {
      if (!post || out.posts[post.id]) return;
      out.posts[post.id] = postView(post, viewer);
      wanted.add(post.account);
    };
    posts.forEach(add);
    posts.forEach(post => {
      add(postById(post.quote_of));
      add(postById(post.reply_to));
    });
    wanted.forEach(id => {
      if (db.accounts[id]) out.accounts[id] = accountView(db.accounts[id], viewer);
    });
    return out;
  }

  const list = (viewer, posts, extra = {}) => ({ ...bundle(viewer, posts), items: posts.map(post => ({ id: post.id, ts: post.ts })), ...extra });

  function me() {
    const accounts = db.phone.map(id => {
      const account = db.accounts[id];
      return {
        ...accountView(account, id),
        notifs: db.notifications.filter(n => n.account === id && !n.seen).length,
        dms: db.dms.filter(d => d.to === id && !d.read).length,
        pinned: account.pinned || null,
        following: db.follows.filter(row => row[0] === id).length,
        followers: db.follows.filter(row => row[1] === id).length
      };
    });
    return {
      accounts,
      active: db.phone.includes(db.active) ? db.active : (db.phone[0] || null),
      blocked: db.blocks.filter(row => row.a === db.active && row.kind === 'block').map(row => row.b),
      muted: db.blocks.filter(row => row.a === db.active && row.kind === 'mute').map(row => row.b),
      maxLength: 280
    };
  }

  function person(account, viewer) {
    return { ...accountView(account, viewer), bio: account.bio || '', me: account.id === viewer };
  }

  function notify(target, actor, kind, post) {
    if (target === actor) return;
    if (db.notifications.some(n => n.account === target && n.actor === actor && n.kind === kind && n.post === post)) return;
    db.notifications.unshift({ id: db.nextId++, account: target, actor, kind, post: post || 0, seen: false, ts: now() });
    if (db.phone.includes(target)) {
      window.postMessage({ action: 'flux', data: { type: 'notify', kind } }, '*');
      if (kind === 'mention' || kind === 'reply') {
        window.postMessage({ action: 'push', data: { title: 'Flux', body: `@${db.accounts[actor].handle} ${kind === 'reply' ? 'a repondu' : 'vous a mentionne'}`, app: 'flux', tone: 'message' } }, '*');
      }
    }
  }

  // @standard answering, as the server's test account does.
  function bot(kind, actor, post) {
    if (kind === 'follow') {
      setTimeout(() => {
        if (!has(db.follows, 5, actor)) db.follows.push([5, actor]);
        notify(actor, 5, 'follow', 0);
      }, 1500);
    } else if (kind === 'mention' || kind === 'reply') {
      setTimeout(() => {
        if (!has(db.likes, 5, post)) db.likes.push([5, post]);
        notify(actor, 5, 'like', post);
        const id = db.nextId++;
        db.posts.push({ id, account: 5, content: `@${db.accounts[actor].handle} Bien recu ! Le like, la reponse et la mention sont arrives.`, reply_to: post, ts: now(), views: 0 });
        notify(actor, 5, 'reply', id);
      }, 2000);
    }
  }

  function createPost(author, fields) {
    const id = db.nextId++;
    db.posts.push({ id, account: author, content: fields.content || '', reply_to: fields.reply_to, quote_of: fields.quote_of, media: fields.media || [], ts: now(), views: 0 });
    const told = new Set([author]);
    const parent = postById(fields.reply_to);
    if (parent && !told.has(parent.account)) { told.add(parent.account); notify(parent.account, author, 'reply', id); if (parent.account === 5) bot('reply', author, id); }
    const quoted = postById(fields.quote_of);
    if (quoted && !told.has(quoted.account)) { told.add(quoted.account); notify(quoted.account, author, 'quote', id); }
    (` ${fields.content || ''}`.match(/[^\w]@(\w{3,15})/g) || []).forEach(match => {
      const handle = match.slice(2).toLowerCase();
      const target = Object.values(db.accounts).find(account => account.handle.toLowerCase() === handle);
      if (target && !told.has(target.id)) {
        told.add(target.id);
        notify(target.id, author, 'mention', id);
        if (target.id === 5) bot('mention', author, id);
      }
    });
    if (!fields.reply_to) {
      setTimeout(() => window.postMessage({ action: 'flux', data: { type: 'post', id, author } }, '*'), 0);
    }
    return id;
  }

  const ok = (data) => ({ ok: true, data });
  const fail = (error, data) => ({ ok: false, error, data: data || {} });

  // A new post arrives from someone else a little after the app opens, so the
  // "new posts" bubble can be seen.
  setTimeout(() => {
    const id = db.nextId++;
    db.posts.push({ id, account: 2, content: 'Fusillade signalee a Strawberry, la police boucle le quartier. #urgent', ts: now(), views: 3 });
    window.postMessage({ action: 'flux', data: { type: 'post', id, author: 2, av: 1 } }, '*');
  }, 9000);
  Object.assign(FluxDemoKit, { mediaId, accountView, postView, visible, bundle, list, me, person, notify, bot, createPost, ok, fail });
})();
