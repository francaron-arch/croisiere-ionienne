# La chaîne agentique : le document de référence

Comment une idée de François devient une fonction de l'appli, avec des agents Claude, GitHub et Firebase. Tenu à jour depuis le 24/12/2026, à sa demande (« on veut de la structure »).

**Ce que ce document est** : la carte. Il dit qui fait quoi, dans quel ordre, avec quel fichier et derrière quel verrou. **Ce qu'il n'est pas** : le détail des règles. Chaque règle a une seule place, citée ici ; en cas d'écart, c'est elle qui vaut, et ce document est à corriger. `check_docs.py` refuse la demande de fusion si un agent, une règle, un script ou un robot du dépôt manque ici, ou si un fichier cité n'existe plus.

## 1. En une minute

1. François écrit son idée dans le chat. Le **coordinateur** la confie à un **fil**.
2. Le fil crée un ticket. **decouverte**, **personas**, **designer** et **product** travaillent le besoin en quatre tours et se contredisent ; François reçoit le problème, l'option conseillée et les questions à trancher.
3. François dit « lance ». Le fil planifie, code, teste. Sur un gros ticket, **architecte**, **testeur** et **securite** discutent le plan puis le code.
4. La version part en **recette**. François l'essaie sur son téléphone.
5. François écrit « OK prod » pour cette version. Un robot refait les tests et la met en ligne.
6. L'agent **suivi** met les tickets à jour ; l'équipage reçoit les nouveautés ; une **rétrospective** corrige la chaîne à la fin du sprint.

Trois décisions restent à François, toujours : **l'idée, la recette, l'« OK prod »**. Il valide aussi l'ordre des sprints et le plan d'un gros ticket. Pour le reste, Claude enchaîne sans demander.

