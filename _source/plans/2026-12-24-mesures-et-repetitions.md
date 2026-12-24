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
- Copie de plus de 9 jours ou absente : la répétition échoue, donc un mail.
- La répétition prouve la copie et le code de restauration, pas le droit d'écriture sur la vraie base.
- Retour arrière : retirer les fichiers, rien d'autre n'en dépend.

## Tests
U90 à U92, B1 complété, `agentique-test.py` (Mesures, Fiches).

## Bilan (après le push)
Relecture : securite a trouvé un défaut plus ancien et sérieux, vérifié sur la vraie copie. Les copies étaient datées par `createdAt`, la date du dernier commit du dépôt, la même pour toutes : au bout d'un mois, la purge aurait pu effacer la mauvaise copie, l'alerte des 9 jours sonner à tort chaque lundi, et « derniere » restaurer une ancienne. Corrigé (U91). Sa seconde passe a trouvé que la restauration purgeait avant de télécharger la copie choisie, et pouvait donc l'effacer : corrigé aussi (U92). À retenir : ne pas se fier au nom d'un champ, le comparer à un cas réel.

Premier essai des trois agents : tous les défauts posés ont été trouvés. Première répétition le 24/12, sur la vraie copie du 23/12 : 41 éléments restaurés à l'identique.
