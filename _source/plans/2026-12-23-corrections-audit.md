# Corrections après les audits (v1.17.0)

Demandé par François le 23/12/2026 : « Ok » à la proposition de corriger en recette.

## But
Fiabiliser l'appli : règles des vitrines, « Forcer la mise à jour », carte de la semaine sur petit écran, informations non vérifiées (vols, eau douce) affichées comme telles.

## Ce qui change
- `firestore.rules` (vitrines lues par leur clé seulement), `_source/app.html`, `_source/sw.js` (le cache des polices n'est plus effacé à chaque mise à jour), tests.

## Ce qui pourrait casser
- La version en ligne, qui partage les règles : essayée sur l'émulateur avec les nouvelles.
- Le cadrage de la carte sur grand écran : inchangé quand la carte visible dépasse 260 points.

## Tests
- P7, X7, B4 ; suite complète.

## Bilan (après le push)
v1.17.0. Ajouté en cours de route : enregistrer une journée en mode skipper échouait (tableaux imbriqués refusés par Firestore), dans la version en ligne aussi (vérifié sur émulateur). Horaires désormais en `horaires:[{h,x}]` ; un téléphone resté sur l'ancienne version garde le déroulé d'origine. Message à l'écran quand un enregistrement rate.
