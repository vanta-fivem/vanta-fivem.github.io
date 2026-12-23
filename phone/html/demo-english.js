// The live demo in English: the phone's demo data is written in French
// (html/main/02-demo-state.js, html/*-demo/), and this turns it to English
// when the page asks for another language than French. Only in the demo:
// tools/build_vanta_demo.py adds it to the phone's scripts, after the data.
(() => {
  const lang = new URLSearchParams(location.search).get('lang');
  if (!lang || lang === 'fr') return;

  const ENGLISH = {
    // Contacts, calls, messages
    'Mecano': 'Mechanic',
    'Travail': 'Work',
    'Partage': 'Shared',
    'Salut, c\'est le garage. Ta voiture est prête, passe quand tu veux avant 19h.': 'Hey, it\'s the garage. Your car is ready, come by any time before 7.',
    'Tu sais très bien pourquoi j\'appelle.': 'You know exactly why I\'m calling.',
    'Salut, tu passes au garage demain ?': 'Hey, are you coming by the garage tomorrow?',
    'Ouais, vers 10h ça te va ?': 'Yeah, around 10 okay for you?',
    'Nickel.': 'Perfect.',
    'Ramène la carte grise si tu peux': 'Bring the registration if you can',
    'Reçu': 'Got it',
    'Le turbo est monté, elle tire beaucoup mieux. Passe quand tu veux la récupérer, elle est garée devant.': 'Turbo\'s in, she pulls so much better now. Pick her up any time, she\'s parked out front.',
    'Énorme, merci !': 'Awesome, thanks!',
    'J\'arrive dans 10 min': 'Be there in 10',
    'Tu es où ?': 'Where are you?',
    'Contact accepté.': 'Contact accepted.',
    'Partage proche': 'Share nearby',
    'Standard de test (test)': 'Test line (test)',
    // Bank, services, maps, clock, notes
    'Salaire — LS Customs': 'Salary — LS Customs',
    'Virement de Lina': 'Transfer from Lina',
    'Ouverture du compte': 'Account opened',
    'Custom et réparations.': 'Custom work and repairs.',
    'Courses 24/7.': 'Rides 24/7.',
    'Garage de Benny': 'Benny\'s garage',
    'Plage de Vespucci': 'Vespucci Beach',
    'Commissariat': 'Police station',
    'Hopital': 'Hospital',
    'Réveil': 'Wake up',
    'Courses\nPain, lait, café\nEssence pour la Sultan': 'Groceries\nBread, milk, coffee\nGas for the Sultan',
    'Garage\nMardi 14h chez Benny, apporter la carte grise': 'Garage\nTuesday 2 pm at Benny\'s, bring the registration',
    // Announcements
    'Gouvernement': 'Government',
    'Contrôles routiers ce soir sur Vinewood Boulevard. Merci de respecter les limitations.': 'Traffic stops tonight on Vinewood Boulevard. Please keep to the speed limits.',
    'Promo sur les peintures nacrées tout le week-end, venez nous voir !': 'Pearl paint jobs on sale all weekend, come and see us!',
    'L\'hôpital de Pillbox recrute des ambulanciers. Entretiens demain à 18h.': 'Pillbox Hospital is hiring paramedics. Interviews tomorrow at 6 pm.',
    'Élections municipales dimanche prochain. Pensez à vous inscrire en mairie.': 'City elections next Sunday. Remember to register at City Hall.',
    'Ouvert jusqu\'à 2h du matin cette semaine.': 'Open until 2 am this week.',
    // Store
    'Une appli ajoutée par une autre ressource.': 'An app added by another resource.',
    'Exemple': 'Example',
    // DarkChat
    'salle ouverte, on parle ici': 'room\'s open, we talk here',
    'recu. point de rdv toujours au docks ?': 'copy. still meeting at the docks?',
    'oui, 22h': 'yes, 10 pm',
    'code portail 4471': 'gate code 4471',
    'ok je serai la': 'ok i\'ll be there',
    // Flux
    'Mécano le jour, pilote la nuit. #tuning': 'Mechanic by day, driver by night. #tuning',
    'L\'info de Los Santos et Blaine County, en direct.': 'Live news from Los Santos and Blaine County.',
    'Balades, voitures et couchers de soleil.': 'Drives, cars and sunsets.',
    'Custom et réparations. Strawberry Ave.': 'Custom work and repairs. Strawberry Ave.',
    'Standard de test': 'Test line',
    'Compte de test du serveur. Abonne-toi, mentionne-moi ou écris-moi en privé : je réponds.': 'The server\'s test account. Follow me, mention me or message me: I answer.',
    'Accident sur la Route 68 près de Harmony : la circulation est coupée dans les deux sens. Évitez le secteur. #trafic': 'Crash on Route 68 near Harmony: the road is closed both ways. Avoid the area. #traffic',
    'Nouvel arrivage de turbos et de kits carrosserie cette semaine. Passez au garage ! #tuning': 'New turbos and body kits in this week. Come by the garage! #tuning',
    'Le coucher de soleil depuis Vinewood Hills ce soir... #été #LosSantos': 'Tonight\'s sunset from Vinewood Hills... #summer #LosSantos',
    'Premier post depuis le nouveau téléphone. Merci @bennys pour le turbo, elle tire beaucoup mieux #tuning': 'First post from the new phone. Thanks @bennys for the turbo, she pulls so much better #tuning',
    '@lucas_ls elle est magnifique, tu me fais faire un tour ?': '@lucas_ls she\'s gorgeous, will you take me for a ride?',
    '@lina_v quand tu veux !': '@lina_v any time!',
    'Les garages du sud de la ville affichent complet avant le week-end.': 'Garages in the south of the city are fully booked ahead of the weekend.',
    'Bienvenue sur Flux ! Abonne-toi à @standard ou mentionne-le pour tester les notifications. #flux': 'Welcome to Flux! Follow @standard or mention it to try the notifications. #flux',
    'Merci @lucas_ls pour ta confiance, ta Sultan est prête à être récupérée.': 'Thanks for your trust @lucas_ls, your Sultan is ready to be picked up.',
    'Quelqu\'un sait si le Bahama Mamas est ouvert ce soir ?': 'Anyone know if Bahama Mamas is open tonight?',
    'Fusillade signalee a Strawberry, la police boucle le quartier. #urgent': 'Shots reported in Strawberry, police are closing off the area. #breaking',
    'Salut ! C\'est toi qui as la Sultan bleue ?': 'Hey! Are you the one with the blue Sultan?',
    'Oui, pourquoi ?': 'Yes, why?',
    'Je l\'ai vue au garage, elle est trop belle. On se capte ce soir ?': 'Saw it at the garage, it\'s beautiful. Meet up tonight?',
    'Merci pour le turbo, je repasse vendredi.': 'Thanks for the turbo, I\'ll be back on Friday.',
    'Photo bien recue.': 'Got your photo.',
    // Ember
    'Mécanicien': 'Mechanic',
    'Standardiste': 'Dispatcher',
    'Avocate': 'Lawyer',
    'Infirmière': 'Nurse',
    'Pilote': 'Pilot',
    'Barmaid': 'Bartender',
    'Garage le jour, virées de nuit sur la côte.': 'Garage by day, night drives along the coast.',
    'Toujours partante pour un café à Vespucci. Écris-moi si tu connais un bon spot pour le coucher de soleil.': 'Always up for a coffee in Vespucci. Text me if you know a good spot for the sunset.',
    'Le week-end, on me trouve au Bahama Mamas.': 'You\'ll find me at Bahama Mamas on weekends.',
    'Randos à Chiliad avec mon chien.': 'Hiking Chiliad with my dog.',
    'Je décolle de LSIA tous les matins.': 'Taking off from LSIA every morning.',
    'Salut ! Toi aussi tu aimes les cocktails ?': 'Hey! You\'re into cocktails too?',
    'Carrément, tu bosses où ?': 'Absolutely, where do you work?',
    'Au Tequi-la-la, passe me voir ce soir': 'At Tequi-la-la, come see me tonight',
    // Mail
    'Livraison': 'Delivery',
    'Salut,\n\nJ’ai un colis pour toi.\nAppuie sur le bouton pour avoir l’adresse.': 'Hey,\n\nI have a package for you.\nPress the button to get the address.',
    'Accepter': 'Accept',
    'Facture n° 1042': 'Invoice no. 1042',
    'Réparation carrosserie : 1 250 $\nPeinture : 800 $\n\nTotal : 2 050 $, à régler sous 7 jours.': 'Body repair: $1,250\nPaint: $800\n\nTotal: $2,050, due within 7 days.',
    'Rendez-vous demain': 'Meeting tomorrow',
    'Salut,\n\nOn se retrouve au garage de Benny vers 14 h ?\nJe t’envoie la photo de la voiture.\n\nJules': 'Hey,\n\nShall we meet at Benny\'s garage around 2 pm?\nI\'ll send you a photo of the car.\n\nJules',
    // What the demo answers when something is refused
    'Photo introuvable.': 'Photo not found.',
    'Message vide.': 'Empty message.',
    'Indique le nom a mettre sur ta fiche.': 'Enter the name to put on your card.',
    'Mode avion active - desactive-le pour envoyer.': 'Airplane mode is on: turn it off to send.',
    'Ce message ne peut pas être modifié.': 'This message can\'t be edited.',
    'IBAN destinataire invalide.': 'Invalid recipient IBAN.',
    'Solde insuffisant.': 'Insufficient balance.',
    'Donne un nom à ce lieu.': 'Give this place a name.',
    'Ce n\'est pas une image.': 'This is not an image.',
    'Ce lien ne mene pas a une image (JPG, PNG, WebP ou GIF).': 'This link doesn\'t lead to an image (JPG, PNG, WebP or GIF).',
    'Apercu : ce site refuse le partage de ses images. En jeu, c\'est le serveur qui telecharge.': 'Demo: this site doesn\'t share its images. In game, the server downloads them.',
    'Indique le modele du vehicule.': 'Enter the vehicle\'s model.',
    'Le prix va de 1 $ a 100 000 000 $.': 'The price goes from $1 to $100,000,000.',
    'L\'identifiant fait 3 a 15 caracteres : lettres, chiffres et _.': 'The username has 3 to 15 characters: letters, digits and _.',
    'Le mot de passe fait 4 a 64 caracteres.': 'The password has 4 to 64 characters.',
    'Identifiant ou mot de passe incorrect.': 'Wrong username or password.',
    'Ce post n\'existe pas.': 'This post doesn\'t exist.',
    'Ce compte n\'existe pas.': 'This account doesn\'t exist.',
    '280 caracteres maximum.': '280 characters at most.',
    'Ecris quelque chose avant de poster.': 'Write something before posting.',
    'Ce post n\'est pas le tien.': 'This post isn\'t yours.',
    'Ce post n\'est plus disponible.': 'This post is no longer available.',
    'Numero invalide - format 555-1234.': 'Invalid number, format 555-1234.',
    'Mot de passe actuel incorrect.': 'Wrong current password.',
    'Mode avion active - Flux est hors ligne.': 'Airplane mode is on: Flux is offline.',
    'Connecte-toi a Flux.': 'Sign in to Flux.',
    'Le prenom fait 1 a 30 caracteres.': 'The first name has 1 to 30 characters.',
    'Il faut avoir entre 18 et 99 ans.': 'You must be between 18 and 99.',
    'Mode avion active - Ember est hors ligne.': 'Airplane mode is on: Ember is offline.',
    'Ce profil n\'est pas sur ce telephone.': 'This profile isn\'t on this phone.',
    'Cree ton profil Ember.': 'Create your Ember profile.',
    'Prochain Boost dans 24 h.': 'Next Boost in 24 h.',
    'Ce profil n\'est plus disponible.': 'This profile is no longer available.',
    'Tu as deja repondu a ce profil.': 'You already answered this profile.',
    'Plus de coup de coeur aujourd\'hui (2 par jour).': 'No Crush left today (2 a day).',
    'Vous avez matche : pour revenir en arriere, defais le match.': 'It\'s a match: unmatch to go back.',
    'Ce match n\'existe plus.': 'This match no longer exists.'
  };

  // The few made on the spot, around a name or what was typed.
  const PATTERNS = [
    [/^Recu : ta photo$/, 'Got your photo'],
    [/^Recu : /, 'Got it: '],
    [/^(@\w+) Bien recu ! .*$/, '$1 Got it! Your like, reply and mention came through.'],
    [/^@(\w+) est deja pris\.$/, '@$1 is already taken.'],
    [/^Virement a /, 'Transfer to ']
  ];

  function english(text) {
    if (Object.hasOwn(ENGLISH, text)) return ENGLISH[text];
    const found = text.length < 400 && PATTERNS.find(([pattern]) => pattern.test(text));
    return found ? text.replace(found[0], found[1]) : text;
  }

  // In place, all the way down.
  function toEnglish(value) {
    if (typeof value === 'string') return english(value);
    if (Array.isArray(value)) value.forEach((item, index) => { value[index] = toEnglish(item); });
    else if (value && Object.getPrototypeOf(value) === Object.prototype) Object.keys(value).forEach(key => { value[key] = toEnglish(value[key]); });
    return value;
  }

  [demoState, demoAnnouncesList, demoGroupList, demoAlarms, demoNoteList, DemoMail, FluxDemoKit.db, EmberDemoKit.db].forEach(toEnglish);

  // What is made as it is asked for: some lists, and the refusals.
  const answer = demoRequest;
  demoRequest = async (action, payload) => toEnglish(await answer(action, payload));

  // And what the demo pushes to the phone on its own.
  const post = window.postMessage;
  window.postMessage = function (message, ...rest) { return post.call(window, toEnglish(message), ...rest); };
})();
