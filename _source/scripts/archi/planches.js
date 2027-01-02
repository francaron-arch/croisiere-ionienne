/* Contenu des planches d'architecture. Une fonction par planche. Tout ce qui est affiché doit être
   vérifié dans le code et les règles. Dépôt public : ni clé, ni prénom, ni détail exploitable. */
const PLANCHES = [];

/* ---------------------------------------------------------------- 1. fonctionnel */
PLANCHES.push(() => {
  const s = new Sheet('1-fonctionnel', 1600, '1. Architecture fonctionnelle', 'Acteurs, domaines, fonctions et droits. Version en production : v4.4.14 (02/01/2027).');
  const actors = [['Équipier', 'lien d\'invitation, puis compte Google', C.navy], ['Skipper', 'équipier avec droits en plus', C.sk], ['Visiteur ou proche', 'lecture seule (proche : compte Google)', C.idea]];
  actors.forEach(([n, d, c], i) => s.box(160 + i * 480, 120, 320, n, [d], { color: c }));
  s.text(40, 256, 'DOMAINES ET FONCTIONS', { size: 15, bold: true, color: C.mut });
  const D = [
    ['Découvrir', ['• page d\'ouverture, entrée avec Google', '• accueil : « Me préparer »', '• carte dessinée par l\'appli', '• programme sur la carte ou en liste, options longues', '• fiches escales et activités', '• mouillages et ports distingués', '• voyage, bateau, budget, mon sac', '• photos en grand, clair ou sombre', '• vraie carte à télécharger', '• première ouverture, démo à part', '• voyages passés : statuts, album, bilan']],
    ['Préparer', ['• idées de spots, avec lieu et photo', '• escales proposées, votes 👍 👎', '• votes, ajout au bas d\'une journée', '• qui apporte quoi', '• grand quiz, nœuds, badges', '• résas et infos', '• à faire et nouveautés sur l\'accueil', '• notes d\'équipage sur les fiches', '• manœuvres de port, filtre des idées']],
    ['Vivre à bord', ['• hors ligne, changements signalés', '• météo vent et mer, à emporter', '• urgences, sécurité et VHF', '• abri de la nuit, ma position', '• carnet : notre semaine, météo complète', '• lieux notés, livre de bord', '• annonces «\u00a0OK,\u00a0vu\u00a0»', '• feuille de route à imprimer']],
    ['Piloter', ['• menu Skipper (Mon profil)', '• « Ce qui sert »', '• modifier fiches et journées', '• ajouter, déplacer, retirer un spot', '• passer une idée au programme', '• publier et retirer une annonce', '• lien des proches, lien visiteur', '• voir comme mes proches, en équipier', '• publier le carnet, fiche et photos du bateau', '• retirer un équipier, « Qui a accès »', '• second voyage (ou importé)', '• textes modifiables, conversion', '• passer en historique']],
    ['Exploiter', ['• recette séparée', '• sauvegarde : lundi, nuits d\'août', '• restauration à la demande, répétée chaque mois', '• remarques et erreurs transmis', '• journal technique et des versions', '• totaux d\'usage, sans nom', '• forcer la mise à jour']],
  ];
  const hs = D.map(([t, l], i) => s.box(40 + i * 308, 272, 288, t, l, { h: 390, color: t === 'Piloter' ? C.sk : C.navy }));
  let y = 272 + Math.max(...hs) + 26;
  s.text(40, y + 14, 'Tout ce qui est listé ici est en service.', { size: 16, color: C.ok, bold: true });
  y += 44;
  s.text(40, y + 6, 'MATRICE DES DROITS', { size: 15, bold: true, color: C.mut });
  s.table(40, y + 20, [620, 200, 200, 200, 300], [
    ['Action', 'Équipier', 'Skipper', 'Visiteur', 'Qui fait respecter'],
    ['Voir programme, carte, fiches, météo', 'oui', 'oui', 'oui', 'public'],
    ['Voir les idées', 'oui', 'oui', 'sans les prénoms', 'règles + vitrine'],
    ['Écrire idées, votes, listes, résas, notes', 'oui', 'oui', 'non', 'règles Firebase'],
    ['Proposer une page du carnet', 'oui', 'oui', 'non', 'règles Firebase'],
    ['Modifier le programme, publier une annonce ou le carnet', 'non', 'oui', 'non', 'règles Firebase'],
    ['Publier ou couper la vitrine visiteur, le lien des proches', 'non', 'oui', 'non', 'règles Firebase'],
    ['Retirer une adresse, couper le lien d\'invitation', 'non', 'oui', 'non', 'règles Firebase'],
    ['Tenir le livre de bord, remplacer une photo du bateau', 'non', 'oui', 'non', 'règles Firebase'],
    ['Lire les totaux d\'usage (« Ce qui sert »)', 'non', 'oui', 'non', 'règles Firebase'],
    ['Supprimer l\'idée ou la résa d\'un autre', 'non', 'oui', 'non', 'écran de l\'appli seul'],
    ['Retirer un prénom de la liste d\'équipage', 'non', 'oui', 'non', 'écran de l\'appli seul'],
  ], { center: [1, 2, 3], boldFirst: false });
  return s;
});

