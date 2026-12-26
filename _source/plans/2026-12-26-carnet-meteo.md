# Carnet : météo complète (v2.14.0)

Demandé par François le 26/12 (#315, livraison 3 sur 4). Plan accepté par carte, maquette mix v2.

## But
Voir d'un coup d'œil le temps de la semaine, puis de chaque journée.

## Ce qui change
- ext/carnet-meteo.js (sorti de carnet.js, #328), graphe et journée ; calcul de toutes les journées finies.
- Données : champs facultatifs de plus dans meteo-<jour>. Ni règle ni collection nouvelle. Retour arrière : l'ancienne appli ignore ces champs.

## Ce qui pourrait casser
- Une correction écrasée par le calcul ; plus d'appels à Open-Meteo (8 au plus, une fois).
- Cas tordus : relevé troué, mer absente, ancienne fiche, hors ligne, petit écran.

## Tests
- U3153, E3157 ; E190 à E192 et E293 adaptés.

## Bilan (après le push)

En service le 26/12 avec la 2.15.1. Rien remonté par François ni en production à la mise en ligne.