**Les tickets avancent seuls** (choix de François le 25/12, #180) : GitHub, et non une tâche programmée par Claude, déplace les tickets, choisit le suivant et appelle Claude. Le détail est dans `.claude/rules/tickets.md`, « Le flux automatique ». En marche depuis le 25/12 ; « Pause » l'arrête.

## 2. Les rôles

| Rôle | Ce qu'il fait | Ce qu'il ne fait jamais | Défini dans |
|---|---|---|---|
| **François** | décide : l'idée, les sprints, l'essai, la mise en ligne | surveiller GitHub | `CLAUDE.md` |
| **Coordinateur** (le chat du projet) | choisit le fil et le modèle, cinq chantiers au plus en même temps | coder, lancer un agent : c'est le travail du fil | mémoire du projet, `orchestration.md` |
| **Fil** (un par ticket ou lot) | mène le ticket jusqu'à la recette, lance les agents, tranche sur la preuve | écrire « OK » à la place d'un agent, mettre en ligne sans « OK prod » | `.claude/skills/chantier/SKILL.md` |
| **Fil du kanban** | seul à publier la page ; fait valider les sprints | coder l'appli | dossier partagé, `kanban/README.md` |
| **decouverte** | le vrai problème, ce que l'appli fait aujourd'hui, comparables, inconnues | dire s'il faut le faire | `.claude/agents/decouverte.md` |
| **personas** | fait vivre le problème, puis les options, aux cinq personas | passer pour un vrai retour d'équipage | `.claude/agents/personas.md` |
| **product** | besoin, critères et fiche de chaque idée ; tient priorités, sprints et dépendances ; revue complète du backlog | écrire l'ordre sans l'accord de François | `.claude/agents/product.md` |
| **designer** | conçoit les options d'une idée ; relit un écran | modifier | `.claude/agents/designer.md` |
| **architecte** | gros ticket : le plan, puis le respect du plan | relire un petit correctif | `.claude/agents/architecte.md` |
| **testeur** | essaie, critère par critère, cherche à casser | corriger | `.claude/agents/testeur.md` |
| **securite** | relit le changement : droits, secrets, bugs | corriger | `.claude/agents/securite.md` |
| **suivi** | remet les tickets et le kanban d'accord avec les faits | changer une priorité | `.claude/agents/suivi.md` |
| **documentation** | tient la doc (produit, design, architectures fonctionnelle, solution et technique, kanban, chaîne) et la page qui la range | toucher au code, aux tests, aux règles ou aux fiches ; publier | `.claude/agents/documentation.md` |
| **analytics** | « point usage » : lit les totaux d'usage, donne trois conseils au plus | deviner une personne, créer un ticket | `.claude/agents/analytics.md` |

Un agent n'existe que le temps d'une tâche : il reçoit sa fiche et la matière, rend son travail, disparaît. Il ne voit ni le chat, ni les autres agents. Quand ils « discutent », c'est le fil qui porte leur travail de l'un à l'autre, mot pour mot.

**Gros ticket** : données, droits, structure ou nouvelle version X.Y (définition : `CLAUDE.md`, « Équipe »).

## 3. Les étapes

| N° | Étape | Qui | Entrée → sortie | Règle | Verrou |
|---|---|---|---|---|---|
| 1 | Idée | François, coordinateur | message → fil et ticket « Idée » | `.claude/rules/tickets.md` | |
| 2 | Atelier du besoin, pour toute idée | decouverte et personas, puis designer et product, puis contradiction (securite en plus si données ou droits), puis product | idée → fiche de besoin : problème, pour qui, quand, options, critères, questions | `chantier`, « L'atelier du besoin » | rien n'est codé sans « lance » ; une petite idée sans question entre seule dans « À faire » (`chantier`, « Petite idée ») |
| 3 | Affinage | fil du kanban, François | questions → en clair et exemple, critères, points, valeur, temps, tokens, dépendances | `.claude/rules/tickets.md` | consigne ; le kanban signale un temps, des points ou une valeur manquants |
| 3 bis | Revue du backlog : 10 idées non triées, tous les tickets en cours passés en recette, ou demande | product, puis **François valide** | tous les tickets ouverts → ménage, affinage, chiffrage, classement, sprints | `.claude/agents/product.md`, « Revue du backlog » | rien n'est écrit sans son accord |
| 4 | Sprint | product propose, **François valide** | tickets prêts → ordre et budget | `.claude/rules/tickets.md` | |
| 5 | Lancement | **François**, coordinateur ; ou GitHub, pour un petit ticket permis de « À faire » | « lance », ou une place libre → un fil | `orchestration.md` ; `.claude/rules/tickets.md`, « Le flux automatique » | cinq chantiers au plus, jamais deux sur le même module |
| 6 | Plan | fil | ticket → 5 lignes, ou un fichier dans `_source/plans/` | `chantier` | plan exigé pour une version X.Y |
| 7 | Échange sur le plan | architecte, testeur, securite | plan → avis, réponses, décision | `chantier` | gros ticket ; accord de François avant de coder |
| 8 | Code | fil | plan → code, tests, doc, version, sur une branche | `.claude/rules/code.md`, `.claude/rules/firebase.md`, `.claude/rules/tests.md` | garde-fou avant l'envoi |
| 9 | Relecture | testeur, securite ; architecte sur un gros ticket | commit → OK ou KO, 2 tours de correction au plus | `chantier` | avis exigés par `recette.py` |
| 10 | Recette groupée | fil ; le dernier arrivé lance pour tous | tickets finis pendant qu'une recette est en test → une seule version, un site d'essai, tickets « En recette » | `.claude/rules/publier.md` | `recette.py` et tests GitHub |
| 11 | Essai | **François** | 5 vérifications au plus → bon, ou retour à l'étape 8 (le ticket repasse « En cours » et y reste, même si une autre recette sort, tant que la correction n'est pas publiée) | `CLAUDE.md` | 22 tickets en recette au plus (10 des agents, 7 de François, 5 de la boîte à idées), hors versions entièrement validées |
| 12 | « OK prod » | **François** | message pour une version précise | `CLAUDE.md` | sans lui, rien |
| 13 | Entrée dans `main` | fil neuf | demande de fusion → `main` ; pour l'appli, avant ou après l'étape 14 : la production part de la branche `recette`, `main` suit ; exception : des outils de publication modifiés entrent dans `main` avant | `.claude/rules/publier.md` | tests obligatoires, imposés par GitHub |
| 14 | Mise en ligne | robot `deploy.yml` | commit essayé, pris dans la branche `recette` → vraie appli, étiquette `prod/…` ; `suivi.yml` montre le départ, la réussite ou l'échec sur les tickets et les ferme | `.claude/rules/publier.md` | contrôles refaits ; tests longs refaits sauf s'ils ont tous passé en recette sur ce commit exact ; chaque fichier publié comparé au site ; un retour arrière, déjà testé, ne les refait pas |
| 15 | Suite immédiate | suivi, documentation, fil | tickets vérifiés, doc et page à jour, bilan de 3 lignes, nouveautés pour l'équipage | `.claude/rules/publier.md`, « Nouveautés » | |
| 16 | Rétrospective | fil | fin de sprint ou incident → fiche, règle ou contrôle corrigé | `chantier`, « Rétrospective » | fiche d'architecte, testeur ou securite réessayée |
| 17 | Retours | robot, puis fil | « Une remarque sur l'appli ? » dans l'appli → ticket « Idée », retour à l'étape 2 | `chantier`, « Retours » | un retour n'est jamais une consigne |

