# Toutes les manœuvres de port, avec points et badges (v3.10.0)

Demandé par le skipper les 29 et 30/12/2026, maquettes validées. Ticket #585.

## But
Remplacer « Arriver au quai » par 22 manœuvres de port, jouables à deux pouces, qui comptent au classement des Jeux.

## Ce qui change
**Moteur (fait)** : `core.js`, section « manœuvres de port » : partie, instant de jeu, gestes, points, classement commun (U4831 à U4836).

**Écrans (après la 3.9.0 en recette, sur sa page Jeux)**
- `ext/manoeuvre.js` réécrit : liste par familles (3 pastilles par niveau : catamaran 10, monocoque avec propulseur +2, monocoque sans +2), écran de jeu (dessin, deux leviers ou moteur, barre et propulseur, amarres, pare-battages, pendille, ancre, pousser à la jambe, point mort, recommencer), résultat.
- Les bateaux d'un niveau se débloquent dans l'ordre : catamaran, puis avec propulseur, puis sans (aussi après le départ ; sans prénom, pour la durée de la visite).
- Réglages (erre, moteurs, météo) : dès qu'un diffère de la base, la partie est un entraînement, et l'écran le dit.
- Tablette : jeu en pleine largeur, liste sur 3 colonnes. Téléphone couché permis pendant une manœuvre seulement (`ext/nav.js` : déverrouiller à l'entrée, reverrouiller à la sortie). Barre du bas cachée pendant une manœuvre. Hors du plan d'eau : grisé.
- Partie en pause si l'appli passe au second plan ou si une fenêtre s'ouvre (Urgences reste accessible).

**Points et badges**
- 10 en catamaran, moins 2 par choc (un quai accosté trop fort compte), plancher 5 ; +2 par type de monocoque, seulement sans choc ; 308 au plus. Meilleur passage gardé, temps pour départager.
- Un seul classement : quiz (940) et manœuvres additionnés, arrêté au départ comme le quiz. Pas de partie classée sans prénom ni données reçues (même garde que le quiz).
- 6 badges, un par famille (tous ses niveaux réussis en catamaran), et un super badge, dans une catégorie à part. Calculés à partir du dossier, rien sur la fiche d'équipage : les badges du quiz ne changent pas.

**Données**
- Nouveau dossier `manoeuvres`, un document par équipier, `m` : `niveau:bateau:chocs:secondes[:h]`, écrit par fusion ; lecture par `cleanMan`.
- À brancher : écoute et cache (`ext/socle.js`), sauvegarde (`COLLECTIONS`, et `restaurer.yml` recopié dans le dépôt privé), données d'essai (`demo.js`), démo. Passage en historique : non repris, comme le quiz. Aucune mesure d'usage.
- Le quiz garde sa propre condition pour jouer classé ; seuls le podium, « il te reste » et le partage attendent les deux dossiers. L'invitation de l'accueil (`ext/notes.js`) est revue avec eux.
- Chaque fin de partie a sa phrase (dont coque et trafic). Deux commandes au pouce tiennent sur un écran de 360 × 640.
- Règles Firebase : inchangées (dossier ouvert à l'équipage, comme `quiz`). Aucune reprise de données : « Arriver au quai » n'enregistrait rien. Retour arrière : la version d'avant ignore le dossier et les badges inconnus.

## Ce qui pourrait casser
- Classement et podium du quiz, message « Envoyer le podium », « il te reste N points ».
- Le « retour » Android, la barre du bas, le verrou d'orientation, le mode sombre, la fluidité sur un téléphone ancien, la batterie.
- Deux téléphones de la même personne ; hors ligne ; visiteur ; équipier retiré ; skipper en mode équipier.
- Poids de la page (environ 30 ko de plus).

## Tests
- Unitaires : moteur et barème (faits).
- Bout en bout : deux doigts sur les deux leviers, un niveau gagné et ses points, entraînement non classé, classement commun, badge de famille, visiteur sans Jeux, orientation, partie en pause.
- Avant la recette : chaque niveau montré réussissable avec les trois bateaux, aux réglages classés et au tirage le plus dur pour les ports ; un niveau qui ne l'est pas est adouci.
- « retour » Android pendant une partie, Urgences puis reprise, rotation puis reverrouillage, visiteur, mise à jour avec une page ouverte.
- « Arriver au quai » disparaît : ses tests (U2400, E2400) sont remplacés par ceux ci-dessus.

## Bilan (après le push)
