# Carte du vent lisible, courants, sources, prévisions gardées (#692), version 4.5.0

## But
Voir d'un coup d'œil le vent sur ses escales, sans réseau, pour toute zone. Maquette acceptée le 02/01. En plus : la source nommée, les courants partout où l'appli donne la météo d'un lieu, et passer d'une prévision gardée à l'autre sur la carte.

## Ce qui change
1. **Courants** : demandés au service marine déjà utilisé (`ocean_current_velocity`, `ocean_current_direction`, direction « vers où »). Deux valeurs ajoutées en fin de tranche (le plus fort sur 3 h, en nœuds, converti d'après l'unité annoncée par la réponse). Absent : rien d'affiché. Les prévisions d'avant restent lisibles. Mention : maille de 8 km, peu fiable près des côtes et dans les courants de marée.
2. **Fond de carte** : au téléchargement, une image de la zone des escales est dessinée avec OpenFreeMap (déjà utilisé) et gardée dans le cache météo. Raté : l'ancien dessin des côtes. Effacée avec la météo (`emportOte`).
3. **Carte** : cadrée sur les escales, escales nommées (port ou mouillage distingués), vent en mer (points d'altitude nulle) et aux escales, flèche-pastille, légende, résumé en une phrase, jours et 8 tranches de 3 h à toucher, bascule Vent / Courant s'il y en a ; toucher une escale : la journée par tranches de 3 h (vent, rafales, mer, courant).
4. **Prévisions gardées** : une carte par prévision gardée (mêmes 5 que les lieux), choisie sur la carte ou dans la liste. L'entrée actuelle reste écrite (dernière carte) : une version d'avant la lit toujours.
5. **Sources** nommées sur la page et la carte.

Calculs (cadre, points en mer, courants, résumé) en fonctions pures dans `core.js`. Ni règle Firebase, ni donnée en base, ni dépendance neuve.

## Précisions avant de coder (02/01)
- Courant : l'unité vient de la réponse ; la copie des nuits la garde ; unité inconnue = pas de courant. Service qui refuse le courant : la mer est redemandée sans lui. Lu à part des vagues. Visiteur et démo le voient aussi (affichage seul).
- Une seule date pour la prévision et sa carte ; les cartes sans prévision gardée sont retirées ; carte absente : dit, jamais remplacée par une autre.
- Ordre du téléchargement : lieux, copie des nuits, carte du vent, puis image. L'image est gardée avec son cadre, son thème et son crédit, avec un délai maximum ; un carreau manquant, pas d'image.
- Trop peu de points en mer (lac, terres basses) : toute la grille.
- Les écrans disent qu'OpenFreeMap reçoit la région.

## Ce qui pourrait casser
Prévisions gardées d'avant, alerte d'abri et carnet (format `met:` inchangé), voyage rangé, visiteur et démo (pas de téléchargement), place sur le téléphone, affichage 3D absent, hors ligne.

## Critères
- Après « Télécharger » puis sans réseau, je vois la carte avec les côtes et le nom de mes escales.
- Quand je touche un jour puis une tranche, le vent de la carte et la phrase de résumé changent.
- Quand je touche une escale, je vois vent, rafales, mer et courant de la journée à cet endroit.
- Quand le service ne donne pas de courant, aucun « 0 » ni bouton « Courant » n'apparaît.
- Une prévision gardée avant cette version s'ouvre comme avant, sans courant.
- Quand je choisis une prévision gardée plus ancienne, la carte montre celle-là et le dit.
- Le visiteur et la démo n'ont rien de neuf à télécharger.

## Tests
Unitaires : tranches avec courant, unités, relecture d'un ancien format, cadre, points en mer, résumé. Bout en bout : télécharger (service joué), hors ligne, sans courant, ancienne prévision, escale touchée, fond raté.

## Bilan

En recette en 4.5.0 le 02/01, houle avec sa direction ajoutée en cours de route. Échappé à la première relecture : flèche du vent à l'envers (aucun essai ne vérifiait son sens, E6920 et U6921 le font) ; courant nul effacé par la houle (U6922) ; E344 lisait l'ancien emplacement du jour.
