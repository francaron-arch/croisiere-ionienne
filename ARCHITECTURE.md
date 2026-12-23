# Architecture de l'appli

État au **23/12/2026**. Version de l'équipage : **v1.14**.

✅ en service · 🧪 en essai (recette) · ⏳ pas encore en marche

1. [Fonctionnelle](#1-architecture-fonctionnelle) : à quoi sert l'appli, et pour qui
2. [Solution](#2-architecture-solution) : de quelles briques elle est faite
3. [Technique](#3-architecture-technique) : comment ça marche à l'intérieur

---

## 1. Architecture fonctionnelle

```mermaid
flowchart LR
    Sk["Skipper"] --> Pil["Piloter"]
    Eq["Équipier"] --> Dec["Découvrir"]
    Eq --> Pre["Préparer<br/>ensemble"]
    Eq --> Nav["Naviguer"]
    Vis["Visiteur"] --> Dec
```

### Les acteurs

| Acteur | Qui c'est | Ses droits |
|---|---|---|
| Équipier | a reçu le lien d'invitation | tout lire, participer à la préparation |
| Skipper | un équipier avec des droits en plus | modifier le programme, annoncer, inviter des visiteurs |
| Visiteur | a reçu le lien visiteur | regarder seulement, sans les prénoms |

### Les fonctions par domaine

| Domaine | Fonctions |
|---|---|
| **Découvrir** le programme | accueil en photos, carte, jour par jour, fiches des escales (mouillages et ports distingués), infos sur le voyage, le bateau et le budget |
| **Préparer** ensemble | idées avec photos et 👍, votes, qui apporte quoi, avitaillement, caisse de bord, résas et infos, liste de l'équipage |
| **Naviguer** | programme et carte hors ligne, météo vent et mer, liens Navily et météo marine sur les fiches |
| **Piloter** (skipper) | modifier fiches et journées, ajouter ou retirer un spot, publier une annonce, créer ou couper le lien visiteur |

### Les parcours principaux

- **Rejoindre** : ouvrir le lien d'invitation → donner son prénom → participer.
- **Proposer une escale** : chercher un lieu → publier l'idée → les autres votent 👍 → le skipper l'ajoute au programme.
- **Partager les frais** : noter la dépense → la caisse calcule qui doit combien à qui.
- **Prévenir l'équipage** : le skipper publie une annonce → elle s'affiche sur l'accueil → chacun touche « OK, vu ».
- **Montrer à un proche** : le skipper crée le lien visiteur → le proche regarde, sans rien modifier.
- **En mer** : ouvrir l'appli sans réseau → programme, carte et listes sont là.

---

## 2. Architecture solution

```mermaid
flowchart TD
    Pages["GitHub Pages<br/>héberge l'appli ✅"] --> Tel["📱 Appli installée<br/>sur le téléphone ✅"]
    Tel <--> Base[("Firebase<br/>données partagées ✅")]
    Tel <--> Ext["Services web<br/>météo, lieux, photos ✅"]
    Base -.-> Copie["Dépôt privé<br/>sauvegardes ✅"]
```

### Les briques

| Brique | Rôle |
|---|---|
| Appli web installable | tous les écrans et les calculs, sur le téléphone |
| GitHub Pages | distribue l'appli et ses mises à jour |
| Firebase (base Firestore) | garde les données de l'équipage et vérifie les droits |
| GitHub Actions | teste, met en ligne, sauvegarde |

Il n'y a **pas de serveur à nous** : rien à administrer.

### Les échanges

| Avec | Ce qui passe |
|---|---|
| Firebase | données de l'équipage, dans les deux sens |
| Open-Meteo | prévisions de vent et de mer |
| OpenStreetMap (Photon, Nominatim) | recherche d'un lieu |
| Wikipédia, Wikimedia Commons | descriptions et photos |
| Google Fonts | police d'écriture |
| Navily, Météo Consult, Windy | simples liens, ouverts à côté |

### Les environnements

| Environnement | Données | Usage |
|---|---|---|
| Production ✅ | celles de l'équipage | l'appli de tous |
| Recette ✅ | d'essai, séparées (même projet Firebase) | essayer une évolution sur un vrai téléphone |
| Démo ✅ | restent sur l'appareil | tests automatiques |

Trois dépôts GitHub : `croisiere-ionienne` (public : code et production), `croisiere-ionienne-recette` (public : recette), `croisiere-ionienne-sauvegardes` (privé : copies des données).

---

## 3. Architecture technique

### Le modèle de données Firebase

```mermaid
flowchart LR
    Base[("Firestore")] --> T["trips<br/>un voyage"]
    Base --> Pub["pub<br/>la vitrine"]
    Base --> Sk["skippers<br/>qui publie"]
```

Les rubriques d'un voyage :

| Rubrique | Contenu | Qui écrit |
|---|---|---|
| `crew` | prénoms et appareils de chacun | équipage |
| `ideas` | idées, position, photo, 👍 | équipage |
| `polls` | questions, choix, votes | équipage |
| `bring`, `shop` | qui apporte quoi, courses par escale | équipage |
| `exp` | dépenses en centimes, payeur, bénéficiaires | équipage |
| `docs` | résas et infos | équipage |
| `conf` | réglages, dont le lien visiteur | équipage |
| `news` | annonces | skipper |
| `prog`, `days` | **seulement les modifications** du programme | skipper |
| `meta`, `skdev` | qui a les droits du skipper | protégé |

Le programme d'origine (escales, journées, carte) est dans le code. La base ne garde que ce que le skipper change, et l'appli superpose les deux.

### Authentification et droits

- **Équipier** ✅ : chaque appareil se connecte tout seul à Firebase, en anonyme. Ce qui donne accès au voyage, c'est la clé contenue dans le lien d'invitation. Le prénom est déclaré, pas vérifié.
- **Skipper** ✅ : un lien avec un code rattache l'appareil.
- **Skipper** 🧪 : un compte Google, enregistré une seule fois comme propriétaire du voyage. Il remplace alors le code.
- **Visiteur** ✅ : lit une copie publiée à part (la vitrine), sans les prénoms.
- **Contrôle** : Firebase applique les règles de sécurité ([firestore.rules](firestore.rules)), collées à la main dans sa console. L'appli nettoie aussi tout ce qu'elle reçoit avant de l'afficher.

### Hors ligne et synchro ✅

- Un « service worker » garde l'appli et les photos sur le téléphone. La page est cherchée d'abord sur le réseau (4 secondes au plus), puis dans cette copie.
- La base garde aussi une copie locale des données. Les ajouts faits sans réseau partent à son retour.
- Avec du réseau, les changements des autres arrivent en direct. Si deux personnes modifient la même chose, la dernière écriture gagne.
- La météo demande du réseau.

### La chaîne de mise en ligne ✅

1. Le code est dans `_source/`. Un script fabrique `index.html`, `fb.js` et `sw.js`, qu'on ne modifie pas à la main.
2. Tout changement de l'appli, même un petit correctif, passe d'abord en **recette**. La vraie appli ne change que si le skipper le demande, et la chaîne bloque le reste. La doc, les tests et la sauvegarde passent sans cet accord.
3. La **livraison** déclenche les contrôles : documentation à jour, ESLint (erreurs de code), tests unitaires, test de sauvegarde sur un faux Firebase, tests dans un navigateur.
4. Tout est vert : publication. Sinon rien n'est publié.
5. CodeQL cherche à part des failles de sécurité. Il n'empêche pas la publication.

Les règles Firebase ont leurs propres tests, sur un faux Firebase : ce qui doit être refusé l'est.

### La sauvegarde ✅

- **Rythme** : chaque lundi, copie de tous les voyages (hors recette) vers le dépôt privé, gardée environ un mois et au moins les 4 dernières.
- **Accès** : un compte technique Firebase en lecture seule. Pour restaurer, on lui ajoute le droit d'écrire, le temps de l'opération.
- **État au 23/12** : première copie des vraies données faite, lancée à la main. Le passage automatique du lundi n'a pas encore eu lieu, et la restauration n'a été essayée que sur un faux Firebase.

### Les choix structurants et leurs limites

| Choix | Pourquoi | Limite |
|---|---|---|
| Page web installable, sans magasin d'applis | un lien suffit, mise à jour sans rien faire | pas de notifications sur le téléphone pour l'instant |
| Pas de serveur à nous | gratuit, rien à administrer | dépend de GitHub, de Firebase et de leurs quotas gratuits |
| Un lien comme clé | aucun compte à créer | qui a le lien peut lire et écrire ; on ne retire pas l'accès à une seule personne |
| Hors ligne d'abord | utilisable en mer | les autres ne voient les ajouts qu'au retour du réseau |
| Photos d'idées dans la base | pas de stockage en plus à gérer | photos réduites et de taille limitée |
| Code public | hébergement gratuit | programme et photos de l'appli visibles par tous ; aucune donnée d'équipage dans le code |

---

## Ce qui arrive

- 🧪 **Connexion Google du skipper** (v1.15), en recette.
- 🧪 **Recette dans son propre dépôt** : déjà utilisée pour les essais. La documentation de travail en production décrit encore l'ancienne méthode, remplacée avec la v1.15.

## Où est le code

| Fichier | Rôle |
|---|---|
| `_source/app.html` | écrans, carte, fiches, programme d'origine |
| `_source/ext.js`, `ext.css` | équipage et mode skipper |
| `_source/core.js` | calculs (caisse) et nettoyage des données reçues |
| `_source/fb-entry.js` | branchement à Firebase |
| `_source/sw.js` | hors ligne |
| `_source/backup/` | sauvegarde et restauration |
| `_source/tests/` | tests ([catalogue](_source/tests/TESTS.md)) |

Les règles de travail détaillées sont dans [CLAUDE.md](CLAUDE.md).
