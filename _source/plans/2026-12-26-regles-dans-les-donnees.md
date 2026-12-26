# Règles et phrases de la semaine dans les données (v2.27.13)

Ticket #450, tiré de #113. Troisième prise de la préparation à la 3.0.0. Rien de visible pour la croisière d'août 2027.

## But
Que les règles d'une journée et les phrases propres à la semaine soient dans `VOYAGE`, plus dans le programme.

## Ce qui change
- `VOYAGE.regles` (milles, nuit, premier, retour), `noeuds`, `vent`, `photos`. Une règle absente ne dit rien.
- `core.js` : `dayAlerts` lit ces règles ; `nomJour` et `plageEscale` nomment les jours d'après leur date.
- La base est nommée d'après `roles.base` (légende, filtre).
- Démo de Naples : sa base et ses photos au lieu de celles de la Grèce.

## Ce qui pourrait casser
Une alerte ou une phrase différente d'un mot, l'ordre de chargement (`nomBase` avant les escales), un tableau refusé par Firestore. Cas tordus : jours décalés, règle absente, voyage d'un seul jour d'escale, démo, hors ligne. Aucune donnée enregistrée ne change ; retour arrière : la version d'avant.

## Tests
U450, E450 ; U31 et E sur les propositions inchangés ; écrans comparés à la 2.27.12.

## Limites connues, pour la 3.0.0
Le titre de la page, le texte d'accueil et les liens météo du bassin restent écrits pour l'Ionienne (contenu à servir par voyage, #441).

## Bilan
À compléter après l'envoi.