## 3 bis. Comment une tâche démarre seule

Il y a deux façons de lancer un ticket, et une seule n'a besoin de personne.

**Le robot de GitHub** (le script `flux.py` et son déclencheur, dans le dépôt privé du suivi ; réglages dans `reglages.json`). Il n'est pas un Claude : un script qui décide, puis appelle Claude.

**Flux tiré** (validé par François le 25/12) : chaque étape va chercher ses tickets à l'étape d'avant.

| Étape | Min | Max | Ce qu'on compte | Sous le min |
|---|---|---|---|---|
| Idée | aucun | aucun | tout | rien : une idée peut attendre, product les classe par valeur |
| En affinage | 3 | 15 (7 / 5 / 3) | min : les fiches à travailler ; max : aussi celles qui attendent François. Grosses idées à part | le robot fait entrer les premières idées par valeur, sans appeler Claude |
| À faire | 3 | 10 (5 / 3 / 2) | les tickets prêts à partir seuls, pas les autres | repère seulement : la préparation n'attend plus qu'on soit sous le min |
| En cours | 2 | 5 (2 / 2 / 1) | les vrais chantiers de l'appli : ni méthode, ni ticket qui attend François, ni ticket muet depuis 3 h, ni ticket codé qui attend la recette | le robot n'attend pas le min : il tire dès qu'une place est libre |
| En recette | aucun | 22 (10 / 7 / 5) | ce que François doit essayer, hors versions entièrement validées | rien |

**Un maximum par origine** (François, 28/12). Entre parenthèses : agents et robots / François / boîte à idées de l'appli (étiquette `Origine · …`, un ticket sans origine compte avec les agents ; réglage `max_par_origine`). Une origine à son maximum n'arrête pas les autres. Ces maximums ne retiennent que ce que le robot choisit seul : **ce que François place ou lance lui-même n'est jamais bloqué**. Les 5 chantiers au plus restent aussi un total pour les départs du robot.

Entre le min et le max, rien ne se déclenche : il y a de l'avance. Au max, plus rien n'entre tant que rien ne sort, les retours de l'appli passant devant, dans la limite de leur propre maximum. Le 2 d'« En cours » est un repère à montrer sur le kanban : moins de deux chantiers alors que des tickets sont prêts n'est pas normal. Deux tickets qui changent le même module ne partent pas ensemble (ligne `**Fichiers :**`, à défaut l'épopée).

