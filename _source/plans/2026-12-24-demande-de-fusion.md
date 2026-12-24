# Entrée dans main par demande de fusion (outillage, sans version)

Demandé par François le 24/12/2026 : « On lance A B C D G H » (ici, C : tout entre dans main par une demande de fusion testée).

## But
Une seule porte vers le code de référence, tenue par GitHub et non par la bonne volonté du fil qui code.

## Ce qui change
- `fusion.yml` (nouveau) : rejoue `checks.yml` sur chaque demande de fusion vers `main`, sous un nom à part (`porte-main / doc-et-tests`) ; le robot qui fusionnait `livraison` disparaît, et les contrôles perdent le droit d'écrire dans le dépôt.
- `codeql.yml` : analyse aussi les demandes de fusion.
- Garde-fou local : refuse `livraison`, dit quoi faire à la place.
- Règle GitHub de `main`, à compléter par François : demande de fusion obligatoire, `porte-main / doc-et-tests` obligatoire, aucune approbation demandée.

## Ce qui pourrait casser
- Un fil parti d'avant ce changement peut encore pousser sur `livraison` et réveiller l'ancien robot, car GitHub lit le workflow du commit envoyé : ses tests tournent, puis il fusionne. Seule la règle GitHub complétée ferme ce chemin.
- Deux demandes vertes séparément mais incompatibles : repérées par les tests rejoués sur `main`.
- Tant que la règle GitHub n'est pas complétée, un envoi direct reste techniquement possible.
- Retour arrière : annuler ce commit, et retirer les deux cases de la règle GitHub.
- L'ancien robot refusait de fusionner si Pages publiait `main`. Ce filet disparaît : ne pas remettre Pages sur la branche `main`, une fusion publierait l'appli.

## Tests
- `agentique-test.py` : envoi sur `livraison` refusé, effacement permis, workflow sans droit d'écriture.
- Essai réel : ce changement entre lui-même par la première demande de fusion.

## Bilan (après le push)
Demande n° 1. Première relecture par testeur et securite : KO tous les deux, pour le même défaut (au 2e envoi, un test retiré au 1er devenait invisible) ; securite a vu aussi qu'un vert de recette aurait pu ouvrir `main`. Corrigés, puis revérifiés par les deux : OK. À retenir : un contrôle de chaîne se teste aussi au deuxième envoi.
