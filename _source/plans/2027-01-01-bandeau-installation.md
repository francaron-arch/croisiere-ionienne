# Bandeau d'installation à l'ouverture (v4.3.0)

Demandé par François le 01/01/2027 : « un bandeau au lancement en mode popin en haut comme on voit sur plein de sites ».

## But
Que chaque équipier installe l'appli avant de partir, pour l'avoir hors ligne.

## Ce qui change
- Accueil : `#instBan` en haut (`app.html`, `ext.css`), montré par `updInst` selon `bandeauInstall` (`core.js`). Aucune donnée, rien de gardé sur le téléphone.
- Choix de François : à chaque ouverture tant que l'appli n'est pas installée, sur Android comme sur iPhone.

## Ce qui pourrait casser
- La mise en page du haut de l'accueil sur petit écran et téléphone couché ; « Urgences », qui doit rester libre ; le bouton principal au-dessus de la barre.
- Cas tordus : croix puis retour à l'accueil (reste fermé), réouverture (revient), installation depuis le navigateur (se ferme), visiteur et démonstration (jamais).

## Tests
- U635, E635 ; E506, E44, E358 rejoués ; toute la suite.

## Bilan (après le push)
