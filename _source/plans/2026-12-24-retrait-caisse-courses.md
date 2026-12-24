# Retrait de la caisse de bord et de la liste de courses (v1.24.0)

Demandé par François le 24/12/2026 : « la caisse c'est une galère pour rien, tout le monde a Tricount […] Idem pour les courses, tout le monde a listonic ».

## But
Une appli plus simple : Tricount et Listonic font mieux ces deux choses.

## Ce qui change
- Les rubriques Caisse et Avitaillement disparaissent. « Listes » garde « Qui apporte quoi », « Groupe » garde Équipage et Résas & infos.
- À bord, l'espace équipage s'ouvre sur les résas (il s'ouvrait sur les courses).
- Calculs de la caisse retirés de `core.js`, données d'essai comprises.
- Données : rien n'est effacé. `shop` et `exp` restent dans la base et la sauvegarde ; l'appli ne les lit plus. Règles Firestore inchangées.
- Retour arrière : republier la version précédente, qui relit les mêmes données. Seule réserve : une personne retirée entre-temps ne fige plus les anciennes dépenses « pour tout le monde ».

## Ajouts du 24/12 (réponses de François)
- Accueil : « Vol, bateau, budget » devient « Infos et sécurité », avec un bouton « Urgences ».
- Le Brevet du mousse a son onglet « Jeu » dans Préparer ensemble.
- Le carnet passe dans Infos › À bord ; droits inchangés. L'espace équipage s'ouvre à bord sur les résas.

## Ce qui pourrait casser
- Ordre des onglets selon la période, onglet à rubrique unique, retrait d'une personne (il réécrivait les anciennes dépenses).

## Tests
- E33 et E34 (nouveaux), V1 complété, E23, I1, I8, E15, E27, E29 adaptés. U1 à U6, U22, U41, E4, E6, E12, E31 retirés avec la fonction (notés dans `controles-autorises.txt`).

## Bilan (après le push)