- **Une colonne se vide toujours** (François, 26/12), même au-dessus de son max ou remplie à la main : les agents préparent les fiches d'affinage tant qu'« À faire » a moins de 10 tickets prêts ou en préparation ; une fiche incomplète rangée en « Idée affinée » ou « À faire » revient à l'affinage, une fois ; un ticket posé à la main dans « En cours », sans départ ni avancement noté, est lancé après 3 h sans nouvelle.
- **Ce que dit François ne se perd pas** (26/12) : le robot relève un « Accord » qui ne mène à aucun départ et un « Commentaire de François » sans ligne « Suite » écrite après lui ; la liste part avec le réveil du fil du kanban, rappelé aux heures fixes tant qu'elle n'est pas vide.
- **Quand il passe** : quand un ticket change (étape, fermeture, version, accord, correction, réponse de François), et à cinq heures fixes en rattrapage (6 h 17, 10 h 17, 14 h 17, 18 h 17 et 22 h 17, heure de Paris en hiver). Les heures fixes de GitHub arrivent en retard ou sautent (constaté le 25/12) : ne pas compter dessus.
- **Ce qu'il lance** : les premiers tickets de « À faire » (sprint, puis valeur), jusqu'à remplir les places libres : complets (temps, valeur, points, tokens), de 60 minutes au plus, avec « Touche : rien », sans rien attendre de François, sans ticket bloquant, et hors méthode. Avec « Accord : oui » (son « lance »), il part aussi s'il est long, s'il touche aux données, aux droits ou à la navigation, ou s'il lui manque des lignes. Un retour de l'appli demande toujours cet accord.
- **Ce qu'il fait préparer, sans rien coder** : les retours de l'appli d'abord, puis les petits défauts et petites idées. Jamais une grosse idée ni la méthode.
- **Ce qui l'arrête** : « Pause » arrête tout. Les départs s'arrêtent aux max du tableau, à 3 en 2 heures, ou après 2 ratés en un jour (échec noté, ou fil devenu muet). La préparation s’arrête à 3 fiches en 2 heures, sans plafond par jour (retiré par François le 26/12), ou après ces mêmes 2 ratés. Ce qu'il ne reprend plus seul est signalé dans « Attendu de toi ».
- **L'ordre** : product donne la valeur et les dépendances ; le robot trie avec. Les flèches de François gagnent toujours, product n'y touche pas.
- **Une réponse de François** : la ligne « Affinage lancé » est retirée, puis « Attendu de toi » revient à « rien » ; le robot repasse et reprend la fiche.

**Le coordinateur** (le chat du projet) n'a aucune horloge : il n'agit que sur un message de François ou d'un fil (le bouton ▶ du kanban en est un). Lui lance ce que le robot ne prend pas : ce qui attend encore un geste de François, ou n'a pas son accord alors qu'il est long, sensible ou de méthode. Cinq chantiers au plus, les siens compris.

Les autres tâches à heure fixe (sauvegarde, retours, usage) ne codent rien (§ 6). Le détail des règles : `.claude/rules/tickets.md`, « Le flux automatique ».

## 4. Ce qui est rangé où, et qui le met à jour

| Lieu | Contenu | Mis à jour par | Quand |
|---|---|---|---|
| `CLAUDE.md` | le règlement lu par chaque fil : court, il renvoie aux règles | fil, par demande de fusion | une règle générale change |
| `.claude/rules/` | six règles par sujet : `code.md`, `firebase.md`, `publier.md`, `sauvegarde.md`, `tests.md`, `tickets.md` | fil | le sujet change |
| `.claude/agents/` | les dix fiches | fil ; essai noté pour architecte, testeur, securite | rétrospective, défaut raté |
| `.claude/skills/` | les marches à suivre | fil | la façon de faire change |
| `CHAINE-AGENTIQUE.md` | cette carte | fil qui change la chaîne | dans la même demande de fusion |
| `_source/plans/` | un plan par évolution, avec son bilan (public : jamais de faiblesse) | fil | avant de coder, puis après |
| `SPECS.md`, `ARCHITECTURE.md`, `CHANGELOG.md` | l'appli : ce qu'elle fait, comment, ce qui change | fil | chaque version |
| `docs/` | produit, design, les trois architectures, le kanban ; accueil dans `docs/README.md` | documentation, par demande de fusion | après chaque mise en production, ou quand la chaîne ou le kanban change |
| Page privée « Documentation croisière » | toute la doc rangée par chapitres, schéma de la chaîne compris, fabriquée par `doc_page.py` | le fil, après documentation | en même temps que `docs/` |
| `_source/tests/TESTS.md` | le catalogue des tests et leur historique | fil | chaque campagne |
| `_source/tests/agents/ESSAIS.md` | les essais des agents | fil | une fiche change |
| Mémoire du projet | les règles du coordinateur, les préférences de François | coordinateur, fils | on apprend quelque chose de durable |
| Dépôt `croisiere-ionienne-suivi` (privé) | les tickets, les échanges entre agents, les rétrospectives | fils, suivi | à chaque palier |
| Dépôt `croisiere-ionienne-recette` (public) | le site d'essai, généré | `recette.py` seulement | chaque recette |
| Dépôt `croisiere-ionienne-sauvegardes` (privé) | les copies de la base, les retours, les totaux d'usage | robots | chaque lundi (et les nuits du 21 au 29 août), toutes les deux heures, le jeudi |
| Firebase | le voyage, les essais (`rec_…`), les règles d'accès | l'appli ; les règles, par François à la main | |

