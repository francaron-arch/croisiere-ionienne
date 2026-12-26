# Carnet : trouver et remplir (v2.11.0)

Demandé par François le 26/12 (#315, livraison 1 sur 4).

## But
Qu'on trouve le carnet depuis l'accueil et qu'y mettre ses photos ne coûte presque rien.

## Ce qui change
- Accueil : bouton « Carnet » ; « Revivre la croisière » ouvre le carnet.
- Feuille d'ajout : 10 photos, jour proposé, brouillon sur le téléphone, « à envoyer ».
- Publication : identifiants réservés ou déjà pris refusés. Sauvegarde quotidienne en croisière, restauration par lots selon le poids (#323).
- Fichiers : ext/carnet.js, core.js, ext/notes.js, ext/phases.js, ext/fermer.js, ext/socle.js, fb-entry.js, backup/. Ni règle ni collection nouvelle.

## Ce qui pourrait casser
- Mise en page de l'accueil sur petit écran ; « retour » après la croisière ; correction hors ligne.
- Cas tordus : double toucher, appli fermée pendant le choix, hors ligne, proposition publiée entre-temps.

## Tests
- U3150, U3151, U3230, E3150, E3151.

## Bilan (après le push)
En production le 26/12 avec la 2.12.0. Échappé : un titre vide en double dans le journal des versions (« 2.10.0 »), né de la fusion de deux tickets ; aucun contrôle ne cherche deux entrées de même numéro. À ajouter au contrôle du journal.
