# Nouvel accueil et « Mon profil » (v3.5.0)

Demandé par François les 28 et 29/12/2026 : « toujours pas fan des boutons sur la page d'accueil », puis « à venir, passés, mon profil partout ». Ticket #538.

## But
Un accueil qui nomme les rubriques du voyage sur la photo, et la même barre du bas sur tous les écrans.

## Départ
Commit de la 3.4.1 publiée en recette ; la 3.5 la contient toute. Elle peut aller en recette dès qu'elle est prête (accord du 29/12), essais et relectures au vert ; production seulement sur « OK prod » pour la version précise.

## Ce qui change
- **Barre** (`app.html` `#accB`, `ext/accueil.js`, `v3/voyages-mon-accueil.js`, `ext.css`) : « À venir · Passés · Mon profil » partout. Dans le voyage, onglets en haut « Programme · Équipage · Infos », les moins hauts possible pour laisser la carte.
- **Accueil** (`app.html` `#splash`, `donnees/accueil-texte.html`, `ext/notes.js`, `ext/phases.js`, `ext.css`) : entête Kairos, sommaire en deux colonnes, bouton orange, « Une remarque » et « Installer l'appli » toujours là, pas de devise.
  - Avant le départ : Vols, Le bateau, Qui vient, Idées, Mon sac, Sécurité, Jeux, nouveautés.
  - Pendant : Météo, Sécurité, Carnet, Qui vient, Le bateau, Vols, Idées, Jeux ; nouveautés en pastille ; bouton vers la journée.
  - Voyage vide, rien à venir, rien du tout : voir le ticket.
- **Compteurs** à côté de la rubrique concernée, plus sur « Équipage ».
- **Mon profil** remplace la fenêtre « Plus » (`#plusM`) : prénom, compte Google, menu skipper, affichage, installation, remarque, journal des versions.
- **Carnet** : quitte « Plus » ; reste dans Infos, « À bord », et s'ajoute en haut du Programme.
- **Jeux** partout (#533) : reprise de `cdad595` (`ext/notes.js`, `ext/equipage.js`, `ext/jeu.js`, `ext/manoeuvre.js`, `ext/usage-ecran.js`, `usage-vues.js`, `backup/page.js`).
- Phrase sur l'installation (#506) : les voyages passés demandent la connexion Google, pas l'installation (`app.html`, `ext/equipage.js`, `v3/porte.js`).
- Démo (`demo-page/`, `donnees/demo/`), mesure d'usage (nouvelles vues), `SPECS.md`, `TESTS.md`, `docs/design.md`.
- Aucune donnée ni règle Firebase nouvelle.

## Fichiers communs avec la nouvelle intro (même 3.5)
`v3/porte.js`, `v3/porte.css`, `ext/socle.js`, `ext/notes.js`, `app/infos.js`, `v3/voyages-mon-accueil.js`, `app.html`. À répartir avant de coder ; une seule version, un seul journal.

## Ce qui pourrait casser
- Retour Android et croix : les onglets du haut ne doivent pas perdre une saisie en cours (mêmes questions qu'aujourd'hui).
- Hors ligne, démo, visiteur, texte agrandi, écran de 360 × 640, écran couché, ordinateur.
- Périodes : avant, semaine d'avant, pendant, après. « Après » n'a pas de maquette : garder le contenu actuel, avec la nouvelle barre (accepté le 29/12).
- Sans voyage à venir : aucune photo d'un voyage passé non autorisé.
- #541 touche aussi la barre et les onglets des voyages : à faire avant ou avec.
- Essais qui touchent `goCrew`, `goInfo`, `goPlus` : à adapter, sans les affaiblir.

## Tests
- `core.js` / `unit.js` : la liste des rubriques selon la période (fonction pure).
- `e2e.js`, `ecrans.js` : sommaire avant et pendant, barre identique sur tous les écrans, onglets, Mon profil, 360 × 640, démo.
- Gros ticket : architecte, testeur et securite sur ce plan avant de coder, puis sur le code.

## Bilan (après le push)
