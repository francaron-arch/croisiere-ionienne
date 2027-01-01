# Passés : « Bilan » à la place d'« Années », et une vraie carte (#631)

## But
Voir sur une même page les bateaux et la météo de chaque jour des voyages passés ; sur « Carte », une vraie carte.

## Ce qui change
- « Mes voyages » : Liste, Carte, **Bilan**. « Bilan » garde tout ce que montrait « Années » (années, titre, dates, météo du jour le
  plus fort en une phrase, croisière en cours en tête quand il y en avait une, toucher ouvre le voyage) et ajoute la photo du
  bateau, son nom et son modèle, et le vent de chaque jour à la couleur de son niveau.
- **Aucune donnée nouvelle, aucune règle à changer** : la liste vient comme avant des fiches ; les jours, la fiche du bateau et
  une photo sont relus à l'ouverture de « Bilan » seulement, un voyage après l'autre, et gardés en mémoire de la page tant que
  « Mes voyages » est ouvert pour le même compte. Hors ligne : la copie du téléphone (« Garder pour la mer »), sinon la carte du
  voyage le dit.
- « Carte » de tous les voyages : avec du réseau, le fond détaillé déjà utilisé pour la carte d'un voyage (MapLibre publié avec le
  site, OpenFreeMap) ; les points restent des boutons. Sans réseau ou au moindre raté : le dessin d'avant. Aucun fichier de carte
  par zone. La vue (place et zoom) est gardée quand l'écran se redessine.
- Version 4.1.0.

## Ce qui pourrait casser
Lectures d'un compte montrées à un autre ; une photo de bateau remplacée qui resterait ; lectures répétées à chaque redessin ;
carte recréée à chaque redessin ; « retour » ; essais qui nommaient « Années ».

## Tests
Unitaires : le résumé d'un voyage pour « Bilan » (jours sans météo, nom et modèle du bateau, deux noms, valeurs absentes).
Écran (voyages-e2e) : Bilan (contenu, ordre, toucher et retour, hors ligne, autre compte, visiteur) ; Carte (dessin sans réseau,
crédit et note avec fond).

## Bilan
(à compléter)
