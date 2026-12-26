# Menu du skipper (v2.21.0)

Demandé par François le 26/12/2026 : « créer un menu admin accessible depuis la page d'accueil », puis « on déplace tout ».

## But
Que le skipper retrouve ses commandes générales depuis l'accueil.

## Ce qui change
- Bouton sur l'accueil et écran « Skipper » (`ext/menu-skipper.js`), dans le panneau Équipage.
- Annonce, lien visiteur, aperçu, connexion Google et mode équipier quittent l'onglet Équipage.
- Aucune donnée ni règle nouvelle. Retour arrière : la version précédente.

## Ce qui pourrait casser
- « Retour » et ✕, rubrique mémorisée d'Équipage, saisie en cours, accueil sur petit écran ou couché.
- Équipier, visiteur et mode équipier : ne rien voir ; rôle perdu écran ouvert : retour à Équipage.

## Tests
E363 ; les tests des commandes déplacées passent par le menu.

## Bilan (après le push)

En recette en 2.24.1. Toutes les commandes ont été déplacées, « Ce qui sert » compris (#238). Les relectures ont trouvé quatre défauts avant la recette (annonce perdue par le retour vers l'équipage, ✕ qui fermait tout, rubrique oubliée, fond gris vers la carte), tous corrigés avec un test. La recette a avancé plusieurs fois pendant le travail : refusionner puis relancer tout de suite. Reste le ticket #382.
