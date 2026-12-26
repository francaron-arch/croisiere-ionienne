# L'appli lit un « voyage » (v2.21.0)

Demandé par François le 26/12/2026 : « les infos ne devraient pas être dans le code mais en base de données », l'Ionienne « passe aussi en base dès maintenant ».

## But
Première marche : le code cesse de supposer quels jours composent le voyage et à quelle heure on y vit. Rien ne change à l'écran.

## Ce qui change
- Un test fige les identifiants du voyage actuel (jours, escales, sorties, trajets, photos), ceux que les données de l'équipage désignent. On peut en ajouter, pas en renommer ni en retirer.
- La fiche du voyage (`donnees/voyage.js`) dit le rôle de chaque jour (arrivée, départ, fin de navigation, option longue, jour par défaut), l'escale de base et le fuseau sur place. Le code lit ces rôles.
- Aucune donnée Firestore, aucune règle.

## Reporté à la marche suivante
Paquet unique vérifié, textes d'accueil, zones de carte, voyage à cheval sur deux mois, voyage sans option longue.

## Ce qui pourrait casser
- L'ordre de déclaration : les rôles sont posés en tête de `app/base.js`, avant le premier calcul du programme.
- Retouches du programme enregistrées, mode skipper, visiteur, hors ligne, téléphone à l'heure de Paris.

## Tests
- U170 (identifiants figés et rôles), toute la suite, `ecrans.js` avant et après à trois dates.

## Bilan (après le push)
En service le 26/12 avec la 2.24.5. Rien remonté par François ni en production à la mise en ligne.
