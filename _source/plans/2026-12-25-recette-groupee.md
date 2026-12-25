# Recette groupée et cinq chantiers (outillage, #306)

Demandé par François le 25/12/2026 : « ça met des plombes à sortir en recette tous les tickets », « Ah oui, on va grouper », puis « en cours » à 2 au moins et 5 au plus.

## But
Moins d'attente entre « codé » et « en recette » : une recette dure une demi-heure de tests, et chaque ticket en faisait une à lui seul.

## Ce qui change
- `recette.py` : après ses contrôles, un ticket entre dans le groupe (branche `attente`). Recette libre : il part. Recette en test : il attend, et le dernier arrivé lance pour tous, sous une seule version.
- Un ticket codé et relu ne prend plus de place de chantier (étiquette posée par `flux.py fini`).
- Robot du suivi : 2 à 5 chantiers, jamais deux sur le même module (ligne `**Fichiers :**`).
- Règles, chaîne, schéma, doc du kanban. Rien dans l'appli.

## Ce qui pourrait casser
- Fil qui lance disparu : relais après 10 minutes. Tests au rouge : seul le fil qui répare relance (`--repare`).
- Deux contenus sous une même version : refusé, sauf si la première n'a jamais été publiée. L'« OK prod » reste par version.
- Recettes déjà parties avec l'ancien script : elles vont directement sur `recette`, le nouveau script les voit et attend.
- Retour arrière : annuler la demande de fusion ; la branche `attente` peut rester, l'ancien script l'ignore.

## Tests
- `agentique-test.py` : 5 cas ajoutés (qui part, place prise ou rendue, version unique, dépôt jetable, place de chantier rendue).
- `essais.py` du dépôt privé : 2 cas ajoutés.

## Bilan (après le push)
À compléter.
