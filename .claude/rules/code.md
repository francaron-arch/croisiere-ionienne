---
paths:
  - "_source/*.js"
  - "_source/*.css"
  - "_source/*.html"
  - "_source/app/**"
  - "_source/ext/**"
  - "_source/donnees/**"
---
# Code de l'appli : fichiers et fonctions

## Structure

- `ARCHITECTURE.md` : architecture fonctionnelle, solution et technique (huit planches), pour un lecteur non développeur (dépôt public : ni clé, ni code, ni prénom, ni e-mail).
- `SPECS.md` : comment marche chaque fonction (droits, règles, prod ou recette), pour un lecteur non développeur. Mêmes précautions qu'`ARCHITECTURE.md` (dépôt public).
- **Fichiers recollés** : une ligne `/*@inclure chemin*/` est remplacée par le fichier, tel quel (`lire` dans `build_repo.py`). La page reste une seule page, une seule portée : pas de modules. Les lignes `//~` en tête d'un fichier en donnent le sommaire et ne sont pas publiées.
- `_source/app.html` : gabarit de l'appli (HTML, écrans). Ses styles sont dans `_source/app.css`, son script dans `_source/app/` (`base`, `carte`, `programme`, `fiche`, `infos`).
- `_source/donnees/` : **le contenu du voyage** (journées, escales, photos et crédits, vérifications, liens, urgences, sac, abris). Données seules.
- `_source/core.js` : fonctions pures (filtrage de sécurité des données reçues, annonces non lues, bonjour, grec → latin), sans DOM ni Firebase, testées par `_source/tests/unit.js`. Injecté en premier, puis `securite.js`, `brevet.js` et `ext.js`.
- `_source/securite.js` : contenu de l'onglet Sécurité (données seules, sans code), injecté entre `core.js` et `ext.js`.
- `_source/brevet.js` : contenu des rubriques du Brevet du mousse et des séries « mouillage » et « gestes du bord » du grand quiz, et leur rangement par familles (données seules ; comment corriger une question : en tête de `QUIZ_MOUILLAGE`), injecté après `securite.js`.
- `_source/ext.js` (sommaire et ordre de recollage) et `_source/ext/` : espace équipage, mode skipper, idées, météo, lien visiteur, résas, annonces, quiz, carnet. Avec `_source/ext.css`, injecté dans `app.html` à la place de `/*EXTJS*/` et `/*EXTCSS*/`, à l'intérieur de la même fonction.
- Preuve d'un rangement : `python3 _source/scripts/preuve.py <commit avant>` (page identique à l'octet près).
- `_source/fb-entry.js` : point d'entrée Firebase, compilé en `fb.js`.
- `_source/geo/` : géographie (terres, routes, Europe). `photos/` : photos des escales.
- `vendor/` : décodeur libheif (LGPL, copié tel quel de `libheif-js@1.19.8`, `libheif-wasm/libheif-bundle.js`) pour les photos HEIF ; publié avec le site.
- Fichiers à la racine (`index.html`, `fb.js`, `sw.js`) : **générés**, ne pas les modifier à la main.
- `package.json` : raccourcis (`npm run build`, `npm test`) et dépendances de fabrication et de test, pas de code de l'appli.

## Fonctions (v2.15)

- **Bas de journée en liste** (v2.10, `ext/journee.js`) : blocs `.jour`, jamais des `.card` ; `poseBlocs()` après chaque dessin des cartes, `blocsRefresh()` quand les idées ou l'équipage changent (garde la place de lecture). Ordre des jours par `planJours`, propositions par `ideesDuJour` (core.js). Pas d'attribut `data-day` sur leurs boutons (il change de jour). Jour d'une idée : `jourIdee` (8 jours, 6 pour une escale).