/* ---------------------------------------------------------------- 2. parcours */
PLANCHES.push(() => {
  const s = new Sheet('2-parcours', 1600, '2. Parcours clés', 'Qui fait quoi, dans l\'ordre, et ce qui s\'écrit dans la base (en bas de chaque étape).');
  const flow = (y, title, steps) => {
    s.text(40, y, title, { size: 21, bold: true, color: C.navy });
    const w = 270, gap = 42.5;
    const hs = steps.map(([who, what, data], i) => s.box(40 + i * (w + gap), y + 16, w, who, [what, '§ ' + (data === '—' ? 'Rien n\'est écrit' : data)], { h: 168, color: who === 'Skipper' ? C.sk : who === 'Appli' ? C.idea : C.navy }));
    const h = Math.max(...hs);
    for (let i = 0; i < steps.length - 1; i++) s.arrow([[40 + i * (w + gap) + w + 3, y + 16 + 70], [40 + (i + 1) * (w + gap) - 3, y + 16 + 70]]);
    return y + 16 + h;
  };
  let y = flow(140, 'A. Arrivée d\'un équipier', [
    ['Skipper', 'Envoie le lien d\'invitation (messagerie).', '—'],
    ['Équipier', 'Ouvre le lien, voit la présentation de Kairos.', 'Mémoire du téléphone'],
    ['Équipier', 'S\'inscrit avec Google (exigé une fois la porte allumée par le skipper).', 'Écrit : portes (inscrits)'],
    ['Équipier', 'Donne son prénom, prérempli.', 'Écrit : crew'],
    ['Équipier', 'Installe l\'appli. Sans lien, elle propose de le coller.', 'Copie hors ligne'],
  ]);
  y = flow(y + 56, 'B. D\'une idée au programme', [
    ['Équipier', 'Cherche un lieu ou le place sur la carte, ajoute note et photo.', 'Interroge OpenStreetMap, Wikipédia'],
    ['Appli', 'Enregistre l\'idée ; l\'auteur la soutient d\'office.', 'Écrit : ideas'],
    ['Équipier', 'Les autres touchent 👍 : les idées soutenues montent.', 'Écrit : ideas.likes'],
    ['Skipper', 'Ouvre l\'idée et l\'ajoute à une journée.', 'Écrit : prog, days, ideas.prog'],
    ['Appli', 'Carte, programme et vitrine visiteur se mettent à jour.', 'Écrit : pub (vitrine)'],
  ]);
  flow(y + 56, 'C. Une annonce du skipper', [
    ['Skipper', 'Écrit un message de 400 caractères au plus.', '—'],
    ['Appli', 'Les règles vérifient que c\'est bien le skipper.', 'Écrit : news'],
    ['Appli', 'Arrive en direct sur les téléphones ouverts, sinon à la prochaine ouverture.', 'Pas de notification'],
    ['Équipier', 'Lit sur l\'accueil et touche «\u00a0OK,\u00a0vu\u00a0».', 'Mémoire du téléphone'],
    ['Appli', 'L\'annonce quitte l\'accueil (ou après 30 jours).', 'Reste dans Qui vient'],
  ]);
  return s;
});

