# Un second voyage à venir dans la même appli (v2.27.17, 3.0 en recette)

Tickets 351 et 441. Demandé par François le 26/12/2026 : « on aura peut-être un autre voyage avant août, donc go », puis « on reste dans la même appli ». Tout est dans `_source/v3/`, absent de la vraie appli, éteint tant qu'on n'a pas touché « Essayer la 3.0 ». Seule exception : la restauration d'un seul voyage, dans les robots de sauvegarde. Aucune règle Firebase à recoller.

## But
Ouvrir un second voyage dans « Mes voyages », avec ses dates, votes, idées et carnet, puis revenir à l'Ionienne sans que rien ne se mélange.

## Un voyage affiché à la fois
- Le voyage principal est celui du lien d'aujourd'hui (`#k=`, `ion27:k`) : forme et clé inchangées.
- Un second voyage a un autre lien : `#w=trips/<clé>` pour l'équipage (`-<code>` à la fin pour un autre appareil du skipper), `#x=pub/<clé>` pour les visiteurs. Une version sans la 3.0 ne les comprend pas : elle ouvre l'Ionienne, n'écrit rien, et son journal masque déjà ces deux formes. En recette, la clé est précédée de `rec_` : la vraie appli refuse un voyage d'essai. Le lien partagé finit par `&v3=1` tant que la 3.0 n'est pas livrée.
- Le téléphone garde la liste des seconds voyages rejoints (`ion27:voys`) et celui qui est ouvert (`ion27:ici`). L'adresse d'abord, puis la fenêtre, puis ce choix : une fenêtre rechargée garde son voyage. Changer de voyage remet l'adresse d'accord et recharge la page, après accord si une saisie est en cours ; refusé pendant une publication du carnet.
- Les clés et codes de tous les voyages du téléphone, brouillon compris, sont retirés des remarques et des erreurs envoyées. Le lien collé dans « Rejoindre » comprend les deux formes, dans les deux sens. Un lien de visiteur ne change pas ce qu'ouvre l'icône si le téléphone est d'un équipage.
- Au chargement, avant tout calcul, un petit fichier (`v3/tot/choix.js`) choisit le voyage. Pour un second voyage, il remplace les données du code par un voyage neutre, fait avec le résumé gardé sur le téléphone (nom, jours, base) : le même que celui écrit à la création, pages Infos comprises. Le contenu reçu est ensuite mis en place par le chemin de l'Ionienne (`contenu-base.js`), avec ses protections contre une copie défectueuse. Sans résumé (téléphone neuf) : un écran d'attente jusqu'au premier contenu. Jamais les données de l'Ionienne.
- Le reste de l'appli ne change pas : elle demande « la clé du voyage » comme aujourd'hui, et reçoit celle du voyage ouvert. Les notes du téléphone portent déjà cette clé, sauf quatre (badges, à qui ils sont, sac, propositions affichées).

## Badges et sac par voyage (351)
Les quatre notes sans voyage restent telles quelles pour le voyage qui les a écrites (celui du téléphone au premier démarrage, avant tout lien touché ; sinon la première invitation de forme `#k=`). Tout autre voyage a les siennes, avec sa clé dans le nom. Rien n'est copié ni effacé : revenir à la version d'avant retrouve tout.

## Créer un voyage
« Mes voyages », bouton du skipper « Préparer un nouveau voyage », ouvert depuis l'Ionienne : nom, premier et dernier jour, port de départ (cherché par son nom ou posé en degrés), fuseau. L'appli tire la clé au hasard, puis, chaque étape pouvant être reprise : 1. déclare le voyage (`declares/<empreinte>`) ; 2. crée le code skipper et y rattache l'appareil ; 3. enregistre le propriétaire Google ; 4. écrit le contenu de départ. Le brouillon (nom, dates, clé, code skipper) est rangé et relu avant la première écriture, et reste sur le téléphone jusqu'à la fin ; chaque étape regarde d'abord si elle est déjà faite. Avant la déclaration, reprise comprise, la fiche du skipper (`skippers/`) est remise à l'Ionienne : la vitrine d'un second voyage a pu la changer et la base refuserait ; de même avant d'importer un voyage passé. La clé et le code font 24 caractères tirés par le navigateur, sans tiret. Heure qui change pendant le voyage : dit à l'écran, l'appli n'a qu'un écart. Le voyage ne s'ouvre et son lien ne se montre qu'une fois la dernière étape passée. Téléphone perdu avant la fin : il ne reste qu'un voyage vide sans lien, on en crée un autre.
Contenu de départ : les jours vides, la base, un fond bleu à la place des photos, le 112. Ni budget, ni numéros grecs, ni escales de l'Ionienne. Le skipper ajoute ses lieux et ses journées par les écrans d'aujourd'hui.

