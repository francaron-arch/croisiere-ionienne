# Badges de l'équipage : trois rangées de ronds (quiz, manœuvres, nœuds)

Version visée : 4.4.0 (nouvelle fonction).

## But

La liste d'équipage affichait jusqu'à 21 petits pictogrammes illisibles par personne. Elle montre désormais 13 badges, en trois rangées nommées.

## Ce qui change

1. **Liste d'équipage** : « Quiz » (les 5 super badges, inchangés), « Manœuvres » (5 ronds, chacun pour deux familles de niveaux entières en catamaran, calculés), « Nœuds » (huit, chaise, cabestan). Plus de petits pictogrammes ni de « N sur 21 ». Toucher les ronds dit les noms : gagnés, puis à gagner.
2. **Nœuds** : un badge par nœud fini « De mémoire » avec une erreur au plus, sans « Montre-moi ». La page le dit, marque les nœuds acquis et l'annonce à la réussite.
3. **Mes badges** : une rangée « Nœuds » ; le total passe de 31 à 34.
4. **Données** : les nœuds sont trois identifiants de plus (`nd-huit`, `nd-chaise`, `nd-cabestan`) dans le champ existant `badges` de la fiche d'équipage. Pas de nouveau champ, pas de règle Firebase. Même chemin que les badges du quiz (copie sur le téléphone, propriétaire, hors ligne, prénom donné plus tard, par voyage).

Les calculs (groupes de manœuvres, badge de nœud) sont des fonctions pures dans `core.js`.

## Ce qui pourrait casser

- Un téléphone resté sur une version d'avant ignore les trois identifiants à l'affichage et les conserve à l'écriture (union fiche + téléphone).
- La fiche est limitée à 30 badges : 21 + 3 = 24.
- La mesure d'usage ne compte que les séries et épreuves connues : les nœuds ne la gonflent pas.
- Super badges, « Mousse paré » et classement : inchangés dans leurs règles ; « Mousse paré » sur « Mes badges » demande désormais aussi les nœuds.
- Retour arrière : la version d'avant ignore les identifiants, rien à reprendre.

## Tests

Unitaires : groupes de manœuvres, badge de nœud. De bout en bout : les trois rangées, le toucher, un nœud gagné de mémoire (et pas en guidé, ni avec « Montre-moi », ni à deux erreurs), « Mes badges », largeur 360 px.

## Bilan

(à compléter après la mise en production)
