---
paths:
  - "_source/tests/**"
  - "_source/scripts/**"
  - ".githooks/**"
  - ".github/workflows/**"
  - "SPECS.md"
  - "ARCHITECTURE.md"
  - "docs/archi/**"
---
# Tests, contrôles et doc qui suit le code

## Doc qui suit le code (obligatoire)

Avant toute évolution, relire `CLAUDE.md`, la règle du sujet, `SPECS.md` et `_source/tests/TESTS.md`. Après, les mettre à jour dans le même push (`check_docs.py` ne vérifie pas `SPECS.md`). Garde-fous (la doc est contrôlée par `_source/scripts/check_docs.py`, qui vérifie aussi que `CHAINE-AGENTIQUE.md` cite chaque agent, règle, compétence, script et robot) :
- `build_repo.py` affiche un avertissement si la doc est en retard ;
- le garde-fou des envois (`.githooks/pre-push`, joué par git) **bloque tout push direct sur `main`** et tout envoi d'un secret ;
- la **demande de fusion** vers `main` (« pull request ») échoue si la section « Fonctions » (`.claude/rules/code.md`) n'est pas à la version mineure de `_source/VERSION`, si un test auto manque au catalogue, si l'historique des tests n'a pas de ligne pour la version, si `CLAUDE.md` dépasse 200 lignes ou 12 000 caractères ou ne cite pas une règle de `.claude/rules/`, si le code change sans version augmentée ni `index.html` reconstruit, ou si la version mineure change sans plan dans `_source/plans/` ;
- GitHub Actions relance ce contrôle et toute la suite de tests sur chaque demande de fusion (`fusion.yml`, qui appelle `checks.yml`), puis sur `main`. GitHub refuse une fusion au rouge et tout envoi direct sur `main` (règle posée par François le 24/12, sans exception).

