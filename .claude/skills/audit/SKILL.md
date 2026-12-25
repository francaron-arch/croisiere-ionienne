---
name: audit
description: Auditer toute l'appli (produit, design, code, architecture, sécurité) et remettre la doc à jour. À utiliser quand François demande un audit, un bilan complet ou « relance l'audit », et une fois avant le gel de juin 2027.
---

# Audit complet, rejouable

Lecture seule sur l'appli : l'audit trouve, note et range. Il ne corrige pas le code, ne publie rien. Il lance les agents existants avec leurs fiches (`.claude/agents/`) et ne les recopie pas ici. L'audit de la chaîne agentique est un autre sujet : `CHAINE-AGENTIQUE.md`.

**Pas d'autre audit complet avant celui du gel de juin 2027** (trois en trois jours ont créé plus de tickets que François ne peut en lire), sauf s'il en demande un.

## 1. Plan et accord

Montrer à François un plan court : version jugée, ce qui est repris du dernier audit, durée, ce qui est laissé de côté. Attendre son feu vert, qui vaut pour les cinq agents. Prévenir les fils qui modifient `.claude/`, `CLAUDE.md` ou la doc.

## 2. Préparer (dans un dossier hors du dépôt)

- Le dernier rapport et les précédents : liens dans la mémoire du projet, sujet « audits ».
- **Le code en production, pas `main`** : `git worktree add <dossier> <dernière étiquette prod/…>`. Les agents jugent cette copie ; `main` peut être en retard ou en avance.
- Tickets ouverts et fermés du dépôt privé, exportés dans un fichier, et **la liste des constats déjà connus** (numéro, une ligne) : un constat connu ne se rend pas une seconde fois.
- Tous les tests (`.claude/rules/tests.md`), lancés en parallèle : calculs, contrôles, parcours, faux Firebase, ESLint.
- Les captures de la liste fixe (plus bas), que seul testeur ou le fil peut faire : les autres agents ne lancent pas l'appli.
- Un fichier de contexte commun : version, chemins, résultats, **chaque constat du dernier audit à classer réglé, toujours là ou non vérifiable, avec preuve**, format du rendu (gravité, constaté ou supposé, preuve, ticket existant), et « plan accepté, ne rends pas de plan ».

## 3. Lancer les cinq agents, en parallèle et séparément

| Agent | Ce qu'il juge en plus de sa fiche |
|---|---|
| product | manques et excès pour août 2027, ordre des tickets ouverts, tickets à fusionner ou abandonner |
| designer | toutes les captures de la liste fixe, une par une, contrastes calculés, tailles, mots, styles qui s'écrasent entre `app.css` et `ext.css` |
| testeur | rejoue les anciens constats de code, puis cherche à casser ; compare `SPECS.md`, `TESTS.md` et l'appli |
| architecte | structure, données, démarrage, mises à jour, sauvegardes, dépendances ; `ARCHITECTURE.md` et `planches.js` ligne à ligne |
| securite | règles, lien visiteur, vie privée, workflows, secrets ; `firebase.md` contre les règles |

Chacun rend aussi les phrases fausses de la doc de son domaine, et, **pour chaque ticket qu'il propose, le fait qui l'a déclenché** (fichier et ligne, capture, essai). Pas de fait, pas de ticket.

## 4. Revérifier soi-même

Tout constat grave ou surprenant est relu dans le code, et rejoué quand c'est possible, avant d'entrer au rapport. Écrire « rejoué », « lu » ou « supposé ». Deux agents d'accord ne font pas une preuve.

## 5. Rendre

- **Rapport privé** (Claude Doc), une page d'abord : état général, dix actions au plus, choix de François, puis les constats par sujet, ce qui est réglé depuis la dernière fois, les limites.
- **Dix tickets au plus**, tous agents confondus, regroupés par sujet et classés, chacun avec le fait qui l'a déclenché. Le reste tient en une ligne chacun dans le rapport, sans ticket (exception à la règle « tout défaut devient un ticket »). En « 1 · Idée » avec tous les champs de `tickets.md`. Ne fermer ni fusionner aucun ancien ticket sans son accord. Prévenir le fil du kanban.
- Le dépôt est public : une faiblesse de sécurité se décrit dans le ticket et le rapport privés. Ici, son numéro seulement.
- Message court : le résultat, trois points au plus, le lien.

