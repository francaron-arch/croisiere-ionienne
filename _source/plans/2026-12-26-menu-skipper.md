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
En service le 26/12 avec la 2.24.5. Rien remonté par François ni en production à la mise en ligne.
