# L'appli lit un « voyage » (v2.17.1)

Demandé par François le 26/12/2026 : « les infos ne devraient pas être dans le code mais en base de données », l'Ionienne « passe aussi en base dès maintenant ».

## But
Première marche : tout ce qui décrit le voyage est rassemblé en un seul paquet, vérifié, que l'appli lit. Il vient encore du code. Rien ne change à l'écran. La marche suivante fera venir ce paquet de la base.

## Ce qui change
- Étape 0 : un test fige les identifiants du voyage actuel (jours, escales, trajets, photos), ceux que les données de l'équipage désignent. On peut en ajouter, pas en renommer ni en retirer.
- Les fichiers de `_source/donnees/` (données JavaScript) sont rassemblés par la construction en un paquet unique. Le code garde les mêmes noms (`DAYS0`, `STOPS`…), tirés du paquet en un seul endroit, avant le premier dessin.
- La fiche du voyage gagne ce que le code suppose aujourd'hui : premier et dernier jour, jours à option longue, fuseau, zone de la carte. Les identifiants de jours écrits en dur dans le code sont remplacés par ces rôles.
- Le grand titre et les textes de l'accueil entrent dans le paquet (ils deviendront modifiables par le skipper).
- `core.js` : une fonction pure qui accepte le paquet entier ou le refuse.
- Aucune donnée Firestore, aucune règle.

## Ce qui pourrait casser
- L'ordre de déclaration (une donnée lue avant d'être posée) : écran blanc.
- Mode skipper, visiteur, hors ligne, téléphone à l'heure de Paris, avant, pendant et après la croisière.
- Les retouches du programme déjà enregistrées (`prog`, `days`, `conf`) doivent s'appliquer comme avant.

## Tests
- `unit.js` : paquet complet accepté, paquet à trou refusé, identifiants figés, textes d'accueil.
- Toute la suite de bout en bout, et `ecrans.js` avant et après à plusieurs dates.

## Bilan (après le push)
