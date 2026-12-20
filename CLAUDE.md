# Croisière Ionienne 2027 : consignes pour Claude

Appli web installable (PWA) de la croisière en catamaran Lagoon 39, Lefkada, 21–28 août 2027, 9 adultes. Le skipper et propriétaire du projet est François.

## Structure

- `_source/app.html` : gabarit de l'appli (HTML, CSS de base, carte, fiches, données des escales `STOPS0`, `POIS0`, `DAYS0`).
- `_source/ext.js` et `_source/ext.css` : espace équipage, mode skipper, idées, météo, lien visiteur, résas, annonces. Ce code est injecté dans `app.html` à la place de `/*EXTJS*/` et `/*EXTCSS*/`, à l'intérieur de la même fonction.
- `_source/fb-entry.js` : point d'entrée Firebase, compilé en `fb.js`.
- `_source/geo/` : géographie (terres, routes, Europe). `photos/` : photos des escales.
- Fichiers à la racine (`index.html`, `fb.js`, `sw.js`) : **générés**, ne pas les modifier à la main.

## Construire

```
python3 _source/scripts/build_repo.py          # index.html + sw.js
python3 _source/scripts/build_repo.py --fb     # refait aussi fb.js
```

`--fb` demande `firebase@11.10.0` et `esbuild` installés via npm dans `/home/user/build` (chemins codés en dur en tête du script, à adapter). La version affichée (accueil, onglet Équipage, journal) est `v<numéro> · <date heure de Paris>`, par exemple `v1.6.0 · 21/12 00:52`. Le numéro est dans `_source/VERSION`. Avant chaque push, l'augmenter :
- **correctif** (bug, texte, réglage) : dernier chiffre, 1.6.0 → 1.6.1 ;
- **nouvelle fonction** : chiffre du milieu, 1.6.1 → 1.7.0 ;
- **refonte majeure** : premier chiffre, 1.7.0 → 2.0.0.

Tester avant de pousser : servir le dossier en local et ouvrir `index.html?local#k=test&s=codeskipper123` (mode démo sans Firebase). Vérifier la console et faire des captures en viewport mobile.

## Déploiement

GitHub Pages publie à chaque push sur `main`. C'est le flux habituel : pas de pull request. Le service worker reprend la nouvelle version à la réouverture de l'appli.

## Firebase

- Projet `croisiere-ionienne`, Firestore avec connexion anonyme. `config.js` contient des identifiants publics.
- Les données sont sous `trips/<clé du lien d'invitation>`. Les clés d'invitation et de skipper ne sont jamais dans le dépôt.
- `firestore.rules` : François colle lui-même ces règles dans la console Firebase. Toute modification des règles doit lui être envoyée en entier, avec le chemin *Firestore Database › Règles › Publier*.
- Seul le skipper modifie `prog`, `days` et `news`. Les autres collections de `trips/<clé>` sont ouvertes à l'équipage connecté.
- Lien visiteur `#v=<clé>` : vitrine en lecture seule dans `pub/<clé>`, publiée par l'appareil du skipper.

## Règles produit

- **Photos réelles uniquement** (Wikimedia Commons, Wikipédia, annonce du bateau), avec crédits. Jamais d'images générées par IA.
- **Mouillages et ports bien distingués** sur la carte et dans les fiches (types `nuit`, `bain`, `port`, `base`).
- **Mobile d'abord** : pensé pour un téléphone, utilisable hors ligne en mer.
- **Tout en français**, ton pratique de skipper.
