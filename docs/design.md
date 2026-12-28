# Design

État au 28/12/2026. Décrit la v3.3.10, en service.

## Principes

1. **Le téléphone d'abord**, tenu d'une main, au soleil. L'ordinateur (écran large) est un plus.
2. **Hors ligne**, ou on le dit clairement à l'écran.
3. **La carte et les photos au centre** : on découvre en regardant.
4. **Mouillages et ports toujours distingués** (forme et couleur différentes).
5. **Le même traitement pour tout le monde** : aucun écran réservé à un prénom.
6. **Ne rien perdre** : confirmation avant de fermer un formulaire rempli ; « écarter » plutôt qu'effacer une idée.

## Les écrans

| Écran | Contenu |
|---|---|
| Première ouverture | une fois par téléphone et par voyage : quatre pages passées une à une avec « Suivant » (voyage à venir, quiz, voyages précédents, installation et compte). Avant la quatrième, rien ne la ferme ; « Urgences » reste touchable. À la quatrième : le prénom (à écrire) et une croix. Ensuite « 👋 Qui es-tu ? » reste sur l'accueil tant qu'il n'y a pas de prénom. Ni visiteur ni personne sans invitation |
| Accueil | photos qui défilent. Avec un voyage à venir ou en cours : en haut « Urgences », le bonjour (et, pour le skipper, le bouton « Skipper ») et les annonces ; en bas, des pastilles (qui ne bougent plus à l'arrivée du quiz ou des votes), le bouton principal (à bord, « Aujourd'hui : … »), « Mes voyages », la version, tant que l'appli n'est pas installée un grand bouton « Installer l'appli » (sur écran court, une case « Installer » dans la barre ; ni visiteur ni démonstration), puis la barre « Accueil · Programme · Équipage · Infos · Plus » (« Plus » : « Mes réglages », carnet, installer, remarque, journal). Sans invitation : la démonstration, « Retrouver mes voyages avec Google » et « Coller mon lien ». Sur ordinateur et tablette, le contenu est centré |
| Accueil sans voyage à venir | « Nos voyages en mer » (une carte par voyage gardé sur le téléphone, barre « Accueil · Voyages · Carte · Plus ») ; sans aucun voyage, « Aucun voyage pour l'instant », « Coller mon lien » et la démo |
| Mes voyages | liste et carte des voyages ; un voyage passé en quatre onglets : **Jours** (photos), **Carte**, **Météo** (graphe de la semaine, puis un trajet par ligne), **Gérer** (« Qui a accès », « Le bateau » et les actions) ; album Google Photos et « Exporter pour une IA » ; en corrigeant une journée, plusieurs points se cochent d'un coup et les douteux sont signalés ; « Montrer plusieurs photos » coche des photos ou tout un jour et les montre en une fois, après confirmation ; sans compte Google, « Connexion Google obligatoire » en grand, en haut |
| Programme et carte | carte ou liste de photos, barre des jours (largeur selon les milles), bouton « ⬇ Carte » (vraie carte de la zone, à télécharger ; sur téléphone, à côté de « Réduire »), cartes d'escale en bas, légende qui filtre ; pendant la croisière, un point et « Aujourd'hui » marquent le jour réel, « ↩ Aujourd'hui » y ramène ; les milles portent « MN » ; « Nuit : … » ouvre la fiche du mouillage ; une journée changée le dit, avec « OK, vu » ; en liste, chaque journée se termine par ses idées « pas encore au programme » et « ＋ Ajouter à … » (le skipper les range avec deux flèches) |
| Fiche | photo, description, mouillage, sur place, à vérifier, petite carte, 👍, bouton Google Maps (« Fiche Google Maps » pour dix lieux), notes d'équipage |
| Infos | **Départ** : trajet, le bateau (pour un second voyage, le skipper en importe le fichier), mon sac, budget, feuille de route à imprimer. **À bord** : météo, mouillages et ports, eau et courses, carnet. **Sécurité** : urgences, que faire et VHF |
| Carnet | « Notre semaine » : couverture, dates, milles « au programme », carte de la route prévue, une photo par jour ; la météo des huit jours en barres (vent le plus fort, ciel, houle, direction, rafales) ; puis la page d'un jour : programme, météo en une phrase puis matin, midi et soir, mots, photos, carte, lieux, « Lieux notés » et le livre de bord replié. « ＋ Ajouter » en bas ; la feuille d'ajout occupe l'écran et se range sans rien perdre. Une photo publiée se gère depuis son affichage en grand |
| Espace équipage | **Idées** : idées (un seul bouton « Proposer » ; à partir de dix, un menu « Voir » par famille), votes. **Listes** : qui apporte quoi. **Groupe** : résas et infos, puis équipage (cinq ronds de super badges sous chaque prénom, « À quoi sert l'appli ? » ; pour le skipper, un bouton « Menu skipper »). **Jeu** : « Arriver au quai » (piloter les deux moteurs, sans points) et grand quiz (on réessaie une question jusqu'à la trouver ; chrono qui monte ; en fin de série, les erreurs, et une étoile pour une série sans faute), avec sous le podium ta place et ce qu'il te reste à gagner ; dans la liste, rond plein coché pour un badge gagné, rond vide en pointillés pour un badge à gagner (l'état est aussi écrit) ; à la victoire, le badge en grand avec son nom (sans prénom choisi : « Épreuve réussie » ou « Série réussie », sans annoncer un badge gagné) ; « Mes badges » par catégorie, et un super badge doré pour une catégorie entière, montré aussi à côté du prénom dans Groupe |
| Menu du skipper | rangé en « L'équipage », « Le voyage », « Mon compte » : annonce, carnet à relire, « Ce qui sert », lien visiteur, « Voir comme mes proches » (grisé sans réseau), modifier le voyage, passer en historique (croisière finie), connexion Google, « Vérifier mon compte », « Passer en équipier » |
| Ce qui sert (skipper) | Résumé, Fonctions et le détail de chacune, Équipage, Jeux ; aucun prénom |
| Démo (adresse à part) | « Mes voyages » en liste ou en carte, choix « En équipier » ou « En skipper », visite guidée, onglet « DÉMO · visite » ; la vraie carte détaillée s'y affiche seule, sans bouton, pour les Ioniennes et Naples |
| Journal des versions | on touche le numéro de version : versions rangées en groupes (titre, versions couvertes, trois lignes), « Voir les versions » déroule le détail ; tout est replié à chaque ouverture |
| Nouveau dans l'appli | petite fenêtre quand un nouveau groupe du journal arrive : trois lignes, « OK », « Voir le détail » ; une fois par téléphone ; jamais à la première ouverture, ni pour le visiteur, l'aperçu ou la démo |

