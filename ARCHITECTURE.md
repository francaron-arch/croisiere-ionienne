# Comment l'appli est construite

État au **23/12/2026**. Version de l'équipage : **v1.14**. Ce document explique, sans jargon, de quoi l'appli est faite. Le détail des règles de travail est dans [CLAUDE.md](CLAUDE.md).

✅ en service · 🧪 en essai (recette) · ⏳ prévu, pas encore en marche

## Vue d'ensemble

```mermaid
flowchart TD
    Tel["📱 Téléphone<br/>l'appli, utilisable hors ligne"]
    Pages["GitHub Pages<br/>héberge l'appli"]
    Base[("Firebase<br/>données partagées")]
    Ext["Services extérieurs<br/>météo, lieux, photos"]
    Copie["GitHub privé<br/>sauvegardes ⏳"]

    Pages -- "envoie l'appli et ses mises à jour" --> Tel
    Tel <-- "lit et écrit" --> Base
    Tel -- "interroge" --> Ext
    Base -. "copie chaque lundi ⏳" .-> Copie
```

## L'appli sur le téléphone ✅

C'est une page web qu'on peut installer sur l'écran d'accueil. Il n'y a pas de serveur à nous : GitHub envoie des fichiers, et tout le reste se passe sur le téléphone.

- **Hors ligne** : l'appli, les fiches, la carte et les photos sont gardées sur le téléphone. Les données d'équipage aussi (dernière copie reçue) ; les ajouts partent au retour du réseau. La météo a besoin du réseau.
- **Mises à jour** : la nouvelle version arrive quand on rouvre l'appli avec du réseau.

## Qui voit quoi

| Qui | Comment il entre | Ce qu'il peut faire |
|---|---|---|
| Équipage | lien d'invitation | tout lire ; écrire idées, votes, caisse, courses, résas |
| Skipper | lien skipper ✅, ou compte Google 🧪 | en plus : programme, journées, annonces, lien visiteur |
| Visiteur | lien visiteur | regarder seulement, sans les prénoms |

**Le lien d'invitation est la clé** : toute personne qui l'a peut lire et écrire les données de l'équipage. Il ne se partage qu'avec l'équipage.

## Les données partagées (Firebase) ✅

```mermaid
flowchart LR
    E["Équipage"] <--> V["Dossier<br/>du voyage"]
    S["Skipper"] --> P["Programme<br/>et annonces"]
    S --> Pub["Vitrine sans<br/>les prénoms"]
    Pub --> Vis["Visiteur"]
```

- **Dossier du voyage** : équipage, idées, votes, qui apporte quoi, courses, caisse, résas, réglages.
- **Programme et annonces** : lus par tout l'équipage, écrits par le skipper seul.

- Chaque appareil se connecte tout seul, sans compte à créer.
- Les droits sont fixés par les règles de sécurité ([firestore.rules](firestore.rules)), collées à la main dans la console Firebase.
- L'appli nettoie tout ce qu'elle reçoit avant de l'afficher.

## Services extérieurs ✅

| Service | Sert à |
|---|---|
| Open-Meteo | vent et mer dans l'onglet Météo |
| OpenStreetMap (Photon, Nominatim) | chercher un lieu pour une idée |
| Wikipédia et Wikimedia Commons | descriptions et photos |
| Google Fonts | la police d'écriture |
| Navily, Météo Consult, Windy | simples liens, ouverts à côté |

La carte est dessinée par l'appli à partir de ses propres données : elle marche sans réseau.

## Les trois dépôts GitHub

| Dépôt | Visibilité | Contenu |
|---|---|---|
| `croisiere-ionienne` ✅ | public | le code et la vraie appli |
| `croisiere-ionienne-recette` 🧪 | public | la copie d'essai, installable à part |
| `croisiere-ionienne-sauvegardes` ⏳ | **privé** | les copies des données |

Les dépôts publics ne contiennent ni clé d'accès au voyage ni données de l'équipage.

## La mise en ligne ✅

```mermaid
flowchart TD
    C["Changement du code"] --> Q{"Évolution<br/>ou petit correctif ?"}
    Q -- "évolution" --> R["Recette<br/>essai sur téléphone"]
    R -- "feu vert du skipper" --> T
    Q -- "correctif" --> T{"Tests automatiques"}
    T -- "réussis" --> Prod["Vraie appli"]
    T -- "échec" --> Stop["Rien n'est publié"]
```

La recette a ses propres données, à part de celles de l'équipage, et se reconnaît à son bandeau orange.

## La sauvegarde ⏳

Le programme de sauvegarde et de restauration est écrit, testé et installé, mais **aucune copie des vraies données n'a encore été faite** : il manque l'accès à Firebase. Prévu : une copie chaque lundi, gardée environ un mois (au moins les 4 dernières), et une restauration à la demande.

## En essai et à venir

- 🧪 **Connexion Google du skipper** (v1.15) : en recette seulement.
- 🧪 **Recette dans son propre dépôt** : utilisée pour la v1.15. La version en production garde encore l'ancienne méthode (dossier `recette/`), remplacée avec la v1.15.
- ⏳ **Accès de sauvegarde en lecture seule**, puis première copie réelle.

## Où est le code

| Fichier | Rôle |
|---|---|
| `_source/app.html` | la page : écrans, carte, fiches, programme |
| `_source/ext.js` et `ext.css` | l'espace équipage et le mode skipper |
| `_source/core.js` | les calculs (caisse) et le nettoyage des données reçues |
| `_source/fb-entry.js` | le branchement à Firebase |
| `_source/sw.js` | le fonctionnement hors ligne |
| `_source/backup/` | la sauvegarde et la restauration |
| `_source/tests/` | les tests ([catalogue](_source/tests/TESTS.md)) |

`index.html`, `fb.js` et `sw.js` à la racine sont **fabriqués** à partir de `_source/` : on ne les modifie pas à la main.
