# Page privée « Ce qui sert » (pas de version : l'appli ne change pas)

Demandé par François le 26/12/2026 : voir sur son téléphone ce qui est utilisé et suivre l'usage. Maquette validée le même jour. Ticket #238.

## But
Une page privée, hors de l'appli, qui répond à : est-ce que ça sert, qu'est-ce qui sert, que faire. Suite de `2026-12-25-mesure-usage-2.md`.

## Ce qui change
- `backup/tableau.js` (règles de calcul, pur) et `backup/page.js` (HTML autonome). Ils suivent `main`.
- `usage.mjs` / `lib.js` : date du relevé, badges, réponses ratées (dès 3, dernier état seulement). Ils n'agissent qu'après la prochaine mise en production.
- `usage.yml` : signal après un relevé, à recopier dans le dépôt privé.

## Ce qui pourrait casser
- Anciens relevés sans les nouveaux champs : « pas mesuré », jamais 0.
- Signal ou fil perdu : la page reste, avec une alerte au-delà de 10 jours.
- Nouveau lien d'invitation : repère inconnu, la page n'est pas refaite.

## Tests
U328 à U333.

## Bilan (après le push)
En service le 26/12 avec la 2.24.5. Rien remonté par François ni en production à la mise en ligne.
