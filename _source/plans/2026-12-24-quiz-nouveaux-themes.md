# Six thèmes de plus dans le grand quiz (v1.29.0)

Demandé par François le 24/12/2026 (ticket #118), pour la recette seulement. Il a choisi les six thèmes : quai à la grecque, annexe, baignade, winchs, voiles, vent.

## But
Apprendre d'autres gestes du bord que le mouillage, dans le même esprit : combien, quand, comment, c'est quoi.

## Ce qui change
1. Contenu : `QUIZ_GESTES` dans `_source/brevet.js`, six séries de cinq questions, données seules. Total : 17 séries, 84 questions, 19 badges.
2. Rangement : `QUIZ_FAMILLES`, quatre familles repliées, avec le nombre de séries encore à jouer. La première où il reste à jouer s'ouvre toute seule.
3. À la fin d'une série, « Série suivante » mène à la prochaine série où il reste des points (ou un badge, si les réponses ne comptent pas).

Ni nouvelle donnée, ni règle Firebase : les réponses vont dans le même dossier `quiz`, sous de nouvelles clés. Rien à reprendre.

## Cas tordus et ce qu'on attend
- Réponses et badges d'avant : inchangés. « Mousse paré » disparaît chez qui avait tout, jusqu'aux nouveaux badges.
- Ancien badge, mais questions jamais jouées pour les points : la série reste « à jouer ».
- Une donnée arrive pendant qu'on lit la liste : les familles restent ouvertes ou fermées comme on les a laissées.
- Double appui sur « Voir le résultat » : ni série ouverte, ni famille repliée.
- Tout est joué : plus de « Série suivante ».
- Téléphone resté sur la version d'avant : il ignore les nouvelles réponses ; son classement est faux jusqu'à la mise à jour.
- Sans invitation, ou après le départ : on compte les badges qui restent, pas les points.
- Hors ligne : rien de nouveau, tout est dans l'appli.

## Ce qui pourrait casser
Une série oubliée dans les familles serait introuvable : un test le vérifie. Une fiche garde 30 badges au plus : on en est à 19.

## Tests
U64 étendu (contenu, familles, plafond de badges), Q8 (familles), Q9 (série suivante), I8 et I9 adaptés à 19 badges.

## Bilan (après le push)
1.29.0 en recette le 24/12/2026 (commit 9859c80). Écarts avec le plan : la famille ouverte d'office suit la personne (changement de prénom), trouvé par testeur et securite ; six textes de questions corrigés après relecture. Les 50 questions nouvelles (1.28 et 1.29) restent à relire par le skipper avant l'ouverture à l'équipage : le premier essai est définitif.
