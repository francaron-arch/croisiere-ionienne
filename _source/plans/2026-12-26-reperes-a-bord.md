# Repères à bord (v2.16.0)

Demandé par François le 26/12/2026 : ticket #275 lancé ; onglets à ordre fixe (25/12).

## But
À bord, savoir quel jour on est, lire les milles sans les prendre pour une date, retrouver les onglets au même endroit et voir que le programme a changé.

## Ce qui change
- Barre des jours et cartes de journée : jour réel, retour d'un toucher, unité des milles, « Nuit » touchable.
- Onglets, rubriques et boutons d'accueil à place fixe ; rubrique d'ouverture selon la période.
- Donnée nouvelle : `maj` (date du changement) sur les documents `prog` et `days`, posée par `progSet`. Règles Firestore inchangées. Ancienne version : champ ignoré ; retour arrière sans reprise.
- Fichiers : `core.js`, `ext/modifs.js` (nouveau), `app/programme.js`, `ext/equipage.js`, `ext/phases.js`, `ext/skipper.js`, `ext/carte.js`, `app.html`, `ext.css`.

## Ce qui pourrait casser
- Accueil sur petit écran (la pastille ne passe pas par la rangée « à faire »), « Revenir au programme d'origine », vitrine visiteur, aperçu « comme mes proches » (rien n'y est gardé).
- Cas tordus : enregistrer sans rien changer ; supprimer puis remettre ; spot supprimé sans que sa journée soit réécrite ; changement fait hors ligne ; matin du départ et soir du retour.

## Tests
- U2750 à U2755, E2750 à E2753, E23 complété.

## Bilan (après le push)
En service avec la 2.17.0 (26/12). Échappé : le titre « 2.15.1 » a disparu du journal lors d'une fusion de groupe et la vraie appli l'affiche ainsi. À ajouter : un contrôle qui refuse qu'un titre de version déjà publié disparaisse de `CHANGELOG.md`.