/* ---------------------------------------------------------------- 3. solution */
PLANCHES.push(() => {
  const s = new Sheet('3-solution', 1600, '3. Architecture solution', 'Composants, onze flux numérotés (détail dans le tableau) et limites de confiance. Pas de serveur d\'application à nous.');
  s.zone(40, 112, 380, 640, 'GITHUB', C.navy);
  s.zone(500, 112, 520, 640, 'TÉLÉPHONES ET ORDINATEURS', C.ok);
  s.zone(1100, 112, 460, 400, 'GOOGLE FIREBASE (accès filtré par règles)', C.rec);
  s.zone(1100, 532, 460, 220, 'SERVICES WEB PUBLICS', C.idea);
  s.box(70, 160, 320, 'Dépôt de l\'appli (public)', ['Code source, tests, documentation.', 'GitHub Actions : contrôles, puis mise en production à la demande.'], { h: 140 });
  s.box(70, 372, 320, 'GitHub Pages', ['Production : appli, démo (demo/), vraie carte (cartes/).', 'Recette : second dépôt public, adresse à part.'], { h: 150 });
  s.box(70, 560, 320, 'Dépôt privé de sauvegarde', ['Sauvegarde le lundi (et les nuits du 21 au 29 août), retours toutes les 2 h, usage le jeudi, restauration le 2.', 'Copies privées, purgées après un mois (4 gardées au moins).'], { h: 180 });
  s.box(540, 160, 440, 'Appli de l\'équipage et du skipper (PWA)', ['• écrans, carte, calculs (JavaScript)', '• service worker : appli et photos hors ligne', '• cache local Firestore : données hors ligne', '• mémoire locale : clé du voyage, prénom, vus'], { h: 200 });
  s.box(540, 420, 440, 'Appli de recette', ['Même code, autre adresse, bandeau orange, données d\'essai séparées.'], { color: C.rec, h: 100 });
  s.box(540, 600, 440, 'Navigateur d\'un visiteur', ['Lecture de la vitrine seulement. Ne rejoint pas l\'équipage.'], { color: C.idea, h: 100 });
  s.box(1140, 156, 380, 'Authentication', ['Connexion anonyme de chaque appareil.', 'Google pour le skipper et les inscrits.'], { h: 110 });
  s.box(1140, 296, 380, 'Firestore (base de documents)', ['• voyages : données de l\'équipage', '• inscrits et demandes de lecture', '• vitrines visiteur', '• règles de sécurité appliquées à chaque lecture et écriture'], { h: 180 });
  s.box(1140, 576, 380, 'Météo, lieux, photos, polices', ['Open-Meteo, OpenStreetMap (Photon, Nominatim), OpenFreeMap (vraie carte hors zone), Wikipédia et Commons, Google Fonts.'], { h: 140 });
  // flux
  s.arrow([[230, 302], [230, 370]]); s.num(230, 330, 1);
  s.arrow([[392, 420], [465, 420], [465, 230], [538, 230]]); s.num(465, 325, 2);
  s.arrow([[982, 200], [1138, 200]], { both: true }); s.num(1060, 200, 3);
  s.arrow([[982, 330], [1138, 330]], { both: true }); s.num(1060, 330, 4);
  s.arrow([[982, 350], [1045, 350], [1045, 620], [1138, 620]], { color: C.idea }); s.num(1045, 560, 5);
  s.arrow([[982, 470], [1020, 470], [1020, 400], [1138, 400]], { color: C.rec, both: true }); s.num(1082, 400, 6, C.rec);
  s.arrow([[982, 640], [1070, 640], [1070, 450], [1138, 450]], { color: C.idea }); s.num(1070, 505, 7, C.idea);
  s.arrow([[1330, 476], [1330, 530], [1080, 530], [1080, 772], [430, 772], [430, 640], [392, 640]], { dash: true }); s.num(750, 772, 8);
  s.table(40, 808, [60, 420, 190, 330, 520], [
    ['N°', 'Flux', 'Protocole', 'Quand', 'À savoir'],
    ['1', 'Publication des fichiers de l\'appli', 'GitHub Actions', 'sur demande du skipper uniquement', 'tests au vert sur ce commit avant publication'],
    ['2', 'Appli et mises à jour vers le téléphone', 'HTTPS', 'à l\'ouverture, puis toutes les 30 min', 'réseau d\'abord ; copie locale après 1 s, si erreur ou réponse inattendue'],
    ['3', 'Identification de l\'appareil', 'Firebase Auth, HTTPS', 'à la première ouverture, puis à l\'inscription', 'compte Google pour entrer ; aucun mot de passe à créer'],
    ['4', 'Données de l\'équipage, dans les deux sens', 'SDK Firestore, HTTPS', 'en direct tant que l\'appli est ouverte', '16 rubriques écoutées ; écritures mises en file hors ligne'],
    ['5', 'Météo, lieux, photos, polices, carte hors zone', 'HTTPS (API publiques)', 'quand on en a besoin', 'météo redemandée après 30 min ; aucune donnée d\'équipage envoyée'],
    ['6', 'Données de la recette', 'SDK Firestore', 'pendant les essais', 'même projet Firebase, dossier séparé'],
    ['7', 'Vitrine visiteur (lecture)', 'SDK Firestore', 'à chaque ouverture du lien', 'publiée par l\'appareil du skipper, 5 s après une modification'],
    ['8', 'Sauvegarde de tous les voyages (hors recette)', 'API d\'administration', 'lundi 3 h UTC ; 21-29 août, 2 h', 'compte technique en lecture seule ; journal avec des nombres seulement'],
    ['9', 'Copie des remarques et des erreurs', 'API d\'administration', 'toutes les deux heures', 'même chemin que le flux 8 ; devient des tickets privés'],
    ['10', 'Répétition de restauration', 'GitHub Actions', 'le 2 de chaque mois', 'dans le dépôt privé, sur un faux Firebase : la vraie base n\'est pas touchée'],
    ['11', 'Totaux d\'usage de la semaine', 'API d\'administration', 'jeudi, 4 h 41 UTC', 'même chemin que le flux 8 ; des nombres, sans nom ni clé'],
  ], { size: 15, center: [0] });
  return s;
});

