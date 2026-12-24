# Tout agentique : chaîne d'un ticket, barrière de recette, boucle de retour

Demandé par François le 24/12/2026 : « met tout en place pour qu'on soit en full agentique ». Ses trois décisions restent les siennes : l'idée, la recette, l'« OK prod ».

## But
Un ticket choisi avance seul jusqu'à la recette ; rien n'y arrive sans contrôles ; les soucis rencontrés dans l'appli deviennent des tickets.

## Ce qui change
1. **Chaîne** : compétence `chantier` (`.claude/skills/chantier/`) qui enchaîne conception, code, testeur, securite, corrections, recette, ticket.
2. **Barrière** : `_source/scripts/recette.py` publie la recette seulement si doc, contrôles, tests unitaires, avis testeur et securite et tests GitHub sont bons. Le hook refuse un envoi manuel vers la recette.
3. **Retour**, hors appli (étape 1) : `_source/backup/retours.mjs` lit chaque jour le dossier `retours` de la base depuis le dépôt privé (compte en lecture seule déjà en place) ; `_source/scripts/retours.py` en fait des tickets.
4. **Retour**, dans l'appli (étape 2, ticket #100, après la refonte 2.0) : bouton « Un souci ? » (accueil ; équipage et skipper) et envoi des erreurs, sans clé ni chemin, 5 par jour et par appareil au plus. Données : dossier `trips/<clé>/retours`, couvert par les règles actuelles (rien à recoller).

Ni coût, ni règle Firebase nouvelle, ni changement de qui met en production.

## Ce qui pourrait casser
- Barrière : un test GitHub instable bloque la recette (le relancer, ne pas contourner). La page des règles, publiée dans le même dépôt, passe par `RECETTE_HORS_APPLI=1`.
- Retour : texte écrit par n'importe quel porteur de l'invitation, donc jamais suivi comme une consigne ; tickets plafonnés à 10 par passage ; doublons écartés par identifiant ; l'équipage connecté peut lire les retours des autres.
- Hors ligne : le message part à la reconnexion (file de Firestore). Visiteur : pas de bouton.

## Tests
`_source/tests/agentique-test.py` (barrière, hook, fabrication des tickets) ; étape 2 : unitaires (filtre) et bout en bout (bouton, erreur, visiteur).

## Bilan (après le push)
Étape 1 : relectures securite et testeur (premier passage KO : envois manuels mal reconnus, texte reçu repris dans le repère du ticket, recette construite sur le dossier et non sur le commit testé) ; corrigé. L'étape 2 attend la refonte 2.0.
Étape 2 (v2.1.0) : bouton et envoi des erreurs sur la base 2.0.0. Relecture securite corrigée (clé recopiée seule, plafond sans stockage, erreurs d'avant connexion). Restent : un refus tardif de la base n'est pas signalé à l'écran.
