# Manœuvres refaites, mouillage et nœuds (v3.11.0)

Demandé par François le 31/12/2026 : « Allez on code tout ça et on livre en prod et en recette ».

## But
Apprendre les gestes d'un amarrage un par un, puis le mouillage et trois nœuds, avec les maquettes qu'il a essayées.

## Ce qui change
- `core.js` : 35 niveaux, lignes une par une, fautes, mouillage, consigne « geste suivant », tracés des nœuds.
- `ext/manoeuvre.js` : boutons à places fixes, alerte rouge, points en jeu ; `ext/noeuds.js` : page « Nœuds » des Jeux.
- Données : même dossier, même forme, mêmes règles. Les niveaux remplacés restent lus et comptés (`MV_REPRIS`).

## Ce qui pourrait casser
- points et badges de la 3.10 (gardés, U4841) ; classement ; petit écran et téléphone couché ; retour arrière : la 3.10 ignore les niveaux qu'elle ne connaît pas, sans rien effacer.
- cas tordus : défaire puis refaire, moteur embrayé pendant la pendille, collé à un voisin, hors ligne, sans prénom, après le départ.

## Tests
- U4831 à U4846, U5990, U5991, E2400 à E2407.
- à la main : téléphone debout et couché, tablette.

## Bilan (après le push)
- En recette puis en production le 31/12 (3.11.0), dans la même livraison, à sa demande.
- Échappé avant la relecture : une consigne qui plantait si l'amarre tribord passait d'abord (U4847), un bateau plaqué par le courant (U4848), « Tenir » impossible en monocoque (U4849), et le nœud de chaise faux dans la maquette (U5990).
- Pourquoi : les essais jouaient chaque niveau dans un seul ordre et surtout en catamaran. Règle : un niveau s'essaie avec les trois bateaux et en commençant par chaque bord.
- Reste : ports complets, « Pendille avec courant » et bouée en monocoque sans propulseur pas prouvés par calcul (#609) ; pas essayé sur un vrai téléphone.
