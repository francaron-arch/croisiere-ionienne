# Les tickets avancent seuls (outillage, #180)

Demandé par François le 25/12/2026 : « que la colonne "à faire" se remplisse et se trie toute seule », « déclenché par un code mécanique ». Plan accepté par lui le jour même.

## But
Que François passe peu de temps par jour sur les tickets : il décide, essaie et accepte la mise en ligne ; le reste avance sans lui.

## Ce qui change
- `flux.py` et `suivi.yml` : les tickets suivent les envois de code, la recette et la mise en production.
- `recette.py` : refuse une recette dont aucun commit ne cite de ticket.
- Dépôt privé du suivi : tri, choix du ticket suivant, appel de Claude. L'appli ne change pas.

## Ce qui pourrait casser
- Un ticket lancé à tort ou deux fois : au moindre doute il attend, et rien n'est relancé tout seul.
- Un envoi bloqué par une panne de GitHub : le déplacement des tickets n'arrête jamais un envoi.
- La production : rien ici ne peut la lancer, l'« OK prod » reste la règle.
- Retour arrière : `marche` à `false` arrête les départs ; retirer `suivi.yml` arrête le reste.

## Tests
- `agentique-test.py` et les essais du dépôt privé ; puis un essai à blanc, puis un seul vrai ticket, avant le rythme normal.

## Bilan (après le push)
Premier ticket parti seul le 25/12 à 14 h 02 (#50), en recette à 15 h 21, sans geste de François entre les deux.

- **Ce qui a échappé :** la page du kanban ne se réveillait pas (une tâche appelée par clé ouvre un fil sans accès) ; trop de mails de GitHub ; la limite de 15 comptait des versions déjà validées ; le contrôle « rien à republier » lisait l'ancienne page.
- **Pourquoi :** les essais à blanc portaient sur le choix du ticket, pas sur le réveil ni sur les mails.
- **Ce qui a changé :** GitHub modifie un seul commentaire suivi par le fil du kanban, la limite ignore les versions validées, l'empreinte porte sur toute la page, avec des essais pour chacun.
- **Reste à voir en vrai :** le passage « En prod » par `suivi.yml`, à la prochaine mise en production.
- **Reste à faire :** arrêter la tâche planifiée de 8 h 23, devenue inutile, avec l'accord de François.
