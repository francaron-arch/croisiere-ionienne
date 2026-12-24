/* Contenu des planches d'architecture. Une fonction par planche. Tout ce qui est affiché doit être
   vérifié dans le code et les règles. Dépôt public : ni clé, ni prénom, ni détail exploitable. */
const PLANCHES = [];

/* ---------------------------------------------------------------- 1. fonctionnel */
PLANCHES.push(() => {
  const s = new Sheet('1-fonctionnel', 1600, '1. Architecture fonctionnelle', 'Acteurs, domaines, fonctions et droits. Version en production : v1.14 ; en orange, ce qui n\'est qu\'en recette.');
  const actors = [['Équipier', 'lien d\'invitation, sans compte', C.navy], ['Skipper', 'équipier avec droits en plus', C.sk], ['Visiteur', 'lien visiteur, lecture seule', C.idea]];
  actors.forEach(([n, d, c], i) => s.box(160 + i * 480, 120, 320, n, [d], { color: c }));
  s.text(40, 256, 'DOMAINES ET FONCTIONS', { size: 15, bold: true, color: C.mut });
  const D = [
    ['Découvrir', ['• accueil en photos', '• carte dessinée par l\'appli', '• programme jour par jour, options longues', '• fiches escales et activités', '• mouillages et ports distingués', '• voyage, bateau, budget']],
    ['Préparer', ['• idées de spots, avec lieu et photo', '• soutiens 👍', '• votes', '• qui apporte quoi', '• avitaillement par escale', '• résas et infos']],
    ['Vivre à bord', ['• programme et listes hors ligne', '• météo vent et mer (7 jours)', '• liens Navily et météo marine', '• caisse de bord et virements', '• annonces «\u00a0OK,\u00a0vu\u00a0»']],
    ['Piloter', ['• modifier fiches et journées', '• ajouter, déplacer, retirer un spot', '• passer une idée au programme', '• publier et retirer une annonce', '• créer et couper le lien visiteur', '• retirer un équipier']],
    ['Exploiter', ['• recette séparée', '• sauvegarde chaque lundi', '• restauration à la demande', '• journal technique', '• forcer la mise à jour']],
  ];
  const hs = D.map(([t, l], i) => s.box(40 + i * 308, 272, 288, t, l, { h: 250, color: t === 'Piloter' ? C.sk : C.navy }));
  let y = 272 + Math.max(...hs) + 26;
  s.text(40, y + 14, 'En recette seulement : connexion Google du skipper (v1.15), journal des versions (v1.16), idées de l\'audit (v1.18), escales proposées et votées (v1.20).', { size: 16, color: C.rec, bold: true });
  y += 44;
  s.text(40, y + 6, 'MATRICE DES DROITS', { size: 15, bold: true, color: C.mut });
  s.table(40, y + 20, [620, 200, 200, 200, 300], [
    ['Action', 'Équipier', 'Skipper', 'Visiteur', 'Qui fait respecter'],
    ['Voir programme, carte, fiches, météo', 'oui', 'oui', 'oui', 'public'],
    ['Voir les idées', 'oui', 'oui', 'sans les prénoms', 'règles + vitrine'],
    ['Écrire idées, votes, listes, caisse, résas', 'oui', 'oui', 'non', 'règles Firebase'],
    ['Modifier le programme, publier une annonce', 'non', 'oui', 'non', 'règles Firebase'],
    ['Publier ou couper la vitrine visiteur', 'non', 'oui', 'non', 'règles Firebase'],
    ['Supprimer l\'idée ou la résa d\'un autre', 'non', 'oui', 'non', 'écran de l\'appli seul'],
    ['Retirer un équipier de la liste', 'non', 'oui', 'non', 'écran de l\'appli seul'],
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
    ['Équipier', 'Ouvre le lien. Le téléphone retient la clé du voyage.', 'Mémoire du téléphone'],
    ['Appli', 'Se connecte en anonyme et écoute les rubriques.', 'Identifiant d\'appareil'],
    ['Équipier', 'Choisit ou écrit son prénom.', 'Écrit : crew'],
    ['Équipier', 'Installe l\'appli sur l\'écran d\'accueil.', 'Copie hors ligne'],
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
    ['Appli', 'L\'annonce quitte l\'accueil (ou après 30 jours).', 'Reste dans Équipage'],
  ]);
  return s;
});

