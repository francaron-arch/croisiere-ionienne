# Règles et phrases de la semaine dans les données (v2.27.14)

Ticket #450, tiré de #113. Troisième prise de la préparation à la 3.0.0. Rien de visible pour la croisière d'août 2027.

## But
Que les règles d'une journée et les phrases propres à la semaine soient dans `VOYAGE`, plus dans le programme.

## Ce qui change
- `VOYAGE.regles` (milles, nuit, premier, retour), `noeuds`, `vent`, `photos`. Une règle absente ne dit rien.
- `core.js` : `dayAlerts` lit ces règles ; `nomJour` et `plageEscale` nomment les jours d'après leur date.
- La base est nommée d'après `roles.base` (légende, filtre).
- Démo : base, jours nommés, photos et vent suivent son voyage.

## Ce qui pourrait casser
Une alerte ou une phrase différente d'un mot, l'ordre de chargement (`nomBase` avant les escales), un tableau refusé par Firestore. Cas tordus : jours décalés, règle absente, voyage d'un seul jour d'escale, démo, hors ligne. Aucune donnée enregistrée ne change ; retour arrière : la version d'avant.

## Tests
U450, E450 ; U31 et E sur les propositions inchangés ; écrans comparés à la 2.27.12.

## Limites connues, pour la 3.0.0
Restent écrits pour l'Ionienne, à servir par voyage (#440, #441) : titre de la page, liens météo du bassin ; aéroport et vol (`carte.js`, `infos.js`) ; noms et cadre de la carte (`base.js`, `carte.js`, `core.js`) ; zone de recherche et exemples de saisie (`idees.js`, `phases.js`, `meteo-visiteur.js`) ; nom du voyage (`equipage.js`, `phases.js`).
Un voyage lu en base doit remplacer la fiche entière, jamais la compléter : sinon il hérite des règles et du vent de l'Ionienne. Le filtre exigera `noeuds`, `photos` et les `dit`. La légende est à redessiner quand le voyage ou sa base change.

## Bilan
En service le 27/12 avec la 2.27.15. Rien remonté par François ni en production à la mise en ligne.
