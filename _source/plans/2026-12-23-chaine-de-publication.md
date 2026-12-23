# Chaîne de publication avec mise en production manuelle

Demandé par François le 23/12/2026 : « Montre moi la chaîne ci cd qu'on a là, ça ne me rassure pas du tout », puis accord donné dans le chat (pas d'approbation GitHub).

## But
Rien ne change sur les téléphones sans sa demande, et ce qui est publié est exactement ce qui a été essayé.

## Ce qui change
- `deploy.yml` : seule voie de publication, à la main, sur un commit de la recette ; tests, publication, vérification, étiquette `prod/…`, retour arrière.
- `checks.yml` : plus de publication ; « integration » fusionne le commit testé (et non la tête de la branche, cause de la publication non voulue de la v1.14.3).
- Réglage GitHub Pages : source « GitHub Actions » (à faire par François).

## Ce qui pourrait casser
- Avant le réglage : `main` est encore publié ; l'intégration refuse les fichiers de l'appli.
- L'ancien dossier `recette/` de `main` n'est plus publié (la recette a son dépôt).

## Tests
- Essai à blanc (`essai=true`) : aucune publication.

## Bilan (après le push)
À compléter.