/* ---------------------------------------------------------------- 4. code */
PLANCHES.push(() => {
  const s = new Sheet('4-code', 1600, '4. Architecture technique : le code et sa fabrication', 'JavaScript sans framework. Un script assemble les sources en une page ; les fichiers publiés ne se modifient pas à la main.');
  s.text(40, 130, 'SOURCES (_source/)', { size: 15, bold: true, color: C.mut });
  const src = [
    ['app.html, app.css, app/', 'Gabarit, styles, puis carte, programme, fiches, infos, un fichier par sujet.'],
    ['donnees/, securite.js, brevet.js', 'Le contenu : journées, escales, photos, textes, urgences, fiches de sécurité, quiz.'],
    ['core.js', 'Fonctions pures : nettoyage des données reçues, trajets, classement. Testées seules.'],
    ['ext.js, ext.css, ext/', 'Équipage, skipper, idées, notes, carnet, météo, visiteur, quiz, feuille de route, un fichier par sujet.'],
    ['demo-page/, donnees/demo/', 'La démo : écran d\'entrée et voyages inventés (demo_page.py).'],
    ['geo/*.json', 'Côtes et routes : la carte marche sans réseau.'],
    ['fb-entry.js', 'Accès à Firebase derrière une petite interface (lire, écrire, se connecter).'],
    ['sw.js (modèle)', 'Service worker : copie hors ligne et mises à jour.'],
  ];
  let y = 144; const ys = [];
  for (const [t, d] of src) { const h = s.box(40, y, 500, t, [d]); ys.push([y, h]); y += h + 16; }
  s.box(640, 260, 300, 'build_repo.py', ['Recolle les fichiers, puis injecte géographie, contenu, code et version.', 'Calcule l\'empreinte de chaque fichier gardé hors ligne.', 'Option recette : bandeau, stockage et icône à part.'], { h: 250, color: C.sk });
  s.box(640, 620, 300, 'esbuild', ['Regroupe le SDK Firebase 11.10 et fb-entry.js (seulement sur demande).'], { color: C.sk, h: 130 });
  s.text(1040, 130, 'FICHIERS PUBLIÉS', { size: 15, bold: true, color: C.mut });
  s.box(1040, 144, 520, 'index.html (environ 2,5 Mo)', ['Toute l\'appli et son contenu, en une page.']);
  s.box(1040, 240, 520, 'sw.js', ['Fichiers gardés hors ligne et leurs empreintes.']);
  s.box(1040, 336, 520, 'photos/ et icons/ (45 photos, 3,1 Mo)', ['Photos réelles créditées.']);
  s.box(1040, 432, 520, 'config.js, manifest.webmanifest', ['Identifiants publics du projet Firebase ; installation sur le téléphone.']);
  s.box(1040, 740, 520, 'demo/ et cartes/', ['La démo ; la vraie carte (environ 10 Mo), à la demande.'], { h: 84 });
  s.box(1040, 620, 520, 'fb.js (environ 500 Ko) et vendor/ (1,5 Mo)', ['SDK Firebase, chargé quand on rejoint un voyage ; décodeur de photos HEIF (libheif), chargé seulement au besoin.']);
  [590, 582, 574, 596, 616].forEach((x, i) => { const [yy, h] = ys[i]; s.arrow([[542, yy + h / 2], [x, yy + h / 2], [x, 300 + i * 40], [638, 300 + i * 40]]); });
  { const [yy, h] = ys[6]; s.arrow([[542, yy + h / 2], [630, yy + h / 2], [630, 470], [638, 470]]); }
  { const [yy, h] = ys[5]; s.arrow([[542, yy + h / 2], [565, yy + h / 2], [565, 670], [638, 670]]); }
  s.arrow([[942, 290], [990, 290], [990, 180], [1038, 180]]); s.arrow([[942, 330], [1005, 330], [1005, 275], [1038, 275]]);
  s.arrow([[942, 670], [1038, 670]]);
  y = Math.max(y, 780) + 20;
  s.text(40, y, 'CONTRÔLES DU CODE', { size: 15, bold: true, color: C.mut });
  s.table(40, y + 14, [300, 800, 420], [
    ['Contrôle', 'Ce qu\'il vérifie', 'Effet d\'un échec'],
    ['Tests unitaires (377)', 'filtres des données reçues, textes, règles de sauvegarde', 'bloque'],
    ['Tests dans un navigateur (354 + 152)', 'parcours complets en mode démo, hors ligne, mise en page ; aucune vraie donnée', 'bloque'],
    ['Faux Firebase', 'droits de chacun, sauvegarde puis restauration, parcours d\'écran avec les vraies règles', 'bloque'],
    ['ESLint', 'erreurs de code (pas le style) ; seules les nouvelles alertes comptent', 'bloque'],
    ['controles.py', 'secrets, dépendances non autorisées, tests retirés, correctif sans test, contenu écrit dans le code', 'bloque'],
    ['check_docs.py', 'documentation, version et catalogue de tests à jour', 'bloque'],
    ['CodeQL', 'analyse de sécurité de GitHub : recette, demande de fusion et chaque lundi', 'alerte seulement'],
  ]);
  return s;
});

