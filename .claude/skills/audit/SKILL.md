---
name: audit
description: Auditer toute l'appli (produit, design, code, architecture, sécurité) et remettre la doc à jour. À utiliser quand François demande un audit, un bilan complet ou « relance l'audit », et une fois avant le gel de juin 2027.
---

# Audit complet, rejouable

Lecture seule sur l'appli : l'audit trouve, note et range. Il ne corrige pas le code, ne publie rien. Il lance les agents existants avec leurs fiches (`.claude/agents/`) et ne les recopie pas ici. L'audit de la chaîne agentique est un autre sujet : `CHAINE-AGENTIQUE.md`.

## 1. Plan et accord

Montrer à François un plan court : version jugée, ce qui est repris du dernier audit, durée, ce qui est laissé de côté. Attendre son feu vert, qui vaut pour les cinq agents. Prévenir les fils qui modifient `.claude/`, `CLAUDE.md` ou la doc.

## 2. Préparer (dans un dossier hors du dépôt)

- Le dernier rapport et les précédents : liens dans la mémoire du projet, sujet « audits ».
- Tickets ouverts et fermés du dépôt privé, exportés dans un fichier.
- Tous les tests (`.claude/rules/tests.md`), lancés en parallèle : calculs, contrôles, parcours, faux Firebase, ESLint.
- Captures : `ecrans.js . .` avant le départ et à bord (`HEURE=2027-08-24T10:00:00Z`), et une fois en 360 × 640.
- Un fichier de contexte commun : version, chemins, résultats, **chaque constat du dernier audit à classer réglé, toujours là ou non vérifiable, avec preuve**, format du rendu (gravité, constaté ou supposé, preuve, ticket existant), et « plan accepté, ne rends pas de plan ».

## 3. Lancer les cinq agents, en parallèle et séparément

| Agent | Ce qu'il juge en plus de sa fiche |
|---|---|
| product | manques et excès pour août 2027, ordre des tickets ouverts, tickets à fusionner ou abandonner |
| designer | toutes les captures une par une, contrastes calculés, tailles, mots, styles qui s'écrasent entre `app.css` et `ext.css` |
| testeur | rejoue les anciens constats de code, puis cherche à casser ; compare `SPECS.md`, `TESTS.md` et l'appli |
| architecte | structure, données, démarrage, mises à jour, sauvegardes, dépendances ; `ARCHITECTURE.md` et `planches.js` ligne à ligne |
| securite | règles, lien visiteur, vie privée, workflows, secrets ; `firebase.md` contre les règles |

Chacun rend aussi les phrases fausses de la doc de son domaine.

## 4. Revérifier soi-même

Tout constat grave ou surprenant est relu dans le code, et rejoué quand c'est possible, avant d'entrer au rapport. Écrire « rejoué », « lu » ou « supposé ». Deux agents d'accord ne font pas une preuve.

## 5. Rendre

- **Rapport privé** (Claude Doc), une page d'abord : état général, dix actions au plus, choix de François, puis les constats par sujet, ce qui est réglé depuis la dernière fois, les limites.
- **Tickets** pour chaque défaut confirmé, regroupés par sujet, en « 1 · Idée » avec tous les champs de `tickets.md`. Ne fermer ni fusionner aucun ancien ticket sans son accord. Prévenir le fil du kanban.
- Le dépôt est public : une faiblesse de sécurité se décrit dans le ticket et le rapport privés. Ici, son numéro seulement.
- Message court : le résultat, trois points au plus, le lien.

## 6. Mettre la doc à jour

`SPECS.md`, `ARCHITECTURE.md`, les planches (les redessiner et regarder chaque image), `README.md`, `TESTS.md`, `.claude/rules/`, `CHAINE-AGENTIQUE.md` si la chaîne a changé, et la mémoire du projet. Un écart connu entre la doc et l'appli s'écrit avec le numéro de son ticket. Puis demande de fusion avec les tests au vert.

## 7. Mettre cet audit à jour (obligatoire, dans la même demande de fusion)

Ajouter une ligne au tableau « Passages », et à « Points à contrôler » ce qui avait échappé au passage précédent ou qui a été trouvé par François ou en production. Retirer un point couvert par un test automatique. Garder ce fichier sous 120 lignes.

## Points à contrôler à chaque passage

- **Réseau présent mais muet** (le cas en mer), pas seulement réseau coupé : sur le faux Firebase, laisser les requêtes sans réponse après un premier chargement, rouvrir, chronométrer le retour du programme modifié.
- **Une donnée arrive pendant une saisie**, sur chaque formulaire.
- Double toucher, fermeture d'un formulaire rempli, deux personnes sur le même élément.
- Lien ouvert dans un onglet déjà ouvert ; visiteur qui rouvre par l'icône ; prénom en double.
- Compte à rebours et jour affiché : le matin, à minuit, appli laissée ouverte.
- Message de réussite affiché alors que l'action a échoué.
- Ce qui part vraiment dans la vitrine du visiteur, champ par champ.
- Âge d'une donnée gardée hors ligne : est-il affiché ?
- Même nom de style ou d'identifiant défini deux fois.
- Planches et en-têtes de doc : version, nombre de tests, « en recette » devenu « en service ».

## Passages

| Date | Version | Tickets créés | À retenir |
|---|---|---|---|
| 23/12/2026 | 1.14.3, 1.15.1 puis 1.23.2 | aucun, proposés dans le rapport | audits séparés : technique, appli, produit et design |
| 24/12/2026 | 2.1.0 | #136 à #153 | premier passage avec cette méthode ; le réseau muet et l'heure de la météo n'avaient jamais été essayés |
