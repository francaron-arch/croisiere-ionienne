# Changer une photo du bateau depuis l'appli (v2.19.0, #299)

Demandé par François le 25/12/2026 ; plan accepté le 26/12.

## But
Le skipper met une meilleure photo du bateau sans attendre une nouvelle version.

## Ce qui change
- photo du bateau en grand : « Changer cette photo » et « Remettre la photo d'origine » (skipper seul) ;
- dossier `boat` : un document `photo-<emplacement>` par photo remplacée ; aucune règle nouvelle ;
- `ext/bateau.js` (nouveau), `ext/visionneuse.js`, `ext/idees.js` (réduction réglable), `ext/socle.js`, `core.js`.

## Ce qui pourrait casser
- la fiche du bateau (même dossier), les photos des idées et du carnet (même réduction) ;
- hors ligne, refus, deux appareils, visiteur, anciennes versions (elles ignorent ces documents).

## Tests
- U330, E2990 ; E130 (photos en grand) reste.
- à la main : netteté et choix d'une photo sur un vrai téléphone.

## Bilan (après le push)
En service le 26/12 avec la 2.24.5. Rien remonté par François ni en production à la mise en ligne.
