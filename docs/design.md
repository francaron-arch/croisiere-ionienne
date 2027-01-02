# Design

État au 02/01/2027. Décrit la v4.4.14, en service.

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
| Page d'ouverture | à chaque lancement : « Kairos », son mot grec, deux citations sur le kairos, et « Entrer », grisé tant que l'appli charge (« Entrer hors ligne » sans réseau). Ni visiteur ni démo |
| Première ouverture | pleine page, quatre pages qui suivent le doigt (soleil, mer, bateau) : Kairos, « Avant et à bord », « Après, les voyages restent », puis l'entrée. Avec un lien : « S'inscrire avec Google » ou « Voir la démo », ensuite le prénom. Sans lien ni voyage : « Rejoindre le voyage d'un ami », « Revoir un ancien voyage », « Voir la démo », « Plus tard ». Sur tablette couchée et ordinateur, une scène « depuis la mer » qui passe de l'aube au soir |
| Accueil | photos qui défilent ; en haut « kairos », le compte à rebours, « Urgences », le bonjour et les annonces ; un seul bouton « **Me préparer** » (« Tout le voyage » pendant et après) qui ouvre les rubriques ; le bouton principal (à bord, « Aujourd'hui : … »), « Une remarque » et « Installer l'appli ». Tant que l'appli n'est pas installée, un **bandeau** en haut le propose à chaque ouverture (croix pour le fermer). Sans réseau, une petite ligne dit de quand date le programme. Skipper : carte « Nouveau à bord » quand quelqu'un s'est inscrit. En bas : « À venir · Mes voyages · Jeux · Mon profil » |
| Mon profil | prénom, compte Google, menu skipper, affichage (Auto, Clair, Sombre), installer, remarque, journal des versions |
| Accueil sans voyage à venir | « Dernier voyage » avec « Revoir ce voyage » et « Préparer un voyage » (skipper) ; sans aucun voyage, « Où partons-nous ? » (coller son lien, retrouver ses voyages avec Google, démo). Voyage encore vide : le skipper voit par quoi commencer |
| Mes voyages | « Urgences » y est aussi, y compris ouvert depuis le programme ou la carte ; trois façons de voir : **Liste**, **Carte** (vraie carte avec du réseau) et **Bilan** (par année : bateau, photo, vent de chaque jour). Un voyage passé s'ouvre sur son sommaire, comme la croisière à venir, sans onglets (jours et photos, météo, « Le bateau », « Qui a accès » ou « Accès et partage », « Ce voyage ») ; sur grand écran, menu à gauche. « Donner un accès » et « Partager » proposent les équipages déjà connus ; album Google Photos, « Exporter pour une IA », « Montrer plusieurs photos » ; « Importer un voyage » accepte aussi un voyage à venir, avec un aperçu avant de créer |
| Programme et carte | carte ou liste de photos, barre des jours (largeur selon les milles), bouton « ⬇ Carte » (vraie carte de la zone, à télécharger ; hors de cette zone, vraie carte en ligne), un bouton « **Proposer** », cartes d'escale en bas, légende qui filtre ; pendant la croisière, « Aujourd'hui » marque le jour réel ; les milles portent « MN » ; « Nuit : … » ouvre la fiche du mouillage ; une journée changée le dit, avec « OK, vu » ; en liste, chaque journée se termine par ses idées « pas encore au programme » et « ＋ Ajouter à … » |
| Proposer un lieu | le même écran depuis la carte, les idées, une journée ou une escale : « Autour de » dit d'où l'on cherche, la carte reste visible avec un cercle (3 MN, puis 8), chaque lieu dit sa distance ; la fiche à remplir est courte. Pour le skipper, « Nouveau spot » dans une journée ouvre ce même écran, avec en plus « Ports & marinas » et « Baies » ; placer l'épingle à la main reste possible |
| Fiche | photo, description, mouillage, sur place, à vérifier, petite carte, 👍, bouton Google Maps (« Fiche Google Maps » pour dix lieux), notes d'équipage |
| Rubriques du voyage | Programme ; Trajet et résas (Trajet, Résas & infos, Budget) ; Le bateau ; Qui vient ; Idées (et votes) ; Mon sac (Ma liste, Qui apporte) ; À bord (Météo, Mouillages & ports, Eau & courses, Carnet) ; Sécurité (Urgences, Réflexes, Règles, VHF, Notre bateau). « À bord » passe en tête 7 jours avant le départ. La météo peut se télécharger pour la mer, avec « cette nuit » et « demain » en tête et une carte du vent |
| Carnet | « Notre semaine » : couverture, dates, milles « au programme », carte de la route prévue, une photo par jour ; la météo des huit jours en barres (vent le plus fort, ciel, houle, direction, rafales) ; puis la page d'un jour : programme, météo en une phrase puis matin, midi et soir, mots, photos, carte, lieux, « Lieux notés » et le livre de bord replié. « ＋ Ajouter » en bas ; la feuille d'ajout occupe l'écran et se range sans rien perdre. Une photo publiée se gère depuis son affichage en grand |
| Pages de l'équipage | **Idées** : idées (bouton « Proposer » ; à partir de dix, un menu « Voir » par famille), votes. **Qui apporte**. **Résas & infos**. **Qui vient** : sous chaque prénom, trois rangées de ronds (Quiz, Manœuvres, Nœuds) ; un toucher dit ce qui est gagné et ce qui reste |
| Jeux (onglet du bas) | cinq pages : grand quiz (on réessaie jusqu'à trouver) ; **manœuvres de port** (35 niveaux vus du dessus, moteurs, amarres, mouillage ; « Amarres à quai » en premier ; une chaîne molle pèse, une ancre tirée trop fort glisse) ; **nœuds** au doigt (huit, chaise, cabestan) ; classement ; « Mes badges » (34, sur une page) |
| Menu du skipper | ouvert depuis « Mon profil » ou « Qui vient », en six rubriques : Annonce à l'équipage ; Accès (L'équipage, Les proches, Lien visiteur) ; Carnet ; Le voyage (Textes et photos, Historique, Voyages passés) ; Ce qui sert ; Mon compte. « Voir comme mes proches » et « Passer en équipier » y restent |
| Ce qui sert (skipper) | Résumé, Fonctions et le détail de chacune, Équipage, Jeux ; aucun prénom |
| Démo (adresse à part) | « Mes voyages » en liste ou en carte, choix « En équipier » ou « En skipper », visite guidée, onglet « DÉMO · visite » (au bord gauche sous 360 px de large) ; sans réseau, changer de voyage ou de rôle affiche un message ; la vraie carte détaillée s'y affiche seule, sans bouton, pour les Ioniennes et Naples |
| Journal des versions | on touche le numéro de version : versions rangées en groupes (titre, versions couvertes, trois lignes), « Voir les versions » déroule le détail ; tout est replié à chaque ouverture |
| Nouveau dans l'appli | petite fenêtre quand un nouveau groupe du journal arrive : trois lignes, « OK », « Voir le détail » ; une fois par téléphone ; jamais à la première ouverture, ni pour le visiteur, l'aperçu ou la démo |

Fenêtres à part : « Qui es-tu ? », installation, journal technique, « Une remarque sur l'appli » (aussi ouverte depuis « Qui vient » ; elle renvoie vers Idées pour une plage ou un resto, un envoi resté sans réponse repart seul à la réouverture, un message refusé revient dans la fenêtre ; pour un souci, « Voir le journal joint » montre ce qui part avec).

## La navigation

- En bas : la barre **À venir · Mes voyages · Jeux · Mon profil** (pas d'onglet Jeux pour un visiteur), l'écran ouvert surligné. Elle se cache quand on tape au clavier ou qu'on pose un point sur la carte. Une saisie non enregistrée : l'appli demande avant de partir.
- Dans le voyage, **ni onglets ni rangées de boutons** : « Me préparer », puis une rubrique, puis une page. Le bouton en haut à gauche dit où il mène (« ‹ Accueil », « ‹ Sécurité »). « Urgences » reste en haut à droite.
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
| Accent (compteurs, onglet ouvert, rond du bouton principal, champ visé au clavier) | orange corail | `#ff6a3d` |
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

- **Boutons** : principal (bleu sombre plein, clair en thème sombre), secondaire (gris clair), danger (contour rouge). Coins arrondis, 46 points de haut. Exception, l'accueil sur téléphone debout : dessinés à 38 points, la zone qui répond au doigt restant de 44.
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
| Proche | suit la croisière par le lien des proches, avec un compte Google, en lecture seule |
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
