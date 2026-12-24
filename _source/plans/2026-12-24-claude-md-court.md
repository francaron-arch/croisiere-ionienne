# CLAUDE.md court, le reste par sujet (outillage, sans version)

Demandé par François le 24/12/2026 : « On lance A B C D G H » (ici, B).

## But
Des règles mieux suivies et des fils moins chers : chaque fil relisait 5 800 mots, dont la plupart hors de son sujet.

## Ce qui change
- `CLAUDE.md` garde l'essentiel, l'équipe, les règles de code et un tableau « avant de toucher à… ».
- Six fichiers dans `.claude/rules/` : code, firebase, tests, publier, tickets, sauvegarde. Textes déplacés tels quels, sauf quatre phrases périmées sur GitHub.
- `check_docs.py` : la liste des fonctions se lit dans `code.md` ; `CLAUDE.md` trop long ou règle non citée : refusé.

## Ce qui pourrait casser
- Un fil qui n'ouvre pas la règle de son sujet. Le chargement automatique ne marche pas toujours dans un fil démarré hors du dépôt : d'où le tableau, et les garde-fous qui refusent sans dépendre de la lecture.
- Une branche en cours qui modifie l'ancien `CLAUDE.md` : conflit à reporter dans la bonne règle.
- Retour arrière : annuler le commit.

## Tests
Comparaison ligne à ligne avant et après ; `agentique-test.py` ; essai avec un agent neuf sur des questions de chaque sujet.

## Bilan (après le push)
Relecture : aucun texte perdu, mais deux règles rangées où le fil concerné ne les aurait pas lues (restaurer par parties, `esc()`). Remises à leur place. À retenir : déplacer sans perdre ne suffit pas, il faut vérifier que chaque règle est sur le chemin de celui qui en a besoin.
