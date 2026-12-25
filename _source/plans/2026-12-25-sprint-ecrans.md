# Sprint écrans : liste ou carte, à faire avant le départ, un seul « Proposer » (v2.3.0)

Lancé par François le 25/12/2026 : « lancer tous les tickets des sprints à faire », « On met tout » (tickets #80, #102, #109, #142, #143, #144, #150).

## But
Lire et toucher sans effort dehors, voir le programme en photos ou sur la carte, savoir en ouvrant l'appli ce qu'il reste à faire et ce qui a changé.

## Ce qui change
- #142 : texte foncé sur les fonds corail, turquoise et doré (contraste 4,5 au moins) ; jours, rubriques, ✕ à 44 points ; à 360 de large, « Recentrer » et « Propositions » ne sont ni cachés ni sur une escale ; « Un souci ? » lisible.
- #80 : un seul repère « skipper » (liseré doré et ⚓) sur chaque commande réservée au skipper, légende une fois dans Équipage. Pas sur ce que l'auteur peut faire aussi.
- #102 : lien « Voir dans Google Maps » sur chaque fiche (latitude, longitude, rien d'autre) ; hors ligne, il est remplacé par « Google Maps : il faut du réseau ».
- #109 : bouton « Liste » / « Carte » dans la barre du haut. Première ouverture sur la carte, puis dernier choix gardé sur le téléphone (`ion27:vue`). La liste réutilise `#cards` à la verticale, sans second rendu, de haut en bas, un titre par jour en vue semaine ; la barre des jours reste. Placer un point passe par la carte puis revient à la liste. Grand écran inchangé.
- #143 : accueil, avant le départ, pour l'équipage : trois lignes « à faire » au plus (vol à noter, votes, sac), un toucher y mène ; le skipper lit « 6 vols notés sur 9 ». Un vol noté = une résa « vol » pour moi ou pour tout le monde ; le type d'une nouvelle résa n'est plus « vol » par défaut. « Sur 9 » = équipiers inscrits. Rien ne s'affiche avant que résas, votes et équipage soient arrivés. « Depuis ta dernière visite » : idées, résas, sondages et notes ajoutés par les autres et pas encore vus sur ce téléphone (identifiants gardés, `ion27:vu:<clé>` ; une date ferait manquer un ajout parti hors ligne). Les annonces ont déjà leur bandeau. Première ouverture : tout est déjà vu. Rien pour le visiteur.
- #144 : un seul bouton « Proposer » dans Idées, qui ouvre le choix (chercher, idée, placer sur la carte, escale) ; ceux des fiches restent. Météo : le tableau avant les liens. Notes d'équipage sur une escale : dossier partagé `notes`, un document par personne et par escale (`<équipier>_<escale>` : `{s, by, t, at}`, l'identifiant doit correspondre), filtre `cleanNotes`, corriger ou retirer la sienne (par l'écran, comme les idées : les règles laissent l'équipage écrire), hors ligne « partira au retour du réseau ». Absent de la vitrine visiteur.
- #150 : « Nydri » partout ; un seul nom par espace ; Résas : la liste avant le formulaire ; une adresse longue se coupe ; messages d'échec annoncés aux lecteurs d'écran (`role="status"`).
- Règles Firebase : aucune nouvelle. `notes` suit la règle générale (équipage connecté, voyage déclaré). Ajouté aux données d'essai et à la sauvegarde (code à recopier aussi dans le dépôt privé des sauvegardes).

## Ce qui pourrait casser
- Une version plus ancienne ignore `notes` : rien n'est perdu ; retour arrière sans reprise de données.
- Une note en cours ne s'efface pas quand une donnée arrive (écran de saisie à part, bloc des notes seul redessiné).
- Liste : place gardée en fermant une fiche, retour d'Android, option longue, journée modifiée pendant la lecture, rotation de l'écran.
- Accueil : petit écran (360 × 640), « Urgences » toujours visible sans défiler.
- Cas tordus : note vide (retire la note), escale supprimée puis remise (la note revient), membre retiré (note signée « ? »), deux téléphones de la même personne (dernière écriture), visiteur (ni notes, ni « à faire »), réseau perdu pendant l'envoi.

## Tests
- Unitaires (U120 et suivants) : `cleanNotes`, ce qu'il reste à faire, nouveautés depuis la dernière visite, vols notés.
- Bout en bout (E100 et suivants) : un test par critère des sept tickets, en 360 × 640 et 390 × 844 ; tailles et contrastes mesurés.

## Bilan (après le push)
