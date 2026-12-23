# Onglets simplifiés et carnet de bord (v1.21.0)

Demandé par François le 23/12/2026 : « il y en a trop, on ne voit rien » ; « ça devrait être dans le carnet de bord pour tous » ; « je ne peux pas l'ouvrir et je ne vois pas les photos ». Ticket de suivi #36.

## But
Voir tous les onglets sur un téléphone, et lire le carnet comme un carnet, photos comprises.

## Ce qui change
- Espace équipage : 4 onglets et des rubriques (`ext.js`, `ext.css`).
- Carnet : formulaire replié, ajout amené à l'écran, souvenir en grand, publication en une écriture (`fb-entry.js`, donc `fb.js`).
- Photos HEIF : décodeur `vendor/libheif-bundle.js` (environ 1,5 Mo, gardé hors ligne). Les chaînes `checks.yml` et `deploy.yml` publient ce dossier.
- Aucune règle Firestore nouvelle. Visiteurs inchangés.

## Ce qui pourrait casser
- Habitudes d'onglets ; installation hors ligne plus lourde de 1,5 Mo.
- La mise en production doit utiliser le `deploy.yml` qui copie `vendor/`, sinon l'installation hors ligne échoue.

## Tests
- E23, E24, E25 ajoutés ; E15 et R1 adaptés.
- À essayer par François en recette avec une vraie photo de son téléphone.

## Bilan (après le push)
Voir l'historique de `TESTS.md`.
