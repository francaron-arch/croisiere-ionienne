# Tout est gardé, et sauvegarde des futurs voyages (v2.26.0)

Demandé par François le 26/12/2026 : « Après la croisière on garde tout », puis « On est prêts à coder » (#394, #408).

## But
Chacun apprend, avant de remplir l'appli, que ses photos, notes et votes restent après le retour. Et la sauvegarde sait garder les futurs voyages en base avant qu'il y en ait un seul : les robots prennent le code de la dernière mise en production.

## Ce qui change
- Accueil : une carte « Tout est gardé », vue une fois, après les annonces (`ext/garde.js`, `showNews`) ; rappel dans Infos › Trajet. Aucune donnée, aucun droit.
- Sauvegarde : dossier `voyage` et petits dossiers de la racine `histoire` et `declares` ; second fichier pour `voyages/` ; restauration voyage par voyage ; robots `restaurer.yml` et `repetition.yml` (à recopier dans le dépôt privé à la mise en production).

## Ce qui pourrait casser
- L'accueil sur petit écran, déjà serré avec une annonce ; les tests d'accueil sans annonce (`open()` marque la carte vue).
- La copie du lundi : sans voyage passé, elle doit rester comme avant ; une panne du second fichier ne doit pas en priver.
- Cas tordus : visiteur, sans invitation, démo, hors ligne ; photo retirée ou accès retiré après la copie, base perdue, fichier coupé, copie d'avant ce changement.

## Tests
- E394, E3941, U408, U4081, B10.

## Bilan (après le push)
En recette le 26/12, réunie avec le barème du quiz dans la 2.27.0. Écart avec le plan : emplacements de la base changés en cours de route par le fil des règles 3.0. À compléter après la mise en production.

26/12, 17 h 39 : François retire « Tout est gardé » (#394), sorti en 2.27.3 (écran, textes et tests). La sauvegarde (#408) reste.

En production le 26/12 avec la 2.27.3 : la sauvegarde (#408) seule ; les modèles des robots du dépôt privé sont identiques à ceux du code. Reste à vérifier : une copie et une répétition réussies sur un voyage inventé avant la première vraie donnée.
