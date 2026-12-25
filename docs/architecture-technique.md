# Architecture technique

État au 25/12/2026. En service : v2.2.0. En recette : v2.6.0 (🧪), mise en service en cours.

![Le code et sa fabrication](archi/4-code.png)

Les chiffres de la planche (taille, nombre de tests) datent d'une version précédente.

## Langages et bibliothèques

| Quoi | Avec | Version |
|---|---|---|
| Appli | HTML, CSS, JavaScript sans *framework* (pas de grosse boîte à outils), carte dessinée en SVG | |
| Base et connexion | SDK Firebase (la bibliothèque de Google) | 11.10.0 |
| Assemblage de cette bibliothèque | esbuild | 0.28.2 |
| Photos d'iPhone (format HEIF) | libheif (décodeur libre, licence LGPL) | 1.19.8 |
| Fabrication et contrôles | scripts Python | |
| Robots | Node.js, firebase-admin | 22 ; 13 |

Aucune nouvelle dépendance n'entre sans être justifiée : un contrôle la refuse.

## Fabrication

Les sources sont dans `_source/` : `app/` (carte, programme, fiches, infos), `ext/` (équipage et skipper), `donnees/` (le contenu du voyage, séparé du code), `core.js` (les calculs et le nettoyage des données reçues).

`build_repo.py` recolle le tout en **une seule page**, `index.html` (environ 620 Ko, 690 en 2.6.0), prépare la copie hors ligne (`sw.js`) et, à la demande, `fb.js` (environ 500 Ko). Ces trois fichiers sont **fabriqués** : on ne les modifie pas à la main.

La version est dans `_source/VERSION` : correctif (dernier chiffre), nouvelle fonction (milieu), refonte (premier).

## Hébergement

| Lieu | Contenu |
|---|---|
| GitHub Pages, dépôt `croisiere-ionienne` (public) | code et appli en service |
| GitHub Pages, dépôt `croisiere-ionienne-recette` (public) | appli d'essai |
| Dépôt privé des sauvegardes | copies de la base, retours, totaux d'usage |
| Dépôt privé du suivi | tickets et flux automatique |
| Firebase, projet `croisiere-ionienne` | connexion et base |

`config.js` contient les identifiants publics du projet Firebase : ce ne sont pas des secrets. La protection vient des règles de la base.

## Stockage

![Modèle de données](archi/5-donnees.png)

- **Base** : un dossier par voyage, avec une rubrique par sujet (équipage, idées, votes, listes, résas, annonces, programme, journées, carnet, bateau, quiz…). La recette a ses dossiers à part. Détail des champs et droits : planche 5 et [firestore.rules](../firestore.rules).
- 🧪 Deux rubriques de plus : les notes d'équipage et les totaux d'usage de la semaine.
- **Téléphone** : la copie hors ligne de l'appli, la copie locale de la base, et de petits réglages (clé du voyage, prénom, sac, annonces vues).
- **Restent sur le téléphone** : la position GPS (jamais enregistrée ni envoyée) et la liste « Mon sac ».

## Tests

| Contrôle | Vérifie |
|---|---|
| Tests unitaires (`unit.js`) | les calculs et les filtres : 73 en 2.2.0, 92 en 2.6.0 |
| Tests de bout en bout (`e2e.js`, navigateur automatique Puppeteer) | les parcours à l'écran, avec de fausses données : 110 en 2.2.0, 150 en 2.6.0 |
| Faux Firebase (émulateur) | les droits, la sauvegarde et la restauration |
| ESLint | les erreurs de code |
| `controles.py` | secrets, dépendances, tests retirés, correctif sans test, contenu écrit dans le code |
| `check_docs.py` | documentation, version et catalogue à jour |
| CodeQL (GitHub) | analyse de sécurité, à titre d'alerte |

Le [catalogue](../_source/tests/TESTS.md) dit ce qui se teste aussi à la main sur un vrai téléphone.

## Mise en ligne

![Chaîne de mise en ligne](archi/7-mise-en-ligne.png)

1. Une branche (une copie de travail) par ticket.
2. `recette.py` exige les avis de relecture, la doc et les tests, puis publie la recette.
3. Le skipper essaie, puis donne son accord pour une version précise.
4. La référence (`main`) ne change que par une demande de fusion aux tests verts.
5. Le robot de mise en production refait les tests, publie, compare le site au code et pose une étiquette `prod/…`, le journal des mises en service.
6. Retour arrière : la même chose avec une version précédente.

## Sauvegarde

Chaque lundi ; copies gardées environ un mois et toujours les 4 dernières. La restauration est répétée chaque mois sur une fausse base. Règle : [sauvegarde.md](../.claude/rules/sauvegarde.md).
