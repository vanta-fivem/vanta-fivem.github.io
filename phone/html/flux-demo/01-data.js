/* Flux's stand-in server for the browser preview (isDemoMode). It answers
 * every flux: action with the same shapes server/flux.lua sends, from
 * memory, so the app can be looked at and clicked through without FiveM.
 * Never used in game. */

const FluxDemoKit = {};

(() => {
  const now = () => Math.floor(Date.now() / 1000);
  const ago = (seconds) => now() - seconds;

  // Pictures drawn on the spot: a gradient sky, and a skyline when asked.
  function picture(width, height, colors, skyline) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    colors.forEach((color, index) => sky.addColorStop(index / (colors.length - 1), color));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    if (skyline) {
      ctx.fillStyle = 'rgba(10,12,24,.86)';
      let x = 0;
      let seed = 7;
      while (x < width) {
        seed = (seed * 37 + 11) % 97;
        const w = 14 + (seed % 26);
        const h = height * (0.18 + (seed % 40) / 100);
        ctx.fillRect(x, height - h, w - 2, h);
        x += w;
      }
    }
    return canvas.toDataURL('image/jpeg', 0.82);
  }

  const images = {};
  function image(key) {
    if (images[key]) return images[key];
    const make = {
      avatar1: () => picture(200, 200, ['#5b7cfa', '#a855f7']),
      avatar2: () => picture(200, 200, ['#ef4444', '#7f1d1d']),
      avatar4: () => picture(200, 200, ['#f59e0b', '#b45309']),
      banner1: () => picture(600, 200, ['#1e3a8a', '#f97316', '#fde68a'], true),
      m1: () => picture(360, 240, ['#94a3b8', '#334155'], true),
      m2: () => picture(360, 270, ['#7c3aed', '#f97316', '#fcd34d'], true),
      m3: () => picture(360, 270, ['#0ea5e9', '#f472b6'], true),
      m4: () => picture(360, 360, ['#22c55e', '#065f46'])
    }[key];
    images[key] = make ? make() : '';
    return images[key];
  }

  const db = {
    phone: [1, 6],           // accounts signed in on the demo phone
    active: 1,
    nextId: 100,
    accounts: {
      1: { id: 1, handle: 'lucas_ls', name: 'Lucas Moreno', bio: 'Mécano le jour, pilote la nuit. #tuning', verified: false, joined: ago(86400 * 62), password: '1234', avatar: 'avatar1', banner: 'banner1', pinned: null },
      2: { id: 2, handle: 'LSNews', name: 'Los Santos News', bio: 'L\'info de Los Santos et Blaine County, en direct.', verified: true, joined: ago(86400 * 400), avatar: 'avatar2' },
      3: { id: 3, handle: 'lina_v', name: 'Lina', bio: 'Balades, voitures et couchers de soleil.', verified: false, joined: ago(86400 * 20) },
      4: { id: 4, handle: 'bennys', name: 'Benny\'s Motorworks', bio: 'Custom et réparations. Strawberry Ave.', verified: true, joined: ago(86400 * 200), avatar: 'avatar4' },
      5: { id: 5, handle: 'standard', name: 'Standard de test', bio: 'Compte de test du serveur. Abonne-toi, mentionne-moi ou écris-moi en privé : je réponds.', verified: true, joined: ago(86400 * 3) },
      6: { id: 6, handle: 'lucas_pro', name: 'Lucas Pro', bio: '', verified: false, joined: ago(86400 * 5), password: '1234' }
    },
    posts: [
      { id: 1, account: 2, content: 'Accident sur la Route 68 près de Harmony : la circulation est coupée dans les deux sens. Évitez le secteur. #trafic', ts: ago(1500), media: ['m1'], views: 1840, likes: 42, reposts: 12 },
      { id: 2, account: 4, content: 'Nouvel arrivage de turbos et de kits carrosserie cette semaine. Passez au garage ! #tuning', ts: ago(7200), views: 512, likes: 18, reposts: 3 },
      { id: 3, account: 3, content: 'Le coucher de soleil depuis Vinewood Hills ce soir... #été #LosSantos', ts: ago(10800), media: ['m2', 'm3'], views: 260, likes: 31 },
      { id: 4, account: 1, content: 'Premier post depuis le nouveau téléphone. Merci @bennys pour le turbo, elle tire beaucoup mieux #tuning', ts: ago(18000), views: 88, likes: 0 },
      { id: 5, account: 3, content: '@lucas_ls elle est magnifique, tu me fais faire un tour ?', reply_to: 4, ts: ago(15000), views: 40 },
      { id: 6, account: 1, content: '@lina_v quand tu veux !', reply_to: 5, ts: ago(14400), views: 21 },
      { id: 7, account: 2, content: 'Les garages du sud de la ville affichent complet avant le week-end.', quote_of: 2, ts: ago(3600), views: 730, likes: 9 },
      { id: 8, account: 5, content: 'Bienvenue sur Flux ! Abonne-toi à @standard ou mentionne-le pour tester les notifications. #flux', ts: ago(86400), views: 12 },
      { id: 9, account: 4, content: 'Merci @lucas_ls pour ta confiance, ta Sultan est prête à être récupérée.', ts: ago(5400), views: 64, likes: 2 },
      { id: 10, account: 3, content: 'Quelqu\'un sait si le Bahama Mamas est ouvert ce soir ?', ts: ago(600), views: 34 }
    ],
    likes: [[3, 4], [4, 4], [1, 1], [1, 3]],
    reposts: [[3, 1, ago(1200)], [4, 4, ago(9000)]],
    bookmarks: [[1, 1]],
    follows: [[1, 2], [1, 3], [1, 4], [3, 1], [4, 1], [2, 1]],
    blocks: [],
    notifications: [
      { id: 1, account: 1, actor: 3, kind: 'like', post: 4, seen: false, ts: ago(16000) },
      { id: 2, account: 1, actor: 4, kind: 'like', post: 4, seen: false, ts: ago(15500) },
      { id: 3, account: 1, actor: 3, kind: 'reply', post: 5, seen: false, ts: ago(15000) },
      { id: 4, account: 1, actor: 4, kind: 'repost', post: 4, seen: true, ts: ago(9000) },
      { id: 5, account: 1, actor: 4, kind: 'mention', post: 9, seen: true, ts: ago(5400) },
      { id: 6, account: 1, actor: 3, kind: 'follow', post: 0, seen: true, ts: ago(86400 * 2) },
      { id: 7, account: 1, actor: 4, kind: 'follow', post: 0, seen: true, ts: ago(86400 * 3) }
    ],
    dms: [
      { id: 1, from: 3, to: 1, content: 'Salut ! C\'est toi qui as la Sultan bleue ?', ts: ago(7300), read: true },
      { id: 2, from: 1, to: 3, content: 'Oui, pourquoi ?', ts: ago(7200), read: true },
      { id: 3, from: 3, to: 1, content: 'Je l\'ai vue au garage, elle est trop belle. On se capte ce soir ?', ts: ago(900), read: false },
      { id: 4, from: 1, to: 4, content: 'Merci pour le turbo, je repasse vendredi.', ts: ago(86400), read: true }
    ],
    media: {}
  };

  const has = (list, a, b) => list.some(row => row[0] === a && row[1] === b);
  const count = (list, post) => list.filter(row => row[1] === post).length;
  const blockedBetween = (a, b) => db.blocks.some(row => row.kind === 'block' && ((row.a === a && row.b === b) || (row.a === b && row.b === a)));
  const hiddenFor = (viewer, author) => blockedBetween(viewer, author) || db.blocks.some(row => row.a === viewer && row.b === author);
  const postById = (id) => db.posts.find(post => post.id === Number(id));
  Object.assign(FluxDemoKit, { now, image, db, has, count, blockedBetween, hiddenFor, postById });
})();
