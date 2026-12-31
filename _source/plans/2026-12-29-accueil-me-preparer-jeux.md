# Accueil « Me préparer » et page Jeux (v3.9.0)

Demandé par François le 29/12/2026 (#586) : « juste un bouton transparent "me préparer" avec des sous menus vers tous les autres et une remarque », « on met le bouton jeux partout ». Maquettes validées (bleu sombre, petit rappel orange).

## But
Un accueil qui respire, et les jeux à un toucher depuis n'importe quel écran.

## Ce qui change
- Accueil : les rubriques sont remplacées par un bouton « Me préparer » (« Tout le voyage » pendant et après la croisière), qui ouvre leur liste (« ‹ Accueil »). De là : la rubrique et ses pages comme aujourd'hui, avec retour vers « Me préparer ». Restent sur l'accueil : « Qui es-tu ? », les nouveautés, les boutons du skipper d'un voyage vide, « Une remarque », « Installer », le bouton principal.
- « Jeux » n'est pas dans « Me préparer » : c'est un onglet de la barre du bas (À venir · Passés · Jeux · Mon profil), et du rail sur grand écran. Visiteur : trois onglets, comme avant.
- Onglet Jeux : sa liste, sans retour : Le grand quiz, Arriver au quai, Classement, Mes badges.
  - Le grand quiz : la prochaine série en grand, l'avancement, les familles de séries.
  - Classement : podium, ma place, envoyer le podium.
  - Mes badges : les badges en ronds, par catégorie.
- Couleurs : boutons en bleu sombre (clairs en thème sombre) ; orange seulement pour le trait sous l'onglet actif et le rond du bouton principal de l'écran. Logo et « Urgences » inchangés.
- `core.js` : `arbre()` (quatre pages de jeux), `rubriques()` sans les jeux. Fichiers : `nav.js`, `jeu.js`, `manoeuvre.js`, `notes.js`, `accueil.js`, `equipage.js`, `app.html`, feuilles de style.
- Ni données, ni droits, ni règles Firestore : mêmes badges, mêmes points, même classement.

## Précisions après les avis sur le plan
- Une seule vue « jeu » (`CT`), plus une variable de page (`SEC.page`) : titre, menu surligné et retour la suivent. Quitter une page arrête la manœuvre et abandonne la série, sans rien écrire (comme aujourd'hui).
- L'onglet Jeux n'est montré que si `arbre()` contient les jeux et que le téléphone est relié (ni visiteur, ni sans lien, ni avant d'entrer) ; il passe par `navOuvre`.
- Retours : question, puis Le grand quiz, puis Jeux, puis l'accueil. Page, puis rubrique, puis « Me préparer », puis l'accueil. Bouton d'Android et bouton à l'écran pareils.
- Grand écran : « Me préparer » ouvre le menu et la première rubrique ; le menu du voyage n'a pas les jeux, l'onglet Jeux montre les siens.
- Pastille sur « Me préparer » quand un vote attend. « Qui es-tu ? » reste sur l'accueil.
- Le grand quiz garde les épreuves du bord et les questions maudites. La page Jeux affiche « Ton total ». Un badge touché dans « Mes badges » ouvre sa série dans Le grand quiz.

## Ce qui pourrait casser
- Les chemins vers le jeu (accueil, nouveautés, présentation d'entrée, texte du podium « onglet Jeux »).
- Une partie en cours : changer d'onglet ou tourner l'écran ne doit pas écrire un passage à moitié ni relancer le chrono.
- Double toucher sur « Jouer » et « Voir le résultat » (protection de 0,6 s).
- Retours à trois étages (page, rubrique, « Me préparer », accueil), bouton retour d'Android compris.
- Grand écran : menu à gauche selon l'onglet (voyage ou jeux).
- Barre à quatre boutons sur petit écran (320 px).

## Critères
Ceux du ticket #586.

## Tests
- Unitaires : `arbre()` et `rubriques()` (phases, visiteur, fermé).
- Bout en bout : essais de l'accueil et du jeu réécrits pour le nouveau chemin, vérification pour vérification ; « Me préparer » et ses retours, onglet Jeux, les quatre pages, visiteur, hors ligne, 320 px, grand écran, thème sombre.

## Bilan (après le push)
