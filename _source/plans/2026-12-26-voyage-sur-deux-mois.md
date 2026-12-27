# Un voyage sur deux mois, avec ou sans option longue (v2.27.12)

Demandé par François le 26/12/2026 : « Ok » à trois ou quatre petites préparations de la 3.0.0 dans la vraie appli, sans rien de visible. Deuxième prise, après #435.

## But
Le code cesse de supposer que le voyage tient dans un mois et propose une option longue. Rien ne change à l'écran pour l'Ionienne.

## Ce qui change
- `donnees/voyage.js` : `jours` devient une liste ordonnée `[{id:"sam",le:"2027-08-21"},…]` ; `depart` et `retour` deviennent des textes écrits en entier, lus à l'heure du téléphone comme avant (`"2027-08-21T14:15"`). `annee` et `mois` disparaissent. Forme acceptée par Firestore (pas de tableau dans un tableau), pour que la 3.0.0 la range telle quelle.
- `core.js` : `dateDuJour`, `dateNuit`, `jourLe`, `joursLongs`, `periodeVoyage` ; carnet, météo, abri, mesures et carte « La semaine » s'en servent. `joursVoyage` rend toujours des identifiants. « Aujourd'hui » change à minuit, le carnet à 4 h : deux règles gardées. La zone de carte est nommée (`zone`), plus cherchée par année.
- Option longue facultative : sans jour long, ni interrupteur, ni total, ni mise en avant. Ses quatre libellés deviennent des données du voyage.
- Données au lieu du code : le trajet du premier soir (`sam1`) et les deux cadres de carte des jours sans trajet (`[{la,lo}]`, accepté par Firestore). Les deux listes d'escales de départ de `base.js`, toujours recalculées, disparaissent.
- La démo (`donnees/demo/voyage.js`) et la page des mesures (`backup/page.js`) lisent la nouvelle forme.

## Ce qui ne change pas
Identifiants des jours, escales et trajets ; aucune donnée Firestore, aucune règle. Rien à reprendre : ces dates ne sont que dans le code. Retour arrière : remettre la version d'avant.

## Ce qui pourrait casser
- heure du téléphone différente de la Grèce, minuit, avant 4 h, changement de mois et d'année ;
- météo du carnet, abri de la nuit, compte à rebours, jour marqué « Aujourd'hui » ;
- démo (3 jours, sans option longue, autre année), visiteur, hors ligne.

## Tests
- unitaires : l'Ionienne donne les valeurs d'avant ; un voyage du 28 août au 4 septembre et un du 30 décembre au 2 janvier ont leurs jours dans l'ordre, avec la bonne date ;
- écran : ce voyage injecté à l'ouverture ; un voyage sans option longue ; toute la suite ; `ecrans.js` avant et après.

## Limites connues, pour la 3.0.0
Identifiants de jour à trois caractères (les trajets commencent par eux) ; `decalage` fixe, faux si le voyage passe un changement d'heure ; horaires de `DAYS0` en tableaux imbriqués, à convertir comme `packDay` ; un voyage lu en base passera par un filtre, qui refuse une liste de jours vide, une date sans heure, et des jours longs sans leurs libellés (`longue`) ; la légende de la carte est dessinée une seule fois, à refaire quand le voyage change.

## Bilan (après le push)
En service le 27/12 avec la 2.27.14. Rien remonté par François ni en production à la mise en ligne.