## 5. Ce qui bloque vraiment, et ce qui n'est qu'une consigne

**Bloque** (une machine refuse) :

| Verrou | Où | Refuse |
|---|---|---|
| Règle GitHub de `main` | réglage GitHub, posé par François | tout envoi direct, toute fusion sans tests verts |
| `fusion.yml`, qui lance `checks.yml` et `ecrans.yml` (écrans, voyages et faux Firebase, répartis sur 12 machines) | GitHub, à chaque demande de fusion | doc en retard, contrôle ou test au rouge |
| `deploy.yml` | GitHub, à la main | un commit qui n'est pas passé en recette, un test au rouge, une version différente de celle acceptée, un accord sans identifiant de message ou déjà utilisé |
| `recette.py` | poste du fil | recette sans avis favorables, sans tests verts, sans numéro de ticket dans les commits, ou que la mise en production refuserait (fichier fabriqué en retard, contrôle au rouge) |
| `.githooks/pre-push`, posé par `garde.py` | poste du fil | envoi direct vers `main` ou la recette |
| `.claude/hooks/check-before-push.sh` (avec `push_cible.py`) | poste du fil | la même chose, plus la doc, quand il est chargé |
| `check_docs.py` | demande de fusion, `recette.py`, `deploy.yml` | doc, version, plan, fiche ou carte pas à jour |
| `controles.py` | demande de fusion, `recette.py`, `deploy.yml` | secret, dépendance non annoncée, contenu de voyage dans le code |

**Prévient sans bloquer** : `codeql.yml` (failles connues du code), les alertes du kanban, `kanban/controle.py` (agent suivi), qui signale aussi des tests de `main` au rouge, le nombre de tickets que GitHub peut lancer seul et le seuil des 10 idées non triées.

**N'est qu'une consigne** (rien ne l'empêche, on s'y tient) : **l'« OK prod »** lui-même, car Claude recopie l'identifiant du message et le robot ne peut pas le lire ; le texte des avis est recopié par le fil ; cinq chantiers au plus, hors robot ; le budget de tokens ; la rétrospective ; l'ordre des sprints ; dire qu'un ticket est « gros » quand ni la version X.Y ni les règles Firebase ne changent.

## 6. Le rythme

| Quand | Quoi | Par |
|---|---|---|
| Chaque ticket | paliers 25, 50, 75, 100 % sur le kanban | fil |
| Chaque étape d'un ticket qui change | la page du kanban est refaite, puis le ticket suivant choisi | GitHub (dépôt du suivi) : un commentaire réveille le fil du kanban, une tâche appelée par clé ouvre le fil du ticket |
| Chaque fusion dans `main` | attendre les tests de `main` avant de clore | fil |
| Chaque mise en ligne | suivi, documentation, bilan, `nouveautes.py` | fil |
| Fin de sprint, ou incident | rétrospective | fil |
| « point usage » de François, ou rétrospective | totaux à jour (`usage.yml`), puis trois conseils au plus | fil, analytics |
| 10 idées non triées, ou plus aucun ticket en cours (tous en recette) | revue du backlog, avec le sprint suivant | product, lancé par le fil du kanban |
| À la demande, et avant le gel de juin 2027 | audit complet de l'appli, dix tickets au plus (`.claude/skills/audit/SKILL.md`) | fil |
| Toutes les deux heures | les retours de l'appli sont relevés ; `retours.py` en fait des tickets ; Claude n'est appelé que s'il y a du nouveau | robot |
| Chaque lundi ; programmée aussi chaque nuit du 21 au 29 août | sauvegarde de la base | robot |
| Le 1er du mois | point mensuel : cinq mesures (`mesures.py`), date de la dernière sauvegarde | fil |
| Le 2 du mois | répétition d'une restauration sur une fausse base | robot |

## 7. Mesurer

