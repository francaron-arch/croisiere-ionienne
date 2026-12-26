# Présentation à la première ouverture (#346)

Demandé par François le 26/12/2026 : « une fenêtre explications de l'appli au premier lancement ».

## But
Un équipier comprend à quoi sert l'appli avant qu'on lui demande son prénom, puis n'est plus interrompu.

## Ce qui change
- La fenêtre du prénom existante devient la présentation (trois lignes, puis un champ « Ton prénom », sans liste de prénoms), montrée une seule fois par téléphone et par voyage (repère `ion27:pres:<voyage>` gardé sur le téléphone, posé à l'affichage ; aucune donnée partagée, aucune règle).
- Ensuite : pastille « Qui es-tu ? » sur l'accueil tant qu'on n'a pas de prénom ; demande courte (champ seul) au premier geste qui l'exige ; ouvrir l'Espace équipage ne demande plus rien.
- Relecture : Espace équipage, onglet Groupe, « À quoi sert l'appli ? ».
- Inchangé : prénom déjà pris (« C'est toi ? »), visiteur, personne sans lien, démo.
- Fichiers : `ext/equipage.js`, `ext/carte.js`, `ext/notes.js`, `ext/skipper.js`, `ext.css`.

## Ce qui pourrait casser
- Gestes qui exigent un prénom (vote, idée, envie, quiz, carnet, note) : la demande doit reprendre le geste.
- « retour » Android, Échap, Urgences par-dessus la fenêtre ; très petit écran ; liste d'équipage pas encore reçue ; téléphone qui a déjà un prénom ; prénom retiré par le skipper.

## Tests
- Bout en bout : première ouverture, une seule fois, pastille, premier geste, Espace équipage sans fenêtre, relecture, visiteur et sans lien inchangés, 320 × 568.

## Bilan (après le push)
Ajouté en relecture : fonctions pures `doitPresenter` et `sansPrenom` (core.js) ; une fenêtre à trois modes ; elle attend aussi l'Espace équipage, l'aide d'installation, « Une remarque ? » et le placement ; rechargement de mise à jour retardé tant qu'elle est ouverte ; même prénom retrouvé même sans lettre latine.
En service le 26/12 avec la 2.24.5. Rien remonté par François ni en production à la mise en ligne.