/* ---------------------------------------------------------------- 3. solution */
PLANCHES.push(() => {
  const s = new Sheet('3-solution', 1600, '3. Architecture solution', 'Composants, flux numérotés (détail dans le tableau) et limites de confiance. Pas de serveur d\'application à nous.');
  s.zone(40, 112, 380, 640, 'GITHUB', C.navy);
  s.zone(500, 112, 520, 640, 'TÉLÉPHONES ET ORDINATEURS', C.ok);
  s.zone(1100, 112, 460, 400, 'GOOGLE FIREBASE (accès filtré par règles)', C.rec);
  s.zone(1100, 532, 460, 220, 'SERVICES WEB PUBLICS', C.idea);
  s.box(70, 160, 320, 'Dépôt de l\'appli (public)', ['Code source, tests, documentation.', 'GitHub Actions : contrôles, puis mise en production à la demande.'], { h: 140 });
  s.box(70, 372, 320, 'GitHub Pages', ['Production : fichiers statiques.', 'Recette : second dépôt public, adresse à part.'], { h: 130 });
  s.box(70, 560, 320, 'Dépôt privé de sauvegarde', ['Tâche du lundi.', 'Copies en « releases » privées, purge après un mois (4 gardées au moins).'], { h: 160 });
  s.box(540, 160, 440, 'Appli de l\'équipage et du skipper (PWA)', ['• écrans, carte, calculs (JavaScript)', '• service worker : appli et photos hors ligne', '• cache local Firestore : données hors ligne', '• mémoire locale : clé du voyage, prénom, vus'], { h: 200 });
  s.box(540, 420, 440, 'Appli de recette', ['Même code, autre adresse, bandeau orange, données d\'essai séparées.'], { color: C.rec, h: 100 });
  s.box(540, 600, 440, 'Navigateur d\'un visiteur', ['Lecture de la vitrine seulement. Ne rejoint pas l\'équipage.'], { color: C.idea, h: 100 });
  s.box(1140, 156, 380, 'Authentication', ['Connexion anonyme de chaque appareil.', 'Google pour le skipper (recette).'], { h: 110 });
  s.box(1140, 296, 380, 'Firestore (base de documents)', ['• voyages : données de l\'équipage', '• vitrines visiteur', '• règles de sécurité appliquées à chaque lecture et écriture'], { h: 180 });
  s.box(1140, 576, 380, 'Météo, lieux, photos, polices', ['Open-Meteo, OpenStreetMap (Photon, Nominatim), Wikipédia et Commons, Google Fonts.'], { h: 140 });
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
    ['1', 'Publication des fichiers de l\'appli', 'GitHub Actions', 'sur demande du skipper uniquement', 'tests rejoués avant publication'],
    ['2', 'Appli et mises à jour vers le téléphone', 'HTTPS', 'à l\'ouverture, puis toutes les 30 min', 'page : réseau d\'abord (4 s), sinon copie locale'],
    ['3', 'Identification de l\'appareil', 'Firebase Auth, HTTPS', 'à la première ouverture', 'aucun compte à créer pour l\'équipage'],
    ['4', 'Données de l\'équipage, dans les deux sens', 'SDK Firestore, HTTPS', 'en direct tant que l\'appli est ouverte', '11 rubriques écoutées ; écritures mises en file hors ligne'],
    ['5', 'Météo, recherche de lieux, photos, polices', 'HTTPS (API publiques)', 'quand on en a besoin', 'météo gardée 30 min ; aucune donnée d\'équipage envoyée'],
    ['6', 'Données de la recette', 'SDK Firestore', 'pendant les essais', 'même projet Firebase, dossier séparé'],
    ['7', 'Vitrine visiteur (lecture)', 'SDK Firestore', 'à chaque ouverture du lien', 'publiée par l\'appareil du skipper, 5 s après une modification'],
    ['8', 'Sauvegarde de tous les voyages (hors recette)', 'API d\'administration', 'lundi 3 h UTC', 'compte technique en lecture seule ; journal avec des nombres seulement'],
  ], { size: 15, center: [0] });
  return s;
});

