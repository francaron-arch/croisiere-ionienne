# Sauvegarde automatique des données de l'équipage (v1.14.0)

Demandé par François le 23/12/2026 : « peut-être faire une sauvegarde automatique des données tous les 7 jours plutôt non ? Avec purge une fois par mois », puis « pas possible de générer un batch automatique ? Avec logs ».

**Statut : validé par François le 23/12/2026, codé en v1.14.0.** La v1, une sauvegarde déclenchée quand le skipper ouvre l'appli, a été écartée par François.

## But

Une copie complète des données de l'équipage chaque semaine, sans que personne n'y pense, avec un journal de chaque passage, une purge automatique et une restauration simple. Sans formule Blaze, et sans que les données personnelles se retrouvent dans un endroit public.

## Comment

**Un batch GitHub Actions hebdomadaire, dans un second dépôt privé** `croisiere-ionienne-sauvegardes` :

- **Quand** : chaque lundi à 4 h (heure de Paris), plus un lancement à la demande.
- **Ce qu'il fait** : il se connecte à Firebase comme un appareil de l'équipage (connexion anonyme + clé du voyage). Il lit toutes les collections du voyage : équipage, idées, votes, qui apporte quoi, avitaillement, caisse, résas, annonces, réglages, programme et journées modifiés. Il range la copie compressée dans une « release » privée du dépôt, nommée par la date (`sauvegarde-2027-01-04`).
- **Journal (logs)** : date, durée, nombre d'éléments par collection, taille de la copie, copies supprimées par la purge. **Jamais de contenu, de prénom ni de clé.** GitHub masque en plus les secrets d'office. Le même résumé est écrit dans la description de chaque release.
- **Purge** : à chaque passage, les copies de plus de 31 jours sont supprimées, **en gardant toujours les 4 plus récentes**. On a donc 4 à 5 semaines d'historique, et jamais zéro copie, même après plusieurs échecs.
- **Échec ou passage manqué** :
  - un échec met le passage en rouge, et GitHub envoie un mail à François ;
  - chaque passage vérifie que la copie précédente a moins de 9 jours. Sinon, il signale le trou dans le journal et échoue volontairement, ce qui envoie aussi un mail ;
  - Claude vérifie la date de la dernière copie lors du point mensuel.

## Pourquoi ces choix

- **Un dépôt privé séparé, pas celui de l'appli** : le dépôt de l'appli est public, donc ses journaux et ses fichiers sont lisibles par tous. Dans le dépôt privé, les journaux, les copies et les secrets ne sont visibles que de François. Autre avantage : GitHub suspend les tâches planifiées d'un dépôt public après 60 jours sans activité, et cette règle ne vise pas les dépôts privés. De toute façon, le batch crée une release chaque semaine.
- **Des releases plutôt que des fichiers dans le dépôt** : une copie supprimée d'une release disparaît vraiment, alors qu'un fichier supprimé resterait dans l'historique git. La purge est donc réelle.
- **Accès** : la clé du voyage donne exactement les droits d'un équipier, sur ce seul voyage, et rien d'autre dans Firebase. Le batch ne fait que lire. Le code skipper ne sert qu'à restaurer le programme, les journées et les annonces.
  - Variante plus stricte, si François préfère : un compte de service Google en lecture seule (« Cloud Datastore Viewer »). Il ne peut rien modifier, mais il peut lire toute la base, et il demande une dizaine de clics dans la console Google Cloud. La restauration demanderait alors un autre accès.
- **Coût** : gratuit. Le batch prend environ une minute de calcul par semaine, sur les 2 000 minutes par mois offertes pour les dépôts privés. Il fait quelques centaines de lectures Firestore, sur les 50 000 gratuites par jour. Pas de formule Blaze.

## Restauration

Une seconde tâche, « Restaurer », se lance à la demande avec deux choix : la date de la copie, et tout ou une seule collection (par exemple seulement la caisse). Avant de restaurer, elle fait une copie de l'état actuel, ce qui permet d'annuler. François n'a qu'à le demander dans le fil : Claude lance la tâche et vérifie le résultat. Le journal ne contient que les nombres d'éléments remplacés.

## Ce que François devra faire (une seule fois, environ 3 minutes)

1. Valider ce plan. Claude crée alors le dépôt privé et y installe le batch.
2. Sur GitHub, dans ce dépôt : *Settings › Secrets and variables › Actions › New repository secret*. Ajouter deux secrets :
   - `TRIP_KEY` : la clé du voyage, c'est-à-dire ce qui suit `#k=` dans le lien d'invitation ;
   - `SK_CODE` : le code skipper, ce qui suit `&s=` dans le lien skipper. Il ne sert qu'à la restauration.

   Claude ne connaît pas ces clés, et elles ne doivent pas passer dans le fil. C'est pour ça que François les saisit lui-même.
3. Garder les mails « Run failed » de ce dépôt : ce sont les alertes de sauvegarde.

Rien à changer dans Firebase : les règles actuelles permettent déjà cette lecture.

## Ce qui change dans le dépôt de l'appli

Presque rien : CLAUDE.md (sauvegarde, restauration, vérification mensuelle) et ce plan. Le code de l'appli n'est pas modifié.

## Ce qui pourrait casser

- Si la clé du voyage change un jour, le batch échoue (avec un mail) jusqu'à ce que le secret soit mis à jour.
- Les photos d'idées volumineuses peuvent faire peser la copie quelques Mo, très en dessous de la limite de 2 Go par fichier de release.
- Une restauration pourrait écraser des ajouts récents : d'où la copie automatique juste avant, et la restauration par collection.
- GitHub décale ou saute parfois un passage planifié, en cas de forte charge. C'est rattrapé au passage suivant, et le contrôle des 9 jours le signale.

## Tests

- Unitaires : choix des copies à purger (plus de 31 jours, toujours les 4 dernières ; cas à 0, 3 et 10 copies), détection d'un trou de plus de 9 jours, résumé du journal sans contenu personnel.
- Bout en bout sur l'émulateur Firestore : sauvegarde d'un voyage de test, suppression d'une dépense, restauration de la caisse seule. Vérifier que le journal ne contient ni prénom ni clé.
- En vrai : un premier lancement manuel après l'ajout des secrets, puis contrôle de la release et du journal avec François.

## Bilan (après le push)

- v1.14.0 : `_source/backup/` (lib.js, backup.mjs, restore.mjs, rotate.mjs, modèles de workflows). Dépôt privé créé par François (Claude n'a pas le droit d'en créer), workflows installés.
- Tests : U17 à U20, B1 sur émulateur Firestore avec les vraies règles (journal sans donnée personnelle vérifié). Ajouté à GitHub Actions.
- Reste : secrets à saisir par François, puis premier passage manuel (B2).
