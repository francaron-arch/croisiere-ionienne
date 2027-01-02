# Architecture de l'appli

État au **02/01/2027**. Version de l'équipage : **v4.4.14** ✅ ; la recette peut être en avance (voir le [journal des versions](CHANGELOG.md), qui dit aussi ce qui est arrivé à chaque version).

Arrivé en service avec la 4.4.14 (depuis la 4.4.0) : « Mes voyages » à la place de « Passés » dans la barre, « Nouveau spot » du skipper avec la même recherche que « Proposer un lieu », une remarque restée sans réponse qui repart seule, et des retouches des manœuvres (débuts plus faciles, monocoque, chaîne et ancre). Aucun changement des règles de la base.

Arrivé en service avec la 4.4.0 (depuis la 3.11.3) : importer un voyage à venir, le voyage converti (trajets et photos en base ; les données de l'Ionienne ne sont pas encore converties), « Bilan » et la vraie carte des voyages passés, la vraie carte en ligne d'un voyage hors zone, « Nouveau à bord », le bandeau d'installation et l'écran unique « Proposer un lieu ». La 3.11.3 avait apporté, depuis la 3.5.5 : le lien des proches, la météo à emporter, « Me préparer », les Jeux (manœuvres de port, nœuds).

Arrivé avec la 3.5.5 (depuis la 3.3.10) : le nom Kairos, l'entrée par lien et compte Google avec « Qui a accès », les demandes pour les voyages passés, la page d'ouverture, l'accueil en sommaire, la barre « À venir · Passés · Mon profil », la navigation sans onglets et le menu à gauche sur grand écran, le partage avec les anciens équipiers.

Arrivé avec la 4.2.0 (#636) : le skipper voit « Nouveau à bord » sur son accueil quand quelqu’un s’inscrit avec Google ; le passage « Retours » du dépôt privé le lui dira aussi par mail (robot installé le 02/01/2027 ; fiche GitHub, prénoms seuls).

Arrivé avec la 3.12.2 (#508, règle publiée le 01/01/2027) : le dossier `retours` se remplit mais ne se relit plus depuis l’appli (ni lecture, ni liste, ni changement, ni effacement, skipper compris) ; le robot des retours passe par le compte de service.

Arrivé avec la 3.11.1 (#344) : les dates du voyage se calculent à l’heure sur place (`voyageLe`, `dateVoyage` dans `core.js`, avec le fuseau et le décalage du voyage), plus à l’heure du téléphone.

En recette avec la 4.5.0 🧪 (#692) : carte du vent sur la vraie carte (image OpenFreeMap préparée au téléchargement, gardée dans le cache météo avec une carte par prévision), courants lus dans le service marine Open-Meteo ; calculs `mt…` dans `core.js`, écran `ext/meteo-carte.js`. Ni règle Firebase ni donnée en base.

Arrivé avec la 3.11.0 (#608, #599, #600) : manœuvres refaites (lignes passées et fixées une par une, fautes, mouillage) dans `core.js` et `ext/manoeuvre.js`, page « Nœuds » des Jeux (`NOEUDS` et `no…` dans `core.js`, `ext/noeuds.js` ; depuis la 4.4.0, un badge par nœud, noté avec ceux du quiz sur la fiche d'équipage, sans nouveau champ ni règle, et 13 ronds par personne dans l'équipage). Dossier `manoeuvres` et règles inchangés ; `MV_REPRIS` relit les niveaux de la 3.10 remplacés.

Arrivé avec la 3.9.0 (#586) : « Me préparer » sur l'accueil (les rubriques du voyage derrière un seul bouton, `libPrep` dans `core.js`, liste dessinée par `ext/nav.js`), et l'onglet « Jeux » à quatre pages (grand quiz, manœuvres de port depuis la 3.10.0, classement, badges ; `ext/jeu.js`, `SEC.page`). Aucune donnée ni règle nouvelle.

Arrivé avec la 3.3.10 (depuis la 3.3.1) : des correctifs seulement (carte sur petit écran, feuille de route datée de la réception du programme, adresses saisies, ordre des résas, aperçu des photos du bateau, nouvelle photo d'une escale), sans règle ni donnée nouvelle.

Arrivé avec la 3.3.1 (depuis la 3.1.0) : les statuts et « Qui a accès » des voyages passés, l'album chiffré, le bateau d'un voyage à venir, « Mes réglages », la barre du bas sur tous les écrans, et les quatre pages de la première ouverture passées une à une.

Arrivé avec la 3.1.0 (depuis la 3.0.8) : plusieurs photos montrées d'un coup, le bouton « Installer l'appli », la première ouverture en quatre pages et le journal joint aux soucis.

Arrivé avec la 3.0.8 (depuis la 2.27.15) : les voyages passés, un second voyage à venir, le passage de la croisière en historique, le contenu modifiable par le skipper, la page « Le bateau » d'un voyage passé, et un accueil avec une barre en bas.

Arrivé avec la 2.27.15 (depuis la 2.27.3) : moins de saisies perdues (correction au carnet, remarques non parties, suppression hors ligne annoncée) et, sans rien de visible, la préparation à d'autres voyages.

Arrivé avec la 2.27.3 (depuis la 2.25.2) : le nouveau barème du quiz, un équipier retiré qui ne compte plus dans les votes et les 👍, la sauvegarde prête pour les futurs voyages.

Arrivé avec la 2.25.2 (depuis la 2.24.5) : le journal des versions en groupes, la fenêtre « Nouveau dans l'appli », les pastilles de l'accueil sur une seule ligne, la démo avec des photos nettes et la vraie carte.

Arrivé avec la mise en service de la 2.24.5 (depuis la 2.17.1) : la vraie carte à télécharger, les photos du bateau remplaçables, le lieu noté et le livre de bord, la première ouverture, le menu du skipper, « Ce qui sert » dans l'appli et la démo.

Le détail de chaque fonction est dans [SPECS.md](SPECS.md).

Huit planches. Toucher une image pour l'ouvrir en grand et zoomer ; chaque planche existe aussi en [SVG](docs/archi/), net à toutes les tailles.

Couleurs : bleu = en service, orange = en recette, violet = en cours ou proposé, vert = arrivé récemment en service, brun = réservé au skipper ou à décider, gris = visiteur, service extérieur ou idée non décidée.

**Entrée avec Google (#535, 3.4)** : `portes/<clé>` dit si l'inscription est exigée ; l'écran est choisi par `porteSuite` (core.js), la base est dans `v3/fb/porte.js`, les écrans dans `v3/porte.js`. Droits : `.claude/rules/firebase.md`.

## 1. Architecture fonctionnelle

Acteurs, domaines, fonctions et matrice des droits, avec ce qui les fait respecter (les règles Firebase, ou seulement l'écran).

[![1. Architecture fonctionnelle](docs/archi/1-fonctionnel.png)](docs/archi/1-fonctionnel.png)

## 2. Parcours clés

Arrivée d'un équipier, idée qui devient une étape du programme, annonce du skipper, avec ce qui s'écrit à chaque étape.

[![2. Parcours clés](docs/archi/2-parcours.png)](docs/archi/2-parcours.png)

## 3. Architecture solution

Les composants et onze flux numérotés, avec leur sens, leur protocole et leur fréquence.

[![3. Architecture solution](docs/archi/3-solution.png)](docs/archi/3-solution.png)

## 4. Code et fabrication

Les modules du code, leur assemblage en fichiers publiés et les contrôles.

[![4. Code et fabrication](docs/archi/4-code.png)](docs/archi/4-code.png)

## 5. Modèle de données et droits

Chaque rubrique de la base, ses champs, qui lit et qui écrit. Les règles exactes sont dans [firestore.rules](firestore.rules).

[![5. Modèle de données et droits](docs/archi/5-donnees.png)](docs/archi/5-donnees.png)

Depuis la 3.2.0 (voyages) : chaque accès porte un statut (`s`, invité ou équipier) et un prénom ; l'album de photos est chiffré, sa clé est dans `voyages/{id}/cle`, lue par les seules personnes désignées et jamais sauvegardée.

## 6. Connexion, hors ligne et synchronisation

La séquence d'une ouverture, puis d'une écriture faite sans réseau.

Depuis la v2.2.0 : le service worker (la copie hors ligne) sert la copie après 1 seconde sans réponse ; le dernier programme confirmé par le serveur est affiché avant la connexion, sans modification possible tant que la synchro n'est pas là ; la connexion est réessayée dans la page. Depuis la v2.6.3, la copie sert aussi quand l'hébergeur répond par une erreur.

Depuis la v2.6.5 : `sw.js` porte l'empreinte de chaque fichier ; à la mise à jour, le téléphone recopie de son ancienne copie ce qui n'a pas changé et ne télécharge que le reste.

[![6. Connexion, hors ligne et synchronisation](docs/archi/6-connexion-synchro.png)](docs/archi/6-connexion-synchro.png)

## 7. Chaîne de mise en ligne

De la demande à la production. La doc, les tests et la sauvegarde ne demandent pas d'accord ; tout changement de l'appli, si.

[![7. Chaîne de mise en ligne](docs/archi/7-mise-en-ligne.png)](docs/archi/7-mise-en-ligne.png)

## 8. Évolutions

Ce qui est arrivé en service, puis ce qui est envisageable. Rien d'envisageable n'est décidé ; les demandes en cours sont sur le kanban.

[![8. Évolutions](docs/archi/8-evolutions.png)](docs/archi/8-evolutions.png)

## Choix structurants et limites

| Choix | Pourquoi | Limite |
|---|---|---|
| Page web installable, sans magasin d'applis | un lien suffit, mise à jour sans rien faire | pas de notifications sur le téléphone pour l'instant |
| Pas de serveur à nous | gratuit, rien à administrer | dépend de GitHub, de Firebase et de leurs quotas gratuits |
| Un lien, puis un compte Google (3.4) | on sait qui entre, et le skipper peut retirer une personne | un compte Google et du réseau la première fois ; ce qui est déjà sur un téléphone retiré y reste |
| Hors ligne d'abord | utilisable en mer | les autres ne voient les ajouts qu'au retour du réseau |
| Photos d'idées dans la base | pas de stockage en plus à gérer | photos réduites et de taille limitée |
| Code public | hébergement gratuit | programme et photos de l'appli visibles par tous ; aucune donnée d'équipage dans le code |
| ✅ Écriture réservée aux voyages déclarés (ticket #74) | un inconnu ne peut pas remplir la base et épuiser le quota gratuit | chaque nouveau voyage demande de republier les règles ; les lectures ne sont pas limitées |

Les règles Firebase ont leurs propres tests, sur un faux Firebase : ce qui doit être refusé l'est.

## Où est le code

| Fichier | Rôle |
|---|---|
| `_source/app.html`, `app.css`, `app/` | écrans, styles, carte, programme, fiches, infos |
| `_source/ext.js`, `ext/`, `ext.css` | équipage et mode skipper, un fichier par sujet (dont photos en grand et feuille de route à imprimer) |
| `_source/donnees/` | contenu du voyage : dates, escales, textes, budget, urgences (✅) |
| `_source/securite.js`, `brevet.js` | contenu des fiches de sécurité et du quiz |
| `_source/core.js` | calculs et nettoyage des données reçues |
| `_source/demo.js` | données d'essai, en recette seulement |
| `_source/demo-page/`, `_source/donnees/demo/` | démo à partager, page `demo/` : la même appli avec des voyages inventés, mémoire de la seule page, aucune base |
| `demo/` | démo fabriquée, publiée avec l'appli |
| `cartes/` | carte détaillée par zone, bibliothèques et polices, à télécharger |
| `_source/geo/` | côtes et routes de la carte |
| `_source/fb-entry.js` | branchement à Firebase |
| `_source/v3/` | la 3.0 (✅ en service) : `essais/` (base inventée, prises d'essai) n'entre que dans la recette, rien n'entre dans la démo ; `fb/entree.js` est l'entrée de `fb.js` ; voyages passés (`voyage*.js`) et l'Ionienne en base, modifiable par le skipper (le bateau d'un voyage passé `voyage-bateau*.js`, #488 : fichier `.bateau` à part, rangé dans `traces`, `bateau` et ses images ; `contenu*.js`, #440 : la base fait foi, puis la copie du téléphone, puis le contenu du code), un second voyage à venir (`second-*.js`, `tot/choix.js` chargé avant tout calcul, branché dans `app.html` et `ext/` par les fonctions `co…`, #441 : un voyage ouvert à la fois, l'appli reçoit sa clé à la place de celle de l'Ionienne), le passage en historique (`voyage-histoire*.js`, #407 : la croisière est recopiée en voyage passé, puis une marque en base ferme son lien ; rien n'en est effacé ; ses notes d'écriture servent aussi à annoncer un refus arrivé après une fermeture, `hiReverifie`, #423). Lien d'invitation pas encore vérifié : `coNouveauLien` note ce que le téléphone ouvrait, `lienControle` (`ext/socle.js`) conclut quand la base a répondu, `coRemet` y revient (#282) |
| `_source/sw.js` | hors ligne |
| `_source/scripts/` | fabrication de la page, contrôles bloquants, preuve qu'un rangement ne change rien |
| `_source/backup/` | sauvegarde et restauration |
| `_source/tests/` | tests ([catalogue](_source/tests/TESTS.md)) |

Les règles de travail détaillées sont dans [CLAUDE.md](CLAUDE.md). Les agents, les verrous et la chaîne de travail sont décrits dans [CHAINE-AGENTIQUE.md](CHAINE-AGENTIQUE.md).