/* ---------------------------------------------------------------- 5. données */
PLANCHES.push(() => {
  const s = new Sheet('5-donnees', 1600, '5. Modèle de données et droits (Firestore)', 'Base de documents. Tout est rangé sous le voyage ; la clé du lien d\'invitation sert de nom au dossier. « Équipage » = qui a cette clé ; porte allumée, inscrit avec Google.');
  s.text(40, 132, 'trips / {clé du voyage}', { size: 21, bold: true, color: C.navy });
  const h = s.table(40, 148, [210, 800, 270, 240], [
    ['Rubrique', 'Champs principaux', 'Lit', 'Écrit'],
    ['crew', 'name, uids (appareils), sk (skipper), badges, at', 'équipage', 'équipage'],
    ['ideas', 't, cat, note, url, img, imgc (crédit), near, la, lo, likes et nons {équipier}, stop et day (escale proposée), prog, del (écartée), by', 'équipage', 'équipage'],
    ['polls', 'q, opts (2 à 8), votes {équipier : choix}, closed, by', 'équipage', 'équipage'],
    ['bring', 't, who, by, at', 'équipage', 'équipage'],
    ['shop, exp', 'anciennes courses et caisse (retirées en 1.24) : conservées, plus lues par l\'appli', 'équipage', 'équipage'],
    ['docs', 'cat, t, when, who, ref, tel, url, note, by', 'équipage', 'équipage'],
    ['conf', 'pub : vk (clé visiteur), off', 'équipage', 'skipper'],
    ['voyage', 'contenu modifiable du voyage : textes, photos, gestes à annuler ; original d\'un voyage converti', 'équipage', 'skipper'],
    ['photos / {empreinte}', 'voyage converti (4.0) : une image par fiche, et sa date', 'équipage', 'skipper'],
    ['notes / {équipier}_{escale}', 's (escale), t (texte), by, at', 'équipage', 'équipage'],
    ['news', 't, by, at', 'équipage', 'skipper'],
    ['prog / {spot}', 'seulement les champs modifiés d\'une fiche : nom, textes, position, type, supprimé, date du changement (maj)', 'équipage', 'skipper'],
    ['days / {journée}', 't (titre), horaires (heure, texte), seq (ordre des étapes), ordre (des idées), maj', 'équipage', 'skipper'],
    ['envies / {équipier}', 's : ce qui tente ; r : ce qui ne tente pas', 'équipage', 'équipage'],
    ['quiz / {équipier}', 'c : premier choix par question ; m : passages finis (erreurs, secondes) ; a : réponses d\'avant la 2.27', 'équipage', 'équipage'],
    ['manoeuvres / {équipier}', 'niveaux de manœuvres réussis : bateau, fautes, temps', 'équipage', 'équipage'],
    ['carnetp', 'propositions pour le carnet : day, text, img, pos (lieu, facultatif), by, at', 'équipage', 'équipage'],
    ['carnet', 'carnet de bord publié : day, text, img, by, at ; pos (lieu) ; météo (« meteo-jour »), lieux « pos-… », livre de bord « bord-jour »', 'équipage', 'skipper'],
    ['boat', 'fiche : nom, indicatif, MMSI, personnes à bord, matériel ; photo-… : photos du bateau remplacées', 'équipage', 'skipper'],
    ['retours', 'remarque ou erreur, version, écran, auteur, journal des 10 dernières minutes (souci, erreur) ; jamais relus par l\'appli', 'personne (robot seul)', 'équipage, ajout seul'],
    ['usage / {lundi}', 'trente-trois totaux de la semaine, sans nom ni téléphone', 'skipper, semaine close', 'équipage : +1 seulement'],
    ['meta / skkey', 'code skipper (ancien mode)', 'personne', 'créé une fois'],
    ['meta / owner', 'uid du compte Google propriétaire', 'équipage', 'créé une fois, compte Google'],
    ['skdev / {appareil}', 'preuve que l\'appareil a donné le code', 'l\'appareil lui-même', 'l\'appareil, avec le bon code'],
  ], { boldFirst: true, center: [2, 3], size: 15 });
  let y = 148 + h + 44;
  const b1 = s.box(40, y, 500, 'pub / {clé visiteur}', ['Vitrine : prog, days, idées sans prénoms (avec le nombre de 👍), date, empreinte de la clé du voyage.', 'Lecture : qui a la clé visiteur, un document à la fois.', 'Écriture : un skipper de ce voyage.'], { h: 190, color: C.idea });
  s.box(580, y, 440, 'skippers / {appareil}', ['Voyage pour lequel cet appareil peut publier une vitrine.', 'Lecture : l\'appareil lui-même.', 'Écriture : lui-même, s\'il est skipper de ce voyage.'], { h: b1 });
  s.box(1060, y, 500, 'Hors de la base', ['Dans le code : programme d\'origine, escales, activités, carte, photos.', 'Sur le téléphone : clé du voyage, prénom, annonces vues, dernières météos, vraie carte téléchargée.', 'L\'appli superpose prog et days au contenu d\'origine.'], { h: b1, color: C.sk });
  y += b1 + 30;
  y += s.para(40, y, 'Entrée avec Google, hors de « trips » : portes / {clé} (état, code du lien, inscrits et retirés, avec leur adresse), comptes / {compte} (ses croisières), createurs / {compte} (droit de créer un voyage) et vues / {voyage} (lien des proches, en lecture seule). Porte allumée : seuls le skipper propriétaire et les inscrits passent. Les listes d\'adresses ne sont pas sauvegardées.', 1520, { size: 16, bold: true, color: C.navy }) + 12;
  s.para(40, y, 'Avant affichage, l\'appli échappe les textes et nettoie le programme, les idées, le carnet, le quiz et la fiche du bateau (types, longueurs, liens https, images). La base n\'accepte d\'écriture que dans les voyages déclarés par le skipper (empreinte de leur clé, inscrite dans les règles ou déclarée en base par le propriétaire) ; la recette suit la même liste. Les voyages passés sont à part (voyages / {voyage}), lus avec un compte Google désigné (statut « équipier » ou « invité ») ; la clé de leur album chiffré n\'est jamais sauvegardée.', 1520, { size: 16, color: C.mut });
  return s;
});

