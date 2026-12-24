# Mesures et répétitions (outillage, sans version)

Demandé par François le 24/12/2026 : « On lance A B C D G H » (ici, G : quatre mesures et des répétitions).

## But
Savoir si la chaîne s'améliore, si une copie se restaure vraiment, et si un agent retouché trouve toujours les défauts connus.

## Ce qui change
- `mesures.py` : fréquence, délai, échecs, temps de retour, lus dans les étiquettes `prod/…`. Donnés à François au point mensuel.
- `repetition.yml` (dépôt privé des sauvegardes) : le 2 du mois, dernière copie restaurée sur un faux Firebase, relue, comparée.
- `_source/tests/agents/` : trois cas inventés avec défauts posés ; une fiche d'agent changée sans essai noté est refusée.

## Ce qui pourrait casser
- Peu de mises en production : le script le dit au lieu de donner un pourcentage.
- Copie trop vieille ou absente : la répétition échoue, donc un mail.
- La répétition prouve la copie et le code de restauration, pas le droit d'écriture sur la vraie base.
- Retour arrière : retirer les fichiers, rien d'autre n'en dépend.

## Tests
U90, B1 complété, `agentique-test.py` (Mesures, Fiches).

## Bilan (après le push)
Premier essai des trois agents : tous les défauts posés ont été trouvés. À compléter après la première répétition.