- **Essais longs en parallèle** (accord de François, 26/12, #306, étendu le 27/12, #458) : `ecrans.yml` est la seule liste, pour la demande de fusion, `main`, la recette et la mise en production : `e2e.js` sur 6 machines, les suites des voyages (3.0) sur 4, le faux Firebase sur 2. Une nouvelle suite s'y ajoute (`agentique-test.py` refuse un fichier `…-e2e.js` ou `…-emu.mjs` oublié) et sait se découper (`LOT`). Un essai ne doit donc rien attendre d'un autre. « doc-et-tests » n'est vert que si toutes les machines et les contrôles le sont.

Un envoi sur `claude/…` seul ne lance aucun contrôle. Sur une demande de fusion, vérifier soi-même « porte-main / doc-et-tests » ; sur `recette` et `main`, « doc-et-tests » (`gh api repos/francaron-arch/croisiere-ionienne/commits/<sha>/check-runs`, 6 min environ), et corriger tout de suite si c'est rouge. François ne surveille pas GitHub. Ne jamais masquer ni désactiver un échec pour éviter ses mails.

`ARCHITECTURE.md` se met aussi à jour à chaque évolution, dans le même push : date et version en tête, schémas, et ce qui passe de « prévu » (⏳) à « en essai » (🧪) puis « en service » (✅). Ce point n'est pas vérifié par `check_docs.py`. Les schémas sont huit planches détaillées (`docs/archi/`, PNG et SVG), au niveau d'un dossier d'architecture (ne pas les simplifier) : modifier `_source/scripts/archi/planches.js` (contenu) ou `lib.js` (dessin), lancer `node _source/scripts/archi/render.js`, regarder chaque image avant d'envoyer. Pas de bloc Mermaid (non dessiné sur le téléphone de François).

## Contrôles bloquants (voulus par François le 23/12/2026)

`python3 _source/scripts/controles.py [--base <commit>]` refuse : un **secret** dans les fichiers ; une **dépendance** non autorisée (outil npm, action GitHub, fichier de `vendor/` ou de `cartes/lib/`, service ou adresse appelés par l'appli) ; un **test retiré** ou mis de côté ; un **correctif sans test**. Il tourne sur la demande de fusion (bloque l'entrée dans `main`), à la mise en production (bloque la publication, comparaison avec la dernière) et sur `recette` (informe seulement). Il se vérifie lui-même : `python3 _source/tests/controles-test.py`.
- **Correctif** = seul le dernier chiffre de la version monte par rapport à la base, ou le code de l'appli change sans que la version monte ; il faut un nouveau test ou une nouvelle vérification (`ok(`, `assert`). Un correctif livré dans une nouvelle fonction (chiffre du milieu) n'est pas repéré.
- **Faux positif** ou ajout voulu : une ligne « genre clé : raison » dans `_source/scripts/controles-autorises.txt` (le message d'erreur la donne), **et le dire à François dans le fil**. Ne jamais l'ajouter pour faire passer une faute.
- Le garde-fou refuse aussi tout envoi contenant un secret repéré (un secret envoyé est déjà public : le changer), et toute création, tout effacement ou déplacement d'une étiquette `prod/…` (réservées au robot).
- **Au début d'un fil qui touche au dépôt : `python3 _source/scripts/garde.py`** pose ce garde-fou (`build_repo.py` et `check_docs.py` le posent aussi). Le hook Claude Code (`.claude/settings.json`) ne s'est pas déclenché dans un fil démarré hors du dépôt (essai du 24/12) : ne pas compter dessus. Jamais de `--no-verify`.
- **C'est un filet contre les oublis, pas une barrière.** Depuis la v1.27, refusés aussi : test vidé de ses vérifications, secret en base64 ou hexadécimal, adresse recollée de morceaux, appel depuis `app.html`, installations courantes hors des listes. Non repérés : un test court-circuité autrement (`return` en tête, condition fausse, vérification toujours vraie), un secret d'une forme inconnue, encodé deux fois, coupé en morceaux ou dans l'historique Git, une adresse assemblée par `join` ou `concat`, une installation rare. La relecture (securite, testeur) reste nécessaire.

## Tester

- ESLint : `npm run lint` (`_source/scripts/lint.mjs`) cherche les vraies erreurs, pas le style, sur les sources recollées comme au build. Seule une alerte nouvelle bloque la demande de fusion ; les alertes déjà connues sont dans `_source/scripts/eslint-baseline.json` (après en avoir corrigé, `node _source/scripts/lint.mjs --maj`).
- CodeQL (`.github/workflows/codeql.yml`) : analyse de sécurité de GitHub à chaque envoi et chaque lundi, sans jamais bloquer. Vérifié le 23/12/2026 : les alertes `js/xss` sur `index.html` sont des fausses alertes (textes échappés, essayé avec des données piégées) ; tout nouveau champ affiché doit passer par `esc()`. « Cache poisoning » sur `ecrans.yml` et `deploy.yml` (26/12, #306 ; 27/12, #458) : fausse alerte, aucun cache n'est utilisé, le commit joué a déjà été vérifié par « controle » et le travail n'a qu'un droit de lecture.
- Tests unitaires : `node --test _source/tests/unit.js` (moins d'une seconde).
- Tests automatiques : `_source/tests/e2e.js` (puppeteer-core), catalogue dans `_source/tests/TESTS.md`. Servir la racine sur le port 8765 puis `NODE_PATH=/home/user/build/node_modules node _source/tests/e2e.js [préfixe]`. Ils tournent en mode démo : Firebase et les services externes sont bloqués ou simulés, aucune donnée réelle n'est touchée.
- Faux Firebase : `npx firebase emulators:exec --project demo-ion27 "node _source/tests/emu-e2e.js"` (serveur 8765 lancé) joue les écritures réelles avec les règles. Comparaison d'écrans : `node _source/tests/ecrans.js <avant> <après>`.
- Avant chaque push : relancer au moins les tests de la partie modifiée, et toute la suite pour une nouvelle fonction. Ajouter un test et une ligne au catalogue pour chaque nouvelle fonction ou bug corrigé, et noter la campagne dans l'historique de `TESTS.md`.
- **Changement de navigation** (validé par François le 25/12, après le #198) : essayer « retour » d'Android depuis chaque écran ouvert par l'accueil, avant, pendant et après la croisière. Écrire dans les critères du ticket où il mène à chaque fois, et couvrir chaque nouveau chemin par un test de bout en bout (modèles : E61, E94).
- À la main : `index.html?local#k=test&s=codeskipper123` (mode démo skipper). Vérifier la console et faire des captures en viewport mobile.