## 6. Mettre la doc à jour

`SPECS.md`, `ARCHITECTURE.md`, les planches (les redessiner et regarder chaque image), `README.md`, `TESTS.md`, `.claude/rules/`, `CHAINE-AGENTIQUE.md` si la chaîne a changé, et la mémoire du projet. Un écart connu entre la doc et l'appli s'écrit avec le numéro de son ticket. Puis demande de fusion avec les tests au vert.

## 7. Mettre cet audit à jour (obligatoire, dans la même demande de fusion)

Ajouter une ligne au tableau « Passages », et à « Points à contrôler » ce qui avait échappé au passage précédent ou qui a été trouvé par François ou en production. Retirer un point couvert par un test automatique. Garder ce fichier sous 120 lignes.

## Liste fixe de captures

Toujours les mêmes, pour comparer deux passages. À 390 × 844, puis les écrans denses en 360 × 640 ; avant le départ, puis à bord (`HEURE=2027-08-24T10:00:00Z`).

- Avec `ecrans.js <copie> <copie>` : accueil, programme, une journée, une fiche, Infos (voyage, carnet, bateau, rythme, eau, budget), urgences, Équipage (idées, listes, groupe, jeu), visiteur.
- À faire en plus, absents du script : **Météo**, **Mon sac**, **Que faire et VHF**, **onglet Équipage** entier (affichage compris), **feuille de route**.
- Les mêmes écrans principaux dans ces états : **mode sombre**, **états vides** (voyage neuf), **sans prénom**, **sans invitation**, **hors ligne**.

## Points à contrôler à chaque passage

- **Réseau présent mais muet** (le cas en mer), pas seulement réseau coupé : sur le faux Firebase, laisser les requêtes sans réponse après un premier chargement, rouvrir, chronométrer le retour du programme modifié.
- **Une donnée arrive pendant une saisie**, sur chaque formulaire.
- Double toucher, fermeture d'un formulaire rempli, deux personnes sur le même élément.
- Lien ouvert dans un onglet déjà ouvert ; visiteur qui rouvre par l'icône ; prénom en double.
- Compte à rebours et jour affiché : le matin, à minuit, appli laissée ouverte.
- Message de réussite affiché alors que l'action a échoué.
- Ce qui part vraiment dans la vitrine du visiteur, champ par champ.
- Âge d'une donnée gardée hors ligne : est-il affiché ?
- **Navigateur ancien** : une couleur, un style ou une fonction trop récents rendent-ils l'appli illisible ?
- **Erreur de l'hébergeur** (page 404 ou 5xx) : servie ou gardée à la place de la copie hors ligne ?
- **Appli installée sans lien** (icône posée avant l'invitation, données effacées) : que voit-on, comment s'en sort-on ?
- Même nom de style ou d'identifiant défini deux fois.
- Planches et en-têtes de doc : version, nombre de tests, « en recette » devenu « en service ».

## Passages

| Date | Version | Tickets créés | À retenir |
|---|---|---|---|
| 23/12/2026 | 1.14.3, 1.15.1 puis 1.23.2 | aucun, proposés dans le rapport | audits séparés : technique, appli, produit et design |
| 24/12/2026 | 2.1.0 | #136 à #153 | premier passage avec cette méthode ; le réseau muet et l'heure de la météo n'avaient jamais été essayés |
| 25/12/2026 | 2.6.0 | #245 à #266 (deux passages), puis #269 à #276 regroupés | trop de tickets : d'où la limite de dix ; les agents avaient lu `main`, en retard sur la production, et plusieurs écrans n'étaient pas photographiés |
