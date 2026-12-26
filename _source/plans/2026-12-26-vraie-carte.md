# Vraie carte sous l'itinéraire (#242)

Demandé par François le 26/12/2026. **Plan à valider : rien n'est codé.** Maquette : dossier partagé, `captures/242-carte-*.png`.

## But
Des côtes précises, des villages et des routes sous l'itinéraire, sans compte ni carte bancaire, hors ligne.

## Ce qui change
- Seul le fond de carte change. Repères, routes du bateau, noms, gestes et légende restent ceux de l'appli.
- Données OpenStreetMap, extrait Protomaps de la zone (environ 8 Mo au niveau 14) publié avec le site ; affichage par MapLibre (nouvelle dépendance, environ 280 Ko compressé, seule façon raisonnable de lire ces données).
- Projection de la carte passée en Mercator pour que l'itinéraire tombe juste.
- Crédit « © OpenStreetMap » sur la carte (licence).
- Fichier de carte gardé à part de la copie de l'appli : un réseau faible ne bloque pas les mises à jour.
- La carte dessinée actuelle reste le secours (fichier pas encore reçu, ou téléphone trop ancien).

## Ce qui pourrait casser (cas tordus, et ce qu'on attend)
- Hors ligne après réception : la vraie carte. Avant réception : la carte actuelle, sans écran vide.
- Réception coupée : on reprend plus tard, la carte actuelle reste.
- « Forcer la mise à jour », nouvelle version : la carte déjà reçue n'est pas retéléchargée si elle n'a pas changé.
- Visiteur, équipier, skipper : même fond.
- Sombre et clair ; placement d'épingle et recherche autour d'un point (#333) ; noms du fond à ne pas écrire sous ceux de l'appli, ni en grec seul.
- Retour arrière : retirer le fond rend la carte actuelle ; aucune donnée partagée n'est touchée.

## Critères
1. Quand je zoome sur un port, je vois le trait de côte précis, les rues et le nom du village.
2. Quand je coupe le réseau après réception et rouvre l'appli, je vois la même carte.
3. Quand le fichier n'est pas encore là, je vois la carte actuelle.
4. Quand je regarde la semaine, les repères, routes et noms sont aux mêmes endroits, mouillages et ports distingués.

## Tests
Unitaires : projection et choix du fond. Bout en bout : fond présent, absent, hors ligne, sombre, poids reçu une seule fois.

## Étapes
Avis architecte, testeur et securite sur ce plan (deux tours), puis code, puis recette, avec un essai sur le téléphone de François.