/* ---------------------------------------------------------------- 4. code */
PLANCHES.push(() => {
  const s = new Sheet('4-code', 1600, '4. Architecture technique : le code et sa fabrication', 'JavaScript sans framework. Un script assemble les sources en une page ; les fichiers publiés ne se modifient pas à la main.');
  s.text(40, 130, 'SOURCES (_source/)', { size: 15, bold: true, color: C.mut });
  const src = [
    ['app.html', 'Page, styles, carte SVG, programme, fiches, infos, accueil, journal technique. Contient le contenu d\'origine : 8 journées, 19 escales, 14 activités.'],
    ['core.js', 'Fonctions pures : nettoyage des données reçues, caisse, annonces, textes. Testées seules.'],
    ['ext.js + ext.css', 'Espace équipage, mode skipper, idées, météo, visiteur, annonces, résas, synchro.'],
    ['geo/*.json', 'Côtes et routes : la carte marche sans réseau.'],
    ['fb-entry.js', 'Accès à Firebase derrière une petite interface (lire, écrire, se connecter).'],
    ['sw.js (modèle)', 'Service worker : copie hors ligne et mises à jour.'],
  ];
  let y = 144; const ys = [];
  for (const [t, d] of src) { const h = s.box(40, y, 500, t, [d]); ys.push([y, h]); y += h + 16; }
  s.box(640, 260, 300, 'build_repo.py', ['Injecte données, géographie, core.js, ext.js et la version.', 'Calcule l\'empreinte du cache hors ligne.', 'Option recette : bandeau, stockage et icône à part.'], { h: 250, color: C.sk });
  s.box(640, 620, 300, 'esbuild', ['Regroupe le SDK Firebase 11.10 et fb-entry.js (seulement sur demande).'], { color: C.sk, h: 130 });
  s.text(1040, 130, 'FICHIERS PUBLIÉS', { size: 15, bold: true, color: C.mut });
  s.box(1040, 144, 520, 'index.html (environ 400 Ko)', ['Toute l\'appli et son contenu, en une page.']);
  s.box(1040, 240, 520, 'sw.js', ['Liste des fichiers gardés hors ligne et numéro de cache.']);
  s.box(1040, 336, 520, 'photos/ et icons/ (34 photos, 2,7 Mo)', ['Photos réelles créditées.']);
  s.box(1040, 432, 520, 'config.js, manifest.webmanifest', ['Identifiants publics du projet Firebase ; installation sur le téléphone.']);
  s.box(1040, 620, 520, 'fb.js (environ 480 Ko) et vendor/ (1,5 Mo)', ['SDK Firebase, chargé quand on rejoint un voyage ; décodeur de photos HEIF (libheif), chargé seulement au besoin.']);
  [590, 575, 596, 616].forEach((x, i) => { const [yy, h] = ys[i]; s.arrow([[542, yy + h / 2], [x, yy + h / 2], [x, 300 + i * 40], [638, 300 + i * 40]]); });
  { const [yy, h] = ys[5]; s.arrow([[542, yy + h / 2], [630, yy + h / 2], [630, 470], [638, 470]]); }
  { const [yy, h] = ys[4]; s.arrow([[542, yy + h / 2], [565, yy + h / 2], [565, 670], [638, 670]]); }
  s.arrow([[942, 290], [990, 290], [990, 180], [1038, 180]]); s.arrow([[942, 330], [1005, 330], [1005, 275], [1038, 275]]);
  s.arrow([[942, 670], [1038, 670]]);
  y = Math.max(y, 780) + 20;
  s.text(40, y, 'CONTRÔLES DU CODE', { size: 15, bold: true, color: C.mut });
  s.table(40, y + 14, [300, 800, 420], [
    ['Contrôle', 'Ce qu\'il vérifie', 'Effet d\'un échec'],
    ['Tests unitaires (22)', 'calculs de caisse, filtres des données reçues, textes, règles de sauvegarde', 'bloque'],
    ['Tests dans un navigateur (31)', 'parcours complets en mode démo, hors ligne, mise en page ; aucune vraie donnée', 'bloque'],
    ['Faux Firebase', 'sauvegarde puis restauration avec les vraies règles', 'bloque'],
    ['ESLint', 'erreurs de code (pas le style) ; seules les nouvelles alertes comptent', 'bloque'],
    ['check_docs.py', 'documentation, version et catalogue de tests à jour', 'bloque'],
    ['CodeQL', 'analyse de sécurité de GitHub, à chaque envoi et chaque lundi', 'alerte seulement'],
  ]);
  return s;
});

