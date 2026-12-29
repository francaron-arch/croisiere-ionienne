# Voyages passés : même menu et sous-menu que la croisière à venir (3.7.1)

Demandé par François le 29/12/2026 (#582) ; maquette A choisie sur carte.

## But
Un voyage passé s'ouvre sur son sommaire. Plus d'onglets « Jours, Carte, Météo, Gérer ». « Le bateau » est au menu.

## Ce qui change
- `core.js` : fonction pure `arbreVoyage({mien, copie, etat, bateau, demandes})` : rubriques et pages permises ; testée.
- Sommaire (grande photo, rubriques, « Ajouter ma photo ou ma note », « Revoir les jours ») : La carte, Météo, Le bateau, Accès et partage (Qui a accès, Partager), Photos (Choisir, Retirées, Album), Ce voyage (sur ce téléphone, à vérifier, export, effacer). Invité et copie : seules les entrées permises.
- Écrans : chaque page est un écran de la pile existante (`vyVa`), donc « retour » remonte d'un niveau ; le bouton dit où il mène. Une rubrique à une seule page s'ouvre directement. « Les jours » : les jours en photos ; la journée garde sa frise, sans onglets.
- Grand écran (1000 x 600 en paysage) : « Mes voyages » prend toute la place à droite de la barre ; dans un voyage, menu à gauche, page à droite, les jours par défaut. Plus d'accueil à venir derrière.
- Page Skipper au téléphone : « Urgences » ne recouvre plus « ‹ Accueil ».
- Ni données, ni droits, ni règles Firestore.

## Ce qui pourrait casser
- Les liens vers un onglet (lien d'un voyage passé, demande de retrait, demande de lecture, après un import, après un ajout).
- Saisie en cours (correction, ajout, partage, bateau) au changement de page ou à la rotation.
- La météo à emporter (3.7.0), qui touche les mêmes fichiers : fusionnée avant la recette.

## Critères
Ceux du ticket #582.

## Tests
- Unitaire : `arbreVoyage` (propriétaire, équipier, invité, copie, voyage inachevé, avec et sans bateau).
- Bout en bout (`voyages-e2e.js`) : essais à onglets réécrits pour le nouveau chemin, vérification pour vérification ; sommaire, retours, grand écran, 320 px.

## Bilan (après le push)

## Ajout : la page Skipper (#583), accordé le 29/12 après le plan
Six rubriques (Annonce, Accès, Carnet, Le voyage, Ce qui sert, Mon compte), mêmes règles que les voyages passés. Toutes les pages sont dessinées, une seule montrée : la saisie tient d'une page à l'autre. Risque : un titre de bloc inconnu part dans « Le voyage » (vu en relecture pour les accès, corrigé, essai E3541). Essais : U5830, E5830.
