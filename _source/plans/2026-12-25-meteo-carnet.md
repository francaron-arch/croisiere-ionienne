# Météo du jour dans le carnet (v2.8.0)

Demandé par François le 23/12/2026 : « météo automatique et corrigeable ». Plan accepté par lui le 25/12.

## But
Chaque journée du carnet de bord garde son vent, son temps et sa température, lisibles après la croisière et hors ligne.

## Ce qui change
- Données : un document `meteo-<jour>` dans le dossier `carnet` (écriture déjà réservée au skipper : aucune règle à changer).
- Calcul sur le téléphone du skipper : Open-Meteo (prévision datée, archive au-delà de 90 jours), 9 h à 19 h au mouillage prévu.
- Affichage et saisie dans le carnet ; `ST.create` (créer si absent) ; météo fictive en recette ; `fb.js` refait.

## Ce qui pourrait casser
- Versions précédentes : elles ignorent ces documents. Retour arrière sans reprise.
- Deux téléphones skipper : la création ne remplace jamais une correction.
- Données d'essai : marquées à part, une correction faite à la main reste.
- Hors ligne : lecture et correction possibles ; calcul au retour du réseau.

## Tests
U190 à U193, E190 à E193 et F11, U39 et R1. À la main : impossible avant 2027 pour la vraie météo ; en recette, météo fictive.

## Bilan (après le push)

25/12 : 2.8.0 en recette (69d1660), tests au vert. Écarts : version passée de 2.7.0 à 2.8.0 (une autre 2.7.0 publiée juste avant) ; « créer si absent » et parcours F11 sur le faux Firebase ajoutés au plan.