## Contenu en base
Même document et même filtre que l'Ionienne (`trips/<clé>/voyage/contenu`), avec un identifiant tiré au hasard, retenu à la première réception : ensuite, un contenu d'un autre voyage est refusé, et celui de l'Ionienne toujours. Les jours attendus sont ceux du document. « Copier l'Ionienne » et « Remettre l'origine » n'existent pas ici ; l'import d'un voyage passé se fait depuis l'Ionienne. Pour un second voyage, il n'y a pas de copie dans le code : sans réseau et sans copie, l'écran d'attente le dit.

## Carte
Base dans la zone de l'Ionienne : même carte. Ailleurs : côtes simplifiées d'Europe déjà dans l'appli, trajets estimés, pas de carte détaillée ; hors d'Europe, la mer seule. L'écran le dit.

## Restaurer un seul voyage
`restore.mjs` accepte un troisième mot, le repère du voyage (8 caractères, montré dans le résumé de la copie) ; sans lui, rien ne change. Dossiers, rôles et petits dossiers de la racine sont filtrés ; repère inconnu : arrêt avant toute écriture. `restaurer.yml` demande ce repère ; il est à recopier dans le dépôt des sauvegardes quand ce code sera en production.

## Ce qui pourrait casser, et ce qu'on attend
| Cas | Attendu |
|---|---|
| 3.0 éteinte, vraie appli, démo | rien ne change |
| lien d'un second voyage dans une ancienne version | l'Ionienne s'ouvre, ses notes sont intactes |
| lien coupé, clé inconnue, base muette | écran d'attente, bouton « Mes voyages » |
| création coupée en route | reprise au même point, jamais deux voyages |
| équipier ou inconnu qui crée | pas de bouton, la base refuse |
| deux fenêtres sur deux voyages | chacune garde le sien jusqu'à sa fermeture |
| visiteur du second voyage, équipier de l'Ionienne | revient à l'Ionienne en équipier |
| hors ligne | voyage déjà ouvert une fois : lisible |
| « retour » d'Android | formulaire, puis liste, puis accueil |
| retour à la version d'avant | l'Ionienne seule ; le second reste en base |
| 1 jour, plus de 40 jours, retour avant le départ | refus expliqué |
| « Créer » touché deux fois, réponse tardive | un seul voyage |
| repère inconnu à la restauration | erreur, rien d'écrit |

## Tests
Unitaires (choix du voyage, liens, notes, contenu de départ, cadre), écran sur la construction de recette, émulateur avec les vraies règles (créer, coupure après chaque étape, équipier, inconnu, restaurer un seul voyage).

## Limites
Dates et nombre de jours fixés à la création ; un voyage créé ne se supprime pas de la base depuis l'appli (il se retire du téléphone) ; carte détaillée réservée à la zone de l'Ionienne ; sauvegardes de nuit toujours du 21 au 29 août ; en recette, un second voyage n'existe que dans l'espace d'essai.

## Bilan
En recette le 27/12/2026 (2.27.17). Deux tours de relecture. Trouvés avant la recette : un nom de geste pris deux fois (vu par les anciens essais), un voyage retiré qu'on ne pouvait plus rejoindre, le bateau de l'Ionienne dans l'autre voyage. À retenir : relancer tous les essais de la 3.0, pas seulement les nouveaux, et vérifier que le diff remis aux relecteurs n'est pas vide. Restes : tickets 459, 460 et 461.
