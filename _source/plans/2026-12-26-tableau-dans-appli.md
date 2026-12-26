# « Ce qui sert » dans l'appli (#238, v2.22.0)

Demandé par François le 26/12/2026 : « Ça devrait être codé !!! » (la page à part ne convient pas), plan validé le même jour.

## But
Le skipper voit dans l'appli, depuis son menu Skipper (#363), ce qui sert : mêmes chapitres (Résumé, Fonctions,
détail, Équipage, Jeu) et même dessin que la page privée, sans Claude ni robot.

## Ce qui change
- **Calculs** : les règles pures de `backup/tableau.js` et le calcul des totaux d'équipe (`usageExistant`, `skippers`,
  `lundi`, `semainesCloses` de `backup/lib.js`) passent dans un fichier pur partagé, `_source/usage-regles.js`,
  recollé dans l'appli après `core.js` et lu par le robot du jeudi et les tests. Une seule source.
- **Écran** : `ext/usage-ecran.js`, un panneau ouvert par une ligne du menu Skipper (`tSkipper`), « retour » par `LAYERS`.
  Textes venus de la base par `esc()`, listes de séries et questions prises dans le code.
- **Équipage et Jeu** : calculés à l'ouverture sur les données déjà reçues par le téléphone (aucune lecture de plus).
  Aucun prénom affiché ; une question ratée n'est donnée qu'à partir de 3 réponses.
- **Fonctions** : lecture des totaux des semaines closes, une fiche par semaine (26 au plus), gardées sur le téléphone :
  une semaine close ne change plus. Nouvelle méthode `ST.usageSemaine(lundi)` (`fb-entry.js`, `demo.js`) ;
  un `fb.js` d'avant : l'écran le dit et montre Équipage et Jeu.
- **Règle** : `usage/{lundi}` devient lisible par `get` seulement, par le skipper, à partir de lundi + 10 jours
  (après la fermeture des ajouts). `list` et suppression restent refusés.
- **Écarts « depuis 4 semaines »** d'Équipage et Jeu : le téléphone garde un instantané par semaine où l'écran est
  ouvert (des nombres seulement) ; sans instantané ancien, pas d'écart.
- **Après la mise en production** : `backup/page.js`, le signal de `usage.yml` et la page privée sont retirés.
  Le relevé du jeudi reste, pour l'agent analytics.

## Précisions retenues avant de coder
- Fichier partagé enfermé sous un seul nom, sans `require` ; la sauvegarde (`backup/lib.js`) n'en dépend pas.
- Lecture du serveur seulement ; une semaine pas reçue est dite et ne vaut jamais zéro.
- En recette et en démo, un bouton « Voir un exemple » (chiffres inventés, marqués, jamais gardés).
- « Passer en équipier » retire l'écran ; la base, elle, ne refuse que l'équipier et le visiteur.
- La ligne du menu Skipper suit l'arrivée de ce menu (#363) ; en attendant, le bouton est dans Équipage.

## Ce qui pourrait casser
- Hors ligne : ce qui a déjà été reçu s'affiche ; jamais « 0 » pour une semaine qu'on n'a pas pu lire (« pas reçue »).
- Règles pas encore publiées : lecture refusée, message clair, sans message d'erreur d'écriture ; le comptage continue.
- Équipier, visiteur, « passer en équipier », démo : pas de ligne de menu, panneau fermé si on perd le rôle.
- Robot du jeudi : il exécute le code de la dernière mise en production ; le nouveau fichier doit marcher seul en Node.
- Page plus lourde (environ 20 Ko) ; vieux téléphones (pas de `light-dark` : couleurs de l'appli).

## Critères
1. Skipper : menu Skipper → « Ce qui sert » ouvre Résumé ; les quatre chapitres et le détail d'une fonction, « retour » remonte d'un cran.
2. Équipier, visiteur, skipper passé en équipier : aucun bouton ; la base refuse l'équipier et le visiteur.
3. Hors ligne après une première ouverture : mêmes chiffres, avec leur date.
4. Semaine pas encore close : l'appli ne la montre pas.
5. Moins de 3 semaines : « pas assez de recul » ; aucune : « aucune semaine close ».
6. Geste pas encore compté une semaine-là : « pas mesuré », jamais 0.
7. Aucun prénom ni pourcentage à l'écran.
8. 360 px, clair et sombre : rien ne déborde.

## Tests
- U328 à U333 suivent le fichier déplacé ; tests des règles (skipper lit une semaine close, pas une ouverte, pas la
  liste ; équipier et visiteur refusés) ; essai à l'écran en démo (critères 1, 2, 3, 6, 7, 8).

## Bilan (après le push)
En service le 26/12 avec la 2.24.5. Rien remonté par François ni en production à la mise en ligne. Restent : la règle de lecture à publier par François, puis le retrait de la page privée et de son signal.
