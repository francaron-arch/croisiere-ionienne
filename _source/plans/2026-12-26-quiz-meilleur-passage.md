# Quiz : réessai, meilleur passage, étoile et chrono (v2.27.0)

Demandé par François le 26/12/2026 : « pour les quizz, indiquer à chaque passage le nombre de mauvaises réponses […] comme ça ça motive à recommencer », puis « 10 par bonne, 2 par mauvaise, d'autant + qu'on peut se planter plusieurs fois sur la même question ».

## But
Donner envie de rejouer avant le départ : chaque erreur se voit, rejouer ne fait jamais baisser, un sans-faute se distingue.

## Ce qui change
- 10 points par question, −2 par mauvaise réponse, réessai jusqu'à trouver ; badge à une mauvaise réponse au plus ; étoile sans faute.
- Chrono montant, temps du meilleur passage, départage au podium.
- Dossier `quiz` : `c` (premier choix) et `m` (passages) en plus ; `a` seulement lu. Aucune règle Firebase à changer.
- core.js, ext/jeu.js, ext.css, usage-regles.js, demo.js.

## Ce qui pourrait casser
- Anciens résultats (convertis à la lecture, rien n'est récrit), appli pas à jour, hors ligne, deux téléphones, départ pendant une série, série agrandie.

## Tests
- U410 ; U55, U60 à U62, U135, U181, U285, E47, E134, Q1 à Q9 adaptés.
- À la main : deux téléphones, chrono appli en arrière-plan sur iPhone.

## Bilan (après le push)
En production le 26/12 (sortie dans la 2.27.3 ; étiquette `prod/…-v2.27.3`). Écart avec le plan : aucun constaté dans les fichiers. Reste à la main (à vérifier) : deux téléphones, chrono avec l'appli en arrière-plan sur iPhone.
