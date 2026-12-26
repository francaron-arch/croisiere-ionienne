# Journal des versions regroupé et « Nouveau dans l'appli » (v2.25.0)

Demandé par François le 26/12/2026 : « on garde le journal des versions mais on les regroupe avec une synthèse par regroupement » et « 3 lignes qui disent ce qui a bougé dans l'appli ». Tickets #393 et #392.

## But
Retrouver l'essentiel sans lire des dizaines d'entrées, et le dire une fois à l'ouverture.

## Ce qui change
- `_source/journal.json` (nouveau), `core.js`, journal d'`app.html`, `ext/nouveautes.js`, `build_repo.py`. Aucune donnée partagée, aucune règle.

## Ce qui pourrait casser
- « retour » d'Android, autres fenêtres au lancement, rechargement de mise à jour, démo, visiteur, hors ligne.
- Cas tordus : version renumérotée à la fusion, groupes absents, valeur abîmée sur le téléphone.

## Tests
U392, U393, U3931, U3932, E392, E3920, E393. Sur vrai téléphone : « retour » Android, iPhone.

## Bilan (après le push)
En service le 26/12 avec la 2.25.2. Rien remonté par François ni en production à la mise en ligne. À cette mise à jour, chaque téléphone note le groupe sans montrer la fenêtre : elle servira au prochain groupe.
