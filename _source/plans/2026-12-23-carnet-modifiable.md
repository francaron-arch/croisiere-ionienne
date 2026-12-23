# Modifier les souvenirs du carnet (v1.23.0)

Demandé par François le 23/12/2026 : « Pour le carnet, il faudra rendre les éléments modifiables ». Droits confirmés par lui : le skipper tout, un équipier sa proposition tant qu'elle n'est pas publiée. Ticket de suivi #51.

## But
Corriger le jour, le mot ou la photo d'un souvenir sans le refaire.

## Ce qui change
- `ext.js` : bouton « Modifier », formulaire prérempli ; `core.js` : `cnPatch`. Aucune règle Firebase, aucun champ nouveau.

## Ce qui pourrait casser
- Proposition publiée pendant la correction, deux corrections en même temps, correction hors ligne (peut être perdue si la proposition est publiée avant le retour du réseau).
- La limite « sa proposition » ne tient qu'à l'écran (les propositions sont ouvertes à l'équipage dans les règles).

## Tests
- U40, E27, E28.

## Aussi dans la livraison
Demandé par François le 23/12 : fermer « Préparer ensemble » ou les infos ramène à l'écran d'origine ; Infos en 4 onglets ; Brevet du mousse dans Préparer ensemble (badges gardés, même clé) ; nom du bateau qui suit la fiche (rien de plus publié aux visiteurs).

## Bilan (après le push)
Voir l'historique de `TESTS.md`.
