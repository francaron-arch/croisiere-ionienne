# Audit complet et audit rejouable (sans version de l'appli)

Demandé par François le 24/12/2026 : « lance un audit produit, design, code, architecture et sécurité et mets à jour toute la doc », avec un agent audit « comme ça on le mettra à jour à chaque fois ».

## But
Savoir où en est la 2.1.0, remettre la doc d'accord avec l'appli, et pouvoir refaire le même audit plus tard en comparant.

## Ce qui change
- Compétence `audit` (`.claude/skills/audit/`) plutôt qu'un sixième agent : elle lance les cinq agents existants sans recopier leurs fiches.
- `SPECS.md`, `ARCHITECTURE.md`, les planches, `README.md`, `TESTS.md`, règles code, Firebase et sauvegarde.
- `ecrans.js` : l'écran « urgences » ouvrait la météo ; il ouvre maintenant les urgences.
- Aucun changement de l'appli.

## Ce qui pourrait casser
- Rien dans l'appli. Le fil de la chaîne agentique modifie `CLAUDE.md` et les fiches au même moment : partage des fichiers convenu avec lui.

## Tests
- Contrôles, tests unitaires, `ecrans.js` ; toute la suite sur la demande de fusion.

## Bilan (après le push)
18 tickets, #136 à #153. Rien n'a changé dans l'appli.
