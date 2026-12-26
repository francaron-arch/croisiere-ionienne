# Vraie carte par zone sous l'itinéraire (#242)

Demandé par François le 26/12/2026 : une vraie carte avec les côtes et les lieux, « par zone », avec la zone montrée au moment du téléchargement, et le dézoom au-delà en ligne.

## But
Côtes précises, villages et rues sous l'itinéraire, gratuitement, sans compte ni carte bancaire, hors ligne.

## Ce qui change
- Seul le fond change : repères, routes du bateau, noms, gestes et légende restent le dessin SVG de l'appli.
- **Zone = donnée** (`_source/donnees/zones.js` : identifiant, nom, rectangle, voyage). Un fichier par zone (`cartes/<zone>.pmtiles`, OpenStreetMap, extrait Protomaps, environ 8 Mo au niveau 14 pour la zone ionienne), publié avec le site, fabriqué par un script versionné.
- **Bouton de téléchargement** sur la carte : une fenêtre montre le rectangle de la zone, son nom et son poids, puis « Télécharger ». Avancement visible, retrait possible.
- Le téléchargement comprend aussi l'affichage (MapLibre, nouvelle dépendance, environ 280 Ko compressé) et les polices des noms : rien de plus pour qui ne télécharge pas.
- Copie dans un cache à part, que les mises à jour de l'appli ne vident pas.
- Fond : MapLibre non interactif sous le SVG, calé sur la même vue. La projection de l'appli passe en Mercator.
- En ligne, au-delà de la zone : le reste du monde s'affiche au fil de l'eau (OpenFreeMap), rien n'est gardé.
- Crédit « © OpenStreetMap » sur la carte.

## Ce qui pourrait casser (et ce qu'on attend)
- Pas téléchargée, téléphone trop ancien (pas de WebGL), fichier abîmé : la carte actuelle, sans écran vide.
- Téléchargement coupé ou deux touchers : pas de doublon, pas de demi-carte utilisée, on recommence.
- Hors ligne après téléchargement : la vraie carte ; au-delà de la zone, la carte actuelle.
- Mise à jour de l'appli et « Forcer la mise à jour » : la carte reste.
- Stockage plein ou effacé par le téléphone : message clair, carte actuelle.
- Visiteur, équipier, skipper : même choix.
- Placement d'épingle et recherche autour d'un point ; sombre et clair ; noms du fond ni sous ceux de l'appli ni en grec seul.
- Retour arrière : la version d'avant ignore le fond ; aucune donnée partagée n'est touchée.

## Précisions après relecture du plan
- Zoom : jusqu'à 0,4 MN quand la carte est là (au lieu de 2). Dézoom au-delà de la zone : en ligne seulement.
- Cache `cartes-ion27` (recette : `cartes-ion27rec`), ouvert par son nom ; `cartes/` et bibliothèques hors de la voie commune du service worker.
- Taille et empreinte de chaque fichier publiées avec l'appli, vérifiées avant d'écrire, marque « complet » en dernier ; présence vérifiée à l'ouverture.
- Nouvelle version d'un fichier : l'ancienne copie complète sert jusqu'à ce que la nouvelle le soit, puis elle est effacée. Bouton « Retirer » : place libérée.
- Projection et son inverse dans `core.js` ; barre d'échelle calculée à la latitude du centre.
- En ligne hors zone : aucune requête tant que la vue tient dans la zone, ni après un cadrage sur « Ma position » jusqu'au prochain geste. Service lent ou en panne : sans effet sur la zone.
- Affichage 3D perdu : retour à la carte actuelle.
- Tracés du bateau qui passent sur la terre avec la côte précise : à corriger.
- L'outillage de publication (`cartes/`) entre dans `main` avant toute mise en production.

## Critères
1. Quand je touche le bouton de carte, je vois la zone dessinée, son nom et son poids avant tout téléchargement.
2. Quand le téléchargement finit, je vois côtes précises, rues et villages en zoomant.
3. Quand je coupe le réseau et rouvre l'appli, je vois la même carte dans la zone.
4. Quand je n'ai pas téléchargé, je vois la carte actuelle et l'appli ne pèse pas plus.
5. Quand je regarde la semaine, repères, routes et noms sont aux mêmes endroits, mouillages et ports distingués.
6. Quand je dézoome au-delà de la zone avec du réseau, je vois le reste de la carte ; sans réseau, rien ne casse.
7. Quand l'appli ou la carte est mise à jour et que je coupe le réseau, je vois toujours la carte.
8. Quand je retire la carte, je vois la carte actuelle et la place est libérée.
9. Quand le téléchargement est coupé, touché deux fois ou abîmé, je vois la carte actuelle et je peux recommencer.
10. Quand je dézoome sans avoir téléchargé, je vois la carte actuelle comme aujourd'hui.

## Tests
Constaté au codage : 9,8 Mo à télécharger (7,8 Mo de zone, le reste pour l’affichage et les polices).
Unitaires : projection et son inverse, choix du fond, zone. Bout en bout : bouton et fenêtre, avec et sans carte, hors ligne, reprise après échec.

## Bilan
En service le 26/12 avec la 2.24.5. Rien remonté par François ni en production à la mise en ligne.
