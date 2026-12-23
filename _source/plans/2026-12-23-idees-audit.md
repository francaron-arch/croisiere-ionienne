# Idées de l'audit (v1.18.0)

Demandé par François le 23/12/2026 : « Go pour toutes les idées ».

## But
Faire de l'appli un guide à bord et impliquer l'équipage avant le départ.

## Ce qui change
- 📍 position sur la carte (rien d'enregistré ni d'envoyé), onglets Infos « Urgences » et « Mon sac », 👍 sur le programme.
- Abri de la nuit (fiche), carnet de bord (l'équipage propose, le skipper publie).
- Collections `envies`, `carnetp` (ouvertes à l'équipage), `carnet` et `boat` (écrites par le skipper seul) : nouvelles règles Firestore. Ajoutées à la sauvegarde.

## Ce qui pourrait casser
- Carte (un bouton de plus), fiches, lien visiteur, hors ligne.

## Tests
- U25 à U28, P6, F1, E14, E15, I3, I4, B3. À la main : GPS sur un vrai téléphone, appel d'un numéro.

## Bilan (après le push)
Version 1.18.0, tous les tests au vert. En attente des règles (relecture) et de la version 1.17 avant la recette.