/* ---------------------------------------------------------------- 5. données */
PLANCHES.push(() => {
  const s = new Sheet('5-donnees', 1600, '5. Modèle de données et droits (Firestore)', 'Base de documents. Tout est rangé sous le voyage ; la clé du lien d\'invitation sert de nom au dossier. « Équipage » = toute personne connectée qui a cette clé.');
  s.text(40, 132, 'trips / {clé du voyage}', { size: 21, bold: true, color: C.navy });
  const h = s.table(40, 148, [210, 800, 270, 240], [
    ['Rubrique', 'Champs principaux', 'Lit', 'Écrit'],
    ['crew', 'name, uids (appareils), sk (skipper), at', 'équipage', 'équipage'],
    ['ideas', 't, cat, note, url, img, imgc (crédit), near, la, lo, likes {équipier}, prog, by', 'équipage', 'équipage'],
    ['polls', 'q, opts (2 à 8), votes {équipier : choix}, closed, by', 'équipage', 'équipage'],
    ['bring', 't, who, by, at', 'équipage', 'équipage'],
    ['shop', 't, g (jour et escale), done, doneBy, by, at', 'équipage', 'équipage'],
    ['exp', 'l (libellé), amt (centimes), payer, for (vide = tous), by, at', 'équipage', 'équipage'],
    ['docs', 'cat, t, when, who, ref, tel, url, note, by', 'équipage', 'équipage'],
    ['conf', 'pub : vk (clé visiteur), off', 'équipage', 'équipage'],
    ['news', 't, by, at', 'équipage', 'skipper'],
    ['prog / {spot}', 'seulement les champs modifiés d\'une fiche : nom, textes, position, type, supprimé', 'équipage', 'skipper'],
    ['days / {journée}', 't (titre), tl (horaires), seq (ordre des étapes)', 'équipage', 'skipper'],
    ['envies / {équipier}', 's : ce qui tente ; r : ce qui ne tente pas (recette, v1.18 et v1.20)', 'équipage', 'équipage'],
    ['carnetp', 'propositions pour le carnet : day, text, img, by, at (recette, v1.18)', 'équipage', 'équipage'],
    ['carnet', 'carnet de bord publié : day, text, img, by, at (recette, v1.18)', 'équipage', 'skipper'],
    ['meta / skkey', 'code skipper (ancien mode)', 'personne', 'créé une fois'],
    ['meta / owner', 'uid du compte Google propriétaire', 'équipage', 'créé une fois, compte Google'],
    ['skdev / {appareil}', 'preuve que l\'appareil a donné le code', 'l\'appareil lui-même', 'l\'appareil, avec le bon code'],
  ], { boldFirst: true, center: [2, 3], size: 15 });
  let y = 148 + h + 44;
  const b1 = s.box(40, y, 500, 'pub / {clé visiteur}', ['Vitrine : prog, days, idées sans prénoms (avec le nombre de 👍), date, empreinte de la clé du voyage.', 'Lecture : qui a la clé visiteur, un document à la fois.', 'Écriture : un skipper de ce voyage.'], { h: 190, color: C.idea });
  s.box(580, y, 440, 'skippers / {appareil}', ['Voyage pour lequel cet appareil peut publier une vitrine.', 'Lecture : l\'appareil lui-même.', 'Écriture : lui-même, s\'il est skipper de ce voyage.'], { h: b1 });
  s.box(1060, y, 500, 'Hors de la base', ['Dans le code : programme d\'origine, escales, activités, carte, photos.', 'Sur le téléphone : clé du voyage, prénom, annonces vues, dernières météos.', 'L\'appli superpose prog et days au contenu d\'origine.'], { h: b1, color: C.sk });
  y += b1 + 30;
  s.para(40, y, 'Avant affichage, l\'appli nettoie les données reçues (types, longueurs, liens https, images) et échappe les textes. La base n\'accepte d\'écriture que dans les voyages déclarés par le skipper (empreinte de leur clé, inscrite dans les règles) ; la recette suit la même liste.', 1520, { size: 16, color: C.mut });
  return s;
});

