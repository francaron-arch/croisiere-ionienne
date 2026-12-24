# Brevet du mousse : rubriques et badges visibles (v1.25.0)

Demandé par François le 24/12/2026 (ticket #57), pour la recette seulement. Choix du 23/12 : badges visibles par tous, sans classement, pas de défi quotidien.

## But
Que les mousses apprennent les mots, les gestes et le bateau avant de partir, et voient les badges des autres.

## Ce qui change
- `_source/brevet.js` (nouveau) : six rubriques, fiches et questions.
- Onglet Jeu : liste « Apprendre », une page par rubrique, neuf badges.
- Données : champ `badges` sur la fiche d'équipage. Aucune règle Firebase à changer (dossier déjà ouvert à l'équipage). Retour arrière : l'ancienne version ignore ce champ.

## Ce qui pourrait casser
- téléphone prêté ou prénom changé : les badges ne doivent pas passer d'une personne à l'autre ;
- badges déjà gagnés : repris sur la fiche à la première synchro ;
- hors ligne : écrits plus tard ; sans invitation : le jeu marche, rien n'est partagé ;
- visiteur : ne voit ni l'équipage ni les badges ;
- un équipier peut modifier la fiche d'un autre (accepté, comme pour les votes).

## Tests
I8, I9, U48 à U50.

## Bilan (après le push)
Recette 1.25.0 le 24/12 : 72 tests au vert, contrôles GitHub au vert. Relectures : écriture en boucle possible des badges, retour à la liste, copie des badges et textes corrigés. Écart au plan : les photos de nœuds restent à ajouter (Wikimedia a limité les téléchargements).
