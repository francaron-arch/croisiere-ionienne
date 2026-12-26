---
paths:
  - "firestore.rules"
  - "_source/fb-entry.js"
  - "_source/core.js"
  - "_source/ext/**"
  - "_source/scripts/regles/**"
  - "_source/tests/*emu*"
---
# Firebase : données, droits, règles

- Projet `croisiere-ionienne`, Firestore avec connexion anonyme (et Google pour le skipper, en service). `config.js` contient des identifiants publics.
- Les données sont sous `trips/<clé du lien d'invitation>`. Les clés d'invitation et de skipper ne sont jamais dans le dépôt.
- Tests des règles : `npm run test:rules` (émulateur, `owner-emu.mjs` qui importe `rules-emu.mjs`, joué aussi par les contrôles). Les règles sont communes à la recette et à la production : avant de les changer, vérifier que la version en ligne marche encore.
- `firestore.rules` est un **modèle** : le repère des empreintes y est volontairement invalide, la console refuse le fichier brut. Le texte à coller est fabriqué sur le téléphone de François par la page `recette/regles.html` du dépôt recette (source `_source/scripts/regles/`, `python3 _source/scripts/regles/page.py ../croisiere-ionienne-recette`), qui y met l'empreinte SHA-256 de ses clés. Chemin : *Firestore Database › Règles › Publier*. Ne publier la page qu'après relecture des règles par le coordinateur ; ni clé ni empreinte dans le dépôt, les tickets ou le chat.
- **Écriture limitée aux voyages déclarés** (`declare(k)`, ticket #74, en place depuis le 24/12/2026 ; page retirée, à remettre en ligne le temps de publier) : un nouveau voyage, d'essai compris, n'accepte rien tant que François n'a pas republié les règles depuis la page. Toute règle d'écriture sous `trips/` doit passer par `declare`. Les lectures ne sont pas limitées. La sauvegarde (compte de service) n'est pas concernée.
- Nouveau dossier de données partagé : l'ajouter aussi aux données d'essai (`_source/demo.js` et `demoData`) et à la sauvegarde (`COLLECTIONS`, `_source/backup/lib.js`), sauf s’il est relevé à part par son robot (`retours`, `usage`).
- `usage/<lundi>`, lecture (#238, 2.22, **règle à republier avant la recette**) : le skipper seul, `get` d'une semaine à la fois, à partir de lundi + 10 jours ; ni liste ni suppression.
- `usage/<lundi>` (#179 ; règle publiée par François le 25/12/2026, lecture refusée vérifiée sur la vraie base) : totaux de la semaine. L'équipage peut seulement ajouter 0 ou 1 à un nombre connu, jusqu'à lundi + 10 jours ; ni suppression depuis l'appli (lecture : ligne #238). Limite partagée avec le robot (`semainesCloses`). 2.9 (#276) : 33 noms, rangés par sept dans la règle (au-delà de 1 000 calculs, tout est refusé) ; règle à republier avant la recette, et ne jamais revenir à l'ancienne une fois la 2.9 en production.
- Tests sur émulateur : `regles-emu.mjs` charge les règles remplies ; déclarer les voyages du test avec `declarer(...)`.
- Seul le skipper modifie `prog`, `days`, `news`, `carnet`, `boat` et `conf` (lien visiteur, #157 ; règle publiée par François le 25/12/2026) : le propriétaire Google (`meta/owner`, créé une seule fois, jamais modifiable) ou, tant qu'il n'existe pas, un appareil rattaché par le code. Aucune adresse e-mail dans le dépôt ni dans les règles. Les autres collections de `trips/<clé>` sont ouvertes à l'équipage connecté.
- Lien visiteur `#v=<clé>` : vitrine en lecture seule dans `pub/<clé>`, publiée par l'appareil du skipper.
