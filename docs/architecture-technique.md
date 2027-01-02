# Architecture technique

État au 02/01/2027. En service chez l'équipage : v4.4.14.

![Le code et sa fabrication](archi/4-code.png)

## Langages et bibliothèques

| Quoi | Avec | Version |
|---|---|---|
| Appli | HTML, CSS, JavaScript sans *framework* (pas de grosse boîte à outils), carte dessinée en SVG | |
| Vraie carte à télécharger | MapLibre (affichage), PMTiles (format du fichier), police Noto Sans ; données OpenStreetMap | 5.24.2 ; 4.5.0 |
| Base et connexion | SDK Firebase (la bibliothèque de Google) | 11.10.0 |
| Assemblage de cette bibliothèque | esbuild | 0.28.2 |
| Photos d'iPhone (format HEIF) | libheif (décodeur libre, licence LGPL) | 1.19.8 |
| Fabrication et contrôles | scripts Python | |
| Robots | Node.js, firebase-admin | 22 ; 13 |

Aucune nouvelle dépendance n'entre sans être justifiée : un contrôle la refuse.

## Fabrication

Les sources sont dans `_source/` : `app/` (carte, programme, fiches, infos), `ext/` (équipage et skipper), `donnees/` (le contenu du voyage, séparé du code : dates, règles d'une journée, vitesse du bateau, phrases sur le vent ; `donnees/demo/` pour la démo ; des textes et la carte restent écrits pour l'Ionienne dans le code, tickets #440 et #441), `demo-page/` (l'entrée de la démo), `v3/` (entrée avec Google, pages d'ouverture, lien des proches, voyages passés et « Bilan », second voyage et import, historique, contenu modifiable, conversion du voyage), `usage-regles.js` (les calculs de « Ce qui sert »), `journal.json` (les groupes du journal des versions), `core.js` (les calculs et le nettoyage des données reçues).

`build_repo.py` recolle le tout en **une seule page**, `index.html` (environ 2,5 Mo), prépare la copie hors ligne (`sw.js`) et, à la demande, `fb.js` (environ 500 Ko). Il fabrique aussi la démo (`demo/`, par `demo_page.py`). Ces fichiers sont **fabriqués** : on ne les modifie pas à la main. Le dossier `cartes/` (environ 13 Mo, zone de Naples de la démo comprise) est préparé à part par `carte_zone.py`, et n'entre pas dans la copie hors ligne ordinaire.

La version est dans `_source/VERSION` : correctif (dernier chiffre), nouvelle fonction (milieu), refonte (premier).

## Hébergement

| Lieu | Contenu |
|---|---|
| GitHub Pages, dépôt `croisiere-ionienne` (public) | code, appli en service, démo et fichiers de la vraie carte |
| GitHub Pages, dépôt `croisiere-ionienne-recette` (public) | appli d'essai |
| Dépôt privé des sauvegardes | copies de la base, retours, totaux d'usage |
| Dépôt privé du suivi | tickets et flux automatique |
| Firebase, projet `croisiere-ionienne` | connexion et base |

`config.js` contient les identifiants publics du projet Firebase : ce ne sont pas des secrets. La protection vient des règles de la base.

## Stockage

![Modèle de données](archi/5-donnees.png)

- **Base** : un dossier par voyage, avec une rubrique par sujet (équipage, idées, votes, listes, résas, annonces, programme, journées, carnet, bateau, quiz…). La recette a ses dossiers à part. Détail des champs et droits : planche 5 et [firestore.rules](../firestore.rules).
- D'autres rubriques : les notes d'équipage, les manœuvres (niveaux réussis) et les totaux d'usage de la semaine.
- **Voyage converti** (4.0) : les photos dans leur propre rubrique, une par fiche, et l'original gardé pour annuler. Disponible, pas encore fait sur les vraies données.
- **Entrée avec Google** : à part des voyages (`portes/…` : état de la porte, code du lien, inscrits, retirés ; `comptes/…` : les croisières d'un compte ; les demandes de lecture dans `voyages/…`). Ces listes contiennent des adresses et ne sont pas sauvegardées.
- Les **voyages passés** sont rangés à part (`voyages/…`), lus par le skipper et les personnes désignées. Chaque accès porte un statut et un prénom. Le lien d'album est chiffré (AES-GCM, un chiffrement standard) avec une clé propre au voyage, rangée à part et jamais sauvegardée. Le contenu de la croisière, une fois copié dans la base par le skipper, se modifie depuis l'appli ; le code en garde une copie de secours.
- **Téléphone** : la copie hors ligne de l'appli (une nouvelle version ne reprend que les fichiers changés), la copie locale de la base, la vraie carte et la météo si on les a téléchargées, les photos d'un voyage converti, et de petits réglages (clé du voyage, prénom, sac, annonces vues, changements de programme déjà vus, gestes déjà comptés dans la semaine, ajout ou correction au carnet pas encore envoyé, photos comprises, remarques non parties, suppressions en attente, dernier groupe de nouveautés noté).
- **La position GPS** : « Ma position » (carte et fiche radio) ne l'enregistre ni ne l'envoie. Seules exceptions, au carnet et pendant la croisière : le lieu noté avec une photo du jour (décochable) et « On est là » ; arrondie à environ 100 m, gardée seulement dans la zone des escales, lue par l'équipage, jamais par les visiteurs.
- **Photos du bateau** remplacées et **livre de bord** : dans les rubriques du bateau et du carnet.
- **Reste sur le téléphone** : la liste « Mon sac ».

## Tests

| Contrôle | Vérifie |
|---|---|
| Tests unitaires (`unit.js`) | les calculs et les filtres : 377 au catalogue en 4.4.14 |
| Tests de bout en bout (`e2e.js`, navigateur automatique Puppeteer) | les parcours à l'écran, avec de fausses données : 354 au catalogue en 4.4.14, plus 152 dans des suites à part pour les voyages, répartis sur plusieurs machines de GitHub |
| Faux Firebase (émulateur) | les droits, la sauvegarde et la restauration |
| ESLint | les erreurs de code |
| `controles.py` | secrets, dépendances, tests retirés, correctif sans test, contenu écrit dans le code |
| `check_docs.py` | documentation, version et catalogue à jour |
| CodeQL (GitHub) | analyse de sécurité, à titre d'alerte |

Le [catalogue](../_source/tests/TESTS.md) dit ce qui se teste aussi à la main sur un vrai téléphone.

## Mise en ligne

![Chaîne de mise en ligne](archi/7-mise-en-ligne.png)

1. Une branche (une copie de travail) par ticket.
2. `recette.py` exige les avis de relecture, la doc et les tests, puis publie la recette. Les tickets finis pendant qu'une recette est en test partent ensemble dans la suivante.
3. Le skipper essaie, puis donne son accord pour une version précise.
4. La référence (`main`) ne change que par une demande de fusion aux tests verts.
5. Le robot de mise en production refait les tests, publie, compare chaque fichier publié au code et pose une étiquette `prod/…`, le journal des mises en service.
6. Retour arrière : la même chose avec une version précédente.

## Sauvegarde

Chaque lundi, et programmée chaque nuit du 21 au 29 août (les photos de la croisière) ; copies gardées environ un mois et toujours les 4 dernières. Une restauration laisse le lien visiteur du jour tel qu'il est. La copie garde aussi qui est le skipper (un identifiant technique, sans nom) : une restauration complète lui rend ce rôle s'il a disparu, sans jamais remplacer un autre compte (copies faites à partir de la 2.17.1). La restauration est répétée chaque mois sur une fausse base. Après une base perdue, les liens d'album sont à recoller, et le skipper rouvre la porte, coupe le lien et refait les retraits. Depuis la 2.26.0, les futurs voyages passés sont copiés à part, un par un, et se restaurent sans toucher à la croisière ni redonner un accès ; les robots du dépôt privé sont à jour. Pas encore essayé avec un vrai voyage (il n'y en a pas, à vérifier avant le premier). Règle : [sauvegarde.md](../.claude/rules/sauvegarde.md).