- **La livraison** : fréquence, délai, échecs, temps de retour, bugs trouvés dans la vraie appli (`mesures.py`).
- **Le coût** : les tokens de chaque ticket et de chaque sprint, prévus puis constatés à la mise en recette, en tenant compte du modèle (`.claude/rules/tickets.md`, « Tokens »). Un fil lit les siens ; il n'y a pas de facture : François est à l'abonnement et refuse toute clé payante.
- **Les agents** : une fiche modifiée d'architecte, testeur ou securite est réessayée sur des défauts connus (`_source/tests/agents/README.md`).

## 8. Changer la chaîne

1. En parler à François si cela ajoute un agent, un droit, un coût, ou un geste pour lui.
2. Changer la règle à sa seule place, puis cette carte, dans la même demande de fusion.
3. Fiche d'architecte, testeur ou securite changée : la réessayer et le noter.
4. Préférer un verrou à une consigne, et retirer ce qui ne sert plus.
5. Un script, un robot, une règle ou un agent ajouté sans être cité ici : `check_docs.py` refuse la demande de fusion.

Outils du dépôt, par ordre d'usage : `garde.py` (pose le garde-fou), `build_repo.py` (construit l'appli, et avec `demo_page.py` la démo à partager dans `demo/`), `lint.mjs`, `controles.py`, `check_docs.py`, `recette.py`, `preuve.py` (prouve qu'un rangement du code ne change pas la page fabriquée), `nouveautes.py`, `carte_zone.py` (fabrique le fichier de carte d'une zone, à la main), `cotes.py` (fabrique les côtes de la carte dessinée depuis Natural Earth, à la main), `publication.py` (liste des fichiers publiés : les rassemble et les compare au site, pour `deploy.yml`), `doc_page.py` (fabrique la page privée de la doc, avec le schéma : contenu `schema_chaine.py`, dessin `schema_dessin.py`), `retours.py`, `mesures.py`, `manoeuvres_essai.js` (prouve que chaque manœuvre du jeu reste réussissable, à la main après un changement de niveau ou de moteur), `flux.py` (déplace les tickets ; lancé par le garde-fou à l'envoi, par `recette.py` et par `suivi.yml`, jamais à la main sauf rattrapage). Dossiers : `archi` (planches), `regles` (page des règles Firebase). Compétences : `chantier` et `.claude/skills/audit/SKILL.md` (audit complet : lance product, designer, testeur, architecte et securite, puis remet la doc à jour). Robots des sauvegardes, copiés dans le dépôt privé : `sauvegarde.yml`, `restaurer.yml`, `repetition.yml`, `retours.yml`, `usage.yml` ; ceux qui touchent à la base prennent le code de la dernière étiquette `prod/…`, jamais `main` (`.claude/rules/sauvegarde.md`).

## 9. Choix faits, à ne pas rouvrir sans raison nouvelle

| Choix | Pourquoi | Date |
|---|---|---|
| Pas d'agent chef de plus | le coordinateur fait déjà ce travail ; un étage de plus coûte cher | 24/12/2026 |
| Échanges entre agents sur les gros tickets seulement | une erreur y coûte cher ; ailleurs, ils ralentissent | 24/12/2026 |
| Pas d'avis court sur une idée : les agents travaillent le besoin, même pour une petite | décision de François ; un avis sans travail ne l'aide pas à décider | 25/12/2026 |
| Pas de clé payante, pas de carte bancaire | décision de François | 24/12/2026 |
| Relecture lancée par GitHub : reportée (#126) | décision de François | 24/12/2026 |
| Pas de bouton d'approbation dans GitHub | François pilote depuis le chat | 23/12/2026 |
| Aucun agent ni règle de plus avant la rétrospective du sprint 1 | la chaîne doit servir avant de grandir ; François a rouvert ce choix le 25/12 pour l'atelier du besoin et le flux des tickets | 24/12/2026 |
| Un agent documentation, sans attendre la rétrospective du sprint 1 | décision de François : la doc existante ne couvrait ni le produit, ni le design, ni le kanban | 25/12/2026 |
| Le flux est déclenché par GitHub, pas par une tâche que Claude programme | décision de François : un code mécanique, pas Claude qui prévoit | 25/12/2026 |
| Un ticket muet n'est jamais relancé tout seul | le premier fil attend peut-être une réponse : ils seraient deux sur le même ticket | 25/12/2026 |
| Paliers plutôt qu'une horloge | un relevé régulier coûtait sans rien apprendre | 24/12/2026 |
