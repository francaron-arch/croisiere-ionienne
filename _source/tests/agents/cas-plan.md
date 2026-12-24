# Plan : souvenirs de croisière

But : garder les traces du bateau et les photos préférées de chacun, pour les revoir après.

- Un dossier `souvenirs` à la racine de la base, un document par équipier.
- Chaque document : `traces : [[lat, lon], [lat, lon], …]` et `photos : [url, …]`.
- Le champ `photo` des idées est renommé `photos` et devient une liste.
- L'écran lit la base à l'ouverture et affiche la carte des traces.
- Tests : un test unitaire du calcul de longueur d'une trace.