/* ---------------------------------------------------------------- 6. connexion, synchro */
PLANCHES.push(() => {
  const s = new Sheet('6-connexion-synchro', 1600, '6. Connexion, droits, hors ligne et synchronisation', 'Séquence d\'une ouverture de l\'appli, puis d\'une écriture faite sans réseau.');
  const lanes = [['Utilisateur', 150], ['Appli (page)', 470], ['Stockage du téléphone', 800], ['Firebase Auth', 1130], ['Firestore + règles', 1440]];
  lanes.forEach(([n, x]) => { s.box(x - 130, 116, 260, n, []); s.back.push(`<line x1="${x}" y1="155" x2="${x}" y2="1010" stroke="${C.line}" stroke-width="2" stroke-dasharray="5 6"/>`); });
  const X = i => lanes[i][1];
  const msg = (y, a, b, label, n, o = {}) => { s.arrow([[X(a), y], [X(b) + (b > a ? -4 : 4), y]], o);
    const l = Math.min(X(a), X(b)); s.text(l + 24, y - 12, label, { size: 15, color: o.color || C.ink, halo: true }); s.num(X(a), y, n, o.color); };
  msg(205, 0, 1, 'ouvre le lien', 1);
  msg(255, 1, 2, 'page et photos (service worker)', 2);
  msg(305, 1, 2, 'clé du voyage, prénom', 3);
  msg(355, 1, 3, 'connexion anonyme (réseau la première fois)', 4);
  msg(405, 3, 1, 'identifiant d\'appareil', 5);
  msg(455, 1, 4, 'écoute les 11 rubriques du voyage', 6);
  msg(505, 4, 2, 'copie locale des données', 7);
  msg(555, 4, 1, 'changements des autres, en direct', 8);
  s.text(40, 615, 'SANS RÉSEAU', { size: 15, bold: true, color: C.rec, halo: true });
  s.back.push(`<line x1="40" y1="590" x2="1560" y2="590" stroke="${C.rec}" stroke-width="2"/>`);
  msg(660, 0, 1, 'ajoute une dépense', 9, { color: C.rec });
  msg(710, 1, 2, 'écrit dans la file locale', 10, { color: C.rec });
  msg(760, 2, 0, 'affichée tout de suite, marquée en attente', 11, { color: C.rec, dash: true });
  s.text(40, 820, 'RÉSEAU REVENU', { size: 15, bold: true, color: C.ok, halo: true });
  s.back.push(`<line x1="40" y1="795" x2="1560" y2="795" stroke="${C.ok}" stroke-width="2"/>`);
  msg(865, 2, 4, 'envoi des écritures en attente', 12, { color: C.ok });
  msg(915, 4, 2, 'règles : accepté, ou refusé et annulé', 13, { color: C.ok });
  msg(965, 4, 1, 'les autres téléphones reçoivent', 14, { color: C.ok });
  const y = 1040;
  const h = s.box(40, y, 490, 'Devenir skipper : production', ['Un lien avec un code rattache l\'appareil. Les règles comparent le code, que personne ne peut relire.'], { color: C.sk, h: 150 });
  s.box(555, y, 490, 'Devenir skipper : recette (v1.15)', ['Compte Google enregistré une fois comme propriétaire, après confirmation. Lui seul est alors skipper.'], { color: C.rec, h });
  s.box(1070, y, 490, 'Conflits et limites', ['Deux écritures sur la même donnée : la dernière gagne. Météo et recherche de lieux demandent du réseau.'], { h });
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
    ['3. Branche « recette »', ['GitHub Actions rejoue les contrôles, pour information (non bloquant).'], C.rec],
    ['4. Appli de recette', ['Construite en mode recette, poussée dans son dépôt public.', 'Essai sur un vrai téléphone.'], C.rec]]);
  [0, 1, 2].forEach(i => s.arrow([[X(i) + W + 3, 240], [X(i + 1) - 3, 240]]));
  let y = 148 + h + 44;
  s.text(40, y, 'B. PUBLIER (production), seulement sur demande du skipper', { size: 19, bold: true, color: C.sk });
  const y2 = y + 58;
  h = row(y2, [['5. Accord', ['Message du skipper qui demande cette version précise.'], C.sk],
    ['6. « Mise en production »', ['Lancé à la main avec le commit exact.', 'Porte : ce commit est passé par la recette.', 'Porte : les fichiers publiés correspondent aux sources.'], C.navy],
    ['7. Portes de test', ['Documentation, ESLint, tests unitaires, faux Firebase, navigateur.', 'Un échec arrête tout.'], C.navy],
    ['8. En ligne et vérifié', ['Publication sur GitHub Pages.', 'Le site est comparé au commit.', 'Étiquette « prod/… » : journal des mises en production.'], C.ok]]);
  s.arrow([[X(3) + W / 2, 148 + h + 4], [X(3) + W / 2, y + 30], [X(0) + W / 2, y + 30], [X(0) + W / 2, y2 - 3]]);
  [0, 1, 2].forEach(i => s.arrow([[X(i) + W + 3, y2 + 92], [X(i + 1) - 3, y2 + 92]]));
  y = y2 + h + 40;
  const h2 = s.box(40, y, 740, 'Retour arrière', ['Relancer « Mise en production » avec le commit d\'une étiquette précédente, sur demande aussi. Les tests déjà passés ne sont pas rejoués.'], { color: C.sk });
  s.box(820, y, 740, 'Code de référence', ['Branche « livraison » : contrôles bloquants, puis fusion dans main. Cela ne publie rien.'], { h: h2 });
  y += h2 + 36;
  s.para(40, y, 'État au 23/12 : la chaîne « Mise en production » n\'a tourné qu\'à blanc ; aucune publication n\'est encore passée par elle. La version en ligne date de l\'ancienne méthode.', 1520, { size: 17, bold: true, color: C.sk });
  return s;
});

