# Suites de l'audit de la chaîne (outillage, sans version)

Demandé par François le 24/12/2026 : « Lancer les cinq », sur la carte des améliorations de l'audit.

## But
Réparer ce que l'audit a trouvé, sans ajouter d'agent ni de geste pour François.

## Ce qui change
- Kanban : un fil neuf, et un passage par jour au lieu de seize.
- `main` : le fil qui fusionne attend le résultat des tests ; le contrôle du suivi signale un rouge.
- F3 et F4 : le test trouve et touche le bouton en un seul geste.
- `mesures.py` : cinquième ligne, les bugs trouvés dans la vraie appli. Tokens constatés selon le modèle.
- `deploy.yml` : version et identifiant du message d'accord exigés, gardés dans l'étiquette.
- `recette.py` : attend 25 minutes au lieu de 9.

## Ce qui pourrait casser
- Un retour arrière demande aussi un accord et la version visée : les avoir sous la main.
- Une étiquette annotée au lieu d'une simple : les scripts qui les lisent sont vérifiés.
- Retour arrière : annuler la demande de fusion, aucune donnée n'est touchée.

## Tests
`agentique-test.py` (3 cas), `outils_test.py` du suivi, F3 et F4 en boucle.

## Bilan (après le push)
Fait le 24/12/2026, sans mise en production. Les deux relectures (testeur, securite) n'ont rien trouvé de bloquant ; elles ont fait ajouter : un accord ne sert qu'une fois, l'estimation reste à côté du constaté, une coupure de GitHub ne fait pas perdre l'attente. À voir en vrai à la prochaine mise en production : l'étiquette annotée posée par le robot.
