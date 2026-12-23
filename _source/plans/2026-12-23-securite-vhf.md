# Sécurité à bord et VHF (v1.22.0)

Demandé par François le 23/12/2026 : règles et manœuvres de sécurité, un peu de jeu, les bases de la VHF ; puis « il manque l'appel des ports, donne plusieurs vrais exemples avec le nom du bateau » et « permets qu'on renseigne les infos dans l'appli (mode skipper) ».

## But
Que chaque mousse sache réagir à bord et lancer un appel radio, même sans réseau.

## Ce qui change
- Onglet Infos « Sécurité » (réflexes, règles, VHF et exemples, fiche du bateau, jeu). Contenu dans `_source/securite.js`, séparé du code.
- Collection `boat` (écrite par le skipper seul ; règles déjà livrées avec la 1.18). Non publiée aux visiteurs.

## Ce qui pourrait casser
- Barre d'onglets d'Infos plus longue. Tant que les règles 1.18 ne sont pas collées, seule l'interface réserve la fiche au skipper.

## Tests
- U35 à U37, I6 à I8. À la main : relecture du contenu par le skipper.

## Bilan (après le push)
Version 1.22.0 envoyée en recette.
