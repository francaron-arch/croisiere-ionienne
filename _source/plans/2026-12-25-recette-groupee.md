# Recette groupée, cinq chantiers et tests en parallèle (outillage, #306)

Demandé par François le 25/12/2026 : « ça met des plombes à sortir en recette tous les tickets », « Ah oui, on va grouper », puis « en cours » à 2 au moins et 5 au plus.

## But
Moins d'attente entre « codé » et « en recette » : une recette dure une demi-heure de tests, et chaque ticket en faisait une à lui seul.

## Ce qui change
- `recette.py` : après ses contrôles, un ticket entre dans le groupe (branche `attente`). Recette libre : il part. Recette en test : il attend, et le dernier arrivé lance pour tous, sous une seule version.
- Un ticket codé et relu ne prend plus de place de chantier (étiquette posée par `flux.py fini`).
- Robot du suivi : 2 à 5 chantiers, jamais deux sur le même module (ligne `**Fichiers :**`).
- Tests d'écran en parallèle (accord de François, carte du 26/12) : `ecrans.yml`, 4 machines × 3 suites, pour les trois passages (fusion, recette, production). Mesuré : 3 min 12 au lieu de 27, 164 tests, aucun échec.
- La mise en production exige le commit publié en recette sous cette version.
- Règles, chaîne, schéma, doc du kanban. Rien dans l'appli.

## Ce qui pourrait casser
- Fil qui lance disparu : relais après 10 minutes. Tests au rouge : seul le fil qui répare relance (`--repare`).
- Deux contenus sous une même version : refusé, sauf si la première n'a jamais été publiée. L'« OK prod » reste par version.
- Recettes déjà parties avec l'ancien script : elles vont directement sur `recette`, le nouveau script les voit et attend.
- Tests qui se gênent à trois sur une machine : passer à un par machine (12 machines) dans `ecrans.yml`.
- Retour arrière : annuler les deux demandes de fusion (appli et suivi), effacer la branche `attente` après avoir relancé les recettes de ses tickets, retirer l'étiquette « Codé · attend la recette ». Pour les tests seuls : `LOT` absent, tout se joue sur une machine.

## Tests
- `agentique-test.py` : 7 cas ajoutés (qui part, place prise ou rendue, version unique, dépôt jetable, place de chantier rendue).
- `essais.py` du dépôt privé : 2 cas ajoutés.

## Bilan (après le push)
En service le 26/12 à 0 h 37. Mesuré en vrai : demande de fusion 4 min (28 avant), mise en production à blanc 6 min 30 (30 avant) ; quatre passages sans échec.
- Ce qui nous a échappé : la chaîne rejouait 28 min de tests trois fois par ticket, l'un après l'autre, sans que personne ne mesure le temps entre « codé » et « en recette » ; François l'a vu.
- Pourquoi : on regardait le nombre de tickets, jamais les minutes d'attente.
- La règle à ajouter : à chaque rétrospective, relever la durée d'une recette ; au-delà de 10 minutes, la traiter.
- Reste à voir en vrai : la première recette partie avec le nouveau script (essayé seulement en simulation).
