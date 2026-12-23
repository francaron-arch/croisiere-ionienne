# Proposer et voter les escales (v1.20.0)

Demandé par François le 23/12/2026 : « qu'une nouvelle escale s'ajoute pour de vrai et que les équipiers puissent voter pour en enlever », puis les propositions et les votes visibles sur la carte.

## But
L'équipage propose et vote, le skipper valide, l'escale entre vraiment dans l'itinéraire.

## Ce qui change
- Une proposition est une idée avec un champ `stop` (nuit, port, bain) ; votes `likes` et `nons`. « À retirer » : champ `r` du document `envies` de chacun.
- Le skipper écrit `prog` et `days` (suites d'identifiants). Aucune nouvelle règle Firestore.
- Trajets calculés sur le téléphone autour des côtes, jamais enregistrés. Journées enchaînées, alertes.
- Carte : propositions en pointillés, bouton « Propositions », votes.

## Ce qui pourrait casser
- Ancienne version de l'appli : escale ajoutée visible, trajet en ligne droite.
- Trajet calculé indicatif (ni profondeurs ni hauts-fonds).
- Visiteur : voit le programme retenu, ni propositions ni votes.

## Tests
U30 à U34, E16 à E18 ; vérification à la main : retenir une escale sur un vrai téléphone.

## Bilan (après le push)
v1.20.0 en recette le 23/12 : tests au vert. Non fait : horaires réécrits automatiquement, options longues modifiables.
