# Le bateau d'un voyage passé, par un import séparé (#488, version à fixer)

Demandé par François le 27/12/2026 : « pouvoir indiquer les informations du bateau utilisé, très exactement comme pour les Ioniennes, avec un import séparé qui peut remplacer dans l'historique ou un nouveau voyage ». **Pas encore codé : attend son accord sur ce plan.**

## But
Chaque voyage passé a sa page « Le bateau », la même que celle de l'Ionienne : nom et modèle, texte, photos qui se feuillettent, plan, mesures, équipements, remarques, lien de l'annonce. Elle entre par un petit fichier à part : le voyage n'est pas réimporté.

Lecture retenue : le bateau vise un voyage au choix, passé ou à venir ; il s'ajoute s'il n'y en a pas, sinon il remplace.

## Ce qui change
- **Fichier** : un `.bateau` par bateau, même principe que `.voyage` (en-tête, texte, images JPEG). Le texte reprend les blocs de la page « Le bateau » (`contenu-format.js`) : même filtre, même dessin. Le même fichier sert à plusieurs voyages.
- **Écran** (skipper) : « Importer un bateau », choix du voyage, aperçu de la page, puis « Ajouter » ou « Remplacer » ; « Retirer le bateau » sur la page. Les photos sont refaites par le téléphone, comme à l'import d'un voyage.
- **Base** : `voyages/<v>/traces`, dossier déjà prévu par les règles en service et encore vide : `bateau` (texte) et `bateau-NN-<version>` (une image chacun, 20 au plus). **Aucune règle à recoller.** Les personnes désignées lisent, le propriétaire seul écrit. Rien n'est lu tant que la page n'est pas ouverte.
- **Prix et caution** : repris dans la page, comme pour l'Ionienne (François, 27/12). Les personnes désignées les lisent donc aussi.
- **Seconde étape, voyages à venir** : le même fichier remplit la page « Le bateau » d'un second voyage (`voyage/contenu`), et sa galerie.
- **Reprise** : rien à convertir. Un voyage sans bateau garde sa mention actuelle. Retour arrière : une version sans cette page ignore ces documents.

## Ce qui pourrait casser
- Réimporter le voyage : ni la page du bateau ni son nom affiché ne doivent repartir (aujourd'hui l'import récrit le nom).
- Envoi coupé : les images d'abord, le texte en dernier ; l'ancien bateau reste entier jusque-là, puis ses images sont retirées.
- Effacer un voyage efface son bateau ; copie gardée pour la mer : elle l'emporte aussi.
- Hors ligne : l'import est refusé et le dit. Deux téléphones : le dernier import gagne, en entier.
- Mauvais fichier (un `.voyage`, abîmé, trop lourd) : refusé avant tout envoi, avec la raison.

## Tests
- Unitaires : filtre du fichier, ajout, remplacement, reprise après coupure, réimport du voyage.
- Bout en bout : ajouter, remplacer, retirer, lire en personne désignée, hors ligne.
- Vraies règles (émulateur) : une personne désignée lit, n'écrit pas ; un inconnu ne lit rien.

## Bilan (après le push)
À compléter.
