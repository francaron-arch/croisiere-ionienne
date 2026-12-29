# Intro sur grand écran, « depuis la mer » (#545, 3.5.2)

Demandé par François le 29/12/2026 : « La B, animée ».

## But
Sur tablette couchée et ordinateur, l'intro cesse d'être le téléphone étiré.

## Ce qui change
- Fichiers neufs `v3/porte-large.js` et `.css` ; un appel dans `porte.js` (poScene) et un dans `porte-intro.js` (poDessine).
- Aperçus de l'appli dessinés avec un voyage inventé : ni photo, ni nouveau fichier à garder hors ligne.
- Ni donnée, ni droit, ni navigation.

## Ce qui pourrait casser
- Téléphone et tablette debout (rien ne doit changer), bouton couvert par le décor, « Urgences », animations réduites, rotation de la tablette en cours d'intro.

## Tests
- E5451 ; E5351, E5355, E5461 à E5481 inchangés.

## Bilan (après le push)
Relectures testeur et securite : bateau géant après rotation, mot couvert et textes sous le bouton sur petit écran, message de lien superposé ; corrigés, essais ajoutés à E5451. Non essayé : Safari, vraie tablette.
