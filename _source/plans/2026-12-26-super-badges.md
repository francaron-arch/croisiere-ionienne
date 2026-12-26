# Badges par catégorie et super badges (v2.13.0)

Demandé par François le 26/12/2026 : « il faut regrouper les badges et avoir des super badges quand on a validé une catégorie », puis « Go » sur la maquette.

## But
Voir d'un coup d'œil combien de badges on a, par catégorie, et décrocher un super badge quand toute une catégorie est validée.

## Ce qui change
- Onglet Jeu, sous le podium : « Mes badges : N sur 21 » (« Gagne ton premier badge » sans aucun), la règle des séries et des épreuves, puis une ligne par catégorie (rond du super badge, « N sur M badges », séries à jouer comme avant), qui se déplie. Les deux épreuves du bord forment une cinquième catégorie et remplacent leur titre à part.
- Fin de partie : quand le badge gagné termine une catégorie, « Super badge gagné : <catégorie> » sous le badge.
- Équipage : les super badges de chacun à côté de son prénom, avant les badges ; le message au toucher les nomme.
- Calcul : fonction pure `superBadges` dans `core.js`, à partir des badges. Aucune donnée, aucun droit, aucune règle Firestore nouvelle.
- Fichiers : `core.js`, `ext/securite.js`, `ext/jeu.js`, `ext/equipage.js`, `ext.css`.

## Ce qui pourrait casser
- Onglet Jeu : familles repliées, famille ouverte d'office, « Série suivante », retour « ← Les séries », badge en grand.
- Cas tordus : aucun badge ; tous ; badges gagnés avant la mise à jour (super badge affiché sans rejouer) ; rejouer un badge gagné (pas de nouvelle annonce) ; badge inconnu sur une fiche ; téléphone sans prénom ou prêté ; fiche pas encore reçue ; hors ligne ; après le départ ; petit écran ; thème sombre ; lecteur d'écran.
- Le visiteur n'a ni jeu ni équipage : rien de plus pour lui.

## Tests
- Unitaire : `superBadges` (catégorie vide, incomplète, complète, badge inconnu ou en double).
- Écran : liste par catégorie, super badge à la dernière série, pas au rejeu, équipage, petit écran.

## Bilan (après le push)

En service le 26/12 avec la 2.15.1. Rien remonté par François ni en production à la mise en ligne.