- **Météo complète** (v2.14, #315, `ext/carnet-meteo.js`, sorti de `carnet.js`) : `wxSummary`, `wxMer`, `wxNiveau`, `wxVent` (core.js). Champs ajoutés à `meteo-<jour>`, tous facultatifs (`kmax`, `gust`, `wave`, `sea`, `parts.m/d/s`). La saisie écrit par fusion ; le calcul n'écrit que les fiches absentes (`ST.create`), une fiche incomplète se refait à la main.
- **Raconter la semaine** (v2.12, #315, `ext/carnet-recit.js`) : `CNVUE` ("" la semaine, un jour, « relire »), « retour » par `LAYERS` (`cnDansUneVue`). Cartes en SVG tirées de `LAND` et `ROUTES` (`cnCarte`), hors ligne. `renderCarnet` ne dessine que carnet à l'écran. Gestion d'un souvenir dans la photo en grand (`cnGestion`). `cnPublierTout` publie une à une.
- **Ajouter au carnet** (v2.11, #315, `ext/carnet.js`) : bouton « Carnet » dans `renderTodo` (`goCarnet`), hors des règles de mise en page qui réagissent aux pastilles. `CNE.imgs` : une fiche par photo, identifiant fixé au choix de la photo (`ST.set`, renvoyer ne double pas). Brouillon dans IndexedDB (`ion27-brouillon`, `-rec` en recette). « à envoyer » : `ATT` (`meta.att` de `fb-entry.js` et de la démo). `cnReserve` et `ST.publish` (« pris ») empêchent d'écraser une fiche du carnet.
- **Placer un point** (v2.15, `startPlacing`, `ext/skipper.js`) : épingle visible puis « Placer ici » ; `at` (position actuelle), `seed` (proposée, à confirmer par un geste), `direct` (un seul toucher : recherche autour d'un point).
- **Voir comme mes proches** (v2.7, `ext/meteo-visiteur.js`) : le skipper ouvre la vraie vue visiteur avec `#v=…&ap=1` (`apercuDe`, core.js : seulement sur un téléphone qui a son invitation). En aperçu (`APERCU`), rien n'est gardé ni demandé. L'adresse remplace l'entrée en cours de l'historique, puis `reload` : « retour » retrouve le skipper (`fermer.js`). La vitrine ne part que programme, idées et lien confirmés (`pubPret`) ; en recette, au toucher seulement, avec l'empreinte de `rec_<clé>`.
- **Photo en grand** (v2.4, `ext/visionneuse.js`) : toute image portant `data-zoom` (grande photo de fiche ou d'idée) et les photos de `#boatGal` (crédit dans `data-cred`). Une nouvelle fenêtre plein écran se déclare dans `LAYERS` et dans la touche Échap de `ext/fermer.js`.
- **Type d'une idée** (v2.4) : un seul choix (simple, nuit, port, bain) ; le genre ne se demande que sans type (`genresIdee`, `genreEnregistre`) ; dessin par `ideaIco` / `ideaGenre`, jamais par `ICAT[i.cat]` seul.
- **Feuille de route** (v2.4, `ext/feuille.js`) : équipage seulement, rien de privé, l'adresse sans sa fin tant qu'elle est ouverte. Un numéro d'`URG` marqué `feuille:false` n'y figure pas.

- **Mesure d'usage** (v2.5, `ext/usage.js`, `usageDu` et `usageSur` dans `core.js`) : `usage("escale")` ajoute 1 à un total de la semaine, une fois par téléphone (`ST.plus`, muet). Skipper, visiteur et rôle pas sûr : rien. **Un nouveau geste** se met à cinq endroits (l'appel, les listes de `firestore.rules`, `GESTES` dans `lib.js`, la fiche `analytics.md`, `SPECS.md`) et François republie les règles. On n'en retire jamais un des règles. Elles rangent les noms par sept (`neuf1…`, `ajout1…`) : sinon la limite de 1 000 calculs d'une règle refuse des envois. Un nouveau lot a sa propre marque de version, comme `v2` ; U133 vérifie que les listes sont d'accord (sauf `SPECS.md`). Une rubrique affichée d'office ne compte pas. Jamais Urgences ni Sécurité, jamais d'identifiant ni d'heure.
- **Liste ou carte** (v2.3, `app/programme.js`) : `syncVue()` montre ou cache la liste selon `S.vue` (`ion27:vue`), `S.placing` et `XP.pin` ; l'appeler dès que l'un d'eux change. Les cartes s'obtiennent par `cartes()`, jamais par `cardsEl.children` (des titres de jour s'intercalent). `vueAncre` / `vueRemet` gardent la place de lecture.
- **Notes d'équipage, à faire, nouveautés** (v2.3, `ext/notes.js`) : dossier `notes`, identifiant `<équipier>_<escale>` vérifié par `cleanNotes` ; seul le bloc est redessiné (`notesRefresh`). Accueil : `aFaire`, `nouveautes` (core.js), vus gardés dans `ion27:vu:<clé>`.
- **Couleurs** (v2.3) : texte posé sur une couleur de jour par `var(--t)` (`cvar`, `texteSur`), sur corail, turquoise, doré ou ocre par `var(--fonce)`, jamais du blanc. Commande réservée au skipper : classe `skm`.
- **Affichage** (v2.6, #50) : Auto, Clair ou Sombre, gardé sur le téléphone (`ion27:theme`), posé avant les styles par `poseAffichage` (app.html) ; les couleurs viennent de `light-dark()` (app.css), donc toute nouvelle couleur passe par là, avec sa version claire juste avant pour les navigateurs anciens (#270). Visiteur : toujours Auto.
- **Copie hors ligne** (v2.6.5, `_source/sw.js`) : `build_repo.py` y met l'empreinte de chaque fichier publié ; un fichier changé sans reconstruire serait refusé par tous les téléphones (U161 et le contrôle GitHub le voient). À l'usage, rien n'est gardé sans ressembler au fichier attendu (`bonne`, #288) : garder la marque `<!-- appli complète -->` à la fin d'`app.html`. Un nouveau fichier à garder hors ligne s'ajoute à `files` dans `build_repo.py`.
- **Réseau faible** (v2.2, `ext/socle.js`) : dernier programme confirmé gardé (`ion27:snap:<voyage>`) et affiché au démarrage ; `progReady()` / `progLock()` interdisent modifier et publier avant la synchro. Toute nouvelle action qui écrit le programme passe par `progLock()`.
- **Météo datée** (`ext/meteo-visiteur.js`, `ext/carnet.js`) : prévision gardée par escale (`ion27:met:<id>`), 24 h au plus pour rassurer (`metAge`, `nightRisk.complete`).
- **Position radio** (`ext/securite.js`) : en mémoire seulement, jamais enregistrée ni envoyée.
- **Retours** (v2.1, `ext/retours.js`) : bouton « Une remarque sur l'appli ? » (« Une remarque ? » sur l'accueil) (accueil, Équipage ; absent pour le visiteur ; « Plutôt dans Idées » garde le texte) et envoi des erreurs de l'appli (`errUtile`, 5 par jour et par appareil). Dossier `retours`, ni clé ni chemin (`retourDoc`). Hors sauvegarde et données d'essai : l'appli ne les relit jamais, la collecte, toutes les deux heures, les copie.

- **Accueil** : photos qui défilent (aussi avec « réduire les animations »), badge « 👋 Bonjour <prénom> » fixe (« Bonjour capitaine » pour le skipper sans prénom), annonces non lues en carrousel avec « OK, vu » par annonce (vues gardées dans `ion27:news2:<clé>`), version en bas. Défile sur écran court.
- **Programme** : barre des jours en haut (largeur selon les milles, « 7 j tout », « ★ top »), cartes et repères qui ouvrent la fiche, légende qui filtre la carte.
- **Fiches** : liens Navily et météo sur les escales (Windy toujours, Météo Consult en plus si un point est à moins de 5,5 MN).
- **Infos** (accueil : « Infos et sécurité » et « Urgences ») : trois onglets avec rubriques (`#itabs`, `data-ig` / `data-t`) : départ, à bord (météo Open-Meteo), sécurité.
- **Retour** : un panneau ouvert depuis l'accueil y ramène (`FROMHOME`, `userClose`).
- **Nom du bateau** : `[data-boat]` + `applyBoatName` (`ext/carnet.js`) ; nom par défaut pour les visiteurs.
- **Depuis la v1.27** : prénom demandé hors lecture des infos (`reading`) ; publication du carnet par transaction (`ST.publish`, réseau requis) ; correction hors ligne gardée (`ion27:cnp:<clé>`, `cnPending`) ; lien collé lu par `parseInvite` ; recette non déclarée annoncée (`undeclared`).
- **Grand quiz** (onglet Jeu, v1.28, décidé par François le 24/12 : podium et chrono, chacun ne voit que sa place) : `SERIES` (19 séries depuis la v2.3, 94 questions) plus deux épreuves, 21 badges (30 au plus par fiche) ; toute série est rangée dans `QUIZ_FAMILLES` (brevet.js), qui donne aussi l'ordre de « Série suivante » (`quizNext`) ; badge à une erreur au plus. Depuis la v2.13, `CATEGORIES` (`ext/securite.js` : les familles, puis les épreuves sans questions) range les badges et `superBadges` (core.js) calcule les super badges, rien d'enregistré. Dossier `quiz`, un document par équipier, `a : { <série>_<question> : 100 à 150 | 1 | 2 }`, premier essai seul (`quizPick`) ; tout le reste se calcule (`quizBoard`, `quizVotes`, `quizHard`, core.js). Pas de série avant le départ sans prénom ni `crew` et `quiz` reçus une fois (`quizGate`, `GOT`) ; rien n'est noté après `DEP`. Chrono gardé dans `ion27:qt:<clé>`. Barème : 30 s depuis la v2.3 (20 avant, changé par François le 25/12) ; les points déjà gagnés ne sont pas recalculés. Restaurer une copie d'avant le quiz avec « tout » effacerait les scores : restaurer par parties.
- **Équipage** : 4 onglets (Idées, Listes, Groupe, Jeu) avec rubriques ; carnet de bord (dans Infos › À bord) lu par tout l'équipage, publié par le skipper ; prénom demandé à la première ouverture, idées (recherche Photon/Nominatim/Wikipédia, photos Commons ou galerie, 👍), votes, qui apporte quoi, résas & infos. Les annonces sont listées dans l'onglet Équipage, pas en tête des autres onglets.
- **Ma position** (📍 sur la carte) : GPS lu à la demande seulement, jamais enregistré ni envoyé ; distance à vol d'oiseau (`gpsInfo`).
- **👍 sur le programme** : sur chaque fiche ; un document `envies/<équipier>` par personne ; absent pour les visiteurs.
- **Urgences** (Infos) : numéros publics dans `URG` (`donnees/urgences.js` ; contenus nouveaux en données pures : une constante par sujet, identifiants stables, sans HTML ni tableaux imbriqués), « à vérifier » si une seule source non officielle ; les contacts privés viennent des résas. Jamais de numéro personnel dans le code.
- **Sécurité** (Infos) : contenu dans `_source/securite.js` (données pures) : fiches réflexes, règles, VHF et exemples, jeu « Brevet du mousse » (onglet « Jeu » de Espace équipage ; intégré au grand quiz en 1.28 ; badges écrits sur la fiche d'équipage `crew.badges`, copie locale `ion27:brevet` et son propriétaire `ion27:brevetof`). Fiche du bateau `boat/fiche` saisie par le skipper, filtrée par `cleanBoat`, jamais publiée aux visiteurs.
- **Abri de la nuit** (fiche) : secteur exposé dans `ABRIS` (`donnees/abris.js`), seulement s'il est sourcé ; alerte à moins de 7 jours (`nightRisk`).
- **Carnet de bord** (Infos › À bord, `renderCarnet`) : `carnetp` = propositions, ouvertes à l'équipage ; `carnet` = publié, écrit par le skipper seul (règles Firestore). Modification (`cnCanEdit`, `ext/carnet.js`) : skipper tout, équipier sa proposition (par l'écran) ; seuls les champs changés sont écrits (`cnPatch`).
- **Météo du carnet** (v2.8, `ext/carnet-meteo.js`, `cleanWx`, `wxSummary` dans core.js) : documents `meteo-<jour>` du dossier `carnet` (sans mot ni photo, donc hors des souvenirs), lus dans `DATA.wx`. Écrits par le skipper au rôle confirmé (`SKSUR`), programme et carnet à jour, par `ST.create` (créer si absent). Une proposition `meteo-*` ne se publie pas. Essais : champ `demo`, jamais de préfixe.
- **Mon sac** (Infos) : liste gardée sur le téléphone (`ion27:sac`).
- **Escales proposées** : une idée avec un champ `stop` ; votes `likes`/`nons`, 👎 des escales et activités dans `envies.r` (un seul bloc de vote : `voteHtml`). Le skipper retient (écrit `prog` et `days`). Trajets calculés par `seaRoute` (core.js), rejoués par `routeDays` (`ext/socle.js`) ; rien de calculé n'est enregistré.
- **Écartés** (Idées) : une idée supprimée garde un champ `del` et se range à part (`DATA.ideasOut`, `splitIdeas`) ; ce qui compte pour le programme lit `allIdeas()`. Un spot supprimé reste `prog._del`. Liste repliée avec « Remettre ».
- **Autour d'un point** (Chercher des idées) : lieux proches d'un point posé sur la carte (`runPin`, `sortByDist`), rien d'enregistré.
- **Skipper** : modifier fiches et journées, annonces, lien visiteur. Depuis la v1.15, connexion Google : le compte enregistré dans `trips/<clé>/meta/owner` est le seul skipper (voir `skRole` dans core.js) ; avant cet enregistrement, l'ancien lien `#s=` marche encore. Avant l'enregistrement (définitif), une confirmation affiche le compte choisi. Onglet Équipage : bouton « Se connecter avec Google », ou lien discret « Tu es le skipper ? ».
- **Visiteur** (`#v=`) : lecture seule, prénom demandé et gardé sur l'appareil seulement (`ion27:visname`), jamais inscrit dans l'équipage.
- **Sauvegarde** : batch hebdomadaire hors de l'appli, voir `sauvegarde.md`.
- **Recette** (`…/croisiere-ionienne-recette/`) : copie d'essai séparée de la production, voir `publier.md`.
- **Journal des versions** : toucher la version ; c'est `CHANGELOG.md` (source unique, ajouté à l'appli par `build_repo.py`). « Fermer » reste en haut ; le skipper y a aussi en haut « Journal technique » et « Recharger » (mise à jour forcée).
- **Journal technique** : bouton dans le journal des versions, ou 3 fois le compteur, avec « Forcer la mise à jour ».
