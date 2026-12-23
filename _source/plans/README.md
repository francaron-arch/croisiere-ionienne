# Plans d'évolution

Un fichier par évolution (nouvelle fonction ou refonte, c'est-à-dire tout changement du chiffre du milieu ou du premier chiffre de la version). Pas de plan pour un petit correctif : tests et doc à jour suffisent.

Nom : `AAAA-MM-JJ-sujet-court.md`. Écrit **avant** de coder, complété à la fin. Si le changement est gros, le montrer à François avant de coder.

## Modèle

```
# <Titre de l'évolution> (v1.13.0)

Demandé par François le JJ/MM/AAAA : « citation courte de la demande ».

## But
Ce que ça apporte à l'équipage, en une ou deux phrases. Ma lecture de la demande si elle était ambiguë.

## Ce qui change
- écrans, données Firestore, règles, fichiers touchés

## Ce qui pourrait casser
- fonctions voisines, hors ligne, visiteur, règles Firestore, vieux téléphones
- cas tordus : annuler, supprimer puis remettre, filtre coupé, deux personnes en même temps

## Tests
- tests auto ajoutés ou modifiés (identifiants du catalogue)
- vérifications à la main

## Bilan (après le push)
Version poussée, résultat des tests, écarts avec le plan. Après la mise en prod : ce qui nous a échappé, et la règle ou le test à ajouter.
```
