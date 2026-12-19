/* Ember in the browser preview: the server's work done in memory, with a few
   people to swipe, a like waiting, a match and a conversation - enough to see
   every screen without FXServer. Never used in game. */

const EmberDemoKit = (() => {
  const now = () => Math.floor(Date.now() / 1000);
  let nextId = 500;
  const newId = () => ++nextId;

  const person = (id, name, age, gender, extra = {}) => ({
    id, sim: 2, active: false, name, age, gender, bio: '', job: '', height: null, zodiac: '', looking: '',
    interests: [], show: 'all', ageMin: 18, ageMax: 99, verified: false, paused: false, banned: false,
    seen: now() - 3600, photos: [], ...extra
  });

  const db = {
    profiles: [
      person(1, 'Alex', 26, 'man', {
        sim: 1, active: true, show: 'women', ageMax: 35, job: 'Mécanicien', looking: 'serious', height: 181,
        zodiac: 'lion', interests: ['voitures', 'musique', 'cafe'], bio: 'Garage le jour, virées de nuit sur la côte.', seen: now()
      }),
      person(11, 'Lina', 24, 'woman', { job: 'Standardiste', looking: 'serious', zodiac: 'vierge', height: 168, interests: ['voyages', 'musique', 'cafe', 'plage'], bio: 'Toujours partante pour un café à Vespucci. Écris-moi si tu connais un bon spot pour le coucher de soleil.', seen: now() - 120, photos: [101, 102, 103] }),
      person(12, 'Nadia', 26, 'woman', { job: 'Avocate', looking: 'fun', interests: ['soirees', 'cocktails', 'danse'], bio: 'Le week-end, on me trouve au Bahama Mamas.', verified: true, photos: [104, 105] }),
      person(13, 'Chloé', 29, 'woman', { job: 'Infirmière', looking: 'friends', interests: ['rando', 'nature', 'chiens'], bio: 'Randos à Chiliad avec mon chien.', seen: now() - 40000, photos: [106] }),
      person(14, 'Sarah', 23, 'woman', { looking: 'serious', zodiac: 'balance', interests: ['photo', 'art', 'voyages'], verified: true, seen: now() - 300, photos: [107, 108] }),
      person(15, 'Emma', 31, 'woman', { job: 'Pilote', looking: 'unsure', interests: ['voyages', 'golf'], bio: 'Je décolle de LSIA tous les matins.' }),
      person(16, 'Julie', 27, 'woman', { job: 'Barmaid', looking: 'fun', interests: ['cocktails', 'musique'], photos: [109] }),
      person(17, 'Camille', 25, 'woman', { looking: 'serious', interests: ['lecture', 'cafe', 'musique'], photos: [110] }),
      person(18, 'Marco', 29, 'man', { job: 'DJ', photos: [111] })
    ],
    photos: new Map(),
    swipes: [
      { id: 1, from: 11, to: 1, kind: 'super', at: now() - 600 },
      { id: 2, from: 12, to: 1, kind: 'like', at: now() - 900 },
      { id: 3, from: 16, to: 1, kind: 'like', at: now() - 90000 },
      { id: 4, from: 1, to: 16, kind: 'like', at: now() - 86000 },
      { id: 5, from: 17, to: 1, kind: 'like', at: now() - 7200 },
      { id: 6, from: 1, to: 17, kind: 'like', at: now() - 3600 }
    ],
    matches: [
      { id: 1, a: 1, b: 16, seenA: true, seenB: true, at: now() - 86000 },
      { id: 2, a: 1, b: 17, seenA: false, seenB: true, at: now() - 3600 }
    ],
    messages: [
      { id: 1, match: 1, from: 16, text: 'Salut ! Toi aussi tu aimes les cocktails ?', image: null, read: true, at: now() - 80000 },
      { id: 2, match: 1, from: 1, text: 'Carrément, tu bosses où ?', image: null, read: true, at: now() - 79000 },
      { id: 3, match: 1, from: 16, text: 'Au Tequi-la-la, passe me voir ce soir', image: null, read: false, at: now() - 1800 }
    ],
    blocks: [],
    boostedAt: 0
  };

  // A portrait-ish picture drawn on the fly: a gradient, a head and shoulders.
  function drawPhoto(id, width) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round(width * 1.5);
    const g = canvas.getContext('2d');
    const hue = (id * 53) % 360;
    const grad = g.createLinearGradient(0, 0, width, canvas.height);
    grad.addColorStop(0, `hsl(${hue} 70% 62%)`);
    grad.addColorStop(1, `hsl(${(hue + 50) % 360} 60% 30%)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, width, canvas.height);
    g.fillStyle = `hsla(${(hue + 180) % 360} 30% 20% / .55)`;
    g.beginPath();
    g.arc(width / 2, canvas.height * 0.42, width * 0.2, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(width / 2, canvas.height * 0.95, width * 0.42, canvas.height * 0.3, 0, Math.PI, 0);
    g.fill();
    return canvas.toDataURL('image/jpeg', 0.8);
  }

  function photo(id) {
    if (!db.photos.has(id)) db.photos.set(id, { image: drawPhoto(id, 480), thumb: drawPhoto(id, 160) });
    return db.photos.get(id);
  }

  // The preview's gallery gets three pictures, so the editor has something to pick.
  if (typeof isDemoMode !== 'undefined' && isDemoMode && !demoState.gallery.length) {
    [201, 202, 203].forEach((id, i) => {
      const pic = photo(id);
      demoState.gallery.push({ id: 9000 + i, image_data: pic.image, thumb_data: pic.thumb, filter: 'normal', timestamp: new Date().toISOString() });
    });
  }

  const me = () => db.profiles.find(p => p.sim === 1 && p.active) || null;
  const byId = (id) => db.profiles.find(p => p.id === Number(id));
  const swipeOf = (from, to) => db.swipes.find(s => s.from === from && s.to === to);
  const blocked = (a, b) => db.blocks.some(x => (x.from === a && x.to === b) || (x.from === b && x.to === a));
  const wants = (show, gender) => show === 'all' || (show === 'men' && gender === 'man') || (show === 'women' && gender === 'woman');

  function view(p, viewer) {
    const seen = now() - p.seen;
    const theirs = viewer && swipeOf(p.id, viewer.id);
    const mine = new Set(viewer ? viewer.interests : []);
    return {
      id: p.id, name: p.name, age: p.age, gender: p.gender, bio: p.bio, job: p.job, height: p.height,
      zodiac: p.zodiac, looking: p.looking, interests: [...p.interests], verified: p.verified,
      online: seen < 600 ? 'now' : (seen < 86400 ? 'recent' : null), photos: [...p.photos],
      superLiked: !!theirs && theirs.kind === 'super', likedMe: !!theirs && theirs.kind !== 'pass',
      common: p.interests.filter(k => mine.has(k)).length
    };
  }

  function meState() {
    const active = me();
    const state = {
      profiles: db.profiles.filter(p => p.sim === 1).map(p => ({ id: p.id, name: p.name, age: p.age, verified: p.verified, banned: p.banned, active: p.active, photo: p.photos[0] })),
      active: null
    };
    if (!active) return state;
    state.active = { ...view(active), show: active.show, ageMin: active.ageMin, ageMax: active.ageMax, paused: active.paused, banned: active.banned };
    const since = now() - db.boostedAt;
    state.limits = {
      superLeft: Math.max(0, 2 - db.swipes.filter(s => s.from === active.id && s.kind === 'super' && s.at > now() - 86400).length),
      superPerDay: 2, boostMinutes: 30,
      boostLeft: since < 1800 ? 1800 - since : 0, boostReadyIn: since < 86400 ? 86400 - since : 0
    };
    return state;
  }

  // What the server would push to this phone.
  function live(data, push) {
    data.profile = me() ? me().id : 0;
    setTimeout(() => {
      window.postMessage({ action: 'ember', data }, '*');
      if (push) window.postMessage({ action: 'push', data: { title: 'Ember', body: push, app: 'ember' } }, '*');
    }, 0);
  }

  return { db, now, newId, me, byId, swipeOf, blocked, wants, view, meState, photo, live };
})();
