# Design

État au 29/12/2026. Décrit la v3.5.5, en service.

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
| Page d'ouverture | à chaque lancement : « Kairos », son mot grec, une phrase d'Hippocrate (sauf téléphone couché), et « Entrer », grisé tant que l'appli charge (« Entrer hors ligne » sans réseau). Ni visiteur ni démo |
| Première ouverture | pleine page, quatre pages qui suivent le doigt (soleil, mer, bateau) : Kairos, « Avant et à bord », « Après, les voyages restent », puis l'entrée. Avec un lien : « S'inscrire avec Google » ou « Voir la démo », ensuite le prénom. Sans lien ni voyage : « Rejoindre le voyage d'un ami », « Revoir un ancien voyage », « Voir la démo », « Plus tard ». Sur tablette couchée et ordinateur, une scène « depuis la mer » qui passe de l'aube au soir |
| Accueil | photos qui défilent ; en haut « kairos », le compte à rebours, « Urgences », le bonjour et les annonces ; puis un **sommaire** des rubriques du voyage (différent avant et pendant la croisière), le bouton principal (à bord, « Aujourd'hui : … »), « Une remarque » et « Installer l'appli ». En bas : « À venir · Mes voyages · Mon profil » |
| Mon profil | prénom, compte Google, menu skipper, affichage (Auto, Clair, Sombre), installer, remarque, journal des versions |
| Accueil sans voyage à venir | « Dernier voyage » avec « Revoir ce voyage » et « Préparer un voyage » (skipper) ; sans aucun voyage, « Où partons-nous ? » (coller son lien, retrouver ses voyages avec Google, démo). Voyage encore vide : le skipper voit par quoi commencer |
| Mes voyages | liste et carte des voyages ; un voyage passé en quatre onglets : **Jours** (photos), **Carte**, **Météo** (graphe de la semaine, puis un trajet par ligne), **Gérer** (« Qui a accès », « Le bateau » et les actions) ; « Partager » liste les demandes reçues et propose les personnes « Déjà dans tes équipages », dont celles des croisières à venir, comme « Donner un accès » (3.11.3) ; album Google Photos et « Exporter pour une IA » ; en corrigeant une journée, plusieurs points se cochent d'un coup et les douteux sont signalés ; « Montrer plusieurs photos » coche des photos ou tout un jour et les montre en une fois, après confirmation ; le compte Google de l'appli est repris sans le redemander |
| Programme et carte | carte ou liste de photos, barre des jours (largeur selon les milles), bouton « ⬇ Carte » (vraie carte de la zone, à télécharger ; sur téléphone, à côté de « Réduire »), cartes d'escale en bas, légende qui filtre ; pendant la croisière, un point et « Aujourd'hui » marquent le jour réel, « ↩ Aujourd'hui » y ramène ; les milles portent « MN » ; « Nuit : … » ouvre la fiche du mouillage ; une journée changée le dit, avec « OK, vu » ; en liste, chaque journée se termine par ses idées « pas encore au programme » et « ＋ Ajouter à … » (le skipper les range avec deux flèches) |
| Fiche | photo, description, mouillage, sur place, à vérifier, petite carte, 👍, bouton Google Maps (« Fiche Google Maps » pour dix lieux), notes d'équipage |
| Rubriques du voyage | Programme ; Trajet et résas (Trajet, Résas & infos, Budget) ; Le bateau ; Qui vient ; Idées (et votes) ; Mon sac (Ma liste, Qui apporte) ; À bord (Météo, Mouillages & ports, Eau & courses, Carnet) ; Sécurité (Urgences, Réflexes, Règles, VHF, Notre bateau) ; Jeux. « À bord » passe en tête 7 jours avant le départ |
| Carnet | « Notre semaine » : couverture, dates, milles « au programme », carte de la route prévue, une photo par jour ; la météo des huit jours en barres (vent le plus fort, ciel, houle, direction, rafales) ; puis la page d'un jour : programme, météo en une phrase puis matin, midi et soir, mots, photos, carte, lieux, « Lieux notés » et le livre de bord replié. « ＋ Ajouter » en bas ; la feuille d'ajout occupe l'écran et se range sans rien perdre. Une photo publiée se gère depuis son affichage en grand |
| Pages de l'équipage | **Idées** : idées (un seul bouton « Proposer » ; à partir de dix, un menu « Voir » par famille), votes. **Qui apporte**. **Résas & infos**. **Qui vient** (cinq ronds de super badges sous chaque prénom, « À quoi sert l'appli ? » ; pour le skipper, un bouton « Menu skipper »). **Jeux** : « Arriver au quai » (piloter les deux moteurs, sans points) et grand quiz (on réessaie une question jusqu'à la trouver ; chrono qui monte ; en fin de série, les erreurs, et une étoile pour une série sans faute), avec sous le podium ta place et ce qu'il te reste à gagner ; dans la liste, rond plein coché pour un badge gagné, rond vide en pointillés pour un badge à gagner (l'état est aussi écrit) ; à la victoire, le badge en grand avec son nom (sans prénom choisi : « Épreuve réussie » ou « Série réussie », sans annoncer un badge gagné) ; « Mes badges » par catégorie, et un super badge doré pour une catégorie entière, montré aussi à côté du prénom dans « Qui vient » |
| Menu du skipper | ouvert depuis « Mon profil » ou « Qui vient », rangé en « L'équipage », « Le voyage », « Mon compte » : annonce, « Qui a accès » (liste, « Retirer », « Remettre », « Envoyer le lien », « Couper ce lien », anciens équipiers), carnet à relire, « Ce qui sert », lien visiteur, « Voir comme mes proches » (grisé sans réseau), modifier le voyage, passer en historique (croisière finie), connexion Google, « Vérifier mon compte », « Passer en équipier » |
| Ce qui sert (skipper) | Résumé, Fonctions et le détail de chacune, Équipage, Jeux ; aucun prénom |
| Démo (adresse à part) | « Mes voyages » en liste ou en carte, choix « En équipier » ou « En skipper », visite guidée, onglet « DÉMO · visite » ; la vraie carte détaillée s'y affiche seule, sans bouton, pour les Ioniennes et Naples |
| Journal des versions | on touche le numéro de version : versions rangées en groupes (titre, versions couvertes, trois lignes), « Voir les versions » déroule le détail ; tout est replié à chaque ouverture |
| Nouveau dans l'appli | petite fenêtre quand un nouveau groupe du journal arrive : trois lignes, « OK », « Voir le détail » ; une fois par téléphone ; jamais à la première ouverture, ni pour le visiteur, l'aperçu ou la démo |

Fenêtres à part : « Qui es-tu ? », installation, journal technique, « Une remarque sur l'appli » (aussi ouverte depuis « Qui vient » ; elle renvoie vers Idées pour une plage ou un resto, et repropose un par un les messages qui n'ont pas pu partir ; pour un souci, « Voir le journal joint » montre ce qui part avec).

## La navigation

- En bas : la barre **À venir · Mes voyages · Mon profil**, l'écran ouvert surligné. Elle se cache quand on tape au clavier ou qu'on pose un point sur la carte. Une saisie non enregistrée : l'appli demande avant de partir.
- Dans le voyage, **ni onglets ni rangées de boutons** : on choisit une rubrique dans le sommaire, puis une page dans sa liste. Le bouton en haut à gauche dit où il mène (« ‹ Accueil », « ‹ Sécurité »). « Urgences » reste en haut à droite.
- Sur **tablette couchée et ordinateur** (à partir de 1000 × 600, en paysage) : la barre passe à gauche, le menu du voyage à côté, la page à droite. L'appli installée pivote sur tablette ; un téléphone reste debout.
- Pas encore entré : « Sécurité » seule.
- Sur la carte, sur téléphone, un bouton **Liste** / **Carte** montre le programme en liste de photos.
- Petit téléphone : les boutons de la carte tiennent en une colonne de chaque côté. Un nom sans place libre n'est pas écrit ; il revient en zoomant.
- Toucher une photo du bateau, le plan ou la grande photo d'une fiche l'affiche en grand. On passe d'une photo du bateau à l'autre en glissant le doigt ; le skipper peut y remplacer une photo ou remettre celle d'origine.
- Le menu du skipper : « retour » ou ✕ ramène d'où l'on venait.
- Placer un lieu (idée, nouveau lieu, déplacement d'une fiche) : une épingle à glisser, puis « Placer ici » ou « Annuler ».
- Toucher une carte ou un repère ouvre la fiche. ✕, toucher à côté ou le « retour » d'Android la ferment.
- Ce qui a été ouvert depuis l'accueil y ramène.
- « Nouveau dans l'appli » se ferme par ✕, « OK », toucher à côté ou Échap. Ouverte sans qu'on ait touché l'écran, le « retour » d'Android peut quitter l'appli au lieu de la fermer (à vérifier sur un vrai téléphone).
- Dans le carnet, « retour » revient d'un jour à la semaine. Après la croisière, « Revoir ce voyage » ouvre le carnet.
- Écran très bas (téléphone couché) : les fiches de la carte s'ouvrent réduites ; « Photos » les rouvre.
- Visiteur : ni pages de l'équipage, ni carnet, ni budget, et aucun compte Google ; des photos d'exemple à la place de celles de l'équipage.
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

L'appli suit le mode **clair ou sombre** du téléphone : texte `#0c2333` sur blanc, ou `#e7eff5` sur bleu nuit `#0a1822`. On peut forcer Auto, Clair ou Sombre dans « Mon profil ». Sur un navigateur ancien, qui ne sait pas passer d'un mode à l'autre, l'appli reste en clair et ce choix n'est pas proposé.

## Typographie

- Le mot « Kairos » : **GFS Didot**, embarquée dans l'appli.
- Titres et boutons de jour : **Figtree**, gras à très gras (chargée de Google Fonts ; à défaut, la police du téléphone).
- Texte : la police du téléphone, 15 points.
- Champs de saisie : 16 points, pour éviter le zoom automatique de l'iPhone.

## Composants réutilisés

- **Boutons** : principal (marine plein), secondaire (gris clair), danger (contour rouge). Coins arrondis, 46 points de haut. Exception, l'accueil sur téléphone debout : dessinés à 38 points, la zone qui répond au doigt restant de 44.
- **Cartes d'escale** : grande photo, type, jour, crédit, bouton « Fiche ».
- **Panneaux** qui couvrent l'écran (fiche, pages des rubriques) ; sur grand écran, la page reste à côté du menu.
- **Listes** en blocs arrondis, avec une pastille à l'initiale de la personne.
- **Bloc de vote** 👍 👎, le même partout.
- **Messages brefs** en bas de l'écran, **pastille** de synchronisation en haut du programme et sur « À venir ».
- Liseré doré et ⚓ sur ce que seul le skipper peut faire.

## Les mots

- Français, tutoiement, ton pratique de skipper : « Embarquer », « Je prends », « Je lâche », « OK, vu ».
- Les messages d'erreur disent ce qui se passe et quoi faire, sans détail technique.
- Ce qui n'est pas confirmé est écrit « à vérifier ».

### Lexique

| Mot | Sens dans l'appli |
|---|---|
| Équipier, mousse | personne entrée avec le lien d'invitation (et son compte Google une fois la porte allumée) ; « mousse » pour qui découvre |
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
