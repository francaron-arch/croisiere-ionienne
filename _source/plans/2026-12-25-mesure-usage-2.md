# Savoir qui revient et si l'appli sert à bord (v2.9.0)

Ticket #276, lancé par le skipper le 25/12/2026. Suite de `2026-12-25-mesure-usage.md`.

## But
Ajouter les compteurs manquants avant avril, pour que les chiffres d'avril et d'août se comparent.

## Ce qui change
- Treize gestes (33 en tout), aucun retiré des règles. Repère du téléphone `{s,g,j}` : `j` = jours de la semaine où l'appli a été ouverte, trois au plus. « revenu » et « jours3 » déduits dans `usageDu` (core.js).
- Règles : à la modification, seuls les nombres touchés sont vérifiés (limite de 1 000 calculs d'une règle, atteinte à l'essai : les noms sont rangés par paquets de sept).
- Relevé : `v2` dit si les nouveaux gestes étaient mesurés ; sinon ils sont absents. `equipage`, `annonce`, `lien` ne sont plus relevés.
- Le skipper reste non compté.

## Ce qui pourrait casser
- Règles à republier **avant** la recette : sinon les nouveaux noms sont refusés en silence, et le geste est perdu pour la semaine.
- Ne jamais revenir aux anciennes règles : une fiche portant un nouveau nom refuserait tout ajout.
- Retour arrière de l'appli : suspendre le robot `Usage`, qui suit la version en production et relèverait sinon les semaines sans les nouveaux gestes.
- Première semaine de mise à jour partielle.

## Tests
U131, U133, U134, U177 à U179, E110 à E114, E240, F9, B7.

## Bilan (après le push)
