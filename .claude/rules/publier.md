---
paths:
  - ".github/workflows/**"
  - "_source/VERSION"
  - "CHANGELOG.md"
  - "_source/scripts/build_repo.py"
  - "_source/scripts/recette.py"
  - "_source/scripts/nouveautes.py"
  - "_source/icons-recette/**"
  - "_source/demo.js"
---
# Construire, versions, recette, production

## Construire

```
python3 _source/scripts/build_repo.py          # index.html + sw.js
python3 _source/scripts/build_repo.py --fb     # refait aussi fb.js
```

`--fb` demande les versions figées de `_source/outils-fb/` (`firebase` et `esbuild`), installées via npm dans le dossier `$BUILD` (par défaut `/home/user/build`). La mise en production refait `fb.js` et refuse s’il diffère. `--recette=DOSSIER` construit la version recette. La version affichée (accueil, onglet Équipage, journal) est `v<numéro> · <date heure de Paris>`, par exemple `v1.6.0 · 21/12 00:52`. Le numéro est dans `_source/VERSION`. Avant d'envoyer un changement **de l'appli**, l'augmenter (un changement de sauvegarde, de tests, de doc ou de contrôles ne change ni la version ni `index.html` : ne pas reconstruire) :
- **correctif** (bug, texte, réglage) : dernier chiffre, 1.6.0 → 1.6.1 ;
- **nouvelle fonction** : chiffre du milieu, 1.6.1 → 1.7.0 ;
- **refonte majeure** : premier chiffre, 1.7.0 → 2.0.0.

## Journal des versions

