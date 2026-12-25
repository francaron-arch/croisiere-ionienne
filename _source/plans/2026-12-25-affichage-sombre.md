# Choisir l'affichage clair ou sombre (v2.6.0)

Ticket #50, lancé le 25/12/2026.

## But
Pouvoir passer l'appli en sombre la nuit au mouillage, ou la garder claire sur un téléphone réglé en sombre.

## Ce qui change
- Équipage › Groupe › Équipage : « Affichage » (Auto, Clair, Sombre), aussi sans invitation.
- Gardé sur le téléphone (`ion27:theme`), posé avant les styles. Aucune donnée partagée, aucune règle.
- Les couleurs sombres existaient déjà (`light-dark()`) : seul le choix s'ajoute.

## Ce qui pourrait casser
- Visiteur sur le téléphone d'un équipier : doit rester en Auto.
- Feuille de route : page blanche à couleurs fixes, inchangée.
- Stockage bloqué : le choix vaut pour la visite seulement.

## Tests
- E133. À la main : lisibilité la nuit sur un vrai téléphone.

## Bilan (après le push)
Poussé en 2.6.0 : toute la suite au vert. Après les relectures : journal des versions mis aux couleurs de l'appli, autre onglet qui suit, E133 étendu.
