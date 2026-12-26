# Carnet : raconter la semaine (v2.12.0)

Demandé par François le 26/12 (#315, livraison 2 sur 4). Plan accepté par carte, maquette mix v2.

## But
Que le carnet raconte le voyage : la semaine d'un coup d'œil, puis chaque jour.

## Ce qui change
- « Notre semaine » et page du jour (nouveau fichier ext/carnet-recit.js), cartes SVG hors ligne.
- Gestion dans la photo en grand, demande de retrait, publication en série.
- Ni donnée, ni règle, ni collection nouvelle.

## Ce qui pourrait casser
- « retour » d'Android (nouvelle couche), météo du carnet (lignes sous les jours), gestion des propositions.
- Cas tordus : jour sans photo, samedi du retour, hors ligne pendant une série, proposition refusée, 100 photos.

## Tests
- E3153, E3154, E3155 ; E15, E25, E27, E191, E293 et E3150 suivent les nouveaux écrans.

## Bilan (après le push)
En production le 26/12 avec la 2.12.0. Échappé : un titre vide en double dans le journal des versions (« 2.10.0 »), né de la fusion de deux tickets ; aucun contrôle ne cherche deux entrées de même numéro. À ajouter au contrôle du journal.
Échappé aussi : le robot a fermé le ticket #315 alors que deux livraisons restaient ; à ajouter : ne pas fermer un ticket livré en partie.
