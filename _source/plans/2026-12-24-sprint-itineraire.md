# Sprint itinéraire : écartés, nuits rétablies, idées autour d'un point (v1.26.0)

Lancé par François le 24/12/2026 depuis le kanban (tickets #34, #84, #85, #95, #37).

## But
Ne plus perdre ce qu'on supprime, ne plus laisser une journée sans nuit, et trouver des idées autour d'un point de la carte.

## Ce qui change
- #95 : `restoreStop` ne prend plus la nuit de la veille pour celle d'une journée vidée.
- #85 : « Retirer du programme » rétablit la nuit remplacée (même calcul que « Supprimer ce spot »).
- #84 : « Revenir au programme d'origine » redonne sa nuit à la journée ; les propositions retenues ce jour-là redeviennent à retenir (la fiche créée est marquée supprimée, l'idée n'est pas touchée).
- #37 : une idée supprimée reçoit un champ `del` (date) au lieu d'être effacée. L'appli la range à part (`DATA.ideasOut`) dès la réception : carte, listes, votes, compteurs et vitrine visiteur ne la voient plus. Liste repliée « Écartés (N) » dans Équipage › Idées : idées (auteur ou skipper), escales retirées et spots supprimés (skipper).
- #34 : « Un point sur la carte » dans « Chercher des idées » : lieux proches (Wikipédia, OpenStreetMap, déjà utilisés), du plus près au plus loin, avec distance ; repères sur la carte. Rien n'est enregistré.
- Aucune règle Firestore nouvelle, aucun service nouveau.

## Ce qui pourrait casser
- Une version plus ancienne de l'appli affiche à nouveau les idées écartées (jusqu'à sa mise à jour). Retour arrière : même effet, rien n'est perdu.
- « Retirer » des données d'essai doit aussi effacer les idées d'essai écartées.
- Cas tordus : écarter puis remettre (photo, note, votes gardés) ; idée au programme écartée (l'escale reste) ; remettre une nuit dans une journée qui en a déjà une (devient bain) ; hors ligne (recherche refusée clairement, point gardé) ; visiteur (ni Écartés ni recherche) ; deux personnes (le champ `del` est écrit seul).

## Tests
- Unitaires : filtre `del`, escales remises / nuit à rétablir, retour à l'origine d'une journée, tri par distance.
- Bout en bout : un test par critère des cinq tickets.

## Bilan (après le push)
1.26.0 en recette le 24/12. Relectures testeur et sécurité : retraits en chaîne, message après suppression, réponse de recherche tardive et fiche écartée ailleurs, corrigés avant publication (E41, E42).