Fenêtres à part : « Qui es-tu ? », installation, journal technique, « Une remarque sur l'appli » (aussi ouverte depuis Équipage ; elle renvoie vers Idées pour une plage ou un resto, et repropose un par un les messages qui n'ont pas pu partir ; pour un souci, « Voir le journal joint » montre ce qui part avec).

## La navigation

- En bas de **tous les écrans**, voyages passés compris : la barre **Accueil · Programme · Équipage · Infos · Plus**, l'écran ouvert surligné (sans voyage à venir : Accueil, Voyages, Carte, Plus). Une saisie non enregistrée : l'appli demande avant de partir. La barre se cache quand on tape au clavier ou qu'on pose un point sur la carte.
- Sur la carte, sur téléphone, un bouton **Liste** / **Carte** montre le programme en liste de photos.
- Petit téléphone : les boutons de la carte tiennent en une colonne de chaque côté. Un nom sans place libre n'est pas écrit ; il revient en zoomant.
- Toucher une photo du bateau, le plan ou la grande photo d'une fiche l'affiche en grand. On passe d'une photo du bateau à l'autre en glissant le doigt ; le skipper peut y remplacer une photo ou remettre celle d'origine.
- Le menu du skipper : « retour » ou ✕ ramène d'où l'on venait.
- Placer un lieu (idée, nouveau lieu, déplacement d'une fiche) : une épingle à glisser, puis « Placer ici » ou « Annuler ».
- Sur téléphone, les croix qui doublaient la barre sont parties ; sur écran large, elles restent.
- Toucher une carte ou un repère ouvre la fiche. ✕, toucher à côté ou le « retour » d'Android la ferment.
- Ce qui a été ouvert depuis l'accueil y ramène.
- « Nouveau dans l'appli » se ferme par ✕, « OK », toucher à côté ou Échap. Ouverte sans qu'on ait touché l'écran, le « retour » d'Android peut quitter l'appli au lieu de la fermer (à vérifier sur un vrai téléphone).
- Dans le carnet, « retour » revient d'un jour à la semaine. Après la croisière, la carte de la croisière sur « Nos voyages en mer » ouvre le carnet.
- Écran très bas (téléphone couché) : les fiches de la carte s'ouvrent réduites ; « Photos » les rouvre.
- Les onglets de l'équipage et leurs rubriques gardent la même place. Seule la rubrique d'ouverture suit la période : les idées en préparation, ensuite les résas et infos ; puis la dernière quittée tant que l'appli reste ouverte.
- Visiteur : ni espace équipage, ni carnet, ni budget ; des photos d'exemple à la place de celles de l'équipage.
- « Voir comme mes proches » ouvre cette vue visiteur au skipper, avec un bouton **Aperçu · Revenir** toujours en bas de l'écran. « Revenir », ou le « retour » d'Android depuis l'accueil, le ramène sur le menu du skipper.
- « Passer en équipier » recharge l'appli sans les boutons de skipper ; un bouton fixe **Mode équipier · Redevenir skipper** rend tout.

## Couleurs

| Rôle | Couleur | Code |
|---|---|---|
| Bleu marine (fond de marque, boutons principaux) | marine | `#0a3b58` |
| Turquoise (mer, sélection, champ actif) | turquoise | `#14a8bd` |
| Accent (compteurs, contour du champ visé au clavier) | orange corail | `#ff6a3d` |
| Activités à terre | ocre | `#c27a1e` |
| Options longues | violet | `#7a1faf` |
| Idées sur la carte | rose | `#e0457b` |

Chaque jour a en plus sa couleur, reprise sur la carte et les cartes d'escale. La recette se reconnaît à son bandeau et son icône **orange**.

L'appli suit le mode **clair ou sombre** du téléphone : texte `#0c2333` sur blanc, ou `#e7eff5` sur bleu nuit `#0a1822`. On peut forcer Auto, Clair ou Sombre dans « Plus » › « Mes réglages ». Sur un navigateur ancien, qui ne sait pas passer d'un mode à l'autre, l'appli reste en clair et ce choix n'est pas proposé.

## Typographie

- Titres et boutons de jour : **Figtree**, gras à très gras (chargée de Google Fonts ; à défaut, la police du téléphone).
- Texte : la police du téléphone, 15 points.
- Champs de saisie : 16 points, pour éviter le zoom automatique de l'iPhone.

## Composants réutilisés

- **Boutons** : principal (marine plein), secondaire (gris clair), danger (contour rouge). Coins arrondis, 46 points de haut. Exception, l'accueil sur téléphone debout : dessinés à 38 points, la zone qui répond au doigt restant de 44.
- **Cartes d'escale** : grande photo, type, jour, crédit, bouton « Fiche ».
- **Panneaux** qui couvrent l'écran (fiche, Infos, Équipage), avec onglets sur deux lignes.
- **Listes** en blocs arrondis, avec une pastille à l'initiale de la personne.
- **Bloc de vote** 👍 👎, le même partout.
- **Messages brefs** en bas de l'écran, **pastille** de synchronisation sur le bouton Équipage.
- Liseré doré et ⚓ sur ce que seul le skipper peut faire.

## Les mots

- Français, tutoiement, ton pratique de skipper : « Embarquer », « Je prends », « Je lâche », « OK, vu ».
- Les messages d'erreur disent ce qui se passe et quoi faire, sans détail technique.
- Ce qui n'est pas confirmé est écrit « à vérifier ».

### Lexique

| Mot | Sens dans l'appli |
|---|---|
| Équipier, mousse | personne qui a reçu le lien d'invitation ; « mousse » pour qui découvre |
| Skipper | équipier avec des droits en plus : lui seul change le programme |
| Visiteur | un curieux à qui l'on montre l'appli, sans rapport avec le voyage : lien à part, lecture seule |
| Escale | tout arrêt du programme : nuit au mouillage, port, bain et pause, base |
| Mouillage | on jette l'ancre : pas de quai, on va à terre en annexe |
| Port | on s'amarre, 2 à 3 heures, pour l'eau et les courses |
| Balade, visite | activité à terre, rattachée à une escale |
| Fiche | l'écran d'une escale ou d'une balade |
| Idée | lieu proposé par l'équipage ; le skipper la « retient » (elle entre au programme) ou l'« écarte » |
| Vote | question posée à l'équipage, à ne pas confondre avec le 👍 d'une idée |
| Carnet | récit et photos du voyage : l'équipier propose, le skipper publie |
| Annonce | message du skipper, montré sur l'accueil |

## Accessibilité

Constaté dans le code : contour visible à la navigation au clavier, libellés pour les lecteurs d'écran sur les boutons à icône, animations coupées si le téléphone demande de les réduire (les photos de l'accueil font alors un simple fondu), mises en page adaptées aux petits écrans.

Texte contrasté sur les fonds clairs (4,5 au moins) ; jours, rubriques et ✕ à 44 points.

**À vérifier** : aucun essai avec un lecteur d'écran réel n'a été constaté.