`CHANGELOG.md` : une entrée `## X.Y.Z · jj/mm` pour chaque nouvelle version (le contrôle l'exige), une ou deux lignes en langage simple, seulement ce qui change pour l'utilisateur ; ni prénom ni détail de sécurité exploitable. La ligne « Dans la vraie appli : X.Y.Z » est à mettre à jour après chaque mise en production (la recette signale les versions plus récentes) ; elle ne change pas l'appli en ligne.

**Groupes du journal** (#393) : `_source/journal.json`. Une nouvelle entrée rejoint d'elle-même le groupe le plus récent. Le fil qui lance la recette, et lui seul, le met à jour : si ce groupe est déjà dans la vraie appli et que la livraison apporte du neuf, ajouter un groupe (`de` = sa première version, titre, une à trois lignes en mots de tous les jours, ni prénom ni lieu) ; sinon revoir ses trois lignes. Une livraison de simples corrections n'ouvre pas de groupe. Ces lignes sont celles de la fenêtre « Nouveau dans l'appli » (#392) et du message à l'équipage : l'« OK prod » les couvre.

## Documentation

Après chaque mise en production, lancer l'agent `documentation` avec la liste de ce qui change (journal depuis l'étiquette précédente), vérifier son diff (dépôt public : ni ticket ni faiblesse), l'envoyer par demande de fusion, puis refaire la page (`doc_page.py <dossier hors dépôt>`) et la republier à la même adresse, planches comprises.

## Nouveautés pour l'équipage

À chaque mise en production (demandé par François le 24/12), une fois l'étiquette `prod/…` posée (avant, il ressortirait la livraison précédente), le fil qui la fait lance `python3 _source/scripts/nouveautes.py` : il sort tout ce que le journal ajoute depuis la mise en production précédente. Il en tire, à partir des lignes du groupe du journal s'il est nouveau, un message **prêt à copier** pour l'équipage, donné à François avec la confirmation de mise en ligne : cinq lignes au plus, ce qu'on peut faire de nouveau et où toucher, mots de tous les jours, ni numéro de version ni détail technique. Rien de visible pour l'équipage : le dire, et ne pas inventer de message. François l'envoie lui-même.

## Déploiement : recette et production

**Règle de François (23/12/2026) : rien ne change dans la vraie appli sans qu'il le demande, petites corrections comprises.** Il donne son accord dans le chat.
- La production ne part que par le workflow « Mise en production » (`.github/workflows/deploy.yml`), lancé à la main avec le commit exact essayé en recette : `gh api -X POST repos/francaron-arch/croisiere-ionienne/actions/workflows/deploy.yml/dispatches -f ref=main -f 'inputs[sha]=<40 caractères>' -f 'inputs[essai]=false' -f 'inputs[version]=X.Y.Z' -f 'inputs[accord]=cmsg_…'`. `essai=true` (défaut) contrôle sans publier. `accord` est l'identifiant du message, ou de la carte, où François accepte cette version ; sans lui, ou si la version du commit n'est pas celle-là, le robot refuse. Il reste dans l'étiquette. Un accord ne sert qu'une fois.
- **Ne le lancer avec `essai=false` que sur un message de François qui demande cette mise en production précise.** Un accord ne vaut que pour la version dont on parlait ; dans le doute, c'est non. Le bouton « Livrer » du kanban n'est qu'une demande : lui montrer une carte de décision avec la version exacte et tout ce qu'elle emporte depuis la dernière étiquette `prod/…`, et attendre son accord.
- Il refait toujours les contrôles, la doc et la comparaison des fichiers construits avec les sources. **Les tests longs ne sont pas rejoués s'ils ont tous passé en recette sur ce commit exact** (choix de François, 27/12, #458) ; ils le sont au moindre doute, si les robots de test ont changé, à la première version d'un nouveau premier chiffre (#466), ou avec `-f 'inputs[rejouer]=true'`. Puis il publie les fichiers du commit tels quels, vérifie que chacun est en ligne et pose une étiquette `prod/…`. La liste de ces fichiers est dans `_source/scripts/publication.py` : un nouveau fichier ou dossier à publier s'y ajoute. **Ce script, `deploy.yml` et les contrôles sont lus sur `main`** : si la recette les a changés, les faire entrer dans `main` (ces outils seuls, par demande de fusion) avant de lancer la mise en production, sinon le dossier manque en ligne (constaté le 26/12 avec `cartes/` et `demo/`). `recette.py` les nomme, avant l'envoi et à la fin, sous « AVANT L'OK prod » : le faire aussitôt, sans attendre l'accord. Retour arrière : relancer avec le commit de l'étiquette précédente, sa version et l'identifiant de sa demande.
- **La production part de la branche `recette`, `main` suit** : un commit peut être en ligne sans être dans `main`. Les robots qui ont la clé de la base prennent donc le commit de la dernière étiquette `prod/…`, jamais `main` (`sauvegarde.md`).
- **Entrer dans `main`** (depuis le 24/12, la branche `livraison` ne sert plus) : pousser sa branche `claude/…`, ouvrir une demande de fusion vers `main`, attendre « porte-main / doc-et-tests » au vert, puis fusionner soi-même : `gh api -X PUT repos/francaron-arch/croisiere-ionienne/pulls/<n>/merge -f sha=<commit testé>`. François n'a rien à y faire. **Après la fusion, attendre le résultat des tests de `main`** (6 min environ) avant de dire « c'est au vert » ou de clore le fil ; rouge : chercher la cause tout de suite, ou en faire un ticket. Une fusion ne publie rien tant que Pages reste sur « GitHub Actions » (ne jamais le remettre sur `main`).
- **Recette** : dépôt public à part, `francaron-arch/croisiere-ionienne-recette`, publié par Pages (branche `main`) à `https://francaron-arch.github.io/croisiere-ionienne-recette/`. Il est hors du dossier de la vraie appli, sinon Chrome sur Android refuse de l'installer (périmètres imbriqués). Pour publier : cloner ce dépôt à côté, puis `python3 _source/scripts/recette.py --testeur "OK : …" --securite "OK : …"` (gros ticket : ajouter `--architecte "OK : …"`) : il refuse si aucun commit depuis la dernière recette ne cite de ticket (« (#58) » ; volontaire : `--hors-ticket`), pousse le code sur la branche `recette` (la mise en production n'accepte qu'un commit de cette branche), refuse ce que la mise en production refuserait (fichier fabriqué en retard, `fb.js` compris ; contrôles comparés à la dernière mise en production), attend les tests (6 min environ, 45 au plus : la lancer en arrière-plan), construit, publie, puis passe les tickets cités « En recette » (`flux.py`). Fichiers du dépôt recette : générés, ne pas les modifier à la main.
- **Recette groupée** (demandé par François le 25/12, #306) : les tickets finis pendant qu'une recette est en test partent ensemble dans la suivante. `recette.py` s'en charge : après ses contrôles, il pousse le code sur la branche `attente` (jamais à la main) et attend son tour ; le dernier arrivé contient les autres et lance pour tous. Rien en test : le ticket part tout de suite, sans attendre de compagnie.
  - **Une seule version par groupe** : la plus haute ; une nouvelle fonction qui rejoint des correctifs fait monter le chiffre du milieu. Elle monte à chaque recette et ne resert pas, sauf si ses tests ont échoué. L'« OK prod » porte sur cette version, donc sur tout le groupe : le message à François liste les tickets, avec 5 vérifications au plus pour l'ensemble.
  - **Tests au rouge** : le fil qui a lancé corrige pour tous et relance avec `--repare`, ou retire le ticket fautif (`git revert`, ligne « Retrait #N »). Les autres attendent ; une heure sans réparation, et le dernier arrivé prend la suite. Le ticket retiré reste « En cours ».
  - **Entrer dans un groupe qui a déjà une nouvelle version X.Y**, ou juste après une telle recette pas encore publiée : avis architecte si ce ticket en est une aussi, sinon `--petit`. `recette.py` refuse un `index.html` qui n'a pas été reconstruit après la fusion. Un conflit de fusion dans le code (pas la version, le journal ni les fichiers générés) se fait relire par testeur et securite.
  - La mise en production refuse un commit qui n'est pas celui publié en recette sous cette version.
  - Le ticket porte « Codé · attend la recette » et rend sa place de chantier. Fil disparu : un autre du groupe lance après 10 minutes ; si plus aucun script ne tourne, relancer `recette.py` depuis n'importe quel fil du groupe. Relancé depuis le clone qui a lancé (échec ou coupure), il n'attend pas : il note ce qu'il envoie (`.git/recette-lancee`), reprend aussitôt sa propre recette, sans rejouer les tests GitHub déjà passés sur ce commit, avant le groupe formé entre-temps (tant qu'aucun autre fil n'est parti). Un seul `recette.py` à la fois par copie de travail ; tests au rouge : il le dit tout de suite.
- Réglage GitHub Pages : source « GitHub Actions » (fait par François le 23/12).
- Après une fusion, repartir de `origin/main`.
- La recette se reconnaît (bandeau orange, nom « Recette »), a ses données sous `trips/rec_<clé>` dans Firebase, son localStorage préfixé `rec:`, sa propre session Firebase (appli nommée « recette »), son service worker et ses caches (`ion27rec-`), son manifeste et son icône orange « RECETTE » (`_source/icons-recette/`). Sa vitrine visiteur, à elle, ne part qu'au toucher (« Voir comme mes proches » ou partage du lien), jamais toute seule. Ouverte sans invitation, elle crée un voyage d'essai propre à l'appareil (`essai-…`), sur lequel la connexion Google rend skipper. Depuis les règles du ticket #74, ce voyage refuse les écritures tant qu'il n'est pas déclaré : pour essayer sur un autre téléphone, partager l'invitation de la recette.
- **Données d'essai** (recette seulement) : `_source/demo.js`, injecté par `build_repo.py` pour `--recette` uniquement, ajoute un bloc dans Équipage (« Remplir » / « Retirer »). Tout ce qu'il crée a un identifiant `demo-` : « Retirer » n'efface que cela. Un nouveau dossier de données partagé doit y être ajouté (et à `demoData`).
- Le service worker reprend la nouvelle version à la réouverture de l'appli.
