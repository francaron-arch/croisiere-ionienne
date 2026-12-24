# Le grand quiz de l'équipage (v1.28.0)

Demandé par François le 24/12/2026 (ticket #103), pour la recette seulement : un quiz à distance, ouvert jusqu'au départ, avec badges, podium et chrono, où chacun connaît sa place. Remplace le compteur « L'équipage a X badges sur Y » et le choix du 23/12 « ni podium ni chrono ».

## But
Que l'équipage apprenne la vie à bord avant de partir, en s'amusant et en se mesurant aux autres.

## Ce qui change
1. Contenu : quatre séries sur le mouillage (20 questions) dans `_source/brevet.js` (`QUIZ_MOUILLAGE`, données seules). Avec les six rubriques et le Quiz du bord : 11 séries, 54 questions. « Dans le bon ordre » et « Alphabet radio » ne changent pas. 13 badges.
2. Données : dossier `quiz`, un document par équipier, `a : { <série>_<question> : nombre }`. 100 à 150 = bonne réponse et ses points ; 1 ou 2 = le leurre choisi. Seul le premier essai est écrit, et seulement une fois `crew` et `quiz` reçus (sinon un nouveau téléphone écraserait un vrai premier essai). Score, place et votes se déduisent ; les points de rapidité sont figés à la réponse, donc le barème aussi une fois ouvert à l'équipage. Filtre `cleanQuiz`.
3. Règles Firebase : aucun changement, le dossier entre dans le cas général « ouvert à l'équipage d'un voyage déclaré ».
4. Calculs purs dans `core.js` : `quizPts`, `quizBoard`, `quizVotes`, `quizHard`. `crewTally` est retiré avec le compteur ; U55 et E47 portent désormais sur le classement.
   Mode démo : `mergeDeep` fusionne les objets simples comme Firestore. Ne jamais écrire `{a:{}}` en fusion.
5. Écran : podium, ma place, séries ; question avec trois formes et chrono de 20 s ; réponse, explication et choix de l'équipage ; bouton pour envoyer le classement au groupe.

La sauvegarde copie aussi `quiz`. Les données d'essai de la recette aussi.

## Cas tordus et ce qu'on attend
- Quitter une question puis revenir : le chrono a continué (heure gardée sur le téléphone par personne et question ; un second téléphone le relance).
- Écriture refusée (voyage non déclaré) : on joue sans points, message en tête du jeu.
- 20 s passées : on peut encore répondre, sans bonus de rapidité.
- Rejouer : badge possible, jamais de points en plus.
- Hors ligne : on joue ; réponses et badge partent au retour du réseau.
- Même personne sur deux téléphones hors ligne : la dernière réponse reçue reste, question par question (accepté).
- Téléphone prêté : les réponses vont au prénom choisi au moment de répondre.
- Personne retirée de l'équipage : sort du podium et des votes ; retrouve son score en revenant.
- Sans invitation : on joue, sans points ni place. Avec une invitation : prénom demandé d'abord, et une première réception du réseau exigée (sinon on verrait les réponses avant l'essai qui compte).
- Double appui : rien n'est pris pendant 0,6 s quand l'écran change.
- Départ pendant une question : elle ne compte pas.
- Égalité : même place ; tous les ex æquo des trois premières places sont sur le podium.
- Après le départ (`DEP`) : on joue pour s'entraîner, le classement ne bouge plus.
- Question corrigée : le texte change librement ; si la bonne réponse ou le sens d'un leurre change, changer aussi l'identifiant de la question.
- Visiteur : ne voit ni le jeu ni le classement.
- Un équipier peut techniquement écrire la fiche d'un autre ou lire les scores bruts (accepté, comme pour les votes).

## Ce qui pourrait casser
- badges déjà gagnés : gardés ; la règle « une erreur au plus » ne vaut que pour les nouveaux ;
- retour à une version plus ancienne : elle ignore `quiz` et les quatre nouveaux badges ;
- l'écran se redessine à chaque synchro : la partie et le chrono ne doivent pas repartir de zéro.

- restaurer « tout » depuis une copie d'avant le quiz viderait les scores : restaurer par parties ;
- une question retirée fait baisser les scores qui la comptaient.

Relu par l'architecte le 24/12/2026 : avis favorable, ses trois points sont intégrés ci-dessus.

## Tests
- Unitaires : points, filtre, classement et égalités, votes, questions difficiles, contenu.
- Bout en bout : partie complète, chrono non relancé, rejouer sans points, place privée, classement arrêté, hors ligne, sans voyage. I8, I9, I10 et E47 adaptés.

## Bilan (après le push)
1.28.0 en recette le 24/12/2026 (commit 4096196, 1.27.2 comprise), contrôles GitHub au vert. Écarts avec le plan : prénom et première réception exigés avant de jouer pour les points, 0,6 s sans effet après un changement d'écran (double appui), réponse refusée annoncée ; tous trois trouvés par testeur et securite. Les 20 questions du mouillage restent à relire par le skipper. Tests numérotés U60 à U64 après la fusion.