/* ---------------------------------------------------------------- 6. connexion, synchro */
PLANCHES.push(() => {
  const s = new Sheet('6-connexion-synchro', 1600, '6. Connexion, droits, hors ligne et synchronisation', 'Une ouverture, puis une écriture sans réseau. Mise à jour : fichiers changés seuls (v2.6.5), copie remplacée par le seul fichier attendu (v2.9.1).');
  const lanes = [['Utilisateur', 150], ['Appli (page)', 470], ['Stockage du téléphone', 800], ['Firebase Auth', 1130], ['Firestore + règles', 1440]];
  lanes.forEach(([n, x]) => { s.box(x - 130, 116, 260, n, []); s.back.push(`<line x1="${x}" y1="155" x2="${x}" y2="1010" stroke="${C.line}" stroke-width="2" stroke-dasharray="5 6"/>`); });
  const X = i => lanes[i][1];
  const msg = (y, a, b, label, n, o = {}) => { s.arrow([[X(a), y], [X(b) + (b > a ? -4 : 4), y]], o);
    const l = Math.min(X(a), X(b)); s.text(l + 24, y - 12, label, { size: 15, color: o.color || C.ink, halo: true }); s.num(X(a), y, n, o.color); };
  msg(205, 0, 1, 'ouvre le lien', 1);
  msg(255, 1, 2, 'page et photos (copie après 1 s sans réponse, ou si erreur)', 2);
  msg(305, 1, 2, 'clé, prénom, dernier programme confirmé', 3);
  msg(355, 1, 3, 'connexion anonyme (réseau la première fois)', 4);
  msg(405, 3, 1, 'identifiant d\'appareil', 5);
  msg(455, 1, 4, 'écoute les 16 rubriques du voyage', 6);
  msg(505, 4, 2, 'copie locale des données', 7);
  msg(555, 4, 1, 'changements des autres, en direct', 8);
  s.text(40, 615, 'SANS RÉSEAU', { size: 15, bold: true, color: C.rec, halo: true });
  s.back.push(`<line x1="40" y1="590" x2="1560" y2="590" stroke="${C.rec}" stroke-width="2"/>`);
  msg(660, 0, 1, 'ajoute un objet à bord', 9, { color: C.rec });
  msg(710, 1, 2, 'écrit dans la file locale', 10, { color: C.rec });
  msg(760, 2, 0, 'affichée tout de suite, marquée en attente', 11, { color: C.rec, dash: true });
  s.text(40, 820, 'RÉSEAU REVENU', { size: 15, bold: true, color: C.ok, halo: true });
  s.back.push(`<line x1="40" y1="795" x2="1560" y2="795" stroke="${C.ok}" stroke-width="2"/>`);
  msg(865, 2, 4, 'envoi des écritures en attente', 12, { color: C.ok });
  msg(915, 4, 2, 'règles : accepté, ou refusé et annulé', 13, { color: C.ok });
  msg(965, 4, 1, 'les autres téléphones reçoivent', 14, { color: C.ok });
  const y = 1040;
  const h = s.box(40, y, 490, 'Devenir skipper : ancien mode', ['Tant qu\'aucun compte Google n\'est enregistré : un lien avec un code rattache l\'appareil. Les règles comparent le code, que personne ne peut relire.'], { color: C.sk, h: 170 });
  s.box(555, y, 490, 'Devenir skipper : compte Google (en service)', ['Compte Google enregistré une fois comme propriétaire, après confirmation. Lui seul est alors skipper.'], { color: C.sk, h });
  s.box(1070, y, 490, 'Conflits et limites', ['Deux écritures sur la même donnée : la dernière gagne. Le skipper ne modifie qu\'une fois le programme confirmé par le serveur. La recherche de lieux demande du réseau ; la dernière météo reste lisible pour les lieux déjà ouverts.'], { h });
  return s;
});

