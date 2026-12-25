# Savoir ce qui sert, en totaux (v2.5.0)

Demandé par François le 25/12/2026 : « un équivalent de Google Analytics qui permettrait à un agent spécialiste des analytics de faire des recommandations au produit en fonction des usages réels de l'application par persona ». Ticket #179.

## But
Choisir les évolutions d'après ce qui sert vraiment. L'appli compte vingt gestes en totaux par semaine pour tout l'équipage ; un agent `analytics` les lit et propose trois conseils au plus. Rien par personne ni par téléphone : ni prénom, ni identifiant, ni heure.

## Ce qui change
- **Étape 1, sans toucher à l'appli** : `_source/backup/usage.mjs` compte ce que la base contient déjà (combien de personnes proposent, votent, jouent), skipper à part (l'équipier relié au propriétaire Google ; sans propriétaire, celui marqué skipper), combien ont fini au moins une série du quiz, sans le 👍 d'un auteur sur sa propre idée ni les votes retirés ; fonctions pures dans `lib.js`. Robot `usage.yml` du dépôt privé, le jeudi et à la main ; il écrit `usage/usage.json`, sans prénom ni clé : chaque voyage y a un repère court dérivé de sa clé, un seul relevé par semaine, jamais d'addition entre voyages. L'agent ne reçoit que ce fichier, et sa fiche lui interdit de le recouper avec les idées ou le quiz signés. Même groupe `concurrency: retours` que l'autre robot. Journal : des nombres de semaines, rien d'autre. Agent `.claude/agents/analytics.md`, lancé quand François écrit « point usage » ou à une rétrospective.
- **Étape 2, règles** : dossier `trips/<voyage>/usage/<date du lundi>` (`2026-12-21`), un document par semaine, vingt nombres. Sorti de la règle générale. Un appareil connecté, dans un voyage déclaré, peut ajouter 0 ou 1 à chaque nombre ; du lundi 0 h UTC jusqu'à lundi + 10 jours, 0 h UTC exclu (le jeudi de la semaine suivante). L'appli ne lit ni n'affiche ces totaux et ne peut pas les effacer. Règles publiées par François avant l'étape 3 ; l'appli en ligne n'écrit pas dans ce dossier, rien ne change pour elle.
- **Étape 3, appli** : `usageDu` (core.js, pure) dit si un geste est à compter ; `ext/usage.js` porte `usage("escale")`, appelé une fois à chaque endroit ; `ST.plus` (`fb-entry.js` et mode démo) ajoute 1 et rattrape lui-même toute erreur : ni message, ni compteur d'échecs, ni retour automatique. Repère de la semaine sur le téléphone : `ion27:us:<voyage>`, `{s:"2026-12-21",g:["ouverte"]}`, remplacé chaque semaine, séparé entre recette, démo et vraie appli ; `ST.plus` présent, puis repère écrit, relu, et seulement alors envoyé.
- **Étape 4, robot** : `usage.mjs` ajoute les semaines closes à `usage.json`, une seule fois chacune, recette exclue, même lancé à la main. La semaine n'est relevée qu'après la même limite, lundi + 10 jours, pour laisser arriver les gestes faits hors ligne ; un jeudi manqué est rattrapé, une semaine sans geste donne des zéros, à partir de la première semaine mesurée. Seuls les vingt noms connus, des entiers positifs et de vrais lundis sont gardés. Les idées envoyées et les séries finies sont comptées par l'appli, comme les commencées : même unité, sans rien tirer des idées signées.
- Gestes, vingt (François, le 25/12 : « mets 20 compteurs ») : la liste est dans `firestore.rules` et `SPECS.md`. Urgences et Sécurité ne sont jamais comptées.
- Hors de `COLLECTIONS` et de `demo.js` : l'appli ne relit jamais ce dossier (comme `retours`).

## Ce qui pourrait casser
- Skipper : compté seulement quand l'appli sait que ce n'est pas lui. Le rôle n'est sûr que si la base donne un propriétaire Google et que ce n'est pas ce téléphone ; ce « pas skipper » est gardé pour les ouvertures hors ligne et effacé dès qu'on devient skipper. Sans propriétaire, ou sans réponse : rien n'est compté. Les gestes faits avant la réponse attendent en mémoire. Un skipper pas encore connecté sur un téléphone neuf compte comme un équipier.
- Recherche en panne de réseau : ce n'est pas « sans résultat », rien n'est compté.
- Visiteur, sans invitation, voyage non déclaré : rien, sans message.
- Hors ligne : l'ajout attend dans la file de la base et part dans la semaine du geste. Après le relevé du jeudi, il n'est plus pris.
- Repère illisible ou stockage plein : rien n'est compté, plutôt que deux fois.
- Même geste deux fois, deux onglets : un seul par semaine et par téléphone. Changement de téléphone ou données effacées : compté de nouveau.
- Deux téléphones en même temps : l'ajout se fait dans la base, aucun n'écrase l'autre.
- Semaine à cheval sur l'année : la date du lundi, en UTC, suffit.
- Appli jamais fermée : `ouverte` est aussi regardé au retour à l'écran.
- iPhone : Safari et l'icône ont chacun leur mémoire, donc « au plus N téléphones ».
- Ancien `fb.js` avec le nouvel écran : `ST.plus` absent, rien n'est compté et le geste marche.
- Nouveau geste plus tard : François republie les règles.
- Quiz et idées : commencé une semaine, fini la suivante. L'agent parle d'indice, jamais de taux d'abandon.
- Écran redessiné sans geste (fiche rouverte après une synchro) : pas compté.
- Envoi refusé : silencieux, et le compteur d'échecs de l'appli ne bouge pas.
- Retour arrière : l'ancienne appli n'écrit rien ; les règles restent.

## Tests
- `unit.js` : lundi de la semaine (31/12, 1/1, dimanche soir), `usageDu`, totaux de l'existant sans prénom, semaine close écrite une seule fois.
- `rules-emu.mjs` : +1 accepté, +2, −1, nombre à virgule, geste inconnu, clé retirée, semaine future, close (jeudi 0 h) ou qui n'est pas un vrai lundi (`2026-02-30`), lecture, suppression, voyage non déclaré refusés ; skipper refusé en lecture aussi.
- `backup-emu.mjs` : `usage.mjs` sans prénom ni clé, recette exclue, deuxième passage identique, deux voyages séparés, jeudi manqué rattrapé, semaine trop jeune laissée.
- `emu-e2e.js` : l'appli réelle, règles posées, ajoute 1. `e2e.js` : chaque geste compté une fois, skipper et visiteur jamais, rien à l'écran ni dans les retours en cas de refus, météo d'office non comptée, rôle non vérifié non compté, stockage bloqué. Agent `analytics` essayé sur des totaux vides : « rien de solide ». Avant la recette : vérifier que la vraie base refuse la lecture du dossier, sur un voyage inventé. Non testable ici : iPhone installé, réseau qui revient après plusieurs jours, deux vrais téléphones.

## Bilan (après le push)
Codé le 25/12 en 2.5.0, étape 1 en service depuis le même jour. Écarts au plan :
- vingt gestes au lieu de dix, avec `idee_ok` et `quiz_ok` comptés par l'appli comme les commencés ;
- étape 1 : si aucune fiche n'est reliée au propriétaire Google, le robot se rabat sur la fiche marquée skipper ;
- après relecture : ce qui s'affiche d'office (météo, résas) ne compte que si on le choisit ou si l'on y touche ; Mon sac ouvert depuis l'accueil compte ; ni position refusée, ni service en panne.

Reste : les semaines à zéro que le robot ajoute après le voyage, avec l'effacement (#163).
