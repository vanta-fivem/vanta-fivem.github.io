const EmberDemo = (() => {
  const K = EmberDemoKit;
  const { db } = K;
  const ok = (data) => ({ ok: true, data });
  const fail = (error, data) => ({ ok: false, error, data });

  const CATEGORY = {
    serious: v => v.looking === 'serious', fun: v => v.looking === 'fun', friends: v => v.looking === 'friends',
    online: v => v.online === 'now', common: v => v.common > 0, verified: v => v.verified
  };

  function candidates(me) {
    return db.profiles
      .filter(p => p.sim !== me.sim && !p.banned && !p.paused && p.age >= me.ageMin && p.age <= me.ageMax)
      .filter(p => me.age >= p.ageMin && me.age <= p.ageMax && K.wants(me.show, p.gender) && K.wants(p.show, me.gender))
      .filter(p => !K.swipeOf(me.id, p.id) && !K.blocked(me.id, p.id))
      .map(p => K.view(p, me))
      .sort((a, b) => Number(b.superLiked) - Number(a.superLiked));
  }

  function matchOf(me, id) {
    const m = db.matches.find(x => x.id === Number(id) && (x.a === me.id || x.b === me.id));
    return m ? { ...m, other: m.a === me.id ? m.b : m.a, side: m.a === me.id ? 'A' : 'B' } : null;
  }

  function createMatch(a, b) {
    const m = { id: K.newId(), a: Math.min(a, b), b: Math.max(a, b), seenA: false, seenB: false, at: K.now() };
    db.matches.push(m);
    return m;
  }

  function fields(p) {
    if (!String(p.name || '').trim()) return [null, 'Le prenom fait 1 a 30 caracteres.'];
    if (!(Number(p.age) >= 18 && Number(p.age) <= 99)) return [null, 'Il faut avoir entre 18 et 99 ans.'];
    return [{
      name: String(p.name).trim().slice(0, 30), age: Number(p.age), gender: p.gender || 'other', bio: p.bio || '', job: p.job || '',
      height: Number(p.height) || null, zodiac: p.zodiac || '', looking: p.looking || '', interests: (p.interests || []).slice(0, 5)
    }];
  }

  // The other side answers, a beat later.
  function answer(me, m, text) {
    setTimeout(() => {
      db.messages.filter(x => x.match === m.id && x.from === me.id).forEach(x => { x.read = true; });
      K.live({ type: 'read', match: m.id });
      const reply = { id: K.newId(), match: m.id, from: m.other, text: `Recu : ${text || 'ta photo'}`, image: null, read: false, at: K.now() };
      db.messages.push(reply);
      K.live({ type: 'message', match: m.id, message: { id: reply.id, mine: false, text: reply.text, photo: false, read: false, ts: reply.at } }, `${K.byId(m.other).name} : ${reply.text}`);
    }, 1500);
  }

  function request(action, p = {}) {
    if (typeof demoState !== 'undefined' && demoState.settings && demoState.settings.airplane) return fail('Mode avion active - Ember est hors ligne.', { offline: true });
    const me = K.me();

    if (action === 'ember:me') return ok(K.meState());
    if (action === 'ember:pics') {
      const out = {};
      (p.ids || []).forEach(id => { out[id] = K.photo(Number(id))[p.size === 'image' ? 'image' : 'thumb']; });
      return ok(out);
    }
    if (action === 'ember:create') {
      const [f, error] = fields(p);
      if (!f) return fail(error);
      db.profiles.forEach(x => { if (x.sim === 1) x.active = false; });
      db.profiles.push({ ...f, id: K.newId(), sim: 1, active: true, show: f.gender === 'man' ? 'women' : (f.gender === 'woman' ? 'men' : 'all'), ageMin: 18, ageMax: 99, verified: false, paused: false, banned: false, seen: K.now(), photos: [] });
      return ok(K.meState());
    }
    if (action === 'ember:switch') {
      if (!db.profiles.some(x => x.id === Number(p.id) && x.sim === 1)) return fail('Ce profil n\'est pas sur ce telephone.');
      db.profiles.forEach(x => { if (x.sim === 1) x.active = x.id === Number(p.id); });
      return ok(K.meState());
    }
    if (action === 'ember:deleteProfile') {
      db.profiles = db.profiles.filter(x => !(x.id === Number(p.id) && x.sim === 1));
      if (!K.me()) { const first = db.profiles.find(x => x.sim === 1); if (first) first.active = true; }
      return ok(K.meState());
    }
    if (!me) return fail('Cree ton profil Ember.', { noProfile: true });
    me.seen = K.now();

    if (action === 'ember:save') {
      const [f, error] = fields(p);
      if (!f) return fail(error);
      Object.assign(me, f);
      return ok(K.meState());
    }
    if (action === 'ember:photos') {
      me.photos = (p.photos || []).slice(0, 6).map(entry => {
        if (typeof entry !== 'object') return Number(entry);
        const id = K.newId();
        db.photos.set(id, { image: entry.image, thumb: entry.thumb });
        return id;
      });
      return ok(K.meState());
    }
    if (action === 'ember:settings') {
      Object.assign(me, { show: p.show || me.show, ageMin: Number(p.ageMin) || me.ageMin, ageMax: Number(p.ageMax) || me.ageMax });
      if (p.paused !== undefined) me.paused = !!p.paused;
      return ok(K.meState());
    }
    if (action === 'ember:boost') {
      if (K.now() - db.boostedAt < 86400) return fail('Prochain Boost dans 24 h.');
      db.boostedAt = K.now();
      return ok(K.meState());
    }
    if (action === 'ember:feed') {
      if (me.paused) return ok({ paused: true, profiles: [] });
      const test = CATEGORY[p.category];
      return ok({ profiles: candidates(me).filter(v => !test || test(v)).slice(0, 30) });
    }
    if (action === 'ember:explore') {
      const list = candidates(me);
      return ok({ categories: Object.keys(CATEGORY).map(key => {
        const hits = list.filter(CATEGORY[key]);
        const cover = hits.find(v => v.photos.length);
        return { key, count: hits.length, cover: cover ? cover.photos[0] : undefined };
      }) });
    }
    if (action === 'ember:likes') {
      const list = db.swipes.filter(s => s.to === me.id && s.kind !== 'pass' && !K.swipeOf(me.id, s.from) && !K.blocked(me.id, s.from))
        .map(s => ({ ...K.view(K.byId(s.from), me), likedMe: true }));
      return ok({ profiles: list.sort((a, b) => Number(b.superLiked) - Number(a.superLiked)) });
    }
    if (action === 'ember:profile') {
      const target = K.byId(p.id);
      if (!target || K.blocked(me.id, target.id)) return fail('Ce profil n\'est plus disponible.');
      return ok({ ...K.view(target, me), swiped: !!K.swipeOf(me.id, target.id) });
    }
    if (action === 'ember:swipe') {
      const target = K.byId(p.id);
      if (!target) return fail('Profil invalide.');
      if (K.swipeOf(me.id, target.id)) return fail('Tu as deja repondu a ce profil.');
      if (p.kind === 'super' && K.meState().limits.superLeft < 1) return fail('Plus de coup de coeur aujourd\'hui (2 par jour).', { superLeft: 0 });
      db.swipes.push({ id: K.newId(), from: me.id, to: target.id, kind: p.kind, at: K.now() });
      if (p.kind === 'pass') return ok({ matched: false });
      const theirs = K.swipeOf(target.id, me.id);
      if (theirs && theirs.kind !== 'pass') {
        const m = createMatch(me.id, target.id);
        return ok({ matched: true, match: { id: m.id, with: target.id } });
      }
      return ok({ matched: false });
    }
    if (action === 'ember:rewind') {
      const last = db.swipes.filter(s => s.from === me.id).sort((a, b) => b.id - a.id)[0];
      if (!last) return fail('Rien a annuler.');
      if (db.matches.some(m => (m.a === me.id && m.b === last.to) || (m.b === me.id && m.a === last.to))) return fail('Vous avez matche : pour revenir en arriere, defais le match.');
      db.swipes = db.swipes.filter(s => s !== last);
      return ok({ kind: last.kind, profile: K.view(K.byId(last.to), me) });
    }
    if (action === 'ember:matches') {
      return ok({ matches: db.matches.filter(m => m.a === me.id || m.b === me.id).map(m => {
        const other = m.a === me.id ? m.b : m.a;
        const msgs = db.messages.filter(x => x.match === m.id);
        const last = msgs[msgs.length - 1];
        return {
          id: m.id, ts: m.at, seen: m.a === me.id ? m.seenA : m.seenB, profile: K.view(K.byId(other), me),
          unread: msgs.filter(x => x.from !== me.id && !x.read).length,
          last: last ? { text: last.text, photo: !!last.image, mine: last.from === me.id, ts: last.at } : undefined
        };
      }) });
    }
    if (action === 'ember:thread' || action === 'ember:read') {
      const m = matchOf(me, p.match);
      if (!m) return fail('Ce match n\'existe plus.', { gone: true });
      db.messages.forEach(x => { if (x.match === m.id && x.from !== me.id) x.read = true; });
      db.matches.find(x => x.id === m.id)[`seen${m.side}`] = true;
      if (action === 'ember:read') return ok({});
      return ok({ match: m.id, since: m.at, profile: K.view(K.byId(m.other), me), messages: db.messages.filter(x => x.match === m.id)
        .map(x => ({ id: x.id, mine: x.from === me.id, text: x.text, photo: !!x.image, read: x.read, ts: x.at })) });
    }
    if (action === 'ember:image') {
      const hit = db.messages.find(x => x.id === Number(p.id));
      return hit && hit.image ? ok({ image: hit.image }) : fail('Photo introuvable.');
    }
    if (action === 'ember:send') {
      const m = matchOf(me, p.match);
      if (!m) return fail('Ce match n\'existe plus.', { gone: true });
      const shot = p.gallery_id ? demoState.gallery.find(g => g.id === Number(p.gallery_id)) : null;
      if (!p.content && !shot) return fail('Message vide.');
      const msg = { id: K.newId(), match: m.id, from: me.id, text: p.content || '', image: shot ? shot.thumb_data : null, read: false, at: K.now() };
      db.messages.push(msg);
      answer(me, m, p.content);
      return ok({ id: msg.id, ts: msg.at });
    }
    if (action === 'ember:unmatch' || action === 'ember:block') {
      const target = action === 'ember:block' ? Number(p.id) : (matchOf(me, p.match) || {}).other;
      if (action === 'ember:block') db.blocks.push({ from: me.id, to: target });
      db.matches = db.matches.filter(m => !((m.a === me.id && m.b === target) || (m.b === me.id && m.a === target)));
      return ok({});
    }
    if (action === 'ember:report') return ok({});
    return fail(`Demo: action inconnue ${action}`);
  }

  function badges() {
    const me = K.me();
    if (!me) return { emberLikes: 0, emberMessages: 0 };
    const mine = db.matches.filter(m => m.a === me.id || m.b === me.id);
    return {
      emberLikes: db.swipes.filter(s => s.to === me.id && s.kind !== 'pass' && !K.swipeOf(me.id, s.from)).length,
      emberMessages: db.messages.filter(x => mine.some(m => m.id === x.match) && x.from !== me.id && !x.read).length
        + mine.filter(m => !(m.a === me.id ? m.seenA : m.seenB)).length
    };
  }

  return { request, badges };
})();
