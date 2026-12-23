# Recette et mise en ligne seulement si les tests passent (v1.13.0)

Demandé par François le 23/12/2026 : « Oui ok » (publier seulement si les tests passent) et « lance aussi un environnement de recette, et comme ça sur celui-là pas besoin de faire passer les tests non ? ».

## But

- **Production** (l'appli de l'équipage) : ne publier que ce qui a passé tous les tests.
- **Recette** : une copie d'essai, publiée sans attendre les tests, où François essaie une évolution sur son téléphone avant l'équipage. Elle se reconnaît au premier coup d'œil, a ses propres données et ne gêne jamais la vraie appli.

## Ce qui change

- **Branches GitHub** (GitHub Pages publie toujours `main`, on ne peut pas changer son réglage d'ici) :
  - `livraison` : Claude y pousse ; GitHub lance contrôle de doc, tests unitaires et tests de bout en bout ; **si tout est vert**, il fusionne dans `main`, qui est publié. Sinon rien n'est publié.
  - `recette` : Claude y pousse une évolution ; GitHub construit la version recette et la publie dans le dossier `recette/` de `main`, à l'adresse `…/croisiere-ionienne/recette/`. Les tests tournent aussi, pour information, sans bloquer.
  - Plus de push direct sur `main` : le hook Claude Code le bloque.
- **Mode recette dans l'appli** (construit avec `build_repo.py --recette`) :
  - bandeau orange « RECETTE · données d'essai » en haut de chaque écran, titre et nom d'appli « Recette » ;
  - données Firebase séparées : tout va sous `trips/rec_<clé>`, même si on ouvre la recette avec le vrai lien d'invitation. Les données de l'équipage ne sont jamais lues ni écrites ;
  - mémoire du téléphone séparée : toutes les clés du localStorage sont préfixées `rec:` (même adresse que la production, donc même stockage sans ce préfixe) ;
  - hors-ligne séparé : service worker propre au dossier `recette/`, caches nommés `ion27rec-…` ; le service worker de la production ignore `recette/` et ne supprime plus que ses propres caches ;
  - installable à part (manifeste « Recette Ionienne », autre icône de couleur), sans remplacer l'appli installée ;
  - pas de publication de la vitrine visiteur depuis la recette.
- **Flux** : évolution → recette → feu vert de François → livraison. Petit correctif → livraison directement.

## Ce qui pourrait casser

- La production pourrait servir la recette ou l'inverse via le service worker : test dédié (R1).
- Le service worker de la production supprimait tous les autres caches : corrigé par préfixe, testé.
- La fusion automatique échoue si `main` a bougé : la tâche fusionne avec un commit de fusion, et réessaie.
- Si GitHub Actions est en panne, rien n'est publié : on attend, ou on pousse sur `main` en dernier recours après accord de François.

## Tests

- Unitaire U16 : chemin des données en recette (`rec_<clé>`).
- Bout en bout R1 : la recette affiche le bandeau, ne voit pas la clé ni les données de la production, écrit ses clés avec `rec:`, a son propre service worker ; la production n'est pas contrôlée par celui de la recette.
- À la main : ouvrir la recette sur le téléphone de François, l'installer à côté de l'appli.

## Bilan (après le push)

À compléter.
