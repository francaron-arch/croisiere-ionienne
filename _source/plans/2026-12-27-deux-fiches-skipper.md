# Deux fiches de skipper : une pour la vraie appli, une pour la recette (#469)

Demandé par François le 27/12/2026 : « Allons vers les 2 fiches séparées directement c'est plus logique ».

## But
En recette, créer ou importer un voyage ne doit plus dépendre de la vraie appli (ni de l'ordre dans lequel on ouvre les deux). Aujourd'hui une seule fiche `skippers/<compte>` dit aux règles « de quelle croisière je suis le skipper » ; la vraie appli et la recette y écrivent chacune leur clé, et la dernière qui écrit gagne.

## Ce qui change
- **Règles** (à coller par François, une fois) :
  - `skippers/<compte>` : la clé ne peut plus être une recette (`rec_`). Fiche de la vraie appli seulement.
  - `skippersRec/<compte>` (nouveau) : même forme `{k}`, la clé est une recette (`rec_…`), écrite par son skipper (`skOf`).
  - Chaque règle qui lit la fiche (`pub/`, `histoire/`, `declares/`, `voyages/`) accepte l'une OU l'autre : la vraie fiche avec les conditions d'aujourd'hui, ou la fiche de recette avec les conditions de la recette.
  - **Preuve en recette** (`chefRec(k)`, k en `rec_`) : compte Google, propriétaire de la recette `k`, et le vrai voyage de même clé n'a pas d'autre propriétaire que moi (absent, ou moi). Le rattachement par le code n'est plus exigé en recette. Qui connaît seulement le lien d'équipage de la vraie croisière ne passe pas : elle a un propriétaire.
  - Un voyage passé créé par la preuve de recette a un identifiant qui commence par `rec-` ; un vrai voyage passé ne commence pas par `rec-`.
  - `declares/` (second voyage) : en recette, par la preuve de recette, pour une clé déclarée « recette seulement » (à préciser avec architecte et securite : `declare()` ouvre aujourd'hui la vraie clé et sa recette).
- **Appli** : en recette, `regSkipper`, la création d'un voyage, l'historique et le diagnostic lisent et écrivent `skippersRec/` ; la vraie appli ne change pas. « Vérifier mon compte » montre la fiche de l'appli ouverte.
- **Reprise** : rien à convertir. La fiche actuelle, si elle nomme une recette, reste telle quelle et ne sert plus ; la vraie appli la réécrit avec sa clé. Retour arrière : recoller les règles d'avant (gardées dans le dossier des règles), la recette d'avant remarche.

## Ce qui pourrait casser
- La vraie appli en production (2.27.15) : elle n'écrit que sa vraie clé dans `skippers/`, donc rien ne change pour elle, avant comme après sa mise à jour. À prouver sur la fausse base avec le code de l'étiquette de production.
- Une ancienne recette (3.0.2 et avant) avec les nouvelles règles : sa vitrine et son historique sont refusés jusqu'à la nouvelle recette. Ordre : règles collées, puis nouvelle recette ouverte.
- La nouvelle recette avec les anciennes règles : écriture de `skippersRec/` refusée, message clair.
- Cas tordus : recette ouverte avec la clé de la vraie croisière (elle a un propriétaire : il faut l'être) ; deux recettes sur le même compte (la dernière ouverte gagne, comme avant, mais sans toucher la vraie) ; hors ligne (comme avant : refus dit) ; équipier ou visiteur (aucun droit nouveau).

## Tests
- Règles : essais de règles pour chaque chemin (fiche vraie, fiche recette, les deux, aucune ; clé `rec_` refusée dans `skippers/` ; identifiant `rec-`).
- Fausse base : le cas exact de la capture du 27/12 (propriétaire de la recette, pas rattaché, fiche d'avant nommant la recette) : import neuf et second voyage passent sans ouvrir la vraie appli ; vraie appli (code de production) inchangée.
- Unitaires : lignes de « Vérifier mon compte ».

## Avis reçus sur ce plan (27/12, avant code)
- architecte : faisable. Une seule fonction « quelle fiche, quelle preuve » (`kV()`, `kR()`, `chef(k)`) ; l'ancienne fiche qui nomme une recette doit être ignorée à la lecture, pas seulement refusée à l'écriture ; `pub/` garde `skOf` ; la déclaration posée depuis la recette porte `r: true` et n'ouvre que la clé `rec_` ; l'appli refuse aujourd'hui avant la base (`creerVoyage`, `histoire`, diagnostic) : une seule fonction « suis-je chef ici » ; `regSkipper` se remplace dans `v3/fb/entree.js`, jamais dans `fb-entry.js` ; `skippersRec` à exclure des sauvegardes ; essais à adapter sans les affaiblir (B37, `rules-emu`, `histoire-emu` H2, `second-emu` N1 et N7).
- securite : la branche « le vrai voyage n'a pas de propriétaire » est trop large (un équipier d'un voyage à code sans propriétaire Google passerait). Preuve retenue : propriétaire de la recette, et le vrai voyage de même clé est à moi, ou n'a ni propriétaire ni code ; l'appli en prend alors la propriété pour fermer la course. Identifiant `rec-` contrôlé dans les deux sens. Vitrine : l'empreinte comparée à la fiche qui sert de preuve.
- Un brouillon des règles existe hors du dépôt (dossier partagé des règles, `deux-fiches-brouillon-469.diff`), pas essayé.

## Décision du 27/12 (14 h 42)
François : « Faisons simple pour le moment », en notant bien cette correction, importante, pour après la 3.0. Livré à la place : la recette remet d'elle-même la fiche sur la croisière de la vraie appli du téléphone (SPECS, #469, réparation), sans changer les règles.

## Bilan (après le push)
Pas commencé.
