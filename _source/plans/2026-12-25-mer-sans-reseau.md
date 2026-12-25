# En mer et sur réseau faible : position, météo, programme (v2.2.0)

Demandé par François le 25/12/2026 : « lance la chaîne sur le backlog actuel » (sprint 1, lot B : #137, #138, #146). Plan accepté sur une carte, avec « alerte de vent gardée et datée ».

## But
Pouvoir donner sa position à la radio, savoir de quand date la météo, et lire le programme même quand le réseau répond à peine.

## Ce qui change
- Urgences : « Ma position pour la radio » (mémoire seulement).
- Météo : prévision gardée par escale avec sa date ; préchargement des nuits à venir pendant la croisière ; fiche de nuit jamais rassurante avec une prévision de plus de 24 h ou incomplète.
- Démarrage : service worker qui rend la copie après 1 s sans réponse ; dernier programme confirmé affiché ; modification et publication bloquées avant la synchro ; connexion réessayée sans recharger la page.
- Fichiers : `core.js`, `ext/securite.js`, `ext/meteo-visiteur.js`, `ext/carnet.js`, `ext/socle.js`, `ext/skipper.js`, `ext/carte.js`, `fb-entry.js`, `sw.js`, `app.css`. Pas de changement des données ni des règles.

## Ce qui pourrait casser
- Ouverture et connexion (visiteur compris), hors ligne, recette et vraie appli sur le même téléphone, skipper qui modifie juste après l'ouverture.
- Cas tordus : réponse vide venue de la seule copie de la base, escale déplacée (météo gardée de l'ancien endroit), position refusée.

## Tests
- U95 à U99, U28 complété ; E65 à E69.
- À la main : position radio en plein air, mode avion après une ouverture, réseau faible au port.

## Bilan (après le push)
En production le 25/12/2026 (2.2.0, avec la 2.1.1), site vérifié conforme au commit essayé en recette. À la mise en ligne, aucun bug connu ne nous a échappé. Reste non essayé : un vrai téléphone et la vraie synchro.