/* ---------------------------------------------------------------- 7. CI/CD */
PLANCHES.push(() => {
  const s = new Sheet('7-mise-en-ligne', 1600, '7. Chaîne de mise en ligne', 'De la demande à la production. Aucun envoi de code ne publie l\'appli : la production est un geste à part.');
  const W = 344, X = i => 40 + i * (W + 48);
  const row = (y, items) => { const hs = items.map(([t, l, c], i) => s.box(X(i), y, W, t, l, { color: c, h: 190 })); return Math.max(...hs); };
  s.text(40, 132, 'A. ESSAYER (recette)', { size: 19, bold: true, color: C.rec });
  let h = row(148, [['1. Demande', ['Demande dans le chat, un ticket dans un dépôt privé.', 'Plan court écrit avant pour une évolution.'], C.navy],
    ['2. Développement', ['Branche de travail.', 'Tests ajoutés, documentation et version à jour.'], C.navy],
    ['3. Branche « recette »', ['GitHub Actions rejoue les contrôles.', 'Avis de test et de sécurité relevés ; recette.py refuse un échec. Tickets finis pendant un essai : une seule version ensuite.'], C.rec],
    ['4. Appli de recette', ['Construite en mode recette, poussée dans son dépôt public.', 'Essai sur un vrai téléphone.'], C.rec]]);
  [0, 1, 2].forEach(i => s.arrow([[X(i) + W + 3, 240], [X(i + 1) - 3, 240]]));
  let y = 148 + h + 44;
  s.text(40, y, 'B. PUBLIER (production), seulement sur demande du skipper', { size: 19, bold: true, color: C.sk });
  const y2 = y + 58;
  h = row(y2, [['5. Accord', ['Message du skipper qui demande cette version précise.'], C.sk],
    ['6. « Mise en production »', ['Lancé à la main avec le commit exact.', 'Porte : ce commit est passé par la recette.', 'Porte : les fichiers publiés correspondent aux sources.'], C.navy],
    ['7. Portes de test', ['Secrets, dépendances, documentation, ESLint, tests unitaires, faux Firebase, navigateur.', 'Un échec arrête tout.'], C.navy],
    ['8. En ligne et vérifié', ['Publication sur GitHub Pages.', 'Chaque fichier publié est comparé au commit.', 'Étiquette « prod/… » : journal des mises en production.'], C.ok]]);
  s.arrow([[X(3) + W / 2, 148 + h + 4], [X(3) + W / 2, y + 30], [X(0) + W / 2, y + 30], [X(0) + W / 2, y2 - 3]]);
  [0, 1, 2].forEach(i => s.arrow([[X(i) + W + 3, y2 + 92], [X(i + 1) - 3, y2 + 92]]));
  y = y2 + h + 40;
  const h2 = s.box(40, y, 740, 'Retour arrière', ['Relancer « Mise en production » avec le commit d\'une étiquette précédente, sur demande aussi. Les tests déjà passés ne sont pas rejoués.'], { color: C.sk });
  s.box(820, y, 740, 'Code de référence', ['Demande de fusion vers main : contrôles bloquants, puis fusion. Cela ne publie rien.'], { h: h2 });
  y += h2 + 36;
  s.para(40, y, 'État au 02/01/2027 : la version en ligne (v4.4.14) est passée par cette chaîne. Agents, verrous et rôles : voir la documentation de la chaîne agentique.', 1520, { size: 17, bold: true, color: C.ok });
  return s;
});