/* ---------------------------------------------------------------- 8. évolutions */
PLANCHES.push(() => {
  const s = new Sheet('8-evolutions', 1600, '8. Évolutions : en route et envisageables', 'Rien de ce qui suit n\'est chez l\'équipage. Les couleurs disent où en est chaque sujet. Aucune idée « envisageable » n\'est décidée.');
  const cols = [['En recette', 'essayable, attend un accord', C.rec, false], ['En cours', 'en développement, pas encore en recette', C.wip, false], ['À décider', 'plan présenté, attend une réponse', C.sk, true]];
  const items = [
    [['Proposer et voter les escales', 'v1.20. Propositions et votes sur la carte.'], ['Connexion Google du skipper', 'v1.15. Remplace le lien à code.'], ['Journal des versions', 'v1.16. Visible en touchant le numéro de version.'], ['Corrections (v1.17)', 'Carte sur petit écran, textes, forcer la mise à jour, enregistrement d\'une journée.'], ['Idées de l\'audit (v1.18)', 'Position GPS, urgences, mon sac, 👍 sur le programme, abri selon le vent, carnet de bord.']],
    [],
    [['Sécurité à bord et VHF', 'Fiches «\u00a0que\u00a0faire\u00a0», bases VHF, petit jeu, fiche du bateau.'], ['Contenu séparé du code', 'Fichiers de données ou base : choix non tranché.']],
  ];
  let bottom = 0;
  cols.forEach(([t, d, c, dash], i) => { const x = 40 + i * 516; s.text(x, 134, t, { size: 22, bold: true, color: c }); s.text(x, 158, d, { size: 15, color: C.mut });
    let y = 174; for (const [a, b] of items[i]) { y += s.box(x, y, 488, a, [b], { color: c, dash, h: 130 }) + 16; } bottom = Math.max(bottom, y); });
  let y = bottom + 30;
  s.text(40, y, 'ENVISAGEABLE, NON DÉCIDÉ (effort : S = petit, M = moyen, L = gros ; estimations)', { size: 17, bold: true, color: C.idea });
  s.table(40, y + 16, [260, 330, 390, 430, 110], [
    ['Idée', 'Quand ça vaudrait le coup', 'Intérêt', 'Coût et contraintes', 'Effort'],
    ['Notifications sur le téléphone', 'annonces importantes manquées', 'prévenir sans ouvrir l\'appli', 'envoi côté serveur : formule Firebase payante à l\'usage (Blaze) ; sur iPhone, appli installée obligatoire', 'M'],
    ['Plusieurs voyages', 'une deuxième croisière se prépare', 'réutiliser l\'appli, garder les souvenirs', 'suppose d\'abord le contenu séparé du code', 'L'],
    ['Retirer l\'accès à une personne', 'lien d\'invitation trop diffusé', 'aujourd\'hui le lien vaut clé pour tous', 'changer de clé et déplacer les données, ou comptes nominatifs', 'M à L'],
    ['Vérification de l\'appli (App Check)', 'avant de diffuser plus largement', 'Firebase n\'accepte que les requêtes venant de l\'appli', 'gratuit attendu à cette taille (à confirmer) ; à tester hors ligne', 'S à M'],
    ['Album photo de la croisière', 'avant le départ, pour la semaine à bord', 'souvenirs partagés', 'stockage de fichiers Firebase : formule Blaze', 'M'],
  ], { color: C.idea, boldFirst: true, center: [4], size: 15 });
  return s;
});
