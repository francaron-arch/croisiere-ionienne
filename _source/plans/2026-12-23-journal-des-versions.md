# Journal des versions (v1.16.0)

Demandé par François le 23/12/2026 : « On peut ajouter un journal des versions ? »

## But
Savoir ce qui a changé, sur le téléphone comme sur GitHub.

## Ce qui change
- `CHANGELOG.md` (source unique), injecté dans l'appli par `build_repo.py`.
- Toucher la version ouvre le journal des versions ; le journal technique s'ouvre depuis un bouton.
- En recette, les versions absentes de la vraie appli sont signalées.
- `check_docs.py` exige une entrée pour chaque nouvelle version.

## Ce qui pourrait casser
- L'accès au journal technique.

## Tests
- X1 (modifié), R1 (complété).

## Bilan (après le push)
En recette seulement, en attente de l'accord de François pour la vraie appli.
