// Vanta Phone, live demo page: picks English or French and keeps the phone
// in the same language. ?lang=fr in the address, then the last choice, then
// the browser's language.
(() => {
  const TEXT = {
    en: {
      skip: 'Skip to the phone',
      eyebrow: 'Live demo',
      title: 'Try Vanta Phone in your browser',
      lead: 'The same interface your players get in game, filled with demo data. Click around: every app opens.',
      step1: 'Click the lock screen to unlock the phone.',
      step2: 'Open any app: write a message, like a post, take a photo.',
      step3: 'Get more apps from the Store, change the colour in Settings.',
      buy: 'Get it on Tebex',
      discord: 'Join the Discord',
      note: 'Demo data only: nothing is saved or sent. Real calls, voice and the in-game camera need the game.',
      foot: 'Vanta Phone is a FiveM resource. Not affiliated with Rockstar Games or Cfx.re.',
      pageTitle: 'Vanta Phone — Live demo'
    },
    fr: {
      skip: 'Aller au téléphone',
      eyebrow: 'Démo en ligne',
      title: 'Essayez Vanta Phone dans votre navigateur',
      lead: 'La même interface que vos joueurs en jeu, avec des données de démonstration. Cliquez partout : toutes les applis s\u2019ouvrent.',
      step1: 'Cliquez sur l\u2019écran verrouillé pour déverrouiller le téléphone.',
      step2: 'Ouvrez une appli : écrivez un message, aimez un post, prenez une photo.',
      step3: 'Ajoutez des applis depuis le Store, changez la couleur dans les Réglages.',
      buy: 'Acheter sur Tebex',
      discord: 'Rejoindre le Discord',
      note: 'Données de démonstration : rien n\u2019est enregistré ni envoyé. Les vrais appels, la voix et la caméra du jeu ont besoin du jeu.',
      foot: 'Vanta Phone est une ressource FiveM. Sans lien avec Rockstar Games ni Cfx.re.',
      pageTitle: 'Vanta Phone — Démo en ligne'
    }
  };

  const frame = document.getElementById('phone');
  const buttons = document.querySelectorAll('[data-lang]');

  function stored() {
    try { return localStorage.getItem('vantaDemoLang'); } catch (err) { return null; }
  }

  function initialLang() {
    const asked = new URLSearchParams(location.search).get('lang');
    if (TEXT[asked]) return asked;
    if (TEXT[stored()]) return stored();
    return (navigator.language || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';
  }

  function apply(lang, reloadPhone) {
    const strings = TEXT[lang];
    document.documentElement.lang = lang;
    document.title = strings.pageTitle;
    document.querySelectorAll('[data-t]').forEach(el => {
      const value = strings[el.dataset.t];
      if (value) el.textContent = value;
    });
    buttons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang)));
    const src = `html/index.html?lang=${lang}`;
    if (reloadPhone || !frame.getAttribute('src').endsWith(src)) frame.setAttribute('src', src);
    try { localStorage.setItem('vantaDemoLang', lang); } catch (err) { /* storage off */ }
  }

  buttons.forEach(btn => btn.addEventListener('click', () => {
    if (btn.getAttribute('aria-pressed') === 'true') return;
    apply(btn.dataset.lang, true);
  }));

  apply(initialLang(), false);
})();
