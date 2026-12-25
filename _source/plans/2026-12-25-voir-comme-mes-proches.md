# Voir comme mes proches (v2.7.0)

Demandé par François le 23/12 (idée) et lancé le 25/12 : voir l'appli comme un visiteur, sans chercher le lien.

## But
Depuis le mode skipper, vérifier ce que les proches voient vraiment, puis revenir en un geste.

## Ce qui change
- Équipage › Groupe : bouton « Voir comme mes proches » (skipper seul).
- L'aperçu est la vue visiteur elle-même, ouverte dans la même appli ; il ne garde rien.
- La vitrine ne part que programme, idées et lien reçus de la base.
- La recette publie sa propre vitrine, au toucher. Aucune règle Firebase ne change, aucune donnée nouvelle.

## Ce qui pourrait casser
« Retour » d'Android, le lien visiteur déjà partagé, la publication automatique de la vitrine.

## Tests
U231, E231, F8 (faux Firebase), règles sur émulateur (B4).

## Retour arrière
Remettre la version précédente : rien n'est enregistré de nouveau.

## Bilan
Mise en production le 25/12/2026, avec la 2.6.5.
- Ce qui nous a échappé : rien de signalé en recette. La relecture a trouvé, avant la recette, une saisie perdue si l'on écrivait pendant la préparation et un bandeau qui couvrait l'écran.
- Pourquoi : le premier plan ne prévoyait pas qu'on écrive pendant l'attente.
- Reste à voir : « retour » essayé sur ordinateur seulement, pas sur un vrai téléphone.
