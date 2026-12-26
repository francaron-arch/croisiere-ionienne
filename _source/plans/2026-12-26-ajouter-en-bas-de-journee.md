# Ajouter un lieu ou une activité en bas d'une journée (version à fixer par `recette.py`)

Demandé par François le 26/12/2026 : « le mode liste du programme : en fin de chaque journée, permettre d'ajouter quelque chose, comme ce que fait wanderlog ». Ticket #316.

## But
Proposer un lieu ou une activité sans quitter la journée qu'on lit, et le revoir sous ce jour, sans toucher au programme.

## Ce qui change

**Données** (collection des idées, aucune règle Firestore, aucune reprise)
- Une simple idée peut porter un jour, parmi les 8. Une escale proposée garde ses 6 jours (dimanche à vendredi).
- `core.js` : `cleanIdeas` garde ce jour ; la liste des 8 jours existe déjà ; le jour est vérifié selon le type, à l'affichage et à l'enregistrement. Deux fonctions pures testées : les propositions d'un jour, et la place de chaque journée dans la liste.

**Liste du programme** (téléphone ; le bloc dans un petit fichier à part, appelé par `app/programme.js`)
- Au bas de chaque journée : les propositions du jour (« pas encore au programme », 3 lignes puis « N autres ») et la ligne « ＋ Ajouter à … ».
- En vue semaine, les journées sont suivies dans l'ordre du calendrier, y compris celle sans fiche (le dernier samedi), une seule fois chacune, avec ou sans option longue, sans changer l'ordre des cartes.
- Ces blocs ne sont pas des cartes : la carte, la place de lecture et le défilement les ignorent.
- Rien pour le visiteur, l'aperçu « comme mes proches », un téléphone non relié, ni après la croisière. Indépendant du réglage « Propositions ».
- Les blocs se redessinent seuls quand les idées, le programme ou l'équipage changent ; ils servent de repère de lecture, pour ne rien déplacer.

**Formulaire** (`ext/phases.js`, le même qu'aujourd'hui)
- Ouvert depuis une journée : « Quoi », « Près de » (escales du jour en tête, la nuit choisie, sinon la première, puis les autres), « Pourquoi » ; le reste sous « Plus de détails ».
- Simple idée : « L'équipage et les proches qui ont le lien pourront la voir ». Une escale proposée n'est pas envoyée aux proches : sa phrase ne change pas.
- Après l'envoi depuis une journée : on reste dans la liste. Hors ligne, le message dit que l'idée partira au retour du réseau.
- « Chercher un lieu » et « Placer sur la carte » gardent le jour et ramènent à la même place.
- Un samedi transformé en escale : envoi bloqué avec un message, jamais de jour effacé en silence.
- Le jour est affiché dans la liste des idées et sur la fiche. « Ajouter au programme » le reprend (samedis compris) ; « Retenir » relit le jour quand il change.

## Ce qui pourrait casser
- La place de lecture en liste, le passage carte et liste, un jour modifié par le skipper pendant la lecture.
- Modifier une idée : le jour ne doit pas se perdre ; en faire une escale un samedi doit être dit clairement.
- Une appli restée ancienne qui modifie une idée efface son jour (accepté).
- La vue des proches : elle ne reçoit pas le jour.
- Retour arrière : une version d'avant ignore le jour d'une simple idée ; aucune donnée perdue tant que personne ne la modifie.
- Mêmes fichiers que le ticket #314 (`programme.js`, `carte.js`) : coder après son passage.

## Tests
- Données d'essai : une simple idée datée, dont une au dernier samedi.
- Unitaires : jour gardé ou vidé selon le type, valeur inconnue vidée ; propositions d'un jour ; place des 8 journées.
- U33 attend aujourd'hui que le samedi 28 soit effacé sans type d'escale : remplacé par des vérifications au moins aussi strictes.
- De bout en bout : ajout depuis une journée (vue jour et semaine), annuler, hors ligne, supprimer puis remettre, filtre « Propositions » coupé, visiteur, « Ajouter au programme », recherche de lieu et placement depuis une journée, lecture en bas de liste quand une idée arrive, option longue, journée vidée.

## Bilan (après le push)
Version 2.10.0. Écarts avec le plan : la liste de la semaine est rangée par jour (sinon une activité du vendredi se glissait sous samedi) ; depuis une journée, chercher un lieu met la saisie de côté, avec un bouton pour y revenir, et ne part pas sans réseau. À compléter après la mise en production.
En production le 26/12 avec la 2.12.0. Échappé : un titre vide en double dans le journal des versions (« 2.10.0 »), né de la fusion de deux tickets ; aucun contrôle ne cherche deux entrées de même numéro. À ajouter au contrôle du journal.