/* ---------------------------------------------------------------- 8. évolutions */
PLANCHES.push(() => {
  const s = new Sheet('8-evolutions', 1600, '8. Évolutions : en service et envisageables', 'État au 02/01/2027, version v4.4.14. Aucun sujet « envisageable » n\'est décidé.');
  const cols = [['En service : bases', 'versions 1.20 à 2.1', C.ok], ['En service : à bord', 'versions 2.1.1 à 2.2.2', C.ok], ['En service : usage', 'versions 2.3.0 à 2.7.0', C.ok], ['En service : depuis', 'versions 2.8.0 à 2.17.1', C.ok]];
  const items = [
    [['Escales proposées et votes', 'v1.20. Propositions et votes sur la carte.'], ['Sécurité à bord et VHF', 'v1.22. Fiches réflexes, exemples radio, fiche du bateau.'], ['Grand quiz', 'v1.28 et v1.29. Séries, podium, badges.'], ['Contenu séparé du code', 'v2.0. Un fichier par sujet, usage inchangé.'], ['Remarques sur l\'appli', 'v2.1. Messages et erreurs transmis au suivi.']],
    [['Mise à jour sans mélange', 'v2.1.1. Page et connexion de la même version.'], ['Réseau faible', 'v2.2.0. Le dernier programme confirmé tout de suite.'], ['Météo datée', 'v2.2.0. Heure de réception, prévision périmée signalée.'], ['Position pour la radio', 'v2.2.0. Degrés et minutes dans Urgences.'], ['Saisie gardée', 'v2.2.1. Un ajout d\'un autre n\'efface plus ce qu\'on écrit.'], ['Accueil et vieux téléphones', 'v2.6.3. Lien à coller, lisible en clair, copie si panne.']],
    [['Liste, accueil, notes', 'v2.3.0. Programme en liste, ce qu\'il reste à faire, notes.'], ['Lisible au soleil', 'v2.3.0. Contrastes et boutons plus grands.'], ['Photos et feuille de route', 'v2.4.0. Photos en grand, feuille à imprimer.'], ['Mesure d\'usage', 'v2.5.0. Totaux de la semaine, sans nom.'], ['Clair ou sombre', 'v2.6.0. Choix gardé sur le téléphone.'], ['Quiz et remarques', 'v2.6.1 : ta place. v2.6.2 : bouton de remarque. v2.6.4 : badges.'], ['Mise à jour plus légère', 'v2.6.5. Seuls les fichiers changés sont retéléchargés.'], ['Voir comme mes proches', 'v2.7.0. La vue des proches, pour le skipper.']],
    [['Météo dans le carnet', 'v2.8.0 à 2.9.4. Par journée, préremplie, corrigeable.'], ['Accueil réorganisé', 'v2.8.1 à 2.9.3. Titre en haut, boutons en bas, et couché.'], ['Le bateau', 'v2.8.4. Plan entier, photos de l\'annonce.'], ['Carte sur petit écran', 'v2.8.5 et 2.9.6. Mieux rangée.'], ['Ajouter depuis la journée', 'v2.10.0. En liste, au bas du jour.'], ['Carnet raconté', 'v2.11.0 et 2.12.0. Notre semaine.'], ['Mesure d\'usage', 'v2.9.0. Treize totaux de plus, sans nom.'], ['Copies protégées', 'v2.9.1. Hors ligne et restauration.'], ['Super badges, météo', 'v2.13.0 et 2.14.0. Aussi : fiche Google Maps de dix lieux.'], ['Épingle et skippers', 'v2.15. Point à glisser, avertissement avant d\'écraser.'], ['Repères et équipier', 'v2.16 et 2.17. Aujourd\'hui, programme modifié, passer en équipier.']],
  ];
  let bottom = 0;
  cols.forEach(([t, d, c], i) => { const x = 40 + i * 386; s.text(x, 134, t, { size: 22, bold: true, color: c }); s.text(x, 158, d, { size: 15, color: C.mut });
    let y = 174; for (const [a, b] of items[i]) { y += s.box(x, y, 362, a, [b], { color: c, h: 104 }) + 16; } bottom = Math.max(bottom, y); });
  s.text(40, bottom + 20, 'En service : depuis la 2.18', { size: 22, bold: true, color: C.ok });
  const neuf = [['Vraie carte', 'v2.18 et 2.24. Zone à télécharger ; routes qui contournent la terre.'], ['Bateau et carnet', 'v2.19 et 2.20. Photos remplaçables, lieux notés, livre de bord.'], ['Arriver et piloter', 'v2.21 à 2.23. Première ouverture, « Ce qui sert », menu Skipper.'], ['Démo à partager', 'v2.24. Deux voyages inventés, à son adresse.']];
  let hn = 0; neuf.forEach(([a, b], i) => { hn = Math.max(hn, s.box(40 + i * 386, bottom + 36, 362, a, [b], { color: C.ok, h: 104 })); });
  bottom += 36 + hn + 16;
  const suite = [['Nouveautés lisibles', 'v2.25. Journal en groupes, fenêtre « Nouveau dans l\'appli ».'], ['Sauvegarde', 'v2.26. Prête pour les futurs voyages.'], ['Quiz et équipage', 'v2.27. Réessai au quiz ; un retiré ne compte plus aux votes.'], ['Voyages et accueil', 'v3.0 à 3.3. Voyages passés et statuts, album, barre partout.']];
  let hs2 = 0; suite.forEach(([a, b], i) => { hs2 = Math.max(hs2, s.box(40 + i * 386, bottom, 362, a, [b], { color: C.ok, h: 104 })); });
  bottom += hs2 + 16;
  const kairos = [['Kairos', 'v3.4. Nouveau nom, entrée avec Google, « Qui a accès ».'], ['Ouverture et accueil', 'v3.5. Page d\'ouverture, accueil en sommaire.'], ['Navigation', 'v3.5.5. Plus d\'onglets ; menu à gauche sur grand écran.'], ['Anciens équipiers', 'v3.5.2. Partage en cochant des personnes déjà venues.']];
  let hs3 = 0; kairos.forEach(([a, b], i) => { hs3 = Math.max(hs3, s.box(40 + i * 386, bottom, 362, a, [b], { color: C.ok, h: 104 })); });
  bottom += hs3 + 16;
  const apres = [['Proches et météo', 'v3.6 et 3.7. Lecture seule avec Google, météo à emporter.'], ['Jeux', 'v3.9 à 3.11. « Me préparer », manœuvres de port, nœuds.'], ['Autres voyages', 'v3.12 à 4.3. Import, conversion, «\u00a0Bilan\u00a0», vraie carte ailleurs.'], ['Proposer et badges', 'v4.4. Un seul écran « Proposer un lieu », 13 badges.']];
  let hs4 = 0; apres.forEach(([a, b], i) => { hs4 = Math.max(hs4, s.box(40 + i * 386, bottom, 362, a, [b], { color: C.ok, h: 104 })); });
  bottom += hs4 + 16;
  s.text(40, bottom + 16, 'Rangé dans « À faire » : mise à jour des outils au printemps (#152). La liste à jour des demandes est sur le kanban.', { size: 17, color: C.wip, bold: true });
  bottom += 40;
  let y = bottom + 30;
  s.text(40, y, 'ENVISAGEABLE, NON DÉCIDÉ (effort : S = petit, M = moyen, L = gros ; estimations)', { size: 17, bold: true, color: C.idea });
  s.table(40, y + 16, [260, 330, 390, 430, 110], [
    ['Idée', 'Quand ça vaudrait le coup', 'Intérêt', 'Coût et contraintes', 'Effort'],
    ['Notifications sur le téléphone', 'annonces importantes manquées', 'prévenir sans ouvrir l\'appli', 'envoi côté serveur : formule Firebase payante à l\'usage (Blaze) ; sur iPhone, appli installée obligatoire', 'M'],
    ['Second voyage complet', 'un second voyage se précise', 'changer ses dates, le supprimer, sa carte hors ligne', 'le second voyage existe depuis la 3.0 ; ces trois points manquent', 'à estimer'],
    ['Vérification de l\'appli (App Check)', 'avant de diffuser plus largement', 'Firebase n\'accepte que les requêtes venant de l\'appli', 'gratuit attendu à cette taille (à confirmer) ; à tester hors ligne', 'S à M'],
    ['Album photo de la croisière', 'avant le départ, pour la semaine à bord', 'souvenirs partagés', 'stockage de fichiers Firebase : formule Blaze', 'M'],
  ], { color: C.idea, boldFirst: true, center: [4], size: 15 });
  return s;
});
